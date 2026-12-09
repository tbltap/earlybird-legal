// errfirst-web-01: errors that need another step first say which, with a button to it (biz.js errNote)
// Early Bird for restaurants: home (your restaurants), find / claim, add a restaurant, proof documents, terms.
// Split verbatim out of biz.js (29 Nov 2026), then re-skinned (W6) to the approved mock-ups: the slide-in panel over a dimmed
// restaurants page (list-*.html) and the sign-in card (restaurants-list.html). Logic, server calls, their order, the error maps
// and every claim / terms sentence are unchanged; only the markup around them is new. Layout: /assets/css/onboard.css.
import { errText, note, uid, fname, prepareImage, upload, myClaims, confirmInline, errNote } from "./biz.js?v=20261208fd2";
import { showRaw } from "../app.js?v=20261208fd2";
const EB = window.EB;
const { CFG, Auth, rpc, esc, ic, showPage, toast, go, navigate, setTitle, friendly, viewSignIn, time12 } = EB;

export const TERMS_VERSION = "2026-11-28.earlybird-restaurant-v7"; // fallback only: the server records its own current version (restaurant.terms_version)

/* ───────────────────────────── the frame: bar, slide-in panel, sign-in card ───────────────────────────── */
// The layout file loads once, the first time any of these screens (or the terms box on the listing page) draws.
export const ensureCss = () => {
  if (document.getElementById("css-onboard")) return;
  const l = document.createElement("link"); l.id = "css-onboard"; l.rel = "stylesheet"; l.href = "/assets/css/onboard.css?v=20261208fd2"; document.head.appendChild(l);
};
ensureCss();
const LOGO = `<a class="logo" href="/restaurants/"><img src="/img/bird-mark-gradient.png?v=20261208fd2" alt="" width="34" height="28">Early Bird <small>for restaurants</small></a>`;
const topBar = () => `<header class="top ob-top"><div class="wrap">${LOGO}
  <nav class="nav" aria-label="For restaurants"><a href="/restaurants/how-it-works/">How it works</a><a href="/restaurants/faq/">FAQ</a><a href="/restaurants/contact/">Talk to us</a></nav>
  <div class="right"><a class="hide-sm link" href="/">For guests</a>${Auth.session() ? `<a class="btn line sm" href="#/biz">Your restaurants</a>` : `<a class="btn line sm hide-sm" href="#/signin?next=${encodeURIComponent("#/biz")}">Log in</a><a class="btn navy sm" href="#/biz/start">List your restaurant</a>`}</div></div></header>`;
const minBar = () => `<header class="ls-min ob-top"><div class="wrap">${LOGO}<a class="btn line sm" href="/restaurants/contact/">Need help?</a></div></header>`;
const foot = `<footer class="ob-foot"><div class="wrap foot-low">${LOGO.replace(" <small>for restaurants</small>", "")}
  <a href="/restaurants/how-it-works/">How it works</a><a href="/restaurants/faq/">Restaurant FAQ</a><a href="/restaurants/contact/">Talk to us</a><a href="../restaurant-terms.html">Restaurant Terms</a><a href="../privacy.html">Privacy</a><a href="../support.html">Support</a></div></footer>`;
// The live flow's steps: find → you (name, role, ticks) → proof → set up the listing. Round 3: no "of 4" and no 4-dot bar.
// A new restaurant goes from step 2 straight to the deal setup and the listing page (their own screens and counters), so
// "Step 2 of 4" never reached 3 or 4. The label now says only the step it is on: "Step 2 · About you".
const STEPS = ["Find your place", "About you", "Proof you run it", "Set up your listing"];
const progressHtml = (n) => `<p class="stepnum" id="ob-step">Step ${n} · ${STEPS[n - 1]}</p>`;
const setStep = (n) => {
  const s = document.getElementById("ob-step"); if (s) s.textContent = `Step ${n} · ${STEPS[n - 1]}`;
};
// The slide-in panel over a dimmed restaurants page. simp-web-biz-01 (simp-08): no "Fill your empty tables" promise.
function panel(body, { step = 0, backHref = "", label = "List your restaurant", compact = "" } = {}) {
  ensureCss();
  showRaw(`${topBar()}<main class="ob ls-scene">
    <div class="ls-bgpage wrap" aria-hidden="true"><p class="eyebrow">For restaurants</p><p class="h1like">Pick your times. Guests book your tables for up to 50% off.</p>
      <p class="lead">You set the incentive, the times and how many tables.</p>
      <img class="ob-bgimg" src="/assets/img/generated/hero-restaurants.jpg" alt=""></div>
    <div class="ls-dim"></div>
    <section class="ls-panel" aria-label="${esc(label)}">
      <div class="ls-bar">${backHref ? `<a class="ls-back" href="${backHref}">← Back</a>` : "<span></span>"}${compact ? `<span class="ls-stepline" id="ob-step">${esc(compact)}</span>` : ""}<a class="ls-x" href="/restaurants/" aria-label="Close">✕</a></div>
      ${step && !compact ? progressHtml(step) : ""}
      <div class="ob-body">${body.includes("<h2") ? body.replace("<h2", "<h1").replace(/<\/h2>/, "</h1>") : `<h1 class="ob-sr">${esc(label)}</h1>${body}`}</div>
      <p class="ls-foot small muted"><a class="link" href="/restaurants/contact/">Rather talk to us?</a></p>
    </section></main>${foot}`);
}
// The sign-in card: one rounded card under a minimal bar.
function cardPage(body, { one = true, cls = "" } = {}) {
  ensureCss();
  showRaw(`${minBar()}<main class="ob ls-login"><section class="ls-card ${one ? "ls-one" : ""} ${cls}">${body}</section></main>${foot}`);
}
// The restaurant price, shown before any box that accepts the Restaurant Terms (owner rule). Founding 100 (owner, 2 Dec
// 2026; Restaurant Terms §2 #founding-offer): founding-price-02: the numbers come from api.founding_offer ($2 per guest we bring, 2 months free, then $20 a month).
// The count comes from the server (api.founding_offer, 0596); once the 100 places are gone the standard price shows.
let FOUNDING = null;
rpc("founding_offer").then((x) => { FOUNDING = x || null; }).catch(() => {});
// waitlist (0608): "Y diners in Santa Monica are waiting", only when the server shows the count (50 or more)
let WAITING = null;
rpc("waitlist_stats").then((x) => { WAITING = (x?.cities || []).find((c) => c.slug === "santa-monica" && c.shown && c.count) || null; }).catch(() => {});
const usd = (c) => "$" + (c % 100 ? (c / 100).toFixed(2) : String(c / 100));   // founding-price-02
const priceBox = () => {
  const f = FOUNDING, closed = f && f.open === false;
  const left = f && f.open && f.left < f.limit ? `<br><span class="muted">${f.left} founding place${f.left === 1 ? "" : "s"} left.</span>` : "";
  const wait = WAITING ? `<br><span class="muted">${Number(WAITING.count).toLocaleString("en-US")} diners in ${esc(WAITING.name)} are waiting.</span>` : "";
  // od165-web-02 (owner 7 Dec 2026, od-165): founding price line says you pay for guests who check in (no promise)
  return closed
    ? `<div class="price-box ob-price" role="group" aria-label="Restaurant price">
    <div class="price-opt"><span><b>${usd(f.standard_seat_cents ?? 200)} per guest we bring, plus ${usd(f.monthly_cents ?? 2000)} a month</b><br><span class="muted">Billed monthly, after the visit. Only for guests who came.</span></span></div>
  </div>
  <p class="small muted ob-price-note">Free to list. No setup fee. The Founding 100 places are taken.</p>`
    : `<div class="price-box ob-price" role="group" aria-label="Restaurant price">
    <div class="price-opt"><span><b>${usd(f?.seat_cents ?? 200)} for each guest we bring</b><br><span class="muted">Founding 100 price, billed monthly. A party of 5 is ${usd(5 * (f?.seat_cents ?? 200))}, so you only pay for guests who check in. Your place is held when you join. ${f?.free_months ?? 2} months free from the day your first incentivized table goes live, rounded up to the end of the month, then ${usd(f?.monthly_cents ?? 2000)} a month. Nothing is charged before then.</span>${left}${wait}</span></div>
  </div>
  <p class="small muted ob-price-note">Free to list. No setup fee. For the first 100 restaurants. <a href="../restaurant-terms.html#founding-offer" target="_blank" rel="noopener">Founding offer terms</a></p>`;
};

