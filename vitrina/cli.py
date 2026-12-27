import argparse
import sys

from .check import check
from .photos import match_photos
from .table import load_table


def print_report(r, out=sys.stdout):
    w = lambda *a: print(*a, file=out)
    w(f"товаров в прайсе: {r.total}")
    if r.no_sku:
        w(f"\nбез артикула (строки): {', '.join(map(str, r.no_sku))}")
    if r.duplicates:
        w("\nдубли артикулов:")
        for sku, rows in r.duplicates.items():
            w(f"  {sku} - строки {', '.join(map(str, rows))}")
    if r.no_photo:
        w(f"\nбез фото: {len(r.no_photo)}")
        for p in r.no_photo:
            w(f"  {p.sku}  {p.name}  (строка {p.row})")
    if r.no_price:
        w(f"\nбез цены: {len(r.no_price)}")
        for p in r.no_price:
            w(f"  {p.sku}  {p.name}  (строка {p.row})")
    if r.orphans:
        w(f"\nфото, для которых нет товара: {len(r.orphans)}")
        for path in r.orphans:
            w(f"  {path.name}")
    for msg in r.warnings:
        w(f"! {msg}")
    if r.ok:
        w("\nвсё сошлось)")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="vitrina", description="Прайс + папка с фото = каталог одним файлом")
    ap.add_argument("price", help="прайс .xlsx или .csv")
    ap.add_argument("photos", help="папка с фото")
    args = ap.parse_args(argv)

    try:
        table = load_table(args.price)
    except (ValueError, OSError) as e:
        print(f"не смог прочитать прайс: {e}", file=sys.stderr)
        return 2
    orphans = match_photos(table.products, args.photos)
    print_report(check(table, orphans))
    return 0
