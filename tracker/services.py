import colorsys
import io
import random
import secrets
from collections import defaultdict
from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.db.models import Count, Q
from django.urls import reverse
from django.utils import timezone
from PIL import Image, ImageOps

from .models import (
    SATISFACTION_EMOJIS,
    Achievement,
    Friendship,
    Log,
    Notification,
    Profile,
    TaleLike,
    ToiletTale,
    UserAchievement,
)

User = get_user_model()

FALLBACK_PALETTE = [
    '#FFAE00', '#8B3DFF', '#10B981', '#EF4444',
    '#3B82F6', '#EC4899', '#06B6D4', '#F97316',
    '#84CC16', '#14B8A6', '#6366F1', '#D946EF',
    '#F43F5E', '#0EA5E9', '#EAB308', '#22C55E',
]

WEEKDAY_SHORT_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

LOCATION_LABELS = {
    Log.Location.HOME: 'En casa',
    Log.Location.AWAY: 'Fuera de casa',
}


def get_or_create_profile(user):
    profile, _ = Profile.objects.get_or_create(user=user)
    return profile


def process_avatar_image(uploaded_file, user_id):
    """
    Corrige la orientación EXIF de fotos de móvil, recorta en cuadrado 512x512,
    convierte a JPEG ligero y asigna un nombre limpio sin espacios ni caracteres raros.
    """
    token = secrets.token_hex(6)
    filename = f'avatar_{user_id}_{token}.jpg'

    try:
        uploaded_file.seek(0)
        with Image.open(uploaded_file) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode in ('RGBA', 'LA', 'P'):
                background = Image.new('RGB', img.size, (19, 14, 32))
                converted = img.convert('RGBA')
                background.paste(converted, mask=converted.split()[-1])
                img = background
            elif img.mode != 'RGB':
                img = img.convert('RGB')

            img = ImageOps.fit(img, (512, 512), Image.Resampling.LANCZOS)
            buffer = io.BytesIO()
            img.save(buffer, format='JPEG', quality=86, optimize=True)
            return ContentFile(buffer.getvalue(), name=filename)
    except Exception:
        uploaded_file.seek(0)
        return uploaded_file


def get_time_slot(hour):
    """Devuelve la franja de 6 horas: 0 (00-06), 1 (06-12), 2 (12-18), 3 (18-24)."""
    return hour // 6


def get_user_friends(user):
    """Devuelve un QuerySet con todos los amigos aceptados del usuario."""
    accepted = Friendship.objects.filter(
        Q(from_user=user) | Q(to_user=user),
        accepted=True,
    ).values_list('from_user_id', 'to_user_id')

    friend_ids = set()
    for from_id, to_id in accepted:
        friend_ids.add(to_id if from_id == user.id else from_id)

    return User.objects.filter(id__in=friend_ids).select_related('profile').order_by('username')


def _generate_random_vibrant_hex(used_colors):
    for _ in range(50):
        hue = random.random()
        sat = random.uniform(0.65, 0.90)
        light = random.uniform(0.48, 0.62)
        r, g, b = colorsys.hls_to_rgb(hue, light, sat)
        candidate = f'#{int(r * 255):02X}{int(g * 255):02X}{int(b * 255):02X}'
        if candidate not in used_colors:
            return candidate
    return '#A855F7'


def resolve_user_colors(users):
    """Asigna colores únicos a los usuarios para distinguir columnas/leyenda en Social."""
    users_list = list(users)
    color_groups = defaultdict(list)

    for user in users_list:
        profile = get_or_create_profile(user)
        color = (profile.color_hex or '#FFAE00').strip().upper()
        color_groups[color].append(user)

    assigned = {}
    used_colors = set()
    needs_random = []

    for color, group in color_groups.items():
        if len(group) == 1:
            winner = group[0]
        else:
            winner = random.choice(group)
            for loser in group:
                if loser.id != winner.id:
                    needs_random.append(loser)

        assigned[winner.id] = color
        used_colors.add(color)

    available_palette = [c for c in FALLBACK_PALETTE if c not in used_colors]
    random.shuffle(available_palette)

    for user in needs_random:
        if available_palette:
            new_color = available_palette.pop()
        else:
            new_color = _generate_random_vibrant_hex(used_colors)
        assigned[user.id] = new_color
        used_colors.add(new_color)

    return assigned


