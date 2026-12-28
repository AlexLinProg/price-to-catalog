import html
import json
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
        "attrs": list(p.attrs.items()),
        "img": [uri for uri in map(images.get, p.photos) if uri],
    }


def to_json(data):
    # чтобы "</script>" в описании товара не закрыл тег
    return json.dumps(data, ensure_ascii=False).replace("</", "<\\/")


def build_catalog(table, cfg, images=None):
    images = images or ImageCache()
    products = [product_data(p, i, images) for i, p in enumerate(table.products) if p.sku]
    categories = list(dict.fromkeys(p["cat"] for p in products if p["cat"]))
    data = {
        "shop": {"name": cfg.name, "note": cfg.note, "currency": cfg.currency},
        "categories": categories,
        "products": products,
    }
    page = (TEMPLATES / "catalog.html").read_text(encoding="utf-8")
    page = page.replace("/*CSS*/", (TEMPLATES / "catalog.css").read_text(encoding="utf-8"))
    page = page.replace("/*JS*/", (TEMPLATES / "catalog.js").read_text(encoding="utf-8"))
    page = page.replace("{{title}}", html.escape(cfg.name))
    return page.replace("__DATA__", to_json(data))
