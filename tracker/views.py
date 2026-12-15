import json
from datetime import datetime, timedelta
from pathlib import Path

from django.contrib import messages
from django.contrib.auth import (
    authenticate,
    get_user_model,
    login,
    logout,
    update_session_auth_hash,
)
from django.contrib.auth.decorators import login_required
from django.db.models import Count, Q
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from .forms import (
    AccountProfileForm,
    CustomPasswordChangeForm,
    GroupCreateForm,
    RegisterForm,
)
from .models import (
    SATISFACTION_EMOJIS,
    Achievement,
    Friendship,
    Group,
    Log,
    Notification,
    SavedFact,
    TaleLike,
    ToiletTale,
    UserAchievement,
)
from .services import (
    _local_day_bounds,
    can_publish_tale_this_week,
    check_combo,
    create_notification,
    evaluate_achievements,
    get_or_create_profile,
    get_social_chart_data,
    get_top_achievements_by_category,
    get_unread_notifications_count,
    get_user_friends,
    get_user_likes_received,
    get_user_metrics,
    process_avatar_image,
    serialize_notifications,
    serialize_tales,
)

User = get_user_model()

VALID_LOG_TYPES = (Log.LogType.POOP, Log.LogType.PEE, Log.LogType.WASH)

_RANDOM_FACTS_CACHE = None


_RANDOM_FACTS_CACHE = None


def _get_random_facts():
    """Carga los datos curiosos del JSON local y solo cachea si hay datos."""
    global _RANDOM_FACTS_CACHE
    if _RANDOM_FACTS_CACHE:
        return _RANDOM_FACTS_CACHE

    app_dir = Path(__file__).resolve().parent
    candidates = [
        app_dir / 'data' / 'random_facts.json',
        app_dir / 'random_facts.json',
        app_dir.parent / 'data' / 'random_facts.json',
    ]

    for facts_path in candidates:
        if not facts_path.is_file():
            continue
        try:
            with facts_path.open('r', encoding='utf-8-sig') as f:
                raw = json.load(f)
            parsed = [
                {
                    'id': int(item['id']),
                    'emoji': item.get('emoji', '💡'),
                    'category': item.get('category', 'curioso'),
                    'text': item['text'],
                }
                for item in raw
                if 'id' in item and 'text' in item
            ]
            if parsed:
                _RANDOM_FACTS_CACHE = parsed
                return _RANDOM_FACTS_CACHE
        except Exception as exc:
            print(f'[KKππ] Error leyendo {facts_path}: {exc}')

    print(f'[KKππ] No se encontró random_facts.json en: {[str(p) for p in candidates]}')
    return []


def _parse_date(date_str, min_date=None):
    """Convierte YYYY-MM-DD, bloquea fechas futuras y respeta min_date si existe."""
    today = timezone.localdate()
    if not date_str:
        parsed = today
    else:
        try:
            parsed = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            parsed = today

    if parsed > today:
        parsed = today
    if min_date and parsed < min_date:
        parsed = min_date
    return parsed


def _all_metrics_payload(user):
    return {
        'all': get_user_metrics(user, log_type=None),
        'poop': get_user_metrics(user, log_type=Log.LogType.POOP),
        'pee': get_user_metrics(user, log_type=Log.LogType.PEE),
        'wash': get_user_metrics(user, log_type=Log.LogType.WASH),
    }


def _base_nav_context(user):
    """Contexto común para la barra superior (avatar, solicitudes y campana de notificaciones)."""
    if not user or not user.is_authenticated:
        return {
            'profile': None,
            'pending_requests_count': 0,
            'unread_notifications_count': 0,
            'initial_notifications_json': '[]',
        }

    profile = get_or_create_profile(user)
    pending_requests_count = Friendship.objects.filter(
        to_user=user,
        accepted=False,
    ).count()
    unread_count = get_unread_notifications_count(user)
    recent_notifs = serialize_notifications(user, limit=30)

    return {
        'profile': profile,
        'pending_requests_count': pending_requests_count,
        'unread_notifications_count': unread_count,
        'initial_notifications_json': json.dumps(recent_notifs),
    }


