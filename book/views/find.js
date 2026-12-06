// Find: Find a table (list, map, filters, search suggestions, city change), cuisine view, Deals starting soon,
// city and area pages, tracked posts. Rebuilt to the approved mock-ups (W1, 29 Nov 2026). Every server call keeps its
// name and inputs: config, cities, cuisines, search_venues, availability, suggest, area_page, follow_area, link_post, link_bio.
import { Auth, CREDIT, S, checkoutHref, clampParty, dealFirst, dealRule, cardRule, offWord, deviceId, friendly, hasBookableDeal, isPreview, loadAvail, loadCities, loadConfig, partyMax, rate10, rpc } from "../core.js?v=20261205bp1";
import { MEALS, cap, cardPhoto, cuisineText, dateObj, dayLabel, esc, fmtDate, go, ic, isPartner, kmBetween, m0, navigate, nearestCity, setCity, setTitle, showPage, showRaw, slotFitsVerifiedHours, slugify, time12, toast, todayAt, val, venueDisplay, view } from "../app.js?v=20261205bp1";
// prelisted-web-02: inSM = the date label only for Santa Monica places
import { OPENS_DAY, foodPhoto, inSM, notifyOpen, preOpen, previewHtml, pvFoods, pvPhoto } from "./place.js?v=20261205bp1";
// Owner picks (img-pick-*, 29-30 Nov): our own photos for the city tiles and the Venice area page header (Santa Monica
// follows once its photo is picked).
const CITY_TILE = { "los-angeles": "/assets/img/generated/city-los-angeles-tile-480.webp", "new-york": "/assets/img/generated/city-new-york-tile-480.webp" };   // speed-01
const AREA_PHOTO = { "venice": { src: "/assets/img/generated/area-venice.jpg", alt: "Venice, Los Angeles" }, "santa-monica": { src: "/assets/img/generated/area-santa-monica-6.jpg", alt: "The California Incline in Santa Monica, looking north up the coast" } };

// This screen's layout file, added once (book/index.html is the PM's).
export function ensureCss(href) {
  if ([...document.styleSheets].some((s) => (s.href || "").endsWith(href)) || document.querySelector(`link[data-ensure="${href}"]`)) return;
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; l.dataset.ensure = href; document.head.appendChild(l);
}
ensureCss("/assets/css/find.css?v=20261205bp1");
// waitlist-box-01: the shared waitlist box (Find before launch, home, /waitlist/): its CSS, and its script once
ensureCss("/assets/css/waitlist-box.css?v=20261205bp1");
if (!document.querySelector("script[data-wlbox-js]")) { const s = document.createElement("script"); s.src = "/assets/js/waitlist-box.js?v=20261205bp1"; s.defer = true; s.dataset.wlboxJs = ""; document.head.appendChild(s); }

/* ───────────────────────────── state and parameters ───────────────────────────── */
export const H = { q: "", near: null, cuisines: [], areas: [], prices: [], sort: "featured", date: "", time: "", now: false, map: false, meal: "dinner", diners: 2, disc: 0, rows: [], offset: 0, more: false, loading: false, sel: "" };
// Discount filter (owner, 22 Nov): "at least X% off".
export const DISCOUNTS = [[50, "50% off"], [40, "40% or more"], [30, "30% or more"], [25, "25% or more"]];
export const dealOff = (v) => Number(v.deal?.max_discount ?? v.deal?.discount ?? 0);
export const discOk = (v) => !H.disc || dealOff(v) >= H.disc;
export const SORTS = [["featured", "Featured first"], ["distance", "Nearest first"], ["highest_rated", "Highest rated"], ["new", "Newest"], ["alphabetical", "A to Z"]];
export const list = (v) => String(v || "").split("|").filter(Boolean);
// Food by default (owner, 3 Dec 2026: "food only please by default"): a place whose every cuisine is a drinks one (bar,
// wine bar, juice or boba shop) is left out unless the guest asks for drinks (a drinks cuisine picked, drinks words typed)
// or typed its name. A place with no cuisine on record stays. Same rule as the app (FoodOnly).
const DRINK_CUISINES = new Set(["wine & cocktails", "wine bar", "bars & pubs", "bar", "pub", "cocktail bar", "sports bar", "brewery", "juice & smoothies", "boba & tea"]);
const DRINK_WORDS = /(^|[^a-z])(drinks?|bars?|pubs?|wines?|cocktails?|beers?|brewery|tavern|lounge|boba|juice|smoothies?|happy|spirits|sake|vineyard)([^a-z]|$)/i;
export const drinksOnly = (v) => (v.cuisines || []).length > 0 && v.cuisines.every((c) => DRINK_CUISINES.has(String(c).toLowerCase()));
export const keepFood = (v) => !drinksOnly(v) || H.cuisines.some((c) => DRINK_CUISINES.has(String(c).toLowerCase())) || DRINK_WORDS.test(H.q || "")
  || (H.q.trim().length >= 2 && String(v.name || "").toLowerCase().includes(H.q.trim().toLowerCase()));
export function homeParams(extra = {}) {
  const p = { city: S.city.slug, meal: H.meal, diners: H.diners, ...(H.q ? { q: H.q } : {}), ...(H.cuisines.length ? { c: H.cuisines.join("|") } : {}),
    ...(H.areas.length ? { a: H.areas.join("|") } : {}), ...(H.prices.length ? { p: H.prices.join("|") } : {}), ...(H.sort !== "featured" ? { sort: H.sort } : {}),
    ...(H.date ? { date: H.date } : {}), ...(H.time ? { t: H.time } : {}), ...(H.now ? { now: 1 } : {}), ...(H.disc ? { off: H.disc } : {}), ...(H.map ? { map: 1 } : {}),
    ...(H.near ? { near: `${H.near.lat},${H.near.lng}` } : {}), ...extra };
  Object.keys(p).forEach((k) => (p[k] === "" || p[k] == null) && delete p[k]);
  return p;
}
export const findHref = (extra = {}) => `#/?${new URLSearchParams(homeParams(extra))}`;
// "Near me": the browser's location (asked only when the button is pressed), rounded to about 100 m, kept in the address.
export function useNearMe() {
  if (H.near) return go("/", homeParams({ near: "" }));
  if (!navigator.geolocation) return toast("Your browser can't share your location. Pick a city instead.");
  toast("Finding restaurants near you…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      loadCities().then(() => { if (!S.city || kmBetween(lat, lng, S.city.lat, S.city.lng) > 80) setCity(nearestCity(lat, lng)); go("/", homeParams({ near: `${lat.toFixed(3)},${lng.toFixed(3)}` })); });
    },
    () => toast("Location is off for this site. Allow it in your browser, or pick a city."),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
}
export const distTxt = (v) => (H.near && v.distance_km != null ? `${(v.distance_km * 0.621).toFixed(v.distance_km < 16 ? 1 : 0)} mi` : "");

