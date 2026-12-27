from dataclasses import dataclass, field

from .photos import norm_sku


@dataclass
class Report:
    total: int = 0
    no_sku: list = field(default_factory=list)       # номера строк
    duplicates: dict = field(default_factory=dict)   # артикул -> номера строк
    no_photo: list = field(default_factory=list)     # товары
    no_price: list = field(default_factory=list)     # товары
    orphans: list = field(default_factory=list)      # фото без товара
    warnings: list = field(default_factory=list)

    @property
    def ok(self):
        return not (self.no_sku or self.duplicates or self.no_photo or self.no_price or self.orphans)


def check(table, orphans):
    r = Report(total=len(table.products), orphans=list(orphans), warnings=list(table.warnings))
    seen = {}
    for p in table.products:
        if not p.sku:
            r.no_sku.append(p.row)
            continue
        seen.setdefault(norm_sku(p.sku), []).append(p)
    for items in seen.values():
        if len(items) > 1:
            r.duplicates[items[0].sku] = [p.row for p in items]

    for p in table.products:
        if not p.sku:
            continue
        if not p.photos:
            r.no_photo.append(p)
        if p.price is None:
            r.no_price.append(p)
    return r
