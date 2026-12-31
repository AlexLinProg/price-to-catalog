const DATA = JSON.parse(document.getElementById("data").textContent);
const SHOP = DATA.shop;
const PRODUCTS = DATA.products;

const state = { q: "", cat: "", f: {}, min: null, max: null, stock: false, sort: "" };

// ё = е, регистр не важен
function low(s) {
  return String(s || "").toLowerCase().replace(/ё/g, "е");
}

for (const p of PRODUCTS) {
  // значения для фильтров: brand и a:<колонка>
  p.fv = { brand: p.brand };
  for (const [k, v] of p.attrs) p.fv["a:" + k] = v;
  p.text = low([p.name, p.sku, p.brand, p.cat, p.desc, ...p.attrs.map(a => a[1])].join(" "));
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function money(n) {
  if (n == null) return "цена по запросу";
  return n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " " + SHOP.currency;
}

function priceEl(p) {
  const box = el("div", "price", money(p.price));
  if (p.old) box.append(el("s", null, money(p.old)));
  return box;
}

function card(p) {
  const c = el("article", "card" + (p.stock ? "" : " out"));
  const pic = el("div", "pic");
  if (p.img.length) pic.style.backgroundImage = `url("${p.img[0]}")`;
  else pic.textContent = (p.name || "?").trim()[0].toUpperCase();
  const body = el("div", "body");
  body.append(el("div", "name", p.name), el("div", "sku", "арт. " + p.sku), priceEl(p));
  if (p.stockText) body.append(el("div", "stock", p.stockText));
  c.append(pic, body);
  c.addEventListener("click", () => openItem(p));
  return c;
}

function matches(p) {
  if (state.cat && p.cat !== state.cat) return false;
  if (state.stock && !p.stock) return false;
  if (state.min != null && !(p.price >= state.min)) return false;
  if (state.max != null && !(p.price <= state.max)) return false;
  for (const [key, set] of Object.entries(state.f)) {
    if (set.size && !set.has(p.fv[key])) return false;
  }
  const words = low(state.q).split(/\s+/).filter(Boolean);
  return words.every(w => p.text.includes(w));
}

function activeFilters() {
  let n = Object.values(state.f).reduce((n, set) => n + set.size, 0);
  if (state.stock) n++;
  if (state.min != null || state.max != null) n++;
  return n;
}

const SORTS = {
  // без цены всегда в конце
  cheap: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
  dear: (a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity),
  name: (a, b) => a.name.localeCompare(b.name, "ru"),
};

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

function render() {
  const list = PRODUCTS.filter(matches);
  if (SORTS[state.sort]) list.sort(SORTS[state.sort]);
  document.getElementById("found").textContent =
    list.length + " " + plural(list.length, "товар", "товара", "товаров");
  document.getElementById("grid").replaceChildren(...list.map(card));
  document.getElementById("empty").hidden = list.length > 0;
  const n = activeFilters();
  const badge = document.getElementById("f-count");
  badge.hidden = !n;
  badge.textContent = n;
  document.getElementById("f-apply").textContent = "Показать " + list.length;
}

function renderFilters() {
  const body = document.getElementById("f-body");
  const groups = DATA.filters.map(f => {
    const set = state.f[f.key] || (state.f[f.key] = new Set());
    const g = el("div", "group");
    const chips = el("div", "chips");
    for (const v of f.values) {
      const b = el("button", "chip" + (set.has(v) ? " on" : ""), v);
      b.type = "button";
      b.addEventListener("click", () => {
        set.has(v) ? set.delete(v) : set.add(v);
        b.classList.toggle("on", set.has(v));
        render();
      });
      chips.append(b);
    }
    g.append(el("h3", null, f.label), chips);
    return g;
  });
  body.replaceChildren(...groups);
}

const sheet = document.getElementById("filters");
document.getElementById("f-open").addEventListener("click", () => {
  renderFilters();
  sheet.showModal();
});
document.getElementById("f-close").addEventListener("click", () => sheet.close());
document.getElementById("f-apply").addEventListener("click", () => sheet.close());
function num(v) {
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
for (const id of ["f-min", "f-max"]) {
  document.getElementById(id).addEventListener("input", e => {
    state[id === "f-min" ? "min" : "max"] = num(e.target.value);
    render();
  });
}
document.getElementById("f-stock").addEventListener("change", e => {
  state.stock = e.target.checked;
  render();
});
if (PRODUCTS.every(p => p.stock)) document.getElementById("f-stock-box").hidden = true;

document.getElementById("f-reset").addEventListener("click", () => {
  state.f = {};
  state.min = state.max = null;
  state.stock = false;
  for (const id of ["f-min", "f-max"]) document.getElementById(id).value = "";
  document.getElementById("f-stock").checked = false;
  renderFilters();
  render();
});

document.getElementById("sort").addEventListener("change", e => {
  state.sort = e.target.value;
  render();
});

const itemBox = document.getElementById("item");

function openItem(p) {
  document.getElementById("i-sku").textContent = "арт. " + p.sku;
  document.getElementById("i-name").textContent = p.name;
  document.getElementById("i-price").replaceChildren(priceEl(p));
  document.getElementById("i-stock").textContent = p.stockText;

  const gallery = document.getElementById("i-gallery");
  gallery.replaceChildren(...p.img.map((src, i) => {
    const img = el("img");
    img.src = src;
    img.alt = p.name + (i ? " фото " + (i + 1) : "");
    return img;
  }));
  gallery.scrollLeft = 0;
  const dots = document.getElementById("i-dots");
  dots.replaceChildren(...(p.img.length > 1 ? p.img.map((_, i) => el("i", i ? "" : "on")) : []));
  gallery.onscroll = () => {
    const i = Math.round(gallery.scrollLeft / gallery.clientWidth);
    [...dots.children].forEach((d, j) => d.classList.toggle("on", i === j));
  };

  const rows = [];
  if (p.brand) rows.push(["Бренд", p.brand]);
  if (p.cat) rows.push(["Категория", p.cat]);
  rows.push(...p.attrs);
  document.getElementById("i-attrs").replaceChildren(...rows.flatMap(([k, v]) => [el("dt", null, k), el("dd", null, v)]));
  document.getElementById("i-desc").textContent = p.desc;
  itemBox.showModal();
}
document.getElementById("i-close").addEventListener("click", () => itemBox.close());

// клик по затемнению вокруг окна закрывает его
for (const d of document.querySelectorAll("dialog")) {
  d.addEventListener("click", e => { if (e.target === d) d.close(); });
}

function renderCats() {
  const nav = document.getElementById("cats");
  if (!DATA.categories.length) return;
  const chips = [["", "Все"], ...DATA.categories.map(c => [c, c])].map(([value, label]) => {
    const b = el("button", "chip" + (state.cat === value ? " on" : ""), label);
    b.type = "button";
    b.addEventListener("click", () => {
      state.cat = value;
      renderCats();
      render();
    });
    return b;
  });
  nav.replaceChildren(...chips);
}

document.getElementById("q").addEventListener("input", e => {
  state.q = e.target.value;
  render();
});

document.getElementById("shop-name").textContent = SHOP.name;
document.getElementById("shop-note").textContent = SHOP.note;
renderCats();
render();
