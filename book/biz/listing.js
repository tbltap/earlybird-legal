import { menuContext, menuPrice, menuFields, editablePrice, readPrice } from "../locale.js?v=global37";
import { menuFromCsv } from "../menuImport.js?v=global37";
// owner-guest-photos-01: this browser's device id, sent with api.place_guest_photos like the site's other device calls
import { deviceId } from "../core.js?v=global37";
import i18n from "../language.js?v=global37";
// errfirst-web-01: errors that need another step first say which, with a button to it (biz.js errNote)
// Early Bird for restaurants: the listing setup (deal, page, photos, menu, the fair-deal promise and sending), and the portal
// screens for the page, menu, deals, schedule and pause.
// Split verbatim out of biz.js (29 Nov 2026), then re-skinned by W8 (assets/css/listing.css). Logic, server calls and wording unchanged;
// the deals, schedule and pause screens only use functions that already exist (deal_day, deal_one_day, set_deal_status, venue_deal).
import { errText, note, busyForm, fname, prepareImage, upload, page as bizPage, back, myClaims, claimFor, itemPickHtml, readPick, viewVenue, ERRS, errNote } from "./biz.js?v=global37";
// PM 29 Nov: when the portal frame exists, frame() draws the full page itself (no old owner header), like the portal screens.
const PORTAL_DRAWN = Symbol("portal-drawn");
const page = (inner) => (inner === PORTAL_DRAWN ? undefined : bizPage(inner));
import { DOC_KINDS, docsHtml, wireDocUpload, termsGate, withTerms, pinSheet, termsHref } from "./onboarding.js?v=global37";
import { abroadOn, timezoneSheet } from "./timezone.js?v=global37";   // signup-abroad01
import * as Portal from "./portal.js?v=global37";
const EB = window.EB;
const { CFG, Auth, rpc, esc, ic, showPage, toast, go, navigate, setTitle, friendly, viewSignIn, time12 } = EB;

// The layout file loads once, the first time one of these screens draws.
const ensureCss = () => {
  if (document.getElementById("css-listing")) return;
  const l = document.createElement("link"); l.id = "css-listing"; l.rel = "stylesheet"; l.href = "/assets/css/listing.css?v=20261220bls1"; document.head.appendChild(l);
};
ensureCss();

const DAYS = i18n.weekdays("long");
const DAY1 = i18n.weekdays("narrow");
const MEALS = { breakfast: i18n.tr("Breakfast"), lunch: i18n.tr("Lunch"), dinner: i18n.tr("Dinner") };
const TIMES = Array.from({ length: 72 }, (_, i) => { const m = 6 * 60 + i * 15; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; });
// resto-preview-29: the steps a set-up checklist row can open on their own, and their titles
const FOCUS = { page: i18n.phrase("Photos and menu", false), menu: i18n.phrase("Photos and menu", false), deal: i18n.phrase("Your offer", false) };
const hv = (id, tab, extra = "") => `#/biz/v/${esc(id)}${tab ? `?tab=${tab}` : ""}${extra}`;

