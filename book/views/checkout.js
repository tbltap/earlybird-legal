import { paymentMatches } from "../locale.js?v=global34";
import i18n from "../language.js?v=global34";
// Checkout: viewCheckout, viewReturn, guest pay-first (moved as-is from book/app.js). Owner: W3. The money logic stays verbatim.
import { ApiError, Auth, BOOKING_PARTY_MIN, CREDIT, DIETS, ERR, S, clampParty, dealLine, dealRule, offWord, deviceId, friendly, funnel, guestBooked, guestFinish, HEALTH_NEED, HEALTH_TICK, healthShared, isPreview, loadConfig, newsConsent, normalisePhone, partyMax, pay, rate10, rpc, saveVisit, settleBooking, sstore, termsSeen } from "../core.js?v=global34";
import { cardPhoto, cuisineText, esc, fmtDate, fmtLong, go, ic, m0, money, route, setTitle, showRaw, time12, toast, todayAt, val, view } from "../app.js?v=global34";
import { previewHtml } from "./place.js?v=global34";
import { SMS_LINE, bindCodeBoxes, codeBoxesHtml, prettyPhone } from "./account.js?v=global34";

// ── Look (W3, 29 Nov 2026): a centred panel over the dimmed place page on desktop, a full sheet on phones
// (mock-ups book*.html). Markup only: every number below comes from the hold, never from this file.
function ensureCss() {
  if (document.getElementById("ck-css")) return;
  const l = document.createElement("link"); l.id = "ck-css"; l.rel = "stylesheet"; l.href = "/assets/css/checkout.css?v=20261220bls1"; document.head.appendChild(l);
}
// The dimmed page behind the panel: the restaurant's own name, address and photo (desktop only; hidden on phones).
const bgHtml = (v) => { if (!v) return ""; const img = cardPhoto(v);
  return ("<div class=\"ck-bg\" aria-hidden=\"true\"><div class=\"wrap\"><p class=\"small\">" + i18n.phrase("‹ Back", true) + "</p><div class=\"ck-bgrow\"><div><h1>" + `${esc(v.name)}` + "</h1>" + `${v.address ? `<p class="muted">${esc(v.address)}</p>` : ""}` + "</div>" + `${img ? `<div class="ck-bgph"><img src="${esc(img)}" alt="" onerror="this.remove()"></div>` : "<div></div>"}` + "</div></div></div><div class=\"ck-dim\"></div>"); };
