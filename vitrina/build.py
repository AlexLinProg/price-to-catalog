import html
import json
import re
from pathlib import Path

from .images import ImageCache

TEMPLATES = Path(__file__).parent / "templates"


def product_data(p, i, images):
    return {
        "id": i,
        "sku": p.sku,
        "name": p.name or p.sku,
        "price": p.price,
        "old": p.old_price,
        "cat": p.category,
        "brand": p.brand,
        "desc": p.description,
        "stock": p.in_stock is not False,
        "stockText": stock_text(p),
        "attrs": list(p.attrs.items()),
        "img": [uri for uri in map(images.get, p.photos) if uri],
    }


def stock_text(p):
    if p.in_stock is False:
        # "под заказ" показываю как есть, а "0" и "нет" - одной фразой
        return p.stock if p.stock.lower().startswith(("под заказ", "ожида")) else "нет в наличии"
    return ""


def natural_key(text):
    # 60%, 65%, 75%, 100% - по числам, а не по буквам
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", text)]


def make_filters(table, cfg, max_values=30):
    candidates = []
    if "brand" in table.columns:
        candidates.append(("brand", table.headers[table.columns["brand"]], lambda p: p.brand))
    for i in table.attr_columns:
        name = table.headers[i]
        if name not in cfg.no_filter:
            candidates.append(("a:" + name, name, lambda p, name=name: p.attrs.get(name, "")))

    filters = []
    for key, label, get in candidates:
        values = {get(p) for p in table.products if p.sku and get(p)}
        # одно значение на всех или длинные тексты - это не фильтр
        if not 2 <= len(values) <= max_values or any(len(v) > 40 for v in values):
            continue
        filters.append({"key": key, "label": label, "values": sorted(values, key=natural_key)})
    return filters


def to_json(data):
    # чтобы "</script>" в описании товара не закрыл тег
    return json.dumps(data, ensure_ascii=False).replace("</", "<\\/")


def build_catalog(table, cfg, images=None):
    images = images or ImageCache()
    products = [product_data(p, i, images) for i, p in enumerate(table.products) if p.sku]
    categories = list(dict.fromkeys(p["cat"] for p in products if p["cat"]))
    data = {
        "shop": {
            "name": cfg.name,
            "note": cfg.note,
            "currency": cfg.currency,
            "greeting": cfg.greeting,
            "telegram": cfg.telegram,
            "whatsapp": cfg.whatsapp,
        },
        "categories": categories,
        "filters": make_filters(table, cfg),
        "products": products,
    }
    page = (TEMPLATES / "catalog.html").read_text(encoding="utf-8")
    page = page.replace("/*CSS*/", (TEMPLATES / "catalog.css").read_text(encoding="utf-8"))
    page = page.replace("/*JS*/", (TEMPLATES / "catalog.js").read_text(encoding="utf-8"))
    page = page.replace("{{title}}", html.escape(cfg.name))
    return page.replace("__DATA__", to_json(data))
