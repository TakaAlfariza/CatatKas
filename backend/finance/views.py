import csv
import json
from decimal import Decimal, InvalidOperation
from functools import wraps
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.db.models import ProtectedError, Q, Sum
from django.http import HttpResponse, JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from .models import Account, Budget, Category, Transaction
from .services.parsers import extract_receipt_ocr, parse_mutation_csv
from .services.transactions import (
    bulk_import_transactions_atomic,
    create_transaction_atomic,
    delete_transaction_atomic,
    update_transaction_atomic,
)

User = get_user_model()


def _parse_json_body(request):
    if request.content_type and 'application/json' in request.content_type:
        try:
            return json.loads(request.body.decode('utf-8') or '{}')
        except (ValueError, UnicodeDecodeError):
            return {}
    return request.POST.dict()


def api_login_required(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse(
                {'ok': False, 'error': 'Autentikasi diperlukan. Silakan login terlebih dahulu.'},
                status=401,
            )
        return view_func(request, *args, **kwargs)

    return _wrapped


def _serialize_user(user):
    return {
        'id': user.id,
        'username': user.username,
        'fullName': user.get_full_name() or user.username,
        'email': user.email,
    }


def _serialize_account(acc):
    return {
        'id': str(acc.id),
        'user_id': acc.user_id,
        'name': acc.name,
        'account_type': acc.account_type,
        'card_color': acc.card_color,
        'balance': float(acc.balance),
        'created_at': acc.created_at.isoformat(),
    }


def _serialize_category(cat):
    return {
        'id': str(cat.id),
        'user_id': cat.user_id,
        'name': cat.name,
        'transaction_type': cat.transaction_type,
        'icon': cat.icon,
        'color_hex': cat.color_hex,
    }


def _serialize_transaction(tx):
    return {
        'id': str(tx.id),
        'user_id': tx.user_id,
        'account_id': str(tx.account_id),
        'to_account_id': str(tx.to_account_id) if tx.to_account_id else None,
        'category_id': str(tx.category_id) if tx.category_id else None,
        'transaction_type': tx.transaction_type,
        'amount': float(tx.amount),
        'transaction_date': tx.transaction_date.isoformat(),
        'description': tx.description,
        'receipt_image': tx.receipt_image.url if tx.receipt_image else None,
        'import_source': tx.import_source,
        'created_at': tx.created_at.isoformat(),
    }


def _serialize_budget(budget, spent_amount=Decimal('0.00')):
    return {
        'id': str(budget.id),
        'user_id': budget.user_id,
        'category_id': str(budget.category_id),
        'amount_limit': float(budget.amount_limit),
        'spent': float(spent_amount),
        'month': budget.month,
        'year': budget.year,
        'updated_at': budget.updated_at.isoformat(),
    }


# =============================================================================
# HEALTH & AUTHENTICATION
# =============================================================================

@require_GET
@ensure_csrf_cookie
def health_view(request):
    return JsonResponse({
        'ok': True,
        'service': 'CatatKas Django Backend',
        'authenticated': request.user.is_authenticated,
        'csrfToken': get_token(request),
        'user': _serialize_user(request.user) if request.user.is_authenticated else None,
    })


@require_POST
def auth_register_view(request):
    data = _parse_json_body(request)
    username = (data.get('username') or '').strip()
    email = (data.get('email') or '').strip()
    password = data.get('password') or ''
    full_name = (data.get('fullName') or '').strip()

    if not username or not password:
        return JsonResponse({'ok': False, 'error': 'Username dan password wajib diisi.'}, status=400)
    if len(password) < 6:
        return JsonResponse({'ok': False, 'error': 'Password minimal 6 karakter.'}, status=400)
    if User.objects.filter(username__iexact=username).exists():
        return JsonResponse({'ok': False, 'error': 'Username sudah digunakan.'}, status=400)
    if email and User.objects.filter(email__iexact=email).exists():
        return JsonResponse({'ok': False, 'error': 'Email sudah terdaftar.'}, status=400)

    user = User.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=full_name,
    )
    login(request, user)
    return JsonResponse({'ok': True, 'user': _serialize_user(user)}, status=201)