def auth_view(request):
    if request.user.is_authenticated:
        return redirect('inicio')

    register_form = RegisterForm()
    active_tab = 'login'

    if request.method == 'POST':
        action = request.POST.get('auth_action', 'login')

        if action == 'register':
            active_tab = 'register'
            register_form = RegisterForm(request.POST, request.FILES)
            if register_form.is_valid():
                user = register_form.save()
                profile = get_or_create_profile(user)
                if register_form.cleaned_data.get('avatar'):
                    profile.avatar = process_avatar_image(
                        register_form.cleaned_data['avatar'],
                        user.id,
                    )
                    profile.save(update_fields=['avatar'])
                login(request, user)
                return redirect('inicio')
        else:
            username = request.POST.get('username', '').strip()
            password = request.POST.get('password', '')
            user = authenticate(request, username=username, password=password)
            if user is not None:
                login(request, user)
                return redirect('inicio')
            messages.error(request, 'Usuario o contraseña incorrectos.')

    return render(
        request,
        'tracker/auth.html',
        {
            'register_form': register_form,
            'active_tab': active_tab,
        },
    )


@require_POST
def logout_view(request):
    logout(request)
    return redirect('login')


@login_required
def inicio(request):
    nav_ctx = _base_nav_context(request.user)
    metrics_payload = _all_metrics_payload(request.user)

    today = timezone.localdate()
    start_today, end_today = _local_day_bounds(today)
    recent_logs = Log.objects.filter(
        user=request.user,
        created_at__gte=start_today,
        created_at__lt=end_today,
    ).order_by('-created_at')[:15]

    unlocked_map = {
        ua.achievement_id: ua.unlocked_at
        for ua in UserAchievement.objects.filter(user=request.user)
    }

    all_achievements = Achievement.objects.all()

    count_panels = {
        'poop_count': [],
        'pee_count': [],
        'wash_count': [],
    }
    slot_by_type = {
        'poop_slot': {slot_val: [] for slot_val, _ in Achievement.TimeSlot.choices},
        'pee_slot': {slot_val: [] for slot_val, _ in Achievement.TimeSlot.choices},
        'wash_slot': {slot_val: [] for slot_val, _ in Achievement.TimeSlot.choices},
    }

    for ach in all_achievements:
        is_count = ach.rule_type == Achievement.RuleType.COUNT
        item = {
            'id': ach.id,
            'title': ach.title,
            'threshold': ach.threshold,
            'badge_text': str(ach.threshold),
            'icon_url': ach.icon.url if ach.icon else '',
            'unlocked': ach.id in unlocked_map,
            'unlocked_at': unlocked_map.get(ach.id),
        }

        if is_count:
            key = f'{ach.log_type}_count'
            if key in count_panels:
                count_panels[key].append(item)
        else:
            key = f'{ach.log_type}_slot'
            if key in slot_by_type:
                slot_key = ach.time_slot if ach.time_slot is not None else 0
                slot_by_type[key][slot_key].append(item)

    slot_panels = {}
    for key, slots_dict in slot_by_type.items():
        slot_panels[key] = [
            {
                'slot_label': slot_label,
                'items': slots_dict[slot_val],
            }
            for slot_val, slot_label in Achievement.TimeSlot.choices
        ]

    unlocked_total = len(unlocked_map)
    achievements_total = all_achievements.count()
    can_publish_tale, next_tale_date = can_publish_tale_this_week(request.user)

    return render(
        request,
        'tracker/inicio.html',
        {
            **nav_ctx,
            'metrics_json': json.dumps(metrics_payload),
            'metrics_all': metrics_payload['all'],
            'metrics_poop': metrics_payload['poop'],
            'metrics_pee': metrics_payload['pee'],
            'metrics_wash': metrics_payload['wash'],
            'recent_logs': recent_logs,
            'count_panels': count_panels,
            'slot_panels': slot_panels,
            'unlocked_total': unlocked_total,
            'achievements_total': achievements_total,
            'can_publish_tale': can_publish_tale,
            'next_tale_date': next_tale_date,
            'satisfaction_choices': list(SATISFACTION_EMOJIS.items()),
        },
    )