/* ───────────────────────────── small pieces ───────────────────────────── */
const SVG = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${d}</svg>`;
const I_SEARCH = SVG('<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>');
const I_NEAR = SVG('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>');
const I_FILT = SVG('<path d="M3 8h10M17 8h4M3 16h4M11 16h10"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>');
const I_GO = SVG('<circle cx="12" cy="12" r="10"/><path d="M7 12h10M13 8l4 4-4 4"/>');
const I_X = SVG('<path d="M6 6l12 12M18 6L6 18"/>');
const I_PLATE = SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>');
const I_FOOD = SVG('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10"/>');
const I_PIN = SVG('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>');
export const tm = (t) => time12(t).replace(/(AM|PM)$/, (m) => " " + m.toLowerCase());
export const thumbHtml = (v) => {
  const img = cardPhoto(v);
  return `<div class="thumb">${esc((v.name || "?").charAt(0))}${img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>`;
};
// A photo box: the picture, or the first letter, or a labelled slot when the file isn't there yet.
export const photoBox = (src, label, cls = "") => `<div class="ph ${cls}" data-label="${esc(label)}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" onload="this.parentNode.classList.add('has-img')" onerror="this.remove()">` : ""}</div>`;
export const priceTxt = (v) => (v.price_tier ? `<span class="price">${"$".repeat(v.price_tier)}</span>` : "");
const cityPlaces = (c) => (c.areas || []).reduce((n, a) => n + Number(a.venues || 0), 0);

// The venue's slots for the chosen day (or all days) that can be booked, soonest first.
export function slotsOf(v, a = v._avail) {
  const out = [];
  for (const day of a?.days || []) {
    if (!day.open || (H.date && day.date !== H.date)) continue;
    for (const s of day.slots || []) if (s.left > 0 && slotFitsVerifiedHours(v, day.date, s.time)) out.push({ date: day.date, time: s.time, left: s.left, discount: s.discount });
  }
  return out.sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
}
const mins = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
export function dayWord(date, tz) {
  const today = todayAt(tz), t = dateObj(today); t.setUTCDate(t.getUTCDate() + 1);
  return date === today ? "Today" : date === t.toISOString().slice(0, 10) ? "Tomorrow" : fmtDate(date, { weekday: "short" });
}
// A result card, one design for every list (find, city, area, post, deals now).
export function cardHtml(v, o = {}) {
  v = venueDisplay(v);   // the same verified corrections as the venue page (area, hours, address)
  const href = `#/r/${esc(v.slug)}?meal=${H.meal}&diners=${H.diners}`;
  const joined = !isPreview(v);   // only a place that has not joined is "Not on Early Bird yet"
  const where = [distTxt(v), v.area, (v.cuisines || [])[0]].filter(Boolean).map(esc).join(" · ");
  const rating = joined && v.rating != null ? ` · <span class="stars">${rate10(v.rating)} (${v.review_count ?? 0})</span>` : "";
  const photo = joined ? cardPhoto(v) : (foodPhoto(v) || cardPhoto(v));
  const ph = `<div class="ph">${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="initial">${esc((v.name || "?").charAt(0))}</span>`}</div>`;
  if (!joined) {
    // Not joined: the same card as every place (owner, 29 Nov: "only one style"), just never a deal, percent, fee or Book.
    // prelisted-web-01: before launch, a sign-up under the card (a div, so the button isn't inside the link). no-date-01: no date.
    if (preOpen()) return `<div class="card fcard pre" data-set="prelisted-web-01"><a class="pre-a" href="${href}" data-ev="place">${ph}<div class="row"><div class="name">${esc(v.name)}</div></div>
      <div class="row sub"><div class="where">${where}</div></div></a><div class="pre-open">${notifyOpen(v, "btn line sm pre-notify")}</div></div>`;
    return `<a class="card fcard" href="${href}" data-ev="place">${ph}<div class="row"><div class="name">${esc(v.name)}</div></div>
      <div class="row sub"><div class="where">${where}</div></div></a>`;
  }
  const n = o.next ?? slotsOf(v)[0];
  const pct = preOpen() ? 0 : (n?.discount ?? dealOff(v));   // no-percent-01: no percent before launch
  const next = n ? `<div class="next">${o.soon != null ? `<span class="soon">Starts in ${o.soon} min</span> ` : ""}${dayWord(n.date, v.timezone)} ${tm(n.time)} · <span class="left">${n.left} table${n.left === 1 ? "" : "s"} left</span></div>`
    : preOpen() ? `<div class="next muted">Book when it opens on Early Bird</div>`   // opens-line-01: before launch
    : `<div class="next muted">No ${H.meal} tables${H.date ? " that day" : " in the next days"}</div>`;
  return `<a class="card fcard" href="${href}${n ? `&date=${n.date}` : ""}" data-ev="place">${ph}<div class="row"><div class="name">${esc(v.name)}</div>${pct ? `<span class="deal">${pct}% ${offWord(v.deal)}</span>` : ""}</div>
    ${pct && cardRule(v.deal) ? `<div class="row sub"><div class="where drk">${esc(cardRule(v.deal))}</div></div>` : ""}<div class="row sub"><div class="where">${where}${rating}</div><span class="go">${I_GO}</span></div>${next}</a>`;
}
export const resultHtml = cardHtml, resultHtmlDesk = cardHtml;
const skeleton = (n = 8) => `<div class="cards fcards" aria-busy="true" aria-label="Loading places">${'<div class="skc"><div class="skp"></div><div class="skl w60"></div><div class="skl w80"></div><div class="skl w40"></div></div>'.repeat(n)}</div>`;

/* ───────────────────────────── cities pop-up and first visit ───────────────────────────── */
export function citiesHtml(cur) {
  return `<div class="cities">${(S.cities || []).filter((c) => (c.venues ?? 1) > 0 || cityPlaces(c) > 0 || true).map((c) => `<a class="city${cur && c.slug === cur.slug ? " on" : ""}" href="#/?city=${esc(c.slug)}">${photoBox(CITY_TILE[c.slug] || `/img/areas/${c.slug}.jpg`, c.name)}<div class="t"><b>${esc(c.name)}</b>${cityPlaces(c) ? `<span class="pill">${cityPlaces(c)} place${cityPlaces(c) === 1 ? "" : "s"}</span>` : ""}</div></a>`).join("")}</div>`;
}
export function viewPickArea() {
  setTitle("Choose a city");
  showRaw(`<main><div class="wrap fpage"><div class="crumbs"><a href="/">Home</a><span>/</span><b>Find a table</b></div>
    <h1 class="fh1">Where are you looking?</h1><p class="fsub">See restaurants with limited tables near you, or pick a city.</p>
    <div class="areaact"><button class="btn lg" type="button" id="pick-near" data-ev="near">Use my location</button></div>
    <div class="sheet wide" style="margin-top:32px;padding:0;width:100%;max-width:none;overflow:visible">${citiesHtml(null)}</div></div></main>`);
  document.getElementById("pick-near").onclick = useNearMe;
}

/* ───────────────────────────── banner for a cuisine ───────────────────────────── */
const bannerSlug = (n) => String(n).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export function bannerHtml(name, tz) {
  const slug = bannerSlug(name), hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz || "America/Los_Angeles", hour: "2-digit", hour12: false }).format(new Date()));
  const first = hour >= 16 ? "evening" : "day", other = first === "day" ? "evening" : "day";
  const f = (t) => `/assets/img/banners/CuisineBanner-${slug}-${t}.jpg`;
  return `<div class="banner" hidden><img src="${f(first)}" alt="" width="1320" height="800" data-alt="${f(other)}" onload="this.parentNode.hidden=false" onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.dataset.alt=''}else{this.parentNode.remove()}"></div>`;
}

