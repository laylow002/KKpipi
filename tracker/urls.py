from django.urls import path

from . import views

urlpatterns = [
    path('', views.inicio, name='inicio'),
    path('social/', views.social, name='social'),

    # Historias corrientes (feed anónimo + enlace individual compartible)
    path('historias/', views.toilet_tales, name='toilet_tales'),
    path('historias/<int:tale_id>/', views.tale_detail, name='tale_detail'),
    path('api/facts/<int:fact_id>/save/', views.toggle_fact_save_api, name='toggle_fact_save_api'),

    # Perfil propio y perfiles públicos de otros usuarios
    path('perfil/', views.perfil, name='perfil'),
    path('perfil/editar/', views.update_profile, name='update_profile'),
    path('perfil/password/', views.change_password, name='change_password'),
    path('perfil/<str:username>/', views.perfil, name='perfil_usuario'),

    # Autenticación
    path('acceso/', views.auth_view, name='login'),
    path('salir/', views.logout_view, name='logout'),

    # Amigos
    path('amigos/enviar/', views.send_friend_request, name='send_friend_request'),
    path('amigos/eliminar/<int:user_id>/', views.remove_friend, name='remove_friend'),
    path('amigos/<int:friendship_id>/<str:action>/', views.respond_friend_request, name='respond_friend_request'),

    # Grupos
    path('grupos/crear/', views.create_group, name='create_group'),
    path('grupos/unirse/', views.join_group, name='join_group'),
    path('grupos/<int:group_id>/salir/', views.leave_group, name='leave_group'),

    # Endpoints JSON: registros, valoraciones, gráfica social y notificaciones
    path('api/log/', views.create_log_api, name='create_log_api'),
    path('api/log/<int:log_id>/details/', views.update_log_details_api, name='update_log_details_api'),
    path('api/log/<int:log_id>/delete/', views.delete_log_api, name='delete_log_api'),
    path('api/social-chart/', views.social_chart_api, name='social_chart_api'),
    path('api/social-live/', views.social_live_api, name='social_live_api'),
    path('api/notifications/', views.notifications_api, name='notifications_api'),
    path('api/notifications/read/', views.mark_notifications_read_api, name='mark_notifications_read_api'),
    path('api/notifications/clear/', views.clear_notifications_api, name='clear_notifications_api'),

    # Endpoints JSON: Historias corrientes (random, like = guardar, borrado)
    path('api/historias/random/', views.tales_random_api, name='tales_random_api'),
    path('api/historias/<int:tale_id>/like/', views.toggle_tale_like_api, name='toggle_tale_like_api'),
    path('api/historias/<int:tale_id>/delete/', views.delete_tale_api, name='delete_tale_api'),
]