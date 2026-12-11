import colorsys
import io
import random
import secrets
from collections import defaultdict
from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.db.models import Q
from django.urls import reverse
from django.utils import timezone
from PIL import Image, ImageOps

from .models import Achievement, Friendship, Log, Profile, UserAchievement

User = get_user_model()

FALLBACK_PALETTE = [
    '#FFAE00', '#8B3DFF', '#10B981', '#EF4444',
    '#3B82F6', '#EC4899', '#06B6D4', '#F97316',
    '#84CC16', '#14B8A6', '#6366F1', '#D946EF',
    '#F43F5E', '#0EA5E9', '#EAB308', '#22C55E',
]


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
    """Asigna colores únicos a los usuarios para distinguir las columnas/leyenda en Social."""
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
    """Calcula todas las métricas temporales, racha diaria y distribución 24h."""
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
    daily_avg = round(total / days_active, 2)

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
        'days_active': days_active,
        'hourly_counts': hourly_counts,
        'peak_hour': peak_hour,
        'streak': get_daily_streak(user, log_type=log_type),
    }


def check_combo(user, log):
    """
    Activa COMBO solo si existe un registro del tipo contrario en los últimos 5 min
    y posterior al último COMBO, reiniciando el cooldown para que pee -> poop -> pee
    no vuelva a saltar en el segundo pee.
    """
    opposite_type = (
        Log.LogType.PEE if log.log_type == Log.LogType.POOP else Log.LogType.POOP
    )
    window_start = log.created_at - timedelta(minutes=5)

    last_combo = (
        Log.objects.filter(
            user=user,
            is_combo=True,
            created_at__lte=log.created_at,
        )
        .exclude(id=log.id)
        .order_by('-created_at')
        .first()
    )

    qs = (
        Log.objects.filter(
            user=user,
            log_type=opposite_type,
            created_at__gte=window_start,
            created_at__lte=log.created_at,
        )
        .exclude(id=log.id)
    )

    if last_combo:
        qs = qs.filter(created_at__gt=last_combo.created_at)

    if qs.exists():
        log.is_combo = True
        log.save(update_fields=['is_combo'])
        return True

    return False


def get_daily_slime_chart_data(users, target_date, log_type):
    """Prepara los bloques apilados del día y la leyenda para la vista Social."""
    users_list = list(users)
    color_map = resolve_user_colors(users_list)
    start_dt, end_dt = _local_day_bounds(target_date)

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
        logs_by_user[log.user_id].append({
            'id': log.id,
            'time': local_dt.strftime('%H:%M'),
            'hour': local_dt.hour,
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
        'date_label': target_date.strftime('%d/%m/%Y'),
        'log_type': log_type,
        'columns': columns,
        'legend': legend,
    }


def evaluate_achievements(user, log):
    """
    Evalúa y desbloquea logros tras guardar un Log:
    1. Poop / Pee: cantidad acumulada.
    2. Poop in a row / Pee in a row: días seguidos en la misma franja de 6h.
    """
    log_type = log.log_type
    already_unlocked_ids = set(
        UserAchievement.objects.filter(user=user).values_list('achievement_id', flat=True)
    )

    newly_unlocked = []

    # 1) Logros de cantidad acumulada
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

    # 2) Logros de racha por franja de 6 horas
    target_local = timezone.localtime(log.created_at)
    target_slot = get_time_slot(target_local.hour)
    target_date = target_local.date()

    matching_dates = set()
    user_logs = Log.objects.filter(
        user=user,
        log_type=log_type,
        created_at__lte=log.created_at,
    ).values_list('created_at', flat=True)

    for dt in user_logs:
        local_dt = timezone.localtime(dt)
        if get_time_slot(local_dt.hour) == target_slot:
            matching_dates.add(local_dt.date())

    streak_days = 0
    cursor_day = target_date
    while cursor_day in matching_dates:
        streak_days += 1
        cursor_day -= timedelta(days=1)

    streak_candidates = Achievement.objects.filter(
        log_type=log_type,
        rule_type=Achievement.RuleType.SAME_HOUR_STREAK,
        time_slot=target_slot,
        threshold__lte=streak_days,
    ).exclude(id__in=already_unlocked_ids)

    for ach in streak_candidates:
        _, created = UserAchievement.objects.get_or_create(user=user, achievement=ach)
        if created:
            newly_unlocked.append(ach)

    return newly_unlocked


def get_top_achievements_by_category(user):
    """Devuelve el mayor logro conseguido por el usuario en cada uno de los 4 apartados."""
    categories = [
        ('Poop', '💩', Log.LogType.POOP, Achievement.RuleType.COUNT),
        ('Pee', '💧', Log.LogType.PEE, Achievement.RuleType.COUNT),
        ('Poop in a row', '💩', Log.LogType.POOP, Achievement.RuleType.SAME_HOUR_STREAK),
        ('Pee in a row', '💧', Log.LogType.PEE, Achievement.RuleType.SAME_HOUR_STREAK),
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
            'icon_url': ach.icon.url if (ach and ach.icon) else '',
            'unlocked_at': top_ua.unlocked_at if top_ua else None,
        })

    return result