const DATA = JSON.parse(document.getElementById("data").textContent);
const SHOP = DATA.shop;
const PRODUCTS = DATA.products;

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

function render() {
  const grid = document.getElementById("grid");
  grid.replaceChildren(...PRODUCTS.map(card));
  document.getElementById("empty").hidden = PRODUCTS.length > 0;
}

document.getElementById("shop-name").textContent = SHOP.name;
document.getElementById("shop-note").textContent = SHOP.note;
render();
