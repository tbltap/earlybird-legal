// Checkout: viewCheckout, viewReturn, guest pay-first (moved as-is from book/app.js). Owner: W3. The money logic stays verbatim.
import { ApiError, Auth, BOOKING_PARTY_MIN, CREDIT, DIETS, ERR, S, clampParty, dealLine, dealRule, offWord, deviceId, friendly, funnel, guestBooked, guestFinish, HEALTH_NEED, HEALTH_TICK, healthShared, isPreview, loadConfig, newsConsent, normalisePhone, partyMax, pay, rate10, rpc, saveVisit, settleBooking, sstore } from "../core.js?v=20261207sg1";
import { cardPhoto, cuisineText, esc, fmtDate, fmtLong, go, ic, m0, money, route, setTitle, showRaw, time12, toast, todayAt, val, view } from "../app.js?v=20261207sg1";
import { previewHtml } from "./place.js?v=20261207sg1";
import { SMS_LINE, bindCodeBoxes, codeBoxesHtml, prettyPhone } from "./account.js?v=20261207sg1";

// ── Look (W3, 29 Nov 2026): a centred panel over the dimmed place page on desktop, a full sheet on phones
// (mock-ups book*.html). Markup only: every number below comes from the hold, never from this file.
function ensureCss() {
  if (document.getElementById("ck-css")) return;
  const l = document.createElement("link"); l.id = "ck-css"; l.rel = "stylesheet"; l.href = "/assets/css/checkout.css?v=20261207sg1"; document.head.appendChild(l);
}
// The dimmed page behind the panel: the restaurant's own name, address and photo (desktop only; hidden on phones).
const bgHtml = (v) => { if (!v) return ""; const img = cardPhoto(v);
  return `<div class="ck-bg" aria-hidden="true"><div class="wrap"><p class="small">‹ Back</p><div class="ck-bgrow"><div><h1>${esc(v.name)}</h1>${v.address ? `<p class="muted">${esc(v.address)}</p>` : ""}</div>${img ? `<div class="ck-bgph"><img src="${esc(img)}" alt="" onerror="this.remove()"></div>` : "<div></div>"}</div></div></div><div class="ck-dim"></div>`; };
