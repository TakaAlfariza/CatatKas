from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from finance.models import Account, Budget
from finance.services.transactions import create_transaction_atomic

User = get_user_model()


class Command(BaseCommand):
    help = 'Membuat akun admin & user demo (raka_pratama) beserta data awal CatatKas.'

    def handle(self, *args, **options):
        if not User.objects.filter(username='admin').exists():
            User.objects.create_superuser('admin', 'admin@catatkas.id', 'admin123')
            self.stdout.write(self.style.SUCCESS('Superuser dibuat: admin / admin123'))

        user, _ = User.objects.get_or_create(
            username='raka_pratama',
            defaults={'email': 'raka@catatkas.id', 'first_name': 'Raka Pratama'},
        )
        user.set_password('catatkas123')
        user.email = 'raka@catatkas.id'
        user.first_name = 'Raka Pratama'
        user.save()

        if user.transactions.exists():
            self.stdout.write('Data demo untuk raka_pratama sudah tersedia.')
            return

        acc_bca = user.accounts.filter(name__in=['Rekening Utama', 'BCA Utama']).first()
        if acc_bca:
            acc_bca.name = 'BCA Utama'
            acc_bca.balance = Decimal('7835000')
            acc_bca.save()
        else:
            acc_bca = Account.objects.create(
                user=user, name='BCA Utama', account_type='BANK', card_color='blue', balance=Decimal('7835000')
            )

        acc_cash = user.accounts.filter(name='Dompet Tunai').first()
        if acc_cash:
            acc_cash.balance = Decimal('680000')
            acc_cash.save()
        else:
            acc_cash = Account.objects.create(
                user=user, name='Dompet Tunai', account_type='CASH', card_color='amber', balance=Decimal('680000')
            )

        acc_gopay, _ = Account.objects.get_or_create(
            user=user,
            name='GoPay',
            defaults={'account_type': 'EWALLET', 'card_color': 'emerald', 'balance': Decimal('2935000')},
        )
        acc_bibit, _ = Account.objects.get_or_create(
            user=user,
            name='Bibit Reksa Dana',
            defaults={'account_type': 'INVESTMENT', 'card_color': 'purple', 'balance': Decimal('20000000')},
        )

        cats = {c.name: c for c in user.categories.all()}

        for cat_name, limit in [
            ('Makan & Minum', '2000000'),
            ('Ngopi & Jajan', '400000'),
            ('Transportasi', '900000'),
            ('Tagihan & Utilitas', '1500000'),
        ]:
            if cat_name in cats:
                Budget.objects.get_or_create(
                    user=user,
                    category=cats[cat_name],
                    month=12,
                    year=2026,
                    defaults={'amount_limit': Decimal(limit)},
                )

        seed_txs = [
            {
                'account_id': acc_bca.id,
                'category_id': cats['Gaji Bulanan'].id,
                'transaction_type': 'INCOME',
                'amount': '11500000',
                'transaction_date': '2026-12-01',
                'description': 'Gaji Bulan Desember 2026 - PT Kreasi Digital',
                'import_source': 'CSV',
            },
            {
                'account_id': acc_bca.id,
                'to_account_id': acc_bibit.id,
                'transaction_type': 'TRANSFER',
                'amount': '2500000',
                'transaction_date': '2026-12-01',
                'description': 'Autodebit tabungan investasi bulanan ke Bibit',
                'import_source': 'MANUAL',
            },
            {
                'account_id': acc_bca.id,
                'to_account_id': acc_gopay.id,
                'transaction_type': 'TRANSFER',
                'amount': '1000000',
                'transaction_date': '2026-12-02',
                'description': 'Top Up saldo GoPay',
                'import_source': 'CSV',
            },
            {
                'account_id': acc_bca.id,
                'category_id': cats['Tagihan & Utilitas'].id,
                'transaction_type': 'EXPENSE',
                'amount': '985000',
                'transaction_date': '2026-12-02',
                'description': 'Listrik PLN Pascabayar & Wi-Fi Biznet',
                'import_source': 'CSV',
            },
            {
                'account_id': acc_gopay.id,
                'category_id': cats['Makan & Minum'].id,
                'transaction_type': 'EXPENSE',
                'amount': '1710000',
                'transaction_date': '2026-12-04',
                'description': 'Superindo & makan mingguan',
                'import_source': 'OCR',
            },
            {
                'account_id': acc_gopay.id,
                'category_id': cats['Ngopi & Jajan'].id,
                'transaction_type': 'EXPENSE',
                'amount': '460000',
                'transaction_date': '2026-12-05',
                'description': 'Kopi Kenangan & Fore Coffee',
                'import_source': 'OCR',
            },
            {
                'account_id': acc_gopay.id,
                'category_id': cats['Transportasi'].id,
                'transaction_type': 'EXPENSE',
                'amount': '340000',
                'transaction_date': '2026-12-05',
                'description': 'GoRide & BBM Pertamax',
                'import_source': 'MANUAL',
            },
        ]

        for tx_data in seed_txs:
            create_transaction_atomic(user, tx_data)

        self.stdout.write(self.style.SUCCESS('Data demo berhasil diisi untuk user: raka_pratama / catatkas123'))
