import random
import secrets
import string

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


DEFAULT_COLORS = [
    '#FFAE00',
    '#8B3DFF',
    '#10B981',
    '#EF4444',
    '#3B82F6',
    '#EC4899',
    '#06B6D4',
    '#F97316',
]

SATISFACTION_EMOJIS = {
    1: '😵',
    2: '😕',
    3: '😐',
    4: '😀',
    5: '🤩',
}


def generate_default_color():
    return random.choice(DEFAULT_COLORS)


def generate_group_code():
    alphabet = string.ascii_uppercase + string.digits
    return ''.join(secrets.choice(alphabet) for _ in range(6))


class Profile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    avatar = models.ImageField(
        upload_to='avatars/',
        blank=True,
        null=True,
    )
    color_hex = models.CharField(
        max_length=7,
        default=generate_default_color,
        help_text='Color interno para la leyenda de gráficas',
    )

    def __str__(self):
        return f'Perfil de {self.user.username}'


class Friendship(models.Model):
    from_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='friendships_sent',
    )
    to_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='friendships_received',
    )
    accepted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['from_user', 'to_user'],
                name='unique_friendship_pair',
            )
        ]

    def clean(self):
        if self.from_user_id == self.to_user_id:
            raise ValidationError('No puedes añadirte a ti mismo como amigo.')

    def __str__(self):
        estado = 'Aceptada' if self.accepted else 'Pendiente'
        return f'{self.from_user.username} -> {self.to_user.username} ({estado})'


class Group(models.Model):
    name = models.CharField(max_length=80)
    code = models.CharField(
        max_length=10,
        unique=True,
        default=generate_group_code,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_groups',
    )
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='tracker_groups',
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.name} ({self.code})'


class Log(models.Model):
    class LogType(models.TextChoices):
        POOP = 'poop', 'Poop'
        PEE = 'pee', 'Pee'
        WASH = 'wash', 'Wash'

    class ComboType(models.TextChoices):
        NONE = '', 'Ninguno'
        POOP_PEE = 'poop_pee', 'Poop + Pee'
        PEE_WASH = 'pee_wash', 'Pee en la ducha'

    class Location(models.TextChoices):
        HOME = 'home', 'En casa'
        AWAY = 'away', 'Fuera de casa'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='logs',
    )
    log_type = models.CharField(
        max_length=10,
        choices=LogType.choices,
        db_index=True,
    )
    is_combo = models.BooleanField(
        default=False,
        db_index=True,
        help_text='Marca si este registro disparó un COMBO para reiniciar el cooldown',
    )
    combo_type = models.CharField(
        max_length=20,
        choices=ComboType.choices,
        blank=True,
        default='',
        db_index=True,
    )
    location = models.CharField(
        max_length=10,
        choices=Location.choices,
        blank=True,
        default='',
    )
    satisfaction = models.PositiveSmallIntegerField(
        blank=True,
        null=True,
        help_text='Nivel de satisfacción del 1 al 5 (solo Poop)',
    )
    created_at = models.DateTimeField(
        default=timezone.now,
        db_index=True,
    )

    class Meta:
        ordering = ['-created_at']

    @property
    def satisfaction_emoji(self):
        return SATISFACTION_EMOJIS.get(self.satisfaction, '')

    def __str__(self):
        local_dt = timezone.localtime(self.created_at)
        return f'{self.user.username} - {self.get_log_type_display()} ({local_dt:%d/%m/%Y %H:%M})'


class Achievement(models.Model):
    class RuleType(models.TextChoices):
        COUNT = 'count', 'Total'
        SLOT_COUNT = 'slot_count', 'Veces por franja (6h)'

    class TimeSlot(models.IntegerChoices):
        NIGHT = 0, '00:00 – 06:00'
        MORNING = 1, '06:00 – 12:00'
        AFTERNOON = 2, '12:00 – 18:00'
        EVENING = 3, '18:00 – 24:00'

    code = models.SlugField(max_length=64, unique=True)
    title = models.CharField(max_length=120)
    description = models.CharField(max_length=255)
    log_type = models.CharField(
        max_length=10,
        choices=Log.LogType.choices,
    )
    rule_type = models.CharField(
        max_length=24,
        choices=RuleType.choices,
    )
    time_slot = models.PositiveSmallIntegerField(
        choices=TimeSlot.choices,
        blank=True,
        null=True,
        help_text='Franja de 6h para logros de horario',
    )
    threshold = models.PositiveIntegerField()
    icon = models.ImageField(
        upload_to='badges/',
        blank=True,
        null=True,
        help_text='Sube aquí la insignia personalizada de este logro',
    )

    class Meta:
        ordering = ['log_type', 'rule_type', 'time_slot', 'threshold']

    def __str__(self):
        return self.title


class UserAchievement(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='unlocked_achievements',
    )
    achievement = models.ForeignKey(
        Achievement,
        on_delete=models.CASCADE,
        related_name='unlocked_by',
    )
    unlocked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-unlocked_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'achievement'],
                name='unique_user_achievement',
            )
        ]

    def __str__(self):
        return f'{self.user.username} - {self.achievement.title}'


class ToiletTale(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='toilet_tales',
    )
    log = models.OneToOneField(
        Log,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='toilet_tale',
    )
    content = models.CharField(max_length=280)
    location = models.CharField(
        max_length=10,
        choices=Log.Location.choices,
        blank=True,
        default='',
    )
    satisfaction = models.PositiveSmallIntegerField(
        blank=True,
        null=True,
    )
    created_at = models.DateTimeField(
        default=timezone.now,
        db_index=True,
    )

    class Meta:
        ordering = ['-created_at']

    @property
    def satisfaction_emoji(self):
        return SATISFACTION_EMOJIS.get(self.satisfaction, '')

    def __str__(self):
        return f'{self.user.username}: {self.content[:40]}'


class TaleLike(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='tale_likes',
    )
    tale = models.ForeignKey(
        ToiletTale,
        on_delete=models.CASCADE,
        related_name='likes',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'tale'],
                name='unique_tale_like',
            )
        ]

    def __str__(self):
        return f'{self.user.username} ♥ Historia #{self.tale_id}'


class Notification(models.Model):
    class NotifType(models.TextChoices):
        FRIEND_REQUEST = 'friend_request', 'Solicitud de amistad'
        FRIEND_ACCEPTED = 'friend_accepted', 'Amistad aceptada'
        TALE_LIKE = 'tale_like', 'Me gusta en historia'
        ACHIEVEMENT = 'achievement', 'Logro desbloqueado'
        COMBO = 'combo', 'Combo'
        INFO = 'info', 'Aviso'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    notif_type = models.CharField(
        max_length=24,
        choices=NotifType.choices,
        default=NotifType.INFO,
    )
    emoji = models.CharField(max_length=12, default='🔔')
    title = models.CharField(max_length=120)
    message = models.CharField(max_length=255, blank=True, default='')
    url = models.CharField(max_length=255, blank=True, default='')
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.username} · {self.title}'

class SavedFact(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='saved_facts',
    )
    fact_id = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'fact_id')
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.username} · Fact #{self.fact_id}'