def _local_day_bounds(target_date):
    tz = timezone.get_current_timezone()
    start_dt = timezone.make_aware(datetime.combine(target_date, time.min), tz)
    end_dt = start_dt + timedelta(days=1)
    return start_dt, end_dt


def _local_week_bounds(target_date):
    """Devuelve (start_dt, end_dt, week_start_date, week_end_date) de lunes a domingo."""
    tz = timezone.get_current_timezone()
    week_start = target_date - timedelta(days=target_date.weekday())
    week_end = week_start + timedelta(days=6)
    start_dt = timezone.make_aware(datetime.combine(week_start, time.min), tz)
    end_dt = start_dt + timedelta(days=7)
    return start_dt, end_dt, week_start, week_end


def get_daily_streak(user, log_type=None):
    """Calcula la racha actual de días seguidos (si hoy aún no fichó, cuenta hasta ayer)."""
    qs = Log.objects.filter(user=user)
    if log_type:
        qs = qs.filter(log_type=log_type)

    dates = set()
    for dt in qs.values_list('created_at', flat=True):
        dates.add(timezone.localtime(dt).date())

    if not dates:
        return 0

    today = timezone.localdate()
    if today in dates:
        cursor = today
    elif (today - timedelta(days=1)) in dates:
        cursor = today - timedelta(days=1)
    else:
        return 0

    streak = 0
    while cursor in dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def get_user_metrics(user, log_type=None):
    """Calcula métricas temporales, media diaria, media semanal, racha y distribución 24h."""
    now = timezone.localtime(timezone.now())
    today = now.date()
    tz = timezone.get_current_timezone()

    start_today = timezone.make_aware(datetime.combine(today, time.min), tz)
    start_week = start_today - timedelta(days=today.weekday())
    start_month = timezone.make_aware(datetime.combine(today.replace(day=1), time.min), tz)
    start_year = timezone.make_aware(datetime.combine(today.replace(month=1, day=1), time.min), tz)

    qs = Log.objects.filter(user=user)
    if log_type:
        qs = qs.filter(log_type=log_type)

    total = qs.count()
    count_today = qs.filter(created_at__gte=start_today).count()
    count_week = qs.filter(created_at__gte=start_week).count()
    count_month = qs.filter(created_at__gte=start_month).count()
    count_year = qs.filter(created_at__gte=start_year).count()

    joined_date = timezone.localtime(user.date_joined).date()
    days_active = max((today - joined_date).days + 1, 1)
    weeks_active = max(days_active / 7.0, 1.0)

    daily_avg = round(total / days_active, 2)
    weekly_avg = round(total / weeks_active, 2)

    hourly_counts = [0] * 24
    for dt in qs.values_list('created_at', flat=True):
        local_dt = timezone.localtime(dt)
        hourly_counts[local_dt.hour] += 1

    peak_hour = None
    if total > 0:
        max_val = max(hourly_counts)
        if max_val > 0:
            peak_hour = hourly_counts.index(max_val)

    return {
        'today': count_today,
        'week': count_week,
        'month': count_month,
        'year': count_year,
        'total': total,
        'daily_avg': daily_avg,
        'weekly_avg': weekly_avg,
        'days_active': days_active,
        'hourly_counts': hourly_counts,
        'peak_hour': peak_hour,
        'streak': get_daily_streak(user, log_type=log_type),
    }


