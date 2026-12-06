from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.health_view, name='api-health'),
    path('auth/register/', views.auth_register_view, name='api-auth-register'),
    path('auth/login/', views.auth_login_view, name='api-auth-login'),
    path('auth/logout/', views.auth_logout_view, name='api-auth-logout'),
    path('bootstrap/', views.bootstrap_view, name='api-bootstrap'),
    path('accounts/', views.accounts_list_create_view, name='api-accounts'),
    path('accounts/<uuid:pk>/', views.account_detail_view, name='api-account-detail'),
    path('categories/', views.categories_list_create_view, name='api-categories'),
    path('categories/<uuid:pk>/', views.category_detail_view, name='api-category-detail'),
    path('transactions/', views.transactions_list_create_view, name='api-transactions'),
    path('transactions/<uuid:pk>/', views.transaction_detail_view, name='api-transaction-detail'),
    path('transactions/export-csv/', views.transactions_export_csv_view, name='api-transactions-export-csv'),
    path('budgets/', views.budgets_list_upsert_view, name='api-budgets'),
    path('budgets/<uuid:pk>/', views.budget_detail_view, name='api-budget-detail'),
    path('ocr/scan/', views.ocr_scan_view, name='api-ocr-scan'),
    path('csv/preview/', views.csv_preview_view, name='api-csv-preview'),
    path('csv/import/', views.csv_import_view, name='api-csv-import'),
]
