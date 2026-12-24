import i18n from "../language.js?v=global04";
// Bookings: my bookings, a booking, guest booking (manage), cancel (moved as-is from book/app.js). Owner: W4.
import { Auth, BOOKING_PARTY_MAX, CFG, CREDIT, GUEST_KEY, S, cancelPreview, clampParty, dealLine, dealRule, offWord, deviceId, friendly, funnel, guestTokens, loadAvail, loadConfig, normalisePhone, pay, rpc, store } from "../core.js?v=global04";
import { APP, SUPPORT, cardPhoto, confirmDialog, esc, fmtDate, fmtLong, fmtStamp, ic, m0, money, navigate, setTitle, showPage, showRaw, slugify, time12, toast, todayAt, val, view } from "../app.js?v=global04";
import { SMS_LINE, acNav, bindAcNav, bindCodeBoxes, codeBoxesHtml, ensureCss, prettyPhone } from "./account.js?v=global04";

// One page frame for every screen here: the booking rows layout (assets/css/account.css).
// Signed in, the account menu sits beside it (Profile one tap from My bookings; owner, 30 Nov 2026).
const bkPage = (inner) => {
  ensureCss();
  if (!Auth.session()) return showRaw(`<div class="bk-page">${inner}</div>`);
  showRaw(`<div class="ac-page">${acNav("bookings")}<div class="ac-main"><div class="bk-page">${inner}</div></div></div>`);
  bindAcNav();
};
const photoHtml = (v) => { const img = cardPhoto(v); return img ? `<div class="ph"><img src="${esc(img)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></div>` : ""; };
const partyTxt = (n) => `${n} ${n === 1 ? i18n.phrase("person", true) : i18n.phrase("people", true)}`;
const dayTxt = (b) => `${fmtDate(b.date, { weekday: "short", day: "numeric", month: "short" })} · ${time12(b.time)} · ${partyTxt(b.diners)}`;


