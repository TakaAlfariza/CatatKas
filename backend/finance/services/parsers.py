"""
Layanan Ekstraksi Struk & Mutasi (services/parsers.py) sesuai PRD Section 6.3.
Memisahkan logika OCR (Tesseract / RapidOCR + Pillow + Regex) dan parsing CSV dari views.py.
"""

import csv
import io
import re
import shutil
from datetime import datetime
from decimal import Decimal, InvalidOperation
from django.conf import settings

_RAPID_OCR_INSTANCE = None


def _get_rapid_ocr():
    global _RAPID_OCR_INSTANCE
    if _RAPID_OCR_INSTANCE is None:
        from rapidocr_onnxruntime import RapidOCR
        _RAPID_OCR_INSTANCE = RapidOCR()
    return _RAPID_OCR_INSTANCE


def _parse_idr_amount(raw_num: str) -> int:
    s = (raw_num or '').strip()
    if not s:
        return 0
    # Hapus desimal sen di akhir (mis. 68.500,00 atau 68,500.00)
    s = re.sub(r'[,\.]00$', '', s)
    digits = re.sub(r'[^0-9]', '', s)
    if not digits:
        return 0
    val = int(digits)
    # Hindari salah deteksi nomor telepon / nomor struk panjang (> 500 juta)
    if val <= 0 or val > 500_000_000:
        return 0
    return val


def _suggest_category_name(text: str) -> str:
    lower = (text or '').lower()
    if any(k in lower for k in ('kopi', 'coffee', 'starbucks', 'fore', 'kenangan', 'tuku', 'janji jiwa', 'boba', 'cafe')):
        return 'Ngopi & Jajan'
    if any(k in lower for k in ('pertamina', 'spbu', 'pertamax', 'pertalite', 'shell', 'goride', 'gocar', 'grab', 'parkir', 'tol')):
        return 'Transportasi'
    if any(k in lower for k in ('pln', 'listrik', 'pdam', 'biznet', 'indihome', 'wifi', 'telkom', 'bpjs')):
        return 'Tagihan & Utilitas'
    if any(k in lower for k in ('indomaret', 'alfamart', 'superindo', 'hypermart', 'warung', 'resto', 'ayam', 'nasi', 'bakso', 'mie')):
        return 'Makan & Minum'
    return ''


def parse_ocr_text(raw_text: str) -> dict:
    """Ekstrak nominal total, tanggal, dan nama merchant dari teks mentah struk."""
    lines = [line.strip() for line in (raw_text or '').splitlines() if line.strip()]
    merchant = lines[0] if lines else 'Struk Belanja'
    # Lewati baris awal jika hanya berupa angka/tanggal pendek atau kata 'STRUK'/'RECEIPT'
    for candidate in lines[:4]:
        if len(candidate) >= 3 and not re.match(r'^[\d\W]+$', candidate) and candidate.upper() not in ('STRUK', 'RECEIPT', 'NOTA'):
            merchant = candidate
            break

    amount = 0
    total_keyword = re.compile(
        r'(?:GRAND\s*TOTAL|TOTAL\s*(?:BAYAR|BELANJA|TAGIHAN|PEMBAYARAN|INCL\s*TAX|HARGA)?|JUMLAH\s*(?:BAYAR)?|NOMINAL|BAYAR)\b',
        re.IGNORECASE,
    )
    total_with_num = re.compile(
        r'(?:GRAND\s*TOTAL|TOTAL\s*(?:BAYAR|BELANJA|TAGIHAN|PEMBAYARAN|INCL\s*TAX|HARGA)?|JUMLAH\s*(?:BAYAR)?|NOMINAL)\s*[:=\-]?\s*(?:RP\.?|IDR)?\s*([0-9][0-9\.,]{2,})',
        re.IGNORECASE,
    )

    for idx in range(len(lines) - 1, -1, -1):
        line = lines[idx]
        m = total_with_num.search(line)
        if m:
            parsed = _parse_idr_amount(m.group(1))
            if parsed > 0:
                amount = parsed
                break
        # Jika kata kunci TOTAL ada di satu baris lalu angkanya di baris berikutnya
        if total_keyword.search(line) and idx + 1 < len(lines):
            next_m = re.search(r'(?:RP\.?|IDR)?\s*([0-9][0-9\.,]{2,})', lines[idx + 1], re.IGNORECASE)
            if next_m:
                parsed = _parse_idr_amount(next_m.group(1))
                if parsed > 0:
                    amount = parsed
                    break

    # Fallback 1: pola Rp / IDR terbesar
    if amount == 0:
        rp_matches = re.findall(r'(?:RP\.?|IDR)\s*([0-9][0-9\.,]{2,})', raw_text or '', re.IGNORECASE)
        candidates = [_parse_idr_amount(x) for x in rp_matches]
        candidates = [c for c in candidates if c > 0]
        if candidates:
            amount = max(candidates)

    # Fallback 2: angka terformat ribuan terbesar (mis. 68.500 atau 125,000)
    if amount == 0:
        num_matches = re.findall(r'\b(\d{1,3}(?:[\.,]\d{3})+)\b', raw_text or '')
        candidates = [_parse_idr_amount(x) for x in num_matches]
        candidates = [c for c in candidates if c >= 1000]
        if candidates:
            amount = max(candidates)

    # Cari tanggal yyyy-mm-dd, dd/mm/yyyy, atau 06 Des 2026
    parsed_date = datetime.now().strftime('%Y-%m-%d')
    iso_match = re.search(r'(\d{4})-(\d{2})-(\d{2})', raw_text or '')
    dmy_match = re.search(r'(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})', raw_text or '')
    if iso_match:
        parsed_date = iso_match.group(0)
    elif dmy_match:
        dd, mm, yyyy = dmy_match.groups()
        if 1 <= int(mm) <= 12 and 1 <= int(dd) <= 31:
            parsed_date = f'{yyyy}-{mm.zfill(2)}-{dd.zfill(2)}'

    return {
        'merchant': merchant[:120],
        'amount': amount,
        'date': parsed_date,
        'suggested_category': _suggest_category_name(raw_text),
        'raw_text': raw_text,
    }


