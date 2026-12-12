// waitlist-account-01 (owner via coordinator, 4 Dec 2026): "the join the waitlist should be a text box so u enter ur number and
// have the stuff there for phone and email and get them a pin for the waitlist so it is also their account when we go live".
// The "Explore places near you" block on Find, before launch. Phone first: the same text code as the app (Supabase Auth, as in
// Auth.swift and the sign-in page), so the code makes or opens their real Early Bird account; then api.waitlist_join_me (0650)
// puts that account on the waitlist (never twice). At launch they sign in to the app with the same number.
// "Use email instead": the waitlist's own email sign-up (api.waitlist_join), no code, no account (coordinator's default; the
// app has no email-code sign-in). Signed in on this site already: no new account. A phone account joins in one tap; an email
// account adds its number with a code to the SAME account (phone_change), never a second one.
// Safety: the SMS hook's caps (2 codes a number a day on the web), Supabase's per-address limits and 10-minute codes, a
// 30-second resend timer, the waitlist's own throttle for email, a hidden field and a minimum fill time. Nothing goes in a URL.
import { Auth, deviceId, friendly, rpc } from "../core.js?v=20261212inv5";
import { bindCodeBoxes, codeBoxesHtml, e164, prettyPhone } from "./account.js?v=20261212inv5";
// PHONE_ON: the phone-code path (switch; apply.py sets it). Off = the email sign-up only.
const PHONE_ON = true;

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// The same words as the waitlist box and /waitlist/ (contact-pretick-01, 0608 settings): recorded with the tick by the server.
const LEGAL = 'By joining you agree to the <a href="/terms.html#waitlist-credit">Waitlist credit terms</a> and our <a href="/privacy.html">Privacy Policy</a>. One credit per person. No cash value. Early Bird is a trade name of NGASSA Holdings, LLC.';
// The sign-in code line Twilio approved (toll-free verification, 23 Nov 2026), word for word as iOS 4bb5615 and /book sign-in.
const SMS_LINE = 'Early Bird will text a one-time sign-in code to this number, 1 message per request. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. By continuing you accept the Early Bird <a href="/terms.html" target="_blank" rel="noopener">Terms</a> and <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.';
const MKT_WORDS = "Email me launch news and deals";
const ERRS = {
  phone_required: "Add your phone number to join with a code.", sign_in_required: "Please verify your number again.",
  waitlist_closed: "The waitlist is closed for now.", invalid_city: "Please try again.", too_many_tries: "Too many tries from here. Please try again in an hour.",
  invalid_name: "Please enter your first name, using letters only.", invalid_email: "Please check your email address.",
};
const say = (e) => ERRS[e?.code] || ERRS[e?.message] || friendly(e) || e?.message || "That didn't go through. Please try again.";   // errfirst-web-03
const MIN_MS = 2500;   // a person needs longer than this to type a number; a form filled faster is ignored

