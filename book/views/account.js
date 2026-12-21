// Account: sign-in screen, account, AI bookings, Venuu Club, invite (moved as-is from book/app.js). Owner: W4.
import { ApiError, Auth, BOOKING_PARTY_MAX, CFG, CREDIT, DIETS, clampParty, deviceId, friendly, funnel, membershipCall, pay, rpc, store } from "../core.js?v=20261220bls1";
import { IKEY, cap, claimInvite, esc, fmtDate, fmtStamp, go, ic, money, navigate, plainPage, route, setTitle, showPage, showRaw, time12, toast, val, view } from "../app.js?v=20261220bls1";
import { addPasskey, canUsePasskeys, markPasskeyHere, passkeyHere, passkeySignIn, passkeysOn, passkeyWord } from "../passkeys.js?v=20261220bls1";

export async function viewMembership(q = {}) {
  setTitle("Venuu Club");
  const pageHash = location.hash;
  const head = `<div class="gate"><h1 class="display">Venuu Club</h1></div>`;
  const signIn = (next) => `#/signin?next=${encodeURIComponent(next)}`;
  const statusPage = (message, action = "") => plainPage(`${head}<div class="msg info" role="status">${esc(message)}</div>${action}<a class="btn pale" href="#/" style="margin-top:12px">Back to Home</a>`);
  const m = await rpc("membership").catch(() => null);
  if (location.hash !== pageHash) return;
  if (!m) {
    const retry = new URLSearchParams(q);
    if (retry.has("retry")) retry.delete("retry");
    else retry.set("retry", "1");
    const query = retry.toString();
    return statusPage("We couldn't load Venuu Club.",
      `<a class="btn" href="#/membership${query ? "?" + esc(query) : ""}" style="margin-top:12px">Try again</a>`);
  }
  if (!m.enabled) return statusPage("Venuu Club isn't available right now.");
  const usd = (c) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(c / 100);   // "$8.99"
  // a YYYY-MM-DD date (or the date part of a timestamp) is a calendar date: shown as given, not shifted by the local time zone
  const day = (t) => { const ymd = /^\d{4}-\d{2}-\d{2}/.exec(String(t || "")); return (ymd ? new Date(`${ymd[0]}T12:00:00Z`) : new Date(t)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", ...(ymd ? { timeZone: "UTC" } : {}) }); };
  const cur = (m.mine || []).find((x) => x.current);
  if (q.checkout === "done" && !cur) {   // back from Stripe: the webhook confirms within seconds
    if (!Auth.session()) return statusPage("Sign in to check your Venuu Club payment.",
      `<a class="btn" href="${signIn("#/membership?checkout=done")}" style="margin-top:12px">Sign in</a>`);
    plainPage(`${head}<div class="msg info" role="status">Thanks. We're confirming your payment…</div>`);
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      if (location.hash !== pageHash) return;
      const again = await rpc("membership").catch(() => null);
      if (location.hash !== pageHash) return;
      if (again?.mine?.some((plan) => plan.current)) return go("/membership");
    }
    return statusPage("Your payment is still being confirmed.", `<a class="btn" href="#/membership?checkout=done${q.retry ? "" : "&amp;retry=1"}" style="margin-top:12px">Check again</a>`);
  }
  if (cur) {
    const when = cur.renews_at ? `Renews on ${day(cur.renews_at)}.` : cur.ends_at ? `Ends on ${day(cur.ends_at)}.` : "";
    const manage = cur.manage === "web_portal" ? `<button class="btn" id="mb-portal" type="button">Manage or cancel</button>`
      : cur.manage === "app_store" ? `<p class="muted small">You joined in the iPhone app. To manage or cancel, open Settings on your iPhone, tap your name, then Subscriptions.</p>` : "";
    plainPage(`${head}<div class="card"><b>You're a Venuu Club member.</b><p class="muted" style="margin:6px 0 12px">Your booking fee is $0 on every table. ${esc(when)}</p>${manage}<div id="mb-msg"></div></div>
      ${m.duplicate ? `<div class="msg err" role="alert">You have two active Venuu Club plans. Contact <a href="../support.html">support</a> and we'll refund one.</div>` : ""}
      <a class="btn pale" href="#/" style="margin-top:12px">Find a table</a>`);
    document.getElementById("mb-portal")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try { location.href = (await membershipCall("portal")).url; }
      catch (err) { btn.disabled = false; document.getElementById("mb-msg").innerHTML = `<div class="msg err" role="alert">${esc(friendly(err))}</div>`; }
    });
    return;
  }
  // The checkout contract currently sells USD plans. Browser language is not a billing country.
  const plans = (m.plans || []).filter((p) => p.web_available === true && p.currency?.toLowerCase() === "usd" &&
    Number.isSafeInteger(p.web_cents) && p.web_cents > 0 &&
    ((p.plan === "monthly" && p.period === "month") ||
      (p.plan === "yearly" && p.period === "year" && Number.isSafeInteger(p.web_per_month_cents) && p.web_per_month_cents > 0)));
  if (!plans.length) return statusPage("Venuu Club web checkout is currently unavailable.", Auth.session() ? "" :
    `<a class="btn" href="${signIn("#/membership")}" style="margin-top:12px">Sign in to manage your plan</a>`);
  const selected = plans.some((p) => p.plan === q.plan) ? q.plan : plans[0].plan;
  const line = (p) => p.period === "year" ? `${usd(p.web_per_month_cents)} a month, billed yearly (${usd(p.web_cents)})` : `${usd(p.web_cents)} a month`;   // web prices from the server (eb-club, 30 Nov 2026)
  const terms = (p) => `Renews automatically at ${usd(p.web_cents)} every ${p.period} until you cancel. Cancel any time on this page.`;
  // exp-04 (0368): booking credit expires when membership starts and becomes Venuu cash. Same wording as the app, from the
  // server. A server without 0368 (no membership_credit) or a guest with no credit: no box, nothing else changes.
  const credit = null;   // unsub-live-01: live has no api.membership_credit, so no credit box (as when the call failed)
  if (location.hash !== pageHash) return;
  const box = credit?.show_box === true && Number.isSafeInteger(credit.credit_cents) && credit.credit_cents > 0 &&
    typeof credit.box_text === "string" && credit.box_text && Number.isSafeInteger(credit.version) ? credit : null;
  const boxFirst = box ? box.box_text.split(". ")[0] : "";
  const boxRest = box ? box.box_text.slice(boxFirst.length).replace(/^\.\s*/, "") : "";
  plainPage(`${head}<p class="muted">No booking fees on any table.</p>${q.checkout === "cancelled" ? `<div class="msg info" role="status">You weren't charged.</div>` : ""}
    ${q.credit === "changed" ? `<div class="msg info" role="status">Your booking credit changed. Check the amount and tick again.</div>` : ""}
    <form id="mb-form" class="card">
      ${plans.map((p) => `<label style="display:block;padding:10px 0"><input type="radio" name="plan" value="${esc(p.plan)}"${p.plan === selected ? " checked" : ""}> <b>${esc(p.name)}</b> · ${esc(line(p))}<br><span class="muted small">${esc(terms(p))}</span></label>`).join("")}
      ${box ? `<div class="msg info" id="mb-credit" style="display:block;margin:10px 0"><p style="margin:0 0 6px"><b>${esc(boxFirst)}.</b> ${esc(boxRest)}</p>
        <label class="small" style="display:block;margin-top:8px"><input type="checkbox" id="mb-credit-ok"> ${esc(box.tick_text || "I understand my booking credit expires and becomes Venuu cash.")}</label></div>` : ""}
      <label class="small" style="display:block;margin:10px 0"><input type="checkbox" id="mb-ok"> I agree that my Venuu Club subscription renews automatically at the price shown until I cancel, and to the <a href="../terms.html" target="_blank" rel="noopener">Terms</a>.</label>
      <button class="btn" id="mb-join" type="submit" disabled>${Auth.session() ? "Join" : "Sign in to join"}</button>
      ${box ? `<a class="btn pale" href="#/" style="margin-top:8px">${esc(box.use_first_text || "Use my credit on a booking first")}</a>` : ""}
      <div id="mb-msg"></div>
    </form>`);
  const form = document.getElementById("mb-form"), ok = document.getElementById("mb-ok"), join = document.getElementById("mb-join");
  const creditOk = document.getElementById("mb-credit-ok");
  const ready = () => ok.checked && (!box || creditOk?.checked === true);
  let submitting = false;
  ok.addEventListener("change", () => { join.disabled = submitting || !ready(); });
  creditOk?.addEventListener("change", () => { join.disabled = submitting || !ready(); });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const plan = new FormData(form).get("plan");
    if (submitting || !ready() || !plans.some((p) => p.plan === plan)) return;
    const next = `#/membership?plan=${encodeURIComponent(plan)}`;
    if (!Auth.session()) return navigate(signIn(next));
    submitting = true;
    join.disabled = true;
    if (box) {   // record the tick before handing over to Stripe (0368)
      const ack = await rpc("membership_credit_ack", { p_cents: box.credit_cents, p_version: box.version }).catch(() => null);
      if (!form.isConnected) return;
      if (ack?.ok !== true) {
        if (ack?.reason === "stale") return viewMembership({ plan, credit: "changed" });
        submitting = false;
        join.disabled = !ready();
        document.getElementById("mb-msg").innerHTML = `<div class="msg err" role="alert">Couldn't save that. Check your connection and try again.</div>`;
        return;
      }
    }
    try {
      const reply = await membershipCall("checkout", { plan });
      if (form.isConnected) location.href = reply.url;
    } catch (err) {
      if (!form.isConnected) return;
      if (err.code === "not_signed_in") {
        Auth.save(null);
        return navigate(signIn(next));
      }
      if (err.code === "already_member") return viewMembership({});
      submitting = false;
      join.disabled = !ready();
      const unavailable = err.code?.startsWith("plan_has_no_price:") ||
        ["plan_not_found", "membership_off", "stripe_live_not_configured", "stripe_test_not_configured"].includes(err.code);
      const message = unavailable
        ? "Venuu Club web checkout is currently unavailable." : friendly(err);
      document.getElementById("mb-msg").innerHTML = `<div class="msg err" role="alert">${esc(message)}</div>`;
    }
  });
}
export async function viewInvite(raw) {
  setTitle("You're invited");
  const code = String(raw || "").trim();
  const p = await rpc("code_preview", { p_code: code }).catch(() => ({ valid: false }));
  const app = `<a class="btn grey" href="earlybird://r/${encodeURIComponent(code)}">Open in the Early Bird app</a><p class="small muted center">If you have the app on this phone.</p>`;
  if (!p?.valid) {
    store.set(IKEY, null);
    return plainPage(`<div class="gate"><h1 class="display">This invite link isn't valid</h1><p class="muted">Check the link with the friend who sent it. You can still find a table at up to 50% off.</p></div>
      <div class="invite-actions"><a class="btn" href="#/">Find a table</a></div>`);
  }
  store.set(IKEY, p.code || code);
  const head = `<div class="gate"><div class="invite-bird">${ic("bird")}</div><h1 class="display">${esc(p.from_name || "A friend")} invited you</h1>
    <p class="invite-msg">${esc(p.message || "Make your account and book an early table.")}</p>
    <p class="muted">Book a table and get up to 50% off.</p></div>`;
  if (Auth.session()) {
    plainPage(`${head}<p class="loading center">Adding it to your account…</p>`);
    const r = await claimInvite(true);
    const k = r?.ok ? "ok" : "err";
    return plainPage(`${head}${r?.message ? `<div class="msg ${k}" role="status">${esc(r.message)}</div>` : ""}<div class="invite-actions"><a class="btn" href="#/">Find a table</a>${app}</div>`);
  }
  plainPage(`${head}<div class="invite-actions"><a class="btn" href="#/signin?next=${encodeURIComponent("#/")}">Sign up to claim it</a><a class="btn pale" href="#/">Look around first</a>${app}</div>
    <p class="small muted center">It's added when you sign in or create your account on this browser. For new Early Bird accounts.</p>`);
}

/* ───────────────────────────── sign in: phone code (like the app) or email ───────────────────────────── */
export const DIALS = [["🇺🇸", "+1"]];
export function e164(dial, raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (String(raw || "").trim().startsWith("+")) return d.length >= 8 && d.length <= 15 && d.startsWith("1") ? "+" + d : null; // explicit +1 entry
  if (dial === "+1" && d.length === 11 && d[0] === "1") d = d.slice(1);
  d = d.replace(/^0+/, "");
  const full = dial.replace("+", "") + d;
  return d.length >= 7 && full.length <= 15 ? "+" + full : null;
}
export const prettyPhone = (p) => (p ? `+${String(p).replace(/^\+/, "")}`.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "+1 ($1) $2-$3") : "");
// The SMS consent line under a phone number that gets a sign-in code: the same words as the sign-in page (legalSms).
export const SMS_LINE = 'Early Bird texts 1 sign-in code per request. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. By continuing you agree to the <a href="../terms.html" target="_blank" rel="noopener">Terms</a> and <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.';
// Six boxes over one invisible input: typing, paste and the phone's "From Messages" code suggestion (autocomplete=one-time-code) all fill it.
export const codeBoxesHtml = () => `<div class="codebox" id="codebox"><div class="boxes" aria-hidden="true">${"<span></span>".repeat(6)}</div><input id="code-in" class="codein" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="40" aria-label="6-digit code"></div>`;
export function bindCodeBoxes(onFull) {
  const inp = document.getElementById("code-in"), box = document.getElementById("codebox"), spans = [...box.querySelectorAll("span")];
  const render = () => { const v = inp.value; spans.forEach((sp, i) => { sp.textContent = v[i] || ""; sp.classList.toggle("cur", i === Math.min(v.length, 5)); }); };
  inp.addEventListener("input", () => { box.classList.remove("bad"); inp.value = inp.value.replace(/\D/g, "").slice(0, 6); render(); if (inp.value.length === 6) onFull(inp.value); });
  box.addEventListener("click", () => inp.focus());
  render(); inp.focus();
  return { value: () => inp.value, clear() { inp.value = ""; render(); inp.focus(); }, error() { box.classList.add("bad"); }, };
}

export async function viewSignIn(q) {
  const ownerSetup = (q.next || "").startsWith("#/biz");
  // like-app-08c: opened straight from a link or a reload, the restaurant sign-in still gets the set-up look (biz.js isn't loaded yet on #/signin)
  if (ownerSetup) import(new URL("../biz/biz.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => m.setupMode(true)).catch(() => {});
  // An existing restaurant's own pages (Billing from the app's More, a deal, a tab) sign in; only a new listing creates an account.
  const ownerSignIn = q.next === "#/biz" || /^#\/biz\/(v|deal)\//.test(q.next || "");
  // Billing from the app's More opens in Apple's in-app browser, signed out (sub-PM, 30 Nov 2026): say what it is, email first.
  const billingLink = /^#\/biz\/v\/[^?]+\?(?:.*&)?tab=billing(?:&|$)/.test(q.next || "");
  const ownerTitle = billingLink ? "Sign in to see your billing" : ownerSignIn ? "Sign in to manage your restaurant" : "Set up your account";   // like-app-04 (owner 17 Dec: "set up your account before setting up a restaurant … this account is actually for you")
  // H2: "Create your restaurant account" means create: the email form opens on Create account, with Sign in second.
  const ownerCreate = ownerSetup && !ownerSignIn && !billingLink;
  const previewCode = CFG.env !== "production" && q.preview === "code";
  setTitle(ownerSetup ? ownerTitle : "Sign in");
  funnel("signin_shown");
  const next = q.next || "#/";
  const toLinked = /^#\/(r|book|booking)\b/.test(next);
  const done = async () => {
    rpc("link_device", { p_device: deviceId }).catch(() => {}); // moves anything made on this browser to the account
    if (location.search) history.replaceState(null, "", location.pathname);
    if (passkeysOn() && !next.startsWith("#/book?")) { const shown = await accountSafe({ owner: ownerSetup, then: () => navigate(next.startsWith("#") ? next : "#/") }).catch(() => false); if (shown) return; }
    navigate(next.startsWith("#") ? next : "#/");
  };
  if (Auth.session() && (await Auth.token())) return done();
  const st = { method: q.mode === "up" || billingLink ? "email" : "phone", mode: q.mode === "up" || (ownerCreate && q.mode !== "in") ? "up" : "in", step: 0, dial: "+1", phone: "", e164: "", email: "", first: "", last: "", resendAt: 0, busy: false };
  // sm-join-form (3 Dec 2026): someone who just used the Santa Monica page's Join form gets their details filled in here.
  if (ownerCreate) { try { const j = JSON.parse(localStorage.getItem("eb.biz.join") || "null"); if (j && j.id) {
    const parts = String(j.name || "").trim().split(/\s+/); st.phone = j.phone || ""; st.email = j.email || ""; st.first = parts.shift() || ""; st.last = parts.join(" ");
  } } catch { /* private browser */ } }
  let tick = null;
  view.cleanup = () => clearInterval(tick);
  const booking = next.startsWith("#/book?");   // the last step of a booking: the table is already held
  const head = () => `${booking ? '<p class="eyebrow">Last step</p>' : ""}<h1>${ownerSetup ? (st.mode === "up" && !billingLink ? "Set up your account" : ownerCreate && st.mode === "in" ? "Sign in to manage your restaurant" : ownerTitle) : booking ? "Sign in to book" : toLinked ? "Sign in to book your table" : "Sign in or sign up"}</h1>
    <p class="muted ac-lead">${booking ? "Your table is held. " : ""}${ownerSetup && st.method === "phone" ? "Then you'll add your restaurant." : st.method === "phone" ? "We'll text you a code. New here? An account is made for you. One account for your bookings and credit." : st.mode === "in" ? "Use the email and password you use in the Early Bird app." : "Create a free account. It works in the Early Bird app too."}</p>${booking ? `<p class="small" style="margin:8px 0 0"><a class="link" href="${esc(next)}">‹ Back to your booking</a></p>` : ""}`;
  const legal = `<p class="fine" style="margin:12px 0 0">By continuing you accept the <a href="../terms.html" target="_blank" rel="noopener">Terms</a> and <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>`;
  // phone sign-in only (Twilio toll-free verification, 23 Nov 2026): the SMS consent line (owner: minimum wording, 23 Nov)
  const legalSms = `<p class="fine" style="margin:12px 0 0">Early Bird texts 1 sign-in code per request. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. By continuing you agree to the <a href="../terms.html" target="_blank" rel="noopener">Terms</a> and <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>`;
  // restaurant-signin-02 (owner, 6 Dec 2026: "look professional"): on a computer the restaurant sign-in sits beside a quiet photo panel
  const ownerSide = `<aside class="ac-side"><div class="ac-side-in"><p class="ac-side-eb">Early Bird for restaurants</p><p class="ac-side-h">Your offers, bookings and billing, in one place.</p></div></aside>`;
  // signin-about-01 (owner 21 Dec 2026: restaurants stay on the web, "but plug the app"): one line under the sign-in form
  const ownerApp = ownerSetup && !billingLink ? `<p class="ac-note">Run your restaurant from the app too. <a class="linklike" href="https://apps.apple.com/app/eat-early-bird/id6837489878" rel="noopener" data-ev="get-app">Get the app</a></p>` : "";
  const frame = (inner) => { if (ownerSetup) { showPage(inner + (st.step ? "" : ownerApp), { size: "ac-owner" }); document.querySelector(".owner-shell.ac-owner")?.insertAdjacentHTML("afterbegin", ownerSide);
    // like-app-03: the set-up screens' top bar (back + title in one row), as on Find and the questions
    document.querySelector(".owner-shell.ac-owner .owner-content")?.insertAdjacentHTML("afterbegin", `<div class="ebs-bar ac-ebs"><a class="ebs-back" href="/restaurants/" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><p class="ebs-title">Your restaurant</p></div>`); return; } ensureCss(); showRaw(`<div class="ac-page ac-one"><div class="ac-main">${inner}</div></div>`); };
  const msgHtml = (m, k) => (m ? `<div class="notice ${(k || "err") === "err" ? "gold" : ""} ac-msg" role="alert">${esc(m)}</div>` : "");
  // "Sign in with Face ID" (account-safe-01): only where this device can do it and the switch is on
  const pkOk = await canUsePasskeys(), pkWord = passkeyWord();
  const pkHtml = () => (pkOk ? `<div class="ac-pk"><button class="btn line lg" id="pk-go" type="button">Sign in with ${esc(pkWord)}</button><p class="fine" style="margin:8px 0 0;text-align:center">or</p></div>` : "");
  const bindPk = (redraw) => { const b = document.getElementById("pk-go"); if (!b) return;
    b.onclick = async () => { b.disabled = true; b.textContent = "One moment…"; try { await passkeySignIn(); await done(); } catch (e) { redraw(e.message || "That didn't work. Try again."); } }; };

  function drawPhone(msg = "", kind = "err") {
    st.method = "phone"; st.step = 0;
    frame(`${head()}${msgHtml(msg, kind)}${pkHtml()}
      <div class="panel ac-form"><form id="pf" novalidate>
        <label class="field"><span${ownerSetup ? ' class="ebs-sr"' : ""}>${ownerSetup ? "Mobile number" : "Phone number"}</span><input id="p-num" type="tel" inputmode="tel" autocomplete="tel" placeholder="${ownerSetup ? "Mobile number" : "(310) 555-0101 or +1"}" value="${esc(st.phone)}"></label>
        ${ownerSetup ? `<p class="ac-note ebs-email"><button class="linklike" type="button" id="use-email">Use email instead</button></p>` : ""}<!-- resto-preview-29 -->
        <button class="btn lg" id="p-go" type="submit">${ownerSetup ? "Continue with your number" : "Next"}</button>
        ${legalSms}</form></div>
      ${ownerSetup ? "" : `<p class="ac-note"><button class="linklike" type="button" id="use-email">Use email and password instead</button></p>`}`);
    document.getElementById("use-email").onclick = () => { st.method = "email"; drawEmail(); };
    bindPk((m) => drawPhone(m));
    document.getElementById("pf").onsubmit = async (e) => {
      e.preventDefault();
      st.phone = val("p-num");
      const num = e164(st.dial, st.phone);
      if (!num) return drawPhone("Check your phone number and try again.");
      const btn = document.getElementById("p-go"); btn.disabled = true; btn.textContent = "Sending…";
      try { await Auth.sendPhoneCode(num); st.e164 = num; drawCode(); }
      catch (err) { drawPhone(err.message); }
    };
  }
  function drawCode(msg = "", kind = "err") {
    st.step = 1; st.resendAt = st.resendAt > Date.now() ? st.resendAt : Date.now() + 30000;
    frame(`<h1 id="v-h1">${msg ? "That code didn't work" : "Enter the code"}</h1><p class="muted ac-lead">We texted a 6-digit code to ${esc(prettyPhone(st.e164))}.</p>
      <div class="panel ac-form">${msgHtml(msg, kind)}${codeBoxesHtml()}
        <button class="btn lg" id="v-go" type="button" style="margin-top:18px" disabled>Verify</button>
        <div class="btnrow ac-gap"><button class="btn line sm" id="v-back" type="button">Back</button><button class="btn line sm" id="v-resend" type="button" disabled>Send me a new code</button></div></div>`);
    const verify = async (code) => {
      if (st.busy) return; st.busy = true;
      const go = document.getElementById("v-go"); go.disabled = true; go.textContent = "Checking…";
      try { await Auth.verifyPhoneCode(st.e164, code); await done(); }
      catch (err) { st.busy = false; ctl.error(); ctl.clear(); go.textContent = "Verify"; go.disabled = true; const m = document.querySelector(".ac-msg"); if (m) m.remove(); document.getElementById("v-h1").textContent = "That code didn't work"; document.getElementById("codebox").insertAdjacentHTML("beforebegin", msgHtml(err.message)); }
    };
    const ctl = bindCodeBoxes((c) => { document.getElementById("v-go").disabled = false; verify(c); });
    document.getElementById("code-in").addEventListener("input", (e) => { document.getElementById("v-go").disabled = e.target.value.length !== 6; });
    document.getElementById("v-go").onclick = () => ctl.value().length === 6 && verify(ctl.value());
    document.getElementById("v-back").onclick = () => { st.resendAt = 0; drawPhone(); };
    const rs = document.getElementById("v-resend");
    clearInterval(tick);
    tick = setInterval(() => { const left = Math.ceil((st.resendAt - Date.now()) / 1000); if (!rs.isConnected) return clearInterval(tick); rs.disabled = left > 0; rs.textContent = left > 0 ? `Resend in ${left}s` : "Send me a new code"; }, 500);
    rs.onclick = async () => { rs.disabled = true; try { await Auth.sendPhoneCode(st.e164); st.resendAt = Date.now() + 30000; ctl.clear(); } catch (err) { drawCode(err.message); } };
  }
  function drawEmail(msg = "", kind = "err") {
    st.method = "email";
    frame(`${head()}${msgHtml(msg, kind)}${st.mode === "in" ? pkHtml() : ""}
      <div class="panel ac-form"><form id="af" novalidate>
        ${st.mode === "up" ? `<label class="field"><span>First name</span><input id="a-first" type="text" autocomplete="given-name" value="${esc(st.first)}" required></label><label class="field"><span>Last name</span><input id="a-last" type="text" autocomplete="family-name" value="${esc(st.last)}" required></label>` : ""}
        <label class="field"><span>Email</span><input id="a-email" type="email" autocomplete="email" inputmode="email" value="${esc(st.email)}" required></label>
        <label class="field"><span>Password</span><input id="a-pw" type="password" autocomplete="${st.mode === "in" ? "current-password" : "new-password"}" minlength="8" required></label>
        <button class="btn lg" id="a-go" type="submit">${st.mode === "in" ? "Sign in" : "Create account"}</button>
        ${st.mode === "in" ? `<p class="small" style="margin:14px 0 0"><button class="linklike" type="button" id="a-forgot">Forgot password?</button></p>` : legal}
      </form></div>
      <p class="ac-note">${st.mode === "in" ? `New to Early Bird? <button class="linklike" type="button" id="a-swap">Create an account</button>` : `Already have an account? <button class="linklike" type="button" id="a-swap">Sign in</button>`}<br><button class="linklike" type="button" id="use-phone" style="margin-top:10px">Use my phone number instead</button></p>`);
    document.getElementById("use-phone").onclick = () => drawPhone();
    bindPk((m) => drawEmail(m));
    document.getElementById("a-swap").onclick = () => { st.mode = st.mode === "in" ? "up" : "in"; drawEmail(); };
    const forgot = document.getElementById("a-forgot");
    if (forgot) forgot.onclick = async () => {
      const email = (st.email = val("a-email"));
      if (!/^\S+@\S+\.\S+$/.test(email)) return drawEmail("Type your email above first, then tap Forgot password.");
      try { await Auth.reset(email); drawEmail("Check your email for a link to set a new password.", "ok"); } catch (e) { drawEmail(e.message); }
    };
    document.getElementById("af").onsubmit = async (e) => {
      e.preventDefault();
      const email = (st.email = val("a-email")), pw = document.getElementById("a-pw").value;
      st.first = val("a-first"); st.last = val("a-last");
      if (!/^\S+@\S+\.\S+$/.test(email)) return drawEmail("Check your email address and try again.");
      if (st.mode === "in" && !pw) return drawEmail("Type your password.");
      if (st.mode !== "in" && pw.length < 8) return drawEmail("Choose a longer password (8+ characters).");   // sign-up only; on sign-in the server says if it is wrong
      const btn = document.getElementById("a-go"); btn.disabled = true; btn.textContent = "One moment…";
      try {
        if (st.mode === "in") await Auth.signIn(email, pw);
        else { if (!st.first) { btn.disabled = false; return drawEmail("Please add your first name."); } await Auth.signUp(email, pw, st.first, st.last, next); }
        // resto-preview-15 (owner 18 Dec: "i want just the pill thing and then in"): restaurant sign-up shows a short pill and goes in
        if (ownerSetup && st.mode !== "in") toast("Account made. You're in.");
        await done();
      } catch (err) {
        // resto-preview-15: if the email still has to be confirmed, a pill instead of the grey box
        // resto-preview-21 (owner 18 Dec: "The email confirmation has a pin, why can we not just do a pin entry on the page?"):
        // the confirm email carries a 6-digit code as well as the link; the page asks for the code, the link still works
        if (err.code === "confirm_email") return drawEmailCode();
        drawEmail(err.message, "err");
      }
    };
  }
  // resto-preview-21: the code from the confirm email, typed here (Auth verify, type email; older servers: signup). Same six
  // boxes as the texted code. Resend: Auth resend, type signup, every 60 s.
  function drawEmailCode(msg = "") {
    st.step = 2; st.busy = false; st.resendAt = st.resendAt > Date.now() ? st.resendAt : Date.now() + 60000;
    frame(`<h1 id="v-h1">${msg ? "That code didn't work" : "Check your email"}</h1><p class="muted ac-lead">We sent a 6-digit code to <b>${esc(st.email)}</b>. Type it here, or tap the link in the email.</p>
      <div class="panel ac-form">${msgHtml(msg, "err")}${codeBoxesHtml()}
        <button class="btn lg" id="v-go" type="button" style="margin-top:18px" disabled>Verify</button>
        <div class="btnrow ac-gap"><button class="btn line sm" id="v-back" type="button">Back</button><button class="btn line sm" id="v-resend" type="button" disabled>Send me a new code</button></div></div>`);
    const email = st.email.toLowerCase();
    const verify = async (code) => {
      if (st.busy) return; st.busy = true;
      const go = document.getElementById("v-go"); go.disabled = true; go.textContent = "Checking…";
      let j = null;
      try { j = await Auth.call("verify", { type: "email", email, token: code }); }
      catch (e1) { try { j = await Auth.call("verify", { type: "signup", email, token: code }); } catch (e2) { j = null; } }
      if (j?.access_token) { Auth.save(j); funnel("email_confirmed_code"); if (ownerSetup) toast("Account made. You're in."); return done(); }
      st.busy = false; ctl.error(); ctl.clear(); go.textContent = "Verify"; go.disabled = true;
      document.getElementById("v-h1").textContent = "That code didn't work";
      const m = document.querySelector(".ac-msg"); if (m) m.remove();
      document.querySelector(".ac-form")?.insertAdjacentHTML("afterbegin", msgHtml("That code is wrong or has expired. Check the newest email, or send a new code.", "err"));
    };
    const ctl = bindCodeBoxes((c) => { document.getElementById("v-go").disabled = false; verify(c); });
    document.getElementById("code-in").addEventListener("input", (e) => { document.getElementById("v-go").disabled = e.target.value.length !== 6; });
    document.getElementById("v-go").onclick = () => ctl.value().length === 6 && verify(ctl.value());
    document.getElementById("v-back").onclick = () => { st.resendAt = 0; drawEmail(); };
    const rs = document.getElementById("v-resend");
    clearInterval(tick);
    tick = setInterval(() => { const left = Math.ceil((st.resendAt - Date.now()) / 1000); if (!rs.isConnected) return clearInterval(tick); rs.disabled = left > 0; rs.textContent = left > 0 ? `Resend in ${left}s` : "Send me a new code"; }, 500);
    rs.onclick = async () => { rs.disabled = true; try { await Auth.call("resend", { type: "signup", email }); st.resendAt = Date.now() + 60000; ctl.clear(); toast("New code sent."); } catch (err) { drawEmailCode(err.message); } };
  }
  if (previewCode) { st.e164 = "+15555550123"; drawCode(); }
  else if (st.method === "email") drawEmail(q.reset ? "Your password was changed. Sign in with it." : "", "ok");
  else drawPhone(q.reset ? "Your password was changed. Sign in with it." : "", "ok");
}

/* ───────────────────────────── keep your account safe (account-safe-01) ───────────────────────────── */
// Once after sign-in (the app's AccountSafe.swift, same words): add an email (a 6-digit code confirms it) and "Use Face ID
// next time". Shown when the account has no email, or this device can make a passkey and hasn't. "Not now" is kept on this
// browser; a restaurant owner without an email can't skip it (sign-in help and bills go there). Returns true if it showed.
async function accountSafe({ owner, then }) {
  const u = await Auth.user().catch(() => null); if (!u || !u.id) return false;
  const NOT_NOW = `eb.safe.notnow.${u.id}`; let notNow = false; try { notNow = localStorage.getItem(NOT_NOW) === "1"; } catch { /* private mode */ }
  const pkOk = await canUsePasskeys(), word = passkeyWord();
  const st = { email: u.email || "", emailDone: !!u.email, pkDone: !pkOk || passkeyHere(u.id), step: "list", newEmail: "", msg: "", kind: "err", busy: false };
  const required = owner && !st.emailDone;
  if (st.emailDone && st.pkDone) return false;
  if (notNow && !required) return false;
  setTitle("Keep your account safe");
  const draw = () => {
    const m = st.msg ? `<div class="notice ${st.kind === "err" ? "gold" : ""} ac-msg" role="alert">${esc(st.msg)}</div>` : "";
    const emailRow = st.emailDone ? `<div class="safe-row done">✓ <b>${esc(st.email)}</b></div>`
      : st.step === "email" ? `<form id="sf-e" class="safe-row" novalidate><label class="field"><span>Your email</span><input id="sf-email" type="email" autocomplete="email" inputmode="email" value="${esc(st.newEmail)}"></label><button class="btn lg" type="submit">Send me a code</button></form>`
      : st.step === "code" ? `<form id="sf-c" class="safe-row" novalidate><p>We sent a 6-digit code to <b>${esc(st.newEmail)}</b>.</p><label class="field"><span>The 6-digit code</span><input id="sf-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label><button class="btn lg" type="submit">Confirm my email</button></form>`
      : `<button class="safe-row btn line" type="button" id="sf-add-email"><b>Add an email</b><span class="small muted">${required ? "Needed for your restaurant: sign-in help and bills go here" : "A second way in. We send a 6-digit code to confirm it."}</span></button>`;
    const pkRow = !pkOk ? "" : st.pkDone ? `<div class="safe-row done">✓ <b>${esc(word === "a passkey" ? "Passkey" : word)} sign-in is on</b></div>`
      : `<button class="safe-row btn line" type="button" id="sf-add-pk"${st.busy ? " disabled" : ""}><b>${st.busy ? "Adding…" : `Use ${esc(word)} next time`}</b><span class="small muted">Sign in with a look next time, without waiting for a text.</span></button>`;
    showRaw(`<div class="ac-page ac-one"><div class="ac-main"><h1>Keep your account safe</h1>
      <p class="muted ac-lead">Two quick things so you can always get back in, even on a new phone or when a text doesn't come.</p>${m}
      <div class="panel ac-form safe">${emailRow}${pkRow}</div>
      <div class="btnrow ac-gap"><button class="btn lg" id="sf-done" type="button"${required && !st.emailDone ? " disabled" : ""}>Done</button>${required && !st.emailDone ? "" : '<button class="btn line" id="sf-later" type="button">Not now</button>'}</div></div></div>`);
    const say = (msg, kind = "err") => { st.msg = msg; st.kind = kind; draw(); };
    const ae = document.getElementById("sf-add-email"); if (ae) ae.onclick = () => { st.step = "email"; st.msg = ""; draw(); document.getElementById("sf-email")?.focus(); };
    const fe = document.getElementById("sf-e"); if (fe) fe.onsubmit = async (e) => { e.preventDefault(); st.newEmail = val("sf-email").toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(st.newEmail)) return say("Check your email address and try again.");
      try { await Auth.call("user", { email: st.newEmail }, { method: "PUT", token: await Auth.token() }); st.step = "code"; say("", "ok"); document.getElementById("sf-code")?.focus(); }
      catch (err) { say(/already|exists|in use/i.test(err.message || "") ? "That email is already on another account. Use another, or sign in with it." : err.message || "That didn't work. Try again."); } };
    const fc = document.getElementById("sf-c"); if (fc) fc.onsubmit = async (e) => { e.preventDefault(); const code = val("sf-code").replace(/\s+/g, "");
      if (!/^\d{6}$/.test(code)) return say("Type the 6-digit code.");
      try { const j = await Auth.call("verify", { type: "email_change", email: st.newEmail, token: code }); if (j.access_token) Auth.save(j); st.emailDone = true; st.email = st.newEmail; st.step = "list"; say("Your email is added.", "ok"); }
      catch { say("That code didn't work. It may be mistyped or too old."); } };
    const ap = document.getElementById("sf-add-pk"); if (ap) ap.onclick = async () => { st.busy = true; st.msg = ""; draw();
      try { await addPasskey(); markPasskeyHere(u.id); st.pkDone = true; st.busy = false; say(`${word === "a passkey" ? "Passkey" : word} sign-in is on.`, "ok"); }
      catch (err) { st.busy = false; say(err.message || "That didn't work. Try again."); } };
    const dn = document.getElementById("sf-done"); if (dn) dn.onclick = () => then();
    const lt = document.getElementById("sf-later"); if (lt) lt.onclick = () => { try { localStorage.setItem(NOT_NOW, "1"); } catch { /* private mode */ } then(); };
  };
  ensureCss(); draw();
  return true;
}

/* ───────────────────────────── account frame ───────────────────────────── */
export const ensureCss = () => {
  if (document.getElementById("css-account")) return;
  const l = document.createElement("link"); l.id = "css-account"; l.rel = "stylesheet"; l.href = "/assets/css/account.css?v=20261220bls1"; document.head.appendChild(l);
};
const NAV = [["profile", "#/account", "Profile"], ["saved", "#/account/saved", "Saved"], ["credit", "#/account/credit", `${CREDIT}`],
  ["invite", "#/account/invite", "Invite friends"], ["notifications", "#/account/notifications", "Notifications"], ["bookings", "#/bookings", "My bookings"], ["help", "../support.html", "Help"]];
// The name in the menu header belongs to one signed-in user: kept with that user's id, shown only while the same user is
// signed in (web-n55-01: after a sign-out and another sign-in in the same tab, My bookings showed the last person's email).
// Whole dollars without ".00" in the invite words (web-n55-01: "$10 off", "$5 of Early Bird credit").
const dollars = (c) => (Number(c) % 100 === 0 ? `$${Number(c) / 100}` : money(c));
let who = "", whoUid = "";
const uidNow = () => Auth.session()?.user?.id || "";
const setWho = (v) => { who = v; whoUid = uidNow(); };
const whoNow = () => { const u = Auth.session()?.user; if (!u) return ""; return (u.id === whoUid && who) || u.email || prettyPhone(u.phone || "") || ""; };
// The account screens: the side menu + one column (the mock-ups' layout).
// Owner, 30 Nov 2026: "when u click to bookings u cant get back to the profile stuf easily". The same account menu is on
// every signed-in account screen (My bookings, a booking, AI bookings, change email, delete too), so Profile is one tap away.
export const acNav = (on) => `<nav class="ac-nav" aria-label="Your account"><p class="eyebrow">${esc(whoNow() || "Your account")}</p>${NAV.map(([k, h, l]) => `<a href="${h}"${k === on ? ' class="on" aria-current="page"' : ""}>${esc(l)}</a>`).join("")}<a class="ac-out" href="#" id="ac-out">Sign out</a></nav>`;
export const bindAcNav = () => { const out = document.getElementById("ac-out"); if (out) out.onclick = async (e) => { e.preventDefault(); setWho(""); whoUid = ""; await Auth.signOut(); navigate("#/"); }; };
const acPage = (on, inner, one = false) => {
  ensureCss();
  const nav = !one || Auth.session();   // a one-column screen still gets the menu while signed in (not after "account deleted")
  showRaw(`<div class="ac-page${nav ? "" : " ac-one"}">${nav ? acNav(on) : ""}<div class="ac-main">${inner}</div></div>`);
  bindAcNav();
};
const note = (m, k = "err") => `<div class="notice ${k === "err" ? "gold" : ""} ac-msg" role="alert">${esc(m)}</div>`;
const fmtDay = (iso) => { try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }); } catch { return ""; } };