/* ───────────────────────────── Find a table ───────────────────────────── */
let CU = [];   // the city's cuisines (name, venues), for the filter, the suggestions and "Explore by"
export async function viewHome(q) {
  setTitle("");
  await Promise.all([loadCities(), loadConfig()]);
  if (q.city) { const c = S.cities.find((x) => x.slug === q.city); if (c) setCity(c); }
  const nm = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(q.near || ""); H.near = nm ? { lat: +nm[1], lng: +nm[2] } : null;
  if (!S.city && H.near) setCity(nearestCity(H.near.lat, H.near.lng));
  if (!S.city) return viewPickArea();
  H.q = q.q || ""; H.cuisines = list(q.c); H.areas = list(q.a); H.prices = list(q.p).map(Number).filter((n) => n >= 1 && n <= 4);
  H.sort = SORTS.some(([k]) => k === q.sort) ? q.sort : "featured"; H.date = /^\d{4}-\d{2}-\d{2}$/.test(q.date || "") ? q.date : ""; H.map = q.map === "1";
  H.time = /^\d{2}:\d{2}$/.test(q.t || "") ? q.t : ""; H.now = q.now === "1";
  H.disc = DISCOUNTS.some(([n]) => n === Number(q.off)) ? Number(q.off) : 0;
  H.meal = MEALS.includes(q.meal) ? q.meal : H.meal;
  H.diners = clampParty(q.diners, H.diners, S.config.max_party);
  H.sel = "";
  const city = S.city, maxD = partyMax(S.config.max_party);
  const one = H.cuisines.length === 1 && !H.q ? H.cuisines[0] : "";
  const area1 = H.areas.length === 1 ? H.areas[0] : "";
  const h1 = H.now ? "Deals starting soon" : H.near ? "Restaurants near you" : one ? `${esc(one)} in ${esc(area1 || city.name)}` : `Limited tables in ${esc(area1 || city.name)}`;
  setTitle(H.now ? `Deals starting soon in ${city.name}` : preOpen() ? (one ? `${one} in ${city.name}` : `Restaurants in ${city.name}`) : one ? `${one} deals in ${city.name}: up to 50% off` : `Restaurant deals in ${city.name}: up to 50% off`);
  const sub = H.now ? "Places with a deal that starts within the next hour. Book now and hold your table."
    : one ? `Limited ${esc(one.toLowerCase())} tables ${H.near ? "near you" : "in " + esc(city.name)}.` : "Find limited tables near you.";
  const today = todayAt(city.timezone);
  const days = Array.from({ length: Math.min(S.config.max_days_ahead || 14, 7) }, (_, i) => { const d = dateObj(today); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const dayLbl = (d, i) => (i === 0 ? "Today" : i === 1 ? "Tomorrow" : fmtDate(d, { weekday: "short", day: "numeric", month: "short" }));
  const chips = [...H.cuisines.map((c) => ["c", c, c]), ...H.areas.map((a) => ["a", a, a]), ...H.prices.map((p) => ["p", p, "$".repeat(p)]), ...(H.disc && !preOpen() ? [["off", H.disc, `${H.disc}%+ off`]] : [])];
  const times = []; for (let m = 11 * 60; m <= 21 * 60 + 30; m += 30) times.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  showRaw(`<main><div class="wrap fpage">
    <div class="crumbs"><a href="/">Home</a><span>/</span>${one || H.now ? `<a href="${findHref({ c: "", now: "", a: "" })}">Find a table</a><span>/</span><b>${H.now ? "Deals starting soon" : esc(one)}</b>` : `<b>Find a table</b>`}<span class="dash">-</span><button type="button" id="change-city">Change city</button></div>
    ${one ? bannerHtml(one, city.timezone) : ""}
    ${(() => { const ap = !H.now && !H.near && !one && area1 && AREA_PHOTO[String(area1).toLowerCase().replace(/[^a-z0-9]+/g, "-")]; return ap ? `<div class="ph has-img area-ph"><img src="${ap.src}" alt="${esc(ap.alt)}" onerror="this.parentNode.remove()"></div>` : ""; })()}
    <h1 class="fh1">${h1}</h1><p class="fsub">${sub}${preOpen() ? "" : "<br>Save up to 50%. Each deal says if drinks are full price."}</p>
    <div class="frow">
      <div class="sugwrap"><label class="search">${I_SEARCH}<input id="q" type="search" value="${esc(H.q)}" placeholder="Search a place, dish or food" aria-label="Search" autocomplete="off"><button class="clear" id="qclear" type="button" ${H.q ? "" : "hidden"} aria-label="Clear search">✕</button></label><div class="sug" id="sug" role="listbox" aria-label="Suggestions" hidden></div></div>
      <button class="tg" id="nearme" type="button" aria-pressed="${!!H.near}">${I_NEAR}<span>${H.near ? "Near me: on" : "Near me"}</span></button>
      <button class="tg filt" id="open-filters" type="button" aria-haspopup="dialog">${I_FILT}<span>Filter</span></button>
      <div class="seg"><button type="button" class="${H.map ? "" : "on"}" data-view="list">List</button><button type="button" class="${H.map ? "on" : ""}" data-view="map">Map</button></div>
      <div class="sheet-bg fp" id="filters"><div class="sheet" role="dialog" aria-label="Filters">
        <div class="head"><h3>Filters</h3><button class="close" type="button" data-close>Close</button></div>
        <div class="fcols">
          <div class="fcol"><h4>Day and time</h4>
            <div class="fgroup"><span class="fl">Day</span><div class="opts two" data-k="date"><button type="button" class="opt ${H.date ? "" : "on"}" data-v="">Any day</button>${days.map((d, i) => `<button type="button" class="opt ${H.date === d ? "on" : ""}" data-v="${d}">${esc(dayLbl(d, i))}</button>`).join("")}</div></div>
            <div class="fgroup"><span class="fl">Meal</span><div class="opts two" data-k="meal">${MEALS.map((m) => `<button type="button" class="opt ${H.meal === m ? "on" : ""}" data-v="${m}">${cap(m)}</button>`).join("")}</div></div>
            <div class="fgroup"><span class="fl">Around a time</span><div class="opts"><select id="f-time" aria-label="Around a time"><option value="">Any time</option>${times.map((t) => `<option value="${t}" ${H.time === t ? "selected" : ""}>${tm(t)}</option>`).join("")}</select></div></div>
            <div class="fgroup"><span class="fl">People</span><div class="opts row8" data-k="diners">${Array.from({ length: maxD }, (_, i) => i + 1).map((n) => `<button type="button" class="opt ${H.diners === n ? "on" : ""}" data-v="${n}">${n}</button>`).join("")}</div></div>
            <div class="fgroup"${preOpen() ? ' style="display:none"' : ""}><span class="fl">Deal</span><div class="opts two" data-k="off"><button type="button" class="opt ${H.disc ? "" : "on"}" data-v="">Any deal</button>${DISCOUNTS.filter(([n]) => n !== 20).reverse().map(([n, t]) => `<button type="button" class="opt ${H.disc === n ? "on" : ""}" data-v="${n}">${esc(t)}</button>`).join("")}</div></div>
          </div>
          <div class="fcol"><h4>Area</h4>
            <label class="asearch">${I_SEARCH}<input id="area-q" placeholder="Search areas" aria-label="Search areas"></label>
            <div class="opts" id="fl-area" data-k="a" data-many>${(city.areas || []).filter((a) => Number(a.venues) > 0 || H.areas.includes(a.name)).sort((x, y) => y.venues - x.venues).map((a, i) => `<button type="button" class="opt ${H.areas.includes(a.name) ? "on" : ""}" data-v="${esc(a.name)}" ${i >= 8 && !H.areas.includes(a.name) ? "data-extra hidden" : ""}>${esc(a.name)}</button>`).join("") || '<p class="muted small" style="padding:10px 12px">No areas yet.</p>'}</div>
            <p><button class="more-link" type="button" data-more="#fl-area" hidden>Show more</button></p>
          </div>
          <div class="fcol"><h4>Food</h4><div class="opts two" id="fl-cuisine" data-k="c" data-many><p class="muted small" style="padding:10px 12px">Loading…</p></div><p><button class="more-link" type="button" data-more="#fl-cuisine" hidden>Show more</button></p></div>
        </div>
        <div class="foot"><div class="l"><button class="btn line sm" type="button" data-close>Cancel</button><button class="btn line sm" type="button" data-reset>Reset</button></div>
          <div class="r"><button class="btn navy sm" type="button" id="f-save" data-ev="filter">Save</button></div></div>
      </div></div>
    </div>
    ${preOpen() ? EXPLORE_WL : ""}
    ${chips.length ? `<div class="chiprow">${chips.map(([k, v, t]) => `<span class="chipx">${esc(t)}<button type="button" data-rm="${k}" data-v="${esc(v)}" aria-label="Remove ${esc(t)}">${I_X}</button></span>`).join("")}</div>` : ""}
    ${H.time ? `<div class="chosen"><span class="tg2">${H.date ? esc(dayWord(H.date, city.timezone)) : "Any day"}</span><span class="tg2">${tm(H.time)}</span><span class="tg2">${H.diners} ${H.diners === 1 ? "person" : "people"}</span><a href="#" id="chg-time">Change</a></div>` : ""}
    <div id="listview"${H.map ? " hidden" : ""}><div id="results">${skeleton()}</div><div class="more"><button class="btn line" id="more" type="button" hidden data-ev="more">Show more</button></div></div>
    <div class="mapview g11map${H.map ? " on" : ""}" id="mapview"><div class="list" id="maplist"></div><div class="selwrap" style="position:relative;min-width:0"><div class="map" id="map" style="height:100%"></div><div id="selcard"></div></div></div>
    <div class="band fband"><div><h2>Book a table tonight</h2><p>Pick a time, hold your table, and check in when you arrive.</p></div><a class="btn navy lg" href="${findHref({ now: 1, c: "", a: "", q: "", t: "", date: "" })}" data-ev="soon">Deals starting soon</a></div>
    <div class="explore"><h3 class="el">Explore by</h3><div class="exwrap"><button class="ar" type="button" data-rail="#ex" data-dir="l" aria-label="Back">${SVG('<circle cx="12" cy="12" r="10"/><path d="M17 12H7M11 8l-4 4 4 4"/>')}</button>
      <div class="rail exrail" id="ex">${MEALS.map((m) => `<a class="chip" href="${findHref({ meal: m, c: "", now: "" })}" data-ev="meal">${cap(m)}</a>`).join("")}</div>
      <button class="ar" type="button" data-rail="#ex" data-dir="r" aria-label="Next">${I_GO}</button></div></div>
  </div>
  <section class="fdark"><div class="wrap"><h2>${esc(city.name)}</h2><details class="ftext" open><summary class="btn line sm"><span class="lo">Show less</span><span class="lm">Show more</span></summary>
    <div class="cols"><div><p>Restaurants in ${esc(city.name)} ${preOpen() ? "will put a limited number of tables on Early Bird, with up to half off the food." : "put a limited number of tables on Early Bird, with up to half off the food."} Book one here, pick 1 to ${maxD} people, and pay a small booking fee to hold the table.</p>
      <p>Early Bird is new, so the list grows as more places join. A place with no deal shown can't be booked yet; tap it and ask to hear when it adds an offer.</p></div>
      <div><p>When you arrive, check in yourself: tap the check-in puck at the host stand, or tap Check in on your booking. The deal comes off the food on your bill. Drinks stay full price unless the restaurant switches them.</p>
      <p>Plans change. Cancel within ${S.config.cancel_full_credit_minutes ?? 60} minutes of booking and the whole fee comes back as ${esc(CREDIT)}. Cancel before the day and ${S.config.cancel_before_day_percent ?? 50}% comes back. On the day, nothing does.</p></div></div>
    <a class="btn lg fgo" href="#/">Find a table</a></details></div></section>
  <section class="fusp"><div class="wrap"><div class="usp">${preOpen() ? "" : "<div><i>%</i><span>Up to<br>50% off</span></div>"}<div><i>1–${maxD}</i><span>Tables for<br>1 to ${maxD} people</span></div><div><i>✓</i><span>Check in yourself,<br>no codes</span></div></div></div></section></main>
  <div class="sheet-bg" id="cities"><div class="sheet wide" role="dialog" aria-label="Select a city"><div class="head"><h3>Select a city</h3><button class="x" type="button" data-close aria-label="Close">✕</button></div>${citiesHtml(city)}</div></div>`);
  wireFind(city);
  if (preOpen()) mountExploreWaitlist();
  const cuP = rpc("cuisines", { p_lat: city.lat, p_lng: city.lng, p_radius_km: city.radius_km || 25 }).catch(() => []);
  cuP.then((cs) => { CU = cs; drawCuisineOptions(); });
  await (H.now ? loadDealsNow() : loadResults(false));
  if (H.map) drawMap();
}

function drawCuisineOptions() {
  const el = document.getElementById("fl-cuisine"); if (!el) return;
  let names = CU.map((c) => c.name);
  if (!names.length) names = [...new Set(H.rows.flatMap((r) => r.cuisines || []))].sort();
  H.cuisines.forEach((c) => names.includes(c) || names.unshift(c));
  el.innerHTML = names.map((n, i) => `<button type="button" class="opt ${H.cuisines.includes(n) ? "on" : ""}" data-v="${esc(n)}" ${i >= 10 && !H.cuisines.includes(n) ? "data-extra hidden" : ""}>${esc(n)}</button>`).join("") || '<p class="muted small" style="padding:10px 12px">No cuisines yet.</p>';
  const ex = document.getElementById("ex");
  if (ex && names.length) ex.innerHTML += names.slice(0, 24).map((n) => `<a class="chip" href="${findHref({ c: n, now: "", meal: H.meal })}" data-ev="cuisine">${esc(n)}</a>`).join("");
  document.querySelectorAll("[data-more]").forEach((b) => { b.hidden = !document.querySelector(`${b.dataset.more} [data-extra]`); });
}

function wireFind(city) {
  const $ = (id) => document.getElementById(id);
  const draft = { date: H.date, meal: H.meal, diners: H.diners, off: H.disc ? String(H.disc) : "", a: [...H.areas], c: [...H.cuisines] };
  const openSheet = (el) => { el.classList.add("open"); };
  const closeSheets = () => document.querySelectorAll(".sheet-bg.open").forEach((s) => s.classList.remove("open"));
  $("open-filters").onclick = () => $("filters").classList.toggle("open");
  $("change-city").onclick = () => openSheet($("cities"));
  document.querySelectorAll(".sheet-bg [data-close]").forEach((b) => (b.onclick = closeSheets));
  $("cities").onclick = (e) => { if (e.target.id === "cities" || e.target.closest("a.city")) closeSheets(); };
  $("filters").onclick = (e) => {
    const more = e.target.closest("[data-more]"); if (more) { document.querySelectorAll(`${more.dataset.more} [data-extra]`).forEach((x) => (x.hidden = false)); more.hidden = true; return; }
    const b = e.target.closest(".opt"); if (!b) return;
    const g = b.closest("[data-k]"), k = g.dataset.k, v = b.dataset.v;
    if (g.hasAttribute("data-many")) { const set = new Set(draft[k]); set.has(v) ? set.delete(v) : set.add(v); draft[k] = [...set]; b.classList.toggle("on"); }
    else { draft[k] = k === "diners" ? Number(v) : v; g.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === b)); }
  };
  $("area-q").oninput = (e) => { const t = e.target.value.toLowerCase(); document.querySelectorAll("#fl-area .opt").forEach((l) => { l.hidden = !!t && !l.textContent.toLowerCase().includes(t) ? true : (l.hasAttribute("data-extra") && !t); }); };
  document.querySelector("[data-reset]").onclick = () => go("/", { city: city.slug, meal: H.meal, diners: H.diners });
  $("f-save").onclick = () => go("/", homeParams({ date: draft.date, meal: draft.meal, diners: draft.diners, off: draft.off, a: draft.a.join("|"), c: draft.c.join("|"), t: $("f-time").value, now: "" }));
  document.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { const k = b.dataset.rm, v = b.dataset.v; const cur = k === "c" ? H.cuisines : k === "a" ? H.areas : k === "p" ? H.prices : []; go("/", homeParams({ [k]: k === "off" ? "" : cur.filter((x) => String(x) !== v).join("|") })); }));
  const ct = $("chg-time"); if (ct) ct.onclick = (e) => { e.preventDefault(); $("filters").classList.add("open"); };
  $("nearme").onclick = useNearMe;
  document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => go("/", homeParams({ map: b.dataset.view === "map" ? 1 : "" }))));
  document.querySelectorAll("[data-rail]").forEach((b) => (b.onclick = () => { const r = document.querySelector(b.dataset.rail); r.scrollBy({ left: (b.dataset.dir === "l" ? -1 : 1) * r.clientWidth * 0.8, behavior: "smooth" }); }));
  $("more").onclick = () => loadResults(true);
  // search box: suggestions as you type (api.suggest: places; food kinds come from the city's cuisines)
  const q = $("q"), sug = $("sug"), clr = $("qclear"); let t = null, seq = 0;
  const hide = () => { sug.hidden = true; };
  const submit = () => go("/", homeParams({ q: q.value.trim(), now: "" }));
  q.addEventListener("input", () => {
    clr.hidden = !q.value; clearTimeout(t);
    const s = q.value.trim(); if (s.length < 2) return hide();
    t = setTimeout(async () => {
      const my = ++seq;
      const rows = await rpc("suggest", { p_q: s, p_lat: S.city?.lat ?? null, p_lng: S.city?.lng ?? null }).catch(() => []);
      if (my !== seq) return;
      const re = new RegExp("(" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), mark = (x) => esc(x).replace(re, "<b>$1</b>");
      const foods = CU.filter((c) => c.name.toLowerCase().includes(s.toLowerCase())).slice(0, 4);
      sug.innerHTML = (rows.length ? `<div class="sgh">Places</div>${rows.slice(0, 6).map((r) => `<a class="sg" role="option" href="#/r/id:${esc(r.id)}"><i>${I_PLATE}</i><span>${mark(r.name)}</span><em>${esc(r.area || "")}</em></a>`).join("")}` : "")
        + (foods.length ? `<div class="sgh">Kinds of food</div>${foods.map((c) => `<a class="sg" role="option" href="${findHref({ c: c.name, q: "", now: "" })}"><i>${I_FOOD}</i><span>${mark(c.name)}</span><em>${c.venues} place${c.venues === 1 ? "" : "s"}</em></a>`).join("")}` : "")
        || `<p class="sgn">No places match “${esc(s)}”.</p>`;
      sug.hidden = false;
    }, 180);
  });
  q.addEventListener("keydown", (e) => { if (e.key === "Escape") { hide(); q.blur(); } if (e.key === "Enter") { e.preventDefault(); hide(); submit(); } });
  clr.onclick = () => { q.value = ""; clr.hidden = true; hide(); if (H.q) go("/", homeParams({ q: "" })); else q.focus(); };
  sug.onclick = hide;
  const away = (e) => { if (!document.getElementById("sug")) return document.removeEventListener("click", away); if (!e.target.closest(".sugwrap")) hide(); };
  document.addEventListener("click", away);
}