/* ───────────────────────────── home: pitch, or your restaurants ───────────────────────────── */
export async function viewBizHome() {
  setTitle("List your restaurant");
  if (!Auth.session()) {
    cardPage(conciergeHomeHtml(), { one: false, cls: "ls-gate" });
    return;
  }
  cardPage(`<p class="loading">Loading your restaurants…</p>`);
  // canonical-places: a closed restaurant is gone from the list (same rule as the app and api.my_venues).
  const claims = (await myClaims()).filter((c) => c.status !== "withdrawn" && c.venue_status !== "closed");
  const row = (c) => {
    const st = c.status === "pending" && !c.is_new_venue ? "Waiting for your document" : c.status === "rejected" ? "Not approved" : c.listing_status === "approved" ? (c.venue_status === "live" ? "Live" : "Paused") : c.listing_status === "submitted" ? "Being checked" : c.listing_status === "sent_back" ? "Needs changes" : "Setting up";
    const href = c.venue_id && (c.status === "approved" || c.is_new_venue) ? `#/biz/v/${c.venue_id}${st === "Live" ? "?tab=bookings" : ""}` : `#/biz/claim/${c.id}`;
    const k = st === "Live" ? "live" : st === "Not approved" ? "bad" : st === "Being checked" ? "check" : "setup";
    return `<li><a class="ls-rrow" href="${href}"><div><b>${esc(c.venue_name || "Your restaurant")}</b><br><span class="muted small">${esc(c.venue_address || "")}</span></div><span class="ls-st ${k}">${esc(st)}</span><span class="btn line sm" aria-hidden="true">Open</span></a></li>`;
  };
  cardPage(`<p class="eyebrow">For restaurants</p><h1>Your restaurants</h1>
    ${claims.length ? `<ul class="ls-rlist">${claims.map(row).join("")}</ul>` : `<div class="ob-empty"><h2>Set up your restaurant.</h2><p class="muted">Find or add it, upload your menu, then choose the times you want to fill and the rules for your incentivized tables. We do the pricing and listing work around those answers.</p><a class="btn lg block" href="#/biz/start">Find and claim your restaurant</a><a class="btn line lg block" href="#/biz/new" data-ev="biz-new">New to Early Bird? Add your restaurant</a></div>`}
    ${claims.length ? `<a class="btn line lg block" href="#/biz/start">Add another restaurant</a>` : ""}
    <p class="fine">Free to list. <a class="link" href="#/biz/why">How Early Bird works</a></p>`);
}
// simp-web-biz-01 (simp-42): no "drinks stay full price" / "best margin" line
function conciergeHomeHtml() {
  return `<div class="ls-head"><p class="eyebrow">Early Bird for restaurants</p><h1>Add, claim or manage your restaurant</h1></div>
    <div class="ob-acts">
      <p class="ls-lead">Free to list. Sign in to see your restaurants, find yours to claim it, or add it if it's new.</p>
      <p class="ls-lead" data-set="restaurant-pitch-message-01">Early Bird brings more guests through your door in the windows you choose. You set how many tables, which times, and the incentive. A small price incentive plus more guests can turn capacity you aren’t using into profit.</p>
      <p class="ls-lead small muted"><i>A full room sells itself. When there’s atmosphere, guests relax, feel at home, and are in the mood to treat themselves.</i></p>
      <a class="btn lg block" href="#/signin?next=${encodeURIComponent("#/biz")}" data-ev="biz-signin">Already listed? Sign in</a>
      <a class="btn line lg block" href="#/biz/start" data-ev="biz-claim">Find and claim your restaurant</a>
      <a class="btn line lg block" href="#/biz/new" data-ev="biz-new">New to Early Bird? Add your restaurant</a>
      <p class="ls-alt small muted">Rather talk to us? <a class="ls-ul" href="/restaurants/contact/">We'll set it up</a></p>
    </div>`;
}

/* ───────────────────────────── find and claim ───────────────────────────── */
const BIZ_PREFILL = "eb.biz.restaurant-prefill";
const savePrefill = (a) => { try { sessionStorage.setItem(BIZ_PREFILL, JSON.stringify(a)); } catch { /* private browser */ } };
const readPrefill = () => { try { return JSON.parse(sessionStorage.getItem(BIZ_PREFILL) || "null"); } catch { return null; } };
const clearPrefill = () => { try { sessionStorage.removeItem(BIZ_PREFILL); } catch { /* private browser */ } };
// sm-join-form (3 Dec 2026): the Santa Monica page's Join form keeps its entry here (localStorage, so it survives an email
// confirmation in a new tab). After sign-in it is tied to the account (api.restaurant_join_link, 0612: owner alert), its names
// fill in the forms, and it is cleared once the place is added or claimed (the server ties the claim to it).
const BIZ_JOIN = "eb.biz.join";
const readJoin = () => { try { const j = JSON.parse(localStorage.getItem(BIZ_JOIN) || "null"); return j && j.id && Date.now() - (j.at || 0) < 30 * 864e5 ? j : null; } catch { return null; } };
// cafe-feedback-01 (owner, 3 Dec 2026): the sign-up "Are you a café?" tick says thanks, and a ticked sign-up tells us after the
// claim/add (api.restaurant_signup_note, 0620), unless the Join entry already said café. It never changes the price.
document.addEventListener("change", (e) => { const t = e.target; if (!t?.id?.endsWith("-cafe") || !t.closest?.(".setup-ack")) return;
  const ok = document.getElementById(`${t.id}-ok`); if (ok) ok.hidden = !t.checked; });
