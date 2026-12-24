import i18n from "./language.js?v=global04";
// The site shell: guest top bar, mobile drawer, footer (city tabs from the `cities` RPC, links, app badges).
// One module for every page: book/index.html renders it with the app's rpc; static pages load assets/js/shell.js,
// which renders it with a plain signed-out call. Markup and classes follow the mock-ups (site.css: .top, .drawer, footer.site).
// Data only from the server; links are absolute so the same markup works on every path.

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const LOGO = "/img/logo-boxes.svg?v=20261220bls1";
// Top bar and drawer links. FAQ and Stories point at the pages that exist today (see the foundation report).
export const NAV = [];   // blank-site-01 (owner 20 Dec 2026): the site is blank for now
export const DRAWER = [
  { key: "bookings", href: "/book/#/bookings", label: "My bookings" },
  { key: "account", href: "/book/#/account", label: "Your account" },
];
export const FOOT_LINKS = [
  { href: "/terms.html", label: "Terms" },
  { href: "/privacy.html", label: "Privacy" },
  { href: "/support.html", label: "Support" },
];
const AREAS_PER_CITY = 10;

export function topBarHtml({ active = "" } = {}) {
  const on = (k) => (k === active ? ' class="on" aria-current="page"' : "");
  return ("<div class=\"wrap\">\n  <a class=\"logo\" href=\"/\"><img src=\"" + `${LOGO}` + "\" alt=\"Early Bird\" style=\"width:76px;height:auto\"></a>\n  <nav class=\"nav\" aria-label=\"" + i18n.phrase("Main navigation", true) + "\">" + `${NAV.map((n) => `<a href="${n.href}"${on(n.key)}>${i18n.ui(i18n.language === "en" ? n.label : ({ bookings: "Bookings", account: "Account" }[n.key] || n.label))}</a>`).join("")}` + "</nav>\n  <div class=\"right\">\n    <button class=\"burger\" type=\"button\" data-shell-open aria-label=\"" + `${i18n.ui("Menu")}` + "\" aria-controls=\"site-drawer\" aria-expanded=\"false\"><span></span></button>\n  </div>\n</div>");
}

export function drawerHtml() {
  return `${DRAWER.map((n) => `<a href="${n.href}">${i18n.ui(i18n.language === "en" ? n.label : ({ bookings: "Bookings", account: "Account" }[n.key] || n.label))}</a>`).join("")}`;
}