/* ───────────────────────────── the frame: the portal's own (W7) when it exists, else a small one ───────────────────────────── */
const PORTAL_NAV = [["page", i18n.phrase("Page", false)], ["menu", i18n.phrase("Menu", false)], ["deals", i18n.phrase("Offers", false)], ["schedule", i18n.phrase("Schedule", false)]];
function frame(venue, active, title, body, opts = {}) {
  const inner = `<div class="lp">${body}</div>`;
  if (typeof Portal.showPortal === "function") { Portal.showPortal(venue, active, title, inner, opts); return PORTAL_DRAWN; }
  if (typeof Portal.portalShell === "function") return Portal.portalShell(venue, active, title, inner, opts);
  return `${back("#/biz", i18n.phrase("Your restaurants", false))}<div class="lp"><div class="lp-title"><h1>${esc(title)}</h1><span class="lp-sub">${esc(venue.name || "")}</span></div>
    <nav class="lp-nav" aria-label="${i18n.ui("Your restaurant")}">${[["bookings", i18n.phrase("Bookings", false)], ["guests", i18n.phrase("Guests", false)], ["offers", i18n.phrase("Rewards for guests", false)], ...(window.EB_FEATURES?.billing ? [["billing", i18n.phrase("Billing", false)]] : [])].map(([k, l]) => `<a href="${hv(venue.id, k)}">${l}</a>`).join("")}${PORTAL_NAV.map(([k, l]) => `<a href="${hv(venue.id, k)}" class="${k === active ? "on" : ""}" ${k === active ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav>${body}</div>`;
}
// Already inside this restaurant's portal: the router has put the skeleton in place, so the frame stays (owner, 30 Nov
// 2026: no blank page between screens). Otherwise the plain loading page, as before.
const loadingPage = (venueId, text) => { if (document.querySelector("#app > .pt-app")?.dataset.vid !== String(venueId)) page(`<div class="lp"><p class="loading">${esc(text)}</p></div>`); };
const bar = (left, right) => `<div class="lp-fh">${left || "<span></span>"}<div class="btnrow" style="margin:0">${right || ""}</div></div>`;
const fail = (venueId, e) => page(`${back("#/biz", i18n.phrase("Your restaurants", false))}<div class="lp">${errNote(e)}</div>`);
const tile = (k, v, d) => `<div class="lp-tile"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div>${d ? `<div class="d">${esc(d)}</div>` : ""}</div>`;
const dayLabel = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString(i18n.locale, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const isoDay = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// live-web-01: the badge trusts the server's live (approved + live incentive + live restaurant); approved but not live = Paused.
const venueOf = (venueId, ls, prof) => ({ id: venueId, name: ls?.venue_name || prof?.name || "", live: !!ls?.live, paused: !ls?.live && ls?.status === "approved" });

/* ───────────────────────────── the restaurant's set-up (and the portal screens) ───────────────────────────── */
export async function viewSetup(venueId, q) {
  const t = q.tab;
  if (t === "page") return viewPageTab(venueId, q);
  if (t === "menu") return viewMenuTab(venueId, q);
  if (t === "deals") return viewDealsTab(venueId, q);
  if (t === "deal") return viewDealTab(venueId, q);
  if (t === "schedule") return viewScheduleTab(venueId, q);
  if (t === "pause") return viewPauseTab(venueId, q);
  setTitle(i18n.phrase("Set up your listing", false));
  loadingPage(venueId, i18n.phrase("Loading your restaurant…", false));
  let ls, prof, claims, needCard, lbVd;   // live-bookable-01: lbVd = venue_deal, for the tick
  try { [ls, prof, claims, needCard, lbVd] = await Promise.all([rpc("listing_status", { p_venue: venueId }), rpc("venue_profile", { p_venue: venueId }), myClaims(), Portal.cardRule(venueId), rpc("venue_deal", { p_venue: venueId }).catch(() => null)]); }
  catch (e) { return page(`${back("#/biz", i18n.phrase("Your restaurants", false))}<div class="lp">${errNote(e)}</div>`); }
  const claim = claimFor(claims, venueId) || {}, abroad = await abroadOn();   // web-abroadwords34
  // terms-at-deal-01: the listing never asks for the Terms (they come with the deal: Send, Save and the deal setup).
  // resto-preview-29 (owner 18 Dec: listing is free): no "A card on file for billing" row or step while the server's card rule is off (biz-card-rule-01)
  ls.checklist = (ls.checklist || []).filter((c) => c.key !== "terms" && (c.key !== "card" || needCard));
  // offer-grid-04: keepWords = an approved restaurant's details editor saves its own conditions
  const S = { setup: normSetup(ls.setup), dirty: false, keepWords: ls.status === "approved" };
  // A new restaurant can set everything up while its claim waits for the document (0153): don't show it as verified yet.
  if (claim.status === "pending") ls.checklist = (ls.checklist || []).map((c) => (c.key === "verified" ? { ...c, done: false } : c));
  // H12: ownership shows once. "Verified as the restaurant" and "Ownership document checked" were two rows for one step
  // (the document): one row, done when both are, in the verified row's place. US spelling in owner text ("honor").
  {
    const cl = ls.checklist || [], ver = cl.find((c) => c.key === "verified"), doc = cl.find((c) => c.key === "document");
    if (ver && doc) {
      const own = { key: "document", title: doc.title || i18n.phrase("Ownership document checked", false), done: !!(ver.done && doc.done) };   // the server's own words
      ls.checklist = cl.filter((c) => c !== doc).map((c) => (c === ver ? own : c));
    }
    ls.checklist = (ls.checklist || []).map((c) => ({ ...c, title: String(c.title || "").replace(/\bhonour/g, "honor").replace(/\bHonour/g, "Honor") }));
  }
  const done = Object.fromEntries((ls.checklist || []).map((c) => [c.key, c.done]));
  done.verified = done.document;
  const live = ls.live || ls.status === "approved";
  const hero = (cls, icon, h, p) => `<div class="lp-hero ${cls}"><span class="dot">${ic(icon)}</span><div><h2>${esc(h)}</h2><p id="lp-hero-p" aria-live="polite">${esc(p)}</p></div></div>`;
  const statusLine = ls.status === "submitted" ? hero("", "clock", i18n.phrase("We're checking your listing", false), ls.checking?.message || i18n.phrase("We're checking your listing now.", false))
      + (cardOpen(ls) && window.EB_FEATURES?.billing ? ("<p class=\"small\">" + `${/\bcard\b/i.test(ls.checking?.message || "") ? "" : ""}` + "<a class=\"link\" href=\"" + `${hv(venueId, "billing")}` + "\">" + i18n.phrase("See billing", true) + "</a></p>") : "")
    : ls.status === "sent_back" ? hero("back", "info", i18n.phrase("Early Bird asked for a change", false), i18n.phrase("Early Bird asked for a change: %@", false, `${ls.note || i18n.phrase("see below.", true)}`))
    : live && !ls.live && ls.held_by_early_bird ? hero("back", "info", i18n.phrase("Your listing is paused", false), i18n.phrase("Early Bird has paused this restaurant, so its offer can't be turned back on here. Contact Early Bird if you have questions.", false)) + `<p><a class="btn line sm" href="/support.html">${i18n.phrase("Contact Early Bird", true)}</a></p>`   // web-ownersteps31
    : live && !ls.live ? hero("back", "info", i18n.phrase("Your listing is paused", false), i18n.phrase("Guests can't see or book your tables right now.", false))   // live-web-01
      + (cardOpen(ls) && window.EB_FEATURES?.billing ? ("<p class=\"small\">" + i18n.phrase("Guests can't book until you add a card.", true) + " <a class=\"link\" href=\"" + `${hv(venueId, "billing")}` + "\">" + `${i18n.ui("Add a card")}` + "</a></p>") : "")
    : live && cardOpen(ls) && window.EB_FEATURES?.billing ? hero("back", "info", i18n.phrase("Add a card to take bookings", false), i18n.phrase("Your listing is ready, but guests can't book until there's a card on file.", false))   // w-biz-15
      + `<p class="small"><a class="link" href="${hv(venueId, "billing")}">${i18n.ui("Add a card")}</a></p>`
    : live && !(prof?.photos || []).length ? hero("back", "info", i18n.phrase("Your listing is live, but guests can't see it yet", false), i18n.phrase("Add a photo below. Guests can't see your restaurant until it has photos.", false))   // venue-setup-fixes-01
    : live && ls.live && !bookOk(lbVd) ? `<div class="lp-hero back"><span class="dot">${ic("info")}</span><div><h2>${almostLive()}</h2><p id="lp-hero-p" aria-live="polite">${i18n.phrase("Guests can't book you in Early Bird yet", true)}</p></div></div>`   // live-bookable-01
    : live ? hero("live", "check", i18n.phrase("Your listing is live", false), i18n.phrase("Your listing is live for diners. Changes to days, times and tables apply at once.", false)) : "";
  const secHtml = (key, n, title, body, open) => `<details class="lp-sec" id="s-${key}" ${open ? "open" : ""}><summary><span class="n ${done[key] ? "ok" : ""}">${done[key] ? ic("check") : n}</span><b>${title}</b></summary><div class="body">${body}</div></details>`;
  const firstOpen = (ls.checklist || []).find((c) => !c.done)?.key;
  // H2-3: the server's 'card' row (0493) is step 2, in the pricing card's place: one card step, ticked when billing is on.
  const cardStep = (ls.checklist || []).find((c) => c.key === "card");
  // H3-2: the numbered cards follow the server's checklist order and count 1, 2, 3… without gaps; a done row shows a tick in
  // place of its number. The menu has no checklist row: it comes right after the page. No card row (an older server): the
  // unnumbered pricing card sits after the first step, as before.
  const rowAt = (k) => { const i = (ls.checklist || []).findIndex((c) => c.key === k); return i < 0 ? 999 : i; };
  const steps = [
    [rowAt("document"), (n) => secHtml("document", n, i18n.phrase("Show that you run it", false), verifiedHtml(claim, ls, abroad), firstOpen === "verified" || (firstOpen === "document"))],
    ...(cardStep ? [[rowAt("card"), (n) => secHtml("card", n, esc(cardStep.title || i18n.phrase("Listing is free", false)), ("<p class=\"small\">" + i18n.phrase("%@ Listing is free: no fees and no monthly plan.", true, `${done.card ? i18n.phrase("Your card is on file.", true) : i18n.phrase("Add a card, so guests can book.", true)}`) + "</p>" + `${window.EB_FEATURES?.billing ? `<div class="btnrow"><a class="btn ${done.card ? "line" : ""}" href="${hv(venueId, "billing")}">${done.card ? i18n.phrase("See billing", true) : i18n.ui("Add a card")}</a></div>` : ""}`), firstOpen === "card")]] : []),
    [rowAt("deal"), (n) => secHtml("deal", n, i18n.phrase("Your offer", false), dealHtml(S.setup, ls), firstOpen === "deal" || q.open === "deal")],
    [rowAt("page"), (n) => secHtml("page", n, i18n.phrase("Your page: photos and description", false), `<div id="pt-photos-slot"></div>${pageHtml(prof)}${hoursCardHtml()}`, firstOpen === "page")],
    [rowAt("page") + 0.5, (n) => menuSection(n)],
    [Math.min(rowAt("pledge"), rowAt("review")), (n) => secHtml("pledge", n, i18n.phrase("Agree and send", false), sendHtml(ls, venueId), firstOpen === "pledge" || firstOpen === "review")],
  ].sort((a, b) => a[0] - b[0]);
  const pricingCard = cardStep ? "" : ("<div class=\"lp-card\"><h3>" + i18n.phrase("Listing is free", true) + "</h3><p class=\"small\">" + i18n.phrase("No fees, no card, no monthly plan. Guests pay Early Bird a small fee for the voucher.", true) + "</p></div>");
  if (pricingCard) { const first = steps[0][1]; steps[0][1] = (n) => first(n) + pricingCard; }
  // pill-web-01 (owner 7 Dec 2026): each checklist pill opens the step where it gets done, open or done.
  const pillStep = (k) => ({ verified: "document", document: "document", card: cardStep ? "card" : null, deal: "deal", page: "page",
    menu: "menu", pledge: "pledge", review: "pledge", live: cardStep && !done.card ? "card" : "pledge" })[k] || null;
  // first-incentive-web-02: right after the first incentive is saved, say what's next, with a button to that step.
  const nextKey = pillStep(firstOpen), nextTitle = { document: i18n.phrase("Show that you run it", false), card: i18n.phrase("Billing", false), deal: i18n.phrase("Your offer", false), page: i18n.phrase("Your page", false), menu: i18n.phrase("Your menu", false), pledge: i18n.phrase("Agree and send", false) }[nextKey];
  const savedBox = q.saved && ls.status !== "submitted" && done.deal && nextKey && nextTitle ? ("<div class=\"msg ok\" role=\"status\"><b>" + i18n.phrase("Your offer is saved.", true) + "</b> " + `${nextKey === "pledge" ? i18n.phrase("Last step: agree to honor it and send it.", true) : i18n.phrase("Next: %@.", true, `${esc(nextTitle)}`)}` + "<div class=\"btnrow\"><a class=\"btn sm\" href=\"#/biz/v/" + `${esc(venueId)}` + "?open=" + `${nextKey}` + "\" data-errstep=\"" + `${nextKey}` + "\">" + `${nextKey === "pledge" ? i18n.phrase("Agree and send", true) : i18n.phrase("Go to %@", true, `${esc(nextTitle)}`)}` + "</a></div></div>") : "";
  const body = `${statusLine}${savedBox}
    <ol class="lp-check">${(ls.checklist || []).map((c) => { const g = pillStep(c.key); return `<li class="${c.done ? "ok" : ""}"${g ? ` role="button" tabindex="0" data-go="s-${g}" style="cursor:pointer"` : ""}>${c.done ? ic("check") : "<i></i>"}<span>${esc(c.title)}</span></li>`; }).join("")}</ol>
    ${steps.map(([, html], i) => html(i + 1)).join("")}
    ${live ? ("<p class=\"center\" style=\"margin-top:20px\"><a class=\"btn line\" href=\"#/r/id:" + `${esc(venueId)}` + "\">" + i18n.phrase("See your page as diners do", true) + "</a></p>") : ""}`;
  if (live) page(frame(venueOf(venueId, ls, prof), "page", i18n.phrase("Set up your listing", false), body));
  // resto-preview-29 (sim run 18 Dec): while setting up, a row on the checklist (#/biz/ready) opens ONE step here, in the
  // set-up look, with Back and Done to the checklist. No pills, no other numbered boxes, no billing, no Send (that is the
  // commitment page). The other sections stay in the page, hidden, so their wiring is untouched.
  else if (FOCUS[q.open]) page(`<div class="lp-fbar">${back(`#/biz/ready/${encodeURIComponent(venueId)}`, i18n.phrase("Back to your checklist", false))}<h1>${esc(FOCUS[q.open])}</h1></div>
    <div class="lp lp-focus f-${esc(q.open)}"><p class="lp-sub">${esc(ls.venue_name || prof.name)}</p>${body}
    <a class="btn lg block lp-done" href="#/biz/ready/${encodeURIComponent(venueId)}">${i18n.ui("Done")}</a></div>`);
  else page(`${back("#/biz", i18n.phrase("Your restaurants", false))}<div class="lp"><div class="lp-title"><div><h1>${esc(ls.venue_name || prof.name)}</h1><p class="lp-sub">${esc(prof.address || "")}</p></div></div>${body}</div>`);
  wireDocUpload(claim, () => viewVenue(venueId, q));
  wireDeal(venueId, S, ls);
  wirePage(venueId, prof, () => viewVenue(venueId, q));
  wireMenu(venueId, { edit: true, photo: true, from: FOCUS[q.open] ? q.open : "1" });   // od-137: add and edit dishes here before going live · web-menuphoto60: from = where "Add from a photo" comes back to
  wireHours(venueId);
  photosCard(venueId, null, "#s-menu");
  document.querySelectorAll(".lp-check li[data-go]").forEach((li) => {   // pill-web-01
    const d = document.getElementById(li.dataset.go);
    if (!d) { li.removeAttribute("role"); li.removeAttribute("tabindex"); li.style.cursor = ""; return; }
    const go = () => { d.open = true; d.style.scrollMarginTop = "72px"; d.scrollIntoView({ behavior: "smooth", block: "start" }); d.querySelector("summary")?.focus({ preventScroll: true }); };
    li.onclick = go;
    li.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
  });
  if (q.open) {   // errfirst-web-01: a "do this first" button lands here with the step open
    const d = document.getElementById(`s-${q.open}`);
    if (d) { d.open = true; d.style.scrollMarginTop = "72px"; requestAnimationFrame(() => d.scrollIntoView({ block: "start" })); }
    if (FOCUS[q.open] && !live) { const m = document.getElementById("s-menu"); if (m && (q.open === "page" || q.open === "menu")) m.open = true; window.scrollTo(0, 0); }   // resto-preview-29
  }
  wireSend(venueId, S, ls, () => viewVenue(venueId, q));
  // H5: no map pin yet (the address didn't place on the map): the owner puts it on their door here, no wait for Early Bird.
  const tzU = document.getElementById("p-tzus"); if (tzU) rpc("venue_timezone", { p_venue: venueId }).then((z) => { if (z && !z.timezone) tzU.hidden = false; }, () => {});   // web-ownersteps32: shown only when the server says it is not known
  const tzB = document.getElementById("p-tz"); if (tzB) tzB.onclick = async () => { if (await timezoneSheet(venueId)) viewVenue(venueId, q); };   // signup-abroad01
  const pinB = document.getElementById("p-pin");
  if (pinB) pinB.onclick = async () => { if (await pinSheet(venueId, prof.address || "")) viewVenue(venueId, q); };
  // H14: while it's being checked, look again every 15 seconds for the first 3 minutes, then every minute up to 15 minutes,
  // then every 3 minutes while the page is open. A new message shows in place; a new state redraws the page (so "Add a
  // card" appears when checking.reason is card_needed).
  if (ls.status === "submitted" && ls.checking?.state === "checking") {
    const t0 = Date.now(); let t = null, gone = false;
    const wait = () => { const age = Date.now() - t0; return age < 180000 ? 15000 : age < 900000 ? 60000 : 180000; };
    const look = async () => {
      if (gone) return;
      const s2 = await rpc("listing_status", { p_venue: venueId }).catch(() => null);
      if (gone) return;
      if (s2 && (s2.status !== ls.status || s2.checking?.state !== ls.checking?.state || s2.checking?.reason !== ls.checking?.reason)) { gone = true; return viewVenue(venueId, q); }
      const m = s2?.checking?.message;
      if (m && m !== ls.checking?.message) {
        ls.checking = { ...ls.checking, message: m };
        const hp = document.getElementById("lp-hero-p"); if (hp) hp.textContent = m;
        const sp = document.getElementById("p-checking"); if (sp) sp.textContent = m;
      }
      t = setTimeout(look, wait());
    };
    t = setTimeout(look, wait());
    EB.setCleanup(() => { gone = true; clearTimeout(t); });
  }
}

// Every listing needs an ownership document that checks out before it goes live (0153), even after a phone match.
function verifiedHtml(c, ls, abroad) {
  if (ls.document_checked) return ("<p class=\"small okt\">" + i18n.phrase("%@ Your ownership document checked out. Thank you.", true, `${ic("check")}`) + "</p>");
  const how = c.method === "phone_match" ? (i18n.phrase("You're verified with the restaurant's phone number, so you can set everything up now.", false) + " ") : "";
  return ("<p class=\"small\">" + i18n.phrase("%@Before it goes live we need one document: a photo of %@.", true, `${how}`, `${DOC_KINDS}`) + (abroad ? " " + i18n.phrase("Outside the US? Send your country's version of one of these.", true) : "") + "</p>" + `${docsHtml({ ...c, status: "pending" })}`);
}

/* ── the deal: days, a window per meal with its tables, closed days, what each diner orders, conditions ── */
function normSetup(s) {
  s = s || {};
  return { meals: (s.meals || []).map((m) => ({ meal: m.meal || "dinner", start: (m.start || "17:00").slice(0, 5), end: (m.end || "18:30").slice(0, 5), weekdays: [...(m.weekdays || [])], tables: m.tables || 2 })),
    closed_days: [...(s.closed_days || [])], requirements: (s.requirements || []).map((r) => ({ label: r.label || "", per_person: r.per_person || 1, counts_as: [...(r.counts_as || [])], excludes: [...(r.excludes || [])] })),
    conditions: [...(s.conditions || [])] };
}
const timeOpts = (sel) => TIMES.map((t) => `<option value="${t}" ${t === sel ? "selected" : ""}>${time12(t)}</option>`).join("");
function mealRow(m, i) {
  return ("<div class=\"dealrow\" data-i=\"" + `${i}` + "\">\n    <div class=\"dealtop\"><select class=\"d-meal\" aria-label=\"" + `${i18n.ui("Meal")}` + "\">" + `${Object.entries(MEALS).map(([k, l]) => `<option value="${k}" ${k === m.meal ? "selected" : ""}>${esc(l)}</option>`).join("")}` + "</select>\n      <button class=\"linkbtn d-rm\" type=\"button\" aria-label=\"" + i18n.phrase("Remove this time window", true) + "\">" + `${i18n.ui("Remove")}` + "</button></div>\n    <div class=\"dealgrid\"><label>" + `${i18n.ui("From")}` + "<select class=\"d-start\">" + `${timeOpts(m.start)}` + "</select></label><label>" + i18n.phrase("Offer ends", true) + "<select class=\"d-end\">" + `${timeOpts(m.end)}` + "</select></label>\n      <label>" + i18n.phrase("Tables", true) + "<input class=\"d-tables\" type=\"number\" min=\"1\" max=\"50\" inputmode=\"numeric\" value=\"" + `${m.tables}` + "\"></label></div>\n    <div class=\"daychips\" role=\"group\" aria-label=\"" + `${i18n.ui("Days")}` + "\">" + `${DAY1.map((d, k) => `<button type="button" class="daychip ${m.weekdays.includes(k) ? "on" : ""}" data-k="${k}" aria-pressed="${m.weekdays.includes(k)}" aria-label="${DAYS[k]}">${d}</button>`).join("")}` + "</div>\n    <p class=\"small muted d-sum\"></p></div>");
}
// The offer (0265 + 0275, owner 23 Nov 2026): up to two full-price items per diner, a drink and/or one of side, starter or
// dessert, one of each; the standard three conditions; up to 5 tables a window. As the iOS deal setup.
const STD_CONDITIONS = ["Arrive in your booked time and check in.", "Can't be combined with other deals."];
const ITEM_REQ = { drink: { label: "Drink", counts_as: ["Soft drinks", "Beer", "Wine", "Cocktails", "Coffee & tea"], excludes: ["Tap water"] },
  side: { label: "Side", counts_as: ["Sides"], excludes: [] }, starter: { label: "Starter", counts_as: [], excludes: [] }, dessert: { label: "Dessert", counts_as: [], excludes: [] } };
const itemKind = (label) => { const l = String(label || "").toLowerCase(); return /drink/.test(l) ? "drink" : /side/.test(l) ? "side" : /starter|app/.test(l) ? "starter" : /dessert/.test(l) ? "dessert" : null; };
const pickFromReqs = (reqs) => { const k = (reqs || []).map((r) => itemKind(r.label)); return { drink: k.includes("drink"), extra: k.find((x) => x && x !== "drink") || "" }; };
// keep a restaurant's own "counts as" / "doesn't count" lists for a kind it already had
const reqsFromPick = (it, old) => [it.drink && "drink", it.extra].filter(Boolean).map((k) => {
  const had = (old || []).find((r) => itemKind(r.label) === k);
  return had ? { label: had.label, per_person: 1, counts_as: [...(had.counts_as || [])], excludes: [...(had.excludes || [])] } : { ...ITEM_REQ[k], per_person: 1, counts_as: [...ITEM_REQ[k].counts_as], excludes: [...ITEM_REQ[k].excludes] };
});
// offer-min-10 (owner 19 Dec 2026: "lets allow deals as low at 10 percent for owners please"): 10-50, as iOS.
// reverse-happy-hour (owner, 3 Dec 2026): one percent picker for every-week and one-day tables (25-50, the server's
// listing_status.offer_discounts), and the scope choice: food only (drinks stay full price; new tables start here) or the
// whole bill. listing_status.scope (0616) says the current one.
const pctChoices = (ls) => (Array.isArray(ls?.offer_discounts) && ls.offer_discounts.length ? ls.offer_discounts : [10, 15, 20, 25, 30, 35, 40, 45, 50]).filter((n) => n >= 10 && n <= 50);
const pctSelect = (id, val, choices, first = "", label = i18n.phrase("Percent off", false)) => ("<label class=\"field\">" + `${label ? `<span>${label}</span>` : ""}` + "<select id=\"" + `${id}` + "\" aria-label=\"" + i18n.phrase("Percent off", true) + "\">" + `${first}` + `${choices.map((n) => ("<option value=\"" + `${n}` + "\" " + `${n === val ? "selected" : ""}` + ">" + i18n.phrase("%@% off", true, `${n}`) + "</option>")).join("")}` + "</select></label>");
const scopeSelect = (id, val, label = i18n.phrase("What it comes off", false)) => ("<label class=\"field\">" + `${label ? `<span>${label}</span>` : ""}` + "<select id=\"" + `${id}` + "\" aria-label=\"" + i18n.phrase("What it comes off", true) + "\" style=\"min-width:8.5em\"><option value=\"food\" " + `${val !== "bill" ? "selected" : ""}` + ">" + i18n.phrase("Food only", true) + "</option><option value=\"bill\" " + `${val === "bill" ? "selected" : ""}` + ">" + i18n.phrase("Whole bill", true) + "</option></select></label>");
// food-and-drink-web-01 (owner, 8 Dec 2026): every incentive is on food and drink; no Food only / whole bill choice.
const scopeWords = () => i18n.phrase("instant savings on food and drink", false);
const scopeHint = () => i18n.phrase("Guests get it as instant savings on food and drink.", false);
// a live listing changes its scope the way the "What does the percent come off?" card does (save_deal_coverage, no new
// promise needed); a listing that isn't live yet sends it in the setup (quick_deal "scope")
async function saveScope(venueId, scope) {
  const vd = await rpc("venue_deal", { p_venue: venueId });
  const t = (vd?.off_types || []).filter((x) => x !== "drinks");
  if (scope === "food") t.push("drinks");
  return rpc("save_deal_coverage", { p_venue: venueId, p_off_types: t.sort(), p_off_items: vd?.off_items || [] });
}
// simp-web-biz-01 (simp-43): the "what each diner orders at full price" rule is hidden; its picker stays in the page,
// hidden, so Save sends the saved requirements exactly as before
function dealEditorHtml(s, ls) {
  return ("<p class=\"small\">" + i18n.phrase("Choose when you'd like early diners and how many tables you'll hold for them.", true) + " <b>" + i18n.phrase("Every open day needs at least one table.", true) + "</b> " + i18n.phrase("Diners pick a time every 30 minutes; once they're booked, the rest show as sold out.", true) + "</p>\n    <div id=\"d-meals\">" + `${s.meals.map(mealRow).join("")}` + "</div>\n    <button class=\"btn line\" type=\"button\" id=\"d-add\">" + i18n.phrase("Add a time window", true) + "</button>\n    <div class=\"field\">" + i18n.phrase("Closed on", true) + "<div class=\"daychips\" id=\"d-closed\" role=\"group\" aria-label=\"" + i18n.phrase("Closed days", true) + "\">" + `${DAY1.map((d, k) => ("<button type=\"button\" class=\"daychip closed " + `${s.closed_days.includes(k) ? "on" : ""}` + "\" data-k=\"" + `${k}` + "\" aria-pressed=\"" + `${s.closed_days.includes(k)}` + "\" aria-label=\"" + i18n.phrase("Closed on %@", true, `${DAYS[k]}`) + "\">" + `${d}` + "</button>")).join("")}` + "</div></div>\n    <p class=\"small\" id=\"d-days\"></p>\n    <h3 class=\"bizh3\">" + i18n.phrase("Percent off", true) + "</h3><div class=\"lp-grid\">" + `${pctSelect("d-pct", pctChoices(ls).includes(ls?.discount) ? ls.discount : 50, pctChoices(ls))}` + "</div>\n    <p class=\"small muted\">" + `${esc(scopeHint())}` + "</p>\n    <div style=\"display:none\"><div class=\"itempick\">" + `${itemPickHtml(pickFromReqs(s.requirements), "d")}` + "</div>\n    <div class=\"itimpact small\" id=\"d-impact\" aria-live=\"polite\"></div></div>\n    <h3 class=\"bizh3\">" + i18n.phrase("Conditions", true) + "</h3><ul class=\"small muted\">" + `${STD_CONDITIONS.map((c) => `<li>${esc(c.replace("other deals.", "other offers."))}</li>`).join("")}` + "</ul>\n    <div id=\"d-msg\"></div><button class=\"btn\" type=\"button\" id=\"d-save\">" + i18n.phrase("Save your tables", true) + "</button>");
}
function dealHtml(s, ls) {
  return ("<a class=\"btn\" href=\"#/biz/deal/" + `${esc(ls?.venue_id || "")}` + "\">" + `${s.meals.length ? i18n.phrase("Change your offer", true) : i18n.phrase("Set your offer", true)}` + "</a>\n    <p class=\"small muted\">" + i18n.phrase("Pick how much off, the days and the times you want to fill.", true) + "</p>\n    <details class=\"dealmanual\"><summary class=\"small\"><b>" + i18n.phrase("Or set the details yourself", true) + "</b></summary>" + `${dealEditorHtml(s, ls)}` + "</details>");
}
function readDeal(S) {
  const s = S.setup;
  s.meals = [...document.querySelectorAll("#d-meals .dealrow")].map((row) => ({ meal: row.querySelector(".d-meal").value, start: row.querySelector(".d-start").value, end: row.querySelector(".d-end").value,
    tables: Math.min(Math.max(parseInt(row.querySelector(".d-tables").value, 10) || 1, 1), 50), weekdays: [...row.querySelectorAll(".daychip.on")].map((b) => +b.dataset.k) }));
  s.closed_days = [...document.querySelectorAll("#d-closed .daychip.on")].map((b) => +b.dataset.k);
  const list = (v) => v.split(",").map((x) => x.trim()).filter(Boolean);
  if (document.getElementById("d-drink")) s.requirements = reqsFromPick(readPick("d"), S.reqsBefore ?? (S.reqsBefore = s.requirements));
  // offer-grid-04 (coordinator 24 Dec): a live restaurant keeps its own conditions (listing_status.setup), or the server asks for the promise again
  s.conditions = S.keepWords && (s.conditions || []).length ? s.conditions : STD_CONDITIONS.slice();
  const pe = document.getElementById("d-pct"); if (pe) s.discount = +pe.value;   // reverse-happy-hour
  return s;
}
// offer-ends-web-01 (owner 21 Dec 2026, "take the last table off"): the last table of an offer, as the server sells it (1256) and the app says it
// (OfferLastTable). Tables run every 30 minutes from the start; with the arrival switch on, none at the exact end. One time: that one.
const lastTable = (start, end, off) => { const n = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5), s = n(start), e = n(end); if (e <= s) return start;
  let l = s + Math.floor((e - s) / 30) * 30; if (off && l === e) l -= 30; return `${String(Math.floor(l / 60)).padStart(2, "0")}:${String(l % 60).padStart(2, "0")}`; };
function dealProblem(s) {
  if (!s.meals.length) return i18n.phrase("Add at least one time window.", false);
  if (s.meals.some((m) => !m.weekdays.length)) return i18n.phrase("Each time window needs at least one day.", false);
  if (s.meals.some((m) => m.end < m.start)) return i18n.phrase("The offer can't end before it starts.", false);
  const open = [0, 1, 2, 3, 4, 5, 6].filter((d) => !s.closed_days.includes(d));
  if (!open.length) return i18n.phrase("Open at least one day.", false);
  if (s.meals.some((m) => m.weekdays.some((d) => s.closed_days.includes(d)))) return i18n.phrase("A day marked closed can't also have tables.", false);
  const missing = open.filter((d) => !s.meals.some((m) => m.weekdays.includes(d))).map((d) => DAYS[d]);
  if (missing.length) return i18n.phrase("Add at least one table on %@, or mark %@ closed.", false, `${missing.join(" and ")}`, `${missing.length > 1 ? i18n.phrase("those days", true) : "it"}`);
  return null;
}
function wireDeal(venueId, S, ls) {
  const box = document.getElementById("d-meals"); if (!box) return;
  let cfgNow = null; rpc("config").then((c) => { cfgNow = c || {}; refresh(); }).catch(() => {});   // offer-ends-web-01: no last table line until the switch is known
  const refresh = () => {
    const s = readDeal(S);
    document.querySelectorAll("#d-meals .dealrow").forEach((row, i) => { const m = s.meals[i]; if (m) row.querySelector(".d-sum").textContent = i18n.phrase("%@ %@ between %@ and %@, %@.%@", false, `${m.tables}`, `${m.tables === 1 ? i18n.phrase("table", true) : i18n.phrase("tables", true)}`, `${time12(m.start)}`, `${time12(m.end)}`, `${m.weekdays.length === 7 ? i18n.phrase("every day", true) : m.weekdays.length ? m.weekdays.map((d) => DAYS[d].slice(0, 3)).join(", ") : i18n.phrase("no days chosen yet", true)}`, `${cfgNow && m.end >= m.start ? (" " + i18n.phrase("Last table %@.", true, `${time12(lastTable(m.start, m.end, cfgNow.arrive_by_window === true))}`)) : ""}`); });
    const p = dealProblem(s); document.getElementById("d-days").innerHTML = p ? `<span class="warn">${esc(p)}</span>` : ("<span class=\"okt\">" + i18n.phrase("%@Every open day has tables.", true, `${ic("check")}`) + "</span>");
  };
  const wireRows = () => {
    box.querySelectorAll(".daychip").forEach((b) => { b.onclick = () => { b.classList.toggle("on"); b.setAttribute("aria-pressed", b.classList.contains("on")); refresh(); }; });
    box.querySelectorAll("select,input").forEach((x) => { x.onchange = refresh; });
    box.querySelectorAll(".d-rm").forEach((b) => { b.onclick = () => { b.closest(".dealrow").remove(); refresh(); }; });
  };
  document.querySelectorAll("#d-closed .daychip").forEach((b) => { b.onclick = () => { b.classList.toggle("on"); b.setAttribute("aria-pressed", b.classList.contains("on")); refresh(); }; });
  document.getElementById("d-add").onclick = () => {
    readDeal(S); const used = new Set(S.setup.meals.flatMap((m) => m.weekdays));
    const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => !S.setup.closed_days.includes(d) && !used.has(d));
    box.insertAdjacentHTML("beforeend", mealRow({ meal: "dinner", start: "17:00", end: "18:30", tables: 10, weekdays: days.length ? days : [] }, box.children.length));
    wireRows(); refresh();
  };
  // the impact of the chosen items (api.offer_impact, 0275): against one drink, labelled an estimate
  let seq = 0;
  const impact = async () => {
    const it = readPick("d"), items = [it.drink && "drink", it.extra].filter(Boolean), box2 = document.getElementById("d-impact"), mine = ++seq;
    if (!box2) return;
    const r = await rpc("offer_impact", { p_venue: venueId, p_items: items.length ? items : null }).catch(() => null);
    if (mine !== seq || !r?.options?.length) { if (mine === seq) box2.innerHTML = ""; return; }
    const same = (o) => JSON.stringify([...(o.items || [])].sort()) === JSON.stringify([...items].sort());
    const o = r.options.find(same), base = r.options.find((x) => JSON.stringify(x.items) === '["drink"]');
    if (!o) { box2.innerHTML = ""; return; }
    const m = o.paid_per_month || {}, money0 = (n) => i18n.money(Math.round(n) * 100, "USD", true);
    const vs = base && o !== base ? (i18n.phrase("Compared with just a drink: %@, %@%@ per guest.", false, `${o.vs_one_item?.tables_pct ? i18n.phrase("about %@% %@ bookings", true, `${Math.abs(o.vs_one_item.tables_pct)}`, `${o.vs_one_item.tables_pct < 0 ? i18n.phrase("fewer", true) : ({"ar":"أكثر","bg":"повече","bn":"বেশি","ca":"més","cs":"více","da":"flere","de":"mehr","el":"περισσότερες","en":"more","es":"más","et":"rohkem","fa":"بیشتر","fi":"enemmän","fil":"mas marami","fr":"plus","gu":"વધુ","he":"יותר","hi":"ज़्यादा","hr":"više","hu":"több","id":"lebih banyak","it":"più","ja":"増","kn":"ಹೆಚ್ಚು","ko":"증가","lt":"daugiau","lv":"vairāk","ml":"കൂടുതൽ","mr":"जास्त","ms":"lebih banyak","nb":"flere","nl":"meer","pa":"ਵੱਧ","pl":"więcej","pt":"mais","ro":"mai multe","ru":"больше","sk":"viac","sl":"več","sr":"више","sv":"fler","sw":"zaidi","ta":"அதிகம்","te":"ఎక్కువ","th":"มากขึ้น","tr":"daha fazla","uk":"більше","ur":"زیادہ","vi":"nhiều hơn","zh-Hans":"增加","zh-Hant":"增加"}[i18n.language] || "more")}`) : i18n.phrase("about the same bookings", true)}`, `${(o.per_guest_paid - base.per_guest_paid) >= 0 ? "+" : "−"}`, `${money0(Math.abs(o.per_guest_paid - base.per_guest_paid))}`) + " ") : "";
    box2.innerHTML = ("<p><b>" + `${esc(o.label || "")}` + "</b>" + i18n.phrase(". %@Guests would pay you about %@ to %@ a month (likely %@).", true, `${vs}`, `${money0(m.low || 0)}`, `${money0(m.high || 0)}`, `${money0(m.likely || 0)}`) + "</p><p class=\"muted\">" + `${esc(r.assumption || i18n.phrase("An estimate, not a promise of bookings.", false))}` + "</p>");
  };
  ["d-drink", "d-extra"].forEach((id) => { const el = document.getElementById(id); if (el) el.onchange = impact; });
  wireRows(); refresh(); impact();
  document.getElementById("d-save").onclick = async (e) => {
    const s = readDeal(S), msg = document.getElementById("d-msg"), p = dealProblem(s);
    if (p) { msg.innerHTML = note(p); return; }
    const pledge = document.getElementById("p-ok")?.checked ? ls.pledge?.version : undefined;
    e.target.disabled = true;
    const sc = "bill", isLive = !!(ls.live || ls.status === "approved");
    try { await withTerms(venueId, () => rpc("quick_deal", { p_venue: venueId, p_setup: { ...s, ...(sc && !isLive ? { scope: sc } : {}), ...(pledge ? { pledge } : {}) } }));
      if (sc && isLive && ls.scope && sc !== ls.scope) { await saveScope(venueId, sc); ls.scope = sc; }
      msg.innerHTML = note(ls.live ? i18n.phrase("Saved. Diners see the change now.", false) : i18n.phrase("Saved.", false), "ok"); toast(i18n.phrase("Tables saved.", false)); }
    catch (err) { msg.innerHTML = errNote(err); }
    e.target.disabled = false;
  };
}
/* ── the "Add photos" card (Portal.photoState / photosCardHtml): filled in after the screen draws, never blocks it ── */
// Jump to an element, clear of the phone's sticky top bar (no animation).
const jumpTo = (el) => { el.scrollIntoView({ block: "start" }); const top = document.querySelector(".pt-mtop"); if (top && getComputedStyle(top).position !== "static") window.scrollBy(0, -(top.offsetHeight + 12)); };
// The page's photos on this screen: open the setup section if closed, then jump to them.
function toPhotos() {
  const ph = document.querySelector(".bizphotos"); if (!ph) return;
  const sec = ph.closest("details"); if (sec) sec.open = true;
  jumpTo(ph.closest(".lp-card") || ph);
}
// dishesHref: the Menu screen (a link); dishesSel: the setup page's menu section, opened in place.
async function photosCard(venueId, dishesHref, dishesSel) {
  const ps = await Portal.photoState(venueId);
  const el = document.getElementById("pt-photos-slot"); if (!el) return;
  el.outerHTML = Portal.photosCardHtml(ps, { dishes: dishesHref });
  document.querySelectorAll('.pt-photos button[data-photos="place"]').forEach((b) => { b.onclick = toPhotos; });
  document.querySelectorAll('.pt-photos button[data-photos="dishes"]').forEach((b) => { b.onclick = () => {
    const m = document.querySelector(dishesSel); if (!m) return; m.open = true; jumpTo(m); }; });
}

/* ── the page: description, contact, links, photos ── */
function pageFormHtml(p) {
  return ("<label class=\"field\"><span>" + `${i18n.ui("Description")}` + "</span><textarea id=\"pg-desc\" rows=\"4\" maxlength=\"4000\" placeholder=\"" + i18n.phrase("What you cook, the feel of the place, what to try first", true) + "\">" + `${esc(p.description)}` + "</textarea></label>\n    <div class=\"lp-grid\"><label class=\"field\"><span>" + i18n.phrase("Restaurant phone", true) + "</span><input id=\"pg-phone\" type=\"tel\" dir=\"ltr\" maxlength=\"32\" value=\"" + `${esc(p.phone)}` + "\"></label>\n      <label class=\"field\"><span>Instagram</span><input id=\"pg-ig\" maxlength=\"200\" placeholder=\"@yourrestaurant\" value=\"" + `${esc(p.instagram)}` + "\"></label></div>\n    <label class=\"field\"><span>" + i18n.phrase("Website", true) + "</span><input id=\"pg-web\" type=\"url\" maxlength=\"300\" placeholder=\"https://\" value=\"" + `${esc(p.website)}` + "\"></label>\n    " + `${"ordering_url" in p ? ("<label class=\"field\"><span>" + i18n.phrase("Online ordering link", true) + "</span><input id=\"pg-order\" type=\"url\" maxlength=\"300\" placeholder=\"https://\" value=\"" + `${esc(p.ordering_url)}` + "\"></label>") : ""}` + "\n    " + `${"reservation_url" in p ? ("<div class=\"lp-grid\"><label class=\"field\"><span>" + i18n.phrase("Reservations link", true) + "</span><input id=\"pg-resv\" type=\"url\" maxlength=\"300\" placeholder=\"https://\" value=\"" + `${esc(p.reservation_url)}` + "\"></label>\n      <label class=\"field\"><span>" + i18n.phrase("Reservations system", true) + "</span><input id=\"pg-rsys\" maxlength=\"60\" list=\"rsys\" placeholder=\"" + i18n.phrase("OpenTable, Resy…", true) + "\" value=\"" + `${esc(p.reservation_system)}` + "\"><datalist id=\"rsys\"><option>OpenTable</option><option>Resy</option><option>Tock</option><option>SevenRooms</option><option>Yelp</option><option>" + i18n.phrase("Our own website", true) + "</option></datalist></label></div>") : ""}` + "\n    <div id=\"pg-msg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"button\" id=\"pg-save\">" + i18n.phrase("Save your page", true) + "</button></div>");
}
export function photosHtml(p) {   // review-steps-01: exported for its Photos step
  const photos = p.photos || [];
  return ("<p class=\"small muted\">" + i18n.phrase("Up to %@: the dining room, the front, the food. Your first one becomes the cover; tap a photo to make it the cover.", true, `${p.max_photos || 12}`) + "</p>\n    <div class=\"bizphotos\">" + `${photos.map((ph) => ("<figure class=\"" + `${ph.is_cover ? "cover" : ""}` + "\"><button type=\"button\" class=\"ph-cover\" data-id=\"" + `${esc(ph.id)}` + "\" aria-label=\"" + i18n.phrase("Make this the cover", true) + "\"><img src=\"" + `${esc(ph.url)}` + "\" alt=\"\" loading=\"lazy\"></button>\n        " + `${ph.is_cover ? `<span class="bizpill ok">${i18n.ui("Cover")}</span>` : ""}` + `${ph.mine ? ("<button type=\"button\" class=\"ph-rm\" style=\"color:#14171f;box-shadow:0 1px 4px rgba(0,0,0,.3)\" data-id=\"" + `${esc(ph.id)}` + "\" aria-label=\"" + i18n.phrase("Remove this photo", true) + "\">" + `${ic("x")}` + "</button>") : ""}` + "</figure>")).join("")}` + "</div>\n    <label class=\"btn line bizupload\">" + `${ic("share")}` + `${i18n.ui("Add photos")}` + "<input type=\"file\" id=\"ph-file\" accept=\"image/jpeg,image/png,image/webp,image/*\" multiple hidden></label><div id=\"ph-msg\"></div>");
}
// (setup page section: the same two pieces, one after the other)
const pageHtml = (p) => `${pageFormHtml(p)}<h3 class="bizh3">${i18n.ui("Photos")}</h3>${photosHtml(p)}`;
function wirePage(venueId, p, after) {
  const save = document.getElementById("pg-save"); if (!save) return;
  save.onclick = async () => {
    const v = (id) => document.getElementById(id)?.value.trim(), msg = document.getElementById("pg-msg");
    save.disabled = true;
    try {
      await rpc("save_venue_profile", { p_venue: venueId, p_description: v("pg-desc") ?? null, p_phone: v("pg-phone") ?? null, p_website: v("pg-web") ?? null, p_instagram: v("pg-ig") ?? null,
        ...(document.getElementById("pg-order") ? { p_ordering_url: v("pg-order") } : {}), ...(document.getElementById("pg-resv") ? { p_reservation_url: v("pg-resv"), p_reservation_system: v("pg-rsys") } : {}) });
      // place-basics-web-03: Cuisine and Price are saved with the page (one set_place_basics, only what changed)
      if (await pbSave(venueId, msg)) { msg.innerHTML = note(i18n.phrase("Saved.", false), "ok"); toast(i18n.phrase("Page saved.", false)); }
    } catch (e) { msg.innerHTML = errNote(e); }
    save.disabled = false;
  };
  wirePhotos(venueId, after);
}
// review-steps-01: the photo cover, remove and upload wiring, split out of wirePage unchanged, so the review steps use the same code
export function wirePhotos(venueId, after) {
  document.querySelectorAll(".ph-cover").forEach((b) => { b.onclick = async () => { try { await rpc("set_venue_cover", { p_venue: venueId, p_media: b.dataset.id }); after(); } catch (e) { toast(errText(e)); } }; });
  document.querySelectorAll(".ph-rm").forEach((b) => { b.onclick = async () => { if (!confirm(i18n.phrase("Remove this photo?", false))) return; try { await rpc("remove_venue_photo", { p_venue: venueId, p_media: b.dataset.id }); after(); } catch (e) { toast(errText(e)); } }; });
  const inp = document.getElementById("ph-file"), msg = document.getElementById("ph-msg");
  inp.onchange = async () => {
    const files = [...(inp.files || [])]; if (!files.length) return;
    let ok = 0;
    for (const [i, f] of files.entries()) {
      msg.innerHTML = note(i18n.phrase("Adding photo %@ of %@…", false, `${i + 1}`, `${files.length}`), "info");
      try { const { blob, w, h } = await prepareImage(f); const path = `venues/${venueId}/${fname()}`; await upload("media", path, blob); await rpc("add_venue_photo", { p_venue: venueId, p_path: path, p_width: w, p_height: h }); ok++; }
      catch (e) { msg.innerHTML = note(/too_many_photos/.test(e?.code || "") ? errText(e) : i18n.phrase("That photo didn't upload. Try again, or try a different photo.", false)); if (/too_many_photos/.test(e.code || "")) break; }
    }
    if (ok) { toast(i18n.phrase("%@ photo%@ added.", false, `${ok}`, `${ok === 1 ? "" : "s"}`)); after(); }
  };
}

/* ── photos from guests on Your page: read-only, below the owner's own (api.place_guest_photos) ── */
// owner-guest-photos-01: a count and the guests' photos, or one muted line; any error leaves the section out
async function guestPhotosSection(venueId) {
  const at = document.getElementById("ph-msg"); if (!at) return;
  let photos;
  try { photos = ((await rpc("place_guest_photos", { p_venue: venueId, p_device: deviceId }))?.photos || []).filter((ph) => ph && ph.url); } catch { return; }
  if (!at.isConnected) return;   // the owner already left this page
  document.getElementById("gp-sec")?.remove();
  at.insertAdjacentHTML("afterend", "<div id=\"gp-sec\" style=\"margin-top:18px\"><div class=\"lp-fh\"><h3>" + i18n.phrase("Photos from guests", true) + "</h3></div>" + (photos.length
    ? "<p class=\"small muted\">" + (photos.length === 1 ? i18n.phrase("1 photo from guests", true) : i18n.phrase("%@ photos from guests", true, i18n.number(photos.length))) + "</p><div class=\"bizphotos\">" + photos.map((ph) => "<figure><img src=\"" + esc(ph.url) + "\" alt=\"\" loading=\"lazy\"></figure>").join("") + "</div>"
    : "<p class=\"small muted\">" + i18n.phrase("No guest photos yet.", true) + "</p>") + "</div>");
}

/* ── place-basics-web-03: Cuisine and Price on Your page (api.place_basics / api.set_place_basics, 1471) ── */
// place-basics-web-03 (owner 24 Dec: "can we have a way to fill it in or the owners can fill it in???"): in About and contact,
// under Description, in the fit flow's style (coordinator 24 Dec). Cuisine: up to 3 from the server's list (tap to pick or
// unpick; at 3 the rest are off). Price: $ to $$$$ (tap the picked one again for none). "Save your page" sends one
// set_place_basics with only what changed (null = leave as is). If place_basics fails (a server without 1471), neither shows.
let PB = null;
const PB_TIERS = ["$", "$$", "$$$", "$$$$"];
// place-basics-web-03 (owner 24 Dec: "i want to make sure it is all in the same style as the other fields please"): each field is
// the card's own field (label.field, its name in the first span, the grey line in the site's .hint after the choices); the label's
// for= names the group, so a tap on the name presses nothing. Buttons as tall as the card's inputs, .o / .o.m pressed black.
const PB_CSS = ".lp .pbq .two,.lp .pbq .sc{display:grid;gap:8px}.lp .pbq .two{grid-template-columns:repeat(2,minmax(0,1fr))}.lp .pbq .sc{grid-template-columns:repeat(4,minmax(0,1fr))}"
  + ".lp .pbq .o{display:flex;align-items:center;width:100%;min-height:50px;box-sizing:border-box;text-align:left;font:inherit;font-size:15px;font-weight:600;line-height:1.25;background:#fff;color:#111;border:1px solid #111;border-radius:8px;padding:6px 14px;margin:0;cursor:pointer;transition:transform .16s cubic-bezier(.22,1,.36,1),box-shadow .16s}"
  + ".lp .pbq .sc .o{justify-content:center;text-align:center;padding:6px 0}.lp .pbq .o:hover{box-shadow:0 2px 0 #111}.lp .pbq .o:active{transform:scale(.98)}"
  + ".lp .pbq .o.m[aria-pressed=true]{background:#111;color:#fff}.lp .pbq .o[disabled]{opacity:.4;cursor:default;box-shadow:none;transform:none}";
const pbHtml = () => {
  // place-basics-web-03: the card's field look (label.field > span, then the choices, then the grey .hint)
  const full = PB.pick.length >= PB.max, q = (id, h, s, cls, opts) => "<label class=\"field pbq\" for=\"" + id + "\"><span>" + h + "</span><span class=\"" + cls + "\" id=\"" + id + "\" role=\"group\" aria-label=\"" + h + "\">" + opts + "</span><span class=\"hint\">" + s + "</span></label>";
  return q("pb-cu", i18n.phrase("Cuisine", true), i18n.phrase("Pick up to 3. Tap again to clear.", true), "two", PB.choices.map((c, i) => { const on = PB.pick.includes(c); return `<button type="button" class="o m" data-pb-c="${i}" aria-pressed="${on}"${!on && full ? " disabled" : ""}>${esc(c)}</button>`; }).join(""))
    + q("pb-pr", i18n.phrase("Price", true), i18n.phrase("Tap again to clear.", true), "sc", PB_TIERS.map((t, i) => `<button type="button" class="o m" data-pb-t="${i + 1}" aria-pressed="${PB.tier === i + 1}">${t}</button>`).join(""));
};
function pbDraw(focus) {
  const box = document.getElementById("pb-box"); if (!box) return;
  box.innerHTML = pbHtml();
  box.querySelectorAll("[data-pb-c]").forEach((b) => { b.onclick = () => { const c = PB.choices[+b.dataset.pbC]; PB.pick = PB.pick.includes(c) ? PB.pick.filter((x) => x !== c) : PB.pick.length < PB.max ? [...PB.pick, c] : PB.pick; pbDraw(`[data-pb-c="${b.dataset.pbC}"]`); }; });
  box.querySelectorAll("[data-pb-t]").forEach((b) => { b.onclick = () => { const t = +b.dataset.pbT; PB.tier = PB.tier === t ? 0 : t; pbDraw(`[data-pb-t="${t}"]`); }; });
  if (focus) box.querySelector(focus)?.focus();
}
const pbState = (venueId, b) => {
  const name = (x) => b.choices.find((c) => c.toLowerCase() === String(x).toLowerCase()), pick = [...new Set((b.cuisines || []).map(name).filter(Boolean))];
  return { venue: venueId, choices: b.choices, max: b.max_cuisines || 3, pick, pick0: pick.slice(), tier: b.price_tier || 0, tier0: b.price_tier || 0 };
};
async function wireBasics(venueId) {
  let b;
  try { b = await rpc("place_basics", { p_venue: venueId }); } catch (e) { return; }
  const desc = document.getElementById("pg-desc")?.closest("label");
  if (!desc || !b || !Array.isArray(b.choices)) return;   // the owner already left this page, or no list: no fields
  document.getElementById("pb-box")?.remove();
  PB = pbState(venueId, b);
  if (!document.getElementById("pb-css")) { const st = document.createElement("style"); st.id = "pb-css"; st.textContent = PB_CSS; document.head.appendChild(st); }
  desc.insertAdjacentHTML("afterend", "<div id=\"pb-box\"></div>");
  pbDraw();
}
// true = nothing to send or sent; false = the error is in msg
async function pbSave(venueId, msg) {
  if (!PB || PB.venue !== venueId || !document.getElementById("pb-box")) return true;
  const cu = PB.pick.join("\n") !== PB.pick0.join("\n") ? PB.pick : null, pr = PB.tier !== PB.tier0 ? PB.tier : null;
  if (cu == null && pr == null) return true;
  try {
    const r = await rpc("set_place_basics", { p_venue: venueId, p_cuisines: cu, p_price_tier: pr });
    if (r && Array.isArray(r.choices)) PB = pbState(venueId, r); else { PB.pick0 = PB.pick.slice(); PB.tier0 = PB.tier; }
    pbDraw();
    return true;
  } catch (e) {
    const raw = `${e?.code || ""} ${e?.message || ""}`, E = { too_many_cuisines: i18n.phrase("Pick up to 3 cuisines.", false), unknown_cuisine: i18n.phrase("Pick cuisines from the list.", false), bad_price_tier: i18n.phrase("Pick a price from the list.", false), not_allowed: i18n.phrase("Only the restaurant's owner or a manager can do this.", false) };
    const k = Object.keys(E).find((c) => raw.includes(c));
    msg.innerHTML = k ? note(E[k]) : errNote(e);
    return false;
  }
}

/* ── the portal's Page screen ── */
async function viewPageTab(venueId, q) {
  setTitle(i18n.tr("Your page"));
  loadingPage(venueId, i18n.phrase("Loading your page…", false));
  let ls, prof, menu;
  try { [ls, prof] = await Promise.all([rpc("listing_status", { p_venue: venueId }), rpc("venue_profile", { p_venue: venueId })]); menu = await rpc("venue_menu", { p_venue: venueId }).catch(() => null); }
  catch (e) { return fail(venueId, e); }
  const photos = prof.photos || [], cover = photos.find((x) => x.is_cover) || photos[0];
  const dishes = menu ? (menu.sections || []).reduce((a, s) => a + (s.items || []).length, 0) : null;
  const live = ls.live || ls.status === "approved";
  page(frame(venueOf(venueId, ls, prof), "page", i18n.phrase("Your page and menu", false), ("\n    " + `${bar(("<div class=\"lp-seg\"><a class=\"on\" href=\"" + `${hv(venueId, "page")}` + "\">" + i18n.phrase("Page", true) + "</a><a href=\"" + `${hv(venueId, "menu")}` + "\">" + `${i18n.ui("Menu")}` + "</a></div>"), ("<a class=\"btn line sm\" href=\"#/r/id:" + `${esc(venueId)}` + "\">" + i18n.phrase("View as a guest", true) + "</a>"))}` + "\n    <div id=\"pt-photos-slot\"></div>\n    <div class=\"lp-tiles\">" + `${tile(i18n.phrase("Photos", false), `${photos.length}`, i18n.phrase("up to %@", false, `${prof.max_photos || 12}`))}` + `${tile(i18n.phrase("Dishes", false), dishes == null ? "–" : String(dishes), i18n.phrase("on your menu", false))}` + `${tile(i18n.phrase("Page", false), ls.live ? i18n.phrase("Live", false) : live ? i18n.phrase("Paused", false) : i18n.phrase("Not live yet", false), ls.live ? i18n.phrase("diners can see it", false) : live ? i18n.phrase("guests can't book right now", false) : i18n.phrase("finish setup to go live", false))}` + `${tile(i18n.phrase("Cover photo", false), cover ? i18n.phrase("Set", false) : i18n.phrase("None yet", false), cover ? i18n.phrase("shown first to diners", false) : i18n.phrase("add a photo", false))}` + "</div>\n    <div class=\"lp-card\"><div class=\"lp-fh\"><h2>" + i18n.phrase("How guests see your page", true) + "</h2></div>\n      <div class=\"lp-pv\">" + `${cover ? `<img src="${esc(cover.url)}" alt="" loading="lazy">` : ("<div class=\"ph r43\" data-label=\"" + i18n.phrase("Add a photo", true) + "\"></div>")}` + "\n        <div class=\"col\"><b>" + `${esc(prof.name || "")}` + "</b><span class=\"muted small\">" + `${esc(prof.address || "")}` + "</span><p class=\"small\">" + `${esc((prof.description || "").slice(0, 220))}` + `${(prof.description || "").length > 220 ? "…" : ""}` + "</p></div></div>\n      <p class=\"lp-fine\">" + i18n.phrase("This is your real guest page. Changes show right away.", true) + "</p></div>\n    <div class=\"lp-two\"><div class=\"lp-card\"><div class=\"lp-fh\"><h3>" + `${i18n.ui("Photos")}` + "</h3></div>" + `${photosHtml(prof)}` + "</div>\n      <div class=\"lp-card\"><div class=\"lp-fh\"><h3>" + i18n.phrase("About and contact", true) + "</h3></div>" + `${pageFormHtml(prof)}` + "</div></div>\n    " + `${hoursCardHtml()}`)));
  wirePage(venueId, prof, () => viewVenue(venueId, q));
  wireHours(venueId);
  photosCard(venueId, hv(venueId, "menu"), null);
  // owner-guest-photos-01: guests' photos under the owner's own
  guestPhotosSection(venueId);
  // place-basics-web-03: Cuisine and Price under Description (no fields if the server has no place_basics)
  wireBasics(venueId);
  if (q.photos) toPhotos();
}

/* ── opening hours (od-137, 0694: api.owner_hours / owner_set_hours). Guests see them; incentivized tables show only while open ── */
const HOUR_OPTS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const hourSel = (v, cls, label) => `<select class="${cls}" aria-label="${esc(label)}" style="width:auto;min-width:0;display:inline-block;margin:0;padding:6px 28px 6px 10px">${(HOUR_OPTS.includes(v) || !/^\d\d:\d\d$/.test(v || "") ? HOUR_OPTS : [...HOUR_OPTS, v].sort()).map((t) => `<option value="${t}" ${t === v ? "selected" : ""}>${esc(time12(t))}</option>`).join("")}</select>`;
const hoursCardHtml = () => ("<div class=\"lp-card\" id=\"hr-card\" data-set=\"od137-web-01\"><div class=\"lp-fh\"><h3>" + `${i18n.ui("Opening hours")}` + "</h3></div><div id=\"hr-body\"><p class=\"loading\">" + i18n.phrase("Loading your hours…", true) + "</p></div></div>");
const HOUR_ERR = { "bad_hours: no_open_day": i18n.phrase("Pick at least one open day.", false), "bad_hours: overlap": i18n.phrase("The break must end before your second hours start.", false),
  "bad_hours: open_equals_close": i18n.phrase("Opening and closing can't be the same time.", false) };
async function wireHours(venueId) {
  const body = document.getElementById("hr-body"); if (!body) return;
  let H;
  try { H = (await rpc("owner_hours", { p_venue: venueId }))?.hours || {}; } catch (e) { document.getElementById("hr-card")?.remove(); return; }
  const order = [1, 2, 3, 4, 5, 6, 0], st = Object.fromEntries(order.map((d) => [d, (H[d] || []).map((p) => [p[0], p[1]])]));
  const problem = () => {
    if (!order.some((d) => st[d].length)) return HOUR_ERR["bad_hours: no_open_day"];
    for (const d of order) { const p = st[d];
      if (p.some(([o, c]) => o === c)) return `${DAYS[d]}: ${HOUR_ERR["bad_hours: open_equals_close"]}`;
      if (p.length === 2 && !(p[0][0] < p[0][1] && p[0][1] < p[1][0])) return `${DAYS[d]}: ${HOUR_ERR["bad_hours: overlap"]}`; }
    return null;
  };
  const draw = (msg) => {
    if (!body.isConnected) return;   // venue-setup-more-02: the owner already left this page
    body.innerHTML = ("<p class=\"small muted\">" + i18n.phrase("Guests see these hours. Your offer only shows while you're open. A closing time earlier than the opening time means after midnight.", true) + "</p>" + `${order.every((d) => !st[d].length) ? note(i18n.phrase("No opening hours yet. Add them, or guests won't see your offer.", false)) : ""}` + "\n      <div class=\"lp-rows\">" + `${order.map((d) => { const ps = st[d]; return ("<div class=\"lp-row hr-row\" data-d=\"" + `${d}` + "\"><div class=\"lp-m\"><b>" + `${DAYS[d]}` + "</b>\n        <span>" + `${ps.length ? ps.map((p, i) => ("<span class=\"hr-pair\" data-i=\"" + `${i}` + "\" style=\"display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0\">" + i18n.phrase("%@ to %@%@", true, `${hourSel(p[0], "hr-o", i18n.phrase("%@ opens", false, `${DAYS[d]}`))}`, `${hourSel(p[1], "hr-c", i18n.phrase("%@ closes", false, `${DAYS[d]}`))}`, `${i ? (" <button type=\"button\" class=\"btn sm line hr-rmb\">" + i18n.phrase("Remove break", true) + "</button>") : ""}`) + "</span>")).join("<br>") : `<span class="muted">${i18n.ui("Closed")}</span>`}` + "</span></div>\n        <div class=\"lp-act\">" + `${ps.length === 1 ? ("<button type=\"button\" class=\"btn sm line hr-brk\">" + i18n.phrase("Add a break", true) + "</button>") : ""}` + "<button type=\"button\" class=\"sw hr-on\" role=\"switch\" aria-checked=\"" + `${ps.length > 0}` + "\" aria-label=\"" + i18n.phrase("Open on %@", true, `${DAYS[d]}`) + "\"><i></i></button></div></div>"); }).join("")}` + "</div>\n      <div id=\"hr-msg\">" + `${msg || ""}` + "</div><div class=\"btnrow\"><button class=\"btn\" type=\"button\" id=\"hr-save\">" + i18n.phrase("Save hours", true) + "</button></div>");
    body.querySelectorAll(".hr-row").forEach((row) => {
      const d = +row.dataset.d;
      row.querySelector(".hr-on").onclick = () => { st[d] = st[d].length ? [] : [["11:00", "22:00"]]; draw(); };
      const brk = row.querySelector(".hr-brk"); if (brk) brk.onclick = () => { const [o, c] = st[d][0]; st[d] = [[o, "15:00"], ["17:00", c]]; draw(); };
      const rmb = row.querySelector(".hr-rmb"); if (rmb) rmb.onclick = () => { st[d] = [[st[d][0][0], st[d][1][1]]]; draw(); };
      row.querySelectorAll(".hr-pair").forEach((sp) => { const i = +sp.dataset.i;
        sp.querySelector(".hr-o").onchange = (e) => { st[d][i][0] = e.target.value; };
        sp.querySelector(".hr-c").onchange = (e) => { st[d][i][1] = e.target.value; }; });
    });
    document.getElementById("hr-save").onclick = async (e) => {
      const p = problem(); if (p) { document.getElementById("hr-msg").innerHTML = note(p); return; }
      e.target.disabled = true;
      try {
        const r = await rpc("owner_set_hours", { p_venue: venueId, p_hours: Object.fromEntries(order.filter((d) => st[d].length).map((d) => [d, st[d]])) });
        order.forEach((d) => { st[d] = (r?.hours?.[d] || []).map((x) => [x[0], x[1]]); });
        toast(i18n.phrase("Hours saved.", false)); draw(note(i18n.phrase("Saved. Guests see your new hours now.", false), "ok"));
      } catch (err) { document.getElementById("hr-msg").innerHTML = note(HOUR_ERR[err.code] || HOUR_ERR[err.message] || errText(err)); e.target.disabled = false; }
    };
  };
  draw();
}
/* ── group size (od-137, 0694: api.save_venue_party_sizes). Sizes from venue_deal min_diners or api.owner_party_sizes;
   neither = an older server, no card ── */
const groupCardHtml = (vd) => { const opt = (v) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}" ${n === v ? "selected" : ""}>${n} ${n === 1 ? i18n.phrase("guest", true) : i18n.phrase("guests", true)}</option>`).join("");
  return ("<div class=\"lp-card\" id=\"gs-card\"><div class=\"lp-fh\"><h2>" + i18n.phrase("Group size", true) + "</h2></div><p class=\"small muted\">" + i18n.phrase("Which groups get the offer. Smaller or bigger groups can still book, without the offer.", true) + "</p>\n    <div class=\"lp-grid\"><label class=\"field\"><span>" + i18n.phrase("Smallest group", true) + "</span><select id=\"gs-min\">" + `${opt(vd.min_diners || 1)}` + "</select></label><label class=\"field\"><span>" + i18n.phrase("Biggest group", true) + "</span><select id=\"gs-max\">" + `${opt(vd.max_diners || 8)}` + "</select></label></div>\n    <div id=\"gs-msg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"button\" id=\"gs-save\">" + i18n.phrase("Save group size", true) + "</button></div></div>"); };