@login_required
def perfil(request, username=None):
    nav_ctx = _base_nav_context(request.user)

    if username:
        viewed_user = get_object_or_404(User, username__iexact=username)
    else:
        viewed_user = request.user

    viewed_profile = get_or_create_profile(viewed_user)
    is_own_profile = viewed_user.id == request.user.id

    metrics_all = get_user_metrics(viewed_user, log_type=None)
    metrics_poop = get_user_metrics(viewed_user, log_type=Log.LogType.POOP)
    metrics_pee = get_user_metrics(viewed_user, log_type=Log.LogType.PEE)
    metrics_wash = get_user_metrics(viewed_user, log_type=Log.LogType.WASH)
    top_achievements = get_top_achievements_by_category(viewed_user)

    likes_received_total = get_user_likes_received(viewed_user)
    unlocked_total = UserAchievement.objects.filter(user=viewed_user).count()
    achievements_total = Achievement.objects.count()

    account_form = AccountProfileForm(user=request.user) if is_own_profile else None
    password_form = CustomPasswordChangeForm(user=request.user) if is_own_profile else None

    return render(
        request,
        'tracker/perfil.html',
        {
            **nav_ctx,
            'viewed_user': viewed_user,
            'viewed_profile': viewed_profile,
            'is_own_profile': is_own_profile,
            'account_form': account_form,
            'password_form': password_form,
            'metrics_all': metrics_all,
            'metrics_poop': metrics_poop,
            'metrics_pee': metrics_pee,
            'metrics_wash': metrics_wash,
            'top_achievements': top_achievements,
            'likes_received_total': likes_received_total,
            'unlocked_total': unlocked_total,
            'achievements_total': achievements_total,
        },
    )


@login_required
def toilet_tales(request):
    """Pestaña Historias corrientes: Explorar + card fija Datos Random, Me gusta y Datos guardados."""
    nav_ctx = _base_nav_context(request.user)
    active_tab = request.GET.get('tab', 'explore')
    if active_tab == 'saved':
        active_tab = 'liked'
    if active_tab not in ('explore', 'liked', 'facts'):
        active_tab = 'explore'

    random_qs = (
        ToiletTale.objects.exclude(user=request.user)
        .order_by('?')[:24]
    )
    explore_tales = serialize_tales(random_qs, viewer=request.user)

    liked_entries = (
        TaleLike.objects.filter(user=request.user)
        .select_related('tale')
        .order_by('-created_at')
    )
    liked_tales = serialize_tales(
        [entry.tale for entry in liked_entries],
        viewer=request.user,
    )

    all_facts = _get_random_facts()
    facts_by_id = {f['id']: f for f in all_facts}
    saved_fact_ids = list(
        SavedFact.objects.filter(user=request.user)
        .order_by('-created_at')
        .values_list('fact_id', flat=True)
    )
    saved_facts = [
        {
            **facts_by_id[fid],
            'save_url': reverse('toggle_fact_save_api', args=[fid]),
        }
        for fid in saved_fact_ids
        if fid in facts_by_id
    ]

    return render(
        request,
        'tracker/toilet_tales.html',
        {
            **nav_ctx,
            'active_tab': active_tab,
            'explore_tales': explore_tales,
            'liked_tales': liked_tales,
            'saved_facts': saved_facts,
            'facts_json': json.dumps(all_facts, ensure_ascii=False),
            'saved_fact_ids_json': json.dumps(saved_fact_ids),
        },
    )


@login_required
@require_POST
def toggle_fact_save_api(request, fact_id):
    """Guarda o quita de guardados un Dato Curioso Random del usuario."""
    facts_by_id = {f['id']: f for f in _get_random_facts()}
    fact = facts_by_id.get(fact_id)
    if not fact:
        return JsonResponse({'ok': False, 'error': 'Dato no encontrado.'}, status=404)

    existing = SavedFact.objects.filter(user=request.user, fact_id=fact_id).first()
    if existing:
        existing.delete()
        saved = False
    else:
        SavedFact.objects.create(user=request.user, fact_id=fact_id)
        saved = True

    saved_total = SavedFact.objects.filter(user=request.user).count()
    return JsonResponse({
        'ok': True,
        'saved': saved,
        'fact_id': fact_id,
        'saved_total': saved_total,
        'fact': {
            **fact,
            'save_url': reverse('toggle_fact_save_api', args=[fact_id]),
        },
    })