def _find_partner_for_combo(user, log, partner_type, combo_kind, window_start):
    last_same_combo = (
        Log.objects.filter(
            user=user,
            combo_type=combo_kind,
            created_at__lte=log.created_at,
        )
        .exclude(id=log.id)
        .order_by('-created_at')
        .first()
    )

    qs = (
        Log.objects.filter(
            user=user,
            log_type=partner_type,
            created_at__gte=window_start,
            created_at__lte=log.created_at,
        )
        .exclude(id=log.id)
    )

    if last_same_combo:
        qs = qs.filter(created_at__gt=last_same_combo.created_at)

    return qs.order_by('-created_at').first()


def check_combo(user, log):
    """
    Ventana de 2 minutos con dos combos posibles:
    - 'poop_pee': Poop <-> Pee
    - 'pee_wash': Pee <-> Wash (mear en la ducha)
    Devuelve el string del combo disparado o '' si no hay combo.
    """
    window_start = log.created_at - timedelta(minutes=2)
    triggered = ''

    if log.log_type == Log.LogType.POOP:
        if _find_partner_for_combo(user, log, Log.LogType.PEE, Log.ComboType.POOP_PEE, window_start):
            triggered = Log.ComboType.POOP_PEE

    elif log.log_type == Log.LogType.WASH:
        if _find_partner_for_combo(user, log, Log.LogType.PEE, Log.ComboType.PEE_WASH, window_start):
            triggered = Log.ComboType.PEE_WASH

    elif log.log_type == Log.LogType.PEE:
        partner_poop = _find_partner_for_combo(user, log, Log.LogType.POOP, Log.ComboType.POOP_PEE, window_start)
        partner_wash = _find_partner_for_combo(user, log, Log.LogType.WASH, Log.ComboType.PEE_WASH, window_start)

        if partner_poop and partner_wash:
            triggered = (
                Log.ComboType.PEE_WASH
                if partner_wash.created_at >= partner_poop.created_at
                else Log.ComboType.POOP_PEE
            )
        elif partner_wash:
            triggered = Log.ComboType.PEE_WASH
        elif partner_poop:
            triggered = Log.ComboType.POOP_PEE

    if triggered:
        log.is_combo = True
        log.combo_type = triggered
        log.save(update_fields=['is_combo', 'combo_type'])
        return triggered

    return ''


def get_social_chart_data(users, target_date, log_type):
    """
    Prepara los bloques apilados y la leyenda para la vista Social:
    - Poop / Pee: vista diaria con hora exacta (y satisfacción/ubicación para Poop).
    - Wash: vista semanal (lunes a domingo) mostrando el día de la semana en cada bloque.
    """
    users_list = list(users)
    color_map = resolve_user_colors(users_list)
    is_weekly = log_type == Log.LogType.WASH

    if is_weekly:
        start_dt, end_dt, week_start, week_end = _local_week_bounds(target_date)
        date_label = f'{week_start:%d/%m/%Y} – {week_end:%d/%m/%Y}'
        week_start_iso = week_start.strftime('%Y-%m-%d')
        week_end_iso = week_end.strftime('%Y-%m-%d')
    else:
        start_dt, end_dt = _local_day_bounds(target_date)
        date_label = target_date.strftime('%d/%m/%Y')
        week_start_iso = ''
        week_end_iso = ''

    logs = (
        Log.objects.filter(
            user__in=users_list,
            log_type=log_type,
            created_at__gte=start_dt,
            created_at__lt=end_dt,
        )
        .select_related('user', 'user__profile')
        .order_by('created_at')
    )

    logs_by_user = defaultdict(list)
    for log in logs:
        local_dt = timezone.localtime(log.created_at)
        exact_time = local_dt.strftime('%H:%M')
        day_short = WEEKDAY_SHORT_ES[local_dt.weekday()]

        logs_by_user[log.user_id].append({
            'id': log.id,
            'time': day_short if is_weekly else exact_time,
            'exact_time': exact_time,
            'date_short': local_dt.strftime('%d/%m'),
            'hour': local_dt.hour,
            'location': log.location or '',
            'location_label': LOCATION_LABELS.get(log.location, ''),
            'satisfaction': log.satisfaction,
            'satisfaction_emoji': SATISFACTION_EMOJIS.get(log.satisfaction, ''),
        })

    columns = []
    legend = []

    for user in users_list:
        profile = get_or_create_profile(user)
        user_color = color_map[user.id]
        user_blocks = logs_by_user.get(user.id, [])
        avatar_url = profile.avatar.url if profile.avatar else ''
        profile_url = reverse('perfil_usuario', args=[user.username])

        columns.append({
            'user_id': user.id,
            'username': user.username,
            'color': user_color,
            'avatar_url': avatar_url,
            'profile_url': profile_url,
            'blocks': user_blocks,
            'count': len(user_blocks),
        })

        legend.append({
            'user_id': user.id,
            'username': user.username,
            'color': user_color,
            'avatar_url': avatar_url,
            'profile_url': profile_url,
            'count': len(user_blocks),
        })

    columns.sort(key=lambda item: (-item['count'], item['username'].lower()))
    legend.sort(key=lambda item: (-item['count'], item['username'].lower()))

    return {
        'date': target_date.strftime('%Y-%m-%d'),
        'date_label': date_label,
        'is_weekly': is_weekly,
        'week_start': week_start_iso,
        'week_end': week_end_iso,
        'log_type': log_type,
        'columns': columns,
        'legend': legend,
    }