// App Store / Google Play badges. Official files when assets/img/badges/ has them, else a labelled slot. (app-store-live-01: no "beta")
// Set a flag to true when its official file is added (app-store.svg, google-play.png), so a missing file never 404s.
export const BADGE_FILES = { appStore: true, googlePlay: true };
const linkHref = (v) => (/^https?:\/\//.test(String(v || "")) ? v : "#" + String(v || ""));
export function badgesHtml(links = (typeof window !== "undefined" && window.EB_LINKS) || {}) {
  const one = (href, img, w, label, slot, h = 40) => `<a class="badge" href="${escHtml(linkHref(href))}" aria-label="${escHtml(label)}"${/^https?:/.test(href || "") ? ' rel="noopener"' : ""}>`
    + (img ? `<img src="${img}" alt="${escHtml(label)}" height="${h}" style="height:${h}px;width:auto;${h > 40 ? `margin:-${(h - 40) / 2}px 0` : ""}" onerror="this.hidden=true;this.nextElementSibling.hidden=false">` : "")
    + `<span class="badge-slot" style="width:${w}px;height:40px"${img ? " hidden" : ""}>${escHtml(slot)}</span></a>`;
  // app-store-live-01 (owner 8 Dec 2026): the iPhone app is on the App Store
  // waitlist-off-01 (owner 20 Dec 2026): no store badges and no waitlist button until the app opens
  return "";
}

// Footer city tabs: each city from `cities`, its areas that have restaurants (most first), each opening Find filtered to it.
export function footerCitiesHtml(cities = []) {
  if (!cities.length) return "";
  const areas = (c) => (c.areas || []).filter((a) => Number(a.venues) > 0).sort((x, y) => y.venues - x.venues || String(x.name).localeCompare(y.name)).slice(0, AREAS_PER_CITY);
  const find = () => "/";
  return ("<div class=\"sec-head\" style=\"margin-bottom:0\"><h3>" + i18n.phrase("Offers near you", true) + "</h3></div>\n  <div class=\"tabs\" role=\"tablist\" style=\"margin-top:14px\">" + `${cities.map((c, i) => `<button class="chip${i ? "" : " on"}" type="button" role="tab" aria-selected="${!i}" data-shell-city="${escHtml(c.slug)}">${escHtml(c.name)}</button>`).join("")}` + "</div>\n  " + `${cities.map((c, i) => ("<div class=\"foot-grid foot-city\" data-city=\"" + `${escHtml(c.slug)}` + "\"" + `${i ? " hidden" : ""}` + ">\n    " + `${areas(c).map((a) => `<div><a href="${escHtml(find(c, a))}"><b>${escHtml(a.name)}</b></a></div>`).join("")}` + "\n    <div><a href=\"" + `${escHtml(find(c))}` + "\"><b>" + i18n.phrase("All in %@", true, `${escHtml(c.name)}`) + "</b></a></div></div>")).join("")}`);
}

// no-percent-01: no percent on guest pages before launch (the same switch as Find's preOpen)
const PRE_LAUNCH = () => Date.now() < Date.UTC(2027, 0, 18, 8);
// restaurant-incentivized-01: restaurant pages say "incentivized tables"; guest pages keep "deals"
const ftNote = () => (location.pathname.startsWith("/restaurants/") || location.hash.startsWith("#/biz"))
  ? i18n.phrase("25% to 50% off, in the windows and times you pick.", false)   // free-partner-02 (owner, 11 Dec 2026)
  : PRE_LAUNCH() ? i18n.phrase("Each place shows its deal before you book.", false)
  : i18n.phrase("Deals are up to 50% off food and drink.", false);
export function footerHtml({ cities = [] } = {}) {
  // blank-site-01 (owner 20 Dec 2026): three links and who runs the site, nothing else
  return ("<div class=\"wrap\"><div class=\"ft-low\" style=\"border:0;margin:0;padding:0\">\n    <p>" + `${FOOT_LINKS.map((l) => `<a href="${l.href}" style="color:inherit;margin-inline-end:12px;overflow-wrap:anywhere">${i18n.ui(l.label)}</a>`).join(" ")}` + "</p>\n    <p>" + i18n.phrase("© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.", true) + "</p>\n  </div></div>");
}

// A signed-out `cities` call (the same RPC the app makes for visitors), for static pages.
export async function publicRpc(fn, params = {}) {
  const CFG = window.EB_CONFIG;
  if (!CFG?.url) return null;
  const res = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: CFG.key, Authorization: `Bearer ${CFG.key}`, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(`${fn} ${res.status}`);
  return res.status === 204 ? null : res.json();
}

function bind(top, drawer, foot) {
  const btn = top?.querySelector("[data-shell-open]");
  const close = () => { drawer?.classList.remove("open"); btn?.setAttribute("aria-expanded", "false"); };
  if (btn && drawer) {
    btn.onclick = (e) => { e.preventDefault(); const open = drawer.classList.toggle("open"); btn.setAttribute("aria-expanded", String(open)); };
    drawer.onclick = (e) => { if (e.target.closest("a")) close(); };
    addEventListener("hashchange", close);
  }
  if (foot) addEventListener("hashchange", () => { const n = foot.querySelector("[data-ft-note]"); if (n) n.textContent = ftNote(); });
  if (foot) foot.onclick = (e) => {
    const b = e.target.closest("[data-shell-city]"); if (!b) return;
    foot.querySelectorAll("[data-shell-city]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", String(on)); });
    foot.querySelectorAll(".foot-city").forEach((g) => { g.hidden = g.dataset.city !== b.dataset.shellCity; });
  };
}

// Fill the shell into existing elements (any may be missing). `rpc` defaults to the signed-out call; `cities` skips the call.
export async function renderShell({ top = document.getElementById("site-top"), drawer = document.getElementById("site-drawer"),
  foot = document.getElementById("site-foot"), active = "", rpc = publicRpc, cities = null } = {}) {
  if (top) top.innerHTML = topBarHtml({ active });
  if (drawer) drawer.innerHTML = drawerHtml();
  if (foot) foot.innerHTML = footerHtml({ cities: cities || [] });
  bind(top, drawer, foot);
  if (foot && !cities) {
    try {
      const rows = await rpc("cities");
      const box = foot.querySelector("[data-shell-cities]");
      if (box && Array.isArray(rows)) box.innerHTML = footerCitiesHtml(rows);
    } catch { /* the footer still has its links and badges */ }
  }
}
