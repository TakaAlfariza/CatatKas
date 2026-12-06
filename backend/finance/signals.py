from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Account, Category

User = get_user_model()

DEFAULT_CATEGORIES = [
    # INCOME
    ('Gaji Bulanan', Category.TransactionType.INCOME, 'briefcase', '#10b981'),
    ('Proyek Freelance', Category.TransactionType.INCOME, 'laptop', '#06b6d4'),
    ('Imbal Hasil & Cashback', Category.TransactionType.INCOME, 'sparkles', '#8b5cf6'),
    # EXPENSE
    ('Makan & Minum', Category.TransactionType.EXPENSE, 'utensils', '#f59e0b'),
    ('Ngopi & Jajan', Category.TransactionType.EXPENSE, 'coffee', '#ef4444'),
    ('Transportasi', Category.TransactionType.EXPENSE, 'car', '#3b82f6'),
    ('Tagihan & Utilitas', Category.TransactionType.EXPENSE, 'bolt', '#6366f1'),
    ('Belanja Kebutuhan', Category.TransactionType.EXPENSE, 'bag', '#ec4899'),
    ('Langganan & Hiburan', Category.TransactionType.EXPENSE, 'film', '#14b8a6'),
]


@receiver(post_save, sender=User)
def seed_default_user_finance_data(sender, instance, created, **kwargs):
    """
    Sesuai PRD 6.4: Saat pengguna baru mendaftar, sistem otomatis membuatkan
    2 dompet awal (Dompet Tunai, Rekening Utama) serta kategori standar.
    """
    if not created:
        return

    Account.objects.bulk_create([
        Account(
            user=instance,
            name='Rekening Utama',
            account_type=Account.AccountType.BANK,
            card_color='blue',
            balance=Decimal('0.00'),
        ),
        Account(
            user=instance,
            name='Dompet Tunai',
            account_type=Account.AccountType.CASH,
            card_color='amber',
            balance=Decimal('0.00'),
        ),
    ])

    Category.objects.bulk_create([
        Category(
            user=instance,
            name=name,
            transaction_type=tx_type,
            icon=icon,
            color_hex=color_hex,
        )
        for name, tx_type, icon, color_hex in DEFAULT_CATEGORIES
    ])