@require_POST
def auth_login_view(request):
    data = _parse_json_body(request)
    identifier = (data.get('username') or data.get('email') or '').strip()
    password = data.get('password') or ''

    if not identifier or not password:
        return JsonResponse({'ok': False, 'error': 'Username/email dan password wajib diisi.'}, status=400)

    username_to_auth = identifier
    if '@' in identifier:
        matched_user = User.objects.filter(email__iexact=identifier).first()
        if matched_user:
            username_to_auth = matched_user.username

    user = authenticate(request, username=username_to_auth, password=password)
    if not user:
        return JsonResponse({'ok': False, 'error': 'Kredensial login tidak valid.'}, status=401)

    login(request, user)
    return JsonResponse({'ok': True, 'user': _serialize_user(user)})


@require_POST
def auth_logout_view(request):
    logout(request)
    return JsonResponse({'ok': True})


@require_GET
@api_login_required
def bootstrap_view(request):
    """Mengembalikan seluruh data awal milik request.user (isolasi ketat antar pengguna)."""
    user = request.user
    accounts = Account.objects.filter(user=user)
    categories = Category.objects.filter(user=user)
    transactions = Transaction.objects.filter(user=user)
    budgets = Budget.objects.filter(user=user)

    # Agregasi dinamis pengeluaran per (category_id, month, year) sesuai PRD 6.2
    expense_agg = (
        Transaction.objects.filter(user=user, transaction_type=Transaction.TransactionType.EXPENSE)
        .values('category_id', 'transaction_date__month', 'transaction_date__year')
        .annotate(total=Sum('amount'))
    )
    spent_map = {
        (str(row['category_id']), row['transaction_date__month'], row['transaction_date__year']): row['total']
        for row in expense_agg
        if row['category_id']
    }

    return JsonResponse({
        'ok': True,
        'user': _serialize_user(user),
        'accounts': [_serialize_account(a) for a in accounts],
        'categories': [_serialize_category(c) for c in categories],
        'transactions': [_serialize_transaction(t) for t in transactions],
        'budgets': [
            _serialize_budget(b, spent_map.get((str(b.category_id), b.month, b.year), Decimal('0.00')))
            for b in budgets
        ],
    })


# =============================================================================
# ACCOUNTS (DOMPET VIRTUAL)
# =============================================================================

@api_login_required
@require_http_methods(['GET', 'POST'])
def accounts_list_create_view(request):
    if request.method == 'GET':
        qs = Account.objects.filter(user=request.user)
        return JsonResponse({'ok': True, 'accounts': [_serialize_account(a) for a in qs]})

    data = _parse_json_body(request)
    name = (data.get('name') or '').strip()
    if not name:
        return JsonResponse({'ok': False, 'error': 'Nama dompet wajib diisi.'}, status=400)

    try:
        balance = Decimal(str(data.get('balance', 0)))
    except InvalidOperation:
        return JsonResponse({'ok': False, 'error': 'Saldo awal tidak valid.'}, status=400)

    acc = Account.objects.create(
        user=request.user,
        name=name,
        account_type=data.get('account_type') or Account.AccountType.BANK,
        card_color=data.get('card_color') or 'blue',
        balance=balance,
    )
    return JsonResponse({'ok': True, 'account': _serialize_account(acc)}, status=201)