/* ───────────────────────────── profile ───────────────────────────── */
// "Email me Early Bird news and offers" (0298), the Settings switch: on/off is the diner's latest answer, sent with source
// "settings". Hidden if the server doesn't answer.
export function drawNewsCard() {
  const card = document.getElementById("news-card"); if (!card) return;
  rpc("email_consent", {}).then((ec) => {
    if (!ec) return;
    card.innerHTML = `<h2>Emails</h2><div class="ac-list"><label class="ac-switch"><div><b>Email me Early Bird news and offers</b>${ec.has_email ? "" : '<span class="muted small">Add your email to get them.</span>'}</div><span class="toggle"><input type="checkbox" id="news-sw" ${ec.on ? "checked" : ""}></span></label></div>`;
    card.hidden = false;
    const sw = document.getElementById("news-sw");
    sw.onchange = async () => {
      sw.disabled = true;
      try { const r = await rpc("set_email_consent", { p_on: sw.checked, p_source: "settings" }); sw.checked = !!r?.on; toast(sw.checked ? "You'll get Early Bird news and offers by email." : "No more Early Bird news and offers by email."); }
      catch (e) { sw.checked = !sw.checked; toast(friendly(e)); }
      sw.disabled = false;
    };
  }).catch(() => {});
}
// What every restaurant you book sees on the booking step (0299): saved diet, allergies and considerations. Edit or clear
// here (set_booking_defaults: each key sent replaces what's saved; empty clears it; `note` works before and after 0310).
export function drawPrefsCard() {
  const card = document.getElementById("prefs-card"); if (!card) return;
  rpc("booking_defaults", {}).then((bd) => {
    if (!bd) return;
    const diet = bd.dietary || [], noteTxt = bd.considerations ?? bd.note ?? "";
    card.innerHTML = `<h2>Booking defaults</h2><div class="panel ac-form"><p class="muted">Filled in on every booking, where you can change it for that booking.</p>
      <form id="prefs-f" novalidate>
        <fieldset class="ac-prefs"><legend>Dietary needs</legend>${DIETS.map(([k, l]) => `<label><input type="checkbox" name="pf-diet" value="${k}" ${diet.includes(k) ? "checked" : ""}><span>${l}</span></label>`).join("")}</fieldset>
        <label class="field"><span>Allergies</span><input id="pf-all" type="text" maxlength="120" value="${esc(bd.allergies || "")}" placeholder="e.g. peanuts, shellfish"></label>
        <label class="field"><span>Special considerations</span><input id="pf-note" type="text" maxlength="120" value="${esc(noteTxt)}" placeholder="A quiet table, a high chair…"></label>
        <div class="btnrow ac-gap"><button class="btn sm" type="submit">Save</button><button class="btn line sm" type="button" id="pf-clear">Clear all</button></div></form></div>`;
    card.hidden = false;
    const save = async (vals) => {
      try { await rpc("set_booking_defaults", { p_defaults: vals }); toast("Saved."); drawPrefsCard(); }
      catch (e) { toast(friendly(e)); }
    };
    document.getElementById("prefs-f").onsubmit = (e) => {
      e.preventDefault();
      const t = (id) => document.getElementById(id).value.trim().slice(0, 120);
      save({ dietary: [...document.querySelectorAll('input[name="pf-diet"]:checked')].map((x) => x.value), allergies: t("pf-all"), note: t("pf-note") });
    };
    document.getElementById("pf-clear").onclick = () => save({ dietary: [], allergies: "", note: "" });
  }).catch(() => {});
}
export async function viewAccount() {
  setTitle("Profile");
  const [p, cr, au, ps] = await Promise.all([rpc("profile"), rpc("my_credit", { p_device: deviceId }).catch(() => null), Auth.user(), rpc("my_passes", { p_device: deviceId }).catch(() => null)]);
  const passes = (ps?.passes || []).filter((x) => x.status === "available");
  const email = au?.email || "", phone = au?.phone || "", pendingEmail = au?.new_email || "";
  setWho([p.first_name, p.last_name].filter(Boolean).join(" ") || email || prettyPhone(phone) || "");
  const passCard = passes.length ? `<section class="ac-sec"><h2>Free booking fees</h2><div class="ac-list">${passes.map((x) => `<div><div class="ac-rowtop"><b>${esc(x.title)}</b><b>Up to ${money(x.cap_cents)}</b></div>${x.expires_at ? `<span class="muted small">Use by ${esc(fmtStamp(x.expires_at))}</span>` : ""}</div>`).join("")}</div>
    <p class="fine" style="margin-top:8px">Taken off your next booking fee automatically, before any credit.</p></section>` : "";
  const codeCard = `<section class="ac-sec"><h2>Have a code?</h2><div class="panel ac-form"><form id="codef" novalidate><label class="field"><span>Code or invite link</span><input id="code-in" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code or invite link"></label><button class="btn sm" type="submit">Apply</button></form><div id="code-msg"></div></div></section>`;
  const sign = `<section class="ac-sec"><h2>Sign-in</h2><dl class="kv ac-kv"><dt>Phone</dt><dd>${phone ? esc(prettyPhone(phone)) : '<span class="muted">Not added</span>'}</dd>
      <dt>Email</dt><dd>${email ? esc(email) : pendingEmail ? `<span class="muted">Waiting for you to confirm ${esc(pendingEmail)}</span>` : '<span class="muted">Not added</span>'}</dd></dl>
    <p class="muted ac-gap">${!email ? "Add an email and a password to sign in with them too, in the app or on the website. It stays the same account, with the same bookings and balance." : !phone ? "Add your phone number to sign in with a texted code too. It stays the same account." : "You can sign in either way. It is the same account."}</p>
    <div id="link-area" class="ac-gap">${!email && !pendingEmail ? '<button class="btn line sm" id="add-email" type="button">Add email and password</button>' : !phone ? '<button class="btn line sm" id="add-phone" type="button">Add phone number</button>' : ""}${email && window.EB_FEATURES?.emailChange ? '<div class="btnrow"><a class="btn line sm" href="#/account/email">Change my email</a></div>' : ""}</div></section>`;
  acPage("profile", `<h1>Profile</h1>
    <section class="ac-sec"><h2>You</h2><div class="panel ac-form"><form id="namef" novalidate>
      <label class="field"><span>First name</span><input id="nm-first" autocomplete="given-name" maxlength="60" value="${esc(p.first_name || "")}"></label>
      <label class="field"><span>Last name</span><input id="nm-last" autocomplete="family-name" maxlength="60" value="${esc(p.last_name || "")}"></label>
      <button class="btn sm" type="submit">Save</button></form></div></section>
    <section class="ac-sec" id="prefs-card" hidden></section>
    ${sign}
    ${cr ? `<section class="ac-sec"><h2>${esc(CREDIT)}</h2><p class="bk-bal">${money(cr.balance_cents)}</p>${cr.pending_cents ? `<p class="muted small">${money(cr.pending_cents)} pending (available after your visit)</p>` : ""}
      <p class="muted">Credit from a cancellation is used first on your next booking fee. Credit you earn is used only when it covers a whole booking fee. It's for booking fees only and has no cash value. <a class="link" href="../credit-terms.html">${esc(CREDIT)} terms</a></p>
      <div class="btnrow ac-gap"><a class="btn line sm" href="#/account/credit">See history</a></div></section>` : `<section class="ac-sec"><h2>${esc(CREDIT)}</h2><p class="muted">We couldn't load your balance. <a class="link" href="#/account/credit">Try again</a></p></section>`}
    ${passCard}${codeCard}
    <section class="ac-sec" id="news-card" hidden></section>
    <section class="ac-sec"><h2>More</h2><div class="ac-links">
      <a href="#/account/saved"><b>Saved</b><span class="muted small">Places and dishes you hearted</span></a>
      <a href="#/account/invite"><b>Invite friends</b><span class="muted small">Get credit when they book</span></a>
      <a href="#/account/notifications"><b>Notifications</b><span class="muted small">What we tell you, and when</span></a>
      ${"" /* simp-web-book-02 (simp-48): no AI bookings row */}
      <a href="../support.html"><b>Help</b><span class="muted small">Answers, and how to reach us</span></a></div></section>
    <section class="ac-sec"><h2>Account</h2><div class="btnrow"><button class="btn line sm" id="so" type="button">Sign out</button><a class="btn line sm" href="#/account/delete">Delete my account</a></div></section>`);
  document.getElementById("so").onclick = async () => { await Auth.signOut(); navigate("#/"); };
  document.getElementById("namef").onsubmit = async (e) => {
    e.preventDefault();
    // settings-qa: a first name is needed (a blank one saved and showed "Saved."); one tap, one save.
    const first = val("nm-first").trim(), last = val("nm-last").trim(), b = e.submitter || e.target.querySelector("button");
    if (!first) { toast("Type your first name."); return; }
    if (b) b.disabled = true;
    try { await rpc("save_profile", { p_first: first, p_last: last }); toast("Saved."); }
    catch (err) { toast(friendly(err)); }
    finally { if (b) b.disabled = false; }
  };
  drawNewsCard();
  drawPrefsCard();
  rpc("ai_booking_status").then((a) => { const el = document.getElementById("ai-state"); if (el && a) el.textContent = a.enabled ? `On · ${a.card ? `${cap(a.card.brand || "card")} •• ${a.card.last4}` : "no card"}` : "Off"; }).catch(() => {});
  document.getElementById("codef").onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById("code-in"), out = document.getElementById("code-msg"), btn = e.target.querySelector("button");
    const code = inp.value.trim();
    if (!code) { out.innerHTML = note("Type or paste your code."); inp.focus(); return; }
    btn.disabled = true;
    try {
      const r = await rpc("redeem_code", { p_code: code, p_device: deviceId });
      if (r.ok) { toast(r.message || "Code added."); return route(); }
      out.innerHTML = note(r.message || "That code didn't work.");
    } catch (err) { out.innerHTML = note(friendly(err)); }
    btn.disabled = false;
  };
  const area = document.getElementById("link-area");
  const ae = document.getElementById("add-email");
  if (ae) ae.onclick = () => {
    area.innerHTML = `<div class="panel ac-form"><form id="ef" novalidate><label class="field"><span>Email</span><input id="l-email" type="email" autocomplete="email" inputmode="email" required></label>
      <label class="field"><span>Password</span><input id="l-pw" type="password" autocomplete="new-password" minlength="8" required><span class="hint">8 or more characters. You'll use it with this email to sign in.</span></label>
      <div id="l-msg"></div><button class="btn sm" id="l-go" type="submit">Add email</button></form></div>`;
    document.getElementById("ef").onsubmit = async (e) => {
      e.preventDefault();
      const em = val("l-email"), pw = document.getElementById("l-pw").value, m = document.getElementById("l-msg");
      if (!/^\S+@\S+\.\S+$/.test(em)) return (m.innerHTML = note("Check your email address and try again."));
      if (pw.length < 8) return (m.innerHTML = note("Choose a longer password (8+ characters)."));
      const b = document.getElementById("l-go"); b.disabled = true; b.textContent = "One moment…";
      try { await Auth.addEmail(em, pw); area.innerHTML = note(`We emailed a link to ${em}. Open it to finish: after that you can sign in with this email and password.`, "ok"); }
      catch (err) { b.disabled = false; b.textContent = "Add email"; m.innerHTML = note(err.code === "email_exists" ? "That email already belongs to another Early Bird account." : err.message); }
    };
  };
  const ap = document.getElementById("add-phone");
  if (ap) ap.onclick = () => {
    area.innerHTML = `<div class="panel ac-form"><form id="pf2" novalidate><label class="field"><span>Phone number</span><input id="l-num" type="tel" inputmode="tel" autocomplete="tel" placeholder="(310) 555-0101 or +1"></label>
      <div id="l-msg"></div><button class="btn sm" id="l-go" type="submit">Send code</button></form></div>`;
    document.getElementById("pf2").onsubmit = async (e) => {
      e.preventDefault();
      const num = e164("+1", val("l-num")), m = document.getElementById("l-msg");
      if (!num) return (m.innerHTML = note("Check your phone number and try again."));
      const b = document.getElementById("l-go"); b.disabled = true; b.textContent = "Sending…";
      try { await Auth.addPhone(num); } catch (err) { b.disabled = false; b.textContent = "Send code"; return (m.innerHTML = note(err.message)); }
      area.innerHTML = `<p>We texted a 6-digit code to ${esc(prettyPhone(num))}.</p>${codeBoxesHtml()}<div id="l-msg" style="margin-top:10px"></div>`;
      let busy = false;
      const ctl = bindCodeBoxes(async (c) => {
        if (busy) return; busy = true;
        try { await Auth.confirmPhoneChange(num, c); await viewAccount(); }
        catch (err) { busy = false; ctl.error(); ctl.clear(); document.getElementById("l-msg").innerHTML = note(err.message); }
      });
    };
  };
}

/* ───────────────────────────── the rest of the account: one route per screen (#/account/<name>) ─────────────────────────────
   Each uses a server function that already exists: saved / set_favourite / set_saved_dish, my_venuu_cash*, my_credit,
   my_referrals, push_preferences / save_push_preferences, email_change_*, delete_my_account. */
export async function viewAccountSub(name, q = {}) {
  const au = await Auth.user().catch(() => null);
  const p = await rpc("profile").catch(() => ({}));
  setWho([p.first_name, p.last_name].filter(Boolean).join(" ") || au?.email || prettyPhone(au?.phone || "") || "");
  const fn = { saved: viewSaved, rewards: viewCreditHistory /* puck-web-01: Venuu is its own app */, credit: viewCreditHistory, invite: viewInviteFriends, notifications: viewNotifications, email: window.EB_FEATURES?.emailChange ? viewChangeEmail : null, delete: viewDeleteAccount }[name];
  if (!fn) return acPage("", `<h1>Page not found</h1><p class="ac-lead muted">That page isn't here. <a class="link" href="#/account">Back to your profile</a></p>`);
  return fn(q, { au, p });
}

async function viewSaved() {
  setTitle("Saved");
  const r = await rpc("saved", {});
  let places = r?.places || [], dishes = r?.dishes || [];
  const draw = (tab = "pl") => {
    acPage("saved", `<h1>Saved</h1><p class="muted ac-lead">Places and dishes you've hearted.</p>
      <div class="ac-tabs"><button class="chip ${tab === "pl" ? "on" : ""}" data-tab="pl" type="button">Places (${places.length})</button><button class="chip ${tab === "di" ? "on" : ""}" data-tab="di" type="button">Dishes (${dishes.length})</button></div>
      <div class="ac-tab" ${tab === "pl" ? "" : "hidden"}>${places.length ? `<div class="ac-cards">${places.map((x) => `<div class="ac-card"><a href="#/r/${esc(x.slug || "id:" + x.venue_id)}" class="ac-card">${x.photo ? `<div class="ph"><img src="${esc(x.photo)}" alt="" loading="lazy" onerror="this.remove()"></div>` : ""}<div><b>${esc(x.name)}</b><div class="muted small">${esc(x.area || "")}</div>${x.has_deal && x.listable ? '<span class="deal">Deal on Early Bird</span>' : ""}</div></a><div><button class="btn line sm" data-unplace="${esc(x.venue_id)}" type="button">♥ Remove</button></div></div>`).join("")}</div>`
        : `<div class="panel ac-empty center"><h3>No places saved</h3><p class="muted">Tap the ♡ on a place to keep it here.</p><a class="btn line sm" href="#/">Find a table</a></div>`}</div>
      <div class="ac-tab" ${tab === "di" ? "" : "hidden"}>${dishes.length ? `<div class="panel">${dishes.map((d) => `<div class="dish"><div><b>${esc(d.name)}</b><div class="d">${esc(d.description || "")}${d.description ? " · " : ""}<a class="link" href="#/r/${esc("id:" + d.venue_id)}">${esc(d.venue_name || "")}</a></div></div><div>${d.price_minor ? `<b>${money(d.price_minor)}</b> ` : ""}<button class="ac-heart" data-undish="${esc(d.id)}" data-v="${esc(d.venue_id)}" type="button" aria-label="Remove from saved">♥</button></div></div>`).join("")}</div>`
        : `<div class="panel ac-empty center"><h3>No dishes saved</h3><p class="muted">Tap the ♡ on a dish to keep it here.</p></div>`}</div>`);
    document.querySelectorAll(".ac-tabs [data-tab]").forEach((t) => (t.onclick = () => draw(t.dataset.tab)));
    document.querySelectorAll("[data-unplace]").forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { await rpc("set_favourite", { p_restaurant: b.dataset.unplace, p_enabled: false }); places = places.filter((x) => x.venue_id !== b.dataset.unplace); draw("pl"); } catch (e) { b.disabled = false; toast(friendly(e)); }
    }));
    document.querySelectorAll("[data-undish]").forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { await rpc("set_saved_dish", { p_restaurant: b.dataset.v, p_menu_item: b.dataset.undish, p_enabled: false }); dishes = dishes.filter((x) => x.id !== b.dataset.undish); draw("di"); } catch (e) { b.disabled = false; toast(friendly(e)); }
    }));
  };
  draw();
}