def evaluate_achievements(user, log):
    """
    Evalúa y desbloquea logros tras guardar un Log (Poop, Pee o Wash):
    1. Total acumulado (Poop, Pee, Wash).
    2. Veces acumuladas en la franja de 6h (Poop times, Pee times, Wash times).
    """
    log_type = log.log_type
    already_unlocked_ids = set(
        UserAchievement.objects.filter(user=user).values_list('achievement_id', flat=True)
    )

    newly_unlocked = []

    total_count = Log.objects.filter(user=user, log_type=log_type).count()
    count_candidates = Achievement.objects.filter(
        log_type=log_type,
        rule_type=Achievement.RuleType.COUNT,
        threshold__lte=total_count,
    ).exclude(id__in=already_unlocked_ids)

    for ach in count_candidates:
        _, created = UserAchievement.objects.get_or_create(user=user, achievement=ach)
        if created:
            newly_unlocked.append(ach)

    target_slot = get_time_slot(timezone.localtime(log.created_at).hour)

    slot_count = 0
    for dt in Log.objects.filter(user=user, log_type=log_type).values_list('created_at', flat=True):
        if get_time_slot(timezone.localtime(dt).hour) == target_slot:
            slot_count += 1

    slot_candidates = Achievement.objects.filter(
        log_type=log_type,
        rule_type=Achievement.RuleType.SLOT_COUNT,
        time_slot=target_slot,
        threshold__lte=slot_count,
    ).exclude(id__in=already_unlocked_ids)

    for ach in slot_candidates:
        _, created = UserAchievement.objects.get_or_create(user=user, achievement=ach)
        if created:
            newly_unlocked.append(ach)

    return newly_unlocked


def get_top_achievements_by_category(user):
    """Devuelve el mayor logro conseguido por el usuario en cada uno de los 6 apartados."""
    categories = [
        ('Poop', '💩', Log.LogType.POOP, Achievement.RuleType.COUNT),
        ('Pee', '💧', Log.LogType.PEE, Achievement.RuleType.COUNT),
        ('Wash', '🚿', Log.LogType.WASH, Achievement.RuleType.COUNT),
        ('Poop times', '💩', Log.LogType.POOP, Achievement.RuleType.SLOT_COUNT),
        ('Pee times', '💧', Log.LogType.PEE, Achievement.RuleType.SLOT_COUNT),
        ('Wash times', '🚿', Log.LogType.WASH, Achievement.RuleType.SLOT_COUNT),
    ]

    result = []
    for label, emoji, log_type, rule_type in categories:
        top_ua = (
            UserAchievement.objects.filter(
                user=user,
                achievement__log_type=log_type,
                achievement__rule_type=rule_type,
            )
            .select_related('achievement')
            .order_by('-achievement__threshold', '-unlocked_at')
            .first()
        )
        ach = top_ua.achievement if top_ua else None
        result.append({
            'category': label,
            'emoji': emoji,
            'achievement': ach,
            'slot_label': ach.get_time_slot_display() if (ach and ach.time_slot is not None) else '',
            'icon_url': ach.icon.url if (ach and ach.icon) else '',
            'unlocked_at': top_ua.unlocked_at if top_ua else None,
        })

    return result