@api_login_required
@require_http_methods(['PUT', 'PATCH', 'DELETE'])
def account_detail_view(request, pk):
    acc = Account.objects.filter(pk=pk, user=request.user).first()
    if not acc:
        return JsonResponse({'ok': False, 'error': 'Dompet tidak ditemukan.'}, status=404)

    if request.method == 'DELETE':
        try:
            acc.delete()
            return JsonResponse({'ok': True})
        except ProtectedError:
            return JsonResponse(
                {
                    'ok': False,
                    'error': 'Dompet ini masih memiliki riwayat transaksi (on_delete=PROTECT sesuai PRD).',
                },
                status=409,
            )

    data = _parse_json_body(request)
    name = (data.get('name') or acc.name).strip()
    if not name:
        return JsonResponse({'ok': False, 'error': 'Nama dompet tidak boleh kosong.'}, status=400)

    acc.name = name
    if data.get('account_type'):
        acc.account_type = data['account_type']
    if data.get('card_color'):
        acc.card_color = data['card_color']
    if 'balance' in data and data['balance'] is not None:
        try:
            acc.balance = Decimal(str(data['balance']))
        except InvalidOperation:
            return JsonResponse({'ok': False, 'error': 'Nominal saldo tidak valid.'}, status=400)
    acc.save()
    return JsonResponse({'ok': True, 'account': _serialize_account(acc)})


# =============================================================================
# CATEGORIES (CREATE, UPDATE, DELETE)
# =============================================================================

@api_login_required
@require_http_methods(['GET', 'POST'])
def categories_list_create_view(request):
    if request.method == 'GET':
        qs = Category.objects.filter(user=request.user)
        return JsonResponse({'ok': True, 'categories': [_serialize_category(c) for c in qs]})

    data = _parse_json_body(request)
    name = (data.get('name') or '').strip()
    tx_type = data.get('transaction_type') or Category.TransactionType.EXPENSE
    if not name:
        return JsonResponse({'ok': False, 'error': 'Nama kategori wajib diisi.'}, status=400)
    if tx_type not in (Category.TransactionType.INCOME, Category.TransactionType.EXPENSE):
        return JsonResponse({'ok': False, 'error': 'Tipe kategori tidak valid.'}, status=400)

    if Category.objects.filter(user=request.user, name__iexact=name, transaction_type=tx_type).exists():
        return JsonResponse({'ok': False, 'error': 'Kategori dengan nama & tipe tersebut sudah ada.'}, status=400)

    cat = Category.objects.create(
        user=request.user,
        name=name,
        transaction_type=tx_type,
        icon=data.get('icon') or 'tag',
        color_hex=data.get('color_hex') or '#6366F1',
    )
    return JsonResponse({'ok': True, 'category': _serialize_category(cat)}, status=201)


@api_login_required
@require_http_methods(['PUT', 'PATCH', 'DELETE'])
def category_detail_view(request, pk):
    cat = Category.objects.filter(pk=pk, user=request.user).first()
    if not cat:
        return JsonResponse({'ok': False, 'error': 'Kategori tidak ditemukan.'}, status=404)

    if request.method == 'DELETE':
        # Sesuai PRD 5.2: Transaction.category SET_NULL & Budget.category CASCADE
        cat.delete()
        return JsonResponse({'ok': True})

    data = _parse_json_body(request)
    next_name = (data.get('name') or cat.name).strip()
    next_type = data.get('transaction_type') or cat.transaction_type

    if not next_name:
        return JsonResponse({'ok': False, 'error': 'Nama kategori tidak boleh kosong.'}, status=400)
    if next_type not in (Category.TransactionType.INCOME, Category.TransactionType.EXPENSE):
        return JsonResponse({'ok': False, 'error': 'Tipe kategori tidak valid.'}, status=400)

    if Category.objects.filter(
        user=request.user,
        name__iexact=next_name,
        transaction_type=next_type,
    ).exclude(pk=cat.pk).exists():
        return JsonResponse({'ok': False, 'error': 'Kategori dengan nama & tipe tersebut sudah ada.'}, status=400)

    in_use = (
        Transaction.objects.filter(user=request.user, category=cat).exists()
        or Budget.objects.filter(user=request.user, category=cat).exists()
    )
    if in_use and next_type != cat.transaction_type:
        return JsonResponse(
            {
                'ok': False,
                'error': 'Tipe kategori tidak dapat diubah karena sudah digunakan pada transaksi atau anggaran.',
            },
            status=400,
        )

    cat.name = next_name
    cat.transaction_type = next_type
    if data.get('color_hex'):
        cat.color_hex = data['color_hex']
    if data.get('icon'):
        cat.icon = data['icon']

    try:
        cat.save()
    except IntegrityError:
        return JsonResponse({'ok': False, 'error': 'Kategori duplikat.'}, status=400)

    return JsonResponse({'ok': True, 'category': _serialize_category(cat)})