const cafeNote = (pre, venueId, j0) => { if (!document.getElementById(`${pre}-cafe`)?.checked || j0?.is_cafe) return;
  // cafe-web-02: a pending claim can't edit its restaurant yet (not_allowed), so then the tick goes without it.
  rpc("restaurant_signup_note", { p_is_cafe: true, p_feedback: null, p_venue: venueId || null })
    .catch(() => venueId ? rpc("restaurant_signup_note", { p_is_cafe: true, p_feedback: null, p_venue: null }) : null)
    .catch(() => {}); };
const clearJoin = () => { try { localStorage.removeItem(BIZ_JOIN); } catch { /* private browser */ } };
// No entry on this browser but opened from the Join email (?join=1): the server matches the account's confirmed email or
// phone to the entry instead (0613).
let joinLinked = null;
const linkJoin = (fromLink = false) => { const j = readJoin(); if (!Auth.session() || (!j && !fromLink)) return Promise.resolve(null);
  return (joinLinked ||= rpc("restaurant_join_link", j ? { p_join: j.id, p_token: j.token } : { p_join: null, p_token: null })
    .catch(() => { joinLinked = null; return null; })); };
export async function restaurantFunction(body) {
  const token = await Auth.token();
  const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/find-restaurant`, {
    method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).catch(() => { throw new Error("Google Maps isn't answering right now."); });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) {
    const reason = j.reason || "search_failed";
    if (reason === "too_many_lookups") throw new Error("Lots of searches just now. Try again in a minute.");
    if (reason === "places_unavailable") throw new Error("Google Maps isn't answering right now.");
    throw new Error("We couldn't search Google Maps just now.");
  }
  return j;
}
const PREVIEW_SEARCH = {
  found: { q: "Juniper", early_bird: [{ id: "preview-early-bird", name: "Juniper & Stone", address: "1429 Market Street, Los Angeles, CA", area: "Venice", claimed: false, my_claim: null }], venuu: [], google: [], google_enabled: true },
  google: { q: "Juniper", early_bird: [], venuu: [], google: [{ name: "Juniper & Stone", address: "1429 Market Street, Los Angeles, CA", autofill: { source: "google", source_id: "ChIJpreviewGoogle001", place_id: "ChIJpreviewGoogle001", name: "Juniper & Stone", address: "1429 Market Street, Los Angeles, CA", lat: 34, lng: -118.47 } }], google_enabled: true, attribution: "Google Maps" },
  empty: { q: "Juniper", early_bird: [], venuu: [], google: [], google_enabled: true },
};
export async function viewFind(q, onboarding = false) {
  setTitle("Find your restaurant");
  linkJoin(!!q.join);
  const p = await rpc("profile").catch(() => ({}));
  const myName = [p.first_name, p.last_name].filter(Boolean).join(" ").replace(/^Early Bird diner$/, "") || readJoin()?.name || "";
  const preview = CFG.env !== "production" ? PREVIEW_SEARCH[q.preview] : null;
  const startQuery = preview?.q || q.q || "";
  panel(`<div id="bf-head"><h2>Find your restaurant</h2><details class="hiw-d" data-set="restaurant-pitch-message-01" style="margin:0 0 10px;font-size:14px;line-height:1.45;color:var(--muted)"><summary style="cursor:pointer">Early Bird brings more guests through your door in the windows you choose. <b style="color:var(--ink);font-weight:600">How it works</b></summary><p style="margin:6px 0 0">You set how many tables, which times, and the incentive. A small price incentive plus more guests can turn capacity you aren’t using into profit.</p></details><p class="ls-sub">Search Early Bird and Google Maps. If it isn't there, you can add it manually.</p>
    <label class="ls-f ob-search">${ic("search")}<input id="bf-q" type="search" placeholder="Restaurant name and city" aria-label="Restaurant name and city" autocomplete="off" value="${esc(startQuery)}"></label></div>
    <div id="bf-res" class="ls-list ob-results" aria-live="polite"></div>
    <p class="small ls-or" id="bf-manual">Not there? <a class="link" href="#/biz/new">Add it manually</a></p>
    <div class="ls-note ob-next"><p class="eyebrow">What happens next</p><p class="small">You'll verify that you run the restaurant, upload its menu, set up your incentivized tables and add a card. When every step is done, your listing goes live by itself and can take bookings.</p></div>`,
    { step: 1, backHref: "#/biz" });
  const inp = document.getElementById("bf-q"), out = document.getElementById("bf-res"), manual = document.getElementById("bf-manual");
  let t = null, seq = 0;
  const resultRow = (r, kind, i) => `<button class="ls-rrow ob-res" type="button" data-kind="${kind}" data-i="${i}" ${kind === "claim" && r.claimed ? "disabled" : ""}><div><b>${esc(r.name)}</b><br><span class="muted small">${esc([r.address, r.area].filter(Boolean).join(" · "))}</span></div>
    <span class="bizresult-action btn line sm">${kind === "claim" ? (r.claimed ? "Has an owner" : r.my_claim ? esc(r.my_claim === "pending" ? "Claim sent" : r.my_claim) : "This is mine") : "Add it"}${kind === "add" ? `<small>${r.autofill?.source === "google" ? "Google Maps" : "Venuu"}</small>` : ""}</span></button>`;
  const renderResults = (data, noteText = "") => {
    const ours = data.early_bird || [], others = [...(data.venuu || []), ...(data.google || [])];
    if (!ours.length && !others.length) {
      manual.hidden = true;
      out.innerHTML = `<div class="ls-note ob-empty"><p><b>We couldn't find that restaurant</b></p><p class="small">We checked Early Bird${data.google_enabled === false ? "" : " and Google Maps"}. Try its full name and city, or add it manually.</p><a class="btn line block" href="#/biz/new">Add restaurant manually</a></div>${noteText ? `<p class="small muted center">${esc(noteText)}</p>` : ""}`;
      out.querySelector("a")?.addEventListener("click", clearPrefill);
      return;
    }
    manual.hidden = false;
    out.innerHTML = `${ours.length ? `<p class="eyebrow ob-src">On Early Bird</p>${ours.map((r, i) => resultRow(r, "claim", i)).join("")}` : ""}
      ${others.length ? `<p class="eyebrow ob-src">Not on Early Bird yet</p>${others.map((r, i) => resultRow(r, "add", i)).join("")}<p class="fine muted ob-credit">Results from ${esc(data.attribution || (data.google?.length ? "Google Maps" : "Venuu"))}</p>` : ""}
      ${noteText ? `<p class="small muted center">${esc(noteText)}</p>` : ""}`;
    out.querySelectorAll('[data-kind="claim"]').forEach((b) => { b.onclick = () => claimSheet(ours[+b.dataset.i]); });
    out.querySelectorAll('[data-kind="add"]').forEach((b) => { b.onclick = async () => {
      const r = others[+b.dataset.i], action = b.querySelector(".bizresult-action");
      b.disabled = true; const old = action.innerHTML; action.textContent = "Loading…";
      try {
        let a = r.autofill || r;
        if (a.source === "google" && a.place_id && !preview) a = (await restaurantFunction({ action: "details", place_id: a.place_id })).autofill || a;
        savePrefill(a); go("/biz/new", { prefill: "1", ...(CFG.env !== "production" ? { preview: "new" } : {}) });
      } catch (e) { b.disabled = false; action.innerHTML = old; toast(e.message); }
    }; });
  };
  const search = async () => {
    const term = inp.value.trim(), my = ++seq;
    if (term.length < 2) { out.innerHTML = ""; manual.hidden = false; return; }
    out.innerHTML = '<p class="loading">Searching Early Bird and Google Maps…</p>';
    if (preview) { if (my === seq) renderResults(preview); return; }
    let data, noteText = "";
    try { data = await restaurantFunction({ action: "search", q: term }); }
    catch (e) {
      const rows = await rpc("claimable_venues", { p_query: term, p_limit: 20 }).catch(() => []);
      data = { early_bird: rows, venuu: [], google: [], google_enabled: false }; noteText = e.message;
    }
    if (my === seq) renderResults(data, noteText);
  };
  inp.oninput = () => { clearTimeout(t); t = setTimeout(search, 220); };
  manual.querySelector("a").onclick = clearPrefill;
  inp.focus(); if (inp.value) search();
  // The claim form takes the panel's place as step 2 ("About you"); "Back to the search" brings the search back.
  const sheetOpen = (on) => { document.getElementById("bf-head").hidden = on; document.querySelector(".ob-next").hidden = on; setStep(on ? 2 : 1); if (on) manual.hidden = true; };
  function claimSheet(r) {
    if (r.claimed) return;
    sheetOpen(true);
    out.innerHTML = `<form class="ob-form" id="bf-claim" novalidate data-ev-form="biz_claim"><h2>About you</h2><p class="ls-sub">You're claiming <b>${esc(r.name)}</b><br><span class="muted small">${esc(r.address || "")}</span></p>
      <label class="ls-f"><span class="ob-lab">Your name</span><input id="bc-name" autocomplete="name" value="${esc(myName)}" maxlength="120" required></label>
      <fieldset class="ob-seg"><legend class="ob-lab">You are the</legend><label class="price-opt"><input type="radio" name="bc-role" value="owner" checked><span>Owner</span></label><label class="price-opt"><input type="radio" name="bc-role" value="manager"><span>Manager</span></label></fieldset>
      ${r.phone_hint ? `<p class="small muted ls-hint">Signed in with the restaurant's own phone number (ending ${esc(r.phone_hint)})? You can start setting up straight away.</p>` : ""}
      ${setupAcknowledgements("bc")}
      <div id="bc-msg"></div><button class="btn lg block" type="submit">Claim ${esc(r.name)}</button>
      <button class="btn line block" type="button" id="bc-cancel">Back to the search</button></form>`;
    document.getElementById("bc-cancel").onclick = () => { sheetOpen(false); return search(); };
    document.getElementById("bf-claim").onsubmit = async (e) => {
      e.preventDefault();
      const name = document.getElementById("bc-name").value.trim(), role = document.querySelector('input[name="bc-role"]:checked').value, msg = document.getElementById("bc-msg");
      if (!name) { msg.innerHTML = note("Add your name."); return; }
      if (!document.getElementById("bc-rights").checked) { msg.innerHTML = note("Confirm the statement to continue."); return; }
      e.target.querySelector('button[type="submit"]').disabled = true;
      try {
        const j0 = readJoin();
        await linkJoin();
        const c = await rpc("start_venue_claim", { p_venue: r.id, p_name: name, p_role: role });
        try { e.target.dispatchEvent(new CustomEvent("ev:form-submit", { bubbles: true })); } catch (_) {}   // outreach-tracking: server said ok
        cafeNote("bc", c.venue_id || r.id, j0);
        clearJoin();
        go(c.status === "approved" && c.venue_id ? `/biz/deal/${c.venue_id}` : `/biz/claim/${c.id}`);
      } catch (err) { try { e.target.dispatchEvent(new CustomEvent("ev:form-error", { bubbles: true, detail: { error: "request_failed" } })); } catch (_) {} msg.innerHTML = errNote(err); e.target.querySelector('button[type="submit"]').disabled = false; }
    };
  }
}

// "My restaurant isn't here": the address is placed on the map (OpenStreetMap's search) so the restaurant gets its city.
export async function geocode(address) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(address)}`, { headers: { Accept: "application/json" } });
    const j = await r.json();
    return j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon) } : null;
  } catch { return null; }
}
export async function viewNew(q = {}) {
  const prefill = q.prefill ? readPrefill() : null;
  setTitle(prefill ? "Confirm your restaurant" : "Add your restaurant");
  linkJoin();
  const p = await rpc("profile").catch(() => ({}));
  const join = readJoin();
  const myName = [p.first_name, p.last_name].filter(Boolean).join(" ").replace(/^Early Bird diner$/, "") || join?.name || "";
  panel(`<h2>${prefill ? "Confirm your restaurant" : "Add your restaurant"}</h2><p class="ls-sub">${prefill ? "Google Maps filled in the basics. Check them, then continue." : "Only the details we need to create the draft. You can finish the page after the menu is added."}</p>
    <form class="ob-form" id="bn" novalidate data-ev-form="biz_new">
      <label class="ls-f"><span class="ob-lab">Restaurant name</span><input id="bn-v" maxlength="160" autocomplete="organization" value="${esc(prefill?.name || join?.restaurant || "")}" required></label>
      <label class="ls-f"><span class="ob-lab">Address</span><input id="bn-a" maxlength="400" autocomplete="street-address" placeholder="Street, city, state, ZIP" value="${esc(prefill?.address || "")}" required></label>
      <label class="ls-f"><span class="ob-lab">Your name</span><input id="bn-n" maxlength="120" autocomplete="name" value="${esc(myName)}" required></label>
      <fieldset class="ob-seg"><legend class="ob-lab">You are the</legend><label class="price-opt"><input type="radio" name="bn-role" value="owner" checked><span>Owner</span></label><label class="price-opt"><input type="radio" name="bn-role" value="manager"><span>Manager</span></label></fieldset>
      <details class="ob-optional" ${prefill?.phone || prefill?.website ? "open" : ""}><summary>Phone and website (optional)</summary><label class="ls-f"><span class="ob-lab">Restaurant phone</span><input id="bn-p" type="tel" maxlength="32" autocomplete="tel" value="${esc(prefill?.phone || "")}"></label><label class="ls-f"><span class="ob-lab">Website</span><input id="bn-w" type="url" maxlength="300" placeholder="https://" value="${esc(prefill?.website || "")}"></label></details>
      ${setupAcknowledgements("bn")}
      <div id="bn-msg"></div><button class="btn lg block" type="submit">Add the restaurant</button></form>`,
    { step: 2, backHref: "#/biz/start" });
  document.getElementById("bn").onsubmit = async (e) => {
    e.preventDefault();
    const v = (id) => document.getElementById(id).value.trim(), msg = document.getElementById("bn-msg"), btn = e.target.querySelector("button");
    const miss = !v("bn-v") ? ["bn-v", "Add the restaurant's name."] : !v("bn-a") ? ["bn-a", "Add the restaurant's address."] : !v("bn-n") ? ["bn-n", "Add your name."] : null;
    if (miss) { msg.innerHTML = note(miss[1]); document.getElementById(miss[0]).focus(); return; }
    if (!document.getElementById("bn-rights").checked) { msg.innerHTML = note("Confirm the statement to continue."); return; }
    btn.disabled = true; msg.innerHTML = note("Adding it…", "info");
    const pos = prefill?.lat != null && prefill?.lng != null ? { lat: prefill.lat, lng: prefill.lng } : await geocode(v("bn-a"));
    try {
      const role = document.querySelector('input[name="bn-role"]:checked').value;
      const j0 = readJoin();
      await linkJoin();
      const c = await rpc("request_new_venue", { p_venue_name: v("bn-v"), p_address: v("bn-a"), p_phone: v("bn-p"), p_website: v("bn-w"), p_name: v("bn-n"),
        p_role: role, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_place_id: prefill?.place_id || null });
      try { e.target.dispatchEvent(new CustomEvent("ev:form-submit", { bubbles: true })); } catch (_) {}   // outreach-tracking: server said ok
      cafeNote("bn", c.venue_id, j0);
      clearPrefill(); clearJoin();
      const next = c.venue_id ? `/biz/deal/${c.venue_id}` : `/biz/claim/${c.id}`;
      // H5: the address didn't place on the map. Say so now and let the owner put the pin on their door (the app's
      // "Is the pin on your door?", api.set_venue_location), instead of finding out at Send.
      if (!pos && c.venue_id) return pinPanel(c.venue_id, v("bn-a"), () => go(next));
      go(next);
    } catch (err) { try { e.target.dispatchEvent(new CustomEvent("ev:form-error", { bubbles: true, detail: { error: "request_failed" } })); } catch (_) {} msg.innerHTML = errNote(err); btn.disabled = false; }
  };
}

