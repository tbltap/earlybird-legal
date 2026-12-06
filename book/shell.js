// The site shell: guest top bar, mobile drawer, footer (city tabs from the `cities` RPC, links, app badges).
// One module for every page: book/index.html renders it with the app's rpc; static pages load assets/js/shell.js,
// which renders it with a plain signed-out call. Markup and classes follow the mock-ups (site.css: .top, .drawer, footer.site).
// Data only from the server; links are absolute so the same markup works on every path.

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const LOGO = "/img/bird-mark-gradient.png?v=20261205ow2";
// Top bar and drawer links. FAQ and Stories point at the pages that exist today (see the foundation report).
export const NAV = [
  { key: "find", href: "/book/#/", label: "Find a table" },
  { key: "faq", href: "/faq/", label: "FAQ" },
  { key: "stories", href: "/stories/", label: "Stories" },
];
export const DRAWER = [
  { key: "find", href: "/book/#/", label: "Find a table" },
  { key: "waitlist", href: "/waitlist/?src=menu", label: "Join the waitlist" },   // live-walk-02 (G3)
  { key: "bookings", href: "/book/#/bookings", label: "My bookings" },
  { key: "account", href: "/book/#/account", label: "Your account" },
  { key: "faq", href: "/faq/", label: "FAQ" },
  { key: "stories", href: "/stories/", label: "Stories" },
  { key: "restaurants", href: "/restaurants/", label: "For restaurants" },
];
export const FOOT_LINKS = [
  { href: "/book/#/", label: "Find a table" },
  { href: "/book/#/bookings", label: "My bookings" },
  { href: "/book/#/account", label: "Your account" },
  { href: "/faq/", label: "FAQ" },
  { href: "/restaurants/", label: "For restaurants" },
  { href: "/terms.html", label: "Terms" },
  { href: "/privacy.html", label: "Privacy" },
  { href: "/support.html", label: "Support" },
];
const AREAS_PER_CITY = 10;

export function topBarHtml({ active = "" } = {}) {
  const on = (k) => (k === active ? ' class="on" aria-current="page"' : "");
  return `<div class="wrap">
  <a class="logo" href="/"><img src="${LOGO}" alt="" width="34" height="28">Early Bird</a>
  <nav class="nav" aria-label="Main">${NAV.map((n) => `<a href="${n.href}"${on(n.key)}>${escHtml(n.label)}</a>`).join("")}</nav>
  <div class="right">
    <a class="btn line sm hide-sm" href="/restaurants/">For restaurants</a>
    <a class="btn sm" href="/book/#/">Find a table</a>
    <button class="burger" type="button" data-shell-open aria-label="Menu" aria-controls="site-drawer" aria-expanded="false"><span></span></button>
  </div>
</div>`;
}

export function drawerHtml() {
  return `${DRAWER.map((n) => `<a href="${n.href}">${escHtml(n.label)}</a>`).join("")}
  <a class="btn block" href="/book/#/">Find a table</a>`;
}