/* results: one page of search_venues, then the times (availability) for the ones with a deal */
export async function loadResults(append) {
  const box = document.getElementById("results");
  if (!box || (append && (H.loading || !H.more))) return;
  H.loading = true;
  const seq = append ? H.seq : (H.seq = (H.seq || 0) + 1); // a newer search wins over an older one still loading
  if (!append) { H.rows = []; H.offset = 0; box.innerHTML = skeleton(); }
  try {
    const rows = await rpc("search_venues", {
      p_query: H.q || null, p_lat: H.near ? H.near.lat : S.city.lat, p_lng: H.near ? H.near.lng : S.city.lng, p_radius_km: H.near ? 15 : S.city.radius_km || 25,
      p_cuisines: H.cuisines.length ? H.cuisines : null, p_areas: H.areas.length ? H.areas : null, p_price: H.prices.length ? H.prices : null,
      p_limit: 24, p_offset: H.offset, p_sort: H.near && H.sort === "featured" ? "distance" : H.sort || "featured",
    });
    const bookable = rows.filter(hasBookableDeal);
    const avail = bookable.length ? await loadAvail(bookable.map((r) => r.id), H.meal, H.diners, H.date || null).catch(() => ({})) : {};
    if (!document.getElementById("results") || seq !== H.seq) return;
    rows.forEach((r) => (r._avail = avail[r.id]));
    H.rows = H.rows.concat(rows.filter(keepFood));   // food by default (keepFood); offset and "more" still count every row
    H.offset += rows.length;
    H.more = rows.length === 24;
    drawResults();
    if (H.map) { drawMap(); if (H.more && H.rows.length < 96) { H.loading = false; return loadResults(true); } }
  } catch (e) {
    const b = document.getElementById("results"); if (b) b.innerHTML = `<div class="fempty g11empty"><b>We couldn't load places.</b><p>${esc(friendly(e))} <a href="#/" onclick="location.reload()">Try again</a>.</p></div>`;
  } finally { H.loading = false; }
}
// no-percent-01 (owner via coordinator, 4 Dec 2026): before launch, under the search: "explore places near you and join
// the waitlist". The button opens the existing sign-up (/waitlist/), so the form and its consent ticks are the same.
const EXPLORE_WL = `<section class="exwl" id="exwl" data-set="waitlist-account-01"><div class="exwl-h"><h2>Explore places near you</h2><p>Early Bird is getting ready to launch. Join the waitlist with your phone number: it's also your Early Bird account when we open.</p></div><div class="exwl-body"><a class="btn" href="/waitlist/?src=find" data-ev="join">Join the waitlist</a></div></section>`;
// waitlist-account-01: the inline sign-up (phone code = their real account; email = the waitlist only), loaded only before launch
const mountExploreWaitlist = () => { const el = document.getElementById("exwl"); if (!el) return;
  import("./wljoin.js?v=20261205bp1").then((m) => m.mountWaitlist(el, S.city && S.city.slug === "new-york" ? "new-york" : "santa-monica")).catch(() => {}); };
