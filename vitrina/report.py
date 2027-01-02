"""Отчёт о проверке в html: что сопоставилось, чего не хватает.
Его удобно отправить магазину, чтобы поправили прайс или фото."""
from html import escape
from pathlib import Path

STYLE = """
body { font: 15px/1.45 -apple-system, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; background: #f4f4f1; color: #1d1d1b; }
main { max-width: 980px; margin: 0 auto; padding: 20px 14px 40px; }
h1 { font-size: 22px; margin: 0 0 4px; }
h2 { font-size: 17px; margin: 26px 0 8px; }
.muted { color: #77756f; }
.tiles { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
.tile { background: #fff; border-radius: 12px; padding: 10px 14px; min-width: 130px; }
.tile b { display: block; font-size: 24px; }
.tile.bad b { color: #c0392b; }
.box { background: #fff; border-radius: 12px; padding: 4px 14px; }
.box li { margin: 6px 0; }
table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; font-size: 14px; }
th, td { text-align: left; padding: 7px 10px; border-bottom: 1px solid #e3e1dc; vertical-align: top; }
th { background: #ecebe7; font-weight: 600; }
tr.bad td { background: #fff3ef; }
.wrap { overflow-x: auto; }
.ok { color: #2e7d32; }
"""


def rel(path, root):
    try:
        return str(Path(path).relative_to(root))
    except ValueError:
        return Path(path).name


def _list(title, items):
    if not items:
        return ""
    lis = "".join(f"<li>{i}</li>" for i in items)
    return f"<h2>{escape(title)} ({len(items)})</h2><div class='box'><ul>{lis}</ul></div>"


def _product(p):
    return f"<b>{escape(p.sku)}</b> {escape(p.name)} <span class='muted'>(строка {p.row})</span>"


def build_report(table, report, photos_root, title="Проверка прайса"):
    e = escape
    problems = (len(report.no_sku) + len(report.duplicates) + len(report.no_photo)
                + len(report.no_price) + len(report.orphans))
    with_photo = sum(1 for p in table.products if p.photos)
    tiles = [
        ("товаров", report.total, False),
        ("с фото", with_photo, False),
        ("фото лишние", len(report.orphans), bool(report.orphans)),
        ("что поправить", problems, bool(problems)),
    ]
    out = [f"<h1>{e(title)}</h1>"]
    out.append("<div class='tiles'>" + "".join(
        f"<div class='tile{' bad' if bad else ''}'><b>{n}</b>{e(label)}</div>" for label, n, bad in tiles) + "</div>")
    if report.ok:
        out.append("<p class='ok'>Всё сошлось: у каждого товара есть артикул, цена и фото.</p>")

    out.append(_list("Без артикула", [f"строка {n}" for n in report.no_sku]))
    out.append(_list("Дубли артикулов", [
        f"<b>{e(sku)}</b> <span class='muted'>строки {', '.join(map(str, rows))}</span>"
        for sku, rows in report.duplicates.items()]))
    out.append(_list("Нет фото", [_product(p) for p in report.no_photo]))
    out.append(_list("Нет цены", [_product(p) for p in report.no_price]))
    out.append(_list("Фото, для которых нет товара", [e(rel(p, photos_root)) for p in report.orphans]))
    out.append(_list("Замечания", [e(w) for w in report.warnings]))

    bad = {id(p) for p in report.no_photo + report.no_price}
    dup_rows = {r for rows in report.duplicates.values() for r in rows}
    rows = []
    for p in table.products:
        cls = " class='bad'" if id(p) in bad or p.row in dup_rows else ""
        price = "" if p.price is None else f"{p.price:g}"
        photos = "<br>".join(e(rel(f, photos_root)) for f in p.photos) or "<span class='muted'>нет</span>"
        rows.append(f"<tr{cls}><td>{p.row}</td><td>{e(p.sku)}</td><td>{e(p.name)}</td>"
                    f"<td>{price}</td><td>{photos}</td></tr>")
    out.append("<h2>Что с чем сопоставилось</h2><div class='wrap'><table>"
               "<tr><th>Строка</th><th>Артикул</th><th>Название</th><th>Цена</th><th>Фото</th></tr>"
               + "".join(rows) + "</table></div>")

    body = "\n".join(x for x in out if x)
    return (f"<!doctype html><html lang='ru'><head><meta charset='utf-8'>"
            f"<meta name='viewport' content='width=device-width, initial-scale=1'>"
            f"<title>{e(title)}</title><style>{STYLE}</style></head><body><main>{body}</main></body></html>\n")
