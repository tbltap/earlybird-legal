import { dishAmounts } from "../locale.js?v=global04";
import { loadMenuGlossary, menuDisplay } from "../menuGlossary.js?v=global04";
import i18n from "../language.js?v=global04";
// Place: restaurant page (two columns on desktop, one on phones), not-joined preview + Notify me, photos, reviews, save, write a review. Owner: W2.
import { Auth, BOOKING_PARTY_MAX, S, checkoutHref, clampParty, dealLine, dealRule, offWord, friendly, funnel, hasBookableDeal, isPreview, loadAvail, loadCities, loadConfig, onlineNote, partyMax, rate10, review10, rpc } from "../core.js?v=global04";
import { cardPhoto, cuisineText, dateObj, esc, fmtDate, fmtStamp, ic, isPartner, m0, money, navigate, openHours, route, setTitle, showRaw, slotFitsVerifiedHours, time12, toast, todayAt, venueDisplay, view } from "../app.js?v=global04";
import { loadLeaflet } from "./find.js?v=global04";
import { pageDotsHtml, setPageDots } from "../pagedots.js?v=global04";

// Quiet on purpose (owner, 23 Nov 2026: "make the no active less pronounced"): one small grey line with a Notify me link.
export const notifyBtn = (v) => ("<button type=\"button\" class=\"pvlink\" data-ev=\"notify\" data-notify=\"" + `${esc(v.id)}` + "\" aria-pressed=\"" + `${!!v.notify_subscribed}` + "\" title=\"" + i18n.phrase("Get notified when %@ has a deal", true, `${esc(v.name || i18n.phrase("this restaurant", false))}`) + "\">" + `${ic("bell")}` + "<span>" + `${v.notify_subscribed ? i18n.phrase("We'll tell you", true) : i18n.phrase("Notify me", true)}` + "</span></button>");
// prelisted-web-01 (owner via the coordinator, 3 Dec 2026): before launch a listed place that can't be booked yet says
// a sign-up, no date (no-date-01). Signed in = notify_when_bookable; signed out = the waitlist (data-pre).
export const preOpen = () => Date.now() < Date.UTC(2027, 0, 18, 8);
export const OPENS_DAY = "";   // no-date-01: no booking date shown to guests
// prelisted-web-02 (coordinator, 3 Dec 2026): Santa Monica test kept; no-date-01: every place shows the sign-up alone
// west-la-01 (7 Dec 2026): the launch area is West LA, the app's pm42 rule (areas, address city, West LA ZIPs)
const WEST_AREAS = new Set(["santa monica", "venice", "mar vista", "culver city", "westwood", "brentwood", "west la", "west los angeles", "sawtelle", "palms", "playa vista", "marina del rey"]);
const WEST_ZIPS = new Set(["90401", "90402", "90403", "90404", "90405", "90291", "90292", "90094", "90066", "90034", "90230", "90232", "90024", "90049", "90025", "90064", "90073"]);
// site-inline-app-01: some addresses repeat the street ("2723 Wilshire Blvd, 2723 Wilshire Boulevard, ..."); show it once.
const addr1 = (a) => { const p = String(a || "").split(", "); return p.length > 2 && /^\d/.test(p[0]) && p[0].split(" ")[0] === p[1].split(" ")[0] ? [p[0], ...p.slice(2)].join(", ") : String(a || ""); };
export const inWestLA = (v) => { if (WEST_AREAS.has(String(v?.area || "").trim().toLowerCase())) return true; const a = String(v?.address || "");
  if (/(^|,)\s*(santa monica|venice|culver city|marina del rey|playa vista)(\s*,|\s+ca\b|\s*\d{5}|\s*$)/i.test(a)) return true;
  const z = a.match(/\bCA\s*,?\s*\d{5}/gi); return !!z && WEST_ZIPS.has(z[z.length - 1].slice(-5)); };