def _reconstruct_rapidocr_lines(ocr_items) -> str:
    """Menggabungkan kotak teks RapidOCR yang sejajar secara horizontal menjadi baris utuh."""
    if not ocr_items:
        return ''
    boxes = []
    for item in ocr_items:
        bbox, text, _conf = item[0], str(item[1]).strip(), item[2]
        if not text:
            continue
        ys = [pt[1] for pt in bbox]
        xs = [pt[0] for pt in bbox]
        y_center = sum(ys) / len(ys)
        height = max(ys) - min(ys)
        boxes.append({'x': min(xs), 'y': y_center, 'h': max(height, 12), 'text': text})

    boxes.sort(key=lambda b: (b['y'], b['x']))
    rows = []
    for b in boxes:
        if rows and abs(b['y'] - rows[-1]['y']) <= max(rows[-1]['h'] * 0.65, 14):
            rows[-1]['items'].append(b)
        else:
            rows.append({'y': b['y'], 'h': b['h'], 'items': [b]})

    lines = []
    for row in rows:
        row['items'].sort(key=lambda b: b['x'])
        lines.append(' '.join(b['text'] for b in row['items']))
    return '\n'.join(lines)


def extract_receipt_ocr(image_file) -> dict:
    """
    Membaca gambar struk secara otomatis:
    1. Menggunakan Tesseract OCR bila binary tersedia di PATH / TESSERACT_CMD.
    2. Jika Tesseract tidak tersedia, otomatis menggunakan RapidOCR (ONNX pure-Python).
    """
    import numpy as np
    from PIL import Image, ImageOps

    image = ImageOps.exif_transpose(Image.open(image_file)).convert('RGB')

    # 1. Coba Tesseract jika tersedia
    tesseract_cmd = getattr(settings, 'TESSERACT_CMD', '') or shutil.which('tesseract')
    if tesseract_cmd:
        try:
            import pytesseract
            pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
            raw_text = pytesseract.image_to_string(image, lang='eng')
            result = parse_ocr_text(raw_text)
            result['engine'] = 'tesseract'
            return result
        except Exception:
            pass

    # 2. RapidOCR (aktif langsung di Python venv tanpa installer eksternal)
    try:
        ocr_engine = _get_rapid_ocr()
        ocr_items, _ = ocr_engine(np.array(image))
        raw_text = _reconstruct_rapidocr_lines(ocr_items)
        result = parse_ocr_text(raw_text)
        result['engine'] = 'rapidocr'
        if not raw_text.strip():
            result['warning'] = 'Tidak ada teks yang terbaca pada gambar. Silakan isi nominal secara manual.'
        return result
    except Exception as exc:
        return {
            'merchant': getattr(image_file, 'name', 'Struk Upload'),
            'amount': 0,
            'date': datetime.now().strftime('%Y-%m-%d'),
            'suggested_category': '',
            'raw_text': '',
            'engine': 'fallback',
            'warning': f'Gagal memproses gambar OCR ({exc}). Silakan isi nominal secara manual.',
        }


