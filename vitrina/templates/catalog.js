const DATA = JSON.parse(document.getElementById("data").textContent);
const SHOP = DATA.shop;
const PRODUCTS = DATA.products;

const state = { q: "", cat: "", f: {} };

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
  const c = el("article", "card");
  const pic = el("div", "pic");
  if (p.img.length) pic.style.backgroundImage = `url("${p.img[0]}")`;
  else pic.textContent = (p.name || "?").trim()[0].toUpperCase();
  const body = el("div", "body");
  body.append(el("div", "name", p.name), el("div", "sku", "арт. " + p.sku), priceEl(p));
  c.append(pic, body);
  return c;
}

function matches(p) {
  if (state.cat && p.cat !== state.cat) return false;
  for (const [key, set] of Object.entries(state.f)) {
    if (set.size && !set.has(p.fv[key])) return false;
  }
  const words = low(state.q).split(/\s+/).filter(Boolean);
  return words.every(w => p.text.includes(w));
}

function activeFilters() {
  return Object.values(state.f).reduce((n, set) => n + set.size, 0);
}

function render() {
  const list = PRODUCTS.filter(matches);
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
document.getElementById("f-reset").addEventListener("click", () => {
  state.f = {};
  renderFilters();
  render();
});
if (!DATA.filters.length) document.getElementById("f-open").hidden = true;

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