def tale_detail(request, tale_id):
    """Página individual para abrir una Historia corriente compartida por enlace."""
    tale = get_object_or_404(ToiletTale, id=tale_id)
    tale_data = serialize_tales([tale], viewer=request.user)[0]
    nav_ctx = _base_nav_context(request.user)

    return render(
        request,
        'tracker/tale_detail.html',
        {
            **nav_ctx,
            'tale': tale_data,
        },
    )


@login_required
def tales_random_api(request):
    random_qs = (
        ToiletTale.objects.exclude(user=request.user)
        .order_by('?')[:24]
    )
    tales = serialize_tales(random_qs, viewer=request.user)
    return JsonResponse({'ok': True, 'tales': tales})


@login_required
@require_POST
def toggle_tale_like_api(request, tale_id):
    """Dar Me gusta a una Historia corriente (también la guarda en tu pestaña 'Me gusta')."""
    tale = get_object_or_404(ToiletTale, id=tale_id)
    if tale.user_id == request.user.id:
        return JsonResponse({'ok': False, 'error': 'No puedes dar Me gusta a tu propia historia.'}, status=400)

    existing = TaleLike.objects.filter(user=request.user, tale=tale).first()
    if existing:
        existing.delete()
        liked = False
    else:
        TaleLike.objects.create(user=request.user, tale=tale)
        liked = True

        share_url = reverse('tale_detail', args=[tale.id])
        recent_cutoff = timezone.now() - timedelta(minutes=5)
        already_notified = Notification.objects.filter(
            user=tale.user,
            notif_type=Notification.NotifType.TALE_LIKE,
            url=share_url,
            created_at__gte=recent_cutoff,
        ).exists()
        if not already_notified:
            create_notification(
                user=tale.user,
                notif_type=Notification.NotifType.TALE_LIKE,
                emoji='❤️',
                title='Nuevo Me gusta',
                message='',
                url=share_url,
            )

    likes_count = TaleLike.objects.filter(tale=tale).count()
    user_liked_total = TaleLike.objects.filter(user=request.user).count()
    author_likes_total = get_user_likes_received(tale.user)

    return JsonResponse({
        'ok': True,
        'liked': liked,
        'likes_count': likes_count,
        'user_liked_total': user_liked_total,
        'author_likes_total': author_likes_total,
    })


@login_required
@require_POST
def delete_tale_api(request, tale_id):
    tale = get_object_or_404(ToiletTale, id=tale_id, user=request.user)
    tale.delete()
    can_publish, next_date = can_publish_tale_this_week(request.user)
    return JsonResponse({
        'ok': True,
        'can_publish_tale': can_publish,
        'next_tale_date': next_date,
        'likes_received_total': get_user_likes_received(request.user),
    })


@login_required
@require_POST
def update_profile(request):
    profile = get_or_create_profile(request.user)
    form = AccountProfileForm(request.POST, request.FILES, user=request.user)
    if form.is_valid():
        new_username = form.cleaned_data['username']
        if new_username != request.user.username:
            request.user.username = new_username
            request.user.save(update_fields=['username'])

        if form.cleaned_data.get('avatar'):
            if profile.avatar:
                profile.avatar.delete(save=False)
            profile.avatar = process_avatar_image(
                form.cleaned_data['avatar'],
                request.user.id,
            )
            profile.save(update_fields=['avatar'])

        messages.success(request, 'Perfil actualizado.')
    else:
        for errs in form.errors.values():
            for err in errs:
                messages.error(request, err)
    return redirect('perfil')


@login_required
@require_POST
def change_password(request):
    form = CustomPasswordChangeForm(user=request.user, data=request.POST)
    if form.is_valid():
        user = form.save()
        update_session_auth_hash(request, user)
        messages.success(request, 'Contraseña actualizada.')
    else:
        for errs in form.errors.values():
            for err in errs:
                messages.error(request, err)
    return redirect('perfil')


