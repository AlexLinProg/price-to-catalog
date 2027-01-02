import argparse
import sys
from pathlib import Path

from .build import build_catalog
from .check import check
from .config import load_config
from .images import ImageCache
from .photos import match_photos
from .report import build_report, rel
from .table import load_table


def print_report(r, root, out=sys.stdout):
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
            w(f"  {rel(path, root)}")
    for msg in r.warnings:
        w(f"! {msg}")
    if r.ok:
        w("\nвсё сошлось)")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="vitrina", description="Прайс + папка с фото = каталог одним файлом")
    ap.add_argument("price", help="прайс .xlsx или .csv")
    ap.add_argument("photos", help="папка с фото")
    ap.add_argument("-c", "--config", help="настройки магазина, см. shop.example.toml")
    ap.add_argument("-o", "--out", default="catalog.html", help="куда сохранить каталог (по умолчанию catalog.html)")
    ap.add_argument("--size", type=int, default=900, help="до скольки пикселей ужимать фото (по умолчанию 900)")
    ap.add_argument("--check", action="store_true", help="только проверить, каталог не собирать")
    ap.add_argument("--report", metavar="FILE", help="сохранить отчёт о проверке в html")
    args = ap.parse_args(argv)

    try:
        cfg = load_config(args.config)
    except (OSError, ValueError) as e:
        print(f"не смог прочитать настройки: {e}", file=sys.stderr)
        return 2
    try:
        table = load_table(args.price, cfg.columns)
    except (ValueError, OSError) as e:
        print(f"не смог прочитать прайс: {e}", file=sys.stderr)
        return 2
    orphans = match_photos(table.products, args.photos)
    report = check(table, orphans)
    print_report(report, args.photos)
    if args.report:
        title = f"Проверка прайса: {Path(args.price).name}"
        Path(args.report).write_text(build_report(table, report, args.photos, title), encoding="utf-8")
        print(f"\nотчёт: {args.report}")
    if args.check:
        return 0

    images = ImageCache(args.size)
    out = Path(args.out)
    out.write_text(build_catalog(table, cfg, images), encoding="utf-8")
    for path in images.broken:
        print(f"! не открылось фото {path.name}, пропустил")
    print(f"\nкаталог: {out} ({out.stat().st_size // 1024} КБ)")
    return 0