/* ───────────────────────────── the map pin (the app's "Is the pin on your door?") ───────────────────────────── */
// A new restaurant whose address didn't place on the map can't go live until it has a pin. The owner taps the map where the
// door is; api.set_venue_location(p_venue, p_lat, p_lng) saves it (0155: a draft's pin, by its editor). Same words as the app.
const PIN_START = { lat: 34.0522, lng: -118.2437 };   // Los Angeles, when even the city can't be found
export const pinHtml = (address, { skip = false } = {}) => `<div class="ob-pin">
    ${address ? `<p class="small muted ob-pinaddr">${esc(address)}</p>` : ""}
    <div class="ob-pinmap" id="pin-map" aria-label="Map. Tap where your door is to put the pin there."><p class="loading">Loading the map…</p></div>
    <p class="small muted">Guests nearby see you first. Tap the map where your door is to put the pin there.</p>
    <div id="pin-msg" aria-live="polite"></div><button class="btn lg block" type="button" id="pin-go" disabled>Tap the map to set the pin</button>
    ${skip ? `<p class="center small"><button class="linkbtn link" type="button" id="pin-skip">Do it later</button></p>` : ""}</div>`;
export async function wirePin(venueId, address, after) {
  const box = document.getElementById("pin-map"), b = document.getElementById("pin-go"), msg = document.getElementById("pin-msg");
  if (!box || !b) return;
  try { await (await import("../views/find.js?v=20261208fd2")).loadLeaflet(); }
  catch { box.innerHTML = '<p class="small muted ob-pinfail">The map didn\'t load. Check your connection and try again.</p>'; return; }
  if (!box.isConnected) return;
  // H2-6: start near what was typed. The part after the street (city, state, ZIP), then the ZIP alone, on the map; else an
  // Early Bird area or city named in the address (api.cities, the list the site already uses); else Los Angeles.
  const a = String(address || ""), rest = a.split(",").slice(1).join(",").trim(), zip = (/\b\d{5}\b/.exec(a) || [])[0];
  let near = (rest && await geocode(rest)) || (zip && await geocode(zip)) || null, zoom = near ? 15 : 11;
  if (!near) {
    const cities = await rpc("cities").catch(() => []), low = a.toLowerCase();
    const named = (x) => x?.name && x.lat != null && x.lng != null && low.includes(String(x.name).toLowerCase());
    const area = (cities || []).flatMap((x) => x.areas || []).find(named), city = (cities || []).find(named);
    if (area) { near = { lat: area.lat, lng: area.lng }; zoom = 14; } else if (city) { near = { lat: city.lat, lng: city.lng }; zoom = 12; }
  }
  if (!box.isConnected) return;
  const c = near || PIN_START, L = window.L;
  box.innerHTML = "";
  const map = L.map(box, { scrollWheelZoom: false }).setView([c.lat, c.lng], zoom);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
  let pin = null;
  map.on("click", (e) => {
    if (pin) pin.setLatLng(e.latlng);
    else pin = L.marker(e.latlng, { draggable: true, title: "Your door", alt: "Map pin: your door", icon: L.divIcon({ className: "ebpin", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 22] }) }).addTo(map);
    b.disabled = false; b.textContent = "Yes, that's it"; msg.innerHTML = "";
    const h = document.getElementById("pin-h"); if (h) h.textContent = "Is the pin on your door?";   // a pin exists now: ask
  });
  b.onclick = async () => {
    if (!pin) return;
    const ll = pin.getLatLng();
    b.disabled = true; msg.innerHTML = note("Saving the pin…", "info");
    try { await rpc("set_venue_location", { p_venue: venueId, p_lat: ll.lat, p_lng: ll.lng }); toast("Pin saved."); after(); }
    catch (err) { msg.innerHTML = errNote(err); b.disabled = false; }
  };
}
// Right after "Add the restaurant": the pin question in the same panel. "Do it later" goes on; the listing asks again.
function pinPanel(venueId, address, after) {
  setTitle("Drop the pin on your door");
  panel(`<h2 id="pin-h">Drop the pin on your door</h2><p class="ls-sub">We couldn't find your address on the map. Tap where your door is, so guests can find you. Your listing can't go live without it.</p>
    ${pinHtml(address, { skip: true })}`, { step: 2, label: "Drop the pin on your door" });
  document.getElementById("pin-skip").onclick = after;
  wirePin(venueId, address, after);
}
// The same question in a pop-up, from the listing page. Resolves true once the pin is saved, false if closed.
export function pinSheet(venueId, address) {
  ensureCss();
  return new Promise((resolve) => {
    const bg = document.createElement("div"); bg.className = "sheet-bg open ob-tsheet";
    bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pin-h"><div class="head"><h3 id="pin-h">Drop the pin on your door</h3><button class="x" type="button" aria-label="Close">✕</button></div>${pinHtml(address)}</div>`;
    const done = (v) => { removeEventListener("hashchange", away); bg.remove(); resolve(v); };
    const away = () => done(false);
    addEventListener("hashchange", away);
    bg.querySelector(".x").onclick = () => done(false);
    bg.onclick = (e) => { if (e.target === bg) done(false); };
    document.body.appendChild(bg);
    wirePin(venueId, address, () => done(true));
  });
}