@login_required
@require_POST
def create_log_api(request):
    try:
        payload = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        payload = request.POST

    log_type = payload.get('log_type')
    if log_type not in VALID_LOG_TYPES:
        return JsonResponse({'ok': False, 'error': 'Tipo de registro no válido.'}, status=400)

    log = Log.objects.create(user=request.user, log_type=log_type)
    combo_type = check_combo(request.user, log)
    newly_unlocked = evaluate_achievements(request.user, log)
    can_publish_tale, next_tale_date = can_publish_tale_this_week(request.user)

    if combo_type == Log.ComboType.POOP_PEE:
        create_notification(
            user=request.user,
            notif_type=Notification.NotifType.COMBO,
            emoji='🔥',
            title='COMBO 💩 + 💧',
            message='',
            url=reverse('inicio'),
        )
    elif combo_type == Log.ComboType.PEE_WASH:
        create_notification(
            user=request.user,
            notif_type=Notification.NotifType.COMBO,
            emoji='🚿',
            title='COMBO 💧 + 🚿',
            message='',
            url=reverse('inicio'),
        )

    for ach in newly_unlocked:
        create_notification(
            user=request.user,
            notif_type=Notification.NotifType.ACHIEVEMENT,
            emoji='🏆',
            title=ach.title,
            message='',
            url=reverse('inicio'),
        )

    local_dt = timezone.localtime(log.created_at)

    return JsonResponse({
        'ok': True,
        'combo': bool(combo_type),
        'combo_type': combo_type,
        'can_publish_tale': can_publish_tale,
        'next_tale_date': next_tale_date,
        'unread_notifications_count': get_unread_notifications_count(request.user),
        'notifications': serialize_notifications(request.user, limit=30),
        'log': {
            'id': log.id,
            'log_type': log.log_type,
            'label': log.get_log_type_display(),
            'time': local_dt.strftime('%H:%M'),
            'details_url': reverse('update_log_details_api', args=[log.id]),
        },
        'metrics': _all_metrics_payload(request.user),
        'new_achievements': [
            {
                'id': ach.id,
                'title': ach.title,
                'icon_url': ach.icon.url if ach.icon else '',
            }
            for ach in newly_unlocked
        ],
    })


@login_required
@require_POST
def update_log_details_api(request, log_id):
    """Guarda ubicación (casa/fuera), satisfacción (1–5) y opcionalmente publica Historia corriente."""
    log = get_object_or_404(Log, id=log_id, user=request.user, log_type=Log.LogType.POOP)

    try:
        payload = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        payload = request.POST

    location = (payload.get('location') or '').strip()
    if location not in (Log.Location.HOME, Log.Location.AWAY):
        location = Log.Location.HOME

    raw_sat = payload.get('satisfaction')
    try:
        satisfaction = int(raw_sat)
    except (TypeError, ValueError):
        return JsonResponse({'ok': False, 'error': 'Selecciona un nivel de satisfacción.'}, status=400)

    if satisfaction < 1 or satisfaction > 5:
        return JsonResponse({'ok': False, 'error': 'Satisfacción fuera de rango.'}, status=400)

    tale_text = (payload.get('tale_text') or '').strip()
    publish_tale = bool(tale_text)

    if publish_tale:
        if len(tale_text) > 280:
            return JsonResponse({'ok': False, 'error': 'La Historia corriente no puede superar 280 caracteres.'}, status=400)

        can_publish, next_date = can_publish_tale_this_week(request.user)
        if not can_publish:
            return JsonResponse(
                {'ok': False, 'error': f'Ya gastaste tu Historia corriente esta semana. Disponible el {next_date}.'},
                status=400,
            )

    log.location = location
    log.satisfaction = satisfaction
    log.save(update_fields=['location', 'satisfaction'])

    published_tale = False
    share_url = ''
    if publish_tale:
        tale_obj, _ = ToiletTale.objects.update_or_create(
            log=log,
            defaults={
                'user': request.user,
                'content': tale_text,
                'location': location,
                'satisfaction': satisfaction,
            },
        )
        published_tale = True
        share_url = reverse('tale_detail', args=[tale_obj.id])

    can_publish_after, next_date_after = can_publish_tale_this_week(request.user)
    return JsonResponse({
        'ok': True,
        'published_tale': published_tale,
        'share_url': share_url,
        'can_publish_tale': can_publish_after,
        'next_tale_date': next_date_after,
        'log': {
            'id': log.id,
            'location': log.location,
            'satisfaction': log.satisfaction,
            'satisfaction_emoji': SATISFACTION_EMOJIS.get(log.satisfaction, ''),
        },
    })


