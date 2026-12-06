import json
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse

from .models import Account, Budget, Category, Transaction
from .services.parsers import parse_mutation_csv, parse_ocr_text
from .services.transactions import (
    create_transaction_atomic,
    delete_transaction_atomic,
    update_transaction_atomic,
)

User = get_user_model()


class CatatKasBackendTests(TestCase):
    def setUp(self):
        self.user_a = User.objects.create_user(username='user_a', email='a@test.id', password='password123')
        self.user_b = User.objects.create_user(username='user_b', email='b@test.id', password='password123')
        self.acc_bank = self.user_a.accounts.get(name='Rekening Utama')
        self.acc_cash = self.user_a.accounts.get(name='Dompet Tunai')
        self.cat_exp = self.user_a.categories.filter(transaction_type='EXPENSE').first()
        self.cat_inc = self.user_a.categories.filter(transaction_type='INCOME').first()

    def test_signal_seeds_default_wallets_and_categories(self):
        self.assertEqual(self.user_a.accounts.count(), 2)
        self.assertTrue(self.user_a.categories.filter(transaction_type='EXPENSE').exists())
        self.assertTrue(self.user_a.categories.filter(transaction_type='INCOME').exists())

    def test_atomic_income_expense_transfer_and_delete(self):
        # 1. Income +1.000.000 ke Rekening Utama
        tx_in = create_transaction_atomic(self.user_a, {
            'account_id': self.acc_bank.id,
            'category_id': self.cat_inc.id,
            'transaction_type': 'INCOME',
            'amount': '1000000',
            'transaction_date': '2026-12-06',
            'description': 'Gaji',
        })
        self.acc_bank.refresh_from_db()
        self.assertEqual(self.acc_bank.balance, Decimal('1000000.00'))

        # 2. Transfer 300.000 ke Dompet Tunai
        tx_tr = create_transaction_atomic(self.user_a, {
            'account_id': self.acc_bank.id,
            'to_account_id': self.acc_cash.id,
            'transaction_type': 'TRANSFER',
            'amount': '300000',
            'transaction_date': '2026-12-06',
            'description': 'Tarik Tunai',
        })
        self.acc_bank.refresh_from_db()
        self.acc_cash.refresh_from_db()
        self.assertEqual(self.acc_bank.balance, Decimal('700000.00'))
        self.assertEqual(self.acc_cash.balance, Decimal('300000.00'))

        # 3. Edit Expense & Delete rollback
        tx_out = create_transaction_atomic(self.user_a, {
            'account_id': self.acc_cash.id,
            'category_id': self.cat_exp.id,
            'transaction_type': 'EXPENSE',
            'amount': '50000',
            'transaction_date': '2026-12-06',
            'description': 'Makan',
        })
        update_transaction_atomic(self.user_a, tx_out, {
            'account_id': self.acc_cash.id,
            'category_id': self.cat_exp.id,
            'transaction_type': 'EXPENSE',
            'amount': '120000',
            'transaction_date': '2026-12-06',
            'description': 'Makan Update',
        })
        self.acc_cash.refresh_from_db()
        self.assertEqual(self.acc_cash.balance, Decimal('180000.00'))

        delete_transaction_atomic(self.user_a, tx_out)
        self.acc_cash.refresh_from_db()
        self.assertEqual(self.acc_cash.balance, Decimal('300000.00'))
        self.assertIsNotNone(tx_in.id)
        self.assertIsNotNone(tx_tr.id)

    def test_category_update_and_delete_isolation(self):
        self.client.login(username='user_a', password='password123')
        cat = Category.objects.create(
            user=self.user_a,
            name='Kesehatan',
            transaction_type='EXPENSE',
            color_hex='#10b981',
        )
        # Update kategori
        resp_put = self.client.put(
            reverse('api-category-detail', args=[cat.id]),
            data=json.dumps({'name': 'Kesehatan & Gym', 'color_hex': '#3b82f6'}),
            content_type='application/json',
        )
        self.assertEqual(resp_put.status_code, 200)
        cat.refresh_from_db()
        self.assertEqual(cat.name, 'Kesehatan & Gym')

        # User B tidak boleh mengubah/menghapus kategori User A
        self.client.login(username='user_b', password='password123')
        resp_forbidden = self.client.delete(reverse('api-category-detail', args=[cat.id]))
        self.assertEqual(resp_forbidden.status_code, 404)

        # User A hapus kategori -> sukses
        self.client.login(username='user_a', password='password123')
        resp_del = self.client.delete(reverse('api-category-detail', args=[cat.id]))
        self.assertEqual(resp_del.status_code, 200)
        self.assertFalse(Category.objects.filter(pk=cat.id).exists())

    def test_parsers_ocr_regex_and_csv(self):
        ocr = parse_ocr_text('INDOMARET\n06/12/2026\nTOTAL Rp 68.500')
        self.assertEqual(ocr['amount'], 68500)
        self.assertEqual(ocr['date'], '2026-12-06')

        csv_res = parse_mutation_csv(
            'Tanggal,Keterangan,Tipe,Nominal\n'
            '2026-12-05,Kopi,Debit,42000\n'
            '2026-12-05,Fee,Kredit,500000\n'
            '2026-12-06,Rusak,,0\n'
        )
        self.assertIsNone(csv_res['error'])
        self.assertEqual(len([r for r in csv_res['rows'] if r['isValid']]), 2)
        self.assertEqual(len([r for r in csv_res['rows'] if not r['isValid']]), 1)