// The panel. main = the step; side = the summary card (or "" for none).
function scene(v, main, side = "", label = "Book a table") {
  ensureCss();
  const close = v ? `#/r/${esc(v.slug)}` : "#/";
  showRaw(`<div class="ck-scene">${bgHtml(v)}<section class="ck-modal" id="co" role="dialog" aria-label="${esc(label)}"><div class="ck-bar"><a class="ck-x" href="${close}" aria-label="Close">${ic("x")}</a></div>
    <div class="ck-body${side ? "" : " solo"}"><div class="ck-main">${main}</div>${side}</div></section></div>`);
}
const dayWord = (v, d) => (d === todayAt(v?.timezone) ? "Today" : fmtDate(d, { weekday: "short", day: "numeric", month: "short" }));
const dinersWord = (n) => `${n} ${n === 1 ? "diner" : "diners"}`;
// Summary card: photo, name, ★ rating, when and how many, then the hold's own lines (if a hold exists).
function sideHtml(v, when, lines = "", foot = "") {
  const img = cardPhoto(v), where = v.area || cuisineText(v);
  return `<aside class="ck-side">${img ? `<div class="ck-photo"><img src="${esc(img)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></div>` : ""}
    <h3>${esc(v.name)}</h3><p class="muted small">${where ? esc(where) : ""}${where && v.rating != null ? " · " : ""}${v.rating != null ? `<span class="stars">${rate10(v.rating)} (${esc(v.review_count ?? 0)})</span>` : ""}</p>
    ${when ? `<p class="ck-when"><b>${when}</b></p>` : ""}${v.address ? `<p class="muted small ck-addr">${ic("pin")}${esc(v.address)}</p>` : ""}${lines}${foot}</aside>`;
}
// A message panel (finishing, not completed …) with an optional summary.
const gateHtml = (title, body = "") => `<h2>${title}</h2>${body}`;

export const HEALTH_WORDS = /\b(allerg\w*|intoleran\w*|anaphyla\w*|epi-?pen|coeliac|celiac|gluten\w*|dairy|lactose|(tree )?nuts?|peanuts?|shellfish|sesame|soy|eggs?|vegan|vegetarian|pescatarian|halal|kosher|diets?|dietary|diabet\w*|pregnan\w*)\b/i;
export async function viewCheckout(q) {
  setTitle("Make a booking");
  // One page: party, details, payment and one "Pay and book" button (like Apple Pay checkouts). If something is
  // missing, that field is marked, scrolled to and focused, with a line saying what to add.
  const C = { hold: null, venue: null, profile: null, intent: null, timer: null, done: false, paying: false, details: null, cardComplete: false, busy: false };
  const slug = q.v, wanted = { deal: q.deal, date: q.date, time: q.time, meal: q.meal || "dinner", diners: clampParty(q.diners), option: q.opt === "nodrink" ? "nodrink" : "standard" };
  if (!slug || !wanted.deal || !wanted.date || !wanted.time) return go("/");
  const guest = !Auth.session();   // a visitor: the table is held for this browser; sign-in comes on the last button
  const [page, profile] = await Promise.all([rpc("venue_page", { p_slug: slug }), guest ? Promise.resolve({}) : rpc("profile"), loadConfig()]);
  if (!page?.venue) return go("/");
  C.venue = page.venue; C.profile = profile;
  const v = C.venue;
  // overlapping_booking (0220): one table per 90 minutes, any restaurant; the server's line says which one, with a link to it
  // The panel for a table we couldn't hold or keep. The words are the server's (friendly / the error's message); only the
  // look follows the code: a time that filled or passed (book-time-full), a hold that ran out (book-hold-expired), the rest.
  const wantedWhen = () => `${esc(dayWord(v, wanted.date))} · ${time12(wanted.time)} · ${dinersWord(wanted.diners)}`;
  const out = (msg, e) => { const other = e?.code === "overlapping_booking" && e.hint;
    if (e?.code === "not_yet_bookable") return scene(v, `${previewHtml(v)}<a class="btn lg line" href="#/r/${esc(v.slug)}">See ${esc(v.name)}</a>`, "", v.name);
    if (e?.code === "already_here") {   // 0621: inside the restaurant
      return scene(v, `${gateHtml("You're already here.", `<div class="notice gold ck-alert" role="alert">${esc(ERR.already_here.replace(/^You're already here\. /, ""))}</div>`)}<div class="ck-acts"><a class="btn lg line" href="#/r/${esc(v.slug)}">Back to ${esc(v.name)}</a></div>`, sideHtml(v, wantedWhen()), "You're already here");
    }
    if (e?.code === "location_needed") {   // 0621: book-now, location off or refused
      scene(v, `${gateHtml("Turn on location", `<p class="lead">${esc(ERR.location_needed)}</p><p class="small muted">Allow location for eatearlybird.com in your browser settings (on iPhone: Settings, Privacy &amp; Security, Location Services, Safari Websites), then tap Try again.</p>`)}<div class="ck-acts"><button class="btn lg" type="button" id="ck-geo-retry">Try again</button><a class="btn lg line" href="#/r/${esc(v.slug)}">Pick a later time</a></div>`, sideHtml(v, wantedWhen()), "Turn on location");
      const t = document.getElementById("ck-geo-retry"); if (t) t.onclick = () => location.reload();
      return;
    }
    const code = e?.code, full = code === "sold_out" || code === "slot_in_past" || code === "slot_not_offered", expired = code === "hold_expired";
    const head = other ? "You already have a table then" : full ? "Pick another time" : expired ? "We let your table go" : "Couldn't hold that table";
    const alert = full ? `<div class="notice gold ck-alert" role="alert"><b>Sorry, ${time12(wanted.time)} isn't free.</b> ${esc(msg)} Nothing was charged.</div>`
      : expired ? `<div class="hold ck-expired">${ic("clock")}<span>Your hold ended</span></div><p class="lead">${esc(msg)} Nothing was charged.</p>`
      : `<div class="notice gold ck-alert" role="alert">${esc(msg)}</div>`;
    const acts = other ? `<a class="btn lg" href="#/booking/${esc(other)}">View booking</a><a class="btn lg line" href="#/r/${esc(v.slug)}">Choose another time</a>`
      : `<a class="btn lg" href="#/r/${esc(v.slug)}">Choose ${full ? "another" : "a"} time${expired ? " again" : ""}</a>`;
    scene(v, `${expired ? "" : alert}${gateHtml(esc(head), expired ? alert : "")}<div class="ck-acts">${acts}</div><p class="fine">Want somewhere else? <a class="link" href="#/">See other places with a deal</a>.</p>`, sideHtml(v, wantedWhen()), head); };
  // 0621 book-now guard: a table that starts within the server's book-now horizon reads the browser's location once, here,
  // when the guest picks the time; the server measures the distance and decides (already_here inside the restaurant).
  // Nothing is kept in the browser. Before 0621 the config has no horizon, so nothing is read or sent.
  const minsAway = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: v.timezone || "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    const [y, mo, d] = wanted.date.split("-").map(Number), [h, mi] = wanted.time.split(":").map(Number);
    return (Date.UTC(y, mo - 1, d, h, mi) - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute)) / 60000;
  };
  const bookNow = () => { const hz = S.config?.book_now_horizon_min; return typeof hz === "number" && minsAway() <= hz; };
  const readFix = () => new Promise((done) => {
    // 0626: p_accuracy always goes on a book-now hold (0 = asked, no reading), so the server knows this client checks
    if (!navigator.geolocation) return done({ p_accuracy: 0 });
    navigator.geolocation.getCurrentPosition((p) => done({ p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_accuracy: p.coords.accuracy || 0 }),
      () => done({ p_accuracy: 0 }), { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  });
  let fix = null;   // read once per checkout (a party change re-holds with the same reading)
  const holdOnce = async () => {
    wanted.diners = clampParty(wanted.diners);
    const at = bookNow() ? (fix ||= await readFix()) : {};
    return rpc("hold", { p_device: deviceId, p_deal: wanted.deal, p_date: wanted.date, p_time: wanted.time, p_diners: wanted.diners, p_meal: wanted.meal, p_option: wanted.option, ...at });
  };
  const makeHold = async () => {
    C.hold = await holdOnce();   // no Terms update dialog (owner, 29 Nov 2026; 0382); the booking tick stays
  };
  const hd = () => C.hold;
  const payNeeded = () => hd().payment_mode === "stripe" && hd().amount_due_cents > 0;
  const prepPayment = async () => {
    if (guest) { C.intent = null; C.guestPay = false; C.guestToken = null; if (payNeeded()) await startGuestPay(); return; }
    C.intent = payNeeded() ? await pay("intent", { claim_id: hd().booking_id }) : null;
  };
  // Pay first, sign in later (owner, 24 Nov 2026: "let them buy the booking, super frictionless"; backend 0317): a visitor
  // pays at once (the card is only authorised), the server checks the phone and the hold, then charges and confirms. The
  // booking stays a guest booking, managed by its private link, until they verify their number. If guest checkout is off
  // or can't start, the visitor signs in on the sheet as before.
  async function startGuestPay() {
    try {
      const gs = await rpc("guest_checkout_start", { p_device: deviceId, p_booking: hd().booking_id });
      C.guestToken = gs.token;
      C.intent = await pay("guest_intent", { booking_id: hd().booking_id, guest_token: C.guestToken });
      C.guestPay = true;
    } catch { C.intent = null; C.guestPay = false; C.guestToken = null; }
  }
  if (isPreview(v)) return out(ERR.not_yet_bookable, { code: "not_yet_bookable" });   // don't even try to hold
  funnel("time_picked", v.id);
  try { await makeHold(); await prepPayment(); } catch (e) { if (e.code === "not_signed_in") throw e; return out(friendly(e), e); }
  // contact-pretick-01 (owner, 4 Dec 2026: "pre tick the contact me dont pre tick the agreement to terms"): "Email me offers" starts
  // ticked; the terms box starts unticked on every booking and must be ticked to book.
  C.details = { name: [profile.first_name, profile.last_name].filter(Boolean).join(" ").replace(/^Early Bird diner$/, ""), phone: profile.phone || "", request: "", dietary: [], allergies: "", share: false, marketing: true, accepted: false, venueRef: "", bookedWithVenue: false, firstVisit: null, healthOk: profile.health_consent === true, healthTick: false };
  // Saved considerations, diet and allergies follow the diner (0299; owner + legal, 24 Nov 2026): the hold's details_prefill
  // fills the fields; the diner can edit or clear anything, and the restaurant gets only what's left on the sheet.
  { const pf = hd()?.details_prefill || {};
    C.details.dietary = (pf.dietary || []).filter((k) => DIETS.some(([x]) => x === k));
    C.details.allergies = String(pf.allergies || "").slice(0, 120); C.details.request = String(pf.considerations || pf.note || "").slice(0, 120); }
  // Back from signing in: put back what the visitor had typed (same table only), then they pay.
  const DRAFT = "eb.web.draft", draftKey = [slug, wanted.deal, wanted.date, wanted.time].join("|");
  let resumed = false, autoGo = false;
  try { const dr = JSON.parse(sstore.get(DRAFT) || "null"); if (dr && dr.key === draftKey && !guest) {
    const dd = dr.details || {};
    Object.assign(C.details, dd, { name: dd.name || C.details.name, phone: dd.phone || C.details.phone,
      // a known account's saved diet, allergies and considerations fill in whatever the visitor left empty (0299)
      dietary: dd.dietary?.length ? dd.dietary : C.details.dietary, allergies: dd.allergies || C.details.allergies, request: dd.request || C.details.request });
    resumed = true; autoGo = !!dr.auto; } } catch { /* ignore */ }
  if (!guest) sstore.set(DRAFT, null);
  // "Email me Early Bird news and offers" (0298; owner, 24 Nov 2026: ticked, and you can untick it). Asked only of someone
  // who has never answered: a signed-in diner with any earlier answer (here, in Settings or at sign-up) isn't asked again.
  // news: true/false = the box's state, undefined = no box (nothing is sent).
  // Two circles only (owner, 3 Dec 2026): Early Bird news is asked in Settings, not here; news stays undefined = nothing sent.
  C.details.news = undefined;
  const unmount = () => { try { C.paymentEl?.destroy(); C.expressEl?.destroy(); } catch { /* ignore */ } C.paymentEl = C.expressEl = null; };
  view.cleanup = () => { clearInterval(C.timer); unmount(); if (C.hold && !C.intent && !C.done) rpc("release_hold", { p_device: deviceId, p_claim: C.hold.booking_id }).catch(() => {}); };

  function startTimer() {
    clearInterval(C.timer);
    const tick = () => {
      const el = document.getElementById("timer"); if (!el) return;
      const ms = new Date(C.hold.expires_at) - Date.now();
      if (ms <= 0) { clearInterval(C.timer); el.textContent = "0:00"; if (!C.done && !C.paying) { const b = document.getElementById("expired"); if (b) b.hidden = false; const g = document.getElementById("c-go"); if (g) g.disabled = true; } return; }
      const s = Math.floor(ms / 1000);
      el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      el.classList.toggle("low", s < 60);
    };
    tick(); C.timer = setInterval(tick, 1000);
  }
  const reqText = () => (hd().requirements || []).map((r) => `${r.per_person} ${r.label.toLowerCase()} per person`).join(", ");
  const rules = () => { const r = [...(v.deal?.conditions || [])]; const dr = dealRule(v.deal); if (dr && !r.some((c) => /food only|full price/i.test(c))) r.unshift(dr);   // deal-scope-01: the rule from off_types
    if (reqText() && hd().option !== "nodrink") r.unshift(`Order ${reqText()}`); if (!r.some((c) => /15 ?min/i.test(c))) r.unshift("Arrive within 15 minutes of your time"); return r; };
  const cfg = S.config;
  // a tester's booking at a preview restaurant (0263): Stripe test mode, nothing is charged
  const testBadge = (mode) => (hd()?.is_test ? '<span class="testbadge">Test booking: no real charge · card 4242 4242 4242 4242</span>' : mode === "test" ? '<span class="testbadge">TEST MODE · card 4242 4242 4242 4242</span>' : "");
  const due = () => (C.intent ? C.intent.amount_cents : hd().amount_due_cents);
  // Signing in happens here, in the booking step (owner, 24 Nov 2026: no separate sign-in page): the phone number on the
  // sheet gets a code, the code is typed (or auto-filled) right here, and after the day's 2 codes (0294) or on "Use email
  // instead" it's email and password, also here. Then the step reloads as the account and carries on to book or pay.
  C.si = C.si || { phase: "phone", e164: "", email: "", resendAt: 0, busy: false, msg: "", kind: "err" };
  const goLabel = () => (guest && C.guestPay ? `Pay ${money(due())} and book` : guest ? (C.si.phase === "code" ? "Verify and continue" : C.si.phase === "email" ? "Sign in and continue" : "Continue") : payNeeded() ? `Pay ${money(due())} and book` : "Book now");

  // Step 2 (details and sign-in) or step 3 (pay / book); step 1 was the time on the place page.
  const stepNo = () => (guest && !C.guestPay ? 2 : 3);
  const headHtml = () => {
    const h = hd(), n = stepNo(), free = due() === 0 && h.fee_cents > 0;
    const what = n === 2 ? "Your details, then sign in" : payNeeded() ? "Your details and payment" : "Your details";
    const title = free ? `Your booking fee is ${money(due())}` : `Book a table at ${esc(v.name)}`;
    const lead = n === 2 ? (payNeeded() ? `Add your details. Continue texts a code to your phone to sign you in, then you pay ${money(due())}.` : "Add your details. Continue texts a code to your phone to sign you in.")
      : payNeeded() ? `Check your details and pay ${money(due())} to book.` : "Check your details to book. There's nothing to pay.";
    return `<div class="progress" aria-hidden="true"><i class="on"></i><i class="on"></i><i class="${n >= 3 ? "on" : ""}"></i></div><p class="stepnum">Step ${n} of 3 · ${what}</p>
      <div class="hold">${ic("clock")}<span>Your table is held for <b class="timer" id="timer">–</b></span></div>
      <div id="expired" class="ck-expiredbox" hidden><div class="notice gold ck-alert" role="alert"><b>Your hold ended.</b> We let your table go so other people can book it. Nothing was charged.</div><a class="btn lg" href="#/r/${esc(v.slug)}">Choose a time again</a></div>
      <h2>${title}</h2>
      ${free ? `<div class="notice gold ck-alert"><b>${h.promo_cents >= h.credit_cents ? "Free booking fee." : `Your ${esc(CREDIT)} covers the fee.`}</b> Nothing to pay.</div>` : ""}
      <p class="lead">${lead}</p>`;
  };
  const summaryHtml = () => {
    const h = hd();
    return sideHtml(v, `${esc(dayWord(v, h.date))} · ${time12(h.time)} · ${dinersWord(h.diners)}`, linesHtml(),
      `<p class="fine">${esc(dealRule(v.deal) ? `The deal is a percent ${offWord(v.deal)}. ${dealRule(v.deal)}` : "The deal is a percent off your whole bill.")} You pay the restaurant for your meal as normal.</p>
      <div class="ck-assure"><span>${ic("check")}Guaranteed booking</span><span>${ic("cancel")}Flexible cancellation</span></div>`);
  };
  // Every number here is a field of the hold (or the intent's amount, via due()); nothing is worked out in the client.
  const linesHtml = () => {
    const h = hd();
    return `<div class="ck-lines">
      <div><span>Deal</span><b>${h.discount ? esc(dealLine(v.deal, h.discount)) : `None for ${dinersWord(h.diners)}`}</b></div>
      ${h.fee_per_diner_cents != null ? `<div><span>Booking fee, each</span><span>${money(h.fee_per_diner_cents)}</span></div>` : ""}
      <div><span>Booking fee${h.fee_per_diner_cents != null ? ` for ${h.diners} ${h.diners === 1 ? "guest" : "guests"}` : ""}</span><span>${money(h.fee_cents)}</span></div>
      ${h.promo_cents > 0 ? `<div class="save"><span>${/^Welcome credit/.test(h.promo_title || "") ? `${esc(CREDIT)} (welcome)` : "Free booking fee"}</span><span>−${money(h.promo_cents)}</span></div>` : ""}
      ${h.credit_cents - (h.promo_cents || 0) > 0 ? `<div class="save"><span>Paid from your ${esc(CREDIT)}</span><span>−${money(h.credit_cents - (h.promo_cents || 0))}</span></div>` : ""}
      ${h.credit_kept_cents > 0 && h.amount_due_cents > 0 ? `<div class="kept"><span>${money(h.credit_kept_cents)} credit saved for a fee it covers in full</span></div>` : ""}
      <div class="tot"><span>To pay now</span><span>${money(due())}</span></div>
      ${h.saving_cents > 0 ? `<div class="save"><span>You save about</span><span>${m0(h.saving_cents)}</span></div>` : ""}
      ${cfg.reward_per_booking_cents > 0 ? `<div class="earn"><span>${ic("bird")} ${esc(CREDIT)} you'll earn</span><span>+${money(cfg.reward_per_booking_cents)}</span></div>` : ""}</div>`;
  };
  const field = (id, label, input, hint = "") => `<div class="field ck-f" id="w-${id}"><label for="${id}">${label}</label>${input}${hint ? `<div class="hint">${hint}</div>` : ""}<div class="ferr ck-err" id="e-${id}" role="alert" hidden></div></div>`;

  function formHtml(msg) {
    const d = C.details, h = hd();
    return `${msg ? `<div class="notice gold ck-alert" role="alert">${esc(msg)}</div>` : resumed ? `<div class="notice ck-alert" role="status">You're signed in. Check your details${payNeeded() ? " and pay" : ""} to book.</div>` : ""}
      <div class="ck-grp"><h4>Your table</h4>
        <div class="party"><button type="button" id="d-minus" aria-label="Fewer diners" ${h.diners <= BOOKING_PARTY_MIN ? "disabled" : ""}>−</button><output id="d-n" aria-live="polite">${h.diners}</output><button type="button" id="d-plus" aria-label="More diners" ${h.diners >= partyMax(h.max_diners) ? "disabled" : ""}>+</button><span class="muted small">${h.diners === 1 ? "diner" : "diners"} · ${BOOKING_PARTY_MIN} to ${partyMax(h.max_diners)}</span></div>
        ${h.nodrink_discount ? `<div class="seg ck-seg" role="radiogroup" aria-label="Discount option">
          <button type="button" role="radio" data-opt="standard" class="${h.option === "standard" ? "on" : ""}" aria-checked="${h.option === "standard"}"><b>${h.standard_discount}% off${dealRule(v.deal) ? "" : " your bill"}</b><small>${reqText() ? esc(reqText()) : "Nothing extra"}</small></button>
          <button type="button" role="radio" data-opt="nodrink" class="${h.option === "nodrink" ? "on" : ""}" aria-checked="${h.option === "nodrink"}"><b>${h.nodrink_discount}% off${dealRule(v.deal) ? "" : " your bill"}</b><small>No drinks needed</small></button></div>` : ""}
        <div class="notice ck-note">Arrive within 15 minutes of your time. After that the deal and any booking fee are lost.</div>
      </div>
      ${h.reservation_url ? `<div class="ck-grp"><h4>Book with ${esc(v.name)} first</h4>
        <p class="small muted">This restaurant takes reservations on its own site. Book ${time12(h.time)}, ${esc(fmtLong(h.date))} for ${h.diners}, then come back to add your ${h.discount}% off.</p>
        <a class="btn line" href="${esc(h.reservation_url)}" target="_blank" rel="noopener">Open ${esc(v.name)} booking</a>
        ${field("c-ref", "Reservation name or number <span class=\"muted\">optional</span>", `<input id="c-ref" type="text" maxlength="80" value="${esc(d.venueRef)}">`)}
        <div class="ck-f" id="w-c-bv"><label class="check"><input type="checkbox" id="c-bv" ${d.bookedWithVenue ? "checked" : ""}><span>I've booked ${time12(h.time)} with ${esc(v.name)}</span></label><div class="ferr ck-err" id="e-c-bv" role="alert" hidden></div></div></div>` : ""}
      <div class="ck-grp"><h4>Your details</h4>
        ${field("c-name", "Name", `<input id="c-name" type="text" autocomplete="name" maxlength="80" value="${esc(d.name)}" placeholder="First and last name">`)}
        ${guest && C.guestPay ? field("c-phone", "Mobile", `<input id="c-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="(310) 555-0101" value="${esc(d.phone)}">`, "For this booking. Apple Pay or Google Pay can fill this in.")
          + field("c-email", "Email", `<input id="c-email" type="email" autocomplete="email" inputmode="email" maxlength="120" placeholder="you@example.com" value="${esc(d.email || "")}">`, "For this booking.")
          : guest ? field("c-phone", "Your phone number", `<input id="c-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="(310) 555-0101" value="${esc(d.phone)}" ${C.si.phase === "code" ? "readonly" : ""}>`, SMS_LINE)
          : field("c-phone", "Mobile", `<input id="c-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="(310) 555-0101" value="${esc(d.phone)}">`, "Only for this booking, if the restaurant needs to reach you.")}
        <fieldset class="ck-chips"><legend>Would you like the restaurant to make any special considerations for your booking, so you're treated like a regular? <em class="muted">Optional</em></legend>
          ${DIETS.map(([k, l]) => `<label class="chip"><input type="checkbox" name="c-diet" value="${k}" ${d.dietary.includes(k) ? "checked" : ""}><span>${l}</span></label>`).join("")}</fieldset>
        ${field("c-all", "Allergies", `<input id="c-all" type="text" maxlength="120" value="${esc(d.allergies)}" placeholder="e.g. peanuts, shellfish">`, "We'll save this to your account so every restaurant you book knows. Edit or clear it any time in Profile.")}
        ${d.healthOk ? "" : `<div class="ck-f" id="w-c-hc"><label class="check small"><input type="checkbox" id="c-hc" ${d.healthTick ? "checked" : ""}><span>${esc(HEALTH_TICK)} <a class="link" href="../consumer-health-data.html" target="_blank" rel="noopener">Consumer Health Data Privacy Policy</a></span></label><div class="ferr ck-err" id="e-c-hc" role="alert" hidden></div></div>`}
        ${field("c-req", "A note for the restaurant", `<input id="c-req" type="text" maxlength="120" value="${esc(d.request)}" placeholder="A high chair, a window seat, a birthday…">`)}
      </div>
      ${payNeeded() && guest && !C.guestPay ? `<div class="ck-grp"><h4>Payment</h4><p class="small muted">After the code, pay ${money(due())} with Apple Pay, Google Pay or a card. Your table stays held.</p></div>`
        : payNeeded() ? `<div class="ck-grp"><h4>Pay the booking fee</h4>${guest && C.guestPay ? '<p class="small">Your card is only held now. We charge it once your booking is confirmed; if it can\'t be, the hold is released and you\'re not charged.</p>' : ""}<div id="express-element" class="ck-express"></div><div id="pay-element" class="ck-card"></div><div class="ferr ck-err notice gold ck-alert" id="e-card" role="alert" hidden></div></div>` : ""}
      <details class="ck-disc"><summary><b>Early Bird conditions</b><span class="muted small">${esc(rules().slice(0, 2).join(" · "))}</span></summary><ul class="ck-rules">${rules().map((c) => `<li>${ic("check")}<span>${esc(c)}</span></li>`).join("")}</ul></details>
      <details class="ck-disc"><summary><b>Cancellation policy</b><span class="muted small">All of the fee back as ${esc(CREDIT)} within ${cfg.cancel_full_credit_minutes} minutes</span></summary>
        <div class="ck-policy small">Cancellations come back as ${esc(CREDIT)} for booking fees on other Early Bird bookings, used first on your next one, for ${cfg.credit_valid_days} days.
        <table><tr><td>Within ${cfg.cancel_full_credit_minutes} minutes of booking</td><td>The whole fee</td></tr><tr><td>Later, before the day</td><td>${cfg.cancel_before_day_percent}% of the fee</td></tr><tr><td>On the day, or no-show</td><td>Nothing</td></tr></table></div></details>
      <div class="ck-f" id="w-c-ok"><label class="check"><input type="checkbox" id="c-ok" ${d.accepted ? "checked" : ""}><span>I agree to the <a class="link" href="../terms.html" target="_blank" rel="noopener">Terms</a>, <a class="link" href="../terms.html#6-the-discount-and-the-rules-for-it" target="_blank" rel="noopener">deal rules</a> and <a class="link" href="../terms.html#7-cancelling" target="_blank" rel="noopener">cancellation policy</a>, including <a class="link" href="../terms.html#19-disputes-and-arbitration" target="_blank" rel="noopener">binding individual arbitration</a>. If I arrive more than 15 minutes late or break the deal rules, I lose the deal and any booking fee I paid.</span></label><div class="ferr ck-err" id="e-c-ok" role="alert" hidden></div></div>
      <fieldset class="ck-chips"><legend>Been to ${esc(v.name)} before? <em class="muted">Optional</em></legend>
        <label class="chip"><input type="radio" name="c-fv" value="true" ${d.firstVisit === true ? "checked" : ""}><span>First time here</span></label>
        <label class="chip"><input type="radio" name="c-fv" value="false" ${d.firstVisit === false ? "checked" : ""}><span>Been before</span></label></fieldset>
      ${guest && C.guestPay ? "" : `<label class="check small"><input type="checkbox" id="c-mk" ${d.marketing ? "checked" : ""}><span>Let ${esc(v.name)} email me offers</span></label>`}
      ${guest && !C.guestPay ? siHtml() : ""}
      <div class="ck-paybar"><div class="ck-paysum"><b>${money(due())}</b><span class="muted small">${guest && C.guestPay ? "Held now, charged once confirmed" : guest && payNeeded() && !C.guestPay ? "to pay after sign-in" : payNeeded() ? "to pay now" : due() === 0 && h.credit_cents > 0 ? (h.promo_cents >= h.credit_cents ? "free booking fee" : "covered by credit") : "nothing to pay"}</span></div><button class="btn lg" id="c-go" type="button">${goLabel()}</button></div>
      <p class="fine ck-next">${stepNo() === 2 ? "Next: type the code we text you, then " + (payNeeded() ? "pay. " : "you're booked. ") : ""}Your table is held while the timer runs.</p>
      ${testBadge(C.intent?.mode || h.stripe_mode)}`;
  }

  let funnelDetails = false;
  function draw(msg) {
    unmount();
    if (!funnelDetails) { funnelDetails = true; funnel("details", v.id, { booking_id: hd().booking_id }); }
    const body = formHtml(msg);
    scene(v, `${headHtml()}${body}`, summaryHtml(), "Book a table");
    startTimer();
    bind();
    if (C.intent) mountPayment();
  }
  const capture = () => {
    const d = C.details;
    d.name = val("c-name"); d.phone = val("c-phone"); if (document.getElementById("c-email")) d.email = val("c-email"); d.request = val("c-req"); d.allergies = val("c-all");
    d.dietary = [...document.querySelectorAll('input[name="c-diet"]:checked')].map((x) => x.value);
    if (document.getElementById("c-hc")) d.healthTick = document.getElementById("c-hc").checked;
    d.share = !!document.getElementById("c-sh")?.checked; d.marketing = !!document.getElementById("c-mk")?.checked; d.accepted = !!document.getElementById("c-ok")?.checked;
    if (document.getElementById("c-nw")) d.news = document.getElementById("c-nw").checked;
    const fv = document.querySelector('input[name="c-fv"]:checked'); d.firstVisit = fv ? fv.value === "true" : null; // optional; tells the restaurant (0200)
    if (document.getElementById("c-ref")) { d.venueRef = val("c-ref"); d.bookedWithVenue = document.getElementById("c-bv").checked; }
  };
  // Change party size or discount option: take a fresh hold with the new choice (a started card payment can't be re-priced).
  async function rehold(change) {
    if (C.busy) return; C.busy = true;
    capture(); Object.assign(wanted, change);
    try { await makeHold(); await prepPayment(); C.busy = false; draw(); }
    catch (e) { C.busy = false; if (e.code === "not_signed_in") throw e; if (e.code === "overlapping_booking") return out(friendly(e), e); draw(friendly(e)); }
  }
  const clearErr = (id) => { document.getElementById("w-" + id)?.classList.remove("bad"); const e = document.getElementById("e-" + id); if (e) e.hidden = true; };
  const showErr = (id, text) => {
    const w = document.getElementById("w-" + id) || document.getElementById(id), e = document.getElementById("e-" + id);
    w?.classList.add("bad"); if (e) { e.textContent = text; e.hidden = false; }
    (w || e)?.scrollIntoView({ block: "center", behavior: "smooth" });
    const input = document.getElementById(id); if (input && input.focus) setTimeout(() => input.focus({ preventScroll: true }), 300);
  };
  // The first thing missing, in the order it appears on the page.
  function firstProblem({ skipCard = false, wallet = false } = {}) {
    capture();
    const d = C.details, h = hd();
    if (guest && C.guestPay) {   // pay-first: a wallet fills in name, phone and email; a typed card needs them here
      if (!wallet && d.name.trim().length < 2) return ["c-name", "Add your name for the booking."];
      if (!wallet && !normalisePhone(d.phone)) return ["c-phone", d.phone ? "That doesn't look like a mobile number. Use 10 digits, or + and your country code." : "Add your mobile number."];
      if (!wallet && !/^\S+@\S+\.\S+$/.test(d.email || "")) return ["c-email", "Add your email address."];
      if (!skipCard && !C.cardComplete) return ["card", "Add your card details, or use Apple Pay / Google Pay above."];
      if (healthShared(d) && !d.healthOk && !d.healthTick) return ["c-hc", HEALTH_NEED];
      if (!d.accepted) return ["c-ok", "Check the box to agree to the conditions."];
      return null;
    }
    if (d.name.trim().length < 2) return ["c-name", "Add your name for the booking."];
    if (!normalisePhone(d.phone)) return ["c-phone", d.phone ? "That doesn't look like a mobile number. Use 10 digits, or + and your country code." : "Add your mobile number."];
    if (h.reservation_url && !d.bookedWithVenue) return ["c-bv", `Book with ${v.name} first, then check this box.`];
    if (!skipCard && payNeeded() && !C.cardComplete) return ["card", "Add your card details, or use Apple Pay / Google Pay above."];
    if (healthShared(d) && !d.healthOk && !d.healthTick) return ["c-hc", HEALTH_NEED];
    if (!d.accepted) return ["c-ok", "Check the box to agree to the conditions."];
    return null;
  }
  function bind() {
    const h = hd();
    document.getElementById("d-minus").onclick = () => h.diners > BOOKING_PARTY_MIN && rehold({ diners: h.diners - 1 });
    document.getElementById("d-plus").onclick = () => h.diners < partyMax(h.max_diners) && rehold({ diners: h.diners + 1 });
    document.querySelectorAll("[data-opt]").forEach((b) => (b.onclick = () => b.dataset.opt !== h.option && rehold({ option: b.dataset.opt })));
    ["c-name", "c-phone", "c-ref"].forEach((id) => document.getElementById(id)?.addEventListener("input", () => clearErr(id)));
    document.getElementById("c-ok").addEventListener("change", () => clearErr("c-ok"));
    document.getElementById("c-hc")?.addEventListener("change", () => clearErr("c-hc"));
    document.getElementById("c-bv")?.addEventListener("change", () => clearErr("c-bv"));
    document.getElementById("c-go").onclick = submit;
    if (guest) bindSignIn();
  }
  function siHtml() {
    const si = C.si, m = si.msg ? `<div class="msg ck-${si.kind} notice${si.kind === "err" ? " gold" : ""} ck-alert" role="alert">${esc(si.msg)}</div>` : "";
    if (si.phase === "code") return `<div class="ck-grp ck-si" id="si"><h4>Enter the code</h4>${m}<p class="small muted">We texted a 6-digit code to ${esc(prettyPhone(si.e164))}.</p>${codeBoxesHtml()}
      <p class="small ck-silinks"><button class="link ck-lk" type="button" id="si-resend" disabled>Resend</button> · <button class="link ck-lk" type="button" id="si-change">Change number</button> · <button class="link ck-lk" type="button" id="si-email">Use email instead</button></p></div>`;
    if (si.phase === "email") return `<div class="ck-grp ck-si" id="si"><h4>Sign in with email</h4>${m}
      <label class="field"><span>Email</span><input id="si-em" type="email" autocomplete="email" inputmode="email" value="${esc(si.email)}"></label>
      <label class="field"><span>Password</span><input id="si-pw" type="password" autocomplete="current-password"></label>
      <p class="small ck-silinks"><button class="link ck-lk" type="button" id="si-forgot">Forgot password?</button> · <button class="link ck-lk" type="button" id="si-phone">Use a text code instead</button></p></div>`;
    return `<div id="si" class="small muted ck-sihint">${m}Continue texts a code to your phone number to sign you in. New here? An account is made for you. <button class="link ck-lk" type="button" id="si-email">Use email instead</button></div>`;
  }
  let siTick = null, funnelSignin = false;
  // the sign-in step in the sheet (0316 funnel): counted once, when a visitor first moves on to it
  const signinShown = () => { if (!funnelSignin) { funnelSignin = true; funnel("signin_shown", v.id, { booking_id: hd().booking_id }); } };
  function bindSignIn() {
    const si = C.si;
    const em = document.getElementById("si-email"); if (em) em.onclick = () => { signinShown(); capture(); si.phase = "email"; si.msg = ""; draw(); document.getElementById("si-em")?.focus(); };
    const ph = document.getElementById("si-phone"); if (ph) ph.onclick = () => { capture(); si.phase = "phone"; si.msg = ""; draw(); };
    const ch = document.getElementById("si-change"); if (ch) ch.onclick = () => { capture(); si.phase = "phone"; si.msg = ""; si.resendAt = 0; draw(); document.getElementById("c-phone")?.focus(); };
    const fg = document.getElementById("si-forgot"); if (fg) fg.onclick = async () => {
      capture(); si.email = val("si-em");
      if (!/^\S+@\S+\.\S+$/.test(si.email)) { si.msg = "Type your email above first, then tap Forgot password."; si.kind = "err"; return draw(); }
      try { await Auth.reset(si.email); si.msg = "Check your email for a link to set a new password."; si.kind = "ok"; } catch (e) { si.msg = e.message; si.kind = "err"; }
      draw();
    };
    if (si.phase === "code") {
      const ctl = bindCodeBoxes((c) => verifyCode(c, ctl));
      const rs = document.getElementById("si-resend");
      clearInterval(siTick);
      siTick = setInterval(() => { if (!rs.isConnected) return clearInterval(siTick); const left = Math.ceil((si.resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? `Resend in ${left}s` : "Resend"; }, 500);
      rs.onclick = () => { capture(); sendCode(true); };
    }
  }
  const LIMIT_RE = /today's \d+ text codes|daily limit|text codes for this number/i;
  async function sendCode(again = false) {
    const si = C.si, num = normalisePhone(C.details.phone);
    signinShown();
    if (!num) return showErr("c-phone", "That doesn't look like a mobile number. Use 10 digits, or + and your country code.");
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = "Sending…";
    try { await Auth.sendPhoneCode(num); si.e164 = num; si.phase = "code"; si.resendAt = Date.now() + 30000; si.msg = again ? "We sent a new code." : ""; si.kind = "ok"; }
    catch (e) {
      // after the day's 2 codes for this number (0294): email and password, right here
      if (LIMIT_RE.test(e.message || "")) { si.phase = "email"; si.msg = "You've had today's 2 text codes for this number. Sign in with your email and password instead."; si.kind = "info"; }
      else { si.msg = e.message || friendly(e); si.kind = "err"; }
    }
    draw();
  }
  async function verifyCode(code, ctl) {
    const si = C.si; if (si.busy) return; si.busy = true;
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = "Checking…";
    try { await Auth.verifyPhoneCode(si.e164, code); await signedIn(); }
    catch (e) { si.busy = false; ctl?.error(); ctl?.clear(); btn.disabled = false; btn.textContent = goLabel(); const box = document.getElementById("codebox"); document.querySelector("#si .msg")?.remove(); box?.insertAdjacentHTML("beforebegin", `<div class="msg err" role="alert">${esc(e.message || friendly(e))}</div>`); }
  }
  async function emailSignIn() {
    const si = C.si; si.email = val("si-em"); const pw = document.getElementById("si-pw")?.value || "";
    if (!/^\S+@\S+\.\S+$/.test(si.email)) { si.msg = "Check your email address and try again."; si.kind = "err"; return draw(); }
    if (!pw) { si.msg = "Type your password."; si.kind = "err"; return draw(); }
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = "Signing in…";
    try { await Auth.signIn(si.email, pw); await signedIn(); }
    catch (e) { si.msg = e.message || friendly(e); si.kind = "err"; draw(); }
  }
  // Signed in: move this browser's things to the account, keep what was typed, and reload the step as the account. The
  // next hold (as the account) replaces the visitor's; the step then books, or shows the card form, by itself.
  async function signedIn() {
    rpc("link_device", { p_device: deviceId }).catch(() => {});
    clearInterval(siTick);
    sstore.set(DRAFT, JSON.stringify({ key: draftKey, details: C.details, auto: true }));
    C.done = true; C.si = null;
    route();
  }
  async function submit() {
    if (C.busy || C.paying) return;
    if (guest && !C.guestPay) {
      const g = firstProblem({ skipCard: true });
      if (g) return showErr(g[0], g[1]);
      C.details.phone = normalisePhone(C.details.phone);
      if (C.si.phase === "email") return emailSignIn();
      if (C.si.phase === "code") { const v = document.getElementById("code-in")?.value || ""; return v.length === 6 ? verifyCode(v) : document.getElementById("code-in")?.focus(); }
      return sendCode();
    }
    const p = firstProblem();
    if (p) return showErr(p[0], p[1]);
    C.details.phone = normalisePhone(C.details.phone);
    const btn = document.getElementById("c-go");
    if (!payNeeded()) {
      btn.disabled = true; btn.textContent = "Booking…";
      try { await saveVisit(hd().booking_id, C.details); const b = await rpc("confirm", confirmParams(hd().booking_id)); C.done = true; after(b); }
      catch (e) { if (e.code === "hold_expired" || e.code === "overlapping_booking") { clearInterval(C.timer); C.done = true; return out(friendly(e), e); } btn.disabled = false; btn.textContent = goLabel(); draw(friendly(e)); }
      return;
    }
    btn.disabled = true; btn.textContent = "Paying…"; C.paying = true; clearErr("card");
    if (!C.guestPay) await saveVisit(hd().booking_id, C.details);
    sstore.set("eb.web.pending", JSON.stringify({ id: hd().booking_id, details: C.details, ...(C.guestPay ? { guestToken: C.guestToken } : {}) }));
    const { error } = await C.stripe.confirmPayment({ elements: C.elements, confirmParams: { return_url: returnUrl(), payment_method_data: { billing_details: { name: C.details.name, email: (C.guestPay ? C.details.email : C.profile.email) || undefined, phone: C.details.phone } } }, redirect: "if_required" });
    if (error) { C.paying = false; btn.disabled = false; btn.textContent = goLabel(); return showErr("card", error.message || "The payment didn't go through. Try another card."); }
    await finishPayment();
  }
  const returnUrl = () => `${location.origin}${location.pathname}?pay=${hd().booking_id}`;
  async function finishGuest() {
    unmount();
    scene(v, gateHtml("Finishing your booking…", `<p class="lead">Checking your table. Please don't close this page.</p>`), summaryHtml(), "Finishing your booking");
    clearInterval(C.timer);
    const r = await guestFinish(hd().booking_id, C.guestToken, C.details, C.wallet);
    if (r.paid) { C.done = true; return guestBooked(r); }
    // refused before charging (the authorisation is released): say why; for a fixable one, a fresh payment on the same table
    C.paying = false; C.wallet = null;
    if (r.error === "hold_expired" || r.error === "overlapping_booking" || r.error === "too_many_bookings") { C.done = true; return out(r.message, { code: r.error }); }
    try { C.intent = await pay("guest_intent", { booking_id: hd().booking_id, guest_token: C.guestToken }); } catch { C.done = true; return out(r.message, { code: r.error }); }
    startTimer(); draw(r.message);
  }
  function mountPayment() {
    const info = C.intent;
    funnel("pay", v.id, { booking_id: hd().booking_id });
    C.cardComplete = false;
    C.stripe = C.stripe && C.stripeKey === info.publishable_key ? C.stripe : Stripe(info.publishable_key); C.stripeKey = info.publishable_key;
    const elements = (C.elements = C.stripe.elements({ clientSecret: info.client_secret, appearance: { theme: "stripe", variables: { colorPrimary: "#34548A", colorText: "#14171F", colorDanger: "#C8402F", fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, sans-serif", borderRadius: "12px", fontSizeBase: "16px", spacingUnit: "4px" } } }));
    let express = null;
    try {
      express = C.expressEl = elements.create("expressCheckout", { buttonHeight: 50, buttonType: { applePay: "book", googlePay: "book" }, paymentMethods: { applePay: "auto", googlePay: "auto", link: "never", amazonPay: "never", paypal: "never", klarna: "never" }, ...(C.guestPay ? { emailRequired: true, phoneNumberRequired: true } : {}) });
      express.mount("#express-element");
      express.on("ready", (e) => {
        const any = e.availablePaymentMethods && Object.values(e.availablePaymentMethods).some(Boolean);
        const box = document.getElementById("express-element");
        if (!any) box?.remove(); else box?.insertAdjacentHTML("afterend", '<div class="ordiv"><span>or pay by card</span></div>');
      });
      // Apple Pay / Google Pay: check the form first; the wallet sheet only opens when nothing is missing.
      express.on("click", (event) => { const p = firstProblem({ skipCard: true, wallet: !!C.guestPay }); if (p) { showErr(p[0], p[1]); return; } C.details.phone = normalisePhone(C.details.phone); event.resolve(); });
      express.on("confirm", async (ev) => {
        C.paying = true; clearErr("card");
        if (C.guestPay) { const bd = ev?.billingDetails || {}; C.wallet = { name: bd.name || "", email: bd.email || "", phone: bd.phone || "" }; }
        else await saveVisit(hd().booking_id, C.details);
        sstore.set("eb.web.pending", JSON.stringify({ id: hd().booking_id, details: C.details, ...(C.guestPay ? { guestToken: C.guestToken } : {}) }));
        const { error } = await C.stripe.confirmPayment({ elements, clientSecret: info.client_secret, confirmParams: { return_url: returnUrl() }, redirect: "if_required" });
        if (error) { C.paying = false; showErr("card", error.message); return; }
        await finishPayment();
      });
    } catch { /* express checkout unavailable: the card form still works */ }
    const pe = (C.paymentEl = elements.create("payment", { layout: "tabs", wallets: { applePay: express ? "never" : "auto", googlePay: express ? "never" : "auto" } }));
    pe.mount("#pay-element");
    pe.on("change", (e) => { C.cardComplete = !!e.complete; if (e.complete) clearErr("card"); });
  }
  const confirmParams = (id) => ({ p_device: deviceId, p_claim: id, p_name: C.details.name.trim(), p_phone: C.details.phone, p_request: null, p_external_ref: C.details.venueRef || null, p_share_contact: C.details.share ? true : null, p_marketing: C.details.marketing ? true : null, p_first_visit: C.details.firstVisit ?? null });
  function after(b) {
    if (C.guestPay) return;
    newsConsent(b?.id || hd().booking_id, C.details);
    const n = C.details.name.trim().split(/\s+/);
    rpc("save_profile", { p_first: n[0], p_last: n.slice(1).join(" ") || null, p_phone: C.details.phone }).catch(() => {});
    sstore.set("eb.web.pending", null);
    go("/booking/" + b.id, { new: 1 });
  }
  async function finishPayment() {
    if (C.guestPay) return finishGuest();
    unmount();
    scene(v, gateHtml("Finishing your booking…", `<p class="lead">Confirming your payment. Please don't close this page.</p>`), summaryHtml(), "Finishing your booking");
    clearInterval(C.timer);
    try { const b = await settleBooking(hd().booking_id, C.details); C.done = true; if (b) after(b); }
    catch (e) {
      scene(v, `<div class="notice gold ck-alert" role="alert">${esc(e.message || friendly(e))}</div>${gateHtml("We're still confirming", `<p class="lead">If you were charged, don't pay again: your booking will appear under <a class="link" href="#/bookings">Bookings</a> as soon as the payment is confirmed, or contact <a class="link" href="../support.html">support</a>.</p>`)}`, summaryHtml(), "We're still confirming");
    }
  }
  draw();
  // Just signed in from this step: carry on by itself (book now, or bring up the card form).
  if (autoGo) { if (!payNeeded()) submit(); else { document.getElementById("pay-element")?.scrollIntoView({ block: "center" }); toast("You're signed in. Pay to book."); } }
}
// Payment didn't go through (book-pay-failed look): the server's or Stripe's own words, then one way on.
const notDone = (msg, href, label) => `<div class="notice gold ck-alert" role="alert"><b>Booking not completed.</b> ${esc(msg)}</div>${gateHtml("Booking not completed")}<div class="ck-acts"><a class="btn lg" href="${href}">${esc(label)}</a></div>`;
// Stripe sends the diner back here after a redirect-based payment method (?pay=<booking id>).
export async function viewReturn(q) {
  setTitle("Booking");
  const id = q.pay;
  scene(null, gateHtml("Finishing your booking…", `<p class="lead">Confirming your payment.</p>`), "", "Finishing your booking");
  let pending = null;
  try { pending = JSON.parse(sstore.get("eb.web.pending") || "null"); } catch { /* ignore */ }
  const d = pending?.id === id ? pending.details : { name: "", phone: "", request: "", share: false, marketing: false, venueRef: "" };
  history.replaceState(null, "", location.pathname + "#/");
  if (pending?.id === id && pending.guestToken) {
    if (q.redirect_status === "failed") return scene(null, notDone("The payment didn't go through. Nothing was charged.", "#/", "Back to restaurants"), "", "Booking not completed");
    const r = await guestFinish(id, pending.guestToken, d, null);
    if (r.paid) return guestBooked(r);
    sstore.set("eb.web.pending", null);
    return scene(null, notDone(r.message, "#/", "Back to restaurants"), "", "Booking not completed");
  }
  try {
    if (q.redirect_status === "failed") throw new ApiError("payment_failed", "The payment didn't go through. Please try booking again.");
    const b = await settleBooking(id, d);
    if (b) newsConsent(b.id || id, d);
    sstore.set("eb.web.pending", null);
    if (b) go("/booking/" + b.id, { new: 1 });
  } catch (e) {
    scene(null, notDone(e.message || friendly(e), "#/bookings", "Bookings"), "", "Booking not completed");
  }
}
