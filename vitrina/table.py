import csv
import io
import re
from dataclasses import dataclass, field
from pathlib import Path

from openpyxl import load_workbook


@dataclass
class Product:
    sku: str
    name: str
    price: float | None = None
    old_price: float | None = None
    category: str = ""
    brand: str = ""
    description: str = ""
    stock: str = ""
    in_stock: bool | None = None  # None - в прайсе не указано
    row: int = 0
    attrs: dict = field(default_factory=dict)
    photos: list = field(default_factory=list)


@dataclass
class Table:
    headers: list
    columns: dict  # роль -> индекс колонки
    attr_columns: list  # остальные колонки, из них характеристики
    products: list
    warnings: list = field(default_factory=list)


# названия колонок, которые встречаются в прайсах. сравниваю без регистра и знаков
COLUMNS = {
    "sku": ["артикул", "арт", "sku", "код", "код товара", "article", "vendor code"],
    "name": ["название", "наименование", "товар", "name", "title"],
    "old_price": ["старая цена", "цена до скидки", "old price"],
    "price": ["цена", "цена руб", "розничная цена", "розница", "стоимость", "price"],
    "category": ["категория", "раздел", "группа", "category"],
    "brand": ["бренд", "производитель", "марка", "brand"],
    "description": ["описание", "description"],
    "stock": ["наличие", "остаток", "количество", "кол во", "stock", "qty"],
}


def norm_header(text):
    text = cell(text).lower().replace("ё", "е")
    text = re.sub(r"[^\w]+", " ", text)
    return " ".join(text.split())


class Semicolon(csv.excel):
    delimiter = ";"


def read_csv(path):
    raw = path.read_bytes()
    # из 1С и старого экселя часто приходит cp1251
    for enc in ("utf-8-sig", "cp1251"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=";,\t")
    except csv.Error:
        dialect = Semicolon
    return [row for row in csv.reader(io.StringIO(text), dialect)]


def read_rows(path):
    path = Path(path)
    if path.suffix.lower() in (".csv", ".txt"):
        return read_csv(path)
    if path.suffix.lower() == ".xls":
        raise ValueError("старый формат .xls не читаю, пересохраните файл как .xlsx")
    wb = load_workbook(path, read_only=True, data_only=True)
    ws = wb.worksheets[0]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    wb.close()
    return rows


def parse_price(value):
    # "4 990", "12990 руб.", "1 990,50 ₽" -> число. непонятное -> None
    if value in (None, ""):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).replace("\xa0", "").replace(" ", "").replace(",", ".")
    m = re.search(r"\d+(?:\.\d+)?", text)
    return float(m.group()) if m else None


def parse_stock(text):
    # "12", "есть", "в наличии" - есть; "0", "нет", "под заказ" - нет
    t = cell(text).lower()
    if not t:
        return None
    try:
        return float(t.replace(",", ".")) > 0
    except ValueError:
        pass
    if t in ("-", "—") or t.startswith(("нет", "под заказ", "ожида", "законч", "no", "out")):
        return False
    return True


def cell(value):
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return str(value).strip()


def find_columns(headers, custom=None):
    names_by_role = {role: list(names) for role, names in COLUMNS.items()}
    for role, name in (custom or {}).items():
        if role in names_by_role:
            names_by_role[role].insert(0, norm_header(name))
    found = {}
    for i, h in enumerate(headers):
        h = norm_header(h)
        if not h:
            continue
        for role, names in names_by_role.items():
            if role not in found and h in names:
                found[role] = i
                break
    return found


def find_header_row(rows, custom=None, limit=20):
    # сверху в прайсах часто шапка: название фирмы, дата и тп.
    # заголовок - первая строка, где есть артикул и ещё хотя бы одна знакомая колонка
    for i, row in enumerate(rows[:limit]):
        columns = find_columns(row, custom)
        if "sku" in columns and len(columns) >= 2:
            return i, columns
    return None, {}


def load_table(path, custom_columns=None):
    rows = read_rows(Path(path))
    start, columns = find_header_row(rows, custom_columns)
    if start is None:
        raise ValueError("не нашёл строку с заголовками: нужна колонка «Артикул» и хотя бы «Название» или «Цена»")
    headers = [cell(h) for h in rows[start]]
    used = set(columns.values())
    attr_columns = [i for i, h in enumerate(headers) if h and i not in used]

    products, warnings = [], []
    for n, row in enumerate(rows[start + 1:], start=start + 2):
        values = [cell(v) for v in row]
        values += [""] * (len(headers) - len(values))
        get = lambda role: values[columns[role]] if role in columns else ""
        if not any(values):
            continue
        price, old_price = parse_price(get("price")), parse_price(get("old_price"))
        if get("price") and price is None:
            warnings.append(f"строка {n}: не понял цену «{get('price')}»")
        products.append(Product(
            sku=get("sku"),
            name=get("name"),
            price=price,
            old_price=old_price if old_price and price and old_price > price else None,
            category=get("category"),
            brand=get("brand"),
            description=get("description"),
            stock=get("stock"),
            in_stock=parse_stock(get("stock")),
            row=n,
            attrs={headers[i]: values[i] for i in attr_columns if values[i]},
        ))
    return Table(headers, columns, attr_columns, products, warnings)
