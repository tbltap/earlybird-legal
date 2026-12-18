// Bookings: my bookings, a booking, guest booking (manage), cancel (moved as-is from book/app.js). Owner: W4.
import { Auth, BOOKING_PARTY_MAX, CFG, CREDIT, GUEST_KEY, S, cancelPreview, clampParty, dealLine, dealRule, offWord, deviceId, friendly, funnel, guestTokens, loadAvail, loadConfig, normalisePhone, pay, rpc, store } from "../core.js?v=20261218su11";
import { APP, SUPPORT, cardPhoto, confirmDialog, esc, fmtDate, fmtLong, fmtStamp, ic, m0, money, navigate, setTitle, showPage, showRaw, slugify, time12, toast, todayAt, val, view } from "../app.js?v=20261218su11";
import { SMS_LINE, acNav, bindAcNav, bindCodeBoxes, codeBoxesHtml, ensureCss, prettyPhone } from "./account.js?v=20261218su11";

// One page frame for every screen here: the booking rows layout (assets/css/account.css).
// Signed in, the account menu sits beside it (Profile one tap from My bookings; owner, 30 Nov 2026).
const bkPage = (inner) => {
  ensureCss();
  if (!Auth.session()) return showRaw(`<div class="bk-page">${inner}</div>`);
  showRaw(`<div class="ac-page">${acNav("bookings")}<div class="ac-main"><div class="bk-page">${inner}</div></div></div>`);
  bindAcNav();
};
const photoHtml = (v) => { const img = cardPhoto(v); return img ? `<div class="ph"><img src="${esc(img)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></div>` : ""; };
const partyTxt = (n) => `${n} ${n === 1 ? "person" : "people"}`;
const dayTxt = (b) => `${fmtDate(b.date, { weekday: "short", day: "numeric", month: "short" })} · ${time12(b.time)} · ${partyTxt(b.diners)}`;


