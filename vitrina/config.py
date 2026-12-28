import tomllib
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class Shop:
    name: str = "Каталог"
    note: str = ""          # строка под названием: доставка, самовывоз и тп
    currency: str = "₽"
    telegram: str = ""      # ник магазина без @
    whatsapp: str = ""      # номер только цифрами, с кодом страны
    greeting: str = "Здравствуйте! Хочу заказать:"
    columns: dict = field(default_factory=dict)  # роль -> своё название колонки
    no_filter: list = field(default_factory=list)  # характеристики, по которым фильтр не нужен


def load_config(path):
    if not path:
        return Shop()
    data = tomllib.loads(Path(path).read_text(encoding="utf-8"))
    shop = data.get("shop", {})
    known = {k: v for k, v in shop.items() if k in Shop.__dataclass_fields__ and k not in ("columns", "no_filter")}
    cfg = Shop(**known)
    cfg.columns = {k: str(v) for k, v in data.get("columns", {}).items()}
    cfg.no_filter = list(data.get("filters", {}).get("skip", []))
    cfg.telegram = cfg.telegram.lstrip("@").strip()
    cfg.whatsapp = "".join(ch for ch in cfg.whatsapp if ch.isdigit())
    return cfg
