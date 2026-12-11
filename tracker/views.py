import json
from datetime import datetime

from django.contrib import messages
from django.contrib.auth import (
    authenticate,
    get_user_model,
    login,
    logout,
    update_session_auth_hash,
)
from django.contrib.auth.decorators import login_required
from django.db.models import Q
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
from .models import Achievement, Friendship, Group, Log, UserAchievement
from .services import (
    check_combo,
    evaluate_achievements,
    get_daily_slime_chart_data,
    get_or_create_profile,
    get_top_achievements_by_category,
    get_user_friends,
    get_user_metrics,
    process_avatar_image,
)

User = get_user_model()

STREAK_SHORT_LABELS = {
    7: '1s',
    30: '1m',
    90: '3m',
    180: '6m',
    365: '1a',
}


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
    profile = get_or_create_profile(request.user)

    metrics_all = get_user_metrics(request.user, log_type=None)
    metrics_poop = get_user_metrics(request.user, log_type=Log.LogType.POOP)
    metrics_pee = get_user_metrics(request.user, log_type=Log.LogType.PEE)

    today = timezone.localdate()
    recent_logs = Log.objects.filter(
        user=request.user,
        created_at__date=today,
    ).order_by('-created_at')[:12]

    unlocked_map = {
        ua.achievement_id: ua.unlocked_at
        for ua in UserAchievement.objects.filter(user=request.user)
    }

    all_achievements = Achievement.objects.all()

    count_panels = {
        'poop_count': [],
        'pee_count': [],
    }
    streak_by_slot = {
        'poop_streak': {slot_val: [] for slot_val, _ in Achievement.TimeSlot.choices},
        'pee_streak': {slot_val: [] for slot_val, _ in Achievement.TimeSlot.choices},
    }

    for ach in all_achievements:
        is_count = ach.rule_type == Achievement.RuleType.COUNT
        badge_text = (
            str(ach.threshold)
            if is_count
            else STREAK_SHORT_LABELS.get(ach.threshold, f'{ach.threshold}d')
        )
        item = {
            'id': ach.id,
            'title': ach.title,
            'threshold': ach.threshold,
            'badge_text': badge_text,
            'icon_url': ach.icon.url if ach.icon else '',
            'unlocked': ach.id in unlocked_map,
            'unlocked_at': unlocked_map.get(ach.id),
        }

        if is_count:
            count_panels[f'{ach.log_type}_count'].append(item)
        else:
            slot_key = ach.time_slot if ach.time_slot is not None else 0
            streak_by_slot[f'{ach.log_type}_streak'][slot_key].append(item)

    streak_panels = {}
    for key, slots_dict in streak_by_slot.items():
        streak_panels[key] = [
            {
                'slot_label': slot_label,
                'items': slots_dict[slot_val],
            }
            for slot_val, slot_label in Achievement.TimeSlot.choices
        ]

    unlocked_total = len(unlocked_map)
    achievements_total = all_achievements.count()

    pending_requests_count = Friendship.objects.filter(
        to_user=request.user,
        accepted=False,
    ).count()

    return render(
        request,
        'tracker/inicio.html',
        {
            'profile': profile,
            'metrics_json': json.dumps({
                'all': metrics_all,
                'poop': metrics_poop,
                'pee': metrics_pee,
            }),
            'metrics_all': metrics_all,
            'metrics_poop': metrics_poop,
            'metrics_pee': metrics_pee,
            'recent_logs': recent_logs,
            'count_panels': count_panels,
            'streak_panels': streak_panels,
            'unlocked_total': unlocked_total,
            'achievements_total': achievements_total,
            'pending_requests_count': pending_requests_count,
        },
    )


