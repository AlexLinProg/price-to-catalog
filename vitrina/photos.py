import re
from pathlib import Path

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif"}

# хвост у второго, третьего фото: "KB-001_2", "KB-001 (3)", "kb-001-02"
SUFFIX = re.compile(r"^(.+?)(?:[\s_.\-]+(\d{1,3})|\s*\((\d{1,3})\))$")


def norm_sku(text):
    # KB-001, kb 001, KB_001 - один и тот же артикул
    return re.sub(r"[\s\-_./]+", "", str(text).lower().replace("ё", "е"))


def scan(folder):
    folder = Path(folder)
    return sorted(p for p in folder.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXT
                  and not p.name.startswith("."))


def guess_key(path, keys, root):
    """Возвращает (артикул, номер фото) или (None, 0)."""
    stem = path.stem
    if norm_sku(stem) in keys:
        return norm_sku(stem), 0
    m = SUFFIX.match(stem)
    if m and norm_sku(m.group(1)) in keys:
        return norm_sku(m.group(1)), int(m.group(2) or m.group(3))
    # фото разложены по папкам: photos/KB-001/1.jpg
    if path.parent != root and norm_sku(path.parent.name) in keys:
        num = int(stem) if stem.isdigit() else 1
        return norm_sku(path.parent.name), num
    return None, 0


def match_photos(products, folder):
    """Раскладывает фото по товарам, возвращает фото, которым товар не нашёлся."""
    folder = Path(folder)
    by_key = {}
    for p in products:
        key = norm_sku(p.sku)
        if key:
            by_key.setdefault(key, []).append(p)

    found = {}
    orphans = []
    for path in scan(folder):
        key, num = guess_key(path, by_key, folder)
        if key is None:
            orphans.append(path)
        else:
            found.setdefault(key, []).append((num, path.name, path))

    for key, items in found.items():
        for p in by_key[key]:  # у дублей одинаковые фото
            p.photos = [path for _, _, path in sorted(items)]
    return orphans