// The panel. main = the step; side = the summary card (or "" for none).
function scene(v, main, side = "", label = i18n.tr("Book a table")) {
  ensureCss();
  const close = v ? `#/r/${esc(v.slug)}` : "#/";
  showRaw(`<div class="ck-scene">${bgHtml(v)}<section class="ck-modal" id="co" role="dialog" aria-label="${esc(label)}"><div class="ck-bar"><a class="ck-x" href="${close}" aria-label="${i18n.ui("Close")}">${ic("x")}</a></div>
    <div class="ck-body${side ? "" : " solo"}"><div class="ck-main">${main}</div>${side}</div></section></div>`);
}
const dayWord = (v, d) => (d === todayAt(v?.timezone) ? i18n.tr("Today") : fmtDate(d, { weekday: "short", day: "numeric", month: "short" }));
const dinersWord = (n) => `${n} ${n === 1 ? i18n.phrase("diner", true) : i18n.phrase("diners", true)}`;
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
  // One page: party, details, payment and one "Pay and book" button (like Apple Pay checkouts). If something is
  // missing, that field is marked, scrolled to and focused, with a line saying what to add.
  const C = { hold: null, venue: null, profile: null, intent: null, timer: null, done: false, paying: false, details: null, cardComplete: false, busy: false };
  const slug = q.v, wanted = { deal: q.deal, date: q.date, time: q.time, meal: q.meal || "dinner", diners: clampParty(q.diners), option: q.opt === "nodrink" ? "nodrink" : "standard" };
  if (!slug || !wanted.deal || !wanted.date || !wanted.time) return go("/");
  setTitle(i18n.phrase("Checkout", false));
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
    if (e?.code === "not_invited") return inviteGate();   // invite-only-book-01
    if (e?.code === "not_yet_bookable") return scene(v, (`${previewHtml(v)}` + "<a class=\"btn lg line\" href=\"#/r/" + `${esc(v.slug)}` + "\">" + i18n.phrase("See %@", true, `${esc(v.name)}`) + "</a>"), "", v.name);
    if (e?.code === "already_here") {   // 0621: inside the restaurant
      return scene(v, (`${gateHtml(i18n.phrase("You're already here.", false), `<div class="notice gold ck-alert" role="alert">${esc(ERR.already_here.replace(/^You're already here\. /, ""))}</div>`)}` + "<div class=\"ck-acts\"><a class=\"btn lg line\" href=\"#/r/" + `${esc(v.slug)}` + "\">" + i18n.phrase("Back to %@", true, `${esc(v.name)}`) + "</a></div>"), sideHtml(v, wantedWhen()), i18n.phrase("You're already here", false));
    }
    if (e?.code === "location_needed") {   // 0621: book-now, location off or refused
      scene(v, (`${gateHtml(i18n.phrase("Turn on location", false), `<p class="lead">${esc(ERR.location_needed)}</p><p class="small muted">Allow location for eatearlybird.com in your browser settings (on iPhone: Settings, Privacy &amp; Security, Location Services, Safari Websites), then tap Try again.</p>`)}` + "<div class=\"ck-acts\"><button class=\"btn lg\" type=\"button\" id=\"ck-geo-retry\">" + `${i18n.ui("Try again")}` + "</button><a class=\"btn lg line\" href=\"#/r/" + `${esc(v.slug)}` + "\">" + i18n.phrase("Pick a later time", true) + "</a></div>"), sideHtml(v, wantedWhen()), i18n.phrase("Turn on location", false));
      const t = document.getElementById("ck-geo-retry"); if (t) t.onclick = () => location.reload();
      return;
    }
    const code = e?.code, full = code === "sold_out" || code === "slot_in_past" || code === "slot_not_offered", expired = code === "hold_expired";
    const head = other ? i18n.phrase("You already have a table then", false) : full ? i18n.phrase("Pick another time", false) : expired ? i18n.phrase("We let your table go", false) : i18n.phrase("Couldn't hold that table", false);
    const alert = full ? ("<div class=\"notice gold ck-alert\" role=\"alert\"><b>" + i18n.phrase("Sorry, %@ isn't free.", true, `${time12(wanted.time)}`) + "</b> " + i18n.phrase("%@ Nothing was charged.", true, `${esc(msg)}`) + "</div>")
      : expired ? ("<div class=\"hold ck-expired\">" + `${ic("clock")}` + "<span>" + i18n.phrase("Your hold ended", true) + "</span></div><p class=\"lead\">" + i18n.phrase("%@ Nothing was charged.", true, `${esc(msg)}`) + "</p>")
      : `<div class="notice gold ck-alert" role="alert">${esc(msg)}</div>`;
    const acts = other ? ("<a class=\"btn lg\" href=\"#/booking/" + `${esc(other)}` + "\">" + `${i18n.ui("View booking")}` + "</a><a class=\"btn lg line\" href=\"#/r/" + `${esc(v.slug)}` + "\">" + i18n.phrase("Choose another time", true) + "</a>")
      : ("<a class=\"btn lg\" href=\"#/r/" + `${esc(v.slug)}` + "\">" + (full ? i18n.phrase("Choose another time", true) : expired ? i18n.phrase("Choose a time again", true) : i18n.phrase("Pick a time", true)) + "</a>");
    scene(v, (`${expired ? "" : alert}` + `${gateHtml(esc(head), expired ? alert : "")}` + "<div class=\"ck-acts\">" + `${acts}` + "</div><p class=\"fine\">" + i18n.phrase("Want somewhere else?", true) + " <a class=\"link\" href=\"#/\">" + i18n.phrase("See other places with a deal", true) + "</a>.</p>"), sideHtml(v, wantedWhen()), head); };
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
  // invite-only-book-01 (owner 12 Dec 2026, "Open to look"): browsing stays open; booking needs an invite.
  const inviteGate = (note = "", bad = true) => {
    const inn = !!Auth.session();
    const box = inn
      ? ("<label class=\"field\"><span>" + i18n.phrase("Invite code", true) + "</span><input id=\"inv-code\" autocomplete=\"off\" autocapitalize=\"characters\" spellcheck=\"false\"></label>")
        + (note ? `<p class="small ${bad ? "" : "ok"}" id="inv-msg" role="alert">${esc(note)}</p>` : "")
        + ("<div class=\"ck-acts\"><button class=\"btn lg\" id=\"inv-use\" type=\"button\">" + i18n.phrase("Use code", true) + "</button></div>")
      : ("<div class=\"ck-acts\"><a class=\"btn lg\" href=\"#/signin?next=" + `${encodeURIComponent(location.hash)}` + "\">" + i18n.phrase("Sign in to use an invite", true) + "</a></div>");
    scene(v, `${gateHtml(i18n.phrase("Early Bird is invite-only for now", false), ("<p class=\"lead\">" + i18n.phrase("Look around as much as you like. To claim a deal or book a table, you need an invite from someone who's already in.", true) + "</p>"))}${box}`
      + ("<p class=\"fine\"><b>" + i18n.phrase("How to get in:", true) + "</b> " + i18n.phrase("ask a friend who's in for their invite link (each person has 3).", true) + "</p>"),
      sideHtml(v, wantedWhen()), i18n.phrase("Invite-only", false));
    const b = document.getElementById("inv-use"), c = document.getElementById("inv-code");
    if (c) c.onkeydown = (k) => { if (k.key === "Enter") b?.click(); };
    if (b) b.onclick = async () => {
      const code = val("inv-code"); if (!code) return inviteGate(i18n.phrase("Enter your invite code.", false));
      b.disabled = true;
      try { const r = await rpc("redeem_invite", { p_code: code, p_device: deviceId });
        if (r && r.ok) { inviteGate(r.message || i18n.phrase("You're in.", false), false); return setTimeout(() => route(), 900); }
        inviteGate((r && r.message) || i18n.phrase("That code doesn't work.", false));
      } catch (x) { inviteGate(friendly(x)); }
    };
  };
  const holdOnce = async () => {
    wanted.diners = clampParty(wanted.diners);
    const at = bookNow() ? (fix ||= await readFix()) : {};
    return rpc("hold", { p_device: deviceId, p_deal: wanted.deal, p_date: wanted.date, p_time: wanted.time, p_diners: wanted.diners, p_meal: wanted.meal, p_option: wanted.option, ...at });
  };
  const makeHold = async () => {
    C.hold = await holdOnce();
    if (!paymentMatches(C.hold, null)) throw new ApiError("config_unavailable", ERR.config_unavailable);   // no Terms update dialog (owner, 29 Nov 2026; 0382); the booking tick stays
  };
  const hd = () => C.hold;
  const bookingMoney = (minor) => money(minor, hd().currency);
  const payNeeded = () => hd().payment_mode === "stripe" && hd().amount_due_cents > 0;
  const prepPayment = async () => {
    if (guest) { C.intent = null; C.guestPay = false; C.guestToken = null; if (payNeeded()) await startGuestPay(); return; }
    C.intent = null;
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
  const reqText = () => (hd().requirements || []).map((r) => i18n.phrase("%@ %@ per person", false, `${r.per_person}`, `${r.label.toLowerCase()}`)).join(", ");
  const rules = () => { const r = (v.deal?.conditions || []).filter((c) => !/food only|drinks are full price/i.test(c));   /* food-and-drink-web-01 */ const dr = dealRule(v.deal); if (dr && !r.some((c) => /food only|full price/i.test(c))) r.unshift(dr);   // deal-scope-01: the rule from off_types
    if (reqText() && hd().option !== "nodrink") r.unshift(i18n.phrase("Order %@", false, `${reqText()}`)); if (!r.some((c) => /15 ?min/i.test(c))) r.unshift(i18n.phrase("Arrive within 15 minutes of your time", false)); return r; };
  const cfg = S.config;
  // a tester's booking at a preview restaurant (0263): Stripe test mode, nothing is charged
  const testBadge = (mode) => (hd()?.is_test ? ("<span class=\"testbadge\">" + i18n.phrase("Test booking: no real charge · card 4242 4242 4242 4242", true) + "</span>") : mode === "test" ? ("<span class=\"testbadge\">" + i18n.phrase("TEST MODE · card 4242 4242 4242 4242", true) + "</span>") : "");
  const due = () => (C.intent ? C.intent.amount_cents : hd().amount_due_cents);
  // Signing in happens here, in the booking step (owner, 24 Nov 2026: no separate sign-in page): the phone number on the
  // sheet gets a code, the code is typed (or auto-filled) right here, and after the day's 2 codes (0294) or on "Use email
  // instead" it's email and password, also here. Then the step reloads as the account and carries on to book or pay.
  C.si = C.si || { phase: "phone", e164: "", email: "", resendAt: 0, busy: false, msg: "", kind: "err" };
  const goLabel = () => (guest && C.guestPay ? i18n.phrase("Pay %@ and book", false, `${bookingMoney(due())}`) : guest ? (C.si.phase === "code" ? i18n.phrase("Verify and continue", false) : C.si.phase === "email" ? i18n.phrase("Sign in and continue", false) : i18n.tr("Continue")) : payNeeded() ? i18n.phrase("Pay %@ and book", false, `${bookingMoney(due())}`) : i18n.tr("Book now"));

  // Step 2 (details and sign-in) or step 3 (pay / book); step 1 was the time on the place page.
  const stepNo = () => (guest && !C.guestPay ? 2 : 3);
  const headHtml = () => {
    const h = hd(), n = stepNo(), free = due() === 0 && h.fee_cents > 0;
    const what = n === 2 ? i18n.phrase("Your details, then sign in", false) : payNeeded() ? i18n.phrase("Your details and payment", false) : i18n.phrase("Your details", false);
    const title = free ? i18n.phrase("Your booking fee is %@", false, `${bookingMoney(due())}`) : i18n.phrase("Book a table at %@", false, `${esc(v.name)}`);
    const lead = n === 2 ? (payNeeded() ? i18n.phrase("Add your details. Continue texts a code to your phone to sign you in, then you pay %@.", false, `${bookingMoney(due())}`) : i18n.phrase("Add your details. Continue texts a code to your phone to sign you in.", false))
      : payNeeded() ? i18n.phrase("Check your details and pay %@ to book.", false, `${bookingMoney(due())}`) : i18n.phrase("Check your details to book. There's nothing to pay.", false);
    return ("<div class=\"progress\" aria-hidden=\"true\"><i class=\"on\"></i><i class=\"on\"></i><i class=\"" + `${n >= 3 ? "on" : ""}` + "\"></i></div><p class=\"stepnum\">" + i18n.phrase("Step %@ of 3 · %@", true, `${n}`, `${what}`) + "</p>\n      <div class=\"hold\">" + `${ic("clock")}` + "<span>" + i18n.phrase("Your table is held for", true) + " <b class=\"timer\" id=\"timer\">–</b></span></div>\n      <div id=\"expired\" class=\"ck-expiredbox\" hidden><div class=\"notice gold ck-alert\" role=\"alert\"><b>" + i18n.phrase("Your hold ended.", true) + "</b> " + i18n.phrase("We let your table go so other people can book it. Nothing was charged.", true) + "</div><a class=\"btn lg\" href=\"#/r/" + `${esc(v.slug)}` + "\">" + i18n.phrase("Choose a time again", true) + "</a></div>\n      <h2>" + `${title}` + "</h2>\n      " + `${free ? ("<div class=\"notice gold ck-alert\"><b>" + `${h.promo_cents >= h.credit_cents ? i18n.phrase("Free booking fee.", true) : i18n.phrase("Your %@ covers the fee.", true, `${esc(CREDIT)}`)}` + "</b> " + i18n.phrase("Nothing to pay.", true) + "</div>") : ""}` + "\n      <p class=\"lead\">" + `${lead}` + "</p>");
  };
  const summaryHtml = () => {
    const h = hd();
    return sideHtml(v, `${esc(dayWord(v, h.date))} · ${time12(h.time)} · ${dinersWord(h.diners)}`, linesHtml(),
      // simp-web-book-02 (simp-04, simp-03): no promise line; a place's own rule still shows; the cancel rule a booking made now gets
      ("<p class=\"fine\">" + i18n.phrase("Up to 50% off.%@ %@ You pay the restaurant for your meal as normal.", true, `${dealRule(v.deal) ? esc(` ${dealRule(v.deal)}`) : ""}`, `${esc(i18n.phrase("Cancel %@ for %@ back.", false, `${cfg.cancel_start_rule_from && new Date(cfg.cancel_start_rule_from) <= new Date() ? i18n.phrase("up to an hour before", true) : i18n.phrase("before the day", true)}`, `${(cfg.cancel_before_day_percent ?? 50) == 50 ? i18n.phrase("half the fee", true) : i18n.phrase("%@% of the fee", true, `${cfg.cancel_before_day_percent}`)}`))}`) + "</p>"));
  };
  // Every number here is a field of the hold (or the intent's amount, via due()); nothing is worked out in the client.
  const linesHtml = () => {
    const h = hd();
    return ("<div class=\"ck-lines\">\n      <div><span>" + i18n.phrase("Deal", true) + "</span><b>" + `${h.discount ? esc(dealLine(v.deal, h.discount)) : i18n.phrase("None for %@", true, `${dinersWord(h.diners)}`)}` + "</b></div>\n      <div><span>" + i18n.phrase("Booking fee%@", true, `${h.fee_per_diner_cents != null ? (" " + i18n.phrase("for %@ %@", true, `${h.diners}`, `${h.diners === 1 ? i18n.phrase("guest", true) : i18n.phrase("guests", true)}`)) : ""}`) + "</span><span>" + `${bookingMoney(h.fee_cents)}` + "</span></div>\n      " + `${h.promo_cents > 0 ? `<div class="save"><span>${/^Welcome credit/.test(h.promo_title || "") ? `${esc(CREDIT)} (welcome)` : i18n.phrase("Free booking fee", true)}</span><span>−${bookingMoney(h.promo_cents)}</span></div>` : ""}` + "\n      " + `${h.credit_cents - (h.promo_cents || 0) > 0 ? ("<div class=\"save\"><span>" + i18n.phrase("Paid from your %@", true, `${esc(CREDIT)}`) + "</span><span>−" + `${bookingMoney(h.credit_cents - (h.promo_cents || 0))}` + "</span></div>") : ""}` + "\n      " + `${h.credit_kept_cents > 0 && h.amount_due_cents > 0 ? ("<div class=\"kept\"><span>" + i18n.phrase("%@ credit saved for a fee it covers in full", true, `${bookingMoney(h.credit_kept_cents)}`) + "</span></div>") : ""}` + "\n      <div class=\"tot\"><span>" + i18n.phrase("To pay now", true) + "</span><span>" + `${bookingMoney(due())}` + "</span></div>\n      " + `${h.saving_cents > 0 ? ("<div class=\"save\"><span>" + i18n.phrase("You save about", true) + "</span><span>" + `${m0(h.saving_cents, h.currency)}` + "</span></div>") : ""}` + "\n      " + `${cfg.reward_per_booking_cents > 0 ? ("<div class=\"earn\"><span>" + i18n.phrase("%@ %@ you'll earn", true, `${ic("bird")}`, `${esc(CREDIT)}`) + "</span><span>+" + `${money(cfg.reward_per_booking_cents, cfg.reward_currency ?? cfg.currency)}` + "</span></div>") : ""}` + "</div>");
  };
  const field = (id, label, input, hint = "") => `<div class="field ck-f" id="w-${id}"><label for="${id}">${i18n.ui(label)}</label>${input}${hint ? `<div class="hint">${hint}</div>` : ""}<div class="ferr ck-err" id="e-${id}" role="alert" hidden></div></div>`;

  // cancelline-web02: what they get if the restaurant cancels (Terms, section 7). Only where a fee is paid or credit is used: not on a
  // $0 fee or a free pass (its promo_title doesn't say credit). Someone without an account pays as a guest: back to the card.
  const cancelNote = () => {
    const h = hd(), credit = h.credit_cents > (h.promo_cents || 0) || (h.promo_cents > 0 && /credit/i.test(h.promo_title || ""));
    if (!payNeeded() && !credit) return "";
    return `<p class="small" id="cancel-note">${guest && C.guestPay ? i18n.phrase("If the restaurant cancels, you get the whole fee back to your card.", true) : i18n.phrase("If the restaurant cancels, you get the whole fee back as Early Bird credit, not to your card. Credit for a card payment lasts 30 days.", true)}</p>`;
  };
  function formHtml(msg) {
    const d = C.details, h = hd();
    return (`${msg ? `<div class="notice gold ck-alert" role="alert">${esc(msg)}</div>` : resumed ? ("<div class=\"notice ck-alert\" role=\"status\">" + i18n.phrase("You're signed in. Check your details%@ to book.", true, `${payNeeded() ? (" " + i18n.phrase("and pay", true)) : ""}`) + "</div>") : ""}` + "\n      <div class=\"ck-grp\"><h4>" + i18n.phrase("Your table", true) + "</h4>\n        <div class=\"party\"><button type=\"button\" id=\"d-minus\" aria-label=\"" + i18n.phrase("Fewer diners", true) + "\" " + `${h.diners <= BOOKING_PARTY_MIN ? "disabled" : ""}` + ">−</button><output id=\"d-n\" aria-live=\"polite\">" + `${h.diners}` + "</output><button type=\"button\" id=\"d-plus\" aria-label=\"" + i18n.phrase("More diners", true) + "\" " + `${h.diners >= partyMax(h.max_diners) ? "disabled" : ""}` + ">+</button><span class=\"muted small\">" + i18n.phrase("%@ · %@ to %@", true, `${h.diners === 1 ? i18n.phrase("diner", true) : i18n.phrase("diners", true)}`, `${BOOKING_PARTY_MIN}`, `${partyMax(h.max_diners)}`) + "</span></div>\n        " + `${h.nodrink_discount ? ("<div class=\"seg ck-seg\" role=\"radiogroup\" aria-label=\"" + i18n.phrase("Discount option", true) + "\">\n          <button type=\"button\" role=\"radio\" data-opt=\"standard\" class=\"" + `${h.option === "standard" ? "on" : ""}` + "\" aria-checked=\"" + `${h.option === "standard"}` + "\"><b>" + i18n.phrase("%@% off%@", true, `${h.standard_discount}`, `${dealRule(v.deal) ? "" : (" " + i18n.phrase("your bill", true))}`) + "</b><small>" + `${reqText() ? esc(reqText()) : i18n.phrase("Nothing extra", true)}` + "</small></button>\n          <button type=\"button\" role=\"radio\" data-opt=\"nodrink\" class=\"" + `${h.option === "nodrink" ? "on" : ""}` + "\" aria-checked=\"" + `${h.option === "nodrink"}` + "\"><b>" + i18n.phrase("%@% off%@", true, `${h.nodrink_discount}`, `${dealRule(v.deal) ? "" : (" " + i18n.phrase("your bill", true))}`) + "</b><small>" + i18n.phrase("No drinks needed", true) + "</small></button></div>") : ""}` + "\n        <div class=\"notice ck-note\">" + i18n.phrase("Arrive within 15 minutes of your time. After that the deal and any booking fee are lost.", true) + "</div>\n      </div>\n      " + `${""}` + "\n      <div class=\"ck-grp\"><h4>" + i18n.phrase("Your details", true) + "</h4>\n        " + `${field("c-name", "Name", ("<input id=\"c-name\" type=\"text\" autocomplete=\"name\" maxlength=\"80\" value=\"" + `${esc(d.name)}` + "\" placeholder=\"" + i18n.phrase("First and last name", true) + "\">"))}` + "\n        " + `${guest && C.guestPay ? field("c-phone", "Mobile", `<input id="c-phone" type="tel" dir="ltr" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="+1 310 555 0101" value="${esc(d.phone)}">`, i18n.phrase("For this booking. Apple Pay or Google Pay can fill this in.", false))
          + field("c-email", "Email", `<input id="c-email" type="email" dir="ltr" autocomplete="email" inputmode="email" maxlength="120" placeholder="you@example.com" value="${esc(d.email || "")}">`, i18n.phrase("For this booking.", false))
          : guest ? field("c-phone", "Your phone number", `<input id="c-phone" type="tel" dir="ltr" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="+1 310 555 0101" value="${esc(d.phone)}" ${C.si.phase === "code" ? "readonly" : ""}>`, SMS_LINE)
          : field("c-phone", "Mobile", `<input id="c-phone" type="tel" dir="ltr" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="+1 310 555 0101" value="${esc(d.phone)}">`, i18n.phrase("Only for this booking, if the restaurant needs to reach you.", false))}` + "\n        <p class=\"small muted\">" + i18n.phrase("Diet or allergies? Add them in", true) + " <a class=\"link\" href=\"#/account\">" + `${i18n.ui("Profile")}` + "</a>.</p>" + `${""}` + "\n        " + `${field("c-req", "A note for the restaurant", ("<input id=\"c-req\" type=\"text\" maxlength=\"120\" value=\"" + `${esc(d.request)}` + "\" placeholder=\"" + i18n.phrase("A high chair, a window seat, a birthday…", true) + "\">"))}` + "\n      </div>\n      " + `${payNeeded() && guest && !C.guestPay ? ("<div class=\"ck-grp\"><h4>" + `${i18n.ui("Payment")}` + "</h4><p class=\"small muted\">" + i18n.phrase("After the code, pay %@ with Apple Pay, Google Pay or a card. Your table stays held.", true, `${bookingMoney(due())}`) + "</p></div>")
        : payNeeded() ? ("<div class=\"ck-grp\"><h4>" + i18n.phrase("Pay the booking fee", true) + "</h4>" + `${guest && C.guestPay ? ("<p class=\"small\">" + i18n.phrase("Your card is only held now. We charge it once your booking is confirmed; if it can't be, the hold is released and you're not charged.", true) + "</p>") : ""}` + cancelNote() + "<div id=\"express-element\" class=\"ck-express\"></div><div id=\"pay-element\" class=\"ck-card\"></div><div class=\"ferr ck-err notice gold ck-alert\" id=\"e-card\" role=\"alert\" hidden></div></div>") : ""}` + (payNeeded() || (guest && !C.guestPay) ? "" : cancelNote()) + "\n      <div class=\"ck-f\" id=\"w-c-ok\"><label class=\"check\"><input type=\"checkbox\" id=\"c-ok\" " + `${d.accepted ? "checked" : ""}` + "><span>" + i18n.phrase("I agree to the", true) + " <a class=\"link\" href=\"../terms.html\" target=\"_blank\" rel=\"noopener\">" + `${i18n.ui("Terms")}` + "</a>, <a class=\"link\" href=\"../terms.html#6-the-discount-and-the-rules-for-it\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("deal rules", true) + "</a> " + i18n.phrase("and", true) + " <a class=\"link\" href=\"../terms.html#7-cancelling\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("cancellation policy", true) + "</a>" + i18n.phrase(", including", true) + " <a class=\"link\" href=\"../terms.html#19-disputes-and-arbitration\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("binding individual arbitration", true) + "</a>" + i18n.phrase(". If I arrive more than 15 minutes late or break the deal rules, I lose the deal and any booking fee I paid.", true) + "</span></label><div class=\"ferr ck-err\" id=\"e-c-ok\" role=\"alert\" hidden></div></div>\n      <fieldset class=\"ck-chips\"><legend>" + i18n.phrase("Been to %@ before?", true, `${esc(v.name)}`) + " <em class=\"muted\">" + i18n.phrase("Optional", true) + "</em></legend>\n        <label class=\"chip\"><input type=\"radio\" name=\"c-fv\" value=\"true\" " + `${d.firstVisit === true ? "checked" : ""}` + "><span>" + i18n.phrase("First time here", true) + "</span></label>\n        <label class=\"chip\"><input type=\"radio\" name=\"c-fv\" value=\"false\" " + `${d.firstVisit === false ? "checked" : ""}` + "><span>" + i18n.phrase("Been before", true) + "</span></label></fieldset>\n      " + `${""}` + "\n      " + `${guest && !C.guestPay ? siHtml() : ""}` + "\n      <div class=\"ck-paybar\"><div class=\"ck-paysum\"><b>" + `${bookingMoney(due())}` + "</b><span class=\"muted small\">" + `${guest && C.guestPay ? i18n.phrase("Held now, charged once confirmed", true) : guest && payNeeded() && !C.guestPay ? i18n.phrase("to pay after sign-in", true) : payNeeded() ? i18n.phrase("to pay now", true) : due() === 0 && h.credit_cents > 0 ? (h.promo_cents >= h.credit_cents ? i18n.phrase("free booking fee", true) : i18n.phrase("covered by credit", true)) : i18n.phrase("nothing to pay", true)}` + "</span></div><button class=\"btn lg\" id=\"c-go\" type=\"button\">" + `${esc(goLabel())}` + "</button></div>\n      <p class=\"fine ck-next\">" + i18n.phrase("%@Your table is held while the timer runs.", true, `${stepNo() === 2 ? (i18n.phrase("Next: type the code we text you, then", false) + " ") + (payNeeded() ? (i18n.phrase("pay.", false) + " ") : (i18n.phrase("you're booked.", false) + " ")) : ""}`) + "</p>\n      " + `${testBadge(C.intent?.mode || h.stripe_mode)}`);
  }

  let funnelDetails = false;
  function draw(msg) {
    unmount();
    // Compare the server quote with the intent before mounting either payment form.
    if (!paymentMatches(hd(), C.intent) || (payNeeded() && !guest && !C.intent)) {
      clearInterval(C.timer);
      C.done = true;
      return out(msg || ERR.config_unavailable);
    }
    if (!funnelDetails) { funnelDetails = true; funnel("details", v.id, { booking_id: hd().booking_id }); }
    const body = formHtml(msg);
    scene(v, `${headHtml()}${body}`, summaryHtml(), i18n.tr("Book a table"));
    startTimer();
    bind();
    if (C.intent) mountPayment();
  }
  const capture = () => {
    const d = C.details;
    d.name = val("c-name"); d.phone = val("c-phone"); if (document.getElementById("c-email")) d.email = val("c-email"); d.request = val("c-req");
    // simp-web-book-02 (simp-16): diet and allergies come from Profile only, and go to the restaurant only with the health-data OK
    if (!d.healthOk) { d.dietary = []; d.allergies = ""; }
    if (document.getElementById("c-hc")) d.healthTick = document.getElementById("c-hc").checked;
    d.share = !!document.getElementById("c-sh")?.checked; d.marketing = !!document.getElementById("c-mk")?.checked; d.accepted = !!document.getElementById("c-ok")?.checked;
    if (document.getElementById("c-nw")) d.news = document.getElementById("c-nw").checked;
    const fv = document.querySelector('input[name="c-fv"]:checked'); d.firstVisit = fv ? fv.value === "true" : null; // optional; tells the restaurant (0200)
    // simp34-web-01: no reservation name field or "I've booked" tick to read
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
      if (!wallet && d.name.trim().length < 2) return ["c-name", i18n.phrase("Add your name for the booking.", false)];
      if (!wallet && !normalisePhone(d.phone)) return ["c-phone", d.phone ? i18n.phoneHint : i18n.phrase("Add your mobile number.", false)];
      if (!wallet && !/^\S+@\S+\.\S+$/.test(d.email || "")) return ["c-email", i18n.phrase("Add your email address.", false)];
      if (!skipCard && !C.cardComplete) return ["card", i18n.phrase("Add your card details, or use Apple Pay / Google Pay above.", false)];
      if (healthShared(d) && !d.healthOk && !d.healthTick) return ["c-hc", HEALTH_NEED];
      if (!d.accepted) return ["c-ok", i18n.phrase("Check the box to agree to the conditions.", false)];
      return null;
    }
    if (d.name.trim().length < 2) return ["c-name", i18n.phrase("Add your name for the booking.", false)];
    if (!normalisePhone(d.phone)) return ["c-phone", d.phone ? i18n.phoneHint : i18n.phrase("Add your mobile number.", false)];
    // simp34-web-01: no "Book with <place> first" check
    if (!skipCard && payNeeded() && !C.cardComplete) return ["card", i18n.phrase("Add your card details, or use Apple Pay / Google Pay above.", false)];
    if (healthShared(d) && !d.healthOk && !d.healthTick) return ["c-hc", HEALTH_NEED];
    if (!d.accepted) return ["c-ok", i18n.phrase("Check the box to agree to the conditions.", false)];
    return null;
  }
  function bind() {
    const h = hd();
    document.getElementById("d-minus").onclick = () => h.diners > BOOKING_PARTY_MIN && rehold({ diners: h.diners - 1 });
    document.getElementById("d-plus").onclick = () => h.diners < partyMax(h.max_diners) && rehold({ diners: h.diners + 1 });
    document.querySelectorAll("[data-opt]").forEach((b) => (b.onclick = () => b.dataset.opt !== h.option && rehold({ option: b.dataset.opt })));
    ["c-name", "c-phone"].forEach((id) => document.getElementById(id)?.addEventListener("input", () => clearErr(id)));   // simp34-web-01: no reservation name field
    document.getElementById("c-ok").addEventListener("change", () => clearErr("c-ok"));
    document.getElementById("c-hc")?.addEventListener("change", () => clearErr("c-hc"));
    // simp34-web-01: no "I've booked" tick
    document.getElementById("c-go").onclick = submit;
    if (guest) bindSignIn();
  }
  function siHtml() {
    const si = C.si, m = si.msg ? `<div class="msg ck-${si.kind} notice${si.kind === "err" ? " gold" : ""} ck-alert" role="alert">${esc(si.msg)}</div>` : "";
    if (si.phase === "code") return `<div class="ck-grp ck-si" id="si"><h4>${i18n.ui("Enter the code")}</h4>${m}<p class="small muted">${esc(i18n.sentTo(prettyPhone(si.e164)))}</p>${codeBoxesHtml()}
      <p class="small ck-silinks"><button class="link ck-lk" type="button" id="si-resend" disabled>${i18n.ui("Resend code")}</button> · <button class="link ck-lk" type="button" id="si-change">${i18n.ui("Change number")}</button> · <button class="link ck-lk" type="button" id="si-email">${i18n.ui("Use email instead")}</button></p></div>`;
    if (si.phase === "email") return ("<div class=\"ck-grp ck-si\" id=\"si\"><h4>" + i18n.phrase("Sign in with email", true) + "</h4>" + `${m}` + "\n      <label class=\"field\"><span>" + `${i18n.ui("Email")}` + "</span><input id=\"si-em\" type=\"email\" dir=\"ltr\" autocomplete=\"email\" inputmode=\"email\" value=\"" + `${esc(si.email)}` + "\"></label>\n      <label class=\"field\"><span>" + `${i18n.ui("Password")}` + "</span><input id=\"si-pw\" type=\"password\" autocomplete=\"current-password\"></label>\n      <p class=\"small ck-silinks\"><button class=\"link ck-lk\" type=\"button\" id=\"si-forgot\">" + i18n.phrase("Forgot password?", true) + "</button> · <button class=\"link ck-lk\" type=\"button\" id=\"si-phone\">" + i18n.phrase("Use a text code instead", true) + "</button></p></div>");
    return ("<div id=\"si\" class=\"small muted ck-sihint\">" + i18n.phrase("%@Continue texts a code to your phone number to sign you in. New here? An account is made for you.", true, `${m}`) + " <button class=\"link ck-lk\" type=\"button\" id=\"si-email\">" + `${i18n.ui("Use email instead")}` + "</button></div>");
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
      if (!/^\S+@\S+\.\S+$/.test(si.email)) { si.msg = i18n.phrase("Type your email above first, then tap Forgot password.", false); si.kind = "err"; return draw(); }
      try { await Auth.reset(si.email); si.msg = i18n.phrase("Check your email for a link to set a new password.", false); si.kind = "ok"; } catch (e) { si.msg = e.message; si.kind = "err"; }
      draw();
    };
    if (si.phase === "code") {
      const ctl = bindCodeBoxes((c) => verifyCode(c, ctl));
      const rs = document.getElementById("si-resend");
      clearInterval(siTick);
      siTick = setInterval(() => { if (!rs.isConnected) return clearInterval(siTick); const left = Math.ceil((si.resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = i18n.resend(left); }, 500);
      rs.onclick = () => { capture(); sendCode(true); };
    }
  }
  const LIMIT_RE = /today's \d+ text codes|daily limit|text codes for this number/i;
  async function sendCode(again = false) {
    const si = C.si, num = normalisePhone(C.details.phone);
    signinShown();
    if (!num) return showErr("c-phone", i18n.phoneHint);
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = i18n.tr("Sending…");
    try { await Auth.sendPhoneCode(num); si.e164 = num; si.phase = "code"; si.resendAt = Date.now() + 30000; si.msg = again ? i18n.phrase("We sent a new code.", false) : ""; si.kind = "ok"; }
    catch (e) {
      // after the day's 2 codes for this number (0294): email and password, right here
      if (LIMIT_RE.test(e.message || "")) { si.phase = "email"; si.msg = i18n.phrase("You've had today's 2 text codes for this number. Sign in with your email and password instead.", false); si.kind = "info"; }
      else { si.msg = e.message || friendly(e); si.kind = "err"; }
    }
    draw();
  }
  async function verifyCode(code, ctl) {
    const si = C.si; if (si.busy) return; si.busy = true;
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = i18n.tr("Checking…");
    try { await Auth.verifyPhoneCode(si.e164, code); await signedIn(); }
    catch (e) { si.busy = false; ctl?.error(); ctl?.clear(); btn.disabled = false; btn.textContent = goLabel(); const box = document.getElementById("codebox"); document.querySelector("#si .msg")?.remove(); box?.insertAdjacentHTML("beforebegin", `<div class="msg err" role="alert">${esc(e.message || friendly(e))}</div>`); }
  }
  async function emailSignIn() {
    const si = C.si; si.email = val("si-em"); const pw = document.getElementById("si-pw")?.value || "";
    if (!/^\S+@\S+\.\S+$/.test(si.email)) { si.msg = i18n.phrase("Check your email address and try again.", false); si.kind = "err"; return draw(); }
    if (!pw) { si.msg = i18n.phrase("Type your password.", false); si.kind = "err"; return draw(); }
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = i18n.phrase("Signing in…", false);
    try { await Auth.signIn(si.email, pw); await signedIn(); }
    catch (e) { si.msg = e.message || friendly(e); si.kind = "err"; draw(); }
  }
  // Signed in: move this browser's things to the account, keep what was typed, and reload the step as the account. The
  // next hold (as the account) replaces the visitor's; the step then books, or shows the card form, by itself.
  async function signedIn() {
    termsSeen();   // web-termssaved87: the line is under the phone number on this form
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
      btn.disabled = true; btn.textContent = i18n.phrase("Booking…", false);
      try { await saveVisit(hd().booking_id, C.details); const b = await rpc("confirm", confirmParams(hd().booking_id)); C.done = true; after(b); }
      catch (e) { if (e.code === "hold_expired" || e.code === "overlapping_booking") { clearInterval(C.timer); C.done = true; return out(friendly(e), e); } btn.disabled = false; btn.textContent = goLabel(); draw(friendly(e)); }
      return;
    }
    btn.disabled = true; btn.textContent = i18n.phrase("Paying…", false); C.paying = true; clearErr("card");
    if (!C.guestPay) await saveVisit(hd().booking_id, C.details);
    sstore.set("eb.web.pending", JSON.stringify({ id: hd().booking_id, details: C.details, ...(C.guestPay ? { guestToken: C.guestToken } : {}) }));
    const { error } = await C.stripe.confirmPayment({ elements: C.elements, confirmParams: { return_url: returnUrl(), payment_method_data: { billing_details: { name: C.details.name, email: (C.guestPay ? C.details.email : C.profile.email) || undefined, phone: C.details.phone } } }, redirect: "if_required" });
    if (error) { C.paying = false; btn.disabled = false; btn.textContent = goLabel(); return showErr("card", error.message || i18n.phrase("The payment didn't go through. Try another card.", false)); }
    await finishPayment();
  }
  const returnUrl = () => `${location.origin}${location.pathname}?pay=${hd().booking_id}`;
  async function finishGuest() {
    unmount();
    scene(v, gateHtml(i18n.phrase("Finishing your booking…", false), ("<p class=\"lead\">" + i18n.phrase("Checking your table. Please don't close this page.", true) + "</p>")), summaryHtml(), i18n.phrase("Finishing your booking", false));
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
        if (!any) box?.remove(); else box?.insertAdjacentHTML("afterend", ("<div class=\"ordiv\"><span>" + i18n.phrase("or pay by card", true) + "</span></div>"));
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
  const confirmParams = (id) => ({ p_device: deviceId, p_claim: id, p_name: C.details.name.trim(), p_phone: C.details.phone, p_request: null, p_external_ref: null /* simp34-web-01 */, p_share_contact: C.details.share ? true : null, p_marketing: C.details.marketing ? true : null, p_first_visit: C.details.firstVisit ?? null });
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
    scene(v, gateHtml(i18n.phrase("Finishing your booking…", false), ("<p class=\"lead\">" + i18n.phrase("Confirming your payment. Please don't close this page.", true) + "</p>")), summaryHtml(), i18n.phrase("Finishing your booking", false));
    clearInterval(C.timer);
    try { const b = await settleBooking(hd().booking_id, C.details); C.done = true; if (b) after(b); }
    catch (e) {
      scene(v, `<div class="notice gold ck-alert" role="alert">${esc(e.message || friendly(e))}</div>${gateHtml(i18n.phrase("We're still confirming", false), ("<p class=\"lead\">" + i18n.phrase("If you were charged, don't pay again: your booking will appear under", true) + " <a class=\"link\" href=\"#/bookings\">" + `${i18n.ui("Bookings")}` + "</a> " + i18n.phrase("as soon as the payment is confirmed, or contact", true) + " <a class=\"link\" href=\"../support.html\">" + i18n.phrase("support", true) + "</a>.</p>"))}`, summaryHtml(), i18n.phrase("We're still confirming", false));
    }
  }
  draw();
  // Just signed in from this step: carry on by itself (book now, or bring up the card form).
  if (autoGo && !C.done) { if (!payNeeded()) submit(); else { document.getElementById("pay-element")?.scrollIntoView({ block: "center" }); toast(i18n.phrase("You're signed in. Pay to book.", false)); } }
}
// Payment didn't go through (book-pay-failed look): the server's or Stripe's own words, then one way on.
const notDone = (msg, href, label) => ("<div class=\"notice gold ck-alert\" role=\"alert\"><b>" + i18n.phrase("Booking not completed.", true) + "</b> " + `${esc(msg)}` + "</div>" + `${gateHtml(i18n.phrase("Booking not completed", false))}` + "<div class=\"ck-acts\"><a class=\"btn lg\" href=\"" + `${href}` + "\">" + `${esc(label)}` + "</a></div>");
// Stripe sends the diner back here after a redirect-based payment method (?pay=<booking id>).
export async function viewReturn(q) {
  setTitle(i18n.tr("Booking"));
  const id = q.pay;
  scene(null, gateHtml(i18n.phrase("Finishing your booking…", false), ("<p class=\"lead\">" + i18n.phrase("Confirming your payment.", true) + "</p>")), "", i18n.phrase("Finishing your booking", false));
  let pending = null;
  try { pending = JSON.parse(sstore.get("eb.web.pending") || "null"); } catch { /* ignore */ }
  const d = pending?.id === id ? pending.details : { name: "", phone: "", request: "", share: false, marketing: false, venueRef: "" };
  history.replaceState(null, "", location.pathname + "#/");
  if (pending?.id === id && pending.guestToken) {
    if (q.redirect_status === "failed") return scene(null, notDone(i18n.phrase("The payment didn't go through. Nothing was charged.", false), "#/", i18n.phrase("Back to restaurants", false)), "", i18n.phrase("Booking not completed", false));
    const r = await guestFinish(id, pending.guestToken, d, null);
    if (r.paid) return guestBooked(r);
    sstore.set("eb.web.pending", null);
    return scene(null, notDone(r.message, "#/", i18n.phrase("Back to restaurants", false)), "", i18n.phrase("Booking not completed", false));
  }
  try {
    if (q.redirect_status === "failed") throw new ApiError("payment_failed", i18n.phrase("The payment didn't go through. Please try booking again.", false));
    const b = await settleBooking(id, d);
    if (b) newsConsent(b.id || id, d);
    sstore.set("eb.web.pending", null);
    if (b) go("/booking/" + b.id, { new: 1 });
  } catch (e) {
    scene(null, notDone(e.message || friendly(e), "#/bookings", i18n.phrase("Bookings", false)), "", i18n.phrase("Booking not completed", false));
  }
}