/* ── drink answers (od-137): from venue_menu (0694 first version) or api.owner_menu_drinks (quiet version) ── */
async function withDrinks(venueId, menu) {
  const items = (menu?.sections || []).flatMap((s) => s.items || []);
  if (!items.length || items.every((it) => "is_drink" in it)) return menu;
  let rows = null; try { rows = await rpc("owner_menu_drinks", { p_venue: venueId }); } catch (e) { rows = null; }
  const by = new Map((rows || []).map((r) => [String(r.id), r]));
  items.forEach((it) => { const r = by.get(String(it.id)); if (r) { it.is_drink = !!r.is_drink; it.drink_set = !!r.drink_set; } });
  return menu;
}
async function wireGroup(venueId, vd) {
  const slot = document.getElementById("gs-slot"); if (!slot || !vd) return;
  let sz = vd.min_diners != null ? { min_diners: vd.min_diners, max_diners: vd.max_diners } : null;
  if (!sz) { try { const r = await rpc("owner_party_sizes", { p_venue: venueId }); if (r && r.min_diners != null) sz = { min_diners: r.min_diners, max_diners: vd.max_diners ?? r.max_diners }; } catch (e) { sz = null; } }
  if (!sz || !slot.isConnected) return;
  slot.outerHTML = groupCardHtml(sz);
  const b = document.getElementById("gs-save"); if (!b) return;
  b.onclick = async () => {
    const mn = +document.getElementById("gs-min").value, mx = +document.getElementById("gs-max").value, msg = document.getElementById("gs-msg");
    if (mn > mx) { msg.innerHTML = note(i18n.phrase("The smallest group can't be bigger than the biggest group.", false)); return; }
    b.disabled = true;
    try { await rpc("save_venue_party_sizes", { p_venue: venueId, p_min: mn, p_max: mx }); msg.innerHTML = note(i18n.phrase("Saved. Guests see it now.", false), "ok"); toast(i18n.phrase("Group size saved.", false)); }
    catch (e) { msg.innerHTML = note(e.code === "min_over_max" ? i18n.phrase("The smallest group can't be bigger than the biggest group.", false) : e.code === "not_allowed" ? i18n.phrase("Only the restaurant's owner can change this.", false) : errText(e)); }
    b.disabled = false;
  };
}