@login_required
def perfil(request, username=None):
    profile = get_or_create_profile(request.user)

    if username:
        viewed_user = get_object_or_404(User, username__iexact=username)
    else:
        viewed_user = request.user

    viewed_profile = get_or_create_profile(viewed_user)
    is_own_profile = viewed_user.id == request.user.id

    metrics_all = get_user_metrics(viewed_user, log_type=None)
    metrics_poop = get_user_metrics(viewed_user, log_type=Log.LogType.POOP)
    metrics_pee = get_user_metrics(viewed_user, log_type=Log.LogType.PEE)
    top_achievements = get_top_achievements_by_category(viewed_user)

    unlocked_total = UserAchievement.objects.filter(user=viewed_user).count()
    achievements_total = Achievement.objects.count()
    pending_requests_count = Friendship.objects.filter(
        to_user=request.user,
        accepted=False,
    ).count()

    account_form = AccountProfileForm(user=request.user) if is_own_profile else None
    password_form = CustomPasswordChangeForm(user=request.user) if is_own_profile else None

    return render(
        request,
        'tracker/perfil.html',
        {
            'profile': profile,
            'viewed_user': viewed_user,
            'viewed_profile': viewed_profile,
            'is_own_profile': is_own_profile,
            'account_form': account_form,
            'password_form': password_form,
            'metrics_all': metrics_all,
            'metrics_poop': metrics_poop,
            'metrics_pee': metrics_pee,
            'top_achievements': top_achievements,
            'unlocked_total': unlocked_total,
            'achievements_total': achievements_total,
            'pending_requests_count': pending_requests_count,
        },
    )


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
    if log_type not in (Log.LogType.POOP, Log.LogType.PEE):
        return JsonResponse({'ok': False, 'error': 'Tipo de registro no válido.'}, status=400)

    log = Log.objects.create(user=request.user, log_type=log_type)
    is_combo = check_combo(request.user, log)
    newly_unlocked = evaluate_achievements(request.user, log)

    local_dt = timezone.localtime(log.created_at)

    return JsonResponse({
        'ok': True,
        'combo': is_combo,
        'log': {
            'id': log.id,
            'log_type': log.log_type,
            'label': log.get_log_type_display(),
            'time': local_dt.strftime('%H:%M'),
        },
        'metrics': {
            'all': get_user_metrics(request.user, log_type=None),
            'poop': get_user_metrics(request.user, log_type=Log.LogType.POOP),
            'pee': get_user_metrics(request.user, log_type=Log.LogType.PEE),
        },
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
def delete_log_api(request, log_id):
    log = get_object_or_404(Log, id=log_id, user=request.user)
    log.delete()

    return JsonResponse({
        'ok': True,
        'metrics': {
            'all': get_user_metrics(request.user, log_type=None),
            'poop': get_user_metrics(request.user, log_type=Log.LogType.POOP),
            'pee': get_user_metrics(request.user, log_type=Log.LogType.PEE),
        },
    })


@login_required
def notifications_api(request):
    """Devuelve solicitudes de amistad pendientes en tiempo real para auto-refresh."""
    incoming = (
        Friendship.objects.filter(to_user=request.user, accepted=False)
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

    friends_count = Friendship.objects.filter(
        Q(from_user=request.user) | Q(to_user=request.user),
        accepted=True,
    ).count()

    return JsonResponse({
        'pending_count': len(items),
        'incoming_requests': items,
        'friends_count': friends_count,
    })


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


@login_required
def social(request):
    profile = get_or_create_profile(request.user)
    today_iso = timezone.localdate().strftime('%Y-%m-%d')
    log_type = request.GET.get('type', Log.LogType.POOP)
    if log_type not in (Log.LogType.POOP, Log.LogType.PEE):
        log_type = Log.LogType.POOP

    scope_param = request.GET.get('scope', 'friends')
    scope_users, scope_key, scope_title, selected_group, min_date = _resolve_social_scope(
        request.user,
        scope_param,
    )

    target_date = _parse_date(request.GET.get('date'), min_date=min_date)
    min_date_iso = min_date.strftime('%Y-%m-%d') if min_date else ''

    chart_data = get_daily_slime_chart_data(scope_users, target_date, log_type)

    user_groups = request.user.tracker_groups.prefetch_related('members').order_by('name')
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
            'profile': profile,
            'chart_data_json': json.dumps(chart_data),
            'target_date': target_date.strftime('%Y-%m-%d'),
            'today_iso': today_iso,
            'min_date': min_date_iso,
            'log_type': log_type,
            'scope_key': scope_key,
            'scope_title': scope_title,
            'selected_group': selected_group,
            'user_groups': user_groups,
            'friends': friends,
            'incoming_requests': incoming_requests,
            'outgoing_requests': outgoing_requests,
            'group_form': GroupCreateForm(),
            'pending_requests_count': incoming_requests.count(),
        },
    )


@login_required
def social_chart_api(request):
    today_iso = timezone.localdate().strftime('%Y-%m-%d')
    log_type = request.GET.get('type', Log.LogType.POOP)
    if log_type not in (Log.LogType.POOP, Log.LogType.PEE):
        log_type = Log.LogType.POOP

    scope_param = request.GET.get('scope', 'friends')
    scope_users, scope_key, scope_title, selected_group, min_date = _resolve_social_scope(
        request.user,
        scope_param,
    )

    target_date = _parse_date(request.GET.get('date'), min_date=min_date)
    min_date_iso = min_date.strftime('%Y-%m-%d') if min_date else ''

    chart_data = get_daily_slime_chart_data(scope_users, target_date, log_type)
    chart_data['scope'] = scope_key
    chart_data['scope_title'] = scope_title
    chart_data['group_code'] = selected_group.code if selected_group else ''
    chart_data['today'] = today_iso
    chart_data['min_date'] = min_date_iso

    return JsonResponse(chart_data)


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
            messages.success(request, f'¡Ahora tú y {target.username} sois amigos!')
        else:
            messages.info(request, f'Ya enviaste una solicitud a {target.username}.')
        return redirect('social')

    Friendship.objects.create(from_user=request.user, to_user=target, accepted=False)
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