@login_required
@require_POST
def delete_log_api(request, log_id):
    log = get_object_or_404(Log, id=log_id, user=request.user)
    log.delete()

    return JsonResponse({
        'ok': True,
        'metrics': _all_metrics_payload(request.user),
    })


def _serialize_incoming_requests(user):
    incoming = (
        Friendship.objects.filter(to_user=user, accepted=False)
        .select_related('from_user', 'from_user__profile')
        .order_by('-created_at')
    )
    items = []
    for req in incoming:
        sender = req.from_user
        sender_profile = get_or_create_profile(sender)
        items.append({
            'id': req.id,
            'username': sender.username,
            'avatar_url': sender_profile.avatar.url if sender_profile.avatar else '',
            'profile_url': reverse('perfil_usuario', args=[sender.username]),
            'accept_url': reverse('respond_friend_request', args=[req.id, 'accept']),
            'reject_url': reverse('respond_friend_request', args=[req.id, 'reject']),
        })
    return items


@login_required
def notifications_api(request):
    """Devuelve solicitudes de amistad + historial de notificaciones persistentes."""
    incoming_items = _serialize_incoming_requests(request.user)
    friends_count = Friendship.objects.filter(
        Q(from_user=request.user) | Q(to_user=request.user),
        accepted=True,
    ).count()

    return JsonResponse({
        'pending_count': len(incoming_items),
        'incoming_requests': incoming_items,
        'friends_count': friends_count,
        'unread_count': get_unread_notifications_count(request.user),
        'notifications': serialize_notifications(request.user, limit=30),
    })


@login_required
@require_POST
def mark_notifications_read_api(request):
    Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
    return JsonResponse({'ok': True, 'unread_count': 0})


@login_required
@require_POST
def clear_notifications_api(request):
    Notification.objects.filter(user=request.user).delete()
    return JsonResponse({'ok': True, 'unread_count': 0})


def _resolve_social_scope(user, scope_param):
    friends = list(get_user_friends(user))
    selected_group = None

    if scope_param and scope_param.startswith('group:'):
        try:
            group_id = int(scope_param.split(':', 1)[1])
            selected_group = Group.objects.filter(id=group_id, members=user).first()
        except ValueError:
            selected_group = None

    if selected_group:
        users = list(selected_group.members.select_related('profile').order_by('username'))
        scope_key = f'group:{selected_group.id}'
        scope_title = selected_group.name
        min_date = timezone.localtime(selected_group.created_at).date()
    else:
        users = [user] + [f for f in friends if f.id != user.id]
        scope_key = 'friends'
        scope_title = 'Todos mis amigos'
        min_date = None

    return users, scope_key, scope_title, selected_group, min_date


def _build_social_chart_response(request):
    today = timezone.localdate()
    today_iso = today.strftime('%Y-%m-%d')
    log_type = request.GET.get('type', Log.LogType.POOP)
    if log_type not in VALID_LOG_TYPES:
        log_type = Log.LogType.POOP

    scope_param = request.GET.get('scope', 'friends')
    scope_users, scope_key, scope_title, selected_group, min_date = _resolve_social_scope(
        request.user,
        scope_param,
    )

    target_date = _parse_date(request.GET.get('date'), min_date=min_date)
    min_date_iso = min_date.strftime('%Y-%m-%d') if min_date else ''
    min_week_start_iso = (
        (min_date - timedelta(days=min_date.weekday())).strftime('%Y-%m-%d')
        if min_date
        else ''
    )

    chart_data = get_social_chart_data(scope_users, target_date, log_type)
    chart_data['scope'] = scope_key
    chart_data['scope_title'] = scope_title
    chart_data['group_code'] = selected_group.code if selected_group else ''
    chart_data['today'] = today_iso
    chart_data['min_date'] = min_date_iso
    chart_data['min_week_start'] = min_week_start_iso

    return {
        'chart_data': chart_data,
        'target_date': target_date,
        'today_iso': today_iso,
        'min_date_iso': min_date_iso,
        'min_week_start_iso': min_week_start_iso,
        'log_type': log_type,
        'scope_key': scope_key,
        'scope_title': scope_title,
        'selected_group': selected_group,
    }