/* ── the menu: a CSV file or typed in, a link to their online ordering page, and a photo per dish (0153) ── */
function menuSection(n = 5) {
  return ("<details class=\"lp-sec\" id=\"s-menu\"><summary><span class=\"n\" data-n=\"" + `${n}` + "\">" + `${n}` + "</span><b>" + i18n.phrase("Your menu and food photos", true) + "</b></summary><div class=\"body\" id=\"mn-body\"><p class=\"loading\">" + i18n.phrase("Loading your menu…", true) + "</p></div></details>");
}
export async function wireMenu(venueId, opts = {}) {   // review-steps-01: exported for its Menu step (opts.wait)
  const body = document.getElementById("mn-body"); if (!body) return;
  let menu;
  try { menu = await withDrinks(venueId, await rpc("venue_menu", { p_venue: venueId })); } catch (e) { body.innerHTML = errNote(e); return; }
  const count = (m) => (m.sections || []).reduce((a, s) => a + (s.items || []).length, 0);
  // H12: the setup page's "5" turns into a tick once a menu is saved (typed, from a photo or from a file), like the other cards.
  const markSaved = () => {
    const n5 = document.querySelector("#s-menu > summary .n"); if (!n5) return;
    const has = count(menu) > 0; n5.classList.toggle("ok", has); n5.innerHTML = has ? ic("check") : (n5.dataset.n || "5");
  };
  const formattedDish = it => {
    const p = menuPrice(it, menuContext(menu));
    return p ? i18n.money(p.minor, p.currency) : "";
  };
  const draw = (pending, info) => {
    const m = pending || menu, n = count(m), saved = count(menu);
    markSaved();
    // review-steps-01: the review steps draw this card in their own look (same ids, so wire() below is unchanged)
    if (opts.wait) { body.innerHTML = opts.wait({ pending, info, saved, n, sections: (m.sections || []).length, m }); wire(pending); return; }
    // No online price: the menu holds one price per dish (the dine-in price), so only that is shown or edited.
    body.innerHTML = ("<p class=\"small\">" + `${saved && !pending ? i18n.phrase("Your menu is saved: %@ dish%@. Add a photo to any dish: food photos are what diners look at most. To change the whole menu, upload a new file.", true, `${saved}`, `${saved === 1 ? "" : "es"}`) : i18n.phrase("Upload your menu as a spreadsheet saved as CSV, or give us the link to your online ordering page. Add a photo to any dish: food photos are what diners look at most.", true)}` + "</p>\n      <div class=\"btnrow\"><label class=\"btn line bizupload\">" + `${ic("share")}` + `${count(menu) ? i18n.phrase("Replace the menu with a file (CSV)", true) : i18n.phrase("Upload a menu file (CSV)", true)}` + "<input type=\"file\" id=\"mn-file\" accept=\".csv,text/csv\" hidden></label>\n        " + `${opts.photo ? ("<a class=\"btn line\" href=\"#/biz/deal/" + `${esc(venueId)}` + "?step=3&menu=" + `${esc(opts.from || "1")}` + "\">" + i18n.phrase("Add from a photo", true) + "</a>") : ""}` + `${opts.edit && !pending ? `<button class="btn" type="button" id="mn-add">${i18n.ui("Add a dish")}</button>` : ""}` + "</div>\n      <p class=\"small muted\">" + i18n.phrase("Columns: section, name, description, price. One dish per row.", true) + " <a href=\"#\" id=\"mn-sample\">" + i18n.phrase("Get an example file", true) + "</a></p>\n      " + `${info || ""}` + "\n      " + `${pending ? ("<div class=\"msg info\"><b>" + i18n.phrase("%@ dishes in %@ section%@ from your file.", true, `${n}`, `${m.sections.length}`, `${m.sections.length === 1 ? "" : "s"}`) + "</b> " + i18n.phrase("Saving replaces your current menu.", true) + "<div class=\"actions\"><button class=\"btn\" type=\"button\" id=\"mn-save\">" + i18n.phrase("Save this menu", true) + "</button><button class=\"btn line\" type=\"button\" id=\"mn-cancel\">" + `${i18n.ui("Cancel")}` + "</button></div></div>") : ""}` + "\n      <div id=\"mn-edit\"></div>\n      " + `${n ? `<div class="lp-menu">${(m.sections || []).map((sct) => ("<div class=\"lp-sectionh\"><h3>" + `${esc(sct.name)}` + "</h3><span>" + i18n.phrase("%@ dish%@", true, `${(sct.items || []).length}`, `${(sct.items || []).length === 1 ? "" : "es"}`) + "</span></div><div class=\"lp-rows\">" + `${(sct.items || []).map((it) => ("<div class=\"lp-row\">\n          " + `${pending ? "<span></span>" : ("<label class=\"mphoto\" title=\"" + i18n.phrase("Add a photo of this dish", true) + "\">" + `${it.photo_url ? `<img src="${esc(it.photo_url)}" alt="">` : ic("share")}` + "<input type=\"file\" accept=\"image/*\" data-item=\"" + `${esc(it.id)}` + "\" hidden></label>")}` + "\n          <div class=\"lp-m\"><b>" + `${esc(it.name)}` + `${it.is_drink && !pending ? (" <span class=\"bizpill\">" + i18n.phrase("Drink", true) + "</span>") : ""}` + "</b>" + `${it.description ? `<span>${esc(it.description)}</span>` : ""}` + "</div><div><small>" + i18n.phrase("Dine-in price", true) + "</small><b><bdi>" + `${formattedDish(it)}` + "</bdi></b></div>\n          " + `${opts.edit && !pending ? `<div class="lp-act"><button class="btn sm line mn-edit" type="button" data-id="${esc(it.id)}">${i18n.ui("Edit")}</button></div>` : "<span></span>"}` + "</div>")).join("")}` + "</div>")).join("")}</div>` : ("<p class=\"small muted\">" + i18n.phrase("No dishes yet.", true) + "</p>")}` + "\n      <label class=\"field\"><span>" + i18n.phrase("Online ordering link", true) + "</span><input id=\"mn-link\" type=\"url\" maxlength=\"300\" placeholder=\"https://\" value=\"" + `${esc(menu.ordering_url || "")}` + "\"></label>\n      <p class=\"small muted\">" + i18n.phrase("No file handy? Add your ordering page and Early Bird will put your menu together from it.", true) + "</p>\n      <div id=\"mn-msg\"></div><div class=\"btnrow\"><button class=\"btn line\" type=\"button\" id=\"mn-linksave\">" + i18n.phrase("Save the link", true) + "</button></div>");
    wire(pending);
  };
  // one dish: add or change (api.save_menu_item, returns the whole menu)
  const editor = (item) => {
    const box = document.getElementById("mn-edit"); if (!box) return;
    box.innerHTML = ("<form class=\"lp-card\" id=\"mn-form\" novalidate><div class=\"lp-fh\"><h3>" + `${item ? i18n.phrase("Edit dish", true) : i18n.ui("Add a dish")}` + "</h3></div>\n      <label class=\"field\"><span>" + `${i18n.ui("Name")}` + "</span><input id=\"me-name\" maxlength=\"120\" value=\"" + `${esc(item?.name || "")}` + "\"></label>\n      <div class=\"lp-grid\"><label class=\"field\"><span>" + `${i18n.ui("Section")}` + "</span><input id=\"me-sec\" maxlength=\"80\" list=\"me-secs\" value=\"" + `${esc(item?.section || "")}` + "\"><datalist id=\"me-secs\">" + `${(menu.sections || []).map((x) => `<option value="${esc(x.name)}">`).join("")}` + "</datalist></label>\n        <label class=\"field\"><span>" + `${i18n.ui("Price")}` + " <bdi>" + `${esc(menuContext(menu).currency || "")}` + "</bdi></span><input id=\"me-price\" dir=\"ltr\" inputmode=\"decimal\" placeholder=\"" + `${esc(menuContext(menu).currency || "")}` + "\" value=\"" + `${item ? esc(editablePrice(item, menuContext(menu))) : ""}` + "\"></label></div>\n      <label class=\"field\"><span>" + `${i18n.ui("Description")}` + "</span><input id=\"me-desc\" maxlength=\"500\" value=\"" + `${esc(item?.description || "")}` + "\"></label>\n      <div style=\"display:flex;align-items:center;justify-content:space-between;gap:16px;margin:4px 0 16px\"><div style=\"display:flex;flex-direction:column;gap:2px\"><b>" + i18n.phrase("This is a drink", true) + "</b><span class=\"muted small\">" + i18n.phrase("We guessed this from your menu; change it if it's wrong.", true) + "</span></div><button type=\"button\" class=\"sw\" id=\"me-drink\" role=\"switch\" aria-checked=\"" + `${!!(item?.is_drink ?? (item ? isDrink(item.name, item.section || "") : false))}` + "\" aria-label=\"" + i18n.phrase("This is a drink", true) + "\"><i></i></button></div>\n      <div id=\"me-msg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"submit\">" + i18n.phrase("Save dish", true) + "</button><button class=\"btn line\" type=\"button\" id=\"me-cancel\">" + `${i18n.ui("Cancel")}` + "</button></div></form>");
    document.getElementById("me-cancel").onclick = () => { box.innerHTML = ""; };
    const dsw = document.getElementById("me-drink"); let drinkTouched = false;
    dsw.onclick = () => { dsw.setAttribute("aria-checked", dsw.getAttribute("aria-checked") !== "true"); drinkTouched = true; };
    document.getElementById("mn-form").onsubmit = async (e) => {
      e.preventDefault();
      const name = document.getElementById("me-name").value.trim(), price = readPrice(document.getElementById("me-price").value, menuContext(menu)), msg = document.getElementById("me-msg");
      if (!name || !price) { msg.innerHTML = note(i18n.phrase("Add a name and a price.", false)); return; }
      await busyForm(e.currentTarget, async () => { try {
        menu = await rpc("save_menu_item", { p_venue: venueId, p_item: { ...(item ? { id: item.id } : {}), section: document.getElementById("me-sec").value.trim() || "Menu", name, description: document.getElementById("me-desc").value.trim(), ...menuFields(price), ...(drinkTouched || item?.drink_set || !item ? { is_drink: dsw.getAttribute("aria-checked") === "true" } : {}) } });
        menu = await withDrinks(venueId, menu); toast(i18n.phrase("Dish saved.", false)); draw(null);
      } catch (err) { msg.innerHTML = note(/bad_menu/.test(err.code || "") ? i18n.phrase("Each dish needs a name (up to 120 letters) and a valid menu price.", false) : errText(err)); } });
    };
  };
  const wire = (pending) => {
    if (!document.getElementById("mn-sample")) return;   // venue-setup-more-02: the owner already left this page
    document.getElementById("mn-sample").onclick = (e) => {
      e.preventDefault();
      const csv = "section,name,description,price\nStarters,Burrata,Heirloom tomato and basil,16\nMains,Rigatoni,Pork ragu and parmesan,24\nDesserts,Tiramisu,,10\n";
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "early-bird-menu-example.csv"; a.click();
    };
    const file = document.getElementById("mn-file");
    file.onchange = async () => {
      const f = file.files?.[0]; if (!f) return;
      try { const r = menuFromCsv(await f.text(), menuContext(menu), i18n.tr); draw(r, r.noPrice.length ? note(i18n.phrase("Left out row%@ %@%@: no price. Add a price and upload again to include %@.", false, `${r.noPrice.length === 1 ? "" : "s"}`, `${r.noPrice.slice(0, 8).join(", ")}`, `${r.noPrice.length > 8 ? "…" : ""}`, `${r.noPrice.length === 1 ? "it" : "them"}`), "info") : ""); }
      catch (e) { draw(null, note(e.message)); }
    };
    if (pending) {
      document.getElementById("mn-cancel").onclick = () => draw(null);
      document.getElementById("mn-save").onclick = async (e) => {
        e.target.disabled = true;
        try { menu = await rpc("save_menu", { p_venue: venueId, p_sections: pending.sections }); menu = await withDrinks(venueId, menu); toast(i18n.phrase("Menu saved.", false)); draw(null, note(i18n.phrase("Saved %@ dishes. Add photos of your best ones below.", false, `${count(menu)}`), "ok")); }
        catch (err) { draw(pending, note(/bad_menu/.test(err.code || "") ? i18n.phrase("Something in the file didn't look right: each dish needs a name (up to 120 letters) and a valid menu price. Up to 40 sections and 500 dishes.", false) : errText(err))); }
      };
    }
    if (document.getElementById("mn-linksave")) document.getElementById("mn-linksave").onclick = async (e) => {   // review-steps-01: not in the review steps' card
      const msg = document.getElementById("mn-msg"), link = document.getElementById("mn-link").value.trim();
      e.target.disabled = true;
      try { await rpc("save_venue_profile", { p_venue: venueId, p_ordering_url: link }); menu.ordering_url = link; msg.innerHTML = note(link ? i18n.phrase("Saved.", false) : i18n.phrase("Link removed.", false), "ok"); }
      catch (err) { msg.innerHTML = errNote(err); }
      e.target.disabled = false;
    };
    document.getElementById("mn-add")?.addEventListener("click", () => editor(null));
    body.querySelectorAll(".mn-edit").forEach((b) => { b.onclick = () => {
      const sct = (menu.sections || []).find((x) => (x.items || []).some((i) => String(i.id) === b.dataset.id)), it = sct?.items.find((i) => String(i.id) === b.dataset.id);
      if (it) { editor({ ...it, section: sct.name }); document.getElementById("mn-edit").scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    }; });
    body.querySelectorAll('input[type=file][data-item]').forEach((inp) => {
      inp.onchange = async () => {
        const f = inp.files?.[0]; if (!f) return;
        const lbl = inp.closest(".mphoto"); lbl.classList.add("busy");
        try {
          const { blob, w, h } = await prepareImage(f); const path = `venues/${venueId}/${fname()}`;
          await upload("media", path, blob);
          menu = await rpc("set_menu_item_photo", { p_venue: venueId, p_item: inp.dataset.item, p_path: path, p_width: w, p_height: h });
          menu = await withDrinks(venueId, menu); toast(i18n.phrase("Dish photo added.", false)); draw(null);
        } catch (e) { lbl.classList.remove("busy"); toast(e instanceof EB.ApiError ? errText(e) : e.message); }
      };
    });
  };
  draw(null);
}

/* ── the portal's Menu screen ── */
async function viewMenuTab(venueId, q) {
  setTitle(i18n.tr("Menu"));
  loadingPage(venueId, i18n.phrase("Loading your menu…", false));
  let ls, prof;
  try { [ls, prof] = await Promise.all([rpc("listing_status", { p_venue: venueId }), rpc("venue_profile", { p_venue: venueId })]); }
  catch (e) { return fail(venueId, e); }
  page(frame(venueOf(venueId, ls, prof), "menu", i18n.phrase("Menu", false), ("\n    " + `${bar(("<div class=\"lp-seg\"><a href=\"" + `${hv(venueId, "page")}` + "\">" + i18n.phrase("Page", true) + "</a><a class=\"on\" href=\"" + `${hv(venueId, "menu")}` + "\">" + `${i18n.ui("Menu")}` + "</a></div>"), ("<a class=\"btn line sm\" href=\"#/r/id:" + `${esc(venueId)}` + "\">" + i18n.phrase("View as a guest", true) + "</a>"))}` + "\n    <div class=\"lp-card\"><div id=\"mn-body\"><p class=\"loading\">" + i18n.phrase("Loading your menu…", true) + "</p></div></div>")));
  wireMenu(venueId, { edit: true, photo: true, from: "tab" });
}

/* ── the fair-deal promise and sending ── */
const TZ_BTN = () => ("<div class=\"btnrow\"><button class=\"btn line sm\" type=\"button\" id=\"p-tz\" style=\"white-space:normal\">" + i18n.phrase("Choose your time zone", true) + "</button></div>");   // signup-abroad01
const BLOCK = { timezone_needed: i18n.phrase("Choose your time zone, so your offers run at the right hours.", false), setup_needed: i18n.phrase("Set your days, times and tables.", false), menu_needed: i18n.phrase("Add and confirm your menu with prices.", false), page_needed: i18n.phrase("Add a photo and a short description on your page.", false),
  location_needed: i18n.phrase("Put a pin on your door on the map, so guests can find you.", false), document_needed: i18n.phrase("Add a photo of your ownership document.", false), verified_needed: i18n.phrase("Show that you run the restaurant.", false),
  card_needed: i18n.phrase("Add a card, so guests can book.", false) };
// errfirst-web-01: each "Before you send it" line links to the step where it gets done.
const BSTEP = { setup_needed: "deal", day_without_tables: "deal", menu_needed: "menu", page_needed: "page", document_needed: "document", verified_needed: "document", card_needed: "card" };
// H3-1: the card is still to do (the server's 'card' row, or its card_needed reason), whatever the wait line says.
const cardOpen = (ls) => ls.checking?.reason === "card_needed" || (ls.checklist || []).some((c) => c.key === "card" && !c.done);
function sendHtml(ls, venueId) {
  const pl = ls.pledge || {};
  // terms_required isn't a blocker here: Send asks for the Terms itself, in the pop-up (terms-at-deal-01)
  const blockers = (ls.blockers || []).filter((b) => b !== "pledge_required" && b !== "terms_required" && b !== "terms_update_required").map((b) => ({ t: b === "day_without_tables" ? ls.days?.message : BLOCK[b] || b, s: BSTEP[b] })).filter((b) => b.t);
  // selfserve-golive-01 (owner "Yes, go live automatically", 0485): the only thing left can be the card for billing.
  if (ls.status === "submitted") return `<p class="small" id="p-checking">${esc(ls.checking?.message || i18n.phrase("Sent. We're checking it now.", false))}</p>${cardOpen(ls) && venueId && !window.EB_FEATURES?.billing ? ("<p class=\"small\">" + i18n.phrase("Add a card, so guests can book.", true) + "</p>") : ""}${ls.checking?.reason === "timezone_needed" ? TZ_BTN() : ""}`;
  if (ls.live || ls.status === "approved") return (!ls.live ? `<div class="msg info" id="p-tzus" hidden>${i18n.phrase("We're not sure of your restaurant's time zone. Contact us, tell us your city, and we'll set it for you.", true)}<div class="btnrow"><a class="btn line sm" href="/support.html">${i18n.phrase("Contact Early Bird", true)}</a></div></div>` : "") + ("<p class=\"small\">" + i18n.phrase("Sent and approved. %@", true, `${pl.agreed ? i18n.phrase("The fair-offer promise covers your offer as it is.", true) : i18n.phrase("If you change what each diner orders or the conditions, check the box again when you save.", true)}`) + "</p>" + `${pledgeBox(pl, ls.venue_name)}`);
  return (`${pledgeBox(pl, ls.venue_name)}` + "\n    " + `${blockers.length ? ("<div class=\"msg info\"><b>" + i18n.phrase("Before you send it:", true) + "</b><ul class=\"bizblock\">" + `${blockers.map((b) => `<li>${b.s ? `<a class="link" href="#/biz/v/${esc(venueId)}?open=${b.s}" data-errstep="${b.s}">${esc(b.t)}</a>` : esc(b.t)}</li>`).join("")}` + "</ul>" + `${(ls.blockers || []).includes("location_needed") ? ("<div class=\"btnrow\"><button class=\"btn line sm\" type=\"button\" id=\"p-pin\">" + i18n.phrase("Put the pin on the map", true) + "</button></div>") : ""}` + ((ls.blockers || []).includes("timezone_needed") ? TZ_BTN() : "") + "</div>") : ""}` + "\n    <div id=\"p-msg\"></div><button class=\"btn\" type=\"button\" id=\"p-go\" " + `${blockers.length ? "disabled" : ""}` + ">" + i18n.phrase("Send it", true) + "</button>\n    <p class=\"small muted\">" + i18n.phrase("When you send it, we check it automatically. It goes live by itself as soon as every step is done.%@", true, `${cardOpen(ls) ? (" " + i18n.phrase("That includes a card.", true)) : (" " + i18n.phrase("No card is needed.", true))}`) + "</p>");
}
const pledgeBox = (pl, name) => (pl.version ? ("<div class=\"pledge\"><div class=\"title\">" + `${esc(pl.title || i18n.phrase("Our fair-offer promise", false))}` + "</div><ul>" + `${(pl.statements || []).map((s) => `<li>${esc(s)}</li>`).join("")}` + "</ul>\n  <label class=\"check\" for=\"p-ok\"><input type=\"checkbox\" id=\"p-ok\" name=\"p-ok\" required aria-labelledby=\"p-ok-l\"><span id=\"p-ok-l\">" + `${esc((pl.checkbox || "We agree to all three, for <restaurant name>.").replace(/<restaurant name>/i, name || "our restaurant"))}` + "</span></label>\n  <p class=\"small\"><a href=\"" + `${esc(termsHref(pl.terms_url))}` + "\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("Read it in the Restaurant Terms", true) + "</a></p></div>") : "");
function wireSend(venueId, S, ls, after) {
  const b = document.getElementById("p-go"); if (!b) return;
  b.onclick = async () => {
    const msg = document.getElementById("p-msg");
    if (!document.getElementById("p-ok")?.checked) { msg.innerHTML = note(i18n.phrase("Check the fair-offer promise first.", false)); return; }
    const s = document.getElementById("d-meals") ? readDeal(S) : S.setup, p = dealProblem(s);
    if (p) { msg.innerHTML = note(p); document.getElementById("s-deal").open = true; return; }
    b.disabled = true;
    if (!(await termsGate(venueId))) { msg.innerHTML = note(i18n.phrase("Accept the Restaurant Terms to send your offer. Only the restaurant's owner can accept them.", false)); b.disabled = false; return; }
    msg.innerHTML = note(i18n.phrase("Sending…", false), "info");
    try { await withTerms(venueId, () => rpc("quick_deal", { p_venue: venueId, p_setup: { ...s, publish: true, pledge: ls.pledge.version } })); toast(i18n.phrase("Sent to Early Bird.", false)); after(); }
    catch (e) { msg.innerHTML = errNote(e); b.disabled = false; }
  };
}

/* ───────────────────────────── the portal's Deals, Add a deal, Schedule and Pause screens ─────────────────────────────
   Built only from functions that already exist: listing_status (setup), venue_deal (status, discount), venue_table_commitment,
   deal_day (a day's windows: status, pause, resume, tables), deal_one_day (add or remove a one-day window), set_deal_status
   (pause or resume the whole deal), quick_deal (the weekly deal, as the setup page). */
const dayNames = (days) => (days.length === 7 ? i18n.phrase("Every day", false) : days.length ? [...days].sort((a, b) => a - b).map((d) => DAYS[d].slice(0, 3)).join(", ") : i18n.phrase("No days yet", false));
async function loadDeal(venueId) {
  const [ls, prof] = await Promise.all([rpc("listing_status", { p_venue: venueId }), rpc("venue_profile", { p_venue: venueId })]);
  const vd = await rpc("venue_deal", { p_venue: venueId }).catch(() => null);
  const cm = await rpc("venue_table_commitment", { p_venue: venueId }).catch(() => null);
  return { ls, prof, vd, cm, S: { setup: normSetup(ls.setup), dirty: false }, live: !!(ls.live || ls.status === "approved") };
}
const dealTabs = (venueId, on) => ("<div class=\"lp-seg\"><a class=\"" + `${on === "week" ? "on" : ""}` + "\" href=\"" + `${hv(venueId, "deals")}` + "\">" + i18n.phrase("Every week", true) + "</a><a class=\"" + `${on === "day" ? "on" : ""}` + "\" href=\"" + `${hv(venueId, "deals", "&view=day")}` + "\">" + i18n.phrase("Day by day", true) + "</a></div>");
// live-bookable-01 (owner 25 Dec 2026, "i like all of them build then get live", mock C): "Live" only when guests can really book. A live row whose
// deal has its own booking link with "I keep my Early Bird tables free" off (heldShown, od170-web-tick-01) says Almost live instead, in amber.
const almostLive = () => i18n.phrase("Almost live: tick “I keep my Early Bird tables free” so guests can book", true);
const almostCell = (ok) => (ok ? `<i></i>${i18n.ui("Live")}` : `<i style="background:#c98a00;align-self:flex-start;margin-top:.4em;flex:none"></i><span style="color:#7a5200">${almostLive()}</span>`);
if (!document.getElementById("css-lb")) { const s = document.createElement("style"); s.id = "css-lb"; s.textContent = "@container (max-width:760px){.lp-row .st.almost{grid-column:1/-1}}"; document.head.appendChild(s); }   // the long line gets the row on a phone
const statusCell = (paused, live, on = live, ok = true) => `<div class="st ${paused || !on ? "off" : ok ? "" : "almost"}"${!paused && on ? ' data-lb="1"' : ""}>${paused ? `<i></i>${i18n.phrase("Paused", true)}` : on ? almostCell(ok) : `<i></i>${i18n.phrase("Starts when your listing goes live", true)}`}</div>`;   // owner-web-fixes-03 (19): the app's words

// od170-web-tick-01 (owner 7 Dec 2026, od-170; server 0743): a deal with its own booking link needs one tick before guests
// can book it in Early Bird. Shown only when venue_deal has the link AND the tables_held key (no key = older server, no tick).
const heldShown = (vd) => !!(vd && String(vd.reservation_url || "").trim() && "tables_held" in vd);
const bookOk = (vd) => !(heldShown(vd) && !vd.tables_held);   // live-bookable-01
const heldHtml = (on) => ("<div class=\"lp-card\" id=\"th-card\"><label class=\"check\" for=\"th-on\"><input type=\"checkbox\" id=\"th-on\" " + `${on ? "checked" : ""}` + "><span><b>" + i18n.phrase("I keep my Early Bird tables free", true) + "</b></span></label>\n    " + `${on ? "" : ("<p class=\"small\"><span class=\"warn\">" + i18n.phrase("Guests can't book you in Early Bird until this is on.", true) + "</span></p>")}` + "\n    <p class=\"small muted\">" + i18n.phrase("Guests book with Early Bird. Keep your Early Bird tables free on your own booking site.", true) + "</p><div id=\"th-msg\"></div></div>");
function wireHeld(venueId, vd) {   // od170-web-tick-01
  const box = document.getElementById("th-on"); if (!box) return;
  box.onchange = async () => {
    const on = box.checked; box.disabled = true;
    try { const r = await rpc("save_tables_held", { p_venue: venueId, p_on: on }); vd.tables_held = r && "tables_held" in r ? !!r.tables_held : on;
      document.getElementById("th-card").outerHTML = heldHtml(vd.tables_held); wireHeld(venueId, vd);
      document.querySelectorAll(".st[data-lb]").forEach((c) => { c.innerHTML = almostCell(bookOk(vd)); c.classList.toggle("almost", !bookOk(vd)); });   // live-bookable-01: the rows above and the sidebar badge follow the tick
      Portal.cachedVenue(venueId).bookable = bookOk(vd);
      if (document.querySelector(".st[data-lb]")) document.querySelectorAll(".pt-venue").forEach((pv) => { const em = pv.querySelector("em"); if (!bookOk(vd)) em?.remove(); else if (!em) pv.querySelector("b")?.insertAdjacentHTML("afterend", `<em>${i18n.ui("Live")}</em>`); }); }
    catch (e) { box.checked = !on; box.disabled = false; document.getElementById("th-msg").innerHTML = errNote(e); }
  };
}
// simp-web-biz-01 (simp-06, simp-21; owner 7 Dec 2026 "yes to all the simplify cards"): one list of your times with Change
// and Pause on each row, one "Add a time" button (the step-by-step setup), no number tiles, no Every week / Day by day
// switch, and "This week" under the times with Pause / Resume on each day (the Schedule page's deal_day calls, unchanged).
// ?view=day still opens the old day list by link.
const rulesToMeals = (rules) => { const g = new Map();   // owner-web-offer-simple-02: the running times, grouped
  for (const r of rules || []) { if (r == null || !(r.weekday >= 0 && r.weekday <= 6)) continue; const m = { meal: r.meal || "dinner", start: String(r.start || "").slice(0, 5), end: String(r.end || "").slice(0, 5), tables: r.tables_per_slot || 1, discount: Number.isInteger(r.discount) ? r.discount : null };
    // draft-pct-03: each time keeps its own % (venue_deal rules[].discount), so times with different % stay apart
    const k = [m.meal, m.start, m.end, m.tables, m.discount].join("|"); if (!g.has(k)) g.set(k, { ...m, weekdays: [] }); g.get(k).weekdays.push(+r.weekday); }
  return [...g.values()].map((m) => ({ ...m, weekdays: [...new Set(m.weekdays)].sort() })); };
// anytime-web-01 (owner 24 Dec 2026: "...ask for them to give one offer for any time so we can market them as 50 percent for these times and 20 for anytime"):
// the Anytime offer card under Your times: api.set_anytime_offer (p_percent one of offer_discounts, or null for none), read from listing_status.anytime.
// No anytime key in listing_status = a server without it: no card. The line is built from the numbers (window % = listing_status.discount).
const anytimeLine = (win, any) => (any && win ? i18n.phrase("%@% at these times · %@% anytime", false, `${win}`, `${any}`) : any ? i18n.phrase("%@% anytime", false, `${any}`) : win ? i18n.phrase("%@% at these times", false, `${win}`) : "");
const anytimeSees = (ls, any) => { const t = anytimeLine(ls.discount, any); return t ? i18n.phrase("Guests see: %@", false, t) : ""; };
// owner-conflicts-03: the select sits under the "Anytime offer" heading with no "Percent off" label, so "None" reads as no anytime offer,
// not as the offer's %; "Guests see" below gives the real %
const anytimeHtml = (ls) => (ls && "anytime" in ls ? ("<div class=\"lp-card\" id=\"at-card\"><div class=\"lp-fh\"><h2>" + i18n.phrase("Anytime offer", true) + "</h2></div>" + pctSelect("at-pct", ls.anytime?.discount ?? null, pctChoices(ls), "<option value=\"\">" + i18n.phrase("None", true) + "</option>", "")
  + "<p class=\"small\" id=\"at-line\">" + esc(anytimeSees(ls, ls.anytime?.discount ?? null)) + "</p><div id=\"at-msg\"></div><div class=\"btnrow\"><button class=\"btn line\" type=\"button\" id=\"at-save\">" + `${i18n.ui("Save")}` + "</button></div></div>") : "");
function wireAnytime(venueId, ls, saved = false) {
  const sel = document.getElementById("at-pct"), b = document.getElementById("at-save"); if (!sel || !b) return;
  const pick = () => (sel.value ? +sel.value : null);
  sel.onchange = () => { document.getElementById("at-line").textContent = anytimeSees(ls, pick()); };
  if (saved) document.getElementById("at-msg").innerHTML = note(i18n.phrase("Saved.", false), "ok");
  b.onclick = async () => {
    const msg = document.getElementById("at-msg"), p = pick(); b.disabled = true; msg.innerHTML = "";
    try {
      const r = await withTerms(venueId, () => rpc("set_anytime_offer", { p_venue: venueId, p_percent: p }));
      const ls2 = await rpc("listing_status", { p_venue: venueId }).catch(() => null);
      if (ls2 && "anytime" in ls2) Object.assign(ls, ls2); else ls.anytime = r && r.anytime && typeof r.anytime === "object" ? r.anytime : { discount: p, line: null };
      document.getElementById("at-card").outerHTML = anytimeHtml(ls); wireAnytime(venueId, ls, true);
    } catch (e) {
      const raw = `${e?.code || ""} ${e?.message || ""}`;
      msg.innerHTML = raw.includes("not_allowed") ? note(i18n.phrase("Only the restaurant's owner can do this.", false)) : raw.includes("anytime_discount") ? note(i18n.phrase("Pick an offer from the list.", false)) : errNote(e);
      b.disabled = false;
    }
  };
}
async function viewDealsTab(venueId, q) {
  setTitle(i18n.phrase("Offer", false));
  loadingPage(venueId, i18n.phrase("Loading your offer…", false));
  let d;
  try { d = await loadDeal(venueId); } catch (e) { return fail(venueId, e); }
  // draft-pct-03: not approved yet = the cards show the saved setup's times, days and tables (coordinator 24 Dec); the deal row's are stale until approval
  const { ls, prof, vd, cm, S, live } = d, rm = rulesToMeals(vd?.rules), meals = ls?.status !== "approved" && (S.setup.meals || []).length ? S.setup.meals : rm.length ? rm : S.setup.meals, paused = vd?.status === "paused";
  const offBill = i18n.phrase("instant savings on food and drink", false);   // food-and-drink-web-01
  // draft-pct-03: not approved yet = the % the owner saved (what goes for review); the deal row's % is stale until approval
  const pctN = ls?.status !== "approved" && Number.isInteger(ls?.discount) ? ls.discount : vd?.discount;
  const pct = pctN ? `${pctN}% ${offBill}` : "";
  // draft-pct-03: an approved offer shows each time's own % (it can differ by time); before approval, the saved one
  const mPct = (m) => (ls?.status === "approved" && Number.isInteger(m?.discount) ? `${m.discount}% ${offBill}` : pct);
  const addBtn = ("<a class=\"btn sm\" href=\"#/biz/deal/" + `${esc(venueId)}${ls.status === "approved" ? "?add=1" : ""}` + "\">" + i18n.phrase("Add a time", true) + "</a>");
  // offer-grid-05: listing.js is as offer-grid-04 (the grid fix is in dealsetup.js, OG_CSS)
  // offer-grid-04 (coordinator 24 Dec): an approved offer's % is changed on the fit flow's offer questions, next to Add a time (as bar() puts two buttons)
  const headBtns = ls.status === "approved" ? ("<div class=\"btnrow\" style=\"margin:0\">" + addBtn + "<a class=\"btn sm line\" href=\"#/biz/deal/" + `${esc(venueId)}` + "?offer=1\">" + i18n.phrase("Change your offer", true) + "</a></div>") : addBtn;
  let list = "", week = [];
  if (q.view === "day") {
    const days = await Promise.all(Array.from({ length: 14 }, (_, i) => { const date = isoDay(i); return rpc("deal_day", { p_venue: venueId, p_date: date, p_action: "status" }).then((r) => ({ date, ...r })).catch(() => null); }));
    const rows = days.filter((x) => x && (x.windows || []).length).flatMap((x) => x.windows.map((w) => ({ date: x.date, ...w })));
    list = rows.length ? rows.map((w) => ("<div class=\"lp-row\"><div class=\"lp-m\"><b>" + `${esc(dayLabel(w.date))}` + `${w.one_day ? (" " + i18n.phrase("(one day only)", true)) : ""}` + "</b><span>" + i18n.phrase("%@ · %@ to %@", true, `${esc(MEALS[w.meal] || "")}`, `${esc(time12(w.start))}`, `${esc(time12(w.end))}`) + "</span></div>\n        <div>" + `${w.discount ? ("<span class=\"deal\">" + i18n.phrase("%@% instant savings on food and drink", true, `${w.discount}`) + "</span>") : ""}` + "</div><div><small>" + i18n.phrase("Tables", true) + "</small>" + `${w.tables}` + "</div>" + `${statusCell(w.paused, live, !!ls?.live, bookOk(vd))}` + "\n        <div class=\"lp-act\"><a class=\"btn sm line\" href=\"" + `${hv(venueId, "schedule")}` + "\">" + `${i18n.ui("Change")}` + "</a></div></div>")).join("") : ("<p class=\"lp-note\">" + i18n.phrase("No offer in the next two weeks.", true) + "</p>");
  } else {
    list = meals.length ? meals.map((m, mi) => ("<div class=\"lp-row\"><div class=\"lp-m\"><b>" + `${esc(MEALS[m.meal] || i18n.phrase("Offer", false))}` + "</b><span>" + i18n.phrase("%@ · %@ to %@", true, `${esc(dayNames(m.weekdays))}`, `${esc(time12(m.start))}`, `${esc(time12(m.end))}`) + "</span></div>\n        <div>" + `${mPct(m) ? `<span class="deal">${esc(mPct(m))}</span>` : ""}` + "</div><div><small>" + i18n.phrase("Tables each time", true) + "</small>" + `${m.tables}` + "</div>" + `${statusCell(paused, live, !!ls?.live, bookOk(vd))}` + "\n        <div class=\"lp-act\"><a class=\"btn sm line\" href=\"" + `#/biz/deal/${esc(venueId)}${ls.status === "approved" ? `?edit=${mi}` : ""}` + "\">" + `${i18n.ui("Change")}` + "</a>" + `${live ? `<a class="btn sm line" href="${hv(venueId, "pause")}">${paused ? i18n.phrase("Resume", true) : i18n.ui("Pause")}</a>` : ""}` + "</div></div>")).join("")
      : ("<div class=\"center\" style=\"padding:24px 0\"><h3>" + i18n.phrase("No offer yet", true) + "</h3><p class=\"muted\">" + i18n.phrase("Pick the times you want to fill. Guests get up to 50% off at the tables you pick.", true) + "</p><div class=\"btnrow\" style=\"justify-content:center\">" + `${addBtn}` + "</div></div>");
    if (false) week = await Promise.all(Array.from({ length: 7 }, (_, i) => { const date = isoDay(i); return rpc("deal_day", { p_venue: venueId, p_date: date, p_action: "status" }).then((r) => ({ date, ...r })).catch(() => ({ date, windows: [], failed: true })); }));
  }
  const weekRows = week.filter((x) => (x.windows || []).length).map((x) => { const off = x.windows.every((w) => w.paused);
    return ("<div class=\"lp-row\"><div class=\"lp-m\"><b>" + `${esc(dayLabel(x.date))}` + "</b><span>" + `${x.windows.map((w) => i18n.phrase("%@ to %@%@", false, `${esc(time12(w.start))}`, `${esc(time12(w.end))}`, `${w.one_day ? (" " + i18n.phrase("(this day only)", true)) : ""}`)).join(", ")}` + "</span></div>\n      <div></div><div><small>" + i18n.phrase("Tables", true) + "</small>" + `${x.windows.map((w) => w.tables).join(", ")}` + "</div>" + `${statusCell(off, live, !!ls?.live, bookOk(vd))}` + "\n      <div class=\"lp-act\">" + `${live ? `<button class="btn sm line wk-day" type="button" data-date="${esc(x.date)}" data-act="${off ? "resume" : "pause"}">${off ? i18n.phrase("Resume", true) : i18n.ui("Pause")}</button>` : ""}` + "</div></div>"); }).join("");
  // od165-web-02: Your times fine print is simp-42's text (restaurants pick Food only or The whole bill)
  page(frame({ ...venueOf(venueId, ls, prof), bookable: bookOk(vd) }, "deals", i18n.phrase("Offer", false), ("\n    " + "\n    <div class=\"lp-card\"><div class=\"lp-fh\"><h2>" + i18n.phrase("Your times", true) + "</h2>" + `${meals.length || q.view === "day" ? headBtns : ""}` + "</div><div class=\"lp-rows\">" + `${list}` + "</div>\n      <p class=\"lp-fine\">" + i18n.phrase("Up to 50% off, at the tables and times you pick.", true) + "</p></div>\n    " +
    // anytime-web-01: the Anytime offer card, under Your times
    // fit-pilot-01 (owner, 25 Dec 2026: "the anytime is just for the reward on trivia not for general"): only a place that already set one still sees the card, to turn it off
    `${ls?.anytime?.discount ? anytimeHtml(ls) : ""}` + "\n    " + `${heldShown(vd) ? heldHtml(!!vd.tables_held) : ""}` + "\n    " + `${week.length ? ("<div class=\"lp-card\"><div class=\"lp-fh\"><h2>" + i18n.phrase("This week", true) + "</h2></div><div id=\"wk-msg\"></div><div class=\"lp-rows\">" + `${weekRows || (week.some((x) => x.failed) ? ("<p class=\"lp-note\">" + i18n.phrase("Couldn't load this week.", true) + " <a class=\"link\" href=\"" + hv(venueId, "deals", "&again=" + Date.now()) + "\">" + i18n.ui("Try again") + "</a></p>") : ("<p class=\"lp-note\">" + i18n.phrase("No offer this week.", true) + "</p>"))}` + "</div></div>") : ""}`)));
  document.querySelectorAll(".wk-day").forEach((b) => { b.onclick = async () => {
    b.disabled = true;
    try { await rpc("deal_day", { p_venue: venueId, p_date: b.dataset.date, p_action: b.dataset.act }); toast(b.dataset.act === "pause" ? i18n.phrase("Day paused.", false) : i18n.phrase("Day resumed.", false)); viewDealsTab(venueId, q); }
    catch (e) { document.getElementById("wk-msg").innerHTML = errNote(e); b.disabled = false; }
  }; });
  if (heldShown(vd)) wireHeld(venueId, vd);   // od170-web-tick-01
  // anytime-web-01
  wireAnytime(venueId, ls);
  if (q.tick && heldShown(vd)) { document.getElementById("th-card")?.scrollIntoView({ block: "center" }); document.getElementById("th-on")?.focus({ preventScroll: true }); }   // od170-web-tick-02: Today's "Go to the tick"
}

/* What's in your deal (0337, deal-scope-01): the app's DealCoverageRow + MenuSheet pick mode. Everything is on the deal by
   default; the restaurant takes things out by unticking them. Writes the same fields (api.save_deal_coverage): off_types
   (kinds left off; "drinks" when every drink is unticked) and off_items (single dishes left off, menu item ids). */
const fold = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const words = (s) => new Set(fold(s).split(/[^\p{L}]+/u).filter(Boolean));
const meets = (a, b) => [...a].some((w) => b.has(w));
// DealCover's drink words, copied from the app (Models/DealCover.swift, BEGIN/END DRINK WORDS and drinkSections etc.).
const ALCOHOL_WORDS = new Set(["wine", "wines", "vino", "beer", "beers", "cerveza", "cervezas", "cocktail", "cocktails", "spirit", "spirits",
  "whiskey", "whiskeys", "whisky", "whiskies", "bourbon", "bourbons", "scotch", "tequila", "tequilas", "mezcal", "mezcals", "sake", "soju",
  "liquor", "liquors", "liqueur", "liqueurs", "gin", "gins", "vodka", "vodkas", "rum", "rums", "prosecco", "champagne", "cava", "cider",
  "ciders", "lager", "lagers", "ale", "ales", "ipa", "ipas", "stout", "pilsner", "negroni", "spritz", "margarita", "margaritas", "martini",
  "martinis", "sangria", "mimosa", "mimosas", "aperol", "michelada", "paloma", "bellini", "mojito", "daiquiri", "highball", "shots"]);
const FOOD_WORDS = new Set(["sauce", "glaze", "glazed", "battered", "braised", "marinated", "vinaigrette", "reduction", "dressing", "jus",
  "penne", "pasta", "rigatoni", "spaghetti", "fettuccine", "pizza", "risotto", "shrimp", "shrimps", "prawn", "prawns", "camaron", "camarones",
  "crab", "lobster", "oyster", "oysters", "chicken", "pollo", "steak", "beef", "pork", "ribs", "rib", "wings", "fish", "salmon", "mussels",
  "clams", "cake", "cakes", "cupcake", "pie", "tart", "chili", "burger", "sausage", "bratwurst", "fries", "onion", "rings", "cheese", "fondue",
  "mushroom", "mushrooms", "chops", "duck", "lamb", "bread", "tiramisu", "sorbet", "gelato", "brisket", "tacos", "taco", "salad", "soup",
  "stew", "mole", "egg", "eggs", "roll", "rolls", "tray"]);
const FOOD_SECTION_WORDS = new Set(["bites", "snacks", "food", "plates", "appetizers", "starters", "kitchen", "sushi", "rolls", "pairing", "pairings", "tapas"]);
const DRINK_SECTIONS = new Set(["drink", "drinks", "beverage", "beverages", "cocktail", "cocktails", "wine", "wines", "beer", "beers", "spirits",
  "liquor", "whiskey", "whisky", "sake", "soju", "coffee", "coffees", "tea", "teas", "espresso", "juice", "juices", "smoothie", "smoothies",
  "shakes", "milkshakes", "soda", "sodas", "refreshments", "mocktails", "boba", "bubbles"]);
const DRINK_DISHES = new Set(["latte", "cappuccino", "espresso", "americano", "macchiato", "frappuccino", "smoothie", "lemonade", "soda",
  "milkshake", "mimosa", "sangria", "mojito", "kombucha", "martini", "negroni", "spritz", "boba", "horchata", "cola"]);
const DRINK_PHRASES = ["iced tea", "iced coffee", "hot chocolate", "soft drink"];
const ALCOHOL_FREE = ["non-alcoholic", "non alcoholic", "nonalcoholic", "alcohol-free", "alcohol free", "zero proof", "zero-proof", "n/a ",
  " na beer", "mocktail", "virgin ", "virjin ", "0.0%", "ginger ale", "ginger beer", "root beer", " mix ", " mix)", "(mix"];
const saysAlcoholFree = (t) => { const s = " " + fold(t) + " "; return ALCOHOL_FREE.some((p) => s.includes(p)); };
function isAlcohol(name, section) {
  if (saysAlcoholFree(section + " " + name)) return false;
  const dish = words(name), sec = words(section);
  const drinksSection = meets(sec, new Set([...ALCOHOL_WORDS, "drink", "drinks", "beverage", "beverages"])) && !meets(sec, FOOD_SECTION_WORDS);
  if (meets(dish, ALCOHOL_WORDS)) return drinksSection || !meets(dish, FOOD_WORDS);
  return drinksSection && meets(sec, ALCOHOL_WORDS) && !meets(dish, FOOD_WORDS);
}
const isDrinkWord = (name) => { const dish = words(name); return !meets(dish, FOOD_WORDS) && meets(dish, ALCOHOL_WORDS); };
const isDrink = (name, section) => meets(words(section), DRINK_SECTIONS) || meets(words(name), DRINK_DISHES)
  || DRINK_PHRASES.some((p) => fold(name).includes(p)) || isAlcohol(name, section) || isDrinkWord(name);
// A dish's key: its menu item id (lower case), else section and name (MenuPick.key).
const pickKey = (it, section) => (it.id ? String(it.id).toLowerCase() : `${fold(section)}|${fold(it.name)}`);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function coverageSummary(types, items) {
  types = types.filter((t) => t !== "drinks" && t !== "alcohol");   // food-and-drink-web-01
  if (!types.length && !items.length) return i18n.phrase("Covers all your food and drink.", false);
  const dishes = items.length ? [i18n.phrase("%@ dish%@", false, `${items.length}`, `${items.length === 1 ? "" : "es"}`)] : [];
  return (i18n.phrase("Covers the menu except", false) + " ") + [...types, ...dishes].join(" and ") + ".";
}
// The simple card first (the app's deal page): "Whole bill" or "Add a rule" (drinks at full price). Only "drinks" changes.
// simp-web-biz-01 (simp-42): no "best margin" promise
const BILL_HINT = { whole: i18n.phrase("The percent comes off everything: food and drinks. This is for all your offer tables.", false),
  rule: i18n.phrase("Drinks stay full price. This is for all your offer tables. To leave out some dishes, use the dish list below.", false) };
const billCardHtml = (rule) => ("<form class=\"lp-card\" id=\"wb-card\"><h2>" + i18n.phrase("What does the percent come off?", true) + "</h2>\n    <div class=\"lp-seg\" role=\"radiogroup\" aria-label=\"" + i18n.phrase("What does the percent come off?", true) + "\"><button type=\"button\" class=\"wb-pill " + `${rule ? "on" : ""}` + "\" data-v=\"rule\" role=\"radio\" aria-checked=\"" + `${rule}` + "\">" + i18n.phrase("Food only", true) + "</button><button type=\"button\" class=\"wb-pill " + `${rule ? "" : "on"}` + "\" data-v=\"whole\" role=\"radio\" aria-checked=\"" + `${!rule}` + "\">" + i18n.phrase("Whole bill", true) + "</button></div>\n    <p class=\"wb-line\" id=\"wb-line\" " + `${rule ? "" : "hidden"}` + "><b>" + i18n.phrase("Drinks are full price", true) + "</b></p>\n    <p class=\"small muted\" id=\"wb-hint\">" + `${esc(BILL_HINT[rule ? "rule" : "whole"])}` + "</p>\n    <div id=\"wb-msg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"submit\">" + `${i18n.ui("Save")}` + "</button></div></form>");
const coverageHtml = (vd) => ("<div class=\"lp-card\" id=\"dc-card\"><div class=\"lp-rows\"><div class=\"lp-row dc-row\"><div class=\"lp-m\"><b>" + i18n.phrase("What's in your offer", true) + "</b><span id=\"dc-sum\">" + `${esc(coverageSummary(vd.off_types || [], vd.off_items || []))}` + "</span></div>\n    <div class=\"lp-act\"><button class=\"btn sm line\" type=\"button\" id=\"dc-edit\">" + `${i18n.ui("Edit")}` + "</button></div></div></div><div id=\"dc-msg\"></div><form id=\"dc-panel\" hidden></form></div>");

function wireCoverage(venueId, vd) {
  let types = [...(vd.off_types || [])], items = [...(vd.off_items || [])];
  const msg = document.getElementById("dc-msg"), panel = document.getElementById("dc-panel"), edit = document.getElementById("dc-edit");
  const close = () => { panel.hidden = true; panel.innerHTML = ""; edit.hidden = false; };
  // food-and-drink-web-01: no Food only / Whole bill card; drinks are always in. Single dishes can still be left out.
  const redraw = () => { document.getElementById("dc-sum").textContent = coverageSummary(types, items); };
  edit.onclick = async () => {
    msg.innerHTML = "";
    edit.disabled = true;
    let menu;
    try { menu = await rpc("venue_menu", { p_venue: venueId }); } catch (e) { msg.innerHTML = errNote(e); edit.disabled = false; return; }
    edit.disabled = false;
    const sections = (menu?.sections || []).filter((s) => (s.items || []).length);
    if (!sections.length) { msg.innerHTML = note(i18n.phrase("Your menu isn't on Early Bird yet. Add it first, then tick what's in your offer.", false)); return; }
    // the drinks (drinkKeys) and what's out already: the dishes left off, plus every drink when "drinks" is left off
    const drinks = new Set(sections.flatMap((s) => s.items.filter((it) => it.is_drink ?? isDrink(it.name, s.name)).map((it) => pickKey(it, s.name))));
    const off = new Set(items.map((x) => String(x).toLowerCase()));
    panel.innerHTML = ("<p class=\"small muted\">" + i18n.phrase("Ticked dishes are in your offer. Untick a dish to leave it out.", true) + "</p>\n      " + `${sections.map((s) => `<div class="lp-sectionh"><h3>${esc(s.name)}</h3></div>${s.items.map((it) => { const k = pickKey(it, s.name);
        return `<label class="check"><input type="checkbox" data-k="${esc(k)}" ${drinks.has(k) ? "data-drink" : ""} ${off.has(k) ? "" : "checked"}><span>${esc(it.name)}</span></label>`; }).join("")}`).join("")}` + "\n      <div id=\"dc-pmsg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"submit\">" + `${i18n.ui("Save")}` + "</button><button class=\"btn line\" type=\"button\" id=\"dc-cancel\">" + `${i18n.ui("Cancel")}` + "</button></div>");
    panel.hidden = false; edit.hidden = true;
    document.getElementById("dc-cancel").onclick = close;
    panel.onsubmit = (e) => {
      e.preventDefault();
      busyForm(panel, async () => {
        const out = new Set([...panel.querySelectorAll("input[data-k]")].filter((b) => !b.checked).map((b) => b.dataset.k));
        // exclusions(): keep kinds the ticks can't edit; every drink out = "drinks" (future drinks stay out too), and then
        // the drinks aren't listed one by one. No drinks on the menu: the switch sets "drinks" itself.
        const t = new Set(types); t.delete("drinks"); t.delete("alcohol");   // food-and-drink-web-01: drinks are never left off as a kind
        const ids = [...out].filter((k) => UUID_RE.test(k)).sort();
        try {
          const r = await rpc("save_deal_coverage", { p_venue: venueId, p_off_types: [...t].sort(), p_off_items: ids });
          types = r?.off_types || []; items = r?.off_items || [];
          close(); redraw(); toast(i18n.phrase("Saved. Guests get the offer only on what's in it.", false));
        } catch (err) { document.getElementById("dc-pmsg").innerHTML = errNote(err); }
      });
    };
  };
}

/* Add a deal: every week (the setup page's editor, quick_deal) or one day only (deal_one_day). */
async function viewDealTab(venueId, q) {
  if (q.view !== "one") { location.replace(`#/biz/v/${venueId}?tab=deals`); return; }   // owner-web-offer-simple-02: changes happen on "Check your offer"
  setTitle(i18n.phrase("Add an offer", false));
  loadingPage(venueId, i18n.phrase("Loading…", false));
  let d;
  try { d = await loadDeal(venueId); } catch (e) { return fail(venueId, e); }
  const { ls, prof, vd, S, live } = d, one = q.view === "one";
  const dayOpts = Array.from({ length: 14 }, (_, i) => `<option value="${isoDay(i)}">${esc(i === 0 ? (i18n.phrase("Today,", false) + " ") + dayLabel(isoDay(0)) : dayLabel(isoDay(i)))}</option>`).join("");
  const sel = (id, label, opts) => `<label class="field"><span>${label}</span><select id="${id}">${opts}</select></label>`;
  const oneDay = ("<div class=\"lp-card\"><div class=\"lp-fh\"><h2>" + i18n.phrase("One day only", true) + "</h2><span class=\"muted small\">" + i18n.phrase("Up to 50% off.", true) + "</span></div>\n      " + `${live ? (`${sel("od-day", i18n.phrase("Day", false), dayOpts)}` + "<div class=\"lp-grid\">" + `${sel("od-from", i18n.phrase("From", false), timeOpts("17:00"))}` + `${sel("od-to", i18n.phrase("To", false), timeOpts("18:30"))}` + "</div>\n      <div class=\"lp-grid\">" + `${sel("od-tables", i18n.phrase("Tables", false), [1, 2, 3, 4, 5].map((n) => `<option ${n === 2 ? "selected" : ""}>${n}</option>`).join(""))}` + `${pctSelect("od-pct", null, pctChoices(ls), ("<option value=\"\">" + i18n.phrase("Same as every week%@", true, `${vd?.discount ? ` (${vd.discount}%)` : ""}`) + "</option>"))}` + "</div>\n      <div id=\"od-msg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"button\" id=\"od-add\">" + i18n.phrase("Add for this day", true) + "</button></div><h4>" + i18n.phrase("On that day", true) + "</h4><div class=\"lp-rows\" id=\"od-list\"><p class=\"loading\">" + `${i18n.ui("Loading…")}` + "</p></div>")
      : note(i18n.phrase("You can add a one-day offer once your listing is live.", false), "info")}` + "</div>");
  const weekly = ("<div class=\"lp-card\"><div class=\"lp-fh\"><h2>" + i18n.phrase("Set your offer", true) + "</h2><span class=\"muted small\">" + i18n.phrase("Up to 50% off.", true) + "</span></div>" + `${dealEditorHtml(S.setup, ls)}` + "\n      " + `${live ? pledgeBox(ls.pledge || {}, ls.venue_name) : ""}` + "</div>");
  page(frame(venueOf(venueId, ls, prof), "deals", i18n.phrase("Add an offer", false), `
    ${bar(("<div class=\"lp-seg\"><a class=\"" + `${one ? "" : "on"}` + "\" href=\"" + `${hv(venueId, "deal")}` + "\">" + i18n.phrase("Every week", true) + "</a><a class=\"" + `${one ? "on" : ""}` + "\" href=\"" + `${hv(venueId, "deal", "&view=one")}` + "\">" + i18n.phrase("One day only", true) + "</a></div>"), `<a class="btn line sm" href="${hv(venueId, "deals")}">${i18n.ui("Cancel")}</a>`)}
    ${one ? oneDay : weekly}`));
  if (!one) return wireDeal(venueId, S, ls);
  if (!live) return;
  const list = document.getElementById("od-list"), msg = document.getElementById("od-msg"), dayEl = document.getElementById("od-day");
  const loadDay = async () => {
    try {
      const r = await rpc("deal_one_day", { p_venue: venueId, p_date: dayEl.value, p_action: "status" });
      list.innerHTML = (r.windows || []).length ? r.windows.map((w) => ("<div class=\"lp-row\"><div class=\"lp-m\"><b>" + `${esc(MEALS[w.meal] || "")}` + "</b><span>" + i18n.phrase("%@ to %@%@", true, `${esc(time12(w.start))}`, `${esc(time12(w.end))}`, `${w.one_day ? (" " + i18n.phrase("· this day only", true)) : ""}`) + "</span></div>\n        <div>" + `${w.discount ? ("<span class=\"deal\">" + i18n.phrase("%@% instant savings on food and drink", true, `${w.discount}`) + "</span>") : ""}` + "</div><div><small>" + i18n.phrase("Tables", true) + "</small>" + `${w.tables}` + "</div><span></span>\n        <div class=\"lp-act\">" + `${w.one_day ? `<button class="btn sm line od-rm" type="button" data-start="${esc(w.start)}">${i18n.ui("Remove")}</button>` : ""}` + "</div></div>")).join("") : ("<p class=\"lp-note\">" + i18n.phrase("No offer on this day.", true) + "</p>");
      list.querySelectorAll(".od-rm").forEach((b) => { b.onclick = async () => {
        try { await rpc("deal_one_day", { p_venue: venueId, p_date: dayEl.value, p_action: "remove", p_start: b.dataset.start }); toast(i18n.phrase("Removed.", false)); loadDay(); } catch (e) { msg.innerHTML = errNote(e); }
      }; });
    } catch (e) { list.innerHTML = errNote(e); }
  };
  dayEl.onchange = loadDay; loadDay();
  document.getElementById("od-add").onclick = async (e) => {
    const pct = document.getElementById("od-pct").value;
    e.target.disabled = true;
    try {
      await withTerms(venueId, () => rpc("deal_one_day", { p_venue: venueId, p_date: dayEl.value, p_action: "add", p_start: document.getElementById("od-from").value, p_end: document.getElementById("od-to").value,
        p_tables: +document.getElementById("od-tables").value, ...(pct ? { p_discount: +pct } : {}) }));
      msg.innerHTML = note(i18n.phrase("Added. Diners see it now.", false), "ok"); toast(i18n.phrase("Offer added.", false)); loadDay();
    } catch (err) { msg.innerHTML = errNote(err); }
    e.target.disabled = false;
  };
}

/* Schedule: each day's deal times with their tables (deal_day), for this week or next. */
async function viewScheduleTab(venueId, q) {
  setTitle(i18n.tr("Schedule"));
  loadingPage(venueId, i18n.phrase("Loading your schedule…", false));
  let d;
  try { d = await loadDeal(venueId); } catch (e) { return fail(venueId, e); }
  const { ls, prof, cm, live, vd } = d, next = q.week === "next", from = next ? 7 : 0;
  const days = (await Promise.all(Array.from({ length: 7 }, (_, i) => { const date = isoDay(from + i); return rpc("deal_day", { p_venue: venueId, p_date: date, p_action: "status" }).then((r) => ({ date, ...r })).catch(() => ({ date, windows: [], bad: true })); })));
  const wins = days.flatMap((x) => x.windows || []);
  const body = days.map((x) => `<div class="lp-card"><div class="lp-fh"><h3>${esc(dayLabel(x.date))}</h3>${live && (x.windows || []).length ? `<button class="btn sm line sc-day" type="button" data-date="${esc(x.date)}" data-act="${(x.windows || []).every((w) => w.paused) ? "resume" : "pause"}">${(x.windows || []).every((w) => w.paused) ? i18n.phrase("Resume this day", true) : i18n.phrase("Pause this day", true)}</button>` : ""}</div>
      ${(x.windows || []).length ? `<div class="lp-rows">${x.windows.map((w) => ("<div class=\"lp-row\"><div class=\"lp-m\"><b>" + i18n.phrase("%@ to %@", true, `${esc(time12(w.start))}`, `${esc(time12(w.end))}`) + "</b><span>" + `${esc(MEALS[w.meal] || "")}` + `${w.one_day ? (" " + i18n.phrase("· this day only", true)) : ""}` + "</span></div>\n        <div>" + `${w.discount ? ("<span class=\"deal\">" + i18n.phrase("%@% instant savings on food and drink", true, `${w.discount}`) + "</span>") : ""}` + "</div>\n        <div><small>" + i18n.phrase("Tables each time%@", true, `${w.tables_changed ? (" " + i18n.phrase("(changed today)", true)) : ""}`) + "</small>" + `${live ? ("<input class=\"sc-t\" type=\"number\" min=\"1\" max=\"5\" value=\"" + `${w.tables}` + "\" aria-label=\"" + i18n.phrase("Tables each time", true) + "\" style=\"width:72px;font-size:16px;padding:6px 8px\" data-date=\"" + `${esc(x.date)}` + "\" data-meal=\"" + `${esc(w.meal)}` + "\" data-start=\"" + `${esc(w.start)}` + "\" data-was=\"" + `${w.tables}` + "\">") : w.tables}` + "</div>\n        " + `${statusCell(w.paused, live, !!ls?.live, bookOk(vd))}` + "<div class=\"lp-act\">" + `${live ? ("<button class=\"btn sm line sc-tsave\" type=\"button\">" + i18n.phrase("Save tables", true) + "</button>") : ""}` + "</div></div>")).join("")}</div>` : `<p class="lp-note">${x.bad ? i18n.phrase("Not available for this day.", true) : i18n.phrase("No offer on this day.", true)}</p>`}</div>`).join("");
  page(frame(venueOf(venueId, ls, prof), "schedule", i18n.phrase("Schedule", false), `
    ${bar(("<div class=\"lp-seg\"><a class=\"" + `${next ? "" : "on"}` + "\" href=\"" + `${hv(venueId, "schedule")}` + "\">" + i18n.phrase("This week", true) + "</a><a class=\"" + `${next ? "on" : ""}` + "\" href=\"" + `${hv(venueId, "schedule", "&week=next")}` + "\">" + i18n.phrase("Next week", true) + "</a></div>"), `<a class="btn line sm" href="${hv(venueId, "deals")}">${i18n.ui("Offers")}</a>`)}
    <div class="lp-tiles">${tile(i18n.phrase("Days with an offer", false), String(days.filter((x) => (x.windows || []).length).length), i18n.phrase("of 7", false))}${tile(i18n.phrase("Offer times", false), String(wins.length), next ? i18n.phrase("next week", false) : i18n.phrase("this week", false))}${tile(i18n.phrase("Paused times", false), String(wins.filter((w) => w.paused).length), "")}${tile(i18n.phrase("Most tables", false), wins.length ? String(Math.max(...wins.map((w) => w.tables))) : "–", i18n.phrase("in one window", false))}</div>
    ${cm?.message ? `<div class="msg info">${esc(cm.message)}</div>` : ""}
    ${live ? "" : note(i18n.phrase("You can change tables and pause days once your listing is live.", false), "info")}
    <div id="sc-msg"></div>${body}`));
  const msg = document.getElementById("sc-msg");
  document.querySelectorAll(".sc-day").forEach((b) => { b.onclick = async () => {
    b.disabled = true;
    try { await rpc("deal_day", { p_venue: venueId, p_date: b.dataset.date, p_action: b.dataset.act }); toast(b.dataset.act === "pause" ? i18n.phrase("Day paused.", false) : i18n.phrase("Day resumed.", false)); viewScheduleTab(venueId, q); }
    catch (e) { msg.innerHTML = errNote(e); b.disabled = false; }
  }; });
  document.querySelectorAll(".sc-tsave").forEach((b) => { b.onclick = async () => {
    const i = b.closest(".lp-row").querySelector(".sc-t"), n = Math.round(Number(i.value));
    if (!(n >= 1 && n <= 5)) { msg.innerHTML = note(i18n.phrase("Use 1 to 5 tables.", false)); return; }
    b.disabled = true;
    try { await rpc("deal_day", { p_venue: venueId, p_date: i.dataset.date, p_action: "tables", p_meal: i.dataset.meal, p_start: i.dataset.start, p_tables: n }); toast(i18n.phrase("Tables saved.", false)); viewScheduleTab(venueId, q); }
    catch (e) { msg.innerHTML = errNote(e); b.disabled = false; }
  }; });
}

/* Pause: the whole deal (set_deal_status) or one day (deal_day). Guests already booked keep their tables. */
async function viewPauseTab(venueId, q) {
  setTitle(i18n.tr("Pause"));
  loadingPage(venueId, i18n.phrase("Loading…", false));
  let d;
  try { d = await loadDeal(venueId); } catch (e) { return fail(venueId, e); }
  const { ls, prof, vd, live } = d, paused = vd?.status === "paused", held = !!ls?.held_by_early_bird;   // pause-web-01 (0741)
  const dayOpts = Array.from({ length: 14 }, (_, i) => `<option value="${isoDay(i)}">${esc(i === 0 ? (i18n.phrase("Today,", false) + " ") + dayLabel(isoDay(0)) : dayLabel(isoDay(i)))}</option>`).join("");
  page(frame(venueOf(venueId, ls, prof), "deals", i18n.phrase("Pause", false), ("\n    " + `${bar("", ("<a class=\"btn line sm\" href=\"" + `${hv(venueId, "deals")}` + "\">" + i18n.phrase("Back to offers", true) + "</a>"))}` + "\n    " + `${!live || !vd ? note(i18n.phrase("You can pause once your listing is live and your offer is saved.", false), "info") : ""}` + "\n    <div class=\"lp-pause\">\n      <div class=\"lp-card\"><h2>" + `${paused ? i18n.phrase("Your offer is paused", true) : i18n.phrase("Pause your offer?", true)}` + "</h2>\n        <p class=\"muted\">" + `${paused ? i18n.phrase("Guests can't book new tables. Guests already booked still get their offer.", true) : i18n.phrase("Guests can't book new tables until you resume. Guests already booked still get their offer.", true)}` + "</p>\n        <div id=\"pz-msg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"button\" id=\"pz-all\" " + `${live && vd ? "" : "disabled"}` + ">" + `${paused ? i18n.phrase("Resume offer", true) : i18n.phrase("Pause offer", true)}` + "</button><a class=\"btn line\" href=\"" + `${hv(venueId, "deals")}` + "\">" + `${paused ? i18n.phrase("Keep it paused", true) : i18n.phrase("Keep it live", true)}` + "</a></div></div>\n      <div class=\"lp-card\"><h2>" + i18n.phrase("Pause one day", true) + "</h2>\n        <label class=\"field\"><span>" + i18n.phrase("Day", true) + "</span><select id=\"pz-day\">" + `${dayOpts}` + "</select></label>\n        <p class=\"muted small\" id=\"pz-state\" style=\"margin-top:10px\"></p>\n        <div id=\"pz-dmsg\"></div><div class=\"btnrow\"><button class=\"btn\" type=\"button\" id=\"pz-d\" " + `${live && vd ? "" : "disabled"}` + ">" + i18n.phrase("Pause this day", true) + "</button></div>\n        <p class=\"lp-fine\">" + i18n.phrase("Every other day stays live. You can resume any time.", true) + "</p></div></div>\n    <p class=\"lp-note\">" + i18n.phrase("Paused: your offer doesn't show to guests and no new tables are booked.", true) + "</p>")));
  const msg = document.getElementById("pz-msg"), dmsg = document.getElementById("pz-dmsg");
  document.getElementById("pz-all").onclick = async (e) => {
    e.target.disabled = true;
    try { await rpc("set_deal_status", { p_venue: venueId, p_status: paused ? "live" : "paused" }); toast(paused ? i18n.phrase("Offer resumed.", false) : i18n.phrase("Offer paused.", false)); viewPauseTab(venueId, q); }
    catch (err) { if (/hidden_by_early_bird/.test(`${err?.code || ""} ${err?.message || ""}`)) return heldCard(); msg.innerHTML = errNote(err); e.target.disabled = false; }
  };
  // pause-web-01: Early Bird has paused this place (0603 hold / 0740 lock): no Resume here, plain words instead of an error.
  function heldCard() {
    const b = document.getElementById("pz-all"); if (!b) return;
    const keep = b.nextElementSibling; if (keep) keep.textContent = i18n.phrase("Back to offers", false);
    b.remove(); msg.innerHTML = note(ERRS.hidden_by_early_bird, "info");
  }
  if (held && paused) heldCard();
  if (!(live && vd)) return;
  const dayEl = document.getElementById("pz-day"), dbtn = document.getElementById("pz-d"), st = document.getElementById("pz-state");
  let mode = "pause";
  const refresh = async () => {
    try {
      const r = await rpc("deal_day", { p_venue: venueId, p_date: dayEl.value, p_action: "status" }), ws = r.windows || [];
      if (!ws.length) { st.textContent = i18n.phrase("No offer on this day.", false); dbtn.disabled = true; return; }
      mode = ws.every((w) => w.paused) ? "resume" : "pause"; dbtn.disabled = false; dbtn.textContent = mode === "pause" ? i18n.phrase("Pause this day", false) : i18n.phrase("Resume this day", false);
      st.textContent = mode === "pause" ? i18n.phrase("Guests can't book %@ until you resume it. Bookings already made stay.", false, `${dayLabel(dayEl.value)}`) : i18n.phrase("%@ is paused.", false, `${dayLabel(dayEl.value)}`);
    } catch (e) { st.textContent = ""; dmsg.innerHTML = errNote(e); }
  };
  dayEl.onchange = refresh; refresh();
  dbtn.onclick = async () => {
    dbtn.disabled = true;
    try { await rpc("deal_day", { p_venue: venueId, p_date: dayEl.value, p_action: mode }); toast(mode === "pause" ? i18n.phrase("Day paused.", false) : i18n.phrase("Day resumed.", false)); dmsg.innerHTML = ""; refresh(); }
    catch (e) { dmsg.innerHTML = errNote(e); dbtn.disabled = false; }
  };
}