// The tick before a claim (never pre-ticked). No Terms here (terms-at-deal-01): they come with the first deal, price shown.
// Its own words are also the checkbox's accessible name (run 3: it was read out as "on").
const RIGHTS_LINE = "I own or manage this restaurant, can create its listing, and will upload only menus and photos I have the right to use.";
export function setupAcknowledgements(pre) {
  return `<div class="setup-ack ob-ack">
    <p class="ob-lab">Price</p>
    ${priceBox()}
    <label class="check" for="${pre}-cafe"><input type="checkbox" id="${pre}-cafe" ${readJoin()?.is_cafe ? "checked" : ""}><span>Are you a café?</span></label>
    <p class="small ob-cafe-ok" id="${pre}-cafe-ok" role="status" ${readJoin()?.is_cafe ? "" : "hidden"}>Thanks — we'll take a look and let you know. Continue setup.</p>
    <label class="check" for="${pre}-rights"><input type="checkbox" id="${pre}-rights" name="${pre}-rights" value="agree" required aria-labelledby="${pre}-rights-l" aria-label="${RIGHTS_LINE}"><span id="${pre}-rights-l">${RIGHTS_LINE}</span></label>
    <p class="small muted ls-hint">No long-term commitment. You can stop listing at any time; confirmed bookings must still be honored. Results vary, and Early Bird does not guarantee bookings.</p>
    <p class="small muted">You agree to the Restaurant Terms, with the price, only when you first set up incentivized tables.</p>
  </div>`;
}

