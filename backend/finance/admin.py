from django.contrib import admin
from .models import Account, Budget, Category, Transaction


@admin.register(Account)
class AccountAdmin(admin.ModelAdmin):
    list_display = ('name', 'user', 'account_type', 'balance', 'card_color', 'created_at')
    list_filter = ('account_type', 'card_color')
    search_fields = ('name', 'user__username')


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'user', 'transaction_type', 'color_hex')
    list_filter = ('transaction_type',)
    search_fields = ('name', 'user__username')


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ('transaction_date', 'user', 'transaction_type', 'amount', 'account', 'to_account', 'category', 'import_source')
    list_filter = ('transaction_type', 'import_source', 'transaction_date')
    search_fields = ('description', 'user__username', 'account__name')
    date_hierarchy = 'transaction_date'


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display = ('category', 'user', 'month', 'year', 'amount_limit', 'updated_at')
    list_filter = ('year', 'month')
    search_fields = ('category__name', 'user__username')
