from django.contrib import admin

from .models import (
    Achievement,
    Friendship,
    Group,
    Log,
    Notification,
    Profile,
    TaleLike,
    ToiletTale,
    UserAchievement,
)


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'color_hex', 'avatar')
    search_fields = ('user__username',)


@admin.register(Friendship)
class FriendshipAdmin(admin.ModelAdmin):
    list_display = ('from_user', 'to_user', 'accepted', 'created_at')
    list_filter = ('accepted',)
    search_fields = ('from_user__username', 'to_user__username')


@admin.register(Group)
class GroupAdmin(admin.ModelAdmin):
    list_display = ('name', 'code', 'created_by', 'created_at')
    search_fields = ('name', 'code', 'created_by__username')
    filter_horizontal = ('members',)


@admin.register(Log)
class LogAdmin(admin.ModelAdmin):
    list_display = ('user', 'log_type', 'location', 'satisfaction', 'is_combo', 'combo_type', 'created_at')
    list_filter = ('log_type', 'location', 'satisfaction', 'is_combo', 'combo_type', 'created_at')
    search_fields = ('user__username',)


@admin.register(Achievement)
class AchievementAdmin(admin.ModelAdmin):
    list_display = ('title', 'log_type', 'rule_type', 'time_slot', 'threshold', 'icon')
    list_filter = ('log_type', 'rule_type', 'time_slot')
    search_fields = ('title', 'code')


@admin.register(UserAchievement)
class UserAchievementAdmin(admin.ModelAdmin):
    list_display = ('user', 'achievement', 'unlocked_at')
    list_filter = ('achievement__log_type', 'achievement__rule_type')
    search_fields = ('user__username', 'achievement__title')


@admin.register(ToiletTale)
class ToiletTaleAdmin(admin.ModelAdmin):
    list_display = ('user', 'content', 'location', 'satisfaction', 'created_at')
    list_filter = ('location', 'satisfaction', 'created_at')
    search_fields = ('user__username', 'content')


@admin.register(TaleLike)
class TaleLikeAdmin(admin.ModelAdmin):
    list_display = ('user', 'tale', 'created_at')
    search_fields = ('user__username', 'tale__content')


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('user', 'notif_type', 'title', 'is_read', 'created_at')
    list_filter = ('notif_type', 'is_read', 'created_at')
    search_fields = ('user__username', 'title', 'message')