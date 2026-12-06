import uuid
from decimal import Decimal
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Account(models.Model):
    class AccountType(models.TextChoices):
        BANK = 'BANK', 'Rekening Bank'
        EWALLET = 'EWALLET', 'E-Wallet'
        CASH = 'CASH', 'Uang Tunai'
        INVESTMENT = 'INVESTMENT', 'Investasi'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='accounts',
    )
    name = models.CharField(max_length=100)
    account_type = models.CharField(
        max_length=20,
        choices=AccountType.choices,
        default=AccountType.BANK,
    )
    card_color = models.CharField(max_length=30, default='blue')
    balance = models.DecimalField(max_digits=15, decimal_places=2, default=Decimal('0.00'))
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f'{self.name} ({self.user.username})'


class Category(models.Model):
    class TransactionType(models.TextChoices):
        INCOME = 'INCOME', 'Pemasukan'
        EXPENSE = 'EXPENSE', 'Pengeluaran'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='categories',
    )
    name = models.CharField(max_length=100)
    transaction_type = models.CharField(max_length=10, choices=TransactionType.choices)
    icon = models.CharField(max_length=50, default='tag')
    color_hex = models.CharField(max_length=7, default='#6366F1')

    class Meta:
        ordering = ['transaction_type', 'name']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'name', 'transaction_type'],
                name='unique_user_category',
            )
        ]

    def __str__(self):
        return f'{self.name} [{self.transaction_type}]'


class Transaction(models.Model):
    class TransactionType(models.TextChoices):
        INCOME = 'INCOME', 'Pemasukan'
        EXPENSE = 'EXPENSE', 'Pengeluaran'
        TRANSFER = 'TRANSFER', 'Transfer'

    class ImportSource(models.TextChoices):
        MANUAL = 'MANUAL', 'Manual'
        OCR = 'OCR', 'Scan Struk OCR'
        CSV = 'CSV', 'Impor Mutasi CSV'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='transactions',
    )
    account = models.ForeignKey(
        Account,
        on_delete=models.PROTECT,
        related_name='outgoing_transactions',
    )
    to_account = models.ForeignKey(
        Account,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='incoming_transfers',
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='transactions',
    )
    transaction_type = models.CharField(max_length=10, choices=TransactionType.choices)
    amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    transaction_date = models.DateField(db_index=True)
    description = models.TextField(blank=True)
    receipt_image = models.ImageField(upload_to='receipts/%Y/%m/', null=True, blank=True)
    import_source = models.CharField(
        max_length=10,
        choices=ImportSource.choices,
        default=ImportSource.MANUAL,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-transaction_date', '-created_at']

    def clean(self):
        if self.amount is None or self.amount <= 0:
            raise ValidationError('Nominal transaksi harus lebih besar dari 0.')
        if self.transaction_type == self.TransactionType.TRANSFER:
            if not self.to_account_id:
                raise ValidationError('Dompet tujuan wajib diisi untuk transaksi Transfer.')
            if self.account_id == self.to_account_id:
                raise ValidationError('Dompet sumber dan tujuan tidak boleh sama.')
        else:
            if self.to_account_id is not None:
                raise ValidationError('to_account hanya boleh diisi untuk transaksi Transfer.')

    def __str__(self):
        return f'{self.transaction_type} {self.amount} ({self.transaction_date})'


class Budget(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='budgets',
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.CASCADE,
        related_name='budgets',
    )
    amount_limit = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    month = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(12)]
    )
    year = models.PositiveIntegerField(validators=[MinValueValidator(2000)])
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-year', '-month']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'category', 'month', 'year'],
                name='unique_monthly_budget',
            )
        ]

    def __str__(self):
        return f'{self.category.name} {self.month}/{self.year}: {self.amount_limit}'