// launch-waitlist-01 (owner, 3 Dec 2026): before launch, no deals yet = say the launch is coming and ask for the waitlist
const launchSoon = () => Date.now() < Date.UTC(2027, 1, 1, 8);
// deals-video-01 (owner, 3 Dec 2026): the App Store search video above it; loads when near, pauses off screen, poster only
// with reduced motion
const DEALS_VIDEO = `<figure class="deals-video" data-set="deals-video-01"><video data-deals-video data-src="/assets/video/deals-board.mp4?v=20261205bp1" poster="/assets/video/deals-board-poster.webp?v=20261205bp1" muted loop playsinline preload="none" width="1200" height="800" aria-label="Early Bird: limited-time tables at restaurants near you"></video></figure>`;
const wireDealsVideo = (root) => { const v = root?.querySelector("video[data-deals-video]"); if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const go = () => { if (!v.getAttribute("src")) v.src = v.dataset.src; v.play().catch(() => {}); };
  if (!("IntersectionObserver" in window)) return go();
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? go() : v.getAttribute("src") && v.pause())), { rootMargin: "200px 0px" }).observe(v); };
const launchBox = (near) => `<p class="count">Places on Early Bird${near}</p>`;   // no-percent-01: the waitlist is under the search now
function drawResults() {
  const box = document.getElementById("results"); if (!box) return;
  const joined = H.rows.filter((v) => !isPreview(v) && discOk(v)), notYet = H.rows.filter((v) => isPreview(v) && !H.disc);
  const more = document.getElementById("more"); if (more) more.hidden = !H.more;
  const near = H.near ? " near you" : "";
  if (!joined.length && !notYet.length) {
    box.innerHTML = H.near ? `<div class="fempty g11empty"><b>No Early Bird restaurants near you yet.</b><p>We're in ${esc(S.cities.map((c) => c.name).join(" and "))} for now. <a href="${findHref({ near: "" })}">Show all of ${esc(S.city.name)}</a>.</p></div>`
      : `<div class="fempty g11empty"><b>No places match${H.q ? ` “${esc(H.q)}”` : ""}</b><p>Try another word, or take off a filter. <a href="#/?city=${esc(S.city.slug)}">Go back to all places</a>.</p></div>`;
    return;
  }
  // a time was chosen: show the places with a deal at that time; if none, the ones closest to it
  let list = joined, head = "", lead = "";
  if (H.time) {
    const exact = joined.filter((v) => slotsOf(v).some((s) => s.time === H.time));
    if (exact.length) { list = exact; }
    else {
      const dist = (v) => Math.min(...slotsOf(v).map((s) => Math.abs(mins(s.time) - mins(H.time))), 9999);
      list = joined.filter((v) => slotsOf(v).length).sort((x, y) => dist(x) - dist(y)).slice(0, 8);
      lead = `<div class="fempty g11empty"><b>No deals at ${tm(H.time)}${H.date ? " " + esc(dayWord(H.date, S.city.timezone).toLowerCase()) : ""}</b><p>These places have no deal at that time.</p></div>`;
      head = list.length ? `<h2 class="g11h">Here are some near the time you're looking for</h2><p class="count">Showing ${list.length} place${list.length === 1 ? "" : "s"}, closest times first</p>` : "";
    }
  }
  const cardFor = (v) => {
    if (!H.time) return cardHtml(v);
    const ss = slotsOf(v), best = ss.slice().sort((a, b) => Math.abs(mins(a.time) - mins(H.time)) - Math.abs(mins(b.time) - mins(H.time)))[0];
    return cardHtml(v, { next: best });
  };
  const count = lead ? "" : list.length
    ? `<p class="count">Showing ${list.length}${H.more ? "+" : ""} place${list.length === 1 && !H.more ? "" : "s"} you can book${near}</p>`
    : notYet.length && !launchSoon() ? `<p class="count">No deals match right now${near}. Here are other places nearby.</p>` : "";
  box.innerHTML = `${lead}${count}${head}${list.length ? `<div class="cards fcards">${list.map(cardFor).join("")}</div>` : (lead ? "" : notYet.length && launchSoon() ? launchBox(near) : `<div class="fempty g11empty"><b>No places with a deal match.</b><p>Try another day, time or filter.</p></div>`)}
    ${notYet.length ? `<div class="cards fcards${list.length ? " g11more" : ""}">${notYet.map((v) => cardHtml(v)).join("")}</div>` : ""}`;
  wireDealsVideo(box);
  const ml = document.getElementById("maplist");
  if (ml) ml.innerHTML = H.rows.map((v) => miniHtml(v)).join("");
}
const miniHtml = (v) => {
  v = venueDisplay(v);
  const j = !isPreview(v), n = j ? slotsOf(v)[0] : null, ph = j ? cardPhoto(v) : (foodPhoto(v) || cardPhoto(v));
  return `<a class="mini${H.sel === v.id ? " sel" : ""}" data-id="${esc(v.id)}" href="#/r/${esc(v.slug)}?meal=${H.meal}&diners=${H.diners}"><div class="ph">${ph ? `<img src="${esc(ph)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>
    <div><b>${esc(v.name)}</b><div class="small muted">${esc([v.area, j && v.rating != null ? `★ ${(v.rating * 2).toFixed(1)} (${v.review_count ?? 0})` : ""].filter(Boolean).join(" · "))}</div>
    ${j ? `${n ? `<div class="small">${dayWord(n.date, v.timezone)} ${tm(n.time)}</div>` : ""}${!preOpen() && dealOff(v) ? `<span class="deal" style="margin-top:6px">${n?.discount ?? dealOff(v)}% ${offWord(v.deal)}</span>${cardRule(v.deal) ? `<div class="small">${esc(cardRule(v.deal))}</div>` : ""}` : ""}` : ""}</div></a>`;
};

/* Deals starting soon: places with a bookable time today that starts within the next hour (from availability) */
export async function loadDealsNow() {
  const box = document.getElementById("results"); if (!box) return;
  H.loading = true;
  const seq = (H.seq = (H.seq || 0) + 1);
  box.innerHTML = skeleton(4);
  try {
    let rows = [];
    for (let off = 0; off < 200; off += 50) {
      const page = await rpc("search_venues", { p_query: H.q || null, p_lat: H.near ? H.near.lat : S.city.lat, p_lng: H.near ? H.near.lng : S.city.lng, p_radius_km: H.near ? 15 : S.city.radius_km || 25,
        p_cuisines: H.cuisines.length ? H.cuisines : null, p_areas: H.areas.length ? H.areas : null, p_price: H.prices.length ? H.prices : null, p_limit: 50, p_offset: off, p_sort: "featured" });
      rows = rows.concat(page); if (page.length < 50) break;
    }
    rows = rows.filter((v) => hasBookableDeal(v) && discOk(v) && keepFood(v));
    const found = new Map();
    for (const meal of MEALS) for (let i = 0; i < rows.length; i += 40) {
      const got = await loadAvail(rows.slice(i, i + 40).map((v) => v.id), meal, H.diners).catch(() => ({}));
      for (const v of rows.slice(i, i + 40)) {
        const a = got[v.id]; if (!a) continue;
        const tz = v.timezone, today = todayAt(tz);
        const now = (() => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz || "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()); return mins(p); })();
        const day = (a.days || []).find((d) => d.date === today && d.open); if (!day) continue;
        for (const s of day.slots || []) {
          const d = mins(s.time) - now;
          if (s.left > 0 && d >= 0 && d <= 60 && slotFitsVerifiedHours(v, today, s.time)) {
            const cur = found.get(v.id);
            if (!cur || d < cur.d) found.set(v.id, { v, d, next: { date: today, time: s.time, left: s.left, discount: s.discount } });
          }
        }
      }
    }
    if (seq !== H.seq || !document.getElementById("results")) return;
    const list = [...found.values()].sort((x, y) => x.d - y.d);
    H.rows = list.map((x) => x.v);
    box.innerHTML = list.length ? `<p class="count">Showing ${list.length} place${list.length === 1 ? "" : "s"} with a deal starting in the next hour</p><div class="cards fcards">${list.map((x) => cardHtml(x.v, { next: x.next, soon: x.d })).join("")}</div>
      <div class="more"><a class="btn line" href="${findHref({ now: "" })}">See all deals today</a></div>`
      : `<div class="fempty g11empty"><b>No deals starting in the next hour</b><p>Nothing starts soon right now. <a href="${findHref({ now: "" })}">See all places and times</a>.</p></div>`;
    const ml = document.getElementById("maplist"); if (ml) ml.innerHTML = H.rows.map(miniHtml).join("");
  } catch (e) { box.innerHTML = `<div class="fempty g11empty"><b>We couldn't load places.</b><p>${esc(friendly(e))}</p></div>`; }
  finally { H.loading = false; }
}