// site-inline-app-01: the web Venuu rewards screen is removed (Venuu cash hidden in the app since 1 Dec).

async function viewCreditHistory() {
  setTitle(CREDIT);
  const cr = await rpc("my_credit", { p_device: deviceId });
  const act = cr.activity || [];
  acPage("credit", `<h1>${esc(CREDIT)}</h1><p class="bk-bal">${money(cr.balance_cents)}</p>${cr.pending_cents ? `<p class="muted small">${money(cr.pending_cents)} pending (available after your visit)</p>` : ""}
    <p class="muted">Pays booking fees only. It comes from cancellations, invites and offers. <a class="link" href="../credit-terms.html">${esc(CREDIT)} terms</a></p>
    <div class="notice ac-gap">You can use it at checkout when you pay the booking fee.</div>
    ${(cr.credits || []).length ? `<section class="ac-sec"><h2>Use soonest</h2><div class="ac-list">${cr.credits.map((c) => `<div><div class="ac-rowtop"><b>${esc(c.title)}</b><b>${money(c.cents)}</b></div><span class="muted small">${c.pending ? "Pending" : c.expires_at ? "Use by " + esc(fmtStamp(c.expires_at)) : ""}</span></div>`).join("")}</div></section>` : ""}
    <section class="ac-sec"><h2>History</h2>${act.length ? `<div class="ac-list">${act.map((a) => { const c = a.cents ?? a.amount_cents ?? (a.amount != null ? Math.round(a.amount * 100) : 0); return `<div><div class="ac-rowtop"><b>${esc(a.title || a.label || a.kind || "")}</b><b class="${c < 0 ? "" : "tag-ok"}">${c < 0 ? "−" : "+"}${money(Math.abs(c))}</b></div><span class="muted small">${a.at || a.created_at || a.date ? esc(fmtDay(a.at || a.created_at || a.date)) : ""}</span></div>`; }).join("")}</div>` : '<p class="muted">Nothing yet.</p>'}</section>`);
}