/* ───────────────────────────── a guest booking (0317) ───────────────────────────── */
// The confirmation and manage page for a booking made without an account (#/manage?t=<manage token>). The token is the
// whole credential, so it lives after # (never in a server log or referrer). "Verify your number" is the usual phone code;
// then claim_guest_bookings moves the booking into the account (only when the verified phone is the booking's phone).
export async function viewGuestBooking(q) {
  setTitle("Your booking");
  const t = q.t || "";
  let b = null;
  try { b = await rpc("guest_booking", { p_manage_token: t }); } catch (e) {
    if (e.code === "sign_in_to_manage") return bkPage(`<div class="bk-row bk-first"><div><h1>This booking is in your account</h1><p class="muted bk-addr">Sign in to see or change it.</p></div><div><a class="btn" href="#/bookings">My bookings</a></div></div>`);
    return bkPage(`<div class="bk-row bk-first"><div><h1>This link doesn't work</h1><p class="muted bk-addr">It may be old or incomplete.</p></div><div><a class="btn" href="#/">Back to restaurants</a></div></div>`);
  }
  const link = `${CFG.siteUrl || location.origin}/book/#/manage?t=${encodeURIComponent(t)}`;
  const v = b.venue || {}, when = `${esc(fmtDate(b.date, { weekday: "long", month: "long", day: "numeric" }))} at ${time12(b.time)}`;
  const st = { step: "offer", e164: normalisePhone(b.phone || b.guest_phone || "") || "", msg: "", kind: "err", resendAt: 0, busy: false };
  let tick = null; view.cleanup = () => clearInterval(tick);
  const verifyHtml = () => {
    const m = st.msg ? `<div class="notice ${st.kind === "err" ? "gold" : ""} ac-msg" role="alert">${esc(st.msg)}</div>` : "";
    if (b.status !== "confirmed") return "";
    if (st.step === "code") return `<div class="bk-row"><h2>Enter the code</h2><div class="panel ac-form">${m}<p class="small muted">We texted a 6-digit code to ${esc(prettyPhone(st.e164))}.</p>${codeBoxesHtml()}<p class="small" style="margin:12px 0 0"><button class="linklike" type="button" id="g-resend" disabled>Resend</button> · <button class="linklike" type="button" id="g-email">Use email instead</button></p></div></div>`;
    if (st.step === "email") return `<div class="bk-row"><h2>Sign in with email</h2><div class="panel ac-form">${m}<label class="field"><span>Email</span><input id="g-em" type="email" autocomplete="email"></label><label class="field"><span>Password</span><input id="g-pw" type="password" autocomplete="current-password"></label><button class="btn" id="g-login" type="button">Sign in</button></div></div>`;
    return `<div class="bk-row"><h2>Verify your number</h2><div class="panel ac-form">${m}<p>We'll text a code to ${esc(prettyPhone(st.e164) || "your number")}. Then the booking is in your Early Bird account, in the app and here. You can do this later.</p>
      <button class="btn line" id="g-send" type="button">Text me a code</button><p class="fine" style="margin-top:10px">${SMS_LINE}</p></div></div>`;
  };
  const draw = () => {
    bkPage(`<div class="bk-row bk-first"><div><h1>${b.status === "cancelled" ? "Booking canceled" : q.new ? "You're booked" : "Your booking"}</h1><p class="muted bk-addr">${statusPill(b)}</p></div>
      <div class="bk-ticket">${photoHtml(v)}<p class="muted small">Your table</p><h2>${esc(v.name || "")}</h2><p class="bk-big">${when} · ${partyTxt(b.diners)}</p>
        ${b.status === "confirmed" ? '<p class="muted">When you arrive, scan the Venuu puck at the host stand to check in.</p>' : ""}
        ${b.status === "confirmed" ? `<div class="btnrow"><button class="btn line" id="g-share" type="button">${ic("share")}&nbsp; Share with your guests</button></div><p class="fine">Sends the restaurant, time, party, address, a map and the restaurant page. It doesn't include your manage link.</p>` : ""}</div></div>
      <div class="bk-row"><h2>Manage this booking</h2><div>
        <p class="small" style="word-break:break-all"><a class="link" href="${esc(link)}">${esc(link)}</a></p>
        <p class="muted" style="margin-top:8px">This is your private link to manage this booking. Anyone who has it can see and cancel the booking, so don't share it.</p>
        ${b.status === "confirmed" ? '<div class="btnrow"><button class="btn line" id="g-cancel" type="button">Cancel booking</button></div>' : ""}</div></div>
      ${verifyHtml()}`);
    bindAll();
  };
  const signedIn = async () => {
    try { const r = await rpc("claim_guest_bookings", { p_device: deviceId, p_manage_tokens: [t] }); rpc("link_device", { p_device: deviceId }).catch(() => {});
      const id = (r?.booking_ids || [])[0];
      if (r?.claimed) { try { store.set(GUEST_KEY, JSON.stringify(guestTokens().filter((x) => x !== t))); } catch { /* ignore */ } toast("Verified. This booking is in your account."); return navigate(id ? `#/booking/${id}` : "#/bookings"); }
      st.step = "offer"; st.msg = "You're signed in, but this number isn't the one on the booking, so it stays here."; st.kind = "info"; draw();
    } catch (e) { st.step = "offer"; st.msg = friendly(e); st.kind = "err"; draw(); }
  };
  const shareText = () => {
    const site = CFG.siteUrl || location.origin, addr = v.address || "";
    return [`Early Bird booking: ${v.name || ""}`, `${time12(b.time)}, ${fmtDate(b.date, { weekday: "long", month: "long", day: "numeric" })}`,
      `${b.diners} ${b.diners === 1 ? "diner" : "diners"}`, addr,
      addr ? `Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((v.name || "") + " " + addr)}` : "",
      v.slug ? `${site}/v/${v.slug}` : ""].filter(Boolean).join("\n");
  };
  const bindAll = () => {
    const sh = document.getElementById("g-share");
    if (sh) sh.onclick = async () => {
      const text = shareText();
      if (navigator.share) { try { await navigator.share({ title: `Booking at ${v.name || "the restaurant"}`, text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(text); toast("Copied. Paste it to your guests."); } catch { prompt("Copy this for your guests:", text); }
    };
    const c = document.getElementById("g-cancel");
    if (c) c.onclick = async () => {
      await loadConfig(); const fresh = await rpc("guest_booking", { p_manage_token: t }).catch(() => null);   // cancel-web-01: the figure for now
      const p = cancelPreview(fresh || b);   // proof-matrix-01: same dialog and credit line as the signed-in page
      const ok = await confirmDialog({ title: "Cancel this booking?", ok: "Cancel booking", cancel: "Keep it",
        body: `<p>${esc(p.why)}</p><p>${p.cents ? `You'll get <b>${money(p.cents)}</b> as ${esc(CREDIT)}, valid for ${S.config.credit_valid_days} days.` : p.cents === 0 ? `You won't get any ${CREDIT} back.` : ""}</p>` });
      if (!ok) return;
      c.disabled = true;
      try { const r = await rpc("guest_cancel", { p_manage_token: t });
        toast(r?.credited_cents > 0 ? `Booking canceled. ${money(r.credited_cents)} ${CREDIT} added${r.credit_expires_at ? ", use it by " + fmtStamp(r.credit_expires_at) : ""}.` : "Booking canceled.");
        b = await rpc("guest_booking", { p_manage_token: t }); draw(); }
      catch (e) { c.disabled = false; toast(friendly(e)); }
    };
    const s = document.getElementById("g-send");
    if (s) s.onclick = async () => {
      funnel("signin_shown", v.id || null, { booking_id: b.id });
      if (!st.e164) { st.step = "email"; draw(); return; }
      s.disabled = true;
      try { await Auth.sendPhoneCode(st.e164); st.step = "code"; st.msg = ""; st.resendAt = Date.now() + 30000; }
      catch (e) { if (/today's \d+ text codes|text codes for this number/i.test(e.message || "")) { st.step = "email"; st.msg = "You've had today's 2 text codes for this number. Sign in with your email and password instead."; st.kind = "info"; } else { st.msg = e.message; st.kind = "err"; } }
      draw();
    };
    const em = document.getElementById("g-email"); if (em) em.onclick = () => { st.step = "email"; st.msg = ""; draw(); };
    const lg = document.getElementById("g-login");
    if (lg) lg.onclick = async () => { lg.disabled = true; try { await Auth.signIn(val("g-em"), document.getElementById("g-pw").value); await signedIn(); } catch (e) { st.msg = e.message; st.kind = "err"; draw(); } };
    if (st.step === "code") {
      const ctl = bindCodeBoxes(async (code) => { if (st.busy) return; st.busy = true; try { await Auth.verifyPhoneCode(st.e164, code); await signedIn(); } catch (e) { st.busy = false; ctl.error(); ctl.clear(); } });
      const rs = document.getElementById("g-resend"); clearInterval(tick);
      tick = setInterval(() => { if (!rs.isConnected) return clearInterval(tick); const left = Math.ceil((st.resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? `Resend in ${left}s` : "Resend"; }, 500);
      rs.onclick = async () => { rs.disabled = true; try { await Auth.sendPhoneCode(st.e164); st.resendAt = Date.now() + 30000; ctl.clear(); } catch (e) { st.msg = e.message; draw(); } };
    }
  };
  draw();
}

/* ───────────────────────────── bookings ───────────────────────────── */
export const statusPill = (b) => { const m = { confirmed: ["tag-ok", "Confirmed"], cancelled: ["muted", "Canceled"], redeemed: ["tag-ok", "Used"], no_show: ["tag-late", "No-show"] }[b.status] || ["muted", b.status]; return `<span class="small ${m[0]}">${m[1]}</span>`; };
export async function viewBookings() {
  setTitle("Bookings");
  const list = await rpc("my_bookings", { p_device: deviceId });
  const today = (b) => todayAt(b.venue?.timezone);
  const upcoming = list.filter((b) => b.status === "confirmed" && b.date >= today(b)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = list.filter((b) => !upcoming.includes(b)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const au = await Auth.user().catch(() => null);
  const note = (b) => b.status === "redeemed" ? '<span class="small tag-ok">Checked in</span>' : b.status === "cancelled" ? `<span class="small muted">Canceled${b.cancelled_at ? " " + esc(fmtStamp(b.cancelled_at)) : ""}</span>` : b.status === "no_show" ? '<span class="small tag-late">Missed</span>' : statusPill(b);
  const row = (b, isUp) => { const v = b.venue || {}; return `<div class="bk bk-bk"><div class="ph">${(() => { const i = cardPhoto(v); return i ? `<img src="${esc(i)}" alt="" loading="lazy" onerror="this.remove()">` : ""; })()}</div>
    <div><b>${esc(v.name || "Restaurant")}</b><div class="muted small">${esc(dayTxt(b))}</div>${isUp ? (b.discount ? `<span class="deal">${b.discount}% ${offWord(v.deal)}</span>` : "") : note(b)}${isUp && b.code ? `<div class="small bk-code">${esc(b.code)}</div>` : ""}</div>
    <div class="btnrow"><a class="btn sm ${isUp ? "" : "line"}" href="#/booking/${b.id}">${isUp ? "Manage" : "View"}</a>${!isUp && v.slug ? `<a class="btn sm line" href="#/r/${esc(v.slug)}">Book again</a>` : ""}</div></div>`; };
  bkPage(`<div class="bk-row bk-first"><div><h1>My bookings</h1><p class="muted bk-addr">${esc(au?.email || prettyPhone(au?.phone || ""))}</p></div>
    <div>${list.length ? `<div class="ac-tabs"><button class="chip on" data-tab="up" type="button">Upcoming</button><button class="chip" data-tab="past" type="button">Past</button></div>
      <div class="bk-list" data-tab="up">${upcoming.length ? upcoming.map((b) => row(b, true)).join("") : `<p class="muted">Nothing coming up. <a class="link" href="#/">Find a table</a></p>`}</div>
      <div class="bk-list" data-tab="past" hidden>${past.length ? past.map((b) => row(b, false)).join("") : '<p class="muted">Nothing here yet.</p>'}</div>`
      : `<div class="panel ac-empty"><h3>No bookings yet</h3><p class="muted">Your tables show here.</p><a class="btn" href="#/">Find a table</a></div>`}</div></div>
    <div class="bk-row"><h2>Early Bird credit</h2><div><p class="muted">Pays booking fees only. Comes from cancellations, invites and offers.</p><p class="ac-gap"><a class="link small" href="#/account/credit">See my credit</a></p></div></div>
    <div class="bk-row"><h2>Invite friends</h2><div><p>Give $10, get $5: your friend's first 2 booking fees are on us, up to $10 in total, and you get $5 of credit when they book. Up to 10 friends.</p><div class="btnrow"><a class="btn sm" href="#/account/invite">Invite friends</a></div></div></div>
    <div class="bk-row"><h2>Account</h2><p class="small"><a class="link" href="#/account">Profile and notifications</a></p></div>`);
  document.querySelectorAll(".ac-tabs [data-tab]").forEach((t) => (t.onclick = () => {
    document.querySelectorAll(".ac-tabs [data-tab]").forEach((x) => x.classList.toggle("on", x === t));
    document.querySelectorAll(".bk-list[data-tab]").forEach((l) => (l.hidden = l.dataset.tab !== t.dataset.tab));
  }));
}
// Get help on a booking: report a missing discount within 7 days, with the booking details filled into an email.
export function helpCard(b, v) {
  if (b.status !== "confirmed" && b.status !== "completed" && b.status !== "no_show") return "";
  const days = (Date.now() - new Date(`${b.date}T12:00:00Z`).getTime()) / 864e5;
  if (days > 8) return "";
  const subject = `Didn't get the discount: booking ${b.code || b.id}`;
  const body = `Restaurant: ${v.name || ""}\nDate and time: ${b.date} ${b.time}\nBooking code: ${b.code || ""}\nBooking id: ${b.id}\n\nWhat happened:\n\nI'd like my booking fee back: to my card / as Early Bird credit (delete one)\n`;
  return `<div class="bk-row"><h2>Get help</h2><div><p><b>Didn't get the discount?</b> Tell us within 7 days and we'll refund your booking fee and follow it up.</p>
    <div class="btnrow"><a class="btn line sm" href="mailto:${SUPPORT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}">Email us about it</a></div>
    <p class="fine" style="margin-top:8px">Or email <a href="mailto:${SUPPORT}">${SUPPORT}</a> with your booking code.</p></div></div>`;
}
const timeNote = (iso) => { try { return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
export async function viewBooking(id, q) {
  if (id.endsWith("/change")) return viewBookingChange(id.slice(0, -7));
  await loadConfig();
  const b = await rpc("booking", { p_device: deviceId, p_booking: id });
  setTitle("Booking");
  if (b.status === "held" || b.status === "expired") {
    bkPage(`<div class="bk-row bk-first"><div><h1>Not confirmed</h1><p class="muted bk-addr">This table was held but the booking wasn't completed.</p></div><div><a class="btn line" href="#/bookings">My bookings</a></div></div>`);
    return;
  }
  const v = b.venue || {}, walkIn = b.booking_type === "walk_in";
  const isNew = q.new === "1" && b.status === "confirmed";
  const phase = b.phase || "";
  const cancellable = b.status === "confirmed" && b.date >= todayAt(v.timezone);
  const cp = cancellable ? cancelPreview(b) : null;
  const canChange = !!b.change?.can_change;
  const credited = q.cancelled || null;
  const cfg = S.config || {};
  // simp-web-book-02 (simp-03): the start-time rule only for bookings made on or after cancel_start_rule_from (null = never)
  const cancelNew = !!cfg.cancel_start_rule_from && !!b.created_at && new Date(b.created_at) >= new Date(cfg.cancel_start_rule_from);
  const feeLine = `${money(b.fee_cents)}${b.promo_cents > 0 ? ` (${money(b.promo_cents)} free booking fee)` : ""}${b.credit_used_cents - (b.promo_cents || 0) > 0 ? ` (${money(b.credit_used_cents - (b.promo_cents || 0))} from your ${esc(CREDIT)})` : ""}${b.amount_paid_cents ? ` · ${money(b.amount_paid_cents)} paid by card` : ""}`;
  // The heading follows the booking's own phase (server): today, checked in, missed, canceled.
  let h1 = "Your booking", sub = "";
  if (isNew) { h1 = "You're booked"; sub = ""; }
  else if (b.status === "cancelled") { h1 = "Booking canceled"; sub = b.cancelled_at ? `Canceled on ${esc(fmtStamp(b.cancelled_at))}.` : ""; }
  else if (b.status === "redeemed") { h1 = "You're checked in"; sub = "Enjoy your meal. Nothing to show the staff."; }
  else if (b.status === "no_show" || phase === "missed") { h1 = "This booking was missed"; sub = `You didn't check in within the time we hold your table (${esc(time12(b.time))}).`; }
  else if (phase === "check_in_open" || phase === "running_late") { h1 = `Tonight at ${esc(v.name || "the restaurant")}`; sub = b.arrive_by ? `Your table is at ${esc(time12(b.time))}. Arrive by ${esc(b.arrive_by)}.` : ""; }
  const state = b.status === "redeemed" ? `<p class="tag-ok bk-state">✓ Checked in${b.checked_in_at ? " at " + esc(timeNote(b.checked_in_at)) : ""}</p>` : (b.status === "no_show" || phase === "missed") ? '<p class="tag-late bk-state">Missed</p>' : "";
  const rulesArr = Array.isArray(b.rules) ? b.rules.filter((x) => typeof x === "string") : [];
  const dirHref = v.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((v.name || "") + " " + v.address)}` : "";
  const creditBox = credited ? `<div class="bk-done"><p class="muted small">${credited.credited_cents > 0 ? `Added to your ${esc(CREDIT)}` : "Canceled"}</p>${credited.credited_cents > 0 ? `<p class="bk-bal">${money(credited.credited_cents)}</p><p class="muted">${credited.credit_expires_at ? "Use it by " + esc(fmtStamp(credited.credit_expires_at)) + ". " : ""}${esc(CREDIT)} pays booking fees.</p>` : `<p class="muted">You didn't get any ${esc(CREDIT)} back for this one.</p>`}</div>` : "";
  const pending = b.change?.pending;
  // od172-web-02 (owner 7 Dec 2026, od-172): host-stand puck photo is puck-plain.jpg (no "VENUU REWARDS PARTNER" print)
  bkPage(`${b.is_test ? '<div class="notice gold ac-msg"><b>Test booking: no real charge.</b> This restaurant isn\'t on Early Bird yet, so this booking is for testing only.</div>' : ""}
    <div class="bk-row bk-first"><div><p class="small"><a class="link" href="#/bookings">← My bookings</a></p><h1>${h1}</h1>${sub ? `<p class="muted bk-addr">${sub}</p>` : ""}${b.status === "confirmed" ? `<div class="bk-hostpuck" role="note"><img src="/img/puck-plain.jpg?v=20261218su11" alt="The Venuu puck: a round coaster with a QR code" width="132" height="99"><div><h2>Check in at the host stand</h2><p>When you arrive, scan the Venuu puck at the host stand to check in.</p><p class="muted small">Point your phone camera at its QR code.</p></div></div>` : ""}</div>
      <div class="bk-ticket">${photoHtml(v)}<p class="muted small">${walkIn ? "Walk-in deal" : "Your table"}</p><h2>${esc(v.name || "Restaurant")}</h2>
        <p class="bk-big">${esc(dayTxt(b))}</p>${b.discount && b.status !== "no_show" ? `<span class="deal">${esc(dealLine(v.deal, b.discount))}</span>` : ""}${state}${creditBox}
        <dl class="kv">${v.address ? `<dt>Where</dt><dd>${esc(v.address)}</dd>` : ""}${b.status === "confirmed" && b.arrive_by ? `<dt>Arrive by</dt><dd>${esc(b.arrive_by)}</dd>` : ""}
          <dt>Booking fee</dt><dd>${feeLine}</dd>
          ${b.saving_cents ? `<dt>You save</dt><dd>about ${m0(b.saving_cents)}</dd>` : ""}
          ${b.requirements?.length ? `<dt>At full price</dt><dd>${b.requirements.map((r) => `${r.per_person} ${esc(r.label.toLowerCase())} per person`).join(", ")}</dd>` : ""}
          ${b.option === "nodrink" ? "<dt>Drinks</dt><dd>None needed</dd>" : ""}
          ${b.guest_name ? `<dt>Name</dt><dd>${esc(b.guest_name)}</dd>` : ""}${b.special_request ? `<dt>Request</dt><dd>${esc(b.special_request)}</dd>` : ""}
          ${v.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(v.phone)}">${esc(v.phone)}</a></dd>` : ""}
          ${b.code && b.status === "confirmed" ? `<dt>Code</dt><dd class="bk-code">${esc(b.code)}</dd>` : ""}</dl>
        ${b.reward_cents > 0 && b.status === "confirmed" ? `<p class="small tag-ok">+${money(b.reward_cents)} ${esc(CREDIT)} for this booking, available after your visit.</p>` : ""}
        ${b.status === "confirmed" && rulesArr.length ? `<div class="notice gold"><b>Before you go.</b> ${rulesArr.map(esc).join(" ")}</div>` : ""}
        <div class="btnrow">${b.can_check_in ? '<button class="btn line" id="checkin" type="button">Check in with my location</button>' : ""}${b.status === "confirmed" ? '<button class="btn line" id="ics" type="button">Add to calendar</button>' : ""}${dirHref ? `<a class="btn line" href="${dirHref}" target="_blank" rel="noopener">Get directions</a>` : ""}${v.slug ? `<a class="btn line" href="#/r/${esc(v.slug)}">${b.status === "confirmed" ? "Restaurant" : "Book again"}</a>` : ""}</div>
        <div id="ci-msg"></div></div></div>
    ${b.status === "confirmed" ? `<div class="bk-row"><h2>Check in</h2><div><p><b>Scan the Venuu puck at the host stand</b> when you arrive: point your phone camera at its QR code and you're checked in.${b.can_check_in ? " No puck in sight? Tap Check in with my location." : " If you can't find it, you can check in with your location on this page once check-in opens."}</p>
      <p class="muted">Nothing to show staff. ${esc(dealRule(v.deal) ? `The deal comes off your bill. ${dealRule(v.deal)}` : "The deal comes off food and drink.")}</p></div></div>` : ""}
    ${pending ? `<div class="bk-row"><h2>A change is waiting</h2><div><p>A change to ${esc(time12(pending.time))} for ${partyTxt(pending.party)} needs ${money(pending.amount_cents)}.</p><div class="btnrow"><a class="btn" href="#/booking/${esc(b.id)}/change">Finish the change</a></div></div></div>` : ""}
    ${cancellable ? `<div class="bk-row"><h2>Change or cancel</h2><div>
      ${cancelNew ? `<p>${esc(`Cancel within ${cfg.cancel_full_credit_minutes ?? 60} minutes of booking: the whole fee back as ${CREDIT}. Up to an hour before your time: ${(cfg.cancel_before_day_percent ?? 50) == 50 ? "half" : `${cfg.cancel_before_day_percent}%`} back. After that: nothing. ${CREDIT} pays booking fees only.`)}</p>`
        : `<p>${esc(cfg.cancel_full_credit_minutes ?? 60)} minutes after booking the whole fee comes back as ${esc(CREDIT)}. Before the day, ${esc(cfg.cancel_before_day_percent ?? 50)}%. On the day, nothing. ${esc(CREDIT)} pays booking fees only.</p>`}
      <div class="bk-rules"><div ${cp.pct === 100 ? 'class="on"' : ""}><b>Within ${esc(cfg.cancel_full_credit_minutes ?? 60)} minutes of booking</b><span>100% back as ${esc(CREDIT)}</span><span class="muted small">${money(b.fee_cents)}</span></div>
        <div ${cp.pct > 0 && cp.pct < 100 ? 'class="on"' : ""}><b>${cancelNew ? "Up to an hour before" : "Before the day"}</b><span>${esc(cfg.cancel_before_day_percent ?? 50)}% back as ${esc(CREDIT)}</span><span class="muted small">${money(Math.round((b.fee_cents * (cfg.cancel_before_day_percent ?? 50)) / 100))}</span></div>
        <div ${cp.pct === 0 ? 'class="on"' : ""}><b>${cancelNew ? "After that" : "On the day"}</b><span>Nothing back</span><span class="muted small">$0.00</span></div></div>
      <div class="notice gold ac-gap">${esc(cp.why)} ${cp.cents ? `Cancel now and <b>${money(cp.cents)}</b> goes into your ${esc(CREDIT)}.` : ""}</div>
      <div class="btnrow ac-gap">${canChange ? `<a class="btn line" href="#/booking/${esc(b.id)}/change">Change time or people</a>` : ""}<button class="btn line" id="cancel" type="button">Cancel booking</button><a class="btn line" href="#/bookings">My bookings</a></div>
      ${canChange ? `<p class="fine" style="margin-top:8px">You can change a booking once, until ${esc(timeNote(b.change.until))} on the day.</p>` : b.change?.reason === "change_used" ? '<p class="fine" style="margin-top:8px">This booking was already changed once.</p>' : ""}</div></div>` : ""}
    ${helpCard(b, v)}`);
  const ics = document.getElementById("ics"); if (ics) ics.onclick = () => downloadIcs(b);
  // Check in on the page: the server (api.check_in) checks the time window and the distance to the restaurant.
  const ci = document.getElementById("checkin");
  if (ci) ci.onclick = () => {
    const out = document.getElementById("ci-msg"), say = (m, k) => { out.innerHTML = `<div class="notice ${k === "ok" ? "" : "gold"} ac-gap" role="alert">${esc(m)}</div>`; };
    const send = async (lat, lng) => {
      try {
        const r = await rpc("check_in", { p_device: deviceId, p_booking: b.id, p_lat: lat ?? null, p_lng: lng ?? null });
        if (r?.ok) { toast("You're checked in."); return viewBooking(b.id, {}); }
        say(r?.message || "We couldn't check you in.");
      } catch (e) { say(friendly(e)); }
      ci.disabled = false;
    };
    ci.disabled = true;
    if (!navigator.geolocation) return send(null, null);
    navigator.geolocation.getCurrentPosition((p) => send(p.coords.latitude, p.coords.longitude), () => { say("Allow your location so we can see you're at the restaurant, or scan the Venuu puck at the host stand."); ci.disabled = false; }, { timeout: 10000, maximumAge: 60000 });
  };
  const cb = document.getElementById("cancel");
  if (cb) cb.onclick = async () => {
    const fresh = await rpc("booking", { p_device: deviceId, p_booking: b.id }).catch(() => null);   // cancel-web-01: the figure for now
    const p = cancelPreview(fresh || b);
    const ok = await confirmDialog({ title: "Cancel this booking?", ok: "Cancel booking", cancel: "Keep it",
      body: `<p>${esc(p.why)}</p><p>${p.cents ? `You'll get <b>${money(p.cents)}</b> as ${esc(CREDIT)}, valid for ${S.config.credit_valid_days} days.` : p.cents === 0 ? `You won't get any ${CREDIT} back.` : ""}</p>${b.reward_cents ? `<p class="small muted">The ${money(b.reward_cents)} ${esc(CREDIT)} reward for this booking is taken back.</p>` : ""}` });
    if (!ok) return;
    cb.disabled = true; cb.textContent = "Canceling…";
    try {
      const r = await rpc("cancel", { p_device: deviceId, p_claim: b.id });
      await viewBooking(b.id, { cancelled: r });
      const m = r.credited_cents > 0 ? `Booking canceled. ${money(r.credited_cents)} ${CREDIT} added${r.credit_expires_at ? ", use it by " + fmtStamp(r.credit_expires_at) : ""}.` : "Booking canceled.";
      toast(m);
    } catch (e) { cb.disabled = false; cb.textContent = "Cancel booking"; alert(friendly(e)); }
  };
}

/* ───────────────────────────── change a booking (0290: api.quote_booking_change / change_booking) ─────────────────────────────
   Once, until 2 hours before the table, same day. The time and the party can change. Fewer guests: no refund. More guests:
   the extra fee is paid with credit when there is enough, else by card (pay: change_intent / change_verify). The server decides
   every number; this screen only shows what quote_booking_change returns. */
export async function viewBookingChange(id) {
  await loadConfig();
  const b = await rpc("booking", { p_device: deviceId, p_booking: id });
  setTitle("Change your booking");
  const v = b.venue || {};
  const back = `<p class="small"><a class="link" href="#/booking/${esc(b.id)}">← Your booking</a></p>`;
  const reasonTxt = { not_changeable: "This booking can't be changed.", change_used: "This booking was already changed once. A booking can be changed one time.", change_too_late: "It's too close to your table time. You can still cancel it." }[b.change?.reason] || "This booking can't be changed.";
  if (!b.change?.can_change) {
    return bkPage(`<div class="bk-row bk-first"><div>${back}<h1>Change your booking</h1></div><div class="bk-ticket"><h2>${esc(v.name || "")}</h2><p class="bk-big">${esc(dayTxt(b))}</p><div class="notice gold">${esc(reasonTxt)}</div><div class="btnrow"><a class="btn line" href="#/booking/${esc(b.id)}">Back to my booking</a></div></div></div>`);
  }
  const maxParty = Math.max(BOOKING_PARTY_MAX, b.diners);
  const av = (await loadAvail([b.venue_id], b.meal, b.diners).catch(() => ({})))[b.venue_id];
  const day = (av?.days || []).find((d) => d.date === b.date);
  const slots = (day?.slots || []).filter((s) => s.left > 0 || s.time === b.time);
  const S2 = { time: b.time, party: b.diners, quote: null, err: "", busy: false, stripe: null, elements: null, changeId: null };
  let seq = 0;
  const quote = async () => {
    const my = ++seq;
    try { const r = await rpc("quote_booking_change", { p_device: deviceId, p_booking: b.id, p_time: S2.time, p_party: S2.party, p_meal: b.meal }); if (my === seq) { S2.quote = r; S2.err = ""; } }
    catch (e) { if (my === seq) { S2.quote = null; S2.err = friendly(e); } }
    if (my === seq) paintQuote();
  };
  const unchanged = () => S2.time === b.time && S2.party === b.diners;
  const paintQuote = () => {
    const el = document.getElementById("chg-quote"); if (!el) return;
    const r = S2.quote;
    if (unchanged()) { el.innerHTML = ""; return setBtn(); }
    if (S2.err) { el.innerHTML = `<div class="notice gold" role="alert">${esc(S2.err)}</div>`; return setBtn(); }
    if (!r) { el.innerHTML = ""; return setBtn(); }
    const extra = r.extra_fee_cents || 0;
    const how = extra > 0 ? (r.pay_with === "credit" ? `Paid with your ${esc(CREDIT)}.` : r.pay_with === "card" ? (r.saved_card ? `Paid with your saved card ${esc(r.saved_card.brand || "")} •• ${esc(r.saved_card.last4 || "")}.` : "You pay it by card on the next step.") : "") : "";
    el.innerHTML = `${r.allowed === false ? `<div class="notice gold" role="alert">${esc(r.detail || "That change isn't available.")}</div>` : `<div class="lines"><div><span>Now</span><span>${esc(time12(b.time))} · ${partyTxt(b.diners)}</span></div><div><span>New</span><b>${esc(time12(S2.time))} · ${partyTxt(S2.party)}</b></div><div class="tot"><span>Extra booking fee</span><span>${extra > 0 ? money(extra) : "None"}</span></div></div>${how ? `<p class="small" style="margin-top:8px">${how}</p>` : ""}${r.no_refund_note ? `<p class="fine" style="margin-top:8px">${esc(r.no_refund_note)}</p>` : ""}`}`;
    setBtn();
  };
  const setBtn = () => { const c = document.getElementById("chg-go"); if (c) c.disabled = S2.busy || unchanged() || !S2.quote || S2.quote.allowed === false; };
  const draw = () => {
    bkPage(`<div class="bk-row bk-first"><div>${back}<h1>Change your booking</h1><p class="muted bk-addr">Pick another time or a different number of people. You can change a booking once. Your table stays yours until you confirm.</p></div>
      <div class="bk-ticket"><p class="muted small">Now</p><h2>${esc(v.name || "")}</h2><p class="bk-big">${esc(dayTxt(b))}</p>${b.discount ? `<span class="deal">${esc(dealLine(v.deal, b.discount))}</span>` : ""}
        <h4 class="bk-h">Time</h4>${slots.length ? `<div class="times" id="chg-times">${slots.map((s) => `<button type="button" data-t="${esc(s.time)}" class="${s.time === S2.time ? "on" : ""}"><b>${esc(time12(s.time))}</b><span>${s.time === b.time ? "Your time" : (s.discount ?? s.percent) ? `${s.discount ?? s.percent}% off · ${s.left} left` : `${s.left} left`}</span></button>`).join("")}</div>` : '<p class="muted">No other times are open today.</p>'}
        <h4 class="bk-h">People</h4><div class="party"><button type="button" id="chg-less" aria-label="Fewer">−</button><output id="chg-n">${S2.party}</output><button type="button" id="chg-more" aria-label="More">+</button><span class="muted small">1 to ${maxParty}</span></div>
        <div id="chg-quote" class="bk-calc"></div><div id="chg-pay"></div>
        <div class="btnrow bk-pay"><button class="btn" id="chg-go" type="button" disabled>Confirm the change</button><a class="btn line" href="#/booking/${esc(b.id)}">Keep my booking</a></div></div></div>`);
    document.querySelectorAll("#chg-times [data-t]").forEach((t) => (t.onclick = () => { S2.time = t.dataset.t; document.querySelectorAll("#chg-times [data-t]").forEach((x) => x.classList.toggle("on", x === t)); quote(); }));
    const n = document.getElementById("chg-n");
    document.getElementById("chg-less").onclick = () => { if (S2.party > 1) { S2.party--; n.textContent = S2.party; quote(); } };
    document.getElementById("chg-more").onclick = () => { if (S2.party < maxParty) { S2.party++; n.textContent = S2.party; quote(); } };
    document.getElementById("chg-go").onclick = go;
    quote();
  };
  const done = (m) => { S2.changeId = null; toast(m || "Booking changed."); navigate(`#/booking/${b.id}`); };
  const go = async () => {
    const btn = document.getElementById("chg-go"), q = S2.quote;
    S2.busy = true; btn.disabled = true; btn.textContent = "One moment…";
    try {
      const r = await rpc("change_booking", { p_device: deviceId, p_booking: b.id, p_time: S2.time, p_party: S2.party, p_meal: b.meal });
      if (r.changed) return done();
      if (!r.payment_required) throw new Error("That didn't work. Try again.");
      S2.changeId = r.change_id;
      if (q?.saved_card) {   // the saved card first; if it can't pay, the card form
        try { const p = await pay("change_intent", { change_id: r.change_id, use_saved_card: true }); if (p.paid) return done(); } catch { /* fall through to the card form */ }
      }
      const p = await pay("change_intent", { change_id: r.change_id });
      S2.stripe = Stripe(p.publishable_key);
      S2.elements = S2.stripe.elements({ clientSecret: p.client_secret });
      document.getElementById("chg-pay").innerHTML = `<h4 class="bk-h">Pay ${money(p.amount_cents)} for the extra guests</h4><div id="chg-pe"></div><div id="chg-pe-msg"></div><p class="fine">The table is held while you pay. Nothing changes until it goes through.</p>`;
      S2.elements.create("payment", { layout: "tabs" }).mount("#chg-pe");
      btn.textContent = `Pay ${money(p.amount_cents)}`; btn.disabled = false; S2.busy = false;
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = "Paying…";
        const { error } = await S2.stripe.confirmPayment({ elements: S2.elements, redirect: "if_required", confirmParams: { return_url: location.href } });
        if (error) { btn.disabled = false; btn.textContent = `Pay ${money(p.amount_cents)}`; document.getElementById("chg-pe-msg").innerHTML = `<div class="notice gold" role="alert">${esc(error.message || "That card didn't work.")}</div>`; return; }
        try { const v2 = await pay("change_verify", { change_id: r.change_id }); if (v2.paid) return done(); document.getElementById("chg-pe-msg").innerHTML = '<div class="notice" role="status">Your payment is still going through. Check your booking in a minute.</div>'; }
        catch (e) { document.getElementById("chg-pe-msg").innerHTML = `<div class="notice gold" role="alert">${esc(friendly(e))}</div>`; }
      };
    } catch (e) {
      S2.busy = false; btn.textContent = "Confirm the change";
      document.getElementById("chg-quote").insertAdjacentHTML("beforeend", `<div class="notice gold ac-gap" role="alert">${esc(friendly(e))}</div>`);
      setBtn();
    }
  };
  view.cleanup = async () => { if (S2.changeId && S2.elements) { try { await rpc("cancel_booking_change", { p_device: deviceId, p_change: S2.changeId }); } catch { /* it lapses by itself */ } } };
  draw();
}
export function downloadIcs(b) {
  const start = new Date(b.starts_at), end = new Date(start.getTime() + 90 * 60000), v = b.venue || {};
  const f = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Early Bird//Booking//EN", "BEGIN:VEVENT", `UID:${b.id}@eatearlybird.com`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
    `SUMMARY:Early Bird at ${v.name || "restaurant"}`, `DESCRIPTION:When you arrive, scan the Venuu puck at the host stand to check in. ${dealLine(v.deal, b.discount)}.`, `LOCATION:${(v.address || "").replace(/,/g, "\\,")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  a.download = `early-bird-${slugify(v.name || "booking")}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