export const inSM = inWestLA;   // the old name, kept for find.js
// notify-launch-01 (owner, 4 Dec 2026): the place is already open; what opens is Early Bird, so the button names the place.
export const launchLabel = (v) => i18n.phrase("Get notified when %@ has offers", false, `${String(v?.name || "").trim() || i18n.phrase("this place", true)}`);
export const launchFit = (v) => { const n = (String(v?.name || "").trim() || i18n.phrase("this place", false)).length; return n > 26 ? " nl-l" : n > 14 ? " nl-m" : ""; };   // long names: smaller text, still 2 lines
export const notifyOpen = (v, cls) => `<button type="button" class="${cls}${launchFit(v)}" data-ev="notify" data-notify="${esc(v.id)}" data-pre="${esc(String(v.slug || "").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 50))}" data-name="${esc(String(v.name || "").trim())}" data-label="${esc(launchLabel(v))}" aria-pressed="${!!v.notify_subscribed}">${ic("bell")}<span>${v.notify_subscribed ? i18n.phrase("We'll tell you", true) : esc(launchLabel(v))}</span></button>`;
export const previewHtml = (v) => ("<p class=\"pvline\"><span>" + i18n.phrase("No active deals right now", true) + "</span><span aria-hidden=\"true\">·</span>" + `${notifyBtn(v)}` + "</p>");
// The list card's photo for a restaurant with no deal: its best food shot (mosaic food first, 0250), like the app's
// cards, with the grey line under the name (owner's pick, 23 Nov 2026: no tag on the photo).
// Food photos with their dish (0292: mosaic food tiles carry dish_name + price_minor, dish_photo_items lines up with
// dish_photos): [{url, name, price}], mosaic first, no repeats. The price is the menu's full price, never a deal price.
export const foodShots = (v) => {
  const out = [], seen = new Set(), add = (url, it) => { if (!url || seen.has(url) || !/^https:\/\//.test(url)) return; seen.add(url); const amount = dishAmounts(it,v.menu_currency); out.push({ url, name: String(it?.dish_name || "").replace(/\*+/g, "").trim() || null, price: it?.dish_name ? amount.minor : null, currency: amount.currency }); };
  (v.mosaic || []).forEach((m) => { if (m && m.kind === "food") add(m.url, m); });
  (v.dish_photos || []).forEach((u, i) => add(u, (v.dish_photo_items || [])[i]));
  return out;
};
// "Spicy Rigatoni · $24" (owner, 23 Nov 2026: "where is the name of the item and price?"); nothing when the dish is unknown.
// A US phone number as people write it: +14247226845 -> (424) 722-6845 (place-page-align-01). Anything else as stored.
export const phoneText = (p) => { const d = String(p || "").replace(/\D/g, ""); const n = d.slice(1); return /^\+1[\s().0-9-]+$/.test(String(p || "").trim()) && /^1[2-9]\d{9}$/.test(d) ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : String(p || ""); };
export const dishCap = (f, cls) => (f && f.name ? `<span class="${cls}"><span>${esc(f.name)}</span>${f.price && f.currency ? `<b><bdi>${m0(f.price, f.currency)}</bdi></b>` : ""}</span>` : "");
// List card for a restaurant with no deal (owner, 23 Nov 2026: "the place photos then items also as secondaries"): the
// place's own photo first (the mosaic's best venue shot, as the app), then its dishes as a row of small photos with name
// and price. With no place photo, the first dish takes the big slot (captioned on the photo).
export const placePhoto = (v) => (v.mosaic || []).find((m) => m && m.url && m.kind !== "food")?.url || v.photo || "";
export const pvHero = (v) => { const p = placePhoto(v); if (p) return { url: p }; return foodShots(v)[0] || (cardPhoto(v) ? { url: cardPhoto(v) } : null); };
export const foodPhoto = (v) => pvHero(v)?.url || "";
export const pvPhoto = (v) => { const h = pvHero(v); return h ? `<img src="${esc(h.url)}" alt="" loading="lazy" onerror="this.remove()">${dishCap(h.name ? h : null, "dcap")}` : ""; };
export const pvFoods = (v, n) => { const h = pvHero(v)?.url, f = foodShots(v).filter((x) => x.url !== h).slice(0, n);
  return f.length ? `<div class="pvfoods">${f.map((x) => `<figure class="fdish"><img src="${esc(x.url)}" alt="${esc(x.name || "")}" loading="lazy" onerror="this.parentNode.remove()">${dishCap(x, "fcap")}</figure>`).join("")}</div>` : ""; };
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("[data-notify]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (!Auth.session()) { if (b.dataset.pre != null) { location.href = `/?src=${encodeURIComponent(("notify-" + b.dataset.pre).slice(0, 60))}`; return; } return navigate(`#/signin?next=${encodeURIComponent(location.hash || "#/")}`); }
  const on = b.getAttribute("aria-pressed") !== "true";
  b.disabled = true;
  try {
    const r = await rpc("notify_when_bookable", { p_venue: b.dataset.notify, p_on: on });
    if (r?.bookable) { toast(i18n.tr("Good news: you can book this restaurant now.")); return route(); }
    const now = !!r?.notify_subscribed;
    document.querySelectorAll(`[data-notify="${CSS.escape(b.dataset.notify)}"]`).forEach((x) => { x.setAttribute("aria-pressed", String(now)); x.classList.toggle("pressed", now); const sp = x.querySelector("span"); if (sp) sp.textContent = now ? i18n.tr("We'll tell you") : x.dataset.pre != null ? (x.dataset.label || i18n.tr("Get notified about offers")) : i18n.tr("Notify me"); });
    toast(now ? (b.dataset.pre != null ? i18n.phrase("We'll tell you when %@ has offers.", false, b.dataset.name || i18n.tr("this place")) : i18n.tr("We'll tell you in the app when it has a deal.")) : i18n.tr("Notifications off for this restaurant."));
  } catch (err) { toast(friendly(err)); } finally { b.disabled = false; }
});

/* ───────────────────────────── desktop list (the First Table-style region page) ───────────────────────────── */
// Ratings (0105_ratings): v.rating / v.review_count count verified visits only, one per person; the reviews list can be
// longer (unverified reviews too) and can exist while v.rating is null.
export const visitsTxt = (n) => i18n.phrase("%@ verified visit%@", false, `${n}`, `${n === 1 ? "" : "s"}`);
export const revExtras = (r, v) => `${r.dish ? ("<div class=\"muted small\">" + i18n.phrase("Had the %@", true, `${esc(r.dish)}`) + "</div>") : ""}${r.reply?.text ? ("<div class=\"revreply\"><b>" + i18n.phrase("Reply from %@", true, `${esc(v.name)}`) + "</b><p>" + `${esc(r.reply.text)}` + "</p></div>") : ""}`;
export const stars5 = (r) => { const n = Math.round(Number(r) || 0); return ("<span class=\"stars\" aria-label=\"" + i18n.phrase("%@ out of 5", true, `${i18n.number(r, 1)}`) + "\">" + `${"★".repeat(n)}` + "<span class=\"off\">" + `${"★".repeat(5 - n)}` + "</span></span>"); };

/* ───────────────────────────── restaurant page (W2, 29 Nov 2026) ───────────────────────────── */
// Same server calls as before, in the same order: venue_page + config, funnel venue_view, availability (loadAvail),
// search_venues (nearby), notify_when_bookable (the click handler above). New, each one existing call: set_favourite and
// saved (the heart), submit_review (write a review).
let cssReady = null;
function ensureCss() {
  if (cssReady) return cssReady;
  cssReady = new Promise((res) => {
    let l = document.getElementById("pl-css");
    if (l) return res();
    l = document.createElement("link"); l.id = "pl-css"; l.rel = "stylesheet"; l.href = "/assets/css/place.css?v=20261220bls1";
    l.onload = l.onerror = () => res(); document.head.appendChild(l);
    setTimeout(res, 1500);
  });
  return cssReady;
}
const WEEKDAYS = i18n.weekdays("long");
const DRINKS = /drink|beverage|cocktail|wine|beer|sake|soda|coffee|\btea\b|juice|spirit|liquor|bar menu/i;
const ALCOHOL = /cocktail|wine|beer|sake|spirit|liquor|bar menu/i;
const NOT_JOINED_ART = "/assets/img/generated/not-joined.svg";
const REVIEW_ERR = { own_venue: i18n.phrase("You can't review your own restaurant.", false), invalid_rating: i18n.phrase("Pick a score first.", false), too_many_reviews: i18n.phrase("You have sent a lot of reviews today. Try again tomorrow.", false), review_removed: i18n.phrase("That review was removed.", false), review_exists: i18n.phrase("You already reviewed this place.", false) };
const openRows = (v) => [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, rows: openHours(v.hours).filter((x) => x.d === d) }));
const hoursTxt = (rows) => (rows.length ? rows.map((x) => `${time12(x.o)} – ${time12(x.c)}`).join(", ") : i18n.ui("Closed"));
// place-like-app-01 (owner, 17 Dec 2026: "Can the restaurant page online look the same as the app? For mobile view?"): on
// phones (max 639 px) the page follows the app's place page (RestaurantDetailView pageSectionsC): photo with the name on it,
// open line, area · cuisine · price, chips, the deal section, menu with dish photos, reviews, photos, about, similar places
// and the yellow Book bar. Parts only phones show carry class "pho"; the desktop layout is unchanged. The prerendered
// /restaurant/<slug>/ pages get the same markup (patches/place-like-app-01/apply.py).
const PIC = { menu: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>', dir: '<path d="M12 2.6 21.4 12 12 21.4 2.6 12z"/><path d="M9.2 14v-2.2a1 1 0 0 1 1-1h4.6"/><path d="M13 8.6l2.2 2.2-2.2 2.2"/>', star: '<path d="M12 3.4l2.65 5.4 5.95.86-4.3 4.2 1 5.92L12 17l-5.3 2.78 1-5.92-4.3-4.2 5.95-.86z"/>', phone: '<path d="M6.6 3.5h2.9l1.5 4-2 1.3a11 11 0 0 0 6.2 6.2l1.3-2 4 1.5v2.9a2 2 0 0 1-2.1 2A16.4 16.4 0 0 1 4.6 5.6a2 2 0 0 1 2-2.1z"/>', timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.6v4l2.6 1.6M9.5 2.6h5"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', chev: '<path d="M9.5 6l6 6-6 6"/>', more: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>' };
export const pic = (n, cls = "") => `<svg class="pi${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${PIC[n] || ""}</svg>`;
const PRICE = ["", "$", "$$", "$$$", "$$$$"];
export const metaLine = (v, cuisine) => [v.area, cuisine, PRICE[+v.price_tier || 0] || ""].filter(Boolean).map(esc).join(" · ");
// The chips under the name (app PlaceChipsRow): Menu, Directions, the rating or Rate, Call.
export const phChips = (o) => `<div class="pl-chips pho">${o.menu ? `<a class="pl-chip" href="#pl-menusec" data-to="pl-menusec">${pic("menu")}${i18n.ui("Menu")}</a>` : ""}<a class="pl-chip" href="${o.maps}" target="_blank" rel="noopener" data-ev="directions">${pic("dir")}${i18n.ui("Directions")}</a><a class="pl-chip" href="#pl-reviews" data-to="pl-reviews">${o.rating ? `${pic("star", "fill")}${o.rating}` : `${pic("star")}${i18n.ui("Rate")}`}</a>${o.phone ? `<a class="pl-chip" href="tel:${esc(o.phone)}">${pic("phone")}${i18n.ui("Call")}</a>` : ""}</div>`;
// place-same-look-03 (owner, 17 Dec 2026: "just like a little notify icon" next to the follow): a place without a live
// deal, joined or not, has no offer row; a small bell beside the save heart runs Notify me (signed out: the waitlist).
export const notifyBell = (v) => ("<button type=\"button\" class=\"pl-bell" + `${v.notify_subscribed ? " pressed" : ""}` + "\" data-ev=\"notify\" data-notify=\"" + `${esc(v.id)}` + "\" data-pre=\"" + `${esc(String(v.slug || "").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 50))}` + "\" data-name=\"" + esc(String(v.name || "").trim()) + "\" data-label=\"" + i18n.phrase("Get notified when %@ has offers", true, `${esc(String(v.name || "").trim() || i18n.phrase("this place", false))}`) + "\" aria-pressed=\"" + `${!!v.notify_subscribed}` + "\" aria-label=\"" + i18n.phrase("Notify me when it has a deal", true) + "\" title=\"" + i18n.phrase("Notify me when it has a deal", true) + "\">" + `${pic("bell")}` + "</button>");
// No dish photo: the app's name tile (VenueNamePattern colours), the dish's first letter.
export const dishTile = (name, url) => `<span class="pl-dth" data-l="${esc((String(name || "").replace(/[^\p{L}\p{N}]/gu, "")[0] || "·").toUpperCase())}" aria-hidden="true">${url ? `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;
const initials = (n) => esc(String(n || "Guest").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase());
// The app's open line (PlaceOpenStatus): "Open till 10 pm", or "Closed · opens at 5 pm / tomorrow 5 pm / Tue 5 pm".
const hm = (t) => +String(t).slice(0, 2) * 60 + +String(t).slice(3, 5);
const tShort = t => time12(t);
export const openLine = (v) => {
  const rows = openHours(v.hours); if (!rows.length) return "";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: v.timezone || "America/Los_Angeles", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  const dow = i18n.weekdays("short").indexOf(parts.weekday), now = (+parts.hour % 24) * 60 + +parts.minute;
  const end = (x) => (hm(x.c) <= hm(x.o) ? hm(x.c) + 1440 : hm(x.c));
  const cur = rows.find((x) => x.d === dow && hm(x.o) <= now && now < end(x)) || rows.find((x) => x.d === (dow + 6) % 7 && end(x) > 1440 && now < end(x) - 1440);
  if (cur) return ("<span class=\"dot\"></span><b class=\"on\">" + `${i18n.ui("Open")}` + "</b>" + i18n.phrase("&nbsp;till %@", true, `${esc(tShort(cur.c))}`));
  for (let k = 0; k < 7; k++) { const d = (dow + k) % 7, nx = rows.filter((x) => x.d === d && (k > 0 || hm(x.o) > now)).sort((a, b) => hm(a.o) - hm(b.o))[0];
    if (nx) return ("<span class=\"dot off\"></span><b>" + `${i18n.ui("Closed")}` + "</b>" + i18n.phrase("&nbsp;· opens %@ %@", true, `${k === 0 ? "at" : k === 1 ? i18n.phrase("tomorrow", true) : i18n.weekdays("short")[d]}`, `${esc(tShort(nx.o))}`)); }
  return "";
};
const photoList = (v) => [...new Set([...(v.mosaic || []).map((m) => m && m.url), v.photo, ...(v.dish_photos || []), ...(v.photos || [])].filter((u) => u && /^https:\/\//.test(u)))];

export async function viewVenue(slug, q) {
  const byId = slug.startsWith("id:") ? slug.slice(3) : null; // header search links by id
  const [page] = await Promise.all([rpc("venue_page", byId ? { p_id: byId } : { p_slug: slug }), loadConfig(), ensureCss()]);
  if (!page || !page.venue) {
    showRaw(("<div class=\"wrap place\"><div class=\"pl-gone\"><h1>" + i18n.phrase("We can't show this place right now", true) + "</h1><p>" + i18n.phrase("See the places on Early Bird now.", true) + "</p><p><a class=\"btn\" href=\"#/\">" + i18n.phrase("See places", true) + "</a></p></div></div>"));
    return;
  }
  const v = { ...venueDisplay(page.venue), deal: isPartner(page.venue) ? page.venue.deal : null }, deal = v.deal;
  funnel("venue_view", v.id);
  setTitle(deal && !isPreview(v) ? `${v.name}: ${deal.max_discount || deal.discount}% ${offWord(deal)}${v.area ? " in " + v.area : ""}` : `${v.name}${v.area ? " in " + v.area : ""}`);
  await loadCities().catch(() => {});
  const preview = isPreview(v), joined = !preview && !!deal && v.can_book !== false;
  const city = (S.cities || []).find((c) => c.name === v.city);
  // "Deals near you" and the city crumb open the place's own city, not the last city browsed (place-page-align-01)
  const cityHref = city?.slug ? `#/?city=${encodeURIComponent(city.slug)}` : "#/";
  const pct = joined ? deal.max_discount || deal.discount : 0;
  // deal-scope-01: the deal is off the whole bill unless it has a rule (dealRule, from off_types/off_items).
  const rule = joined ? dealRule(deal) : null, offT = (Array.isArray(deal?.off_types) ? deal.off_types : []).map((t) => String(t).toLowerCase()).filter((t) => t !== "drinks" && t !== "alcohol"),   /* food-and-drink-web-01 */ offIt = new Set((deal?.off_items || []).map((x) => String(x).toLowerCase()));
  const offSec = (t) => (offT.includes("drinks") && DRINKS.test(t)) || (offT.includes("alcohol") && ALCOHOL.test(t)) || (offT.includes("desserts") && /dessert|sweet/i.test(t)) || (offT.includes("sides") && /\bsides?\b/i.test(t)) || (offT.includes("starters") && /starter|appeti[sz]er|small plate/i.test(t));
  const offTag = (p) => `${p}% ${offWord(deal)}`;   // the short chip; the rule shows in the line next to it
  // tier-web-01 (0813): a time's first tables at a higher percent, slot.tier = {top, later, tables, left} or null. Shown only
  // while tables are left at the top percent; otherwise (or without the key) the chip and line are exactly as before.
  const tierOn = (s) => !!(s && s.tier && s.tier.left > 0 && s.discount === s.tier.top);
  const chip = (s) => (tierOn(s) ? i18n.phrase("%@% off, then %@%", false, `${s.tier.top}`, `${s.tier.later}`) : offTag(s.discount));
  const tierLeft = (s) => (tierOn(s) ? ` · ${s.tier.left === 1 ? i18n.phrase("Last one at %@%", true, `${s.tier.top}`) : i18n.phrase("%@ left at %@%", true, `${s.tier.left}`, `${s.tier.top}`)}` : "");
  const meals = [...(deal?.meals?.length ? deal.meals : ["dinner"])];   // A-59: one-day windows in other meals are added after the first load
  // guest-anytime-01 (owner 24 Dec 2026): deal.anytime = {discount, line, meals}, only when set. The line under the deal line, as the app, and its meals in the picker (times come from availability).
  const anyPct = joined ? Number(deal.anytime?.discount) || 0 : 0;
  const anyLine = !anyPct ? "" : pct ? i18n.phrase("%@% at these times · %@% anytime", true, `${pct}`, `${anyPct}`) : i18n.phrase("%@% anytime", true, `${anyPct}`);
  for (const m of Array.isArray(deal?.anytime?.meals) ? deal.anytime.meals : []) if (["breakfast", "lunch", "dinner"].includes(m) && !meals.includes(m)) meals.push(m);
  const maxD = partyMax(Math.min(deal?.max_diners || BOOKING_PARTY_MAX, S.config.max_party || BOOKING_PARTY_MAX));
  const F = { meal: meals.includes(q.meal) ? q.meal : meals.includes("dinner") ? "dinner" : meals[0], diners: clampParty(q.diners, 2, maxD), days: null, loading: joined, di: 0, sel: null };
  const photos = photoList(v), today = todayAt(v.timezone), dow = dateObj(today).getUTCDay();
  const menu = (v.menu || []).filter((s) => (s.items || []).length);
  const reviews = v.reviews || [];
  const cuisine = cuisineText(v);
  const todayRows = openHours(v.hours).filter((x) => x.d === dow);
  const mapsQ = encodeURIComponent(v.name + " " + (v.address || ""));
  const popEls = [], offs = [];
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  view.cleanup = () => { offs.forEach((f) => f()); document.querySelectorAll(".pl-pop").forEach((e) => e.remove()); };
  const $ = (s) => document.querySelector(s);

  const shots = foodShots(v), shotBy = new Map(shots.filter((f) => f.name).map((f) => [f.name.toLowerCase(), f.url]));
  const dishPhoto = (n) => shotBy.get(String(n || "").replace(/\*+/g, "").trim().toLowerCase()) || "";
  let translateMenu;
  const menuLabel = (source, kind) =>
    `<bdi data-menu-term="${kind}">${esc(menuDisplay(source, kind, translateMenu))}</bdi>`;
  const dishCount = menu.reduce((n, s) => n + s.items.length, 0);
  const dishRow = (it, sec) => {
    const {minor,currency} = dishAmounts(it,v.menu_currency);
    const reg = minor > 0 ? money(minor, currency) : "";   // no price (0 or none): nothing, never "$0.00" (place-page-align-01)
    const food = v.deal_menu ? !!it.on_deal : !offSec(sec.title || "") && !offIt.has(String(it.id || "").toLowerCase());
    const dp = joined && food && reg ? money(it.deal_price_minor ?? Math.round((minor * (100 - pct)) / 100), currency) : null;
    return `<div class="pl-dish">${dishTile(it.name, dishPhoto(it.name))}<div><b>${menuLabel(it.name, "dish")}</b>${joined && v.deal_menu && it.on_deal ? (" <span class=\"pl-tag\">" + i18n.phrase("On the deal", true) + "</span>") : ""}${it.description ? `<div class="d">${esc(it.description)}</div>` : ""}</div>
      <div class="pcell"><div class="prices">${dp ? `<span class="reg">${reg}</span><span class="dealp"><s>${reg}</s><span class="now">${dp}</span></span>` : `<span>${reg}</span>`}</div>${onlineNote(it, currency)}</div></div>`;
  };
  const tabs = (act, attr) => menu.map((s, i) => `<button type="button" class="chip${i === act ? " on" : ""}" ${attr}="${i}">${menuLabel(s.title, "section")}</button>`).join("");
  const dealSwitch = (id) => (joined && menu.length ? ("<label class=\"toggle\"><input type=\"checkbox\" id=\"" + `${id}` + "\">" + i18n.phrase("Show prices at %@% off", true, `${pct}`) + "</label>" + `${rule ? `<span class="muted small">${esc(rule)}</span>` : ""}`) : ("<span class=\"muted small\">" + i18n.phrase("The restaurant's own prices.", true) + "</span>"));

  const ratingHtml = v.rating != null ? `<a class="stars" href="#/r/${esc(v.slug)}" data-to="pl-reviews">${rate10(v.rating)} (${v.review_count})</a>` : "";
  const hoursCards = () => { const r = openRows(v); const row = (x) => `<span class="${x.d === dow ? "today" : ""}">${WEEKDAYS[x.d]}</span><span class="${x.d === dow ? "today" : ""}">${hoursTxt(x.rows)}</span>`;
    return ("<div class=\"hours-card\"><div><h4>" + i18n.phrase("Weekday hours", true) + "</h4><div class=\"pl-hours\">" + `${r.slice(0, 5).map(row).join("")}` + "</div></div><div><h4>" + i18n.phrase("Weekend hours", true) + "</h4><div class=\"pl-hours\">" + `${r.slice(5).map(row).join("")}` + "</div></div></div>"); };
  const revCard = (r) => `<article class="pl-rv"><span class="ini pho" aria-hidden="true">${initials(r.author)}</span><div class="who"><b>${esc(r.author || i18n.phrase("Guest", false))}</b>${r.rating != null ? review10(r.rating) : ""}</div><div class="when">${r.verified ? i18n.phrase("Dined at %@", true, `${esc(v.name)}`) : i18n.phrase("Reviewed", true)}${r.date ? ` · ${esc(fmtStamp(r.date))}` : ""}${r.edited ? (" " + i18n.phrase("· Edited", true)) : ""}</div>${r.text ? `<p>${esc(r.text)}</p>` : ""}${revExtras(r, v)}</article>`;

  showRaw(("<div class=\"wrap place\">\n  <div class=\"back\"><a href=\"#/\" id=\"pl-back\">" + i18n.phrase("&larr; Back", true) + "</a></div>\n  <div class=\"v-top\">\n    <div class=\"v-id\">\n      <div class=\"pl-crumbs\"><a href=\"" + `${cityHref}` + "\">" + `${esc(v.city || i18n.phrase("Restaurants", false))}` + "</a>" + `${v.area ? ` / <a href="#/?${new URLSearchParams({ city: city?.slug || "", a: v.area })}">${esc(v.area)}</a>` : ""}` + " / <b>" + `${esc(v.name)}` + "</b></div>\n      <h1>" + `${esc(v.name)}` + "</h1>\n      <p class=\"addr\">" + `${[cuisine, v.area].filter(Boolean).map(esc).join(" · ")}` + `${v.address ? `${cuisine || v.area ? "<br>" : ""}${esc(addr1(v.address))}` : ""}` + "</p>\n      " + `${openHours(v.hours).length ? `<p class="open"><span class="dot${todayRows.length ? "" : (" " + "off")}"></span>${todayRows.length ? i18n.phrase("Open today %@", true, `${esc(hoursTxt(todayRows))}`) : i18n.phrase("Closed today", true)}</p>` : ""}` + "\n      " + `${ratingHtml ? `<p class="rate">${ratingHtml}</p>` : ""}` + "\n      " + `${openLine(v) ? `<p class="pl-open pho">${openLine(v)}</p>` : ""}` + "\n      <p class=\"pl-meta pho\">" + `${metaLine(v, cuisine)}` + "</p>\n      " + `${phChips({ menu: menu.length > 0, maps: `https://www.google.com/maps/dir/?api=1&destination=${mapsQ}`, rating: v.rating != null ? i18n.number(Math.min(5, Math.max(0, Number(v.rating))) * 2, 1) : "", phone: v.phone })}` + "\n    </div>\n    <div class=\"v-media\">\n      <div class=\"pl-gallery" + `${photos.length ? "" : " nophoto"}` + "\" id=\"pl-gal\">\n        " + `${photos.length ? ("<button type=\"button\" class=\"pl-gbig\" id=\"pl-gbtn\" aria-label=\"" + i18n.phrase("Open photos", true) + "\"><img id=\"pl-gimg\" src=\"" + `${esc(photos[0])}` + "\" alt=\"\" onerror=\"this.remove()\"></button>\n          " + `${photos.length > 1 ? ("<button type=\"button\" class=\"gal-arrow prev\" data-gal=\"-1\" aria-label=\"" + i18n.phrase("Previous photo", true) + "\">&#8249;</button><button type=\"button\" class=\"gal-arrow next\" data-gal=\"1\" aria-label=\"" + i18n.phrase("Next photo", true) + "\">&#8250;</button>" + `${pageDotsHtml(photos.length, "pl-dots")}` + "<span class=\"pl-count pho\" id=\"pl-count\">1/" + `${photos.length}` + "</span>") : ""}`)
          : ("<div class=\"pl-art pho\" aria-hidden=\"true\"><span>" + `${esc(v.name)}` + "</span></div><div class=\"np\"><img src=\"" + `${NOT_JOINED_ART}` + "\" alt=\"\"><b>" + i18n.phrase("No photos yet", true) + "</b><span>" + i18n.phrase("%@ has not added photos. Check back soon.", true, `${esc(v.name)}`) + "</span></div>")}` + "\n        <button type=\"button\" class=\"pl-heart\" id=\"pl-heart\" data-ev=\"save\" aria-label=\"" + i18n.phrase("Save this place", true) + "\" aria-pressed=\"false\">&#9825;</button>\n        " + `${joined ? ("<span class=\"tagtab\" id=\"pl-tag\" hidden>" + i18n.phrase("Today's deals", true) + "</span>") : ""}` + "\n      </div>\n      " + `${joined ? ("<div id=\"pl-offer\"><p class=\"loading\">" + i18n.phrase("Checking tables…", true) + "</p></div><div class=\"pl-deals pho\" id=\"pl-deals\"><p class=\"loading\">" + i18n.phrase("Checking tables…", true) + "</p></div>")
      : ""}` + "\n    </div>\n  </div>\n  <div class=\"vrow\" id=\"pl-overview\"><h2>" + i18n.phrase("Overview", true) + "</h2><div><p class=\"lead\">" + `${esc(v.overview || v.description || `${v.name}${cuisine ? (" " + i18n.phrase("serves %@", true, `${cuisine}`)) : (" " + i18n.phrase("is a restaurant", true))}${v.area ? (" " + i18n.phrase("in %@", true, `${v.area}`)) : ""}.`)}` + "</p></div></div>\n  " + `${menu.length ? ("<div class=\"vrow\" id=\"pl-menusec\"><h2>" + `${i18n.ui("Menu")}` + "</h2><div>\n    <button type=\"button\" class=\"pl-all pho\" id=\"pl-allbtn\">" + i18n.phrase("All %@ dish%@%@", true, `${dishCount}`, `${dishCount === 1 ? "" : "es"}`, `${pic("chev")}`) + "</button>\n    " + `${shots.filter((f) => f.name).length >= 3 ? `<div class="pl-strip pho">${shots.filter((f) => f.name).slice(0, 8).map((f) => `<figure><img src="${esc(f.url)}" alt="" loading="lazy" onerror="this.parentNode.remove()"><figcaption>${esc(f.name)}</figcaption></figure>`).join("")}</div>` : ""}` + "\n    <div class=\"menu-top\">" + `${dealSwitch("pl-dealprices")}` + "</div>\n    <div class=\"menu-tabs pl-mtabs\" id=\"pl-mtabs\">" + `${tabs(0, "data-sec")}` + "</div>\n    <div id=\"pl-menu\"></div>\n    <p class=\"fine\" style=\"margin-top:10px\">" + i18n.phrase("\"Online\" is the price when you order online, shown only where it is different from eating in.", true) + "</p>\n    <div class=\"menu-more\"><button type=\"button\" class=\"btn line sm\" id=\"pl-fullbtn\" data-ev=\"menu\">" + `${i18n.ui("Full menu")}` + "</button></div></div></div>") : ""}` + "\n  " + `${joined ? ("<div class=\"vrow\" id=\"pl-forecast\"><div><h2>" + i18n.phrase("Deal by time", true) + "</h2><p class=\"muted small\">" + i18n.phrase("Percent off at each time. Tap a bar to pick that time.", true) + "</p></div><div id=\"pl-fc\"><p class=\"loading\">" + i18n.phrase("Checking tables…", true) + "</p></div></div>") : ""}` + "\n  <div class=\"vrow\" id=\"pl-reviews\"><h2>" + `${i18n.ui("Reviews")}` + "</h2><div>\n    " + `${v.rating != null ? ("<p class=\"pl-rhead pho\"><button type=\"button\" class=\"pl-chip\" data-allrv>" + `${pic("star", "fill")}` + "<b>" + `${i18n.number(Math.min(5, Math.max(0, Number(v.rating))) * 2, 1)}` + "</b><span> " + i18n.phrase("· %@ rating%@", true, `${v.review_count}`, `${v.review_count === 1 ? "" : "s"}`) + "</span>" + `${pic("chev")}` + "</button><span class=\"from\">" + i18n.phrase("from visits", true) + "</span></p>")
      : ("<p class=\"pl-rnone pho\">" + `${i18n.ui("No ratings yet")}` + "</p><button type=\"button\" class=\"pl-ratecard pho\" data-rate><span>" + i18n.phrase("Had it? Rate it", true) + "</span><span class=\"st\">" + `${[1, 2, 3, 4, 5].map(() => pic("star")).join("")}` + "</span></button>")}` + "\n    " + `${v.rating != null ? ("<p class=\"r-head\"><span class=\"stars\">" + `${rate10(v.rating)}` + " (" + `${v.review_count}` + ")</span></p><p class=\"muted small\">" + i18n.phrase("Out of 10, from Early Bird guests.", true) + "</p>") : reviews.length ? "" : ("<p class=\"muted\">" + i18n.phrase("No reviews yet. Diners can review after their visit.", true) + "</p>")}` + "\n    " + `${reviews.length ? `<div class="rail rv-rail" id="pl-rvrail">${reviews.map(revCard).join("")}</div>
      <div class="rv-foot"><button type="button" class="pl-round" data-rail="l" aria-label="${i18n.ui("Back")}">&larr;</button><div class="rv-dots" id="pl-rvdots">${reviews.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div><button type="button" class="pl-round" data-rail="r" aria-label="${i18n.ui("Next")}">&rarr;</button></div>` : ""}` + "\n    <p class=\"small pl-rvlinks\">" + `${reviews.length > 2 ? ("<button type=\"button\" class=\"link\" id=\"pl-allrv\">" + i18n.phrase("See all %@ review%@", true, `${reviews.length}`, `${reviews.length === 1 ? "" : "s"}`) + "</button> · ") : ""}` + "<button type=\"button\" class=\"link\" id=\"pl-writerv\">" + `${v.my_review ? i18n.phrase("Edit your review", true) : i18n.phrase("Write a review", true)}` + "</button></p>\n  </div></div>\n  " + `${photos.length > 1 ? `<div class="pl-photos pho" id="pl-photos"><h2 class="pl-lbl">${i18n.ui("Photos")}</h2><div class="pl-pstrip">${photos.slice(0, 12).map((u, i) => ("<button type=\"button\" data-ph=\"" + `${i}` + "\" aria-label=\"" + i18n.phrase("Open photo %@", true, `${i + 1}`) + "\"><img src=\"" + `${esc(u)}` + "\" alt=\"\" loading=\"lazy\" onerror=\"this.parentNode.remove()\"></button>")).join("")}</div></div>` : ""}` + "\n  <div class=\"vrow\" id=\"pl-about\"><h2>" + `${i18n.ui("About")}` + "</h2><div>\n    " + `${v.address ? ("<div class=\"addr-row\"><span>" + `${ic("pin")}` + " " + `${esc(addr1(v.address))}` + "</span><a class=\"btn line sm\" target=\"_blank\" rel=\"noopener\" href=\"https://www.google.com/maps/dir/?api=1&destination=" + `${mapsQ}` + "\" data-ev=\"directions\">" + i18n.phrase("Get directions", true) + "</a></div>") : ""}` + "\n    " + `${v.lat && v.lng ? `<div class="pl-map" id="pl-map"></div>` : ""}` + "\n    " + `${openHours(v.hours).length ? hoursCards() : ""}` + "\n    " + `${v.phone || v.website || v.instagram ? `<dl class="pl-kv">${v.phone ? ("<dt>" + i18n.phrase("Phone", true) + "</dt><dd><a href=\"tel:" + `${esc(v.phone)}` + "\">" + `${esc(phoneText(v.phone))}` + "</a></dd>") : ""}${v.website ? ("<dt>" + i18n.phrase("Website", true) + "</dt><dd><a href=\"" + `${esc(v.website)}` + "\" target=\"_blank\" rel=\"noopener\">" + `${esc(v.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}` + "</a></dd>") : ""}${v.instagram ? `<dt>Instagram</dt><dd>${esc(v.instagram)}</dd>` : ""}</dl>` : ""}` + "\n  </div></div>\n  <section class=\"more-venues\" id=\"pl-nearby\" hidden></section>\n</div>\n<div class=\"bookbar\" id=\"pl-bar\" hidden></div>" + `${joined ? ("<div class=\"pl-book pho\" id=\"pl-book\" hidden><button type=\"button\" data-ev=\"book_bar\">" + i18n.phrase("Book · up to %@% off", true, `${pct}`) + "</button></div>") : ""}`));

  /* ── helpers: pop-ups, scrolling ── */
  const pop = (html, cls = "") => { const b = document.createElement("div"); b.className = "sheet-bg open pl-pop"; b.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(b);
    const close = () => b.remove(); b.addEventListener("click", (e) => { if (e.target === b || e.target.closest("[data-close]")) close(); }); b.close = close; return b; };
  on(document, "keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".pl-pop").forEach((x) => x.remove()); });
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  document.querySelectorAll("[data-to]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); scrollTo(a.dataset.to); }));
  $("#pl-back").onclick = (e) => { if (history.length > 1 && document.referrer !== "") { e.preventDefault(); history.back(); } };

  /* ── photo slider + full-screen viewer ── */
  let gi = 0;
  const setPhoto = (n) => { gi = (n + photos.length) % photos.length; const im = $("#pl-gimg"); if (im) im.src = photos[gi]; setPageDots($("#pl-dots"), gi); const c = $("#pl-count"); if (c) c.textContent = `${gi + 1}/${photos.length}`; };
  document.querySelectorAll("[data-ph]").forEach((b) => (b.onclick = () => photoDialog(photos, +b.dataset.ph, v.name)));
  setPageDots($("#pl-dots"), 0);
  document.querySelectorAll("[data-gal]").forEach((b) => (b.onclick = () => setPhoto(gi + +b.dataset.gal)));
  const gb = $("#pl-gbtn"); if (gb) { gb.onclick = () => photoDialog(photos, gi, v.name);
    let x0 = null; gb.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true }); gb.addEventListener("touchend", (e) => { if (x0 != null && Math.abs(e.changedTouches[0].clientX - x0) > 40) { setPhoto(gi + (e.changedTouches[0].clientX < x0 ? 1 : -1)); gb._swiped = true; } x0 = null; }); gb.addEventListener("click", (e) => { if (gb._swiped) { gb._swiped = false; e.stopImmediatePropagation(); } }, true); }

  /* ── menu: section tabs, deal-price switch, full menu panel ── */
  let ms = 0;
  const drawMenu = () => { const el = $("#pl-menu"); if (!el) return; const s = menu[ms]; el.innerHTML = s.items.slice(0, 8).map((it) => dishRow(it, s)).join("") + (s.items.length > 8 ? ("<p class=\"fine\" style=\"margin-top:10px\">" + i18n.phrase("%@ more in the full menu.", true, `${s.items.length - 8}`) + "</p>") : ""); };
  const setDeal = (onv) => { document.querySelectorAll("#pl-menu,#pl-pmenu").forEach((m) => m.classList.toggle("show-deal", onv)); const t = $("#pl-dealprices"); if (t) t.checked = onv; document.querySelectorAll("[data-pm]").forEach((x) => x.classList.toggle("on", (x.dataset.pm === "deal") === onv)); };
  if (menu.length) {
    drawMenu();
    const section = $("#pl-menusec");
    loadMenuGlossary(i18n.language).then(translate => {
      // A later navigation may already have replaced the whole venue screen.
      if (!section?.isConnected) return;
      translateMenu = translate;
      for (const el of document.querySelectorAll("#pl-menusec [data-menu-term], #pl-ptabs [data-menu-term], #pl-pmenu [data-menu-term]")) {
        el.textContent = menuDisplay(el.textContent, el.dataset.menuTerm, translate);
      }
    });
    $("#pl-mtabs").onclick = (e) => { const b = e.target.closest("[data-sec]"); if (!b) return; ms = +b.dataset.sec; document.querySelectorAll("#pl-mtabs .chip").forEach((c, k) => c.classList.toggle("on", k === ms)); drawMenu(); };
    const dt = $("#pl-dealprices"); if (dt) dt.onchange = () => setDeal(dt.checked);
    $("#pl-fullbtn").onclick = () => {
      let ps = ms; const p = pop(`<div class="pm-side"><div class="head"><h2>${i18n.ui("Menu")}</h2><button type="button" class="x" data-close aria-label="${i18n.ui("Close")}">&#10005;</button></div>${joined ? ("<div class=\"pm-mode\"><button type=\"button\" class=\"" + `${dt?.checked ? "" : "on"}` + "\" data-pm=\"eat\">" + i18n.phrase("Eat-in prices", true) + "</button><button type=\"button\" class=\"" + `${dt?.checked ? "on" : ""}` + "\" data-pm=\"deal\">" + i18n.phrase("Food at %@% off", true, `${pct}`) + "</button></div>") : ""}</div>
        <div class="pm-main"><div class="menu-tabs" id="pl-ptabs">${tabs(ps, "data-ps")}</div><div id="pl-pmenu" class="${dt?.checked ? "show-deal" : ""}"></div></div>`, "menu-panel");
      const dr = () => { const s = menu[ps]; p.querySelector("#pl-pmenu").innerHTML = `<div class="pm-sec"><h3>${menuLabel(s.title, "section")}</h3>${s.items.map((it) => dishRow(it, s)).join("")}</div>`; };
      dr();
      p.querySelector("#pl-ptabs").onclick = (e) => { const b = e.target.closest("[data-ps]"); if (!b) return; ps = +b.dataset.ps; p.querySelectorAll("#pl-ptabs .chip").forEach((c, k) => c.classList.toggle("on", k === ps)); dr(); };
      p.querySelectorAll("[data-pm]").forEach((x) => (x.onclick = () => setDeal(x.dataset.pm === "deal")));
    };
    $("#pl-allbtn").onclick = () => $("#pl-fullbtn").click();
  }

  /* ── reviews: rail dots, all reviews, write a review ── */
  const rail = $("#pl-rvrail");
  if (rail) { const dots = [...document.querySelectorAll("#pl-rvdots i")]; rail.addEventListener("scroll", () => { const i = Math.round(rail.scrollLeft / (rail.scrollWidth / dots.length)); dots.forEach((d, k) => d.classList.toggle("on", k === i)); });
    document.querySelectorAll("[data-rail]").forEach((b) => (b.onclick = () => rail.scrollBy({ left: (b.dataset.rail === "l" ? -1 : 1) * rail.clientWidth * 0.9, behavior: "smooth" }))); }
  const all = $("#pl-allrv") || document.querySelector("[data-allrv]"); if (all) all.onclick = () => {
    let sort = "new"; const p = pop(("<div class=\"head\"><h2>" + i18n.phrase("Reviews of %@", true, `${esc(v.name)}`) + "</h2><button type=\"button\" class=\"x\" data-close aria-label=\"" + `${i18n.ui("Close")}` + "\">&#10005;</button></div>\n      <p class=\"r-head\">" + `${v.rating != null ? `<span class="stars">${rate10(v.rating)} (${v.review_count})</span>` : ""}` + "</p>\n      <div class=\"rv-sort\"><label class=\"small\"><b>" + i18n.phrase("Sort", true) + "</b> <select id=\"pl-sort\" aria-label=\"" + i18n.phrase("Sort reviews", true) + "\"><option value=\"new\">" + i18n.phrase("Newest first", true) + "</option><option value=\"hi\">" + i18n.phrase("Highest score", true) + "</option><option value=\"lo\">" + i18n.phrase("Lowest score", true) + "</option></select></label></div><div id=\"pl-rvlist\"></div>"), "rv-sheet");
    const dr = () => { const l = reviews.slice(); if (sort === "hi") l.sort((a, b) => (b.rating || 0) - (a.rating || 0)); if (sort === "lo") l.sort((a, b) => (a.rating || 0) - (b.rating || 0)); p.querySelector("#pl-rvlist").innerHTML = l.map(revCard).join(""); };
    p.querySelector("#pl-sort").onchange = (e) => { sort = e.target.value; dr(); }; dr(); };
  { const a2 = document.querySelector("[data-allrv]"), a1 = $("#pl-allrv"); if (a2 && a1 && a2 !== all) a2.onclick = () => a1.click(); }
  const rc = document.querySelector("[data-rate]"); if (rc) rc.onclick = () => $("#pl-writerv").click();
  const signInNext = () => navigate(`#/signin?next=${encodeURIComponent(location.hash || "#/")}`);
  $("#pl-writerv").onclick = () => {
    if (!Auth.session()) return signInNext();
    const mine = v.my_review || {}; let score = Math.round(Number(mine.rating) || 0);
    const p = pop(("<div class=\"head\"><h2>" + i18n.phrase("Rate %@", true, `${esc(v.name)}`) + "</h2><button type=\"button\" class=\"x\" data-close aria-label=\"" + `${i18n.ui("Close")}` + "\">&#10005;</button></div>\n      <p class=\"muted small\">" + i18n.phrase("Your score helps other guests.", true) + "</p><h4>" + i18n.phrase("Your score, out of 10", true) + "</h4>\n      <div class=\"scores\" id=\"pl-scores\">" + `${[1, 2, 3, 4, 5].map((n) => ("<button type=\"button\" data-n=\"" + `${n}` + "\" class=\"" + `${n === score ? "on" : ""}` + "\" aria-label=\"" + i18n.phrase("%@ out of 10", true, `${n * 2}`) + "\">" + `${n * 2}` + "</button>")).join("")}` + "</div>\n      <div class=\"scores-key\"><span>" + i18n.phrase("2 · Not good", true) + "</span><span>" + i18n.phrase("10 · Loved it", true) + "</span></div>\n      <label class=\"field\"><span>" + i18n.phrase("A few words", true) + "</span><textarea id=\"pl-rtext\" maxlength=\"2000\" placeholder=\"" + i18n.phrase("What was great? What could be better?", true) + "\">" + `${esc(mine.text || "")}` + "</textarea><span class=\"hint\">" + i18n.phrase("Optional. Keep it about the food, room and service.", true) + "</span></label>\n      <div class=\"pnote\"><b>" + i18n.phrase("We check every review before it shows.", true) + "</b> " + i18n.phrase("It can take a little while to appear.", true) + "</div>\n      <p class=\"msg err\" id=\"pl-rerr\" hidden></p>\n      <div class=\"foot\"><button type=\"button\" class=\"btn line\" data-close>" + `${i18n.ui("Cancel")}` + "</button><button type=\"button\" class=\"btn\" id=\"pl-rsend\">" + i18n.phrase("Send review", true) + "</button></div>"), "small-sheet");
    p.querySelector("#pl-scores").onclick = (e) => { const b = e.target.closest("[data-n]"); if (!b) return; score = +b.dataset.n; p.querySelectorAll("#pl-scores button").forEach((x) => x.classList.toggle("on", +x.dataset.n === score)); };
    p.querySelector("#pl-rsend").onclick = async (e) => {
      const err = p.querySelector("#pl-rerr"); err.hidden = true;
      if (!score) { err.textContent = i18n.phrase("Pick a score first.", false); err.hidden = false; return; }
      e.target.disabled = true;
      try { await rpc("submit_review", { p_venue: v.id, p_rating: score, p_text: p.querySelector("#pl-rtext").value.trim() || null, p_client_id: `web-${v.id}-${Date.now().toString(36)}` });
        p.close(); toast(i18n.phrase("Thanks. We check every review before it shows.", false)); }
      catch (x) { err.textContent = REVIEW_ERR[x?.code] || friendly(x); err.hidden = false; e.target.disabled = false; }
    };
  };

  /* ── save ♡ (set_favourite; the saved list says if it is already saved) ── */
  const heart = $("#pl-heart"); let saved = false;
  const paintHeart = () => { heart.innerHTML = saved ? "&#9829;" : "&#9825;"; heart.classList.toggle("pressed", saved); heart.setAttribute("aria-pressed", String(saved)); heart.setAttribute("aria-label", saved ? i18n.phrase("Remove from saved", false) : i18n.phrase("Save this place", false)); };
  if (Auth.session()) rpc("saved").then((r) => { saved = (r?.places || []).some((p) => p.venue_id === v.id); paintHeart(); }).catch(() => {});
  heart.onclick = async () => {
    if (!Auth.session()) { const p = pop(("<div class=\"head\"><h2>" + i18n.phrase("Sign in to save places", true) + "</h2><button type=\"button\" class=\"x\" data-close aria-label=\"" + `${i18n.ui("Close")}` + "\">&#10005;</button></div><p class=\"muted\">" + i18n.phrase("Keep %@ in your saved list and find it fast later.", true, `${esc(v.name)}`) + "</p><div class=\"foot\"><button type=\"button\" class=\"btn line\" data-close>" + `${i18n.ui("Not now")}` + "</button><button type=\"button\" class=\"btn\" id=\"pl-sgn\">" + `${i18n.ui("Sign in")}` + "</button></div>"), "small-sheet narrow"); p.querySelector("#pl-sgn").onclick = () => { p.close(); signInNext(); }; return; }
    heart.disabled = true;
    try { const r = await rpc("set_favourite", { p_restaurant: v.id, p_enabled: !saved }); saved = !!r?.saved; paintHeart(); toast(saved ? i18n.phrase("Saved.", false) : i18n.phrase("Removed from saved.", false)); }
    catch (e) { toast(friendly(e)); } finally { heart.disabled = false; }
  };

  /* ── map (inline) ── */
  if (v.lat && v.lng) loadLeaflet().then(() => { const el = $("#pl-map"); if (!el) return;
    const m = L.map(el, { scrollWheelZoom: false }).setView([v.lat, v.lng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(m);
    L.marker([v.lat, v.lng], { title: i18n.phrase("Map pin: %@", false, `${v.name || i18n.phrase("restaurant", true)}`), alt: i18n.phrase("Map pin: %@", false, `${v.name || i18n.phrase("restaurant", true)}`), icon: L.divIcon({ className: "ebpin", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 22] }) }).addTo(m);
  }).catch(() => { const el = $("#pl-map"); if (el) el.innerHTML = ("<p class=\"muted\" style=\"padding:16px\">" + i18n.phrase("The map could not load.", true) + "</p>"); });

  /* ── nearby (search_venues, as before) ── */
  if (v.lat && v.lng) rpc("search_venues", { p_lat: v.lat, p_lng: v.lng, p_radius_km: 8, p_limit: 9, p_sort: "distance" }).then((rows) => {
    rows = (rows || []).filter((r) => r.id !== v.id).slice(0, 8);
    const el = $("#pl-nearby"); if (!el || !rows.length) return;
    el.hidden = false;
    // a not-joined page carries no deal wording anywhere: its neighbours show no percent either
    el.innerHTML = ("<div class=\"sec-head\"><h2>" + i18n.phrase("Similar places for you", true) + "</h2><p class=\"pl-sub pho\">" + i18n.phrase("Similar places nearby", true) + "</p></div><div class=\"rail cards-rail\">" + `${rows.map((r) => { const ph = cardPhoto(r);
      return `<a class="pl-vcard" href="#/r/${esc(r.slug)}?meal=${F.meal}&diners=${F.diners}"><div class="pl-vph">${ph ? `<img src="${esc(ph)}" alt="" loading="lazy" onerror="this.remove()">` : `<span>${esc(r.name.charAt(0))}</span>`}</div>
        <div class="meta"><div><div class="name">${esc(r.name)}</div><div class="where">${esc([r.area, (r.cuisines || [])[0]].filter(Boolean).join(" · "))}${r.rating != null ? ` · <span class="stars">${rate10(r.rating)}${r.review_count ? ` (${r.review_count})` : ""}</span>` : ""}</div></div>${!preview && hasBookableDeal(r) ? ("<span class=\"deal\">" + i18n.phrase("%@% off%@", true, `${r.deal.max_discount || r.deal.discount}`, `${dealRule(r.deal) ? "" : (" " + i18n.phrase("your bill", true))}`) + "</span>") : ""}</div></a>`; }).join("")}` + "</div>");
  }).catch(() => {});

  if (!joined) return;

  /* ── deal by time: day tabs, deal-% bars, times, offer block, sticky bar ── */
  const slotsOf = (d) => (d.slots || []).filter((s) => slotFitsVerifiedHours(v, d.date, s.time));
  const freeOf = (d) => (d.open ? slotsOf(d).filter((s) => s.left > 0) : []);
  const dayWord = (d) => (d === today ? i18n.tr("Today") : fmtDate(d, { weekday: "short" }));
  const href = (d, s) => checkoutHref(v, deal.id, d, s.time, F.meal, F.diners);
  const left = (n) => i18n.phrase("%@ table%@ left", false, `${n}`, `${n === 1 ? "" : "s"}`);
  const pctOf = (d) => Math.max(0, ...freeOf(d).map((s) => s.discount));
  const nextDay = () => (F.days || []).find((d) => d.date >= today && freeOf(d).length);
  // A-58 (M-CAP-1): a day whose times are all taken is fully booked, not "no deal"; next counts from the shown day
  const fullOf = (d) => { const a = slotsOf(d); return a.length > 0 && !a.some((s) => s.left > 0); };
  const nextAfter = (date) => (F.days || []).find((d) => d.date > date && freeOf(d).length);
  const dayNum = (d) => (d === today ? "today" : fmtDate(d, { weekday: "short", day: "numeric" }));   // "Wed 9", as the app
  const pick = () => { const days = F.days || [], want = q.date && days.findIndex((d) => d.date === q.date); if (want >= 0 && freeOf(days[want]).length) return want; const t = days.findIndex((d) => d.date === today && freeOf(d).length); if (t >= 0) return t; const n = days.findIndex((d) => freeOf(d).length); return n >= 0 ? n : Math.max(0, days.findIndex((d) => d.date === today)); };
  const selSlot = () => { const d = (F.days || [])[F.di]; if (!d) return null; const fr = freeOf(d); return fr.find((s) => s.time === F.sel) || fr[0] || null; };

  function drawOffer() {
    const el = $("#pl-offer"), tag = $("#pl-tag"), bar = $("#pl-bar"); if (!el) return;
    if (F.loading) { el.innerHTML = ("<p class=\"loading\">" + i18n.phrase("Checking tables…", true) + "</p>"); return; }
    const days = F.days || [], td = days.find((d) => d.date === today), fr = td ? freeOf(td) : [], nx = nextDay();
    if (tag) tag.hidden = !fr.length;
    if (fr.length) { const f = fr[0];
      el.innerHTML = ("<div class=\"v-offer\"><span class=\"deal\">" + `${chip(f)}` + "</span><div class=\"o-txt\"><b>" + i18n.phrase("Next: today %@", true, `${esc(time12(f.time))}`) + "</b><span>" + `${left(f.left)}` + `${tierLeft(f)}` + `${rule ? " · " + esc(rule.replace(/\.$/, "")) : ""}` + "</span></div><a class=\"btn\" href=\"" + `${href(today, f)}` + "\" data-ev=\"book\">" + `${i18n.ui("Book")}` + "</a></div>\n        " + `${fr.length > 1 ? ("<div class=\"v-more\"><span>" + i18n.phrase("+%@ more time%@ with a deal today", true, `${fr.length - 1}`, `${fr.length > 2 ? "s" : ""}`) + "</span><button type=\"button\" class=\"btn line sm\" data-to=\"pl-forecast\" data-ev=\"times\">" + i18n.phrase("View times", true) + "</button></div>") : ""}`);
    } else if (td && fullOf(td)) {   // A-58
      el.innerHTML = ("<div class=\"v-offer\"><span class=\"notyet\">" + i18n.phrase("Fully booked", true) + "</span><div class=\"o-txt\"><b>" + i18n.phrase("Fully booked today", true) + "</b><span>" + `${nx ? i18n.phrase("Next: %@.", true, `${esc(dayNum(nx.date))}`) : i18n.phrase("No free tables in the next %@ days.", true, `${days.length || 8}`)}` + "</span></div>" + `${nx ? ("<button type=\"button\" class=\"btn line\" data-day=\"" + `${nx.date}` + "\">" + i18n.phrase("See %@", true, `${esc(dayWord(nx.date))}`) + "</button>") : ""}` + "</div>");
    } else if (nx) {
      el.innerHTML = ("<div class=\"v-offer\"><span class=\"notyet\">" + i18n.phrase("No deal today", true) + "</span><div class=\"o-txt\"><b>" + i18n.phrase("No deal times today", true) + "</b><span>" + i18n.phrase("The next day with a deal is %@.", true, `${esc(dayWord(nx.date))}`) + "</span></div><button type=\"button\" class=\"btn line\" data-day=\"" + `${nx.date}` + "\">" + i18n.phrase("See %@", true, `${esc(dayWord(nx.date))}`) + "</button></div>\n        <div class=\"v-more\"><span>" + i18n.phrase("Next day with a deal: %@, %@", true, `${esc(dayWord(nx.date))}`, `${esc(dealLine(deal, pctOf(nx)))}`) + "</span><button type=\"button\" class=\"btn line sm\" data-to=\"pl-forecast\" data-ev=\"times\">" + i18n.phrase("View times", true) + "</button></div>");
    } else el.innerHTML = ("<div class=\"v-offer\"><span class=\"notyet\">" + i18n.phrase("No deal times", true) + "</span><div class=\"o-txt\"><b>" + i18n.phrase("No deal times in the next %@ days", true, `${days.length || 8}`) + "</b><span>" + i18n.phrase("Try another meal.", true) + "</span></div></div>");
    // guest-anytime-01: the anytime line under the offer line, same text style
    if (anyLine) el.querySelector(".o-txt")?.insertAdjacentHTML("beforeend", `<span>${anyLine}</span>`);
    el.querySelectorAll("[data-to]").forEach((a) => (a.onclick = () => scrollTo(a.dataset.to)));
    el.querySelectorAll("[data-day]").forEach((b) => (b.onclick = () => { F.di = Math.max(0, days.findIndex((d) => d.date === b.dataset.day)); F.sel = null; drawFc(); scrollTo("pl-forecast"); }));
  }
  // place-like-app-01: the app's deal section on phones (PlaceDayBoxes, the how-it-works line, PlaceDealCards): a box per
  // day with its best percent, then one card per run of times at the same percent, each with Claim (the first one yellow).
  const tmr = (() => { const x = dateObj(today); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); })();
  const t12 = (t) => time12(t).replace(/\s?([AP]M)$/i, (m, p) => " " + p.toLowerCase());
  const mins = (t) => +String(t).slice(0, 2) * 60 + +String(t).slice(3, 5);
  const winsOf = (d) => { const out = []; for (const s of slotsOf(d)) { if (!(s.left > 0)) continue; const w = out[out.length - 1];
    if (w && w.pct === s.discount && mins(s.time) - mins(w.last.time) <= 60) { w.last = s; w.left += s.left; w.n++; } else out.push({ first: s, last: s, pct: s.discount, left: s.left, n: 1 }); } return out; };
  const what = !rule ? i18n.phrase("food and drink", false) : /drink/i.test(rule) ? "food" : i18n.phrase("the food on the deal", false);
  function drawDeals() {
    const el = $("#pl-deals"); if (!el) return;
    if (F.loading) { el.innerHTML = ("<p class=\"loading\">" + i18n.phrase("Checking tables…", true) + "</p>"); return; }
    const days = F.days || [], d = days[F.di], ws = d ? winsOf(d) : [];
    const dayLbl = (x) => (x === today ? i18n.tr("Today") : x === tmr ? i18n.tr("Tomorrow") : fmtDate(x, { weekday: "short", day: "numeric" }));
    const lbl = !d ? i18n.phrase("Deals", false) : d.date === today ? i18n.phrase("Today's deals", false) : i18n.phrase("Deals on %@", false, `${fmtDate(d.date, { weekday: "short", day: "numeric" })}`);
    const box = (x, i) => { const p = pctOf(x); return `<button type="button" class="pl-dbox${i === F.di ? " on" : ""}" data-dbox="${i}"><span>${esc(dayLbl(x.date))}</span>${p ? `<b>${p}%</b>` : `<em>${fullOf(x) ? i18n.ui("Sold out") : i18n.phrase("No deal", true)}</em>`}</button>`; };
    const card = (w, i) => ("<div class=\"pl-dcard\"><div class=\"t\">" + `${pic("timer")}` + "<b>" + i18n.phrase("%@% off %@", true, `${w.pct}`, `${what}`) + "</b>" + `${w.left <= 3 ? ("<span class=\"cue\">" + i18n.phrase("%@ left", true, `${w.left}`) + "</span>") : ""}` + "</div>\n      <p class=\"s\">" + `${w.n > 1 ? i18n.phrase("Arrive between %@ – %@", true, `${esc(t12(w.first.time))}`, `${esc(t12(w.last.time))}`) : i18n.phrase("Arrive at %@", true, `${esc(t12(w.first.time))}`)}` + "</p>" + `${tierOn(w.first) ? `<p class="tier">${esc(chip(w.first) + tierLeft(w.first))}</p>` : ""}` + "<p class=\"tb\">" + i18n.phrase("Tables for 1 to %@", true, `${maxD}`) + "</p>\n      <a class=\"pl-cta" + `${i ? " line" : ""}` + "\" href=\"" + `${href(d.date, w.first)}` + "\" data-ev=\"book\">" + i18n.phrase("Claim · %@ left", true, `${w.left}`) + "</a></div>");
    el.innerHTML = ("<div class=\"pl-dboxes\">" + `${days.map(box).join("")}` + "</div>\n      <p class=\"pl-how\">" + i18n.phrase("Claim a time, show up in it, and the deal comes off %@.", true, `${what}`) + " <button type=\"button\" class=\"link\" id=\"pl-rules\">" + i18n.phrase("Deal rules", true) + "</button></p>\n      <h2 class=\"pl-lbl\">" + `${esc(lbl)}` + "</h2>" + `${ws.length ? `<div class="pl-cards">${ws.map(card).join("")}</div>` : `<p class="pl-none">${d && fullOf(d) ? i18n.phrase("Sold out this day.", true) : i18n.phrase("No deal times left this day.", true)}</p>`}`);
    // guest-anytime-01: the anytime line under the deal line (phones), same text style
    if (anyLine) el.querySelector(".pl-how")?.insertAdjacentHTML("afterend", `<p class="pl-how">${anyLine}</p>`);
    el.querySelectorAll("[data-dbox]").forEach((b) => (b.onclick = () => { F.di = +b.dataset.dbox; F.sel = null; drawFc(); }));
    el.querySelector("#pl-rules").onclick = () => pop(("<div class=\"head\"><h2>" + i18n.phrase("Deal rules", true) + "</h2><button type=\"button\" class=\"x\" data-close aria-label=\"" + `${i18n.ui("Close")}` + "\">&#10005;</button></div><ul class=\"pl-rules\">" + `${(deal.conditions || []).map((c) => `<li>${esc(c)}</li>`).join("")}` + "</ul>"), "small-sheet");
    paintBook();
  }
  // The pinned yellow Book (app: after the deal cards have scrolled up past it); a tap goes back up to the deals.
  const paintBook = () => { const b = $("#pl-book"), el = $("#pl-deals"); if (!b || !el) return; const has = (F.days || []).some((d) => freeOf(d).length);
    b.hidden = !has || F.loading || el.getBoundingClientRect().bottom > 110; };
  if ($("#pl-book")) { on(window, "scroll", paintBook, { passive: true }); $("#pl-book button").onclick = () => scrollTo("pl-deals"); }
  function drawBar() {
    drawDeals();
    const bar = $("#pl-bar"), s = selSlot(), d = (F.days || [])[F.di];
    if (!bar) return; if (F.loading || !s) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = ("<div class=\"wrap\"><div class=\"what\"><span class=\"deal\">" + `${chip(s)}` + "</span><div><b>" + `${esc(dayWord(d.date))}` + " " + `${esc(time12(s.time))}` + " · " + `${esc(dealLine(deal, s.discount))}` + " · " + `${left(s.left)}` + `${tierLeft(s)}` + "</b><span>" + `${esc(v.name)}` + "</span></div><b class=\"bar-short\">" + i18n.phrase("%@% off · %@", true, `${s.discount}`, `${esc(time12(s.time))}`) + "</b></div><button type=\"button\" class=\"btn line viewall\" data-to=\"pl-forecast\" data-ev=\"times\">" + i18n.phrase("View all", true) + "</button><a class=\"btn\" href=\"" + `${href(d.date, s)}` + "\" data-ev=\"book\">" + `${i18n.ui("Book")}` + "</a></div>");
    bar.querySelector("[data-to]").onclick = () => scrollTo("pl-forecast");
  }




  // Bar height is the percent off and nothing else, on one fixed scale for every day and place: 60% or more is full height
  // (owner, 30 Nov 2026, same as the app's "Best times to go": "it shows one level for one percent then drops level for the
  // same percent thats confusing"). App sizes: 22 pt at 0%, 72 pt at 60%+; here as a percent of the chart's height.
  const barH = (pct) => Math.round(((22 + 50 * Math.min(Math.max(+pct || 0, 0), 60) / 60) / 72) * 100);
  function drawFc() {
    const el = $("#pl-fc"); if (!el) return;
    // No diners picker here (owner, 30 Nov 2026: "remove the diner number from the web and the app please in the best times to
    // go thing"): the times and percents show for the default party; the party size is chosen at booking.
    const ctrl = meals.length > 1 ? `<div class="pl-ctrl"><label>${ic("fork")}<select id="pl-meal" aria-label="${i18n.ui("Meal")}">${meals.map((m) => `<option value="${m}" ${m === F.meal ? "selected" : ""}>${i18n.ui(m[0].toUpperCase() + m.slice(1))}</option>`).join("")}</select></label></div>` : "";
    const bind = () => { const m = $("#pl-meal"); if (m) m.onchange = () => { F.meal = m.value; fetchAvail(); }; };
    if (F.loading) { el.innerHTML = ctrl + ("<p class=\"loading\">" + i18n.phrase("Checking tables…", true) + "</p>"); bind(); return; }
    const days = F.days || [];
    if (!days.some((d) => freeOf(d).length)) { el.innerHTML = ctrl + ("<div class=\"pnote\"><b>" + `${days.some(fullOf) ? i18n.phrase("Fully booked for %@ in the next %@ days.", true, `${esc(F.meal)}`, `${days.length || 8}`) : i18n.phrase("No %@ tables in the next %@ days.", true, `${esc(F.meal)}`, `${days.length || 8}`)}` + "</b> " + i18n.phrase("Try another meal.", true) + "</div>"); bind(); drawOffer(); drawBar(); return; }
    const day = days[F.di], all = slotsOf(day), fr = freeOf(day), sel = selSlot(), nx = nextAfter(day.date);   // A-58: from the shown day
    el.innerHTML = ctrl + (fr.length
      ? `<div class="bars">${all.map((s) => s.left > 0 ? `<button type="button" class="${sel && sel.time === s.time ? "on" : ""}" data-t="${s.time}" style="height:${barH(s.discount)}%" title="${esc(time12(s.time))}: ${s.discount}%" aria-label="${esc(time12(s.time))}, ${esc(dealLine(deal, s.discount))}"></button>` : ("<button type=\"button\" class=\"none\" disabled style=\"height:" + `${barH(s.discount)}` + "%\" title=\"" + i18n.phrase("%@: full", true, `${esc(time12(s.time))}`) + "\" aria-label=\"" + i18n.phrase("%@, full", true, `${esc(time12(s.time))}`) + "\"></button>")).join("")}</div>
         <div class="bar-x">${all.map((s) => `<span>${esc(time12(s.time).replace(/[AP]M$/, ""))}</span>`).join("")}</div>`
      : fullOf(day) ? ("<div class=\"pnote\"><b>" + i18n.phrase("Fully booked %@.", true, `${esc(dayNum(day.date))}`) + "</b>" + `${nx ? (" " + i18n.phrase("Next:", true) + " <b>" + `${esc(dayNum(nx.date))}` + "</b>.") : ""}` + "</div>")   // A-58
      : ("<div class=\"pnote\"><b>" + i18n.phrase("No deal times %@.", true, `${day.date === today ? i18n.phrase("today", true) : (i18n.language === "en" ? "on " : "") + esc(dayWord(day.date))}`) + "</b>" + `${nx ? (" " + i18n.phrase("The next one is", true) + " <b>" + `${esc(dayWord(nx.date))}` + " " + `${esc(time12(freeOf(nx)[0].time))}` + "</b>.") : ""}` + "</div>"))
      + ("<div class=\"pl-days\">" + `${days.map((d, i) => { const p = pctOf(d); return `<button type="button" class="${i === F.di ? "on" : ""}" data-di="${i}">${esc(dayWord(d.date))}<span>${p ? p + "%" : fullOf(d) ? i18n.phrase("Full", true) : "—"}</span></button>`; }).join("")}` + "</div>\n      " + `${fr.length ? `<div class="pl-slots">${all.map((s) => s.left > 0
        ? `<div class="pl-slot${sel && sel.time === s.time ? " on" : ""}" data-t="${s.time}"><span class="deal">${chip(s)}</span><span><span class="tm">${esc(time12(s.time))}</span> <span class="left">· ${left(s.left)}${tierLeft(s)}</span></span><a class="btn line sm" href="${href(day.date, s)}" data-ev="book_time">${i18n.ui("Book")}</a></div>`
        : ("<div class=\"pl-slot full\"><span class=\"notyet\">" + i18n.phrase("Full", true) + "</span><span><span class=\"tm\">" + `${esc(time12(s.time))}` + "</span> <span class=\"left\">" + i18n.phrase("· no tables left", true) + "</span></span><span></span></div>")).join("")}</div>` : ""}` + "\n      <p class=\"fine\" style=\"margin-top:12px\">" + i18n.phrase("%@ Tables for 1 to %@. One small booking fee per booking holds your table; you see it before you pay.", true, `${rule ? i18n.phrase("The percent is %@. %@", true, `${esc(offWord(deal))}`, `${esc(rule)}`) : i18n.phrase("The percent is off food and drink.", true)}`, `${maxD}`) + "</p>");
    bind();
    el.querySelectorAll("[data-di]").forEach((b) => (b.onclick = () => { F.di = +b.dataset.di; F.sel = null; drawFc(); }));
    el.querySelectorAll("[data-t]").forEach((b) => (b.onclick = (e) => { if (e.target.closest("a")) return; F.sel = b.dataset.t; drawFc(); }));
    drawOffer(); drawBar();
  }
  // A-59: the first load also asks the meals the weekly plan doesn't have (one-day windows, Fill tables now); a meal
  // with any times (free or full) joins the picker. It opens first when the link asked for it, or when the usual meal has no table.
  let probed = false;
  async function fetchAvail() {
    F.loading = true; F.sel = null; drawFc(); drawOffer(); drawBar();
    const get = (m) => loadAvail([v.id], m, F.diners).then((r) => (r[v.id] || {}).days || []).catch(() => []);
    const extra = probed ? [] : ["breakfast", "lunch", "dinner"].filter((m) => !meals.includes(m)); probed = true;
    const [days, ...more] = await Promise.all([get(F.meal), ...extra.map(get)]);
    F.days = days;
    const has = (ds) => ds.some((d) => freeOf(d).length);
    extra.forEach((m, i) => { if (more[i].some((d) => slotsOf(d).length)) meals.push(m); });   // full days count: they show Full
    meals.sort((a, b) => ["breakfast", "lunch", "dinner"].indexOf(a) - ["breakfast", "lunch", "dinner"].indexOf(b));
    const k = extra.findIndex((m, i) => has(more[i]) && (m === q.meal || !has(days)));
    if (k >= 0) { F.meal = extra[k]; F.days = more[k]; }
    F.loading = false; F.di = pick(); drawFc();
  }
  await fetchAvail();
}

// The full-screen photo viewer (the old photo dialog's logic: previous / next, wraps round, close), in its own layer.
export function photoDialog(photos, start, name = "") {
  if (!photos.length) return;
  let i = Math.min(start, photos.length - 1);
  const d = document.createElement("div"); d.className = "pv pl-pop"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", i18n.phrase("Photos of %@", false, `${name}`));
  const close = () => { document.removeEventListener("keydown", key); d.remove(); };
  const key = (e) => { if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") { i = (i - 1 + photos.length) % photos.length; draw(); } else if (e.key === "ArrowRight") { i = (i + 1) % photos.length; draw(); } };
  const draw = () => { d.innerHTML = ("<div class=\"pv-top\"><span class=\"pv-count\"><b>" + `${i + 1}` + "</b> " + i18n.phrase("of %@", true, `${photos.length}`) + "</span><span class=\"pv-name\">" + `${esc(name)}` + "</span><button type=\"button\" class=\"pv-x\" id=\"ph-x\" aria-label=\"" + i18n.phrase("Close photos", true) + "\">&#10005;</button></div>\n    <div class=\"pv-stage\"><button type=\"button\" class=\"pv-arrow\" id=\"ph-p\" aria-label=\"" + i18n.phrase("Previous photo", true) + "\">&#8249;</button><div class=\"pv-img\"><img src=\"" + `${esc(photos[i])}` + "\" alt=\"\"></div><button type=\"button\" class=\"pv-arrow\" id=\"ph-n\" aria-label=\"" + i18n.phrase("Next photo", true) + "\">&#8250;</button></div>\n    <div class=\"pv-strip\">" + `${photos.map((p, k) => ("<button type=\"button\" class=\"" + `${k === i ? "on" : ""}` + "\" data-k=\"" + `${k}` + "\" aria-label=\"" + i18n.phrase("Photo %@", true, `${k + 1}`) + "\"><img src=\"" + `${esc(p)}` + "\" alt=\"\" loading=\"lazy\"></button>")).join("")}` + "</div><p class=\"pv-fine\">" + i18n.phrase("Photos come from the restaurant.", true) + "</p>");
    d.querySelector("#ph-p").onclick = () => { i = (i - 1 + photos.length) % photos.length; draw(); };
    d.querySelector("#ph-n").onclick = () => { i = (i + 1) % photos.length; draw(); };
    d.querySelector("#ph-x").onclick = close;
    d.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => { i = +b.dataset.k; draw(); })); };
  document.addEventListener("keydown", key); draw(); document.body.appendChild(d);
}