async function viewInviteFriends() {
  setTitle("Invite friends");
  const r = await rpc("my_referrals", { p_device: deviceId });
  if (!r?.enabled) return acPage("invite", `<h1>Invite friends</h1><p class="muted ac-lead">Invites are off right now.</p>`);
  const link = r.link || "", ref = r.referrer_cents;
  acPage("invite", `<h1>Invite friends</h1><div class="panel ac-form ac-gap"><h3>You get ${ref ? dollars(ref) + " of " : ""}${r.referrer_kind === "credit" ? esc(CREDIT) : "a reward"} when a friend you invite books.</h3>
    <p class="muted">Share your link. You get your reward when they book in their first 3 days. It's taken back if that booking is cancelled, refunded or a no-show.</p>
    <label class="field"><span>Your invite link</span><input id="inv-link" readonly value="${esc(link)}"></label>
    <div class="btnrow ac-gap"><button class="btn" id="inv-copy" type="button">Copy my invite link</button>${navigator.share ? '<button class="btn line" id="inv-share" type="button">Share</button>' : ""}</div></div>
    ${r.earned_cents ? `<p class="ac-gap">You've earned <b>${money(r.earned_cents)}</b> from ${r.counts?.paid || 0} friend${(r.counts?.paid || 0) === 1 ? "" : "s"}.</p>` : ""}
    <section class="ac-sec"><h2>How it works</h2><ol class="steps-list"><li><div><b>Send your link</b><span class="muted">By text, email or any app.</span></div></li><li><div><b>They book a table</b><span class="muted">In their first 3 days.</span></div></li><li><div><b>You get credit</b><span class="muted">It pays booking fees only.</span></div></li></ol>${r.monthly_cap ? `<p class="fine ac-gap">Up to ${r.monthly_cap} friends a month.</p>` : ""}</section>`);
  document.getElementById("inv-copy").onclick = async () => { try { await navigator.clipboard.writeText(link); toast("Copied."); } catch { document.getElementById("inv-link").select(); } };
  const sh = document.getElementById("inv-share"); if (sh) sh.onclick = () => navigator.share({ title: "Early Bird", text: "Join me on Early Bird:", url: link }).catch(() => {});
}

// Notifications: the app's push choices (api.push_preferences / save_push_preferences) and restaurant messages (api.message_prefs).
async function viewNotifications() {
  setTitle("Notifications");
  const [pp, mp] = [await rpc("push_preferences", {}), null];   // unsub-live-01: live has no api.message_prefs, so no restaurant-messages part
  const SW = [["bookings", "p_bookings", "Booking confirmed, changed or canceled", "So you always know where you stand."], ["reminders", "p_reminders", "Before you go", "A nudge before your table."],
    ["credit", "p_credit", `${CREDIT} added`, "When credit lands in your account."], ["restaurant", "p_restaurant", "Messages from restaurants", "Replies and notes about your visit."],
    ["offers", "p_offers", "Offers", "Deals from places you've been."], ["deals_saved", "p_deals_saved", "Deals at places you saved", "When a saved place has a deal."], ["friends", "p_friends", "Friends", "When friends join or invite you."]];
  const sw = (k, p, t, d) => `<label class="ac-switch"><div><b>${esc(t)}</b><span class="muted small">${esc(d)}</span></div><span class="toggle"><input type="checkbox" data-k="${p}" ${pp[k] ? "checked" : ""}></span></label>`;
  const choices = { off: "Off", weekly: "Once a week", as_it_happens: "As it happens" };
  acPage("notifications", `<h1>Notifications</h1><p class="muted ac-lead">Choose what we send you.</p>
    <section class="ac-sec"><h2>On your phone</h2>${pp.devices ? "" : '<p class="muted ac-msg">These go to the Early Bird app. Install it and sign in to get them.</p>'}<div class="ac-list">${SW.slice(0, 3).map((x) => sw(...x)).join("")}</div></section>
    <section class="ac-sec"><h2>Offers and more</h2><div class="ac-list">${SW.slice(3).map((x) => sw(...x)).join("")}</div></section>
    ${mp ? `<section class="ac-sec"><h2>Messages from restaurants</h2><div class="panel ac-form"><label class="field"><span>How often</span><select id="mp-overall">${(mp.choices || []).map((c) => `<option value="${esc(c)}" ${mp.overall === c ? "selected" : ""}>${esc(choices[c] || c)}</option>`).join("")}</select></label><p class="fine" style="margin-top:8px">${esc(mp.safety || "")}</p></div></section>` : ""}
    <section class="ac-sec" id="news-card" hidden></section>`);
  document.querySelectorAll("input[data-k]").forEach((i) => (i.onchange = async () => {
    i.disabled = true;
    try { await rpc("save_push_preferences", { [i.dataset.k]: i.checked }); toast("Saved."); } catch (e) { i.checked = !i.checked; toast(friendly(e)); }
    i.disabled = false;
  }));
  const mo = document.getElementById("mp-overall");
  // settings-qa: like the switches above, a failed save puts the old choice back (it kept the unsaved one).
  if (mo) { let saved = mo.value; mo.onchange = async () => {
    mo.disabled = true;
    try { await rpc("save_message_prefs", { p_overall: mo.value }); saved = mo.value; toast("Saved."); } catch (e) { mo.value = saved; toast(friendly(e)); }
    mo.disabled = false;
  }; }
  drawNewsCard();
}

// Change the sign-in email: a code to the OLD address, then one to the NEW one (0402_signin_email_change). Auth sends both
// codes; api.email_change_old_verify / email_change_check_new decide the order and refuse an address another account uses.
async function viewChangeEmail(q, { au }) {
  setTitle("Change your email");
  const old = au?.email || "";
  if (!old) return acPage("", `<h1>Change your sign-in email</h1><p class="ac-lead muted">You don't have an email on this account yet. <a class="link" href="#/account">Add one on your profile.</a></p>`, true);
  const st = { step: 1, sent: false, newEmail: "" };
  const authReq = async (path, method, body) => {
    const t = await Auth.token();
    const res = await fetch(`${CFG.url}/auth/v1/${path}`, { method, headers: { apikey: CFG.key, Authorization: `Bearer ${t}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }).catch(() => { throw new ApiError("offline", "No connection. Check your internet and try again."); });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(j.error_code || "auth_failed", j.msg || j.error_description || "That didn't work. Try again.", res.status);
    return j;
  };
  const REASON = { wrong_code: "That code didn't work. It may be mistyped or too old.", code_expired: "That code ran out. Ask for a new one.", too_many_tries: "Too many tries. Ask for a new code and try again.", start_again: "Please start again from the first step.", bad_email: "Check the new email address.", same_email: "That's your current email.", email_in_use: "That email already belongs to another Early Bird account.", no_email: "This account has no email to change." };
  const draw = (msg = "", kind = "err") => {
    if (st.step === 1) {
      acPage("", `<h1>Change your sign-in email</h1><p class="muted ac-lead">Two codes: first to your current email, then to the new one.</p><div class="progress"><i class="on"></i><i></i></div><p class="stepnum">Step 1 of 2</p>
        <div class="panel ac-form ac-gap">${msg ? note(msg, kind) : ""}<p>We'll send a code to your current email, <b>${esc(old)}</b>, to check it's you.</p>
        ${st.sent ? `<form id="ce1" novalidate><label class="field"><span>Your new email</span><input id="ce-new" type="email" autocomplete="off" inputmode="email" value="${esc(st.newEmail)}"></label>
          <label class="field"><span>The 6-digit code we sent to your current email</span><input id="ce-old" inputmode="numeric" autocomplete="one-time-code" maxlength="10"><span class="hint">Didn't get it? Check spam, or <button class="linklike" type="button" id="ce-again">send it again</button>.</span></label>
          <button class="btn lg" type="submit">Next</button></form>` : '<button class="btn lg" id="ce-send" type="button">Send me a code</button>'}</div>
        <p class="ac-note"><a class="link" href="#/account">Keep my email</a></p>`, true);
      const send = async (btn) => { btn.disabled = true; try { await authReq("reauthenticate", "GET"); await rpc("email_change_old_sent"); st.sent = true; draw("We sent a code to your current email.", "ok"); } catch (e) { btn.disabled = false; draw(e.message || friendly(e)); } };
      const sb = document.getElementById("ce-send"); if (sb) sb.onclick = () => send(sb);
      const ag = document.getElementById("ce-again"); if (ag) ag.onclick = () => send(ag);
      const f = document.getElementById("ce1");
      if (f) f.onsubmit = async (e) => {
        e.preventDefault();
        st.newEmail = val("ce-new").toLowerCase(); const code = val("ce-old");
        if (!/^\S+@\S+\.\S+$/.test(st.newEmail)) return draw("Check the new email address.");
        if (!/^\d{6}$/.test(code)) return draw("Type the 6-digit code.");
        try {
          const a = await rpc("email_change_old_verify", { p_code: code }); if (!a?.ok) return draw(REASON[a?.reason] || "That code didn't work.");
          const c = await rpc("email_change_check_new", { p_email: st.newEmail }); if (!c?.ok) return draw(REASON[c?.reason] || "That email didn't work.");
          await authReq("user", "PUT", { email: c.email || st.newEmail });
          st.step = 2; draw();
        } catch (err) { draw(err.message || friendly(err)); }
      };
    } else {
      acPage("", `<h1>Change your sign-in email</h1><div class="progress"><i class="on"></i><i class="on"></i></div><p class="stepnum">Step 2 of 2</p>
        <div class="panel ac-form ac-gap">${msg ? note(msg, kind) : ""}<form id="ce2" novalidate><p>Now we've sent a code to <b>${esc(st.newEmail)}</b>.</p>
        <label class="field"><span>The 6-digit code we sent to the new email</span><input id="ce-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10"><span class="hint">Didn't get it? Check spam, or <button class="linklike" type="button" id="ce-again2">send it again</button>.</span></label>
        <button class="btn lg" type="submit">Change my email</button></form></div>`, true);
      document.getElementById("ce-again2").onclick = async () => { try { await authReq("user", "PUT", { email: st.newEmail }); draw("We sent a new code.", "ok"); } catch (e) { draw(e.message); } };
      document.getElementById("ce2").onsubmit = async (e) => {
        e.preventDefault();
        const code = val("ce-code"); if (!/^\d{6}$/.test(code)) return draw("Type the 6-digit code.");
        try { const j = await Auth.call("verify", { type: "email_change", email: st.newEmail, token: code }); if (j.access_token) Auth.save(j); toast("Your sign-in email is changed."); navigate("#/account"); }
        catch (err) { draw(/email_in_use|already/i.test(err.message || "") ? REASON.email_in_use : "That code didn't work. It may be mistyped or too old."); }
      };
    }
  };
  draw();
}

async function viewDeleteAccount() {
  setTitle("Delete your account");
  acPage("", `<h1>Delete your account</h1><div class="panel ac-form ac-gap"><p>This closes your Early Bird account.</p>
    <ul class="ac-how"><li>Your bookings, saved places and credit go with it.</li><li>Upcoming bookings are canceled first. The usual cancellation rules apply to any fee.</li><li>It can't be undone.</li></ul>
    <div id="del-msg"></div><label class="check"><input type="checkbox" id="del-ok"><span>I understand and want to delete my account.</span></label>
    <div class="btnrow ac-gap"><button class="btn navy" id="del-go" type="button" disabled>Delete my account</button><a class="btn line" href="#/account">Keep my account</a></div></div>`, true);
  const ok = document.getElementById("del-ok"), go = document.getElementById("del-go");
  ok.onchange = () => (go.disabled = !ok.checked);
  go.onclick = async () => {
    go.disabled = true; go.textContent = "Deleting…";
    try {
      await rpc("delete_my_account");
      Auth.save(null);
      acPage("", `<h1>Your account is deleted</h1><div class="panel ac-form center ac-gap"><p>It's done. You're signed out, and we've closed your account.</p><div class="btnrow ac-gap"><a class="btn" href="#/">Back to Early Bird</a></div></div>`, true);
    } catch (e) { go.disabled = false; go.textContent = "Delete my account"; document.getElementById("del-msg").innerHTML = note(friendly(e)); }
  };
}

/* ───────────────────────────── Profile → AI bookings (0213/0216, backend/AI_BOOKINGS.md) ─────────────────────────────
   One switch (off by default), the card that pays booking fees, two limits, the assistants connected to this account
   (Supabase Auth OAuth grants) and what they booked. The card is saved with Stripe's Payment Element in setup mode
   (pay: card_setup → confirmSetup → card_saved); the assistant never sees the card number. */
export async function viewAiBookings() {
  setTitle("AI bookings");
  const authFetch = async (path, method = "GET") => {
    const token = await Auth.token();
    const r = await fetch(`${CFG.url}/auth/v1${path}`, { method, headers: { apikey: CFG.key, Authorization: `Bearer ${token}` } });
    if (r.status === 404) return null;   // OAuth server off (the local test stack)
    if (!r.ok) throw new ApiError(`http_${r.status}`, "That didn't work. Try again.");
    return r.status === 204 ? true : r.json().catch(() => true);
  };
  const [st, hist, grants] = await Promise.all([rpc("ai_booking_status"), rpc("ai_booking_history").catch(() => []), authFetch("/user/oauth/grants").catch(() => null)]);
  const A = { st, hist: hist || [], grants: Array.isArray(grants) ? grants : grants?.grants || [], msg: "", adding: false };
  const cardTxt = (c) => `${cap(c.brand || "Card")} •• ${esc(c.last4)}${c.exp_month ? ` <span class="muted">· ${String(c.exp_month).padStart(2, "0")}/${String(c.exp_year).slice(-2)}</span>` : ""}`;
  const gName = (g) => g.client?.client_name || g.client?.name || g.client_name || g.name || "An assistant";
  const gId = (g) => g.client?.client_id || g.client?.id || g.client_id || g.id;
  const who = (c) => (/claude/i.test(c || "") ? "Claude" : /chatgpt|openai/i.test(c || "") ? "ChatGPT" : "An assistant");
  let stripe = null, elements = null;

  function draw() {
    const s = A.st, on = !!s.enabled;
    acPage("", `<p style="margin:10px 0 0"><a href="#/account">‹ Profile</a></p>
      <h1 class="display" style="margin:8px 0 6px">AI bookings</h1>
      <p class="muted" style="margin:0 0 16px">Let AI assistants book for you. When you ask Claude or ChatGPT for a table, they can book it and pay the booking fee with this card. They never see your card number. Off by default.</p>
      ${A.msg ? `<div class="msg err" role="alert">${esc(A.msg)}</div>` : ""}
      <div class="card aiswitch"><div><b>Let assistants book and pay</b><small>${on ? "On. An assistant asks you to confirm each booking in the chat first." : s.card ? "Off. Assistants send you a link to book instead." : "Add a card to switch this on."}</small></div>
        <button type="button" class="sw" id="ai-sw" role="switch" aria-checked="${on}" aria-label="Let assistants book and pay"><i></i></button></div>
      <div class="card"><div class="title">Card for booking fees</div>
        ${A.adding ? `<div id="ai-pe" style="margin:10px 0"></div><div id="ai-pe-msg"></div><div class="actions"><button class="btn" id="ai-save" type="button">Save card</button><button class="btn grey" id="ai-cancel" type="button">Cancel</button></div><p class="tiny muted" style="margin:8px 0 0">By saving it, you let Early Bird charge this card later for the booking fee on bookings an assistant makes for you, after you confirm each one in the chat and within your limits. Stored by Stripe; Early Bird keeps only the brand, last 4 digits and expiry.</p>`
          : s.card ? `<div class="item"><div><span>${cardTxt(s.card)}</span></div></div><div class="actions"><button class="btn pale" id="ai-add" type="button">Replace card</button><button class="btn grey" id="ai-rm" type="button">Remove</button></div>`
          : `<p class="small muted" style="margin:6px 0 10px">No card yet.</p><button class="btn pale" id="ai-add" type="button">Add a card</button>`}</div>
      <div class="card"><div class="title">Limits</div>
        <div class="ai-lim"><label for="ai-party">Biggest party</label><select id="ai-party">${Array.from({ length: BOOKING_PARTY_MAX }, (_, i) => `<option value="${i + 1}" ${i + 1 === clampParty(s.max_party, BOOKING_PARTY_MAX) ? "selected" : ""}>${i + 1} ${i ? "diners" : "diner"}</option>`).join("")}</select></div>
        <div class="ai-lim"><label for="ai-fee">Highest booking fee</label><span class="ai-money">$<input id="ai-fee" type="number" inputmode="numeric" min="0" max="200" step="1" value="${Math.round((s.max_fee_cents ?? 3000) / 100)}"></span></div>
        <p class="small muted" style="margin:8px 0 10px">Bigger parties or higher fees get a link to book yourself instead.</p>
        <button class="btn pale" id="ai-lims" type="button">Save limits</button></div>
      <div class="card"><div class="title">Connected assistants</div>
        ${A.grants.length ? A.grants.map((g) => `<div class="item"><div><span>${esc(gName(g))}</span>${g.granted_at || g.created_at ? `<div class="d">Connected ${esc(fmtStamp(g.granted_at || g.created_at))}</div>` : ""}</div><button class="btn grey ai-dc" type="button" data-id="${esc(gId(g))}">Disconnect</button></div>`).join("")
          : `<p class="small muted" style="margin:6px 0 0">None yet.</p>`}</div>
      <div class="card"><div class="title">Booked by an assistant</div>
        ${A.hist.length ? A.hist.map((h) => `<a class="item" href="#/booking/${esc(h.booking_id)}"><div><span>${esc(h.venue)}</span><div class="d">${esc(fmtDate(h.date, { weekday: "short", day: "numeric", month: "short" }))}, ${time12(h.time)} · ${h.party} ${h.party === 1 ? "diner" : "diners"} · ${who(h.client)}${h.status && h.status !== "confirmed" ? ` · ${esc(cap(h.status))}` : ""}</div></div><b>${money(h.fee_cents)}</b></a>`).join("")
          : `<p class="small muted" style="margin:6px 0 0">Nothing yet.</p>`}</div>`);
    bind();
  }
  const fail = (e) => { A.msg = friendly(e); A.adding = false; draw(); };
  async function setAi(enabled) {
    const party = clampParty(document.getElementById("ai-party").value, BOOKING_PARTY_MAX), fee = Math.min(200, Math.max(0, Math.round(Number(document.getElementById("ai-fee").value) || 0)));
    try { A.st = { ...A.st, ...(await rpc("set_ai_booking", { p_enabled: enabled, p_max_party: party, p_max_fee_cents: fee * 100 })) }; A.msg = ""; draw(); return true; }
    catch (e) { if (e.code === "card_required") { A.wantOn = true; await startAdd(); return false; } fail(e); return false; }
  }
  async function startAdd() {
    A.adding = true; A.msg = ""; draw();
    try {
      const r = await pay("card_setup");
      stripe = Stripe(r.publishable_key);
      elements = stripe.elements({ clientSecret: r.client_secret, appearance: { theme: "stripe", variables: { colorPrimary: "#14171F", colorText: "#14171F", colorDanger: "#C8402F", fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, sans-serif", borderRadius: "12px", fontSizeBase: "16px" } } });
      elements.create("payment", { layout: "tabs", paymentMethodOrder: ["card"], wallets: { applePay: "never", googlePay: "never" } }).mount("#ai-pe");
    } catch (e) { fail(e); }
  }
  function bind() {
    const $ = (id) => document.getElementById(id);
    $("ai-sw").onclick = () => setAi(!A.st.enabled);
    $("ai-lims").onclick = async () => { if (await setAi(!!A.st.enabled)) toast("Limits saved."); };
    if ($("ai-add")) $("ai-add").onclick = startAdd;
    if ($("ai-cancel")) $("ai-cancel").onclick = () => { A.adding = false; draw(); };
    if ($("ai-rm")) $("ai-rm").onclick = async () => {
      if (!confirm("Remove this card? AI bookings switch off.")) return;
      try { await pay("card_remove"); A.st = await rpc("ai_booking_status"); toast("Card removed."); draw(); } catch (e) { fail(e); }
    };
    if ($("ai-save")) $("ai-save").onclick = async () => {
      const b = $("ai-save"); b.disabled = true; b.textContent = "Saving…";
      // settings-qa: a rejected confirmSetup (network) left "Saving…" grey for good.
      let error, setupIntent;
      try { ({ error, setupIntent } = await stripe.confirmSetup({ elements, redirect: "if_required", confirmParams: { return_url: location.href } })); }
      catch (e) { error = { message: friendly(e) }; }
      if (error) { b.disabled = false; b.textContent = "Save card"; $("ai-pe-msg").innerHTML = `<div class="msg err" role="alert">${esc(error.message || "That card didn't work.")}</div>`; return; }
      try { await pay("card_saved", { setup_intent: setupIntent.id }); A.st = await rpc("ai_booking_status"); A.adding = false; toast("Card saved."); draw(); if (A.wantOn && !A.st.enabled) { A.wantOn = false; await setAi(true); } } catch (e) { fail(e); }
    };
    document.querySelectorAll(".ai-dc").forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { await authFetch(`/user/oauth/grants?client_id=${encodeURIComponent(b.dataset.id)}`, "DELETE"); A.grants = A.grants.filter((g) => gId(g) !== b.dataset.id); toast("Disconnected."); draw(); } catch (e) { fail(e); }
    }));
  }
  draw();
}
