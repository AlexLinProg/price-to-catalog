from dataclasses import dataclass, field
from pathlib import Path

from openpyxl import load_workbook


@dataclass
class Product:
    sku: str
    name: str
    price: float | None = None
    category: str = ""
    row: int = 0
    attrs: dict = field(default_factory=dict)
    photos: list = field(default_factory=list)


@dataclass
class Table:
    headers: list
    columns: dict  # роль -> индекс колонки
    products: list


COLUMNS = {
    "sku": ["артикул", "sku"],
    "name": ["название", "наименование"],
    "price": ["цена"],
    "category": ["категория"],
}


def read_rows(path):
    wb = load_workbook(path, read_only=True, data_only=True)
    ws = wb.worksheets[0]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    wb.close()
    return rows


def cell(value):
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return str(value).strip()


def find_columns(headers):
    found = {}
    for i, h in enumerate(headers):
        h = cell(h).lower()
        for role, names in COLUMNS.items():
            if role not in found and h in names:
                found[role] = i
    return found


def load_table(path):
    rows = read_rows(Path(path))
    headers = [cell(h) for h in rows[0]]
    columns = find_columns(headers)
    if "sku" not in columns:
        raise ValueError("не нашёл колонку с артикулом")

    products = []
    for n, row in enumerate(rows[1:], start=2):
        values = [cell(v) for v in row]
        values += [""] * (len(headers) - len(values))
        get = lambda role: values[columns[role]] if role in columns else ""
        if not any(values):
            continue
        price = get("price")
        products.append(Product(
            sku=get("sku"),
            name=get("name"),
            price=float(price) if price else None,
            category=get("category"),
            row=n,
        ))
    return Table(headers, columns, products)