@login_required
def social(request):
    nav_ctx = _base_nav_context(request.user)
    ctx_data = _build_social_chart_response(request)

    user_groups = (
        request.user.tracker_groups
        .annotate(members_count=Count('members'))
        .order_by('name')
    )
    friends = get_user_friends(request.user)
    incoming_requests = Friendship.objects.filter(
        to_user=request.user,
        accepted=False,
    ).select_related('from_user', 'from_user__profile')
    outgoing_requests = Friendship.objects.filter(
        from_user=request.user,
        accepted=False,
    ).select_related('to_user')

    return render(
        request,
        'tracker/social.html',
        {
            **nav_ctx,
            'chart_data_json': json.dumps(ctx_data['chart_data']),
            'target_date': ctx_data['target_date'].strftime('%Y-%m-%d'),
            'today_iso': ctx_data['today_iso'],
            'min_date': ctx_data['min_date_iso'],
            'min_week_start': ctx_data['min_week_start_iso'],
            'log_type': ctx_data['log_type'],
            'scope_key': ctx_data['scope_key'],
            'scope_title': ctx_data['scope_title'],
            'selected_group': ctx_data['selected_group'],
            'user_groups': user_groups,
            'friends': friends,
            'incoming_requests': incoming_requests,
            'outgoing_requests': outgoing_requests,
            'group_form': GroupCreateForm(),
        },
    )


@login_required
def social_chart_api(request):
    ctx_data = _build_social_chart_response(request)
    return JsonResponse(ctx_data['chart_data'])


@login_required
def social_live_api(request):
    """Auto-refresh completo de Baño Público + campana de notificaciones."""
    ctx_data = _build_social_chart_response(request)
    incoming_items = _serialize_incoming_requests(request.user)

    outgoing_qs = (
        Friendship.objects.filter(from_user=request.user, accepted=False)
        .select_related('to_user')
        .order_by('-created_at')
    )
    outgoing_items = [
        {
            'id': req.id,
            'username': req.to_user.username,
            'profile_url': reverse('perfil_usuario', args=[req.to_user.username]),
            'cancel_url': reverse('respond_friend_request', args=[req.id, 'remove']),
        }
        for req in outgoing_qs
    ]

    friends_qs = get_user_friends(request.user)
    friends_items = []
    for friend in friends_qs:
        f_profile = get_or_create_profile(friend)
        friends_items.append({
            'id': friend.id,
            'username': friend.username,
            'avatar_url': f_profile.avatar.url if f_profile.avatar else '',
            'profile_url': reverse('perfil_usuario', args=[friend.username]),
            'remove_url': reverse('remove_friend', args=[friend.id]),
        })

    groups_qs = (
        request.user.tracker_groups
        .annotate(members_count=Count('members'))
        .order_by('name')
    )
    groups_items = [
        {
            'id': grp.id,
            'name': grp.name,
            'code': grp.code,
            'members_count': grp.members_count,
            'leave_url': reverse('leave_group', args=[grp.id]),
        }
        for grp in groups_qs
    ]

    return JsonResponse({
        'pending_count': len(incoming_items),
        'incoming_requests': incoming_items,
        'outgoing_requests': outgoing_items,
        'friends': friends_items,
        'friends_count': len(friends_items),
        'groups': groups_items,
        'groups_count': len(groups_items),
        'chart': ctx_data['chart_data'],
        'unread_count': get_unread_notifications_count(request.user),
        'notifications': serialize_notifications(request.user, limit=30),
    })