def _normalize_date(raw: str):
    s = (raw or '').strip()
    for fmt in ('%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y'):
        try:
            return datetime.strptime(s, fmt).strftime('%Y-%m-%d')
        except ValueError:
            continue
    return None


def parse_mutation_csv(csv_text: str) -> dict:
    """
    Validasi kolom Tanggal, Keterangan, Tipe (Debit/Kredit), Nominal.
    """
    content = (csv_text or '').lstrip('\ufeff').strip()
    if not content:
        return {'rows': [], 'error': 'File CSV kosong.'}

    sample = content.splitlines()[0]
    delimiter = ';' if sample.count(';') > sample.count(',') else ','
    reader = csv.reader(io.StringIO(content), delimiter=delimiter)
    all_rows = [row for row in reader if any(cell.strip() for cell in row)]

    if len(all_rows) < 2:
        return {'rows': [], 'error': 'File CSV tidak memiliki baris data transaksi.'}

    headers = [h.strip().lower() for h in all_rows[0]]

    def find_col(keywords):
        for idx, h in enumerate(headers):
            if any(k in h for k in keywords):
                return idx
        return -1

    idx_date = find_col(['tanggal', 'date'])
    idx_desc = find_col(['keterangan', 'desc', 'uraian'])
    idx_type = find_col(['tipe', 'type', 'dk', 'jenis'])
    idx_amt = find_col(['nominal', 'amount', 'jumlah'])

    if min(idx_date, idx_desc, idx_type, idx_amt) == -1:
        return {
            'rows': [],
            'error': 'Header CSV wajib memuat kolom: Tanggal, Keterangan, Tipe (Debit/Kredit), dan Nominal.',
        }

    parsed_rows = []
    for line_no, cols in enumerate(all_rows[1:], start=2):
        raw_date = cols[idx_date].strip() if idx_date < len(cols) else ''
        raw_desc = cols[idx_desc].strip() if idx_desc < len(cols) else ''
        raw_type = cols[idx_type].strip() if idx_type < len(cols) else ''
        raw_amt = cols[idx_amt].strip() if idx_amt < len(cols) else ''

        tx_date = _normalize_date(raw_date)
        upper_type = raw_type.upper()
        mapped_type = None
        if upper_type in ('DEBIT', 'DB', 'EXPENSE', 'KELUAR', 'OUT'):
            mapped_type = 'EXPENSE'
        elif upper_type in ('KREDIT', 'CREDIT', 'CR', 'INCOME', 'MASUK', 'IN'):
            mapped_type = 'INCOME'

        cleaned_amt = re.sub(r'[^0-9.,-]', '', raw_amt).replace('.', '').replace(',', '.')
        amount_val = Decimal('0')
        try:
            if cleaned_amt:
                amount_val = Decimal(cleaned_amt)
        except InvalidOperation:
            amount_val = Decimal('0')

        errors = []
        if not tx_date:
            errors.append('Tanggal tidak valid')
        if not raw_desc:
            errors.append('Keterangan kosong')
        if not mapped_type:
            errors.append('Tipe harus Debit/Kredit')
        if amount_val <= 0:
            errors.append('Nominal harus > 0')

        parsed_rows.append({
            'lineNumber': line_no,
            'rawDate': raw_date,
            'transaction_date': tx_date,
            'description': raw_desc,
            'rawType': raw_type or '-',
            'transaction_type': mapped_type,
            'amount': float(amount_val) if amount_val > 0 else 0,
            'isValid': len(errors) == 0,
            'errorReason': ', '.join(errors),
        })

    return {'rows': parsed_rows, 'error': None}