# =========================================================
# HISTORIAS CORRIENTES: límite semanal, likes y enlace compartible
# =========================================================

def can_publish_tale_this_week(user):
    """Devuelve (can_publish: bool, next_reset_str: 'dd/mm/yyyy')."""
    today = timezone.localdate()
    start_dt, _end_dt, week_start, _week_end = _local_week_bounds(today)
    next_monday = week_start + timedelta(days=7)
    used = ToiletTale.objects.filter(user=user, created_at__gte=start_dt).exists()
    return (not used), next_monday.strftime('%d/%m/%Y')


def get_user_likes_received(user):
    """Devuelve el total de likes recibidos por un usuario en todas sus Historias corrientes."""
    return TaleLike.objects.filter(tale__user=user).count()


def serialize_tales(tales_iterable, viewer=None):
    """Convierte Historias corrientes a diccionarios anónimos con Like y enlace para compartir."""
    tales_list = list(tales_iterable)
    if not tales_list:
        return []

    tale_ids = [t.id for t in tales_list]
    is_auth = bool(viewer and getattr(viewer, 'is_authenticated', False))

    liked_ids = set()
    if is_auth:
        liked_ids = set(
            TaleLike.objects.filter(user=viewer, tale_id__in=tale_ids).values_list('tale_id', flat=True)
        )

    counts_map = dict(
        TaleLike.objects.filter(tale_id__in=tale_ids)
        .values('tale_id')
        .annotate(c=Count('id'))
        .values_list('tale_id', 'c')
    )

    result = []
    for tale in tales_list:
        result.append({
            'id': tale.id,
            'content': tale.content,
            'location': tale.location or '',
            'location_label': LOCATION_LABELS.get(tale.location, ''),
            'satisfaction': tale.satisfaction,
            'satisfaction_emoji': SATISFACTION_EMOJIS.get(tale.satisfaction, ''),
            'likes_count': counts_map.get(tale.id, 0),
            'is_liked': tale.id in liked_ids,
            'is_own': is_auth and (tale.user_id == viewer.id),
            'like_url': reverse('toggle_tale_like_api', args=[tale.id]),
            'share_url': reverse('tale_detail', args=[tale.id]),
        })

    return result


# =========================================================
# NOTIFICACIONES PERSISTENTES
# =========================================================

def create_notification(user, notif_type, title, message='', emoji='🔔', url=''):
    """Guarda una notificación en el historial del usuario (máx. 50 más recientes)."""
    notif = Notification.objects.create(
        user=user,
        notif_type=notif_type,
        emoji=emoji,
        title=title[:120],
        message=message[:255],
        url=url[:255],
    )
    stale_ids = list(
        Notification.objects.filter(user=user)
        .order_by('-created_at')
        .values_list('id', flat=True)[50:]
    )
    if stale_ids:
        Notification.objects.filter(id__in=stale_ids).delete()
    return notif


def get_unread_notifications_count(user):
    if not user or not user.is_authenticated:
        return 0
    return Notification.objects.filter(user=user, is_read=False).count()


def serialize_notifications(user, limit=30):
    notifs = Notification.objects.filter(user=user).order_by('-created_at')[:limit]
    items = []
    for n in notifs:
        local_dt = timezone.localtime(n.created_at)
        items.append({
            'id': n.id,
            'notif_type': n.notif_type,
            'emoji': n.emoji,
            'title': n.title,
            'message': n.message,
            'url': n.url,
            'is_read': n.is_read,
            'time_label': local_dt.strftime('%d/%m · %H:%M'),
        })
    return items