/* ───────────────────────────── proof: ownership documents ───────────────────────────── */
export const DOC_KINDS = "a business license or business tax registration, a state LLC or corporation filing, an IRS EIN letter, a seller's or health permit, a liquor license, or a utility bill or lease in the business name at the restaurant's address";
// H13: a document the automatic check couldn't decide (unclear) or couldn't reach (no verdict) waits for a person. Say so, with the time.
// owner 30 Nov (via eb-copy): a person check can take up to a week; AI is the fast way
const BY_HAND = "A person will check it. This can take up to a week.";
// selfserve-docs-01 (owner yes): the AI reads a document only after this named tick (off by default). Words as the app (eb-copy).
const DOC_AI_VERSION = "2026-12-01.doc-ai-v4";   // eb-copy: the words below; the server accepts a list of versions (v1, v3, v4)
// The consent words, shown on the tick and again before "Check it with AI" after an unticked upload. Change both with the version.
const DOC_AI_TEXT = "Check it now with AI and you can be live in minutes. We send the photo to Anthropic to match the name and address.";
let aiOffer = null;   // the document just added without the tick: offer the AI check under the list once
const docName = (c) => c?.venue_name || "your restaurant";
export function docsHtml(c) {
  ensureCss();
  const docs = c.documents || [];
  const row = (d) => {
    const ok = d.verdict === "accepted" && d.match?.overall === "match";
    return `<div class="ls-file ob-doc ${ok ? "done" : ""}"><span class="ls-tick ${ok ? "" : "wait"}" aria-hidden="true">${ok ? "✓" : d.verdict === "accepted" ? "✓" : "…"}</span>
    <div class="ls-fname"><span class="ls-st ${ok ? "live" : d.verdict === "rejected" ? "bad" : "check"}">${d.verdict === "accepted" ? (d.match?.overall === "match" ? "Checks out" : "Received") : d.verdict === "rejected" ? "Didn't work" : "A person will check it"}</span><b>${esc(d.kind ? d.kind.charAt(0).toUpperCase() + d.kind.slice(1) : "Document")}</b><span class="small muted">${esc(d.message || "")}</span>
    ${d.verdict !== "accepted" && d.verdict !== "rejected" && !/check|person/i.test(d.message || "") ? `<span class="small muted">${esc(BY_HAND)}</span>` : ""}
    ${d.verdict === "accepted" && d.match?.missing?.length ? `<span class="small muted">This one doesn't show your ${esc(d.match.missing.join(" or ").replace("business ", ""))}. Add another that does if you have one.</span>` : ""}</div></div>`;
  };
  return `${docs.length ? docs.map(row).join("") : ""}
    ${c.status === "pending" && docs.length < 4 ? `<label class="ls-drop ob-upload">${ic("share")}<b>${docs.length ? "Add another photo" : "Add a photo"}</b><input type="file" id="doc-file" accept="image/jpeg,image/png,image/webp,image/*" hidden>
      <span class="small muted">Whole page, clear, with name and address.</span></label>
      <label class="check ob-docai" for="doc-ai"><input type="checkbox" id="doc-ai" name="doc-ai" aria-labelledby="doc-ai-l"><span id="doc-ai-l">${esc(DOC_AI_TEXT)}</span></label>
      <p class="small muted ob-docai-off">Leave this off and a person checks it. That can take up to a week, and you can't go live until it's done.</p>
      <p class="small muted ob-docprivacy">Only Early Bird staff see it, and Anthropic's AI if you tick the box. We delete it 30 days after we decide.</p>` : ""}
    <div id="doc-msg">${aiOffer && docs.some((d) => d.id === aiOffer && !d.verdict) ? offerHtml() : ""}</div>`;
}
const offerHtml = () => `<div class="msg ok ob-offer" role="status">Added. A person will check it. This can take up to a week. Want it faster?
  <div class="ob-offer-q" id="doc-offer-q" hidden><p class="small">${esc(DOC_AI_TEXT)}</p><button class="btn sm navy" type="button" id="doc-offer-go">Check it now</button></div>
  <button class="btn sm line" type="button" id="doc-offer">Check it with AI</button></div>`;
export function wireDocUpload(c, after) {
  const inp = document.getElementById("doc-file"), msg = document.getElementById("doc-msg");
  if (!msg) return;
  if (inp) inp.onchange = async () => {
    const file = inp.files?.[0]; if (!file) return;
    const ai = !!document.getElementById("doc-ai")?.checked;   // read before anything redraws
    msg.innerHTML = note(ai ? "Uploading and checking your document… this takes a few seconds." : "Uploading your document…", "info");
    try {
      const { blob } = await prepareImage(file);
      const path = `${uid()}/${c.id}/${fname()}`;
      await upload("claim-docs", path, blob);
      const d = await rpc("add_claim_document", { p_claim: c.id, p_path: path });
      // Not ticked: no AI. The document waits for a person; the list redraws with an offer to check it with AI instead.
      if (!ai) { aiOffer = d.id; inp.value = ""; after(); return; }
      await aiCheck(d.id);
    } catch (err) { msg.innerHTML = note(err instanceof EB.ApiError ? errText(err) : err.message); }
    inp.value = "";
  };
  // "Want it faster?": the consent words first, then the same check as the tick (the consent is recorded on "Check it now")
  const offer = document.getElementById("doc-offer");
  if (offer) offer.onclick = () => { document.getElementById("doc-offer-q").hidden = false; offer.hidden = true; document.getElementById("doc-offer-go").focus(); };
  const go = document.getElementById("doc-offer-go");
  if (go) go.onclick = async () => { const id = aiOffer; aiOffer = null; go.disabled = true; try { await aiCheck(id); } catch (err) { msg.innerHTML = note(err instanceof EB.ApiError ? errText(err) : err.message); } };
  async function aiCheck(docId) {
    const name = docName(c), HAND = BY_HAND;
    msg.innerHTML = note("Checking your document… this takes a few seconds.", "info");
    const d = { id: docId };
      // Ticked: record the consent for this document (versioned), then ask for the check. Any failure: a person checks it.
      let r = null;
      try {
        await rpc("claim_document_ai_consent", { p_doc: d.id, p_version: DOC_AI_VERSION });
        const token = await Auth.token();
        r = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/claim-doc-check`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          // tz_offset_minutes: same sign as the app (ClaimProofSheet.swift: -secondsFromGMT/60, e.g. 480 in Los Angeles)
          body: JSON.stringify({ doc_id: d.id, tz_offset_minutes: new Date().getTimezoneOffset() }) })
          .then(async (x) => { const j = await x.json().catch(() => ({})); return x.ok && !j.error ? j : null; });
      } catch { r = null; }
      let text, kind = "info", wait = 3000;
      // H4-3: an "unclear" with no real match answer means nothing was read (AI off, no key, read failed): don't blame the photo
      if (!r || !r.verdict || (r.verdict === "unclear" && (!r.match?.overall || r.match.overall === "unknown"))) text = `We couldn't check it right now. ${HAND}`;
      else if (r.claim_status === "approved") { text = `You're verified. The name and address match ${name}.`; kind = "ok"; wait = 1500; }
      else if (r.verdict === "accepted" && r.match?.overall === "match") { text = `The name and address match ${name}. A person will confirm it soon.`; kind = "ok"; }
      else if (r.verdict === "accepted" && r.match?.overall === "mismatch") text = `The name or address doesn't match ${name}. ${HAND} You can also add another document.`;
      else if (r.verdict === "rejected") { text = r.message || `That doesn't look like a license, permit or bill. Add one that shows ${name}'s name and address.`; kind = "err"; }
      else if (r.verdict === "unclear") text = `We couldn't read it clearly. Try a clearer photo, or ${BY_HAND.charAt(0).toLowerCase() + BY_HAND.slice(1)}`;
      else text = `Added. ${BY_HAND}`;   // accepted, but no clear match answer
      msg.innerHTML = note(text, kind);
      setTimeout(after, wait);
  }
}
export async function viewClaim(id) {
  setTitle("Your claim");
  panel(`<p class="loading">Loading…</p>`, { step: 3, backHref: "#/biz", label: "Your claim", compact: "Step 3 of 3" });
  const c = (await myClaims()).find((x) => x.id === id);
  if (!c) return panel(note("This claim is no longer open."), { step: 3, backHref: "#/biz", label: "Your claim", compact: "Step 3 of 3" });
  if (c.venue_id && (c.status === "approved" || c.is_new_venue)) return navigate(`#/biz/v/${c.venue_id}`);
  // owner 30 Nov ("simplify … stream line this"): one bar line, the name small, no address or status row
  const head = `<p class="ob-claimname">${esc(c.venue_name || "Your restaurant")}</p>`, opts = { step: 3, backHref: "#/biz", label: "Your claim", compact: "Step 3 of 3" };
  if (c.status === "rejected") return panel(`${head}${note(c.decision_note || "Early Bird couldn't confirm that you run this restaurant. Contact support if you think this is wrong.")}`, opts);
  panel(`${head}
    <section class="ob-sec"><h2>Show that you run it</h2>
      <p class="small">Add a photo of a license, permit, tax filing, or a bill or lease with the restaurant's name and address.</p>${docsHtml(c)}</section>
    ${c.is_new_venue ? `<div class="ls-note"><p class="eyebrow">Next</p><p class="small">Early Bird is adding ${esc(c.venue_name)} to the map. You can set up your tables, photos and menu as soon as that's done; we'll text you.</p></div>`
      : ""}
    <p class="center small ob-withdraw"><button class="linkbtn link" type="button" id="wd">Withdraw this claim</button></p>`, opts);
  wireDocUpload(c, () => viewClaim(id));
  document.getElementById("wd").onclick = async () => {
    if (!confirmInline("wd", "Tap again to withdraw")) return;
    // settings-qa: was `.catch(() => {})` and went back as if it worked; now a failed withdraw says so and stays.
    try { await rpc("withdraw_venue_claim", { p_claim: c.id }); navigate("#/biz"); }
    catch (err) { toast(friendly(err)); }
  };
}