/* ───────────────────────────── a tracked post (eatearlybird.com/go/<code> → #/post/<code>, 0204 link_post) ─────────────────────────────
   Owner, 22 Nov 2026: "just show in the booking thing on web but plug the app download". The post's photo and title, its
   restaurants as the usual result cards with times (same booking flow), and a slim "Get the app" card. The tap itself is
   counted by 404.html before it sends the visitor here. */
export const APP_BETA = "https://xopcdblqmmrvyocqomqz.supabase.co/functions/v1/beta-join";   // TestFlight until the App Store listing is live
export const appPlug = () => `<aside class="appplug"><span class="ap-bird">${ic("bird")}</span><div><b>Get the Early Bird app</b><span>Book in two taps. Your bookings and credit in one place.</span></div>
    <a class="btn" href="${APP_BETA}" target="_blank" rel="noopener" data-ev="get-app">Download for iPhone</a></aside>`;
// The link in the Instagram bio (eatearlybird.com/go/<bio code> → #/posts/<bio code>, 0221 link_bio): the recent posts as
// tiles. Each tile opens the post's own tracked link, so that tap counts for the post too and the app opens it if installed.
export function visibleBioPosts(posts) {
  const seen = new Set();
  return posts.filter((post) => {
    const title = String(post?.title || "").trim();
    const stem = title.split(" · ", 1)[0];
    const fileExtension = /\.(?:avif|gif|heic|jpe?g|mov|mp4|png|webm|webp)$/i;
    const studioFilename = /^(?:reel|story|carousel)[-_][\w-]+$/i;
    if (!post?.url || fileExtension.test(stem) || studioFilename.test(stem)) return false;
    // A code or URL identifies a post. Titles and cover photos can be shared by different posts.
    const keys = [post.code && `code:${post.code}`, `url:${post.url}`].filter(Boolean);
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
}
export async function viewBio() {
  const r = await rpc("link_bio", {}).catch(() => null);
  const posts = visibleBioPosts((r && r.ok && r.posts) || []);
  if (!posts.length) return go("/");
  await loadConfig();
  setTitle("From our Instagram");
  const n = (p) => (p.venues || []).length;
  showPage(`<div class="bioview"><header class="biohead"><p class="ph-kicker">${ic("tag")}Up to 50% off, limited tables</p><h1 class="display">From our Instagram</h1><p class="muted">Tap a post to see its restaurants and book.</p></header>
    <div class="biogrid">${posts.map((p) => `<a class="biotile" href="${esc(p.url)}">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span class="bt-txt"><b>${esc(p.title || "Limited tables")}</b>${n(p) ? `<small>${n(p)} restaurant${n(p) === 1 ? "" : "s"}</small>` : ""}</span></a>`).join("")}</div>
    ${appPlug()}</div>`, { size: "wide" });
}
// helpers for the post view's order: the first bookable time, the distance (only with location already allowed)
export const nextSlot = (a) => { for (const d of a?.days || []) { if (!d.open) continue; const s = (d.slots || []).find((x) => x.left > 0); if (s) return { date: d.date, time: s.time }; } return null; };
export const whenTxt = (n, tz) => { const today = todayAt(tz), t = dateObj(today); t.setUTCDate(t.getUTCDate() + 1);
  const day = n.date === today ? "" : n.date === t.toISOString().slice(0, 10) ? "tomorrow " : fmtDate(n.date, { weekday: "short" }) + " ";
  return day + time12(n.time); };
export const haversineKm = (a, v) => { const r = (x) => x * Math.PI / 180, dLa = r(v.lat - a.lat), dLo = r(v.lng - a.lng);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(v.lat)) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
export async function knownPosition() {
  try {
    if (!navigator.permissions || !navigator.geolocation) return null;
    const st = await navigator.permissions.query({ name: "geolocation" });
    if (st.state !== "granted") return null;   // never ask from here
    return await new Promise((res) => navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 4000, maximumAge: 600000 }));
  } catch { return null; }
}
export async function viewPost(code, q) {
  const r = await rpc("link_post", { p_code: code }).catch(() => null);
  if (!r || !r.ok || !r.post) return go("/");
  const p = r.post;
  await Promise.all([loadConfig(), loadCities()]);
  H.meal = ["breakfast", "lunch", "dinner"].includes(q.meal) ? q.meal : H.meal;
  H.diners = clampParty(q.diners, H.diners, S.config.max_party);
  const title = p.title || String(p.caption || "").split("\n")[0].trim() || "Early Bird picks";
  setTitle(title);
  // the header: a photo mosaic (0221 post.mosaic: up to 5, best first), else the post's own photos (owner: "make a mosaic")
  const pics = ((p.mosaic && p.mosaic.length ? p.mosaic : p.media) || []).filter((u) => /^https:\/\//.test(u)).slice(0, 5);
  const caption = p.title && p.caption ? String(p.caption).split("\n").find((l) => l.trim() && l.trim() !== p.title) : "";
  const plug = appPlug();
  const head = `<header class="posthead">${pics.length ? `<div class="mosaic m${pics.length}">${pics.map((u, i) => `<span class="mt t${i}"><img src="${esc(u)}" alt="" ${i ? 'loading="lazy"' : ""} onerror="this.parentNode.classList.add('none');this.remove()"></span>`).join("")}</div>` : ""}
    <p class="ph-kicker">${ic("tag")}Up to 50% off at ${(p.venues || []).length === 1 ? "this restaurant" : `these ${(p.venues || []).length} restaurants`}</p>
    <h1 class="display">${esc(title)}</h1>${caption ? `<p class="muted">${esc(caption.trim())}</p>` : ""}</header>`;
  showPage(`<div class="postview">${head}<div id="grid"><p class="loading">Finding tables…</p></div>${plug}</div>`, { size: "wide" });
  // the same cards as Home: full venue rows (deal, fee, timezone) and their open times, in the post's order
  const pages = await Promise.all((p.venues || []).map((v) => rpc("venue_page", { p_slug: v.slug }).then((x) => x && x.venue).catch(() => null)));
  const rows = pages.filter(hasBookableDeal);
  const avail = rows.length ? await loadAvail(rows.map((v) => v.id), H.meal, H.diners).catch(() => ({})) : {};
  rows.forEach((v) => (v._avail = avail[v.id]));
  // Like the app's Book now (owner: "show the places that are nearest with availability soonest"): soonest open time first,
  // ties by distance; no open time last, in the post's order. Distance only if the browser already allows location (no prompt).
  const here = await knownPosition();
  const order = new Map((p.venues || []).map((x, i) => [x.slug, i]));
  rows.forEach((v) => {
    v._next = nextSlot(v._avail);
    const km = here && v.lat != null ? haversineKm(here, v) : null;
    v._km = km;
    const dist = km != null ? `${(km * 0.621).toFixed(km < 16 ? 1 : 0)} mi` : v.area || "";
    v._note = [dist, v._next ? `next ${whenTxt(v._next, v.timezone)}` : ""].filter(Boolean).join(" · ");
  });
  rows.sort((a, b) => (a._next ? 0 : 1) - (b._next ? 0 : 1)
    || (a._next && b._next ? (a._next.date + a._next.time).localeCompare(b._next.date + b._next.time) : 0)
    || (a._km != null && b._km != null ? a._km - b._km : 0)
    || (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0));
  // the post's own pick for each restaurant (0231: its best photo or dish, the cover only as a fallback)
  const picked = Object.fromEntries((p.venues || []).filter((x) => x.slug && /^https:\/\//.test(x.photo || "")).map((x) => [x.slug, x.photo]));
  rows.forEach((v) => { if (picked[v.slug]) { v.photo = picked[v.slug]; v.mosaic = [{ url: picked[v.slug] }]; } });   // the post's own photo wins
  const grid = document.getElementById("grid"); if (!grid) return;
  grid.innerHTML = rows.length ? `<div class="cards fcards">${rows.map((v) => cardHtml(v)).join("")}</div>`
    : `<div class="card center muted">These restaurants aren't taking Early Bird bookings right now. <a href="#/">See other restaurants</a></div>`;
}
export const areaCount = (name, rows) => { const n = rows.length, d = rows.filter(hasBookableDeal).length;
  return n ? `${name} · ${n} restaurant${n === 1 ? "" : "s"}${d ? ` · ${d} with a deal` : ""}` : "No restaurants here yet."; };
export const areaCard = (v) => cardHtml(v);
export const areaTarget = (path) => {
  const parts = path.split("/").filter(Boolean);
  const follow = parts[parts.length - 1] === "follow";
  if (follow) parts.pop();
  return { slug: parts.join("/").toLowerCase(), follow };
};
export function countAreaLink(code) {
  if (!/^[A-Za-z0-9-]{3,40}$/.test(code || "")) return;
  try { if (sessionStorage.getItem("eb.web.link." + code)) return; sessionStorage.setItem("eb.web.link." + code, "1"); } catch { /* private mode */ }
  const ua = navigator.userAgent || "";
  const platform = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : /Mobi/.test(ua) ? "other" : "desktop";
  let ref = ""; try { ref = document.referrer ? new URL(document.referrer).host : ""; } catch { ref = ""; }
  rpc("link_click", { p_code: code, p_device: deviceId, p_surface: "web", p_platform: platform, p_referrer: ref || null }).catch(() => {});
}
export async function viewArea(path, q) {
  const { slug, follow } = areaTarget(path);
  if (q.l) countAreaLink(q.l);
  const a = await rpc("area_page", { p_area: slug }).catch(() => null);
  if (!a || !a.slug) return go("/");
  await Promise.all([loadConfig(), loadCities()]);
  H.meal = ["breakfast", "lunch", "dinner"].includes(q.meal) ? q.meal : H.meal;
  H.diners = clampParty(q.diners, H.diners, S.config.max_party);
  setTitle(`Limited tables in ${a.name}`);
  const here = `#/a/${encodeURIComponent(a.slug)}${follow ? "/follow" : ""}${q.l ? `?l=${encodeURIComponent(q.l)}` : ""}`;
  const where = a.kind === "city" ? a.name : `${a.name}, ${a.city.name}`;
  const rows = dealFirst((a.venues || []).filter(Boolean));
  const isCity = a.kind === "city";
  const followBtn = (on) => on
    ? `<button class="btn pale" id="fol" aria-pressed="true" data-ev="follow">${ic("bell")}Following</button>`
    : `<button class="btn" id="fol" aria-pressed="false" data-ev="follow">${ic("bell")}Follow ${esc(a.name)}</button>`;
  const why = (on) => on ? `We'll tell you in the Early Bird app when a new deal or new times appear in ${esc(a.name)}.`
    : `Get a notification in the Early Bird app when a new deal or new times appear in ${esc(a.name)}. At most one a day.`;
  const find = `#/?${new URLSearchParams({ city: a.city.slug, ...(isCity ? {} : { a: a.name }) })}`;
  showRaw(`<main><div class="wrap fpage areaview">
    <div class="crumbs"><a href="/">Home</a><span>/</span><a href="#/">Find a table</a><span>/</span>${isCity ? `<b>${esc(a.name)}</b>` : `<a href="#/a/${esc(a.city.slug)}">${esc(a.city.name)}</a><span>/</span><b>${esc(a.name)}</b>`}</div>
    ${!isCity && AREA_PHOTO[a.slug] ? `<div class="ph has-img area-ph"><img src="${AREA_PHOTO[a.slug].src}" alt="${esc(AREA_PHOTO[a.slug].alt)}" onerror="this.parentNode.remove()"></div>` : ""}
    <h1 class="fh1">${isCity ? `${esc(a.name)} restaurants` : `Limited tables in ${esc(a.name)}`}</h1>
    <p class="fsub">Find limited tables ${isCity ? "in" : "in"} ${esc(where)}.${preOpen() ? "" : "<br>Save up to 50%. Each deal says if drinks are full price."}</p>
    <p class="count muted" id="areacount">${isCity ? `${esc(a.name)} · Finding tables…` : esc(areaCount(a.name, rows))}</p>
    ${a.kind === "group" && (a.areas || []).length ? `<p class="small muted">${esc(a.areas.map((x) => x.name).join(" · "))}</p>` : ""}
    <div class="areaact${follow && !a.following ? " lead" : ""}"><span id="folbtn">${followBtn(a.following)}</span><a class="btn line" href="${find}">Search and filter</a><p class="small muted" id="folwhy" style="flex-basis:100%">${why(a.following)}</p></div>
    <div id="grid">${isCity || rows.length ? skeleton(4) : ""}</div>${appPlug()}</div></main>`);
  const wire = (on) => {
    const b = document.getElementById("fol"); if (!b) return;
    b.onclick = async () => {
      if (!Auth.session()) return navigate(`#/signin?next=${encodeURIComponent(here)}`);
      b.disabled = true;
      try {
        const r = on ? await rpc("unfollow_area", { p_area: a.slug, p_city: a.city.slug })
                     : await rpc("follow_area", { p_area: a.slug, p_city: a.city.slug, p_source: q.l ? "story" : "web", p_link: q.l || null });
        const now = !!r?.following;
        document.getElementById("folbtn").innerHTML = followBtn(now);
        document.getElementById("folwhy").innerHTML = why(now);
        toast(now ? `Following ${a.name}` : `Stopped following ${a.name}`);
        wire(now);
      } catch (e) { b.disabled = false; toast(friendly(e)); }
    };
  };
  wire(a.following);
  if (isCity) return drawCityAreas(a, rows);
  if (!rows.length) return;
  const bookable = rows.filter(hasBookableDeal);
  const avail = bookable.length ? await loadAvail(bookable.map((v) => v.id), H.meal, H.diners).catch(() => ({})) : {};
  rows.forEach((v) => (v._avail = avail[v.id]));
  const grid = document.getElementById("grid"); if (!grid) return;
  grid.innerHTML = `<div class="cards fcards">${rows.map(areaCard).join("")}</div>`;
}

/* A whole city (eatearlybird.com/a/la, /a/nyc: the city Instagram and TikTok accounts' bio links, owner 23 Nov 2026).
   area_page lists 60 restaurants at most, so a city page fetches every deal in the city the way Home does (search_venues,
   pages of 50) and shows them in sections by neighbourhood, biggest first, each linking to its own area page. */
export const CITY_SECTION = 6;
export async function drawCityAreas(a, fallbackRows) {
  const grid = document.getElementById("grid"); if (!grid) return;
  const c = (S.cities || []).find((x) => x.slug === a.city.slug) || {};
  const lat = c.lat ?? a.lat, lng = c.lng ?? a.lng, radius = c.radius_km || 25;
  let rows = [];
  try {
    for (let off = 0; off < 1000; off += 50) {
      const page = await rpc("search_venues", { p_lat: lat, p_lng: lng, p_radius_km: radius, p_limit: 50, p_offset: off, p_sort: "featured" });
      rows = rows.concat(page);
      if (page.length < 50) break;
    }
  } catch { rows = fallbackRows; }
  rows = dealFirst(rows.filter(Boolean));
  if (document.getElementById("grid") !== grid) return;
  const head = document.getElementById("areacount");
  if (head) head.textContent = areaCount(a.name, rows);
  if (!rows.length) { grid.innerHTML = ""; return; }
  const by = new Map();
  rows.forEach((v) => { const k = venueDisplay(v).area || "More in " + a.name; if (!by.has(k)) by.set(k, []); by.get(k).push(v); });   // the area on the card (Crudo E Nudo: Santa Monica)
  const deals = (vs) => vs.filter(hasBookableDeal).length;
  const secs = [...by.entries()].sort((x, y) => deals(y[1]) - deals(x[1]) || y[1].length - x[1].length || x[0].localeCompare(y[0]));
  const card = areaCard;
  const avail = {};
  const draw = () => {
    grid.innerHTML = `<nav class="cityjump" aria-label="Neighborhoods">${secs.map(([name, vs], i) => `<a class="chip" href="#cs-${i}" data-jump="${i}">${esc(name)} <span>${vs.length}</span></a>`).join("")}</nav>`
      + secs.map(([name, vs], i) => {
        const real = !name.startsWith("More in ");
        return `<section class="citysec" id="cs-${i}"><div class="sechead"><h2>${esc(name)}</h2>${real ? `<a href="#/a/${esc(slugify(name))}">See ${esc(name)}</a>` : ""}</div>
          <div class="cards fcards">${vs.map((v, j) => { v._avail = avail[v.id]; return `<div${j >= CITY_SECTION ? " data-more hidden" : ""}>${card(v)}</div>`; }).join("")}</div>
          ${vs.length > CITY_SECTION ? `<button class="btn pale citymore" type="button" data-sec="${i}" data-ev="more">Show all ${vs.length} in ${esc(name)}</button>` : ""}</section>`;
      }).join("");
    grid.querySelectorAll("[data-jump]").forEach((l) => (l.onclick = (e) => { e.preventDefault(); document.getElementById("cs-" + l.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" }); }));
    grid.querySelectorAll(".citymore").forEach((b) => (b.onclick = () => { b.closest(".citysec").querySelectorAll("[data-more]").forEach((x) => (x.hidden = false)); b.remove(); }));
  };
  draw();
  // times: in batches, so a city of 100+ restaurants doesn't wait on one big call; redraw keeps any opened sections open
  const bookable = rows.filter(hasBookableDeal);
  for (let i = 0; i < bookable.length; i += 40) {
    const got = await loadAvail(bookable.slice(i, i + 40).map((v) => v.id), H.meal, H.diners).catch(() => ({}));
    Object.assign(avail, got);
  }
  if (!document.getElementById("grid")) return;
  const open = [...grid.querySelectorAll(".citysec")].filter((s) => !s.querySelector(".citymore")).map((s) => s.id);
  draw();
  open.forEach((id) => { const s = document.getElementById(id); s?.querySelectorAll("[data-more]").forEach((x) => (x.hidden = false)); s?.querySelector(".citymore")?.remove(); });
}

/* ───────────────────────────── map: Leaflet + OpenStreetMap tiles, loaded only when the map is opened ───────────────────────────── */
export let leafletReady = null;
export function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletReady) return leafletReady;
  leafletReady = new Promise((res, rej) => {
    // Security pass W2: third-party files load only if they match their published hash (cdnjs SRI).
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; css.integrity = "sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw=="; css.crossOrigin = "anonymous"; document.head.appendChild(css);
    const js = document.createElement("script"); js.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; js.integrity = "sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g=="; js.crossOrigin = "anonymous"; js.onload = res; js.onerror = rej; document.head.appendChild(js);
  });
  return leafletReady;
}
let MAP = null, MARKS = {};
export async function drawMap() {
  const box = document.getElementById("map"); if (!box) return;
  try { await loadLeaflet(); } catch { box.innerHTML = '<p class="muted" style="padding:20px">The map could not load. Use the list instead.</p>'; return; }
  if (MAP) { try { MAP.remove(); } catch { /* gone */ } MAP = null; }
  box.innerHTML = ""; MARKS = {};
  const pts = H.rows.filter((v) => v.lat && v.lng);
  MAP = L.map(box, { scrollWheelZoom: true }).setView(H.near ? [H.near.lat, H.near.lng] : [S.city.lat, S.city.lng], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(MAP);
  const select = (v) => {
    H.sel = v.id;
    document.querySelectorAll(".mini").forEach((m) => m.classList.toggle("sel", m.dataset.id === v.id));
    Object.entries(MARKS).forEach(([id, m]) => m.getElement()?.querySelector(".pinl")?.classList.toggle("sel", id === v.id));
    document.querySelector(`.mini[data-id="${v.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const card = document.getElementById("selcard"); if (!card) return;
    const d = venueDisplay(v), j = !isPreview(d), n = j ? slotsOf(d)[0] : null, ph = j ? cardPhoto(d) : (foodPhoto(d) || cardPhoto(d));
    card.innerHTML = `<a class="card selcard" href="#/r/${esc(d.slug)}?meal=${H.meal}&diners=${H.diners}" data-ev="place_map"><div class="ph">${ph ? `<img src="${esc(ph)}" alt="" onerror="this.remove()">` : ""}</div>
      <div><div class="row"><div class="name">${esc(d.name)}</div>${j && !preOpen() && dealOff(d) ? `<span class="deal">${n?.discount ?? dealOff(d)}% ${offWord(d.deal)}</span>` : ""}</div>${j && !preOpen() && dealOff(d) && cardRule(d.deal) ? `<div class="small">${esc(cardRule(d.deal))}</div>` : ""}
      <div class="where">${esc([d.area, (d.cuisines || [])[0]].filter(Boolean).join(" · "))}${j && d.rating != null ? ` · <span class="stars">${rate10(d.rating)} (${d.review_count ?? 0})</span>` : ""}</div>
      ${n ? `<div class="next">${dayWord(n.date, d.timezone)} ${tm(n.time)} · ${n.left} table${n.left === 1 ? "" : "s"} left</div>` : ""}
      <span class="btn sm selgo">${j ? "See times" : "See place"}</span></div><button class="selx" type="button" aria-label="Close" id="selx">${I_X}</button></a>`;
    document.getElementById("selx").onclick = (e) => { e.preventDefault(); e.stopPropagation(); card.innerHTML = ""; H.sel = ""; };
  };
  pts.forEach((v) => {
    const j = !isPreview(v), ph = !j ? (foodPhoto(v) || cardPhoto(v)) : "";
    const icon = L.divIcon({ className: "ebpinw", html: j ? `<span class="pinl${H.sel === v.id ? " sel" : ""}">${dealOff(v) && !preOpen() ? dealOff(v) + "%" : "·"}</span>` : `<span class="pinl nj${H.sel === v.id ? " sel" : ""}"${ph ? ` style="background-image:url('${esc(ph)}')"` : ""}></span>`, iconSize: [0, 0] });
    MARKS[v.id] = L.marker([v.lat, v.lng], { icon }).addTo(MAP).on("click", () => select(v));
  });
  if (pts.length > 1) MAP.fitBounds(pts.map((v) => [v.lat, v.lng]), { padding: [40, 40] });
  document.getElementById("maplist")?.addEventListener("click", (e) => { const m = e.target.closest(".mini"); if (!m) return; const v = H.rows.find((x) => x.id === m.dataset.id); if (v && v.lat && v.lng) { e.preventDefault(); MAP.panTo([v.lat, v.lng]); select(v); } });
  view.cleanup = () => { try { MAP && MAP.remove(); } catch { /* gone */ } MAP = null; };
}