/* ───────────────────────────── a guest booking (0317) ───────────────────────────── */
// The confirmation and manage page for a booking made without an account (#/manage?t=<manage token>). The token is the
// whole credential, so it lives after # (never in a server log or referrer). "Verify your number" is the usual phone code;
// then claim_guest_bookings moves the booking into the account (only when the verified phone is the booking's phone).
export async function viewGuestBooking(q) {
  setTitle(i18n.tr("Your booking"));
  const t = q.t || "";
  let b = null;
  try { b = await rpc("guest_booking", { p_manage_token: t }); } catch (e) {
    if (e.code === "sign_in_to_manage") return bkPage(("<div class=\"bk-row bk-first\"><div><h1>" + i18n.phrase("This booking is in your account", true) + "</h1><p class=\"muted bk-addr\">" + i18n.phrase("Sign in to see or change it.", true) + "</p></div><div><a class=\"btn\" href=\"#/bookings\">" + i18n.phrase("My bookings", true) + "</a></div></div>"));
    return bkPage(("<div class=\"bk-row bk-first\"><div><h1>" + i18n.phrase("This link doesn't work", true) + "</h1><p class=\"muted bk-addr\">" + i18n.phrase("It may be old or incomplete.", true) + "</p></div><div><a class=\"btn\" href=\"#/\">" + i18n.phrase("Back to restaurants", true) + "</a></div></div>"));
  }
  const link = `${CFG.siteUrl || location.origin}/book/#/manage?t=${encodeURIComponent(t)}`;
  const v = b.venue || {}, when = i18n.phrase("%@ at %@", false, `${esc(fmtDate(b.date, { weekday: "long", month: "long", day: "numeric" }))}`, `${time12(b.time)}`);
  const st = { step: "offer", e164: normalisePhone(b.phone || b.guest_phone || "") || "", msg: "", kind: "err", resendAt: 0, busy: false };
  let tick = null; view.cleanup = () => clearInterval(tick);
  const verifyHtml = () => {
    const m = st.msg ? `<div class="notice ${st.kind === "err" ? "gold" : ""} ac-msg" role="alert">${esc(st.msg)}</div>` : "";
    if (b.status !== "confirmed") return "";
    if (st.step === "code") return `<div class="bk-row"><h2>${i18n.ui("Enter the code")}</h2><div class="panel ac-form">${m}<p class="small muted">${esc(i18n.sentTo(prettyPhone(st.e164)))}</p>${codeBoxesHtml()}<p class="small" style="margin:12px 0 0"><button class="linklike" type="button" id="g-resend" disabled>${i18n.ui("Resend code")}</button> · <button class="linklike" type="button" id="g-email">${i18n.ui("Use email instead")}</button></p></div></div>`;
    if (st.step === "email") return ("<div class=\"bk-row\"><h2>" + i18n.phrase("Sign in with email", true) + "</h2><div class=\"panel ac-form\">" + `${m}` + "<label class=\"field\"><span>" + `${i18n.ui("Email")}` + "</span><input id=\"g-em\" type=\"email\" dir=\"ltr\" autocomplete=\"email\"></label><label class=\"field\"><span>" + `${i18n.ui("Password")}` + "</span><input id=\"g-pw\" type=\"password\" autocomplete=\"current-password\"></label><button class=\"btn\" id=\"g-login\" type=\"button\">" + `${i18n.ui("Sign in")}` + "</button></div></div>");
    return ("<div class=\"bk-row\"><h2>" + i18n.phrase("Verify your number", true) + "</h2><div class=\"panel ac-form\">" + `${m}` + "<p>" + i18n.phrase("We'll text a code to %@. Then the booking is in your Early Bird account, in the app and here. You can do this later.", true, `${esc(prettyPhone(st.e164) || i18n.phrase("your number", false))}`) + "</p>\n      <button class=\"btn line\" id=\"g-send\" type=\"button\">" + i18n.phrase("Text me a code", true) + "</button><p class=\"fine\" style=\"margin-top:10px\">" + `${SMS_LINE}` + "</p></div></div>");
  };
  const draw = () => {
    bkPage(("<div class=\"bk-row bk-first\"><div><h1>" + `${b.status === "cancelled" ? i18n.phrase("Booking canceled", true) : q.new ? i18n.phrase("You're booked", true) : i18n.ui("Your booking")}` + "</h1><p class=\"muted bk-addr\">" + `${statusPill(b)}` + "</p></div>\n      <div class=\"bk-ticket\">" + `${photoHtml(v)}` + "<p class=\"muted small\">" + i18n.phrase("Your table", true) + "</p><h2>" + `${esc(v.name || "")}` + "</h2><p class=\"bk-big\">" + `${when}` + " · " + `${partyTxt(b.diners)}` + "</p>\n        " + `${b.status === "confirmed" ? ("<p class=\"muted\">" + i18n.phrase("When you arrive, scan the Venuu puck at the host stand to check in.", true) + "</p>") : ""}` + "\n        " + `${b.status === "confirmed" ? ("<div class=\"btnrow\"><button class=\"btn line\" id=\"g-share\" type=\"button\">" + i18n.phrase("%@&nbsp; Share with your guests", true, `${ic("share")}`) + "</button></div><p class=\"fine\">" + i18n.phrase("Sends the restaurant, time, party, address, a map and the restaurant page. It doesn't include your manage link.", true) + "</p>") : ""}` + "</div></div>\n      <div class=\"bk-row\"><h2>" + i18n.phrase("Manage this booking", true) + "</h2><div>\n        <p class=\"small\" style=\"word-break:break-all\"><a class=\"link\" href=\"" + `${esc(link)}` + "\">" + `${esc(link)}` + "</a></p>\n        <p class=\"muted\" style=\"margin-top:8px\">" + i18n.phrase("This is your private link to manage this booking. Anyone who has it can see and cancel the booking, so don't share it.", true) + "</p>\n        " + `${b.status === "confirmed" ? `<div class="btnrow"><button class="btn line" id="g-cancel" type="button">${i18n.ui("Cancel booking")}</button></div>` : ""}` + "</div></div>\n      " + `${verifyHtml()}`));
    bindAll();
  };
  const signedIn = async () => {
    try { const r = await rpc("claim_guest_bookings", { p_device: deviceId, p_manage_tokens: [t] }); rpc("link_device", { p_device: deviceId }).catch(() => {});
      const id = (r?.booking_ids || [])[0];
      if (r?.claimed) { try { store.set(GUEST_KEY, JSON.stringify(guestTokens().filter((x) => x !== t))); } catch { /* ignore */ } toast(i18n.phrase("Verified. This booking is in your account.", false)); return navigate(id ? `#/booking/${id}` : "#/bookings"); }
      st.step = "offer"; st.msg = i18n.phrase("You're signed in, but this number isn't the one on the booking, so it stays here.", false); st.kind = "info"; draw();
    } catch (e) { st.step = "offer"; st.msg = friendly(e); st.kind = "err"; draw(); }
  };
  const shareText = () => {
    const site = CFG.siteUrl || location.origin, addr = v.address || "";
    return [i18n.phrase("Early Bird booking: %@", false, `${v.name || ""}`), `${time12(b.time)}, ${fmtDate(b.date, { weekday: "long", month: "long", day: "numeric" })}`,
      `${b.diners} ${b.diners === 1 ? i18n.phrase("diner", true) : i18n.phrase("diners", true)}`, addr,
      addr ? `Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((v.name || "") + " " + addr)}` : "",
      v.slug ? `${site}/v/${v.slug}` : ""].filter(Boolean).join("\n");
  };
  const bindAll = () => {
    const sh = document.getElementById("g-share");
    if (sh) sh.onclick = async () => {
      const text = shareText();
      if (navigator.share) { try { await navigator.share({ title: i18n.phrase("Booking at %@", false, `${v.name || i18n.phrase("the restaurant", true)}`), text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(text); toast(i18n.phrase("Copied. Paste it to your guests.", false)); } catch { prompt(i18n.phrase("Copy this for your guests:", false), text); }
    };
    const c = document.getElementById("g-cancel");
    if (c) c.onclick = async () => {
      await loadConfig(); const fresh = await rpc("guest_booking", { p_manage_token: t }).catch(() => null);   // cancel-web-01: the figure for now
      const p = cancelPreview(fresh || b);   // proof-matrix-01: same dialog and credit line as the signed-in page
      const ok = await confirmDialog({ title: i18n.phrase("Cancel this booking?", false), ok: "Cancel booking", cancel: "Keep it",
        body: `<p>${esc(p.why)}</p><p>${p.cents ? (i18n.phrase("You'll get", true) + " <b>" + `${money(p.cents, p.currency ?? b.currency)}` + "</b> " + i18n.phrase("as %@, valid for %@ days.", true, `${esc(CREDIT)}`, `${S.config.credit_valid_days}`)) : p.cents === 0 ? i18n.phrase("You won't get any %@ back.", true, `${CREDIT}`) : ""}</p>` });
      if (!ok) return;
      c.disabled = true;
      try { const r = await rpc("guest_cancel", { p_manage_token: t });
        toast(r?.credited_cents > 0 ? i18n.phrase("Booking canceled. %@ %@ added%@.", false, `${money(r.credited_cents, r.currency ?? b.currency)}`, `${CREDIT}`, `${r.credit_expires_at ? (i18n.phrase(", use it by", false) + " ") + fmtStamp(r.credit_expires_at) : ""}`) : i18n.phrase("Booking canceled.", false));
        b = await rpc("guest_booking", { p_manage_token: t }); draw(); }
      catch (e) { c.disabled = false; toast(friendly(e)); }
    };
    const s = document.getElementById("g-send");
    if (s) s.onclick = async () => {
      funnel("signin_shown", v.id || null, { booking_id: b.id });
      if (!st.e164) { st.step = "email"; draw(); return; }
      s.disabled = true;
      try { await Auth.sendPhoneCode(st.e164); st.step = "code"; st.msg = ""; st.resendAt = Date.now() + 30000; }
      catch (e) { if (/today's \d+ text codes|text codes for this number/i.test(e.message || "")) { st.step = "email"; st.msg = i18n.phrase("You've had today's 2 text codes for this number. Sign in with your email and password instead.", false); st.kind = "info"; } else { st.msg = e.message; st.kind = "err"; } }
      draw();
    };
    const em = document.getElementById("g-email"); if (em) em.onclick = () => { st.step = "email"; st.msg = ""; draw(); };
    const lg = document.getElementById("g-login");
    if (lg) lg.onclick = async () => { lg.disabled = true; try { await Auth.signIn(val("g-em"), document.getElementById("g-pw").value); await signedIn(); } catch (e) { st.msg = e.message; st.kind = "err"; draw(); } };
    if (st.step === "code") {
      const ctl = bindCodeBoxes(async (code) => { if (st.busy) return; st.busy = true; try { await Auth.verifyPhoneCode(st.e164, code); await signedIn(); } catch (e) { st.busy = false; ctl.error(); ctl.clear(); } });
      const rs = document.getElementById("g-resend"); clearInterval(tick);
      tick = setInterval(() => { if (!rs.isConnected) return clearInterval(tick); const left = Math.ceil((st.resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = i18n.resend(left); }, 500);
      rs.onclick = async () => { rs.disabled = true; try { await Auth.sendPhoneCode(st.e164); st.resendAt = Date.now() + 30000; ctl.clear(); } catch (e) { st.msg = e.message; draw(); } };
    }
  };
  draw();
}

/* ───────────────────────────── bookings ───────────────────────────── */
export const statusPill = (b) => { const m = { confirmed: ["tag-ok", i18n.phrase("Confirmed", false)], cancelled: ["muted", i18n.phrase("Canceled", false)], redeemed: ["tag-ok", i18n.phrase("Used", false)], no_show: ["tag-late", i18n.phrase("No-show", false)] }[b.status] || ["muted", b.status]; return `<span class="small ${m[0]}">${m[1]}</span>`; };
export async function viewBookings() {
  setTitle(i18n.tr("Bookings"));
  const list = await rpc("my_bookings", { p_device: deviceId });
  const today = (b) => todayAt(b.venue?.timezone);
  const upcoming = list.filter((b) => b.status === "confirmed" && b.date >= today(b)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = list.filter((b) => !upcoming.includes(b)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const au = await Auth.user().catch(() => null);
  const note = (b) => b.status === "redeemed" ? ("<span class=\"small tag-ok\">" + i18n.phrase("Checked in", true) + "</span>") : b.status === "cancelled" ? ("<span class=\"small muted\">" + i18n.phrase("Canceled%@", true, `${b.cancelled_at ? " " + esc(fmtStamp(b.cancelled_at)) : ""}`) + "</span>") : b.status === "no_show" ? ("<span class=\"small tag-late\">" + i18n.phrase("Missed", true) + "</span>") : statusPill(b);
  const row = (b, isUp) => { const v = b.venue || {}; return `<div class="bk bk-bk"><div class="ph">${(() => { const i = cardPhoto(v); return i ? `<img src="${esc(i)}" alt="" loading="lazy" onerror="this.remove()">` : ""; })()}</div>
    <div><b>${esc(v.name || i18n.phrase("Restaurant", false))}</b><div class="muted small">${esc(dayTxt(b))}</div>${isUp ? (b.discount ? `<span class="deal">${b.discount}% ${offWord(v.deal)}</span>` : "") : note(b)}${isUp && b.code ? `<div class="small bk-code">${esc(b.code)}</div>` : ""}</div>
    <div class="btnrow"><a class="btn sm ${isUp ? "" : "line"}" href="#/booking/${b.id}">${isUp ? i18n.phrase("Manage", true) : i18n.ui("View")}</a>${!isUp && v.slug ? ("<a class=\"btn sm line\" href=\"#/r/" + `${esc(v.slug)}` + "\">" + i18n.phrase("Book again", true) + "</a>") : ""}</div></div>`; };
  bkPage(("<div class=\"bk-row bk-first\"><div><h1>" + i18n.phrase("My bookings", true) + "</h1><p class=\"muted bk-addr\">" + `${esc(au?.email || prettyPhone(au?.phone || ""))}` + "</p></div>\n    <div>" + `${list.length ? `<div class="ac-tabs"><button class="chip on" data-tab="up" type="button">${i18n.ui("Upcoming")}</button><button class="chip" data-tab="past" type="button">${i18n.ui("Past")}</button></div>
      <div class="bk-list" data-tab="up">${upcoming.length ? upcoming.map((b) => row(b, true)).join("") : ("<p class=\"muted\">" + i18n.phrase("Nothing coming up.", true) + " <a class=\"link\" href=\"#/\">" + i18n.phrase("Find a table", true) + "</a></p>")}</div>
      <div class="bk-list" data-tab="past" hidden>${past.length ? past.map((b) => row(b, false)).join("") : ("<p class=\"muted\">" + i18n.phrase("Nothing here yet.", true) + "</p>")}</div>`
      : ("<div class=\"panel ac-empty\"><h3>" + i18n.phrase("No bookings yet", true) + "</h3><p class=\"muted\">" + i18n.phrase("Your tables show here.", true) + "</p><a class=\"btn\" href=\"#/\">" + i18n.phrase("Find a table", true) + "</a></div>")}` + "</div></div>\n    <div class=\"bk-row\"><h2>" + `${i18n.ui("Early Bird credit")}` + "</h2><div><p class=\"muted\">" + i18n.phrase("Pays booking fees only. Comes from cancellations, invites and offers.", true) + "</p><p class=\"ac-gap\"><a class=\"link small\" href=\"#/account/credit\">" + i18n.phrase("See my credit", true) + "</a></p></div></div>\n    <div class=\"bk-row\"><h2>" + i18n.phrase("Invite friends", true) + "</h2><div><p>" + i18n.phrase("Add your friends, get $5: you get $5 of credit when a friend you invite books. Up to 10 friends.", true) + "</p><div class=\"btnrow\"><a class=\"btn sm\" href=\"#/account/invite\">" + i18n.phrase("Invite friends", true) + "</a></div></div></div>\n    <div class=\"bk-row\"><h2>" + `${i18n.ui("Account")}` + "</h2><p class=\"small\"><a class=\"link\" href=\"#/account\">" + i18n.phrase("Profile and notifications", true) + "</a></p></div>"));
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
  const subject = i18n.phrase("Didn't get the discount: booking %@", false, `${b.code || b.id}`);
  const body = `Restaurant: ${v.name || ""}\nDate and time: ${b.date} ${b.time}\nBooking code: ${b.code || ""}\nBooking id: ${b.id}\n\nWhat happened:\n\nI'd like my booking fee back: to my card / as Early Bird credit (delete one)\n`;
  return ("<div class=\"bk-row\"><h2>" + i18n.phrase("Get help", true) + "</h2><div><p><b>" + i18n.phrase("Didn't get the discount?", true) + "</b> " + i18n.phrase("Tell us within 7 days and we'll refund your booking fee and follow it up.", true) + "</p>\n    <div class=\"btnrow\"><a class=\"btn line sm\" href=\"mailto:" + `${SUPPORT}` + "?subject=" + `${encodeURIComponent(subject)}` + "&body=" + `${encodeURIComponent(body)}` + "\">" + i18n.phrase("Email us about it", true) + "</a></div>\n    <p class=\"fine\" style=\"margin-top:8px\">" + i18n.phrase("Or email", true) + " <a href=\"mailto:" + `${SUPPORT}` + "\">" + `${SUPPORT}` + "</a> " + i18n.phrase("with your booking code.", true) + "</p></div></div>");
}
const timeNote = (iso) => { try { return new Date(iso).toLocaleTimeString(i18n.locale, { hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
export async function viewBooking(id, q) {
  if (id.endsWith("/change")) return viewBookingChange(id.slice(0, -7));
  await loadConfig();
  const b = await rpc("booking", { p_device: deviceId, p_booking: id });
  setTitle(i18n.tr("Booking"));
  if (b.status === "held" || b.status === "expired") {
    bkPage(("<div class=\"bk-row bk-first\"><div><h1>" + i18n.phrase("Not confirmed", true) + "</h1><p class=\"muted bk-addr\">" + i18n.phrase("This table was held but the booking wasn't completed.", true) + "</p></div><div><a class=\"btn line\" href=\"#/bookings\">" + i18n.phrase("My bookings", true) + "</a></div></div>"));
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
  const feeLine = `${money(b.fee_cents, b.currency)}${b.promo_cents > 0 ? (" " + i18n.phrase("(%@ free booking fee)", true, `${money(b.promo_cents, b.currency)}`)) : ""}${b.credit_used_cents - (b.promo_cents || 0) > 0 ? (" " + i18n.phrase("(%@ from your %@)", true, `${money(b.credit_used_cents - (b.promo_cents || 0), b.currency)}`, `${esc(CREDIT)}`)) : ""}${b.amount_paid_cents ? (" " + i18n.phrase("· %@ paid by card", true, `${money(b.amount_paid_cents, b.currency)}`)) : ""}`;
  // The heading follows the booking's own phase (server): today, checked in, missed, canceled.
  let h1 = i18n.phrase("Your booking", false), sub = "";
  if (isNew) { h1 = i18n.phrase("You're booked", false); sub = ""; }
  else if (b.status === "cancelled") { h1 = i18n.phrase("Booking canceled", false); sub = b.cancelled_at ? i18n.phrase("Canceled on %@.", false, `${esc(fmtStamp(b.cancelled_at))}`) : ""; }
  else if (b.status === "redeemed") { h1 = i18n.phrase("You're checked in", false); sub = i18n.phrase("Enjoy your meal. Nothing to show the staff.", false); }
  else if (b.status === "no_show" || phase === "missed") { h1 = i18n.phrase("This booking was missed", false); sub = i18n.phrase("You didn't check in within the time we hold your table (%@).", false, `${esc(time12(b.time))}`); }
  else if (phase === "check_in_open" || phase === "running_late") { h1 = i18n.phrase("Tonight at %@", false, `${esc(v.name || i18n.phrase("the restaurant", false))}`); sub = b.arrive_by ? i18n.phrase("Your table is at %@. Arrive by %@.", false, `${esc(time12(b.time))}`, `${esc(b.arrive_by)}`) : ""; }
  const state = b.status === "redeemed" ? ("<p class=\"tag-ok bk-state\">" + i18n.phrase("✓ Checked in%@", true, `${b.checked_in_at ? " at " + esc(timeNote(b.checked_in_at)) : ""}`) + "</p>") : (b.status === "no_show" || phase === "missed") ? ("<p class=\"tag-late bk-state\">" + i18n.phrase("Missed", true) + "</p>") : "";
  const rulesArr = Array.isArray(b.rules) ? b.rules.filter((x) => typeof x === "string") : [];
  const dirHref = v.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((v.name || "") + " " + v.address)}` : "";
  const creditBox = credited ? `<div class="bk-done"><p class="muted small">${credited.credited_cents > 0 ? i18n.phrase("Added to your %@", true, `${esc(CREDIT)}`) : i18n.phrase("Canceled", true)}</p>${credited.credited_cents > 0 ? ("<p class=\"bk-bal\">" + `${money(credited.credited_cents, credited.currency ?? b.currency)}` + "</p><p class=\"muted\">" + i18n.phrase("%@%@ pays booking fees.", true, `${credited.credit_expires_at ? (i18n.phrase("Use it by", false) + " ") + esc(fmtStamp(credited.credit_expires_at)) + ". " : ""}`, `${esc(CREDIT)}`) + "</p>") : ("<p class=\"muted\">" + i18n.phrase("You didn't get any %@ back for this one.", true, `${esc(CREDIT)}`) + "</p>")}</div>` : "";
  const pending = b.change?.pending;
  // od172-web-02 (owner 7 Dec 2026, od-172): host-stand puck photo is puck-plain.jpg (no "VENUU REWARDS PARTNER" print)
  bkPage((`${b.is_test ? ("<div class=\"notice gold ac-msg\"><b>" + i18n.phrase("Test booking: no real charge.", true) + "</b> " + i18n.phrase("This restaurant isn't on Early Bird yet, so this booking is for testing only.", true) + "</div>") : ""}` + "\n    <div class=\"bk-row bk-first\"><div><p class=\"small\"><a class=\"link\" href=\"#/bookings\">" + i18n.phrase("← My bookings", true) + "</a></p><h1>" + `${h1}` + "</h1>" + `${sub ? `<p class="muted bk-addr">${sub}</p>` : ""}` + `${b.status === "confirmed" ? ("<div class=\"bk-hostpuck\" role=\"note\"><img src=\"/img/puck-plain.jpg?v=20261220bls1\" alt=\"" + i18n.phrase("The Venuu puck: a round coaster with a QR code", true) + "\" width=\"132\" height=\"99\"><div><h2>" + i18n.phrase("Check in at the host stand", true) + "</h2><p>" + i18n.phrase("When you arrive, scan the Venuu puck at the host stand to check in.", true) + "</p><p class=\"muted small\">" + i18n.phrase("Point your phone camera at its QR code.", true) + "</p></div></div>") : ""}` + "</div>\n      <div class=\"bk-ticket\">" + `${photoHtml(v)}` + "<p class=\"muted small\">" + `${walkIn ? i18n.phrase("Walk-in deal", true) : i18n.phrase("Your table", true)}` + "</p><h2>" + `${esc(v.name || i18n.phrase("Restaurant", false))}` + "</h2>\n        <p class=\"bk-big\">" + `${esc(dayTxt(b))}` + "</p>" + `${b.discount && b.status !== "no_show" ? `<span class="deal">${esc(dealLine(v.deal, b.discount))}</span>` : ""}` + `${state}` + `${creditBox}` + "\n        <dl class=\"kv\">" + `${v.address ? ("<dt>" + i18n.phrase("Where", true) + "</dt><dd>" + `${esc(v.address)}` + "</dd>") : ""}` + `${b.status === "confirmed" && b.arrive_by ? ("<dt>" + i18n.phrase("Arrive by", true) + "</dt><dd>" + `${esc(b.arrive_by)}` + "</dd>") : ""}` + "\n          <dt>" + `${i18n.ui("Booking fee")}` + "</dt><dd>" + `${feeLine}` + "</dd>\n          " + `${b.saving_cents ? ("<dt>" + i18n.phrase("You save", true) + "</dt><dd>" + i18n.phrase("about %@", true, `${m0(b.saving_cents, b.currency)}`) + "</dd>") : ""}` + "\n          " + `${b.requirements?.length ? ("<dt>" + i18n.phrase("At full price", true) + "</dt><dd>" + `${b.requirements.map((r) => i18n.phrase("%@ %@ per person", false, `${r.per_person}`, `${esc(r.label.toLowerCase())}`)).join(", ")}` + "</dd>") : ""}` + "\n          " + `${b.option === "nodrink" ? ("<dt>" + i18n.phrase("Drinks", true) + "</dt><dd>" + i18n.phrase("None needed", true) + "</dd>") : ""}` + "\n          " + `${b.guest_name ? `<dt>${i18n.ui("Name")}</dt><dd>${esc(b.guest_name)}</dd>` : ""}` + `${b.special_request ? ("<dt>" + i18n.phrase("Request", true) + "</dt><dd>" + `${esc(b.special_request)}` + "</dd>") : ""}` + "\n          " + `${v.phone ? ("<dt>" + i18n.phrase("Phone", true) + "</dt><dd><a href=\"tel:" + `${esc(v.phone)}` + "\">" + `${esc(v.phone)}` + "</a></dd>") : ""}` + "\n          " + `${b.code && b.status === "confirmed" ? `<dt>${i18n.ui("Code")}</dt><dd class="bk-code">${esc(b.code)}</dd>` : ""}` + "</dl>\n        " + `${b.reward_cents > 0 && b.status === "confirmed" ? ("<p class=\"small tag-ok\">" + i18n.phrase("+%@ %@ for this booking, available after your visit.", true, `${money(b.reward_cents, b.currency)}`, `${esc(CREDIT)}`) + "</p>") : ""}` + "\n        " + `${b.status === "confirmed" && rulesArr.length ? ("<div class=\"notice gold\"><b>" + i18n.phrase("Before you go.", true) + "</b> " + `${rulesArr.map(esc).join(" ")}` + "</div>") : ""}` + "\n        <div class=\"btnrow\">" + `${b.can_check_in ? ("<button class=\"btn line\" id=\"checkin\" type=\"button\">" + i18n.phrase("Check in with my location", true) + "</button>") : ""}` + `${b.status === "confirmed" ? ("<button class=\"btn line\" id=\"ics\" type=\"button\">" + i18n.phrase("Add to calendar", true) + "</button>") : ""}` + `${dirHref ? ("<a class=\"btn line\" href=\"" + `${dirHref}` + "\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("Get directions", true) + "</a>") : ""}` + `${v.slug ? `<a class="btn line" href="#/r/${esc(v.slug)}">${b.status === "confirmed" ? i18n.phrase("Restaurant", true) : i18n.phrase("Book again", true)}</a>` : ""}` + "</div>\n        <div id=\"ci-msg\"></div></div></div>\n    " + `${b.status === "confirmed" ? ("<div class=\"bk-row\"><h2>" + `${i18n.ui("Check in")}` + "</h2><div><p><b>" + i18n.phrase("Scan the Venuu puck at the host stand", true) + "</b> " + i18n.phrase("when you arrive: point your phone camera at its QR code and you're checked in.%@", true, `${b.can_check_in ? (" " + i18n.phrase("No puck in sight? Tap Check in with my location.", true)) : (" " + i18n.phrase("If you can't find it, you can check in with your location on this page once check-in opens.", true))}`) + "</p>\n      <p class=\"muted\">" + i18n.phrase("Nothing to show staff. %@", true, `${esc(dealRule(v.deal) ? i18n.phrase("The deal comes off your bill. %@", false, `${dealRule(v.deal)}`) : i18n.phrase("The deal comes off food and drink.", false))}`) + "</p></div></div>") : ""}` + "\n    " + `${pending ? ("<div class=\"bk-row\"><h2>" + i18n.phrase("A change is waiting", true) + "</h2><div><p>" + i18n.phrase("A change to %@ for %@ needs %@.", true, `${esc(time12(pending.time))}`, `${partyTxt(pending.party)}`, `${money(pending.amount_cents, pending.currency ?? b.currency)}`) + "</p><div class=\"btnrow\"><a class=\"btn\" href=\"#/booking/" + `${esc(b.id)}` + "/change\">" + i18n.phrase("Finish the change", true) + "</a></div></div></div>") : ""}` + "\n    " + `${cancellable ? ("<div class=\"bk-row\"><h2>" + i18n.phrase("Change or cancel", true) + "</h2><div>\n      " + `${cancelNew ? `<p>${esc(i18n.phrase("Cancel within %@ minutes of booking: the whole fee back as %@. Up to an hour before your time: %@ back. After that: nothing. %@ pays booking fees only.", false, `${i18n.number(cfg.cancel_full_credit_minutes ?? 60)}`, `${CREDIT}`, new Intl.NumberFormat(i18n.locale,{style:"percent",maximumFractionDigits:2}).format((cfg.cancel_before_day_percent ?? 50)/100), `${CREDIT}`))}</p>`
        : ("<p>" + i18n.phrase("%@ minutes after booking the whole fee comes back as %@. Before the day, %@%. On the day, nothing. %@ pays booking fees only.", true, `${esc(i18n.number(cfg.cancel_full_credit_minutes ?? 60))}`, `${esc(CREDIT)}`, `${esc(cfg.cancel_before_day_percent ?? 50)}`, `${esc(CREDIT)}`) + "</p>")}` + "\n      <div class=\"bk-rules\"><div " + `${cp.pct === 100 ? 'class="on"' : ""}` + "><b>" + i18n.phrase("Within %@ minutes of booking", true, `${esc(i18n.number(cfg.cancel_full_credit_minutes ?? 60))}`) + "</b><span>" + i18n.phrase("100% back as %@", true, `${esc(CREDIT)}`) + "</span><span class=\"muted small\">" + `${money(b.fee_cents, b.currency)}` + "</span></div>\n        <div " + `${cp.pct > 0 && cp.pct < 100 ? 'class="on"' : ""}` + "><b>" + `${cancelNew ? i18n.phrase("Up to an hour before", true) : i18n.phrase("Before the day", true)}` + "</b><span>" + i18n.phrase("%@% back as %@", true, `${esc(cfg.cancel_before_day_percent ?? 50)}`, `${esc(CREDIT)}`) + "</span><span class=\"muted small\">" + `${money(Math.round((b.fee_cents * (cfg.cancel_before_day_percent ?? 50)) / 100), b.currency)}` + "</span></div>\n        <div " + `${cp.pct === 0 ? 'class="on"' : ""}` + "><b>" + `${cancelNew ? i18n.phrase("After that", true) : i18n.phrase("On the day", true)}` + "</b><span>" + i18n.phrase("Nothing back", true) + "</span><span class=\"muted small\">$0.00</span></div></div>\n      <div class=\"notice gold ac-gap\">" + `${esc(cp.why)}` + " " + `${cp.cents ? (i18n.phrase("Cancel now and", true) + " <b>" + `${money(cp.cents, b.currency)}` + "</b> " + i18n.phrase("goes into your %@.", true, `${esc(CREDIT)}`)) : ""}` + "</div>\n      <div class=\"btnrow ac-gap\">" + `${canChange ? ("<a class=\"btn line\" href=\"#/booking/" + `${esc(b.id)}` + "/change\">" + i18n.phrase("Change time or people", true) + "</a>") : ""}` + "<button class=\"btn line\" id=\"cancel\" type=\"button\">" + `${i18n.ui("Cancel booking")}` + "</button><a class=\"btn line\" href=\"#/bookings\">" + i18n.phrase("My bookings", true) + "</a></div>\n      " + `${canChange ? ("<p class=\"fine\" style=\"margin-top:8px\">" + i18n.phrase("You can change a booking once, until %@ on the day.", true, `${esc(timeNote(b.change.until))}`) + "</p>") : b.change?.reason === "change_used" ? ("<p class=\"fine\" style=\"margin-top:8px\">" + i18n.phrase("This booking was already changed once.", true) + "</p>") : ""}` + "</div></div>") : ""}` + "\n    " + `${helpCard(b, v)}`));
  const ics = document.getElementById("ics"); if (ics) ics.onclick = () => downloadIcs(b);
  // Check in on the page: the server (api.check_in) checks the time window and the distance to the restaurant.
  const ci = document.getElementById("checkin");
  if (ci) ci.onclick = () => {
    const out = document.getElementById("ci-msg"), say = (m, k) => { out.innerHTML = `<div class="notice ${k === "ok" ? "" : "gold"} ac-gap" role="alert">${esc(m)}</div>`; };
    const send = async (lat, lng) => {
      try {
        const r = await rpc("check_in", { p_device: deviceId, p_booking: b.id, p_lat: lat ?? null, p_lng: lng ?? null });
        if (r?.ok) { toast(i18n.phrase("You're checked in.", false)); return viewBooking(b.id, {}); }
        say(r?.message || i18n.phrase("We couldn't check you in.", false));
      } catch (e) { say(friendly(e)); }
      ci.disabled = false;
    };
    ci.disabled = true;
    if (!navigator.geolocation) return send(null, null);
    navigator.geolocation.getCurrentPosition((p) => send(p.coords.latitude, p.coords.longitude), () => { say(i18n.phrase("Allow your location so we can see you're at the restaurant, or scan the Venuu puck at the host stand.", false)); ci.disabled = false; }, { timeout: 10000, maximumAge: 60000 });
  };
  const cb = document.getElementById("cancel");
  if (cb) cb.onclick = async () => {
    const fresh = await rpc("booking", { p_device: deviceId, p_booking: b.id }).catch(() => null);   // cancel-web-01: the figure for now
    const p = cancelPreview(fresh || b);
    const ok = await confirmDialog({ title: i18n.phrase("Cancel this booking?", false), ok: "Cancel booking", cancel: "Keep it",
      body: `<p>${esc(p.why)}</p><p>${p.cents ? (i18n.phrase("You'll get", true) + " <b>" + `${money(p.cents, p.currency ?? b.currency)}` + "</b> " + i18n.phrase("as %@, valid for %@ days.", true, `${esc(CREDIT)}`, `${S.config.credit_valid_days}`)) : p.cents === 0 ? i18n.phrase("You won't get any %@ back.", true, `${CREDIT}`) : ""}</p>${b.reward_cents ? ("<p class=\"small muted\">" + i18n.phrase("The %@ %@ reward for this booking is taken back.", true, `${money(b.reward_cents, b.currency)}`, `${esc(CREDIT)}`) + "</p>") : ""}` });
    if (!ok) return;
    cb.disabled = true; cb.textContent = i18n.phrase("Canceling…", false);
    try {
      const r = await rpc("cancel", { p_device: deviceId, p_claim: b.id });
      await viewBooking(b.id, { cancelled: r });
      const m = r.credited_cents > 0 ? i18n.phrase("Booking canceled. %@ %@ added%@.", false, `${money(r.credited_cents, r.currency ?? b.currency)}`, `${CREDIT}`, `${r.credit_expires_at ? (i18n.phrase(", use it by", false) + " ") + fmtStamp(r.credit_expires_at) : ""}`) : i18n.phrase("Booking canceled.", false);
      toast(m);
    } catch (e) { cb.disabled = false; cb.textContent = i18n.tr("Cancel booking"); alert(friendly(e)); }
  };
}

/* ───────────────────────────── change a booking (0290: api.quote_booking_change / change_booking) ─────────────────────────────
   Once, until 2 hours before the table, same day. The time and the party can change. Fewer guests: no refund. More guests:
   the extra fee is paid with credit when there is enough, else by card (pay: change_intent / change_verify). The server decides
   every number; this screen only shows what quote_booking_change returns. */
export async function viewBookingChange(id) {
  await loadConfig();
  const b = await rpc("booking", { p_device: deviceId, p_booking: id });
  setTitle(i18n.phrase("Change your booking", false));
  const v = b.venue || {};
  const back = ("<p class=\"small\"><a class=\"link\" href=\"#/booking/" + `${esc(b.id)}` + "\">" + i18n.phrase("← Your booking", true) + "</a></p>");
  const reasonTxt = { not_changeable: i18n.phrase("This booking can't be changed.", false), change_used: i18n.phrase("This booking was already changed once. A booking can be changed one time.", false), change_too_late: i18n.phrase("It's too close to your table time. You can still cancel it.", false) }[b.change?.reason] || i18n.phrase("This booking can't be changed.", false);
  if (!b.change?.can_change) {
    return bkPage(("<div class=\"bk-row bk-first\"><div>" + `${back}` + "<h1>" + i18n.phrase("Change your booking", true) + "</h1></div><div class=\"bk-ticket\"><h2>" + `${esc(v.name || "")}` + "</h2><p class=\"bk-big\">" + `${esc(dayTxt(b))}` + "</p><div class=\"notice gold\">" + `${esc(reasonTxt)}` + "</div><div class=\"btnrow\"><a class=\"btn line\" href=\"#/booking/" + `${esc(b.id)}` + "\">" + i18n.phrase("Back to my booking", true) + "</a></div></div></div>"));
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
    const how = extra > 0 ? (r.pay_with === "credit" ? i18n.phrase("Paid with your %@.", false, `${esc(CREDIT)}`) : r.pay_with === "card" ? (r.saved_card ? i18n.phrase("Paid with your saved card %@ •• %@.", false, `${esc(r.saved_card.brand || "")}`, `${esc(r.saved_card.last4 || "")}`) : i18n.phrase("You pay it by card on the next step.", false)) : "") : "";
    el.innerHTML = `${r.allowed === false ? `<div class="notice gold" role="alert">${esc(r.detail || i18n.phrase("That change isn't available.", false))}</div>` : ("<div class=\"lines\"><div><span>" + i18n.phrase("Now", true) + "</span><span>" + `${esc(time12(b.time))}` + " · " + `${partyTxt(b.diners)}` + "</span></div><div><span>" + i18n.phrase("New", true) + "</span><b>" + `${esc(time12(S2.time))}` + " · " + `${partyTxt(S2.party)}` + "</b></div><div class=\"tot\"><span>" + i18n.phrase("Extra booking fee", true) + "</span><span>" + `${extra > 0 ? money(extra, b.currency) : i18n.phrase("None", true)}` + "</span></div></div>" + `${how ? `<p class="small" style="margin-top:8px">${how}</p>` : ""}` + `${r.no_refund_note ? `<p class="fine" style="margin-top:8px">${esc(r.no_refund_note)}</p>` : ""}`)}`;
    setBtn();
  };
  const setBtn = () => { const c = document.getElementById("chg-go"); if (c) c.disabled = S2.busy || unchanged() || !S2.quote || S2.quote.allowed === false; };
  const draw = () => {
    bkPage(("<div class=\"bk-row bk-first\"><div>" + `${back}` + "<h1>" + i18n.phrase("Change your booking", true) + "</h1><p class=\"muted bk-addr\">" + i18n.phrase("Pick another time or a different number of people. You can change a booking once. Your table stays yours until you confirm.", true) + "</p></div>\n      <div class=\"bk-ticket\"><p class=\"muted small\">" + i18n.phrase("Now", true) + "</p><h2>" + `${esc(v.name || "")}` + "</h2><p class=\"bk-big\">" + `${esc(dayTxt(b))}` + "</p>" + `${b.discount ? `<span class="deal">${esc(dealLine(v.deal, b.discount))}</span>` : ""}` + "\n        <h4 class=\"bk-h\">" + `${i18n.ui("Time")}` + "</h4>" + `${slots.length ? `<div class="times" id="chg-times">${slots.map((s) => `<button type="button" data-t="${esc(s.time)}" class="${s.time === S2.time ? "on" : ""}"><b>${esc(time12(s.time))}</b><span>${s.time === b.time ? i18n.phrase("Your time", true) : (s.discount ?? s.percent) ? i18n.phrase("%@% off · %@ left", true, `${s.discount ?? s.percent}`, `${s.left}`) : i18n.phrase("%@ left", true, `${s.left}`)}</span></button>`).join("")}</div>` : ("<p class=\"muted\">" + i18n.phrase("No other times are open today.", true) + "</p>")}` + "\n        <h4 class=\"bk-h\">" + `${i18n.ui("People")}` + "</h4><div class=\"party\"><button type=\"button\" id=\"chg-less\" aria-label=\"" + i18n.phrase("Fewer", true) + "\">−</button><output id=\"chg-n\">" + `${S2.party}` + "</output><button type=\"button\" id=\"chg-more\" aria-label=\"" + `${i18n.ui("More")}` + "\">+</button><span class=\"muted small\">" + i18n.phrase("1 to %@", true, `${maxParty}`) + "</span></div>\n        <div id=\"chg-quote\" class=\"bk-calc\"></div><div id=\"chg-pay\"></div>\n        <div class=\"btnrow bk-pay\"><button class=\"btn\" id=\"chg-go\" type=\"button\" disabled>" + i18n.phrase("Confirm the change", true) + "</button><a class=\"btn line\" href=\"#/booking/" + `${esc(b.id)}` + "\">" + i18n.phrase("Keep my booking", true) + "</a></div></div></div>"));
    document.querySelectorAll("#chg-times [data-t]").forEach((t) => (t.onclick = () => { S2.time = t.dataset.t; document.querySelectorAll("#chg-times [data-t]").forEach((x) => x.classList.toggle("on", x === t)); quote(); }));
    const n = document.getElementById("chg-n");
    document.getElementById("chg-less").onclick = () => { if (S2.party > 1) { S2.party--; n.textContent = S2.party; quote(); } };
    document.getElementById("chg-more").onclick = () => { if (S2.party < maxParty) { S2.party++; n.textContent = S2.party; quote(); } };
    document.getElementById("chg-go").onclick = go;
    quote();
  };
  const done = (m) => { S2.changeId = null; toast(m || i18n.phrase("Booking changed.", false)); navigate(`#/booking/${b.id}`); };
  const go = async () => {
    const btn = document.getElementById("chg-go"), q = S2.quote;
    S2.busy = true; btn.disabled = true; btn.textContent = i18n.tr("One moment…");
    try {
      const r = await rpc("change_booking", { p_device: deviceId, p_booking: b.id, p_time: S2.time, p_party: S2.party, p_meal: b.meal });
      if (r.changed) return done();
      if (!r.payment_required) throw new Error(i18n.phrase("That didn't work. Try again.", false));
      S2.changeId = r.change_id;
      if (q?.saved_card) {   // the saved card first; if it can't pay, the card form
        try { const p = await pay("change_intent", { change_id: r.change_id, use_saved_card: true }); if (p.paid) return done(); } catch { /* fall through to the card form */ }
      }
      const p = await pay("change_intent", { change_id: r.change_id });
      S2.stripe = Stripe(p.publishable_key);
      S2.elements = S2.stripe.elements({ clientSecret: p.client_secret });
      document.getElementById("chg-pay").innerHTML = ("<h4 class=\"bk-h\">" + i18n.phrase("Pay %@ for the extra guests", true, `${money(p.amount_cents, p.currency ?? b.currency)}`) + "</h4><div id=\"chg-pe\"></div><div id=\"chg-pe-msg\"></div><p class=\"fine\">" + i18n.phrase("The table is held while you pay. Nothing changes until it goes through.", true) + "</p>");
      S2.elements.create("payment", { layout: "tabs" }).mount("#chg-pe");
      btn.textContent = i18n.phrase("Pay %@", false, `${money(p.amount_cents, p.currency ?? b.currency)}`); btn.disabled = false; S2.busy = false;
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = i18n.phrase("Paying…", false);
        const { error } = await S2.stripe.confirmPayment({ elements: S2.elements, redirect: "if_required", confirmParams: { return_url: location.href } });
        if (error) { btn.disabled = false; btn.textContent = i18n.phrase("Pay %@", false, `${money(p.amount_cents, p.currency ?? b.currency)}`); document.getElementById("chg-pe-msg").innerHTML = `<div class="notice gold" role="alert">${esc(error.message || i18n.phrase("That card didn't work.", false))}</div>`; return; }
        try { const v2 = await pay("change_verify", { change_id: r.change_id }); if (v2.paid) return done(); document.getElementById("chg-pe-msg").innerHTML = ("<div class=\"notice\" role=\"status\">" + i18n.phrase("Your payment is still going through. Check your booking in a minute.", true) + "</div>"); }
        catch (e) { document.getElementById("chg-pe-msg").innerHTML = `<div class="notice gold" role="alert">${esc(friendly(e))}</div>`; }
      };
    } catch (e) {
      S2.busy = false; btn.textContent = i18n.phrase("Confirm the change", false);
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
    `SUMMARY:Early Bird at ${v.name || i18n.phrase("restaurant", true)}`, `DESCRIPTION:When you arrive, scan the Venuu puck at the host stand to check in. ${dealLine(v.deal, b.discount)}.`, `LOCATION:${(v.address || "").replace(/,/g, "\\,")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  a.download = `early-bird-${slugify(v.name || "booking")}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