// The terms come from the server (owner, 22 Nov 2026: "shouldnt the terms be independant from the build??"): the claim
// carries terms_summary and terms_url; accept_restaurant_terms records the server's current version.
// When (owner, 29 Nov 2026, terms-at-deal-01): "the agreement needs to come when they want to make a deal not when they want
// to make a listong". Claiming, adding and filling in a listing never ask. Making or sending a deal, and choosing a price,
// need the CURRENT Terms with the price shown: the box below shows whenever the accepted version isn't the current one
// (never accepted, or older), before a deal and before Billing's Choose, and again if the server answers terms_required /
// terms_update_required. No "what's new" blurb (0382).
// The constants here are only fallbacks for a server that doesn't send them yet.
export const TERMS_SUMMARY = "By listing, you let Early Bird use your restaurant's name, logo, photos, menu and public social posts to promote your tables and offers in the app, on our website and social accounts, in ads and with partners, without asking each time. Only share what you have the rights to. Ask us any time to take something down.";
// H2-5: one Terms link everywhere. Off live it opens this site's own copy (same section); "#2-listing-is-free" is not an
// anchor on the page, so it points at section 2's real one. (The fair-deal anchor keeps the page's own "honouring" id.)
export const termsHref = (u) => {
  const m = /^https:\/\/eatearlybird\.com\/restaurant-terms(?:\.html)?(#.*)?$/.exec(u || "");
  if (!m) return "../restaurant-terms.html";
  const hash = (m[1] || "").replace(/^#2-listing-is-free$/, "#2-listing-and-core-pricing");
  return CFG.env === "production" ? `https://eatearlybird.com/restaurant-terms.html${hash}` : `../restaurant-terms.html${hash}`;
};
export const termsUrl = (c) => termsHref(c?.terms_url);
// L19 (30 Nov 2026, owner: "never ask again"): any accepted version counts, so newer Terms are never asked for again and no
// "updated terms" notice is shown (owner, 29 Nov: "remove the weve updated terms blurb permanently"). Only a restaurant
// that never accepted is asked.
export const termsCurrent = (c) => !!c?.terms_accepted;
export const isTermsError = (e) => /^terms(_update)?_required$/.test(e?.code || "");
export function termsHtml(c) {
  ensureCss();
  const link = (t) => `<a class="link" href="${esc(termsUrl(c))}" target="_blank" rel="noopener">${t}</a>`;
  if (termsCurrent(c)) return `<p class="small">Accepted. ${link("Read the Restaurant Terms")}</p>`;
  if (c.role === "manager") return `<p class="small">The restaurant's owner needs to accept the ${link("Restaurant Terms")} before these incentivized tables go live. Ask them to sign in to Early Bird and accept them.</p>`;
  return `<div class="ob ob-terms"><p class="small">Before your incentivized tables go live: there is no setup fee. Read the restaurant price, the incentive, cancellations and how you honor bookings.</p>
    ${priceBox()}
    <p class="small"><b>We market you.</b> ${esc(c.terms_summary || TERMS_SUMMARY)}</p>
    <p class="small">${link("Read the Restaurant Terms")}</p>
    <label class="check" for="t-ok"><input type="checkbox" id="t-ok" name="t-ok" required aria-labelledby="t-ok-l"><span id="t-ok-l">I've read the Restaurant Terms, including the per-location pricing and marketing license in section 2, and accept them for this restaurant</span></label>
    ${FOUNDING?.open !== false ? `<label class="check" for="t-show"><input type="checkbox" id="t-show" name="t-show"><span>Show my restaurant by name on Early Bird's public list of founding restaurants</span></label>` : ""}
    <div id="t-msg"></div><button class="btn lg block" type="button" id="t-go" data-ev="biz-terms">Accept the terms</button></div>`;
}
// The same box in a pop-up, at deal time. Resolves true once the current Terms are accepted (or already were),
// false if closed or if only the owner can accept (a manager). Fails safe: if the claim can't be read, it still shows.
// H6 (ask once): the deal setup (dealsetup.js) calls this as it opens; on that screen the box no longer pops up then. It
// shows once, when the owner saves the deal (withTerms below asks first there), so it never sits over "Let's set it up".
const onDealSetup = () => /^#\/biz\/deal\//.test(location.hash);
export async function termsGate(venueId, { force = false, now = false } = {}) {
  if (!force && !now && onDealSetup()) return true;
  let c = null;
  try { c = (await myClaims()).find((x) => x.venue_id === venueId && x.status !== "withdrawn" && x.status !== "rejected") || null; } catch { c = null; }
  if (!c) {
    // No claim (e.g. a restaurant set up by Early Bird): the claim's version isn't available, so use the listing's own
    // "Restaurant Terms accepted" check while the server still sends it; the server's terms_update_required still asks.
    let item = null;
    try { item = ((await rpc("listing_status", { p_venue: venueId })).checklist || []).find((x) => x.key === "terms") || null; } catch { item = null; }
    // Only an owner can accept: restaurant_pricing's can_manage says whether this person is one (a manager is not).
    let owner = true;
    try { owner = (await rpc("restaurant_pricing", { p_venue: venueId })).can_manage !== false; } catch { owner = true; }
    c = { terms_accepted: item ? !!item.done : true, role: owner ? "owner" : "manager" };   // no such check (or no answer): let the server ask
  }
  if (!force && termsCurrent(c)) return true;
  if (force && termsCurrent(c)) c = { ...c, terms_accepted: false };   // the server says no: show the box anyway
  ensureCss();
  return new Promise((resolve) => {
    const bg = document.createElement("div"); bg.className = "sheet-bg open ob-tsheet";
    bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="ts-h"><div class="head"><h3 id="ts-h">Restaurant Terms</h3><button class="x" type="button" aria-label="Close">✕</button></div>${termsHtml(c)}</div>`;
    const done = (v) => { removeEventListener("hashchange", away); bg.remove(); resolve(v); };
    const away = () => done(false);   // leaving the screen (Back, a menu link) closes the box like ✕, so it never sits over the next screen
    addEventListener("hashchange", away);
    bg.querySelector(".x").onclick = () => done(false);
    bg.onclick = (e) => { if (e.target === bg) done(false); };
    document.body.appendChild(bg);
    wireTerms(venueId, c, () => done(true));
  });
}
// Run a deal call; if the server wants the current Terms first, show the box and, once accepted, try once more.
export async function withTerms(venueId, call) {
  // Saving a deal in the deal setup is when the Terms are asked (terms-at-deal-01). Closing the box (or a manager, who can't
  // accept) still saves the draft when the server allows it; if the server needs the Terms, the catch below asks again.
  if (onDealSetup()) await termsGate(venueId, { now: true });
  try { return await call(); }
  catch (e) {
    if (!isTermsError(e)) throw e;
    if (!(await termsGate(venueId, { force: true }))) throw new EB.ApiError("terms_closed", "Accept the Restaurant Terms to set up incentivized tables. Only the restaurant's owner can accept them.");   // its own code, so the ERRS map (terms_required) doesn't replace the text
    return await call();
  }
}
export function wireTerms(venueId, c, after) {
  const b = document.getElementById("t-go"); if (!b) return;
  b.onclick = async () => {
    const msg = document.getElementById("t-msg");
    if (!document.getElementById("t-ok").checked) { msg.innerHTML = note("Check the box to accept the terms."); return; }
    b.disabled = true;
    // No "Terms accepted." toast: the box closes and the deal goes on saving, so the toast only covered the next button.
    try {
      await rpc("accept_restaurant_terms", { p_venue: venueId, p_version: c.terms_current_version || TERMS_VERSION });
      if (document.getElementById("t-show")?.checked) await rpc("set_founding_show", { p_venue: venueId, p_show: true }).catch(() => {});   // waitlist set (0608)
      after();
    }
    catch (e) { msg.innerHTML = errNote(e); b.disabled = false; }
  };
}