// App Store / Google Play badges. Official files when assets/img/badges/ has them, else a labelled slot. Always "Beta".
// Set a flag to true when its official file is added (app-store.svg, google-play.png), so a missing file never 404s.
export const BADGE_FILES = { appStore: true, googlePlay: true };
const linkHref = (v) => (/^https?:\/\//.test(String(v || "")) ? v : "#" + String(v || ""));
export function badgesHtml(links = (typeof window !== "undefined" && window.EB_LINKS) || {}) {
  const one = (href, img, w, label, slot, h = 40) => `<a class="badge" href="${escHtml(linkHref(href))}" aria-label="${escHtml(label)} (beta)"${/^https?:/.test(href || "") ? ' rel="noopener"' : ""}>`
    + (img ? `<img src="${img}" alt="${escHtml(label)}" height="${h}" style="height:${h}px;width:auto;${h > 40 ? `margin:-${(h - 40) / 2}px 0` : ""}" onerror="this.hidden=true;this.nextElementSibling.hidden=false">` : "")
    + `<span class="badge-slot" style="width:${w}px;height:40px"${img ? " hidden" : ""}>${escHtml(slot)}</span></a>`;
  // live-walk-02 (G4): the iPhone app is in beta on TestFlight, so no App Store badge until it is on the App Store
  return `<div class="badges"><a class="badge-beta" href="${escHtml(linkHref(links.testflight))}"${/^https?:/.test(links.testflight || "") ? ' rel="noopener"' : ""}>Try the iPhone beta</a>`
    + `${/^https?:\/\//.test(links.android || "") ? one(links.android, BADGE_FILES.googlePlay && "/assets/img/badges/google-play.png", 135, "Get it on Google Play", "Google Play badge", 58) : ""}`
    + `<span class="badge-note">Free on TestFlight. The App Store app is coming soon.</span></div>`;
}

// Footer city tabs: each city from `cities`, its areas that have restaurants (most first), each opening Find filtered to it.
export function footerCitiesHtml(cities = []) {
  if (!cities.length) return "";
  const areas = (c) => (c.areas || []).filter((a) => Number(a.venues) > 0).sort((x, y) => y.venues - x.venues || String(x.name).localeCompare(y.name)).slice(0, AREAS_PER_CITY);
  const find = (c, a) => `/book/#/?${new URLSearchParams({ city: c.slug, ...(a ? { a: a.name } : {}) }).toString()}`;
  return `<div class="sec-head" style="margin-bottom:0"><h3>Limited tables near you</h3></div>
  <div class="tabs" role="tablist" style="margin-top:14px">${cities.map((c, i) => `<button class="chip${i ? "" : " on"}" type="button" role="tab" aria-selected="${!i}" data-shell-city="${escHtml(c.slug)}">${escHtml(c.name)}</button>`).join("")}</div>
  ${cities.map((c, i) => `<div class="foot-grid foot-city" data-city="${escHtml(c.slug)}"${i ? " hidden" : ""}>
    ${areas(c).map((a) => `<div><a href="${escHtml(find(c, a))}"><b>${escHtml(a.name)}</b></a></div>`).join("")}
    <div><a href="${escHtml(find(c))}"><b>All in ${escHtml(c.name)}</b></a></div></div>`).join("")}`;
}

// no-percent-01: no percent on guest pages before launch (the same switch as Find's preOpen)
const PRE_LAUNCH = () => Date.now() < Date.UTC(2027, 0, 13, 8);
// restaurant-incentivized-01: restaurant pages say "incentivized tables"; guest pages keep "deals"
const ftNote = () => (location.pathname.startsWith("/restaurants/") || location.hash.startsWith("#/biz"))
  ? "Incentivized tables are 25% to 50% off food, and drinks stay full price. You can choose the whole bill instead."
  : PRE_LAUNCH() ? "Each place shows its deal before you book. If drinks are full price, it says so."
  : "Deals are up to 50% off. If drinks are full price, the deal shows it before you book.";
export function footerHtml({ cities = [] } = {}) {
  // Dark, organised footer (owner, 3 Dec 2026: "more organized ... and dark like the venuu.menu"). The city/area grid is gone.
  const col = (title, links) => `<div><h4>${escHtml(title)}</h4>${links.map(([href, label]) => `<a href="${href}">${escHtml(label)}</a>`).join("")}</div>`;
  return `<div class="wrap">
  <div class="ft-top">
    <div class="ft-id">
      <a class="ft-mark" href="/"><img src="/img/bird-white.png?v=20261122" alt="" width="30" height="25"><span>Early Bird</span></a>
      <p class="ft-tag">Live more for less. Limited tables, for a limited time${PRE_LAUNCH() ? "." : ", up to 50% off food."}</p>
      <div class="foot-apps">${badgesHtml()}</div>
    </div>
    <nav class="ft-cols" aria-label="Footer">
      ${col("Guests", [["/book/#/", "Find a table"], ["/book/#/bookings", "My bookings"], ["/book/#/account", "Your account"], ["/stories/", "Stories"]])}
      ${col("Restaurants", [["/restaurants/", "For restaurants"], ["/restaurants/how-it-works/", "How it works"], ["/restaurants/faq/", "Restaurant FAQ"], ["/restaurants/contact/", "Contact us"]])}
      ${col("Help", [["/faq/", "FAQ"], ["/support.html", "Support"], ["/terms.html", "Terms"], ["/privacy.html", "Privacy"]])}
    </nav>
  </div>
  <div class="ft-low">
    <p>© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.</p>
    <p data-ft-note>${escHtml(ftNote())}</p>
  </div>
</div>`;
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
