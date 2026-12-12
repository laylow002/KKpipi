from django.urls import path

from . import views

urlpatterns = [
    path('', views.inicio, name='inicio'),
    path('social/', views.social, name='social'),
    path('tales/', views.toilet_tales, name='toilet_tales'),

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

    # Endpoints JSON: registros, valoraciones y gráfica social
    path('api/log/', views.create_log_api, name='create_log_api'),
    path('api/log/<int:log_id>/details/', views.update_log_details_api, name='update_log_details_api'),
    path('api/log/<int:log_id>/delete/', views.delete_log_api, name='delete_log_api'),
    path('api/social-chart/', views.social_chart_api, name='social_chart_api'),
    path('api/social-live/', views.social_live_api, name='social_live_api'),
    path('api/notifications/', views.notifications_api, name='notifications_api'),

    # Endpoints JSON: Toilet Tales (random, likes, guardados, borrado)
    path('api/tales/random/', views.tales_random_api, name='tales_random_api'),
    path('api/tales/<int:tale_id>/like/', views.toggle_tale_like_api, name='toggle_tale_like_api'),
    path('api/tales/<int:tale_id>/save/', views.toggle_tale_save_api, name='toggle_tale_save_api'),
    path('api/tales/<int:tale_id>/delete/', views.delete_tale_api, name='delete_tale_api'),
]