# =============================================================================
# TRANSACTIONS (ATOMIC BALANCE + TRANSFER + RECEIPT + FILTER + EXPORT CSV)
# =============================================================================

@api_login_required
@require_http_methods(['GET', 'POST'])
def transactions_list_create_view(request):
    if request.method == 'GET':
        qs = Transaction.objects.filter(user=request.user)
        search = (request.GET.get('search') or '').strip()
        tx_type = request.GET.get('type')
        account_id = request.GET.get('account_id')
        source = request.GET.get('source')
        month = request.GET.get('month')
        year = request.GET.get('year')

        if tx_type and tx_type != 'ALL':
            qs = qs.filter(transaction_type=tx_type)
        if account_id and account_id != 'ALL':
            qs = qs.filter(Q(account_id=account_id) | Q(to_account_id=account_id))
        if source and source != 'ALL':
            qs = qs.filter(import_source=source)
        if month and year:
            qs = qs.filter(transaction_date__month=int(month), transaction_date__year=int(year))
        if search:
            qs = qs.filter(
                Q(description__icontains=search)
                | Q(account__name__icontains=search)
                | Q(to_account__name__icontains=search)
                | Q(category__name__icontains=search)
            )
        return JsonResponse({'ok': True, 'transactions': [_serialize_transaction(t) for t in qs]})

    data = _parse_json_body(request)
    if request.FILES.get('receipt_image'):
        data['receipt_image'] = request.FILES['receipt_image']

    try:
        tx = create_transaction_atomic(request.user, data)
    except ValidationError as exc:
        return JsonResponse({'ok': False, 'error': '; '.join(exc.messages)}, status=400)

    return JsonResponse({'ok': True, 'transaction': _serialize_transaction(tx)}, status=201)


@api_login_required
@require_http_methods(['POST', 'PUT', 'PATCH', 'DELETE'])
def transaction_detail_view(request, pk):
    tx = Transaction.objects.filter(pk=pk, user=request.user).first()
    if not tx:
        return JsonResponse({'ok': False, 'error': 'Transaksi tidak ditemukan.'}, status=404)

    if request.method == 'DELETE':
        delete_transaction_atomic(request.user, tx)
        return JsonResponse({'ok': True})

    data = _parse_json_body(request)
    if request.FILES.get('receipt_image'):
        data['receipt_image'] = request.FILES['receipt_image']

    try:
        updated = update_transaction_atomic(request.user, tx, data)
    except ValidationError as exc:
        return JsonResponse({'ok': False, 'error': '; '.join(exc.messages)}, status=400)

    return JsonResponse({'ok': True, 'transaction': _serialize_transaction(updated)})


