"""
Service layer transaksi atomik sesuai PRD Section 6.1:
Seluruh create, update, delete, dan bulk CSV import wajib dibungkus
dalam transaction.atomic() menggunakan F('balance') agar bebas race condition.
"""

from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F
from finance.models import Account, Category, Transaction


def _apply_balance_delta(account_id, to_account_id, tx_type, amount, multiplier=1):
    delta = Decimal(amount) * multiplier
    if tx_type == Transaction.TransactionType.INCOME:
        Account.objects.filter(pk=account_id).update(balance=F('balance') + delta)
    elif tx_type == Transaction.TransactionType.EXPENSE:
        Account.objects.filter(pk=account_id).update(balance=F('balance') - delta)
    elif tx_type == Transaction.TransactionType.TRANSFER:
        Account.objects.filter(pk=account_id).update(balance=F('balance') - delta)
        Account.objects.filter(pk=to_account_id).update(balance=F('balance') + delta)


def _validate_ownership_and_payload(user, data):
    tx_type = data.get('transaction_type')
    if tx_type not in (
        Transaction.TransactionType.INCOME,
        Transaction.TransactionType.EXPENSE,
        Transaction.TransactionType.TRANSFER,
    ):
        raise ValidationError('Tipe transaksi tidak valid.')

    amount = Decimal(str(data.get('amount') or '0'))
    if amount <= 0:
        raise ValidationError('Nominal transaksi harus lebih besar dari 0.')

    account = Account.objects.select_for_update().filter(pk=data.get('account_id'), user=user).first()
    if not account:
        raise ValidationError('Dompet sumber tidak ditemukan.')

    to_account = None
    category = None
    if tx_type == Transaction.TransactionType.TRANSFER:
        to_acc_id = data.get('to_account_id')
        if not to_acc_id or str(to_acc_id) == str(account.id):
            raise ValidationError('Dompet tujuan transfer harus berbeda dari dompet sumber.')
        to_account = Account.objects.select_for_update().filter(pk=to_acc_id, user=user).first()
        if not to_account:
            raise ValidationError('Dompet tujuan tidak ditemukan.')
    else:
        cat_id = data.get('category_id')
        if cat_id:
            category = Category.objects.filter(pk=cat_id, user=user).first()
            if not category:
                raise ValidationError('Kategori tidak ditemukan.')

    return {
        'tx_type': tx_type,
        'amount': amount,
        'account': account,
        'to_account': to_account,
        'category': category,
        'transaction_date': data.get('transaction_date'),
        'description': (data.get('description') or '').strip(),
        'import_source': data.get('import_source') or Transaction.ImportSource.MANUAL,
        'receipt_image': data.get('receipt_image'),
    }


@transaction.atomic
def create_transaction_atomic(user, data):
    validated = _validate_ownership_and_payload(user, data)
    tx = Transaction(
        user=user,
        account=validated['account'],
        to_account=validated['to_account'],
        category=validated['category'],
        transaction_type=validated['tx_type'],
        amount=validated['amount'],
        transaction_date=validated['transaction_date'],
        description=validated['description'],
        import_source=validated['import_source'],
    )
    if validated['receipt_image']:
        tx.receipt_image = validated['receipt_image']
    tx.full_clean()
    tx.save()

    _apply_balance_delta(
        tx.account_id,
        tx.to_account_id,
        tx.transaction_type,
        tx.amount,
        multiplier=1,
    )
    return tx


@transaction.atomic
def update_transaction_atomic(user, tx_instance, data):
    # Kunci dompet lama dan baru untuk mencegah race condition
    _ = list(Account.objects.select_for_update().filter(user=user, pk__in=[tx_instance.account_id, tx_instance.to_account_id]))

    # Rollback efek saldo transaksi lama
    _apply_balance_delta(
        tx_instance.account_id,
        tx_instance.to_account_id,
        tx_instance.transaction_type,
        tx_instance.amount,
        multiplier=-1,
    )

    validated = _validate_ownership_and_payload(user, data)
    tx_instance.account = validated['account']
    tx_instance.to_account = validated['to_account']
    tx_instance.category = validated['category']
    tx_instance.transaction_type = validated['tx_type']
    tx_instance.amount = validated['amount']
    tx_instance.transaction_date = validated['transaction_date']
    tx_instance.description = validated['description']
    if validated['receipt_image']:
        tx_instance.receipt_image = validated['receipt_image']
    tx_instance.full_clean()
    tx_instance.save()

    # Terapkan efek saldo transaksi baru
    _apply_balance_delta(
        tx_instance.account_id,
        tx_instance.to_account_id,
        tx_instance.transaction_type,
        tx_instance.amount,
        multiplier=1,
    )
    return tx_instance


@transaction.atomic
def delete_transaction_atomic(user, tx_instance):
    _ = list(Account.objects.select_for_update().filter(user=user, pk__in=[tx_instance.account_id, tx_instance.to_account_id]))
    _apply_balance_delta(
        tx_instance.account_id,
        tx_instance.to_account_id,
        tx_instance.transaction_type,
        tx_instance.amount,
        multiplier=-1,
    )
    tx_instance.delete()


@transaction.atomic
def bulk_import_transactions_atomic(user, items):
    created = []
    for item in items:
        item_payload = {**item, 'import_source': Transaction.ImportSource.CSV}
        tx = create_transaction_atomic(user, item_payload)
        created.append(tx)
    return created
