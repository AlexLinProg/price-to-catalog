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
  body.append(addButton(p));
  c.append(pic, body);
  c.addEventListener("click", () => openItem(p));
  return c;
}

// корзина: id товара -> количество, хранится в браузере
const CART_KEY = "vitrina:" + SHOP.name;
const byId = new Map(PRODUCTS.map(p => [p.id, p]));
let cart = new Map();
try {
  // артикул сверяем: если каталог пересобрали и порядок поменялся, старое не подмешается
  for (const [id, sku, n] of JSON.parse(localStorage.getItem(CART_KEY) || "[]")) {
    const p = byId.get(id);
    if (p && p.sku === sku && p.stock && n > 0) cart.set(id, n);
  }
} catch (e) {}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify([...cart].map(([id, n]) => [id, byId.get(id).sku, n])));
  } catch (e) {}
}

function setQty(p, n) {
  if (n > 0) cart.set(p.id, n);
  else cart.delete(p.id);
  saveCart();
  renderCart();
}

function addLabel(p) {
  if (!p.stock) return p.stockText || "нет в наличии";
  const n = cart.get(p.id);
  return n ? "В корзине: " + n : "В корзину";
}

function addButton(p) {
  const b = el("button", "btn add" + (cart.has(p.id) ? " in" : ""), addLabel(p));
  b.type = "button";
  b.disabled = !p.stock;
  b.dataset.id = p.id;
  b.addEventListener("click", e => {
    e.stopPropagation();
    setQty(p, (cart.get(p.id) || 0) + 1);
  });
  return b;
}

function cartTotal() {
  let sum = 0, unknown = false, count = 0;
  for (const [id, n] of cart) {
    const p = byId.get(id);
    count += n;
    if (p.price == null) unknown = true;
    else sum += p.price * n;
  }
  return { sum, unknown, count };
}

function totalText(t) {
  return money(Math.round(t.sum * 100) / 100) + (t.unknown ? " + товары с ценой по запросу" : "");
}

function renderCart() {
  const t = cartTotal();
  document.getElementById("cart-open").hidden = !t.count;
  document.body.classList.toggle("has-cart", t.count > 0);
  document.getElementById("cart-n").textContent = t.count;
  document.getElementById("cart-sum").textContent = money(Math.round(t.sum * 100) / 100);
  document.getElementById("c-total").textContent = totalText(t);

  const lines = [...cart].map(([id, n]) => {
    const p = byId.get(id);
    const line = el("div", "line");
    const what = el("div", "what");
    what.append(el("div", null, p.name), el("div", "sub", "арт. " + p.sku + " · " + money(p.price)));
    const qty = el("div", "qty");
    const minus = el("button", null, "−");
    const plus = el("button", null, "+");
    minus.type = plus.type = "button";
    minus.setAttribute("aria-label", "меньше");
    plus.setAttribute("aria-label", "больше");
    minus.addEventListener("click", () => setQty(p, n - 1));
    plus.addEventListener("click", () => setQty(p, n + 1));
    qty.append(minus, el("span", null, n), plus);
    line.append(what, qty);
    return line;
  });
  document.getElementById("c-list").replaceChildren(...lines);
  if (!t.count && cartBox.open) cartBox.close();

  // подписи на кнопках в карточках без перерисовки всей сетки
  for (const b of document.querySelectorAll(".add")) {
    const p = byId.get(Number(b.dataset.id));
    b.textContent = addLabel(p);
    b.classList.toggle("in", cart.has(p.id));
  }
  if (itemBox.open && current) updateItemButton();
}

function orderText() {
  const rows = [...cart].map(([id, n], i) => {
    const p = byId.get(id);
    let row = `${i + 1}. ${p.name} (арт. ${p.sku}) - ${n} шт.`;
    if (p.price != null) row += n > 1 ? ` x ${money(p.price)} = ${money(Math.round(p.price * n * 100) / 100)}` : `, ${money(p.price)}`;
    else row += ", цена по запросу";
    return row;
  });
  const out = [SHOP.greeting, "", ...rows, "", "Итого: " + totalText(cartTotal())];
  const comment = document.getElementById("c-comment").value.trim();
  if (comment) out.push("", comment);
  return out.filter((r, i) => r || i).join("\n").trim();
}

function toast(text) {
  let t = document.getElementById("toast");
  if (!t) {
    t = el("div", "toast");
    t.id = "toast";
    document.body.append(t);
  }
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("on"), 1800);
}

// clipboard API есть не везде (например, файл открыт из мессенджера), тогда старый способ
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true, () => copyOld(text));
  }
  return Promise.resolve(copyOld(text));
}
function copyOld(text) {
  const ta = el("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  cartBox.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) {}
  ta.remove();
  return ok;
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
const cartBox = document.getElementById("cart");
let current = null;

function updateItemButton() {
  const b = document.getElementById("i-add");
  b.textContent = addLabel(current);
  b.disabled = !current.stock;
}
document.getElementById("i-add").addEventListener("click", () => {
  setQty(current, (cart.get(current.id) || 0) + 1);
});

function openItem(p) {
  current = p;
  updateItemButton();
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
document.getElementById("cart-open").addEventListener("click", () => cartBox.showModal());
document.getElementById("c-close").addEventListener("click", () => cartBox.close());
document.getElementById("c-copy").addEventListener("click", () => {
  copyText(orderText()).then(ok => toast(ok ? "Заказ скопирован" : "Не получилось скопировать"));
});
// в Telegram текст по ссылке не передать, поэтому сначала копируем, потом открываем чат
function renderChats() {
  const box = document.getElementById("c-chats");
  const links = [];
  if (SHOP.telegram) {
    const a = el("a", "btn ghost", "Открыть Telegram");
    a.href = "https://t.me/" + encodeURIComponent(SHOP.telegram);
    a.target = "_blank";
    a.rel = "noopener";
    a.addEventListener("click", () => copyText(orderText()).then(ok => ok && toast("Заказ скопирован, вставьте его в чат")));
    links.push(a);
  }
  if (SHOP.whatsapp) {
    const a = el("a", "btn ghost", "Отправить в WhatsApp");
    a.target = "_blank";
    a.rel = "noopener";
    // ссылку собираем в момент клика, чтобы попали последние правки
    a.addEventListener("click", () => {
      a.href = "https://wa.me/" + SHOP.whatsapp + "?text=" + encodeURIComponent(orderText());
    });
    a.href = "https://wa.me/" + SHOP.whatsapp;
    links.push(a);
  }
  box.replaceChildren(...links);
}
renderChats();

document.getElementById("c-clear").addEventListener("click", () => {
  if (!confirm("Убрать всё из корзины?")) return;
  cart.clear();
  saveCart();
  renderCart();
});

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
renderCart();
