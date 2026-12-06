"""URL configuration for catatkas_project."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.generic import TemplateView
from django.views.static import serve

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('finance.urls')),
    # Sajikan file frontend statis (assets/ & js/), login.html, demo (/demo/), dan index.html di root
    re_path(r'^(?:login/|demo/)?assets/(?P<path>.*)$', serve, {'document_root': settings.FRONTEND_DIR / 'assets'}),
    re_path(r'^(?:login/|demo/)?js/(?P<path>.*)$', serve, {'document_root': settings.FRONTEND_DIR / 'js'}),
    path('login/', TemplateView.as_view(template_name='login.html'), name='frontend-login'),
    path('login.html', TemplateView.as_view(template_name='login.html'), name='frontend-login-html'),
    path('demo/', TemplateView.as_view(template_name='index.html'), name='frontend-demo'),
    path('demo', TemplateView.as_view(template_name='index.html'), name='frontend-demo-noslash'),
    path('', TemplateView.as_view(template_name='index.html'), name='frontend-home'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