export function mountWaitlist(root, city) {
  if (!root) return;
  const body = root.querySelector(".exwl-body"); if (!body) return;
  // web-events-01: assets/js/ev.js counts this form as wl_find (field names and codes only, never what was typed)
  body.setAttribute("data-ev-form", "wl_find");
  const evt = (type, d) => { try { body.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: d || {} })); } catch (e) {} };
  const st = { mode: "phone", phone: "", e164: "", first: "", email: "", mkt: true, shownAt: Date.now(), resendAt: 0, busy: false, tick: 0, adding: false, me: null };
  const trap = '<input class="exwl-hp" type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">';
  const err = (m) => (m ? `<p class="msg err exwl-err" role="alert">${esc(m)}</p>` : "");
  const bot = () => (body.querySelector(".exwl-hp")?.value || "") !== "" || Date.now() - st.shownAt < MIN_MS;
  const set = (h) => { clearInterval(st.tick); body.innerHTML = h; };

  function drawPhone(msg = "") {
    st.mode = "phone";
    set(`<form class="exwl-form" id="wl-f" novalidate>${err(msg)}
      <label class="exwl-field"><span>Your phone number</span><input id="wl-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(310) 555-0101" value="${esc(st.phone)}"></label>
      ${trap}<button class="btn exwl-go" id="wl-go" type="submit">Text me a code</button>
      <p class="exwl-fine">${SMS_LINE}</p><p class="exwl-fine">${LEGAL}</p>
      <p class="exwl-alt"><button class="linklike" type="button" id="wl-email">Use email instead</button></p></form>`);
    body.querySelector("#wl-email").onclick = () => { st.phone = val("wl-phone"); drawEmail(); };
    body.querySelector("#wl-f").onsubmit = async (e) => {
      e.preventDefault(); if (st.busy) return;
      st.phone = val("wl-phone");
      if (bot()) return drawDone(null);   // looks like a robot: say nothing useful, send nothing
      const num = e164("+1", st.phone);
      if (!num || !/^\+1[2-9]\d{9}$/.test(num)) { evt("ev:form-error", { error: "phone_digits", field: "wl-phone" }); return drawPhone("Enter a 10-digit US phone number."); }
      busy("wl-go", "Sending your code…");
      try {
        // signed in with an email account (no number yet): add the number to THIS account; otherwise a normal phone code
        st.adding = !!(st.me && !st.me.is_anonymous && !st.me.phone);
        if (st.adding) await Auth.addPhone(num); else await Auth.sendPhoneCode(num);
        st.e164 = num; st.resendAt = Date.now() + 30000; drawCode();
      } catch (x) { st.busy = false; evt("ev:form-error", { error: x?.code || "request_failed" }); drawPhone(say(x)); }
    };
  }

  function drawCode(msg = "") {
    st.busy = false;
    set(`<div class="exwl-form">${err(msg)}<p class="exwl-lead">Enter the 6-digit code we texted to <b>${esc(prettyPhone(st.e164))}</b>.</p>
      ${codeBoxesHtml()}
      <button class="btn exwl-go" id="wl-verify" type="button" disabled>Confirm</button>
      <p class="exwl-alt"><button class="linklike" type="button" id="wl-back">Change number</button><span aria-hidden="true"> · </span><button class="linklike" type="button" id="wl-resend" disabled>Send a new code</button></p></div>`);
    const verify = async (code) => {
      if (st.busy) return; busy("wl-verify", "Checking…");
      try {
        if (st.adding) await Auth.confirmPhoneChange(st.e164, code); else await Auth.verifyPhoneCode(st.e164, code);
        rpc("link_device", { p_device: deviceId }).catch(() => {});
        await join();
      } catch (x) { st.busy = false; evt("ev:form-error", { error: "code", field: "code-in" }); drawCode(x?.code === "otp_expired" || /code/i.test(x?.message || "") ? "That code is wrong or has expired. Try again or send a new code." : say(x)); }
    };
    const ctl = bindCodeBoxes((c) => { body.querySelector("#wl-verify").disabled = false; verify(c); });
    body.querySelector("#code-in").addEventListener("input", (e) => { body.querySelector("#wl-verify").disabled = e.target.value.length !== 6; });
    body.querySelector("#wl-verify").onclick = () => ctl.value().length === 6 && verify(ctl.value());
    body.querySelector("#wl-back").onclick = () => { st.resendAt = 0; drawPhone(); };
    const rs = body.querySelector("#wl-resend");
    st.tick = setInterval(() => { if (!rs.isConnected) return clearInterval(st.tick); const left = Math.ceil((st.resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? `Send a new code in ${left}s` : "Send a new code"; }, 500);
    rs.onclick = async () => {
      rs.disabled = true;
      try { if (st.adding) await Auth.addPhone(st.e164); else await Auth.sendPhoneCode(st.e164); st.resendAt = Date.now() + 30000; ctl.clear(); }
      catch (x) { drawCode(say(x)); }
    };
  }

  async function join() {
    const r = await rpc("waitlist_join_me", { p_city: city, p_marketing: false, p_sms: false, p_device: deviceId, p_src: (window.ebFirstSrc && window.ebFirstSrc("find")) || "find" });
    drawDone(r, true);
  }

  // Signed in on this site with a phone account: one tap, no code (the number is already verified on the account).
  function drawSignedIn(msg = "") {
    const ph = "+" + String(st.me.phone).replace(/^\+/, "");
    set(`<div class="exwl-form">${err(msg)}<p class="exwl-lead">You're signed in as <b>${esc(prettyPhone(ph))}</b>.</p>
      <button class="btn exwl-go" id="wl-go" type="button">Join the waitlist</button><p class="exwl-fine">${LEGAL}</p></div>`);
    body.querySelector("#wl-go").onclick = async () => {
      if (st.busy) return; busy("wl-go", "Joining…");
      try { await join(); } catch (x) { st.busy = false; drawSignedIn(say(x)); }
    };
  }

  function drawEmail(msg = "") {
    st.mode = "email";
    set(`<form class="exwl-form" id="wl-f" novalidate>${err(msg)}
      <div class="exwl-two"><label class="exwl-field"><span>First name</span><input id="wl-first" type="text" autocomplete="given-name" maxlength="30" value="${esc(st.first)}"></label>
      <label class="exwl-field"><span>Email</span><input id="wl-mail" type="email" inputmode="email" autocomplete="email" value="${esc(st.email)}"></label></div>
      <label class="exwl-chk"><input type="checkbox" id="wl-mkt"${st.mkt ? " checked" : ""}><span>${MKT_WORDS}</span></label>
      ${trap}<button class="btn exwl-go" id="wl-go" type="submit">Join the waitlist</button>
      <p class="exwl-note">When Early Bird opens, you'll create your account in the app with this same email.</p>
      <p class="exwl-fine">${LEGAL}</p>
      ${PHONE_ON ? `<p class="exwl-alt"><button class="linklike" type="button" id="wl-phone-back">Use my phone number instead</button></p>` : ""}</form>`);
    if (PHONE_ON) body.querySelector("#wl-phone-back").onclick = () => { st.first = val("wl-first"); st.email = val("wl-mail"); st.mkt = chk("wl-mkt"); drawPhone(); };
    body.querySelector("#wl-f").onsubmit = async (e) => {
      e.preventDefault(); if (st.busy) return;
      st.first = val("wl-first"); st.email = val("wl-mail"); st.mkt = chk("wl-mkt");
      if (bot()) return drawDone(null);
      if (!/^[A-Za-z][A-Za-z' .-]{0,29}$/.test(st.first)) { evt("ev:form-error", { error: "invalid_name", field: "wl-first" }); return drawEmail(ERRS.invalid_name); }
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(st.email)) { evt("ev:form-error", { error: "invalid_email", field: "wl-mail" }); return drawEmail(ERRS.invalid_email); }
      busy("wl-go", "Joining…");
      try {
        const r = await rpc("waitlist_join", { p_first_name: st.first, p_email: st.email, p_city: city, p_marketing: st.mkt, p_sms: false, p_show_name: false, p_device: deviceId, p_src: (window.ebFirstSrc && window.ebFirstSrc("find")) || "find" });
        drawDone(r, false);
      } catch (x) { st.busy = false; evt("ev:form-error", { error: x?.code || "request_failed" }); drawEmail(say(x)); }
    };
  }

  function drawDone(r, viaPhone) {
    st.busy = false;
    if (r) evt("ev:form-submit");   // the server said ok (r is null only for a form a robot filled)
    const pos = r && Number.isFinite(r.position) && r.position >= 500 && !r.test ? r.position : null;   // invite-only-book-05: small places in line never show
    const already = r && r.state === "already";
    const line = viaPhone ? "When Early Bird opens, sign in to the app with this number. It's already your account."
      : "We'll email you when Early Bird opens. Then create your account in the app with this same email.";
    set(`<div class="exwl-done" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg><div>
      <b>${already ? "You're already on the list" : "You're on the list"}</b>
      ${pos ? `<p>You're number ${pos.toLocaleString("en-US")} on the waitlist.</p>` : ""}${r ? `<p>${line}</p>` : ""}</div></div>`);
    root.classList.add("is-done");
  }

  const val = (id) => (body.querySelector("#" + id)?.value || "").trim();
  const chk = (id) => !!body.querySelector("#" + id)?.checked;
  const busy = (id, t) => { st.busy = true; const b = body.querySelector("#" + id); if (b) { b.disabled = true; b.textContent = t; } };
  if (!PHONE_ON) return drawEmail();
  drawPhone();
  // already signed in on this site? (a quiet check; the phone form shows meanwhile)
  if (Auth.session()) Auth.token().then((t) => (t ? Auth.user() : null)).then((me) => {
    if (!me || !body.isConnected || st.busy || st.mode !== "phone" || val("wl-phone")) return;
    st.me = me;
    if (me.phone && !me.is_anonymous) drawSignedIn();
  }).catch(() => {});
}