@api_login_required
@require_GET
def transactions_export_csv_view(request):
    qs = Transaction.objects.filter(user=request.user).select_related('account', 'to_account', 'category')
    response = HttpResponse(content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = 'attachment; filename="catatkas-laporan.csv"'
    response.write('\ufeff')

    writer = csv.writer(response)
    writer.writerow(['Tanggal', 'Tipe', 'Dompet Sumber', 'Dompet Tujuan', 'Kategori', 'Keterangan', 'Nominal', 'Sumber Input'])
    for tx in qs:
        writer.writerow([
            tx.transaction_date.isoformat(),
            tx.transaction_type,
            tx.account.name if tx.account else '-',
            tx.to_account.name if tx.to_account else '-',
            tx.category.name if tx.category else ('Transfer Antar Dompet' if tx.transaction_type == 'TRANSFER' else '-'),
            tx.description,
            str(tx.amount),
            tx.import_source,
        ])
    return response


# =============================================================================
# BUDGETS (DYNAMIC AGGREGATION)
# =============================================================================

@api_login_required
@require_http_methods(['GET', 'POST'])
def budgets_list_upsert_view(request):
    if request.method == 'GET':
        month = request.GET.get('month')
        year = request.GET.get('year')
        qs = Budget.objects.filter(user=request.user)
        if month and year:
            qs = qs.filter(month=int(month), year=int(year))
        return JsonResponse({'ok': True, 'budgets': [_serialize_budget(b) for b in qs]})

    data = _parse_json_body(request)
    category = Category.objects.filter(pk=data.get('category_id'), user=request.user).first()
    if not category:
        return JsonResponse({'ok': False, 'error': 'Kategori anggaran tidak ditemukan.'}, status=404)

    try:
        amount_limit = Decimal(str(data.get('amount_limit') or '0'))
        month = int(data.get('month'))
        year = int(data.get('year'))
    except (InvalidOperation, TypeError, ValueError):
        return JsonResponse({'ok': False, 'error': 'Data nominal atau periode anggaran tidak valid.'}, status=400)

    if amount_limit <= 0 or not (1 <= month <= 12):
        return JsonResponse({'ok': False, 'error': 'Batas anggaran harus > 0 dan bulan antara 1-12.'}, status=400)

    budget, _ = Budget.objects.update_or_create(
        user=request.user,
        category=category,
        month=month,
        year=year,
        defaults={'amount_limit': amount_limit},
    )
    return JsonResponse({'ok': True, 'budget': _serialize_budget(budget)}, status=201)


@api_login_required
@require_http_methods(['DELETE'])
def budget_detail_view(request, pk):
    budget = Budget.objects.filter(pk=pk, user=request.user).first()
    if not budget:
        return JsonResponse({'ok': False, 'error': 'Anggaran tidak ditemukan.'}, status=404)
    budget.delete()
    return JsonResponse({'ok': True})


# =============================================================================
# AUTOMATION: OCR SCAN & CSV IMPORT
# =============================================================================

@api_login_required
@require_POST
def ocr_scan_view(request):
    image_file = request.FILES.get('receipt_image')
    if not image_file:
        return JsonResponse({'ok': False, 'error': 'File gambar struk wajib diunggah.'}, status=400)
    result = extract_receipt_ocr(image_file)
    return JsonResponse({'ok': True, 'ocr': result})


@api_login_required
@require_POST
def csv_preview_view(request):
    csv_file = request.FILES.get('csv_file')
    if csv_file:
        raw_text = csv_file.read().decode('utf-8', errors='replace')
    else:
        raw_text = (_parse_json_body(request).get('csv_text') or '')

    parsed = parse_mutation_csv(raw_text)
    if parsed.get('error'):
        return JsonResponse({'ok': False, 'error': parsed['error']}, status=400)
    return JsonResponse({'ok': True, 'rows': parsed['rows']})


@api_login_required
@require_POST
def csv_import_view(request):
    data = _parse_json_body(request)
    items = data.get('items') or []
    if not isinstance(items, list) or len(items) == 0:
        return JsonResponse({'ok': False, 'error': 'Tidak ada baris transaksi valid untuk diimpor.'}, status=400)

    try:
        created = bulk_import_transactions_atomic(request.user, items)
    except ValidationError as exc:
        return JsonResponse({'ok': False, 'error': '; '.join(exc.messages)}, status=400)

    return JsonResponse({'ok': True, 'imported_count': len(created)}, status=201)