@login_required
@require_POST
def send_friend_request(request):
    username = request.POST.get('username', '').strip()
    if not username:
        messages.error(request, 'Escribe un nombre de usuario.')
        return redirect('social')

    target = User.objects.filter(username__iexact=username).first()
    if not target:
        messages.error(request, f'No existe ningún usuario llamado "{username}".')
        return redirect('social')

    if target.id == request.user.id:
        messages.error(request, 'No puedes añadirte a ti mismo.')
        return redirect('social')

    existing = Friendship.objects.filter(
        Q(from_user=request.user, to_user=target)
        | Q(from_user=target, to_user=request.user)
    ).first()

    if existing:
        if existing.accepted:
            messages.info(request, f'{target.username} ya es tu amigo.')
        elif existing.from_user_id == target.id:
            existing.accepted = True
            existing.save()
            create_notification(
                user=target,
                notif_type=Notification.NotifType.FRIEND_ACCEPTED,
                emoji='🎉',
                title=f'{request.user.username} aceptó tu solicitud',
                message='',
                url=reverse('perfil_usuario', args=[request.user.username]),
            )
            messages.success(request, f'¡Ahora tú y {target.username} sois amigos!')
        else:
            messages.info(request, f'Ya enviaste una solicitud a {target.username}.')
        return redirect('social')

    Friendship.objects.create(from_user=request.user, to_user=target, accepted=False)
    create_notification(
        user=target,
        notif_type=Notification.NotifType.FRIEND_REQUEST,
        emoji='🤝',
        title=f'Solicitud de {request.user.username}',
        message='',
        url=reverse('social'),
    )
    messages.success(request, f'Solicitud enviada a {target.username}.')
    return redirect('social')


@login_required
@require_POST
def respond_friend_request(request, friendship_id, action):
    friendship = get_object_or_404(
        Friendship,
        Q(to_user=request.user) | Q(from_user=request.user),
        id=friendship_id,
    )

    if action == 'accept' and friendship.to_user_id == request.user.id:
        friendship.accepted = True
        friendship.save()
        create_notification(
            user=friendship.from_user,
            notif_type=Notification.NotifType.FRIEND_ACCEPTED,
            emoji='🎉',
            title=f'{request.user.username} aceptó tu solicitud',
            message='',
            url=reverse('perfil_usuario', args=[request.user.username]),
        )
        messages.success(request, f'Solicitud de {friendship.from_user.username} aceptada.')
    elif action in ('reject', 'remove'):
        friendship.delete()
        messages.info(request, 'Relación eliminada.')

    return redirect('social')


@login_required
@require_POST
def remove_friend(request, user_id):
    friendship = (
        Friendship.objects.filter(
            Q(from_user=request.user, to_user_id=user_id)
            | Q(from_user_id=user_id, to_user=request.user),
            accepted=True,
        )
        .select_related('from_user', 'to_user')
        .first()
    )

    if friendship:
        other = (
            friendship.to_user
            if friendship.from_user_id == request.user.id
            else friendship.from_user
        )
        friendship.delete()
        messages.info(request, f'{other.username} eliminado de tus amigos.')

    return redirect('social')


@login_required
@require_POST
def create_group(request):
    form = GroupCreateForm(request.POST)
    if form.is_valid():
        group = form.save(commit=False)
        group.created_by = request.user
        group.save()
        group.members.add(request.user)
        messages.success(request, f'Grupo "{group.name}" creado. Código: {group.code}')
        return redirect(f'/social/?scope=group:{group.id}')

    messages.error(request, 'No se pudo crear el grupo.')
    return redirect('social')


@login_required
@require_POST
def join_group(request):
    code = request.POST.get('code', '').strip().upper()
    group = Group.objects.filter(code=code).first()
    if not group:
        messages.error(request, f'No existe ningún grupo con el código "{code}".')
        return redirect('social')

    group.members.add(request.user)
    messages.success(request, f'Te has unido al grupo "{group.name}".')
    return redirect(f'/social/?scope=group:{group.id}')


@login_required
@require_POST
def leave_group(request, group_id):
    group = get_object_or_404(Group, id=group_id, members=request.user)
    group.members.remove(request.user)
    if group.members.count() == 0:
        group.delete()
    messages.info(request, f'Has salido del grupo "{group.name}".')
    return redirect('social')