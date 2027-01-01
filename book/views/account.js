import { digitsOf, normalisePhone } from "../locale.js?v=global36";
import i18n from "../language.js?v=global36";
// Account: sign-in screen, account, AI bookings, Venuu Club, invite (moved as-is from book/app.js). Owner: W4.
import { ApiError, Auth, BOOKING_PARTY_MAX, CFG, CREDIT, DIETS, clampParty, deviceId, friendly, funnel, membershipCall, pay, rpc, store, termsMail, termsSeen } from "../core.js?v=global36";
import { IKEY, cap, claimInvite, esc, fmtDate, fmtStamp, go, ic, money, navigate, plainPage, route, setTitle, showPage, showRaw, time12, toast, val, view } from "../app.js?v=global36";
import { addPasskey, canUsePasskeys, markPasskeyHere, passkeyHere, passkeySignIn, passkeysOn, passkeyWord } from "../passkeys.js?v=global36";

export async function viewMembership(q = {}) {
  setTitle("Venuu Club");
  const pageHash = location.hash;
  const head = `<div class="gate"><h1 class="display">Venuu Club</h1></div>`;
  const signIn = (next) => `#/signin?next=${encodeURIComponent(next)}`;
  const statusPage = (message, action = "") => plainPage((`${head}` + "<div class=\"msg info\" role=\"status\">" + `${esc(message)}` + "</div>" + `${action}` + "<a class=\"btn pale\" href=\"#/\" style=\"margin-top:12px\">" + i18n.phrase("Back to Home", true) + "</a>"));
  const m = await rpc("membership").catch(() => null);
  if (location.hash !== pageHash) return;
  if (!m) {
    const retry = new URLSearchParams(q);
    if (retry.has("retry")) retry.delete("retry");
    else retry.set("retry", "1");
    const query = retry.toString();
    return statusPage(i18n.phrase("We couldn't load Venuu Club.", false),
      `<a class="btn" href="#/membership${query ? "?" + esc(query) : ""}" style="margin-top:12px">${i18n.ui("Try again")}</a>`);
  }
  if (!m.enabled) return statusPage(i18n.phrase("Venuu Club isn't available right now.", false));
  const usd = (c) => new Intl.NumberFormat(i18n.locale, { style: "currency", currency: "USD" }).format(c / 100);   // "$8.99"
  // a YYYY-MM-DD date (or the date part of a timestamp) is a calendar date: shown as given, not shifted by the local time zone
  const day = (t) => { const ymd = /^\d{4}-\d{2}-\d{2}/.exec(String(t || "")); return (ymd ? new Date(`${ymd[0]}T12:00:00Z`) : new Date(t)).toLocaleDateString(i18n.locale, { year: "numeric", month: "long", day: "numeric", ...(ymd ? { timeZone: "UTC" } : {}) }); };
  const cur = (m.mine || []).find((x) => x.current);
  if (q.checkout === "done" && !cur) {   // back from Stripe: the webhook confirms within seconds
    if (!Auth.session()) return statusPage(i18n.phrase("Sign in to check your Venuu Club payment.", false),
      `<a class="btn" href="${signIn("#/membership?checkout=done")}" style="margin-top:12px">${i18n.ui("Sign in")}</a>`);
    plainPage((`${head}` + "<div class=\"msg info\" role=\"status\">" + i18n.phrase("Thanks. We're confirming your payment…", true) + "</div>"));
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      if (location.hash !== pageHash) return;
      const again = await rpc("membership").catch(() => null);
      if (location.hash !== pageHash) return;
      if (again?.mine?.some((plan) => plan.current)) return go("/membership");
    }
    return statusPage(i18n.phrase("Your payment is still being confirmed.", false), ("<a class=\"btn\" href=\"#/membership?checkout=done" + `${q.retry ? "" : "&amp;retry=1"}` + "\" style=\"margin-top:12px\">" + i18n.phrase("Check again", true) + "</a>"));
  }
  if (cur) {
    const when = cur.renews_at ? i18n.phrase("Renews on %@.", false, `${day(cur.renews_at)}`) : cur.ends_at ? i18n.phrase("Ends on %@.", false, `${day(cur.ends_at)}`) : "";
    const manage = cur.manage === "web_portal" ? ("<button class=\"btn\" id=\"mb-portal\" type=\"button\">" + i18n.phrase("Manage or cancel", true) + "</button>")
      : cur.manage === "app_store" ? ("<p class=\"muted small\">" + i18n.phrase("You joined in the iPhone app. To manage or cancel, open Settings on your iPhone, tap your name, then Subscriptions.", true) + "</p>") : "";
    plainPage((`${head}` + "<div class=\"card\"><b>" + i18n.phrase("You're a Venuu Club member.", true) + "</b><p class=\"muted\" style=\"margin:6px 0 12px\">" + i18n.phrase("Your booking fee is $0 on every table. %@", true, `${esc(when)}`) + "</p>" + `${manage}` + "<div id=\"mb-msg\"></div></div>\n      " + `${m.duplicate ? ("<div class=\"msg err\" role=\"alert\">" + i18n.phrase("You have two active Venuu Club plans. Contact", true) + " <a href=\"../support.html\">" + i18n.phrase("support", true) + "</a> " + i18n.phrase("and we'll refund one.", true) + "</div>") : ""}` + "\n      <a class=\"btn pale\" href=\"#/\" style=\"margin-top:12px\">" + i18n.phrase("Find a table", true) + "</a>"));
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
  if (!plans.length) return statusPage(i18n.phrase("Venuu Club web checkout is currently unavailable.", false), Auth.session() ? "" :
    ("<a class=\"btn\" href=\"" + `${signIn("#/membership")}` + "\" style=\"margin-top:12px\">" + i18n.phrase("Sign in to manage your plan", true) + "</a>"));
  const selected = plans.some((p) => p.plan === q.plan) ? q.plan : plans[0].plan;
  const line = (p) => p.period === "year" ? i18n.phrase("%@ a month, billed yearly (%@)", false, `${usd(p.web_per_month_cents)}`, `${usd(p.web_cents)}`) : i18n.phrase("%@ a month", false, `${usd(p.web_cents)}`);   // web prices from the server (eb-club, 30 Nov 2026)
  const terms = (p) => i18n.phrase("Renews automatically at %@ every %@ until you cancel. Cancel any time on this page.", false, `${usd(p.web_cents)}`, (i18n.language!=="en" && ["month","year"].includes(p.period) ? new Intl.NumberFormat(i18n.locale,{style:"unit",unit:p.period,unitDisplay:"long"}).format(1) : p.period));
  // exp-04 (0368): booking credit expires when membership starts and becomes Venuu cash. Same wording as the app, from the
  // server. A server without 0368 (no membership_credit) or a guest with no credit: no box, nothing else changes.
  const credit = null;   // unsub-live-01: live has no api.membership_credit, so no credit box (as when the call failed)
  if (location.hash !== pageHash) return;
  const box = credit?.show_box === true && Number.isSafeInteger(credit.credit_cents) && credit.credit_cents > 0 &&
    typeof credit.box_text === "string" && credit.box_text && Number.isSafeInteger(credit.version) ? credit : null;
  const boxFirst = box ? box.box_text.split(". ")[0] : "";
  const boxRest = box ? box.box_text.slice(boxFirst.length).replace(/^\.\s*/, "") : "";
  plainPage((`${head}` + "<p class=\"muted\">" + i18n.phrase("No booking fees on any table.", true) + "</p>" + `${q.checkout === "cancelled" ? ("<div class=\"msg info\" role=\"status\">" + i18n.phrase("You weren't charged.", true) + "</div>") : ""}` + "\n    " + `${q.credit === "changed" ? ("<div class=\"msg info\" role=\"status\">" + i18n.phrase("Your booking credit changed. Check the amount and tick again.", true) + "</div>") : ""}` + "\n    <form id=\"mb-form\" class=\"card\">\n      " + `${plans.map((p) => `<label style="display:block;padding:10px 0"><input type="radio" name="plan" value="${esc(p.plan)}"${p.plan === selected ? " checked" : ""}> <b>${esc(p.name)}</b> · ${esc(line(p))}<br><span class="muted small">${esc(terms(p))}</span></label>`).join("")}` + "\n      " + `${box ? `<div class="msg info" id="mb-credit" style="display:block;margin:10px 0"><p style="margin:0 0 6px"><b>${esc(boxFirst)}.</b> ${esc(boxRest)}</p>
        <label class="small" style="display:block;margin-top:8px"><input type="checkbox" id="mb-credit-ok"> ${esc(box.tick_text || i18n.phrase("I understand my booking credit expires and becomes Venuu cash.", false))}</label></div>` : ""}` + "\n      <label class=\"small\" style=\"display:block;margin:10px 0\"><input type=\"checkbox\" id=\"mb-ok\"> " + i18n.phrase("I agree that my Venuu Club subscription renews automatically at the price shown until I cancel, and to the", true) + " <a href=\"../terms.html\" target=\"_blank\" rel=\"noopener\">" + `${i18n.ui("Terms")}` + "</a>.</label>\n      <button class=\"btn\" id=\"mb-join\" type=\"submit\" disabled>" + `${Auth.session() ? i18n.phrase("Join", true) : i18n.phrase("Sign in to join", true)}` + "</button>\n      " + `${box ? `<a class="btn pale" href="#/" style="margin-top:8px">${esc(box.use_first_text || i18n.phrase("Use my credit on a booking first", false))}</a>` : ""}` + "\n      <div id=\"mb-msg\"></div>\n    </form>"));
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
        document.getElementById("mb-msg").innerHTML = `<div class="msg err" role="alert">${i18n.ui("Couldn't save that. Check your connection and try again.")}</div>`;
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
        ? i18n.tr("Venuu Club web checkout is currently unavailable.") : friendly(err);
      document.getElementById("mb-msg").innerHTML = `<div class="msg err" role="alert">${esc(message)}</div>`;
    }
  });
}
export async function viewInvite(raw) {
  setTitle(i18n.phrase("You're invited", false));
  // guest-paths-01 (owner 25 Dec 2026, "i like all of them build then get live"): one footer on the invite page (the site footer); the column's own Legal · Privacy · Support line goes
  const plainPage = (inner) => { showPage(inner, { wash: false }); document.querySelector("#app .col > .legal")?.remove(); };
  const code = String(raw || "").trim();
  const p = await rpc("code_preview", { p_code: code }).catch(() => ({ valid: false }));
  const app = ("<a class=\"btn grey\" href=\"earlybird://r/" + `${encodeURIComponent(code)}` + "\">" + i18n.phrase("Open in the Early Bird app", true) + "</a><p class=\"small muted center\">" + i18n.phrase("If you have the app on this phone.", true) + "</p>");
  if (!p?.valid) {
    store.set(IKEY, null);
    return plainPage(("<div class=\"gate\"><h1 class=\"display\">" + i18n.phrase("This invite link isn't valid", true) + "</h1><p class=\"muted\">" + i18n.phrase("Check the link with the friend who sent it. You can still find a table at up to 50% off.", true) + "</p></div>\n      <div class=\"invite-actions\"><a class=\"btn\" href=\"https://apps.apple.com/app/eat-early-bird/id6837489878\">" + i18n.phrase("Book in the Early Bird app", true) + "</a></div>"));
  }
  store.set(IKEY, p.code || code);
  const head = ("<div class=\"gate\"><div class=\"invite-bird\">" + `${ic("bird")}` + "</div><h1 class=\"display\">" + i18n.phrase("%@ invited you", true, `${esc(p.from_name || i18n.phrase("A friend", false))}`) + "</h1>\n    <p class=\"invite-msg\">" + `${esc(p.message || i18n.phrase("Make your account and book an early table.", false))}` + "</p>\n    <p class=\"muted\">" + i18n.phrase("Book a table and get up to 50% off.", true) + "</p></div>");
  if (Auth.session()) {
    plainPage((`${head}` + "<p class=\"loading center\">" + i18n.phrase("Adding it to your account…", true) + "</p>"));
    const r = await claimInvite(true);
    const k = r?.ok ? "ok" : "err";
    return plainPage((`${head}` + `${r?.message ? `<div class="msg ${k}" role="status">${esc(r.message)}</div>` : ""}` + "<div class=\"invite-actions\"><a class=\"btn\" href=\"#/\">" + i18n.phrase("Find a table", true) + "</a>" + `${app}` + "</div>"));
  }
  plainPage((`${head}` + "<div class=\"invite-actions\"><a class=\"btn\" href=\"#/signin?next=" + `${encodeURIComponent("#/")}` + "\">" + i18n.phrase("Sign up to claim it", true) + "</a><a class=\"btn pale\" href=\"#/\">" + `${i18n.ui("Look around first")}` + "</a>" + `${app}` + "</div>\n    <p class=\"small muted center\">" + i18n.phrase("It's added when you sign in or create your account on this browser. For new Early Bird accounts.", true) + "</p>"));
}

/* ───────────────────────────── sign in: phone code (like the app) or email ───────────────────────────── */
export const prettyPhone = (p) => (p ? `+${String(p).replace(/^\+/, "")}`.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "+1 ($1) $2-$3") : "");
// The SMS consent line under a phone number that gets a sign-in code: the same words as the sign-in page (legalSms).
export const SMS_LINE = i18n.phrase("Early Bird texts 1 sign-in code per request. Msg & data rates may apply. Reply STOP to opt out, HELP for help. By continuing you agree to the %@ and %@.", true, "<a href=\"../terms.html\" target=\"_blank\" rel=\"noopener\">" + i18n.ui("Terms") + "</a>", "<a href=\"../privacy.html\" target=\"_blank\" rel=\"noopener\">" + i18n.ui("Privacy Policy") + "</a>");
// Six boxes over one invisible input: typing, paste and the phone's "From Messages" code suggestion (autocomplete=one-time-code) all fill it.
export const codeBoxesHtml = () => `<div class="codebox" id="codebox" dir="ltr"><div class="boxes" aria-hidden="true">${"<span></span>".repeat(6)}</div><input id="code-in" class="codein" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="40" aria-label="${i18n.ui("6-digit code")}"></div>`;
export function bindCodeBoxes(onFull) {
  const inp = document.getElementById("code-in"), box = document.getElementById("codebox"), spans = [...box.querySelectorAll("span")];
  const render = () => { const v = inp.value; spans.forEach((sp, i) => { sp.textContent = v[i] || ""; sp.classList.toggle("cur", i === Math.min(v.length, 5)); }); };
  inp.addEventListener("input", () => { box.classList.remove("bad"); inp.value = digitsOf(inp.value).replace(/\D/g, "").slice(0, 6); render(); if (inp.value.length === 6) onFull(inp.value); });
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
  const ownerTitle = billingLink ? i18n.phrase("Sign in to see your billing", false) : ownerSignIn ? i18n.phrase("Sign in to manage your restaurant", false) : i18n.phrase("Set up your account", false);   // like-app-04 (owner 17 Dec: "set up your account before setting up a restaurant … this account is actually for you")
  // H2: "Create your restaurant account" means create: the email form opens on Create account, with Sign in second.
  const ownerCreate = ownerSetup && !ownerSignIn && !billingLink;
  const previewCode = CFG.env !== "production" && q.preview === "code";
  setTitle(ownerSetup ? ownerTitle : i18n.phrase("Sign in", false));
  funnel("signin_shown");
  const next = q.next || "#/";
  const toLinked = /^#\/(r|book|booking)\b/.test(next);
  let agreed = false;   // web-termssaved87: they continued under the "By continuing you agree" line in this sign-in
  const done = async () => {
    if (agreed) await termsSeen();   // before the next screen: the home page is another page, which would cut the call off
    rpc("link_device", { p_device: deviceId }).catch(() => {}); // moves anything made on this browser to the account
    if (location.search) history.replaceState(null, "", location.pathname);
    if (passkeysOn() && !next.startsWith("#/book?")) { const shown = await accountSafe({ owner: ownerSetup, then: () => navigate(next.startsWith("#") ? next : "#/") }).catch(() => false); if (shown) return; }
    navigate(next.startsWith("#") ? next : "#/");
  };
  if (Auth.session() && (await Auth.token())) return done();
  const st = { method: q.mode === "up" || billingLink ? "email" : "phone", mode: q.mode === "up" || (ownerCreate && q.mode !== "in") ? "up" : "in", step: 0, phone: "", e164: "", email: "", first: "", last: "", resendAt: 0, busy: false };
  // sm-join-form (3 Dec 2026): someone who just used the Santa Monica page's Join form gets their details filled in here.
  if (ownerCreate) { try { const j = JSON.parse(localStorage.getItem("eb.biz.join") || "null"); if (j && j.id) {
    const parts = String(j.name || "").trim().split(/\s+/); st.phone = j.phone || ""; st.email = j.email || ""; st.first = parts.shift() || ""; st.last = parts.join(" ");
  } } catch { /* private browser */ } }
  let tick = null;
  view.cleanup = () => clearInterval(tick);
  const booking = next.startsWith("#/book?");   // the last step of a booking: the table is already held
  const head = () => `${booking ? ("<p class=\"eyebrow\">" + i18n.phrase("Last step", true) + "</p>") : ""}<h1>${ownerSetup ? (st.mode === "up" && !billingLink ? i18n.phrase("Set up your account", true) : ownerCreate && st.mode === "in" ? i18n.phrase("Sign in to manage your restaurant", true) : ownerTitle) : booking ? i18n.ui("Sign in to book") : toLinked ? i18n.phrase("Sign in to book your table", true) : i18n.ui("Sign in or sign up")}</h1>
    <p class="muted ac-lead">${booking ? (i18n.phrase("Your table is held.", true) + " ") : ""}${ownerSetup && st.method === "phone" ? (ownerSignIn ? "" : i18n.phrase("Then you'll add your restaurant.", true)) : st.method === "phone" ? i18n.phrase("We'll text you a code. New here? An account is made for you. One account for your bookings and credit.", true) : st.mode === "in" ? i18n.phrase("Use the email and password you use in the Early Bird app.", true) : i18n.phrase("Create a free account. It works in the Early Bird app too.", true)}</p>${booking ? ("<p class=\"small\" style=\"margin:8px 0 0\"><a class=\"link\" href=\"" + `${esc(next)}` + "\">" + i18n.phrase("‹ Back to your booking", true) + "</a></p>") : ""}`;
  const legal = "<p class=\"fine\" style=\"margin:12px 0 0\">" + i18n.phrase("By continuing you accept the %@ and %@.", true, "<a href=\"../terms.html\" target=\"_blank\" rel=\"noopener\">" + i18n.ui("Terms") + "</a>", "<a href=\"../privacy.html\" target=\"_blank\" rel=\"noopener\">" + i18n.ui("Privacy Policy") + "</a>") + "</p>";
  // phone sign-in only (Twilio toll-free verification, 23 Nov 2026): the SMS consent line (owner: minimum wording, 23 Nov)
  const legalSms = "<p class=\"fine\" style=\"margin:12px 0 0\">" + SMS_LINE + "</p>";
  // signinhalf82 (owner, 1 Jan 2027: "the sign in i want to look like thehalfp page ... cta at the bottom please and the halph image please for desk top"): a white half page over the photo; the logo on the photo
  const ownerSide = "<a class=\"ac-logo\" href=\"/restaurants/\"><img src=\"/img/logo-boxes.svg?v=20261220bls1\" alt=\"Early Bird\" width=\"96\" height=\"38\"></a>";
  // signin-about-01 (owner 21 Dec 2026: restaurants stay on the web, "but plug the app"): one line under the sign-in form
  const ownerApp = ownerSetup && !billingLink ? ("<p class=\"ac-note\">" + i18n.phrase("Run your restaurant from the app too.", true) + " <a class=\"linklike\" href=\"https://apps.apple.com/app/eat-early-bird/id6837489878\" rel=\"noopener\" data-ev=\"get-app\">" + i18n.phrase("Get the app", true) + "</a></p>") : "";
  const frame = (inner) => { if (ownerSetup) { showPage(inner + (st.step ? "" : ownerApp), { size: "ac-owner ac-half" }); const shell = document.querySelector(".owner-shell.ac-half"); shell?.insertAdjacentHTML("afterbegin", ownerSide);
    // like-app-03: the set-up screens' top bar (back + title in one row), as on Find and the questions
    document.querySelector(".owner-shell.ac-owner .owner-content")?.insertAdjacentHTML("afterbegin", `<div class="ebs-bar ac-ebs"><a class="ebs-back" href="${ownerSignIn ? "/signin/" : "/restaurants/"}" aria-label="${i18n.ui("Back")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><a class="ac-x" href="/restaurants/" aria-label="${i18n.ui("Close")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg></a></div>`);
    // on a code page the arrow goes one step back; once they type on a phone the photo gets small and stays small, so nothing moves under a tap
    if (st.step) shell?.querySelector(".ebs-back")?.addEventListener("click", (e) => { const b = document.getElementById("v-back"); if (b) { e.preventDefault(); b.click(); } });
    shell?.addEventListener("focusin", (e) => { if (e.target.matches("input")) shell.classList.add("ac-typing"); });
    return; } ensureCss(); showRaw(`<div class="ac-page ac-one"><div class="ac-main">${inner}</div></div>`); };
  const msgHtml = (m, k) => (m ? `<div class="notice ${(k || "err") === "err" ? "gold" : ""} ac-msg" role="alert">${esc(m)}</div>` : "");
  // "Sign in with Face ID" (account-safe-01): only where this device can do it and the switch is on
  const pkOk = await canUsePasskeys(), pkWord = passkeyWord();
  const pkHtml = () => (pkOk ? ("<div class=\"ac-pk\"><button class=\"btn line lg\" id=\"pk-go\" type=\"button\">" + i18n.phrase("Sign in with %@", true, `${esc(pkWord)}`) + "</button><p class=\"fine\" style=\"margin:8px 0 0;text-align:center\">" + `${i18n.ui("or")}` + "</p></div>") : "");
  const bindPk = (redraw, line) => { const b = document.getElementById("pk-go"); if (!b) return;
    b.onclick = async () => { b.disabled = true; b.textContent = i18n.tr("One moment…"); try { await passkeySignIn(); if (line) agreed = true; await done(); } catch (e) { redraw(e.message || i18n.phrase("That didn't work. Try again.", false)); } }; };

  function drawPhone(msg = "", kind = "err") {
    st.method = "phone"; st.step = 0;
    frame(`${head()}${msgHtml(msg, kind)}${pkHtml()}
      <div class="panel ac-form"><form id="pf" novalidate>
        <label class="field"><span${ownerSetup ? ' class="ebs-sr"' : ""}>${ownerSetup ? i18n.ui("Mobile number") : i18n.ui("Phone number")}</span><input id="p-num" type="tel" dir="ltr" inputmode="tel" autocomplete="tel" placeholder="${ownerSetup ? i18n.ui("Mobile number") : "+1 310 555 0101"}" value="${esc(st.phone)}"></label>
        ${ownerSetup ? `<p class="ac-note ebs-email"><button class="linklike" type="button" id="use-email">${i18n.ui("Use email instead")}</button></p>` : ""}<!-- resto-preview-29 -->
        <button class="btn lg" id="p-go" type="submit">${ownerSetup ? i18n.phrase("Continue with your number", true) : i18n.ui("Next")}</button>
        ${legalSms}</form></div>
      ${ownerSetup ? "" : ("<p class=\"ac-note\"><button class=\"linklike\" type=\"button\" id=\"use-email\">" + i18n.phrase("Use email and password instead", true) + "</button></p>")}`);
    document.getElementById("use-email").onclick = () => { st.method = "email"; drawEmail(); };
    bindPk((m) => drawPhone(m), true);
    document.getElementById("pf").onsubmit = async (e) => {
      e.preventDefault();
      st.phone = val("p-num");
      const num = normalisePhone(st.phone);
      if (!num) return drawPhone(i18n.phoneHint);
      const btn = document.getElementById("p-go"); btn.disabled = true; btn.textContent = i18n.tr("Sending…");
      try { await Auth.sendPhoneCode(num); agreed = true; st.e164 = num; drawCode(); }
      catch (err) { drawPhone(err.message); }
    };
  }
  function drawCode(msg = "", kind = "err") {
    st.step = 1; st.resendAt = st.resendAt > Date.now() ? st.resendAt : Date.now() + 30000;
    frame(`<h1 id="v-h1">${msg ? i18n.phrase("That code didn't work", true) : i18n.ui("Enter the code")}</h1><p class="muted ac-lead">${esc(i18n.sentTo(prettyPhone(st.e164)))}</p>
      <div class="panel ac-form">${msgHtml(msg, kind)}${codeBoxesHtml()}
        <button class="btn lg" id="v-go" type="button" style="margin-top:18px" disabled>${i18n.ui("Verify")}</button>
        <div class="btnrow ac-gap"><button class="btn line sm" id="v-back" type="button">${i18n.ui("Back")}</button><button class="btn line sm" id="v-resend" type="button" disabled>${i18n.ui("Resend code")}</button></div></div>`);
    const verify = async (code) => {
      if (st.busy) return; st.busy = true;
      const go = document.getElementById("v-go"); go.disabled = true; go.textContent = i18n.tr("Checking…");
      try { await Auth.verifyPhoneCode(st.e164, code); await done(); }
      catch (err) { st.busy = false; ctl.error(); ctl.clear(); go.textContent = i18n.tr("Verify"); go.disabled = true; const m = document.querySelector(".ac-msg"); if (m) m.remove(); document.getElementById("v-h1").textContent = i18n.phrase("That code didn't work", false); document.getElementById("codebox").insertAdjacentHTML("beforebegin", msgHtml(err.message)); }
    };
    const ctl = bindCodeBoxes((c) => { document.getElementById("v-go").disabled = false; verify(c); });
    document.getElementById("code-in").addEventListener("input", (e) => { document.getElementById("v-go").disabled = e.target.value.length !== 6; });
    document.getElementById("v-go").onclick = () => ctl.value().length === 6 && verify(ctl.value());
    document.getElementById("v-back").onclick = () => { st.resendAt = 0; drawPhone(); };
    const rs = document.getElementById("v-resend");
    clearInterval(tick);
    tick = setInterval(() => { const left = Math.ceil((st.resendAt - Date.now()) / 1000); if (!rs.isConnected) return clearInterval(tick); rs.disabled = left > 0; rs.textContent = i18n.resend(left); }, 500);
    rs.onclick = async () => { rs.disabled = true; try { await Auth.sendPhoneCode(st.e164); st.resendAt = Date.now() + 30000; ctl.clear(); } catch (err) { drawCode(err.message); } };
  }
  function drawEmail(msg = "", kind = "err") {
    st.method = "email";
    frame((`${head()}` + `${msgHtml(msg, kind)}` + `${st.mode === "in" ? pkHtml() : ""}` + "\n      <div class=\"panel ac-form\"><form id=\"af\" novalidate>\n        " + `${st.mode === "up" ? ("<label class=\"field\"><span>" + `${i18n.ui("First name")}` + "</span><input id=\"a-first\" type=\"text\" autocomplete=\"given-name\" value=\"" + `${esc(st.first)}` + "\" required></label><label class=\"field\"><span>" + i18n.phrase("Last name", true) + "</span><input id=\"a-last\" type=\"text\" autocomplete=\"family-name\" value=\"" + `${esc(st.last)}` + "\" required></label>") : ""}` + "\n        <label class=\"field\"><span>" + `${i18n.ui("Email")}` + "</span><input id=\"a-email\" type=\"email\" dir=\"ltr\" autocomplete=\"email\" inputmode=\"email\" value=\"" + `${esc(st.email)}` + "\" required></label>\n        <label class=\"field\"><span>" + `${i18n.ui("Password")}` + "</span><input id=\"a-pw\" type=\"password\" autocomplete=\"" + `${st.mode === "in" ? "current-password" : "new-password"}` + "\" minlength=\"8\" required></label>\n        <button class=\"btn lg\" id=\"a-go\" type=\"submit\">" + `${st.mode === "in" ? i18n.ui("Sign in") : i18n.phrase("Create account", true)}` + "</button>\n        " + `${st.mode === "in" ? ("<p class=\"small\" style=\"margin:14px 0 0\"><button class=\"linklike\" type=\"button\" id=\"a-forgot\">" + i18n.phrase("Forgot password?", true) + "</button></p>") : legal}` + "\n      </form></div>\n      <p class=\"ac-note\">" + `${st.mode === "in" ? (i18n.phrase("New to Early Bird?", true) + " <button class=\"linklike\" type=\"button\" id=\"a-swap\">" + i18n.phrase("Create an account", true) + "</button>") : (i18n.phrase("Already have an account?", true) + " <button class=\"linklike\" type=\"button\" id=\"a-swap\">" + `${i18n.ui("Sign in")}` + "</button>")}` + "<br><button class=\"linklike\" type=\"button\" id=\"use-phone\" style=\"margin-top:10px\">" + i18n.phrase("Use my phone number instead", true) + "</button></p>"));
    document.getElementById("use-phone").onclick = () => drawPhone();
    bindPk((m) => drawEmail(m));
    document.getElementById("a-swap").onclick = () => { st.mode = st.mode === "in" ? "up" : "in"; drawEmail(); };
    const forgot = document.getElementById("a-forgot");
    if (forgot) forgot.onclick = async () => {
      const email = (st.email = val("a-email"));
      if (!/^\S+@\S+\.\S+$/.test(email)) return drawEmail(i18n.phrase("Type your email above first, then tap Forgot password.", false));
      try { await Auth.reset(email); drawEmail(i18n.phrase("Check your email for a link to set a new password.", false), "ok"); } catch (e) { drawEmail(e.message); }
    };
    document.getElementById("af").onsubmit = async (e) => {
      e.preventDefault();
      const email = (st.email = val("a-email")), pw = document.getElementById("a-pw").value;
      st.first = val("a-first"); st.last = val("a-last");
      if (!/^\S+@\S+\.\S+$/.test(email)) return drawEmail(i18n.phrase("Check your email address and try again.", false));
      if (st.mode === "in" && !pw) return drawEmail(i18n.phrase("Type your password.", false));
      if (st.mode !== "in" && pw.length < 8) return drawEmail(i18n.phrase("Choose a longer password (8+ characters).", false));   // sign-up only; on sign-in the server says if it is wrong
      const btn = document.getElementById("a-go"); btn.disabled = true; btn.textContent = i18n.tr("One moment…");
      try {
        if (st.mode === "in") await Auth.signIn(email, pw);
        else { if (!st.first) { btn.disabled = false; return drawEmail(i18n.phrase("Please add your first name.", false)); } await Auth.signUp(email, pw, st.first, st.last, next); agreed = true; }
        // resto-preview-15 (owner 18 Dec: "i want just the pill thing and then in"): restaurant sign-up shows a short pill and goes in
        if (ownerSetup && st.mode !== "in") toast(i18n.phrase("Account made. You're in.", false));
        await done();
      } catch (err) {
        // resto-preview-15: if the email still has to be confirmed, a pill instead of the grey box
        // resto-preview-21 (owner 18 Dec: "The email confirmation has a pin, why can we not just do a pin entry on the page?"):
        // the confirm email carries a 6-digit code as well as the link; the page asks for the code, the link still works
        if (err.code === "confirm_email") { agreed = true; termsMail(email); return drawEmailCode(); }
        drawEmail(err.message, "err");
      }
    };
  }
  // resto-preview-21: the code from the confirm email, typed here (Auth verify, type email; older servers: signup). Same six
  // boxes as the texted code. Resend: Auth resend, type signup, every 60 s.
  function drawEmailCode(msg = "") {
    st.step = 2; st.busy = false; st.resendAt = st.resendAt > Date.now() ? st.resendAt : Date.now() + 60000;
    frame(("<h1 id=\"v-h1\">" + `${msg ? i18n.phrase("That code didn't work", true) : i18n.phrase("Check your email", true)}` + "</h1><p class=\"muted ac-lead\">" + i18n.phrase("%@ Type it here, or tap the link in the email.", true, `${esc(i18n.sentTo(st.email))}`) + "</p>\n      <div class=\"panel ac-form\">" + `${msgHtml(msg, "err")}` + `${codeBoxesHtml()}` + "\n        <button class=\"btn lg\" id=\"v-go\" type=\"button\" style=\"margin-top:18px\" disabled>" + `${i18n.ui("Verify")}` + "</button>\n        <div class=\"btnrow ac-gap\"><button class=\"btn line sm\" id=\"v-back\" type=\"button\">" + `${i18n.ui("Back")}` + "</button><button class=\"btn line sm\" id=\"v-resend\" type=\"button\" disabled>" + `${i18n.ui("Resend code")}` + "</button></div></div>"));
    const email = st.email.toLowerCase();
    const verify = async (code) => {
      if (st.busy) return; st.busy = true;
      const go = document.getElementById("v-go"); go.disabled = true; go.textContent = i18n.tr("Checking…");
      let j = null;
      try { j = await Auth.call("verify", { type: "email", email, token: code }); }
      catch (e1) { try { j = await Auth.call("verify", { type: "signup", email, token: code }); } catch (e2) { j = null; } }
      if (j?.access_token) { Auth.save(j); funnel("email_confirmed_code"); if (ownerSetup) toast(i18n.phrase("Account made. You're in.", false)); return done(); }
      st.busy = false; ctl.error(); ctl.clear(); go.textContent = i18n.tr("Verify"); go.disabled = true;
      document.getElementById("v-h1").textContent = i18n.phrase("That code didn't work", false);
      const m = document.querySelector(".ac-msg"); if (m) m.remove();
      document.querySelector(".ac-form")?.insertAdjacentHTML("afterbegin", msgHtml(i18n.phrase("That code is wrong or has expired. Check the newest email, or send a new code.", false), "err"));
    };
    const ctl = bindCodeBoxes((c) => { document.getElementById("v-go").disabled = false; verify(c); });
    document.getElementById("code-in").addEventListener("input", (e) => { document.getElementById("v-go").disabled = e.target.value.length !== 6; });
    document.getElementById("v-go").onclick = () => ctl.value().length === 6 && verify(ctl.value());
    document.getElementById("v-back").onclick = () => { st.resendAt = 0; drawEmail(); };
    const rs = document.getElementById("v-resend");
    clearInterval(tick);
    tick = setInterval(() => { const left = Math.ceil((st.resendAt - Date.now()) / 1000); if (!rs.isConnected) return clearInterval(tick); rs.disabled = left > 0; rs.textContent = i18n.resend(left); }, 500);
    rs.onclick = async () => { rs.disabled = true; try { await Auth.call("resend", { type: "signup", email }); st.resendAt = Date.now() + 60000; ctl.clear(); toast(i18n.tr("New code sent")); } catch (err) { drawEmailCode(err.message); } };
  }
  if (previewCode) { st.e164 = "+15555550123"; drawCode(); }
  else if (st.method === "email") drawEmail(q.reset ? i18n.phrase("Your password was changed. Sign in with it.", false) : "", "ok");
  else drawPhone(q.reset ? i18n.phrase("Your password was changed. Sign in with it.", false) : "", "ok");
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
  setTitle(i18n.phrase("Keep your account safe", false));
  const draw = () => {
    const m = st.msg ? `<div class="notice ${st.kind === "err" ? "gold" : ""} ac-msg" role="alert">${esc(st.msg)}</div>` : "";
    const emailRow = st.emailDone ? `<div class="safe-row done">✓ <b>${esc(st.email)}</b></div>`
      : st.step === "email" ? ("<form id=\"sf-e\" class=\"safe-row\" novalidate><label class=\"field\"><span>" + `${i18n.ui("Your email")}` + "</span><input id=\"sf-email\" type=\"email\" dir=\"ltr\" autocomplete=\"email\" inputmode=\"email\" value=\"" + `${esc(st.newEmail)}` + "\"></label><button class=\"btn lg\" type=\"submit\">" + i18n.phrase("Send me a code", true) + "</button></form>")
      : st.step === "code" ? ("<form id=\"sf-c\" class=\"safe-row\" novalidate><p>" + i18n.phrase("We sent a 6-digit code to", true) + " <b>" + `${esc(st.newEmail)}` + "</b>.</p><label class=\"field\"><span>" + i18n.phrase("The 6-digit code", true) + "</span><input id=\"sf-code\" inputmode=\"numeric\" autocomplete=\"one-time-code\" maxlength=\"10\"></label><button class=\"btn lg\" type=\"submit\">" + i18n.phrase("Confirm my email", true) + "</button></form>")
      : ("<button class=\"safe-row btn line\" type=\"button\" id=\"sf-add-email\"><b>" + i18n.phrase("Add an email", true) + "</b><span class=\"small muted\">" + `${required ? i18n.phrase("Needed for your restaurant: sign-in help and bills go here", true) : i18n.phrase("A second way in. We send a 6-digit code to confirm it.", true)}` + "</span></button>");
    const pkRow = !pkOk ? "" : st.pkDone ? ("<div class=\"safe-row done\">✓ <b>" + i18n.phrase("%@ sign-in is on", true, `${esc(word === "a passkey" ? i18n.phrase("Passkey", false) : word)}`) + "</b></div>")
      : ("<button class=\"safe-row btn line\" type=\"button\" id=\"sf-add-pk\"" + `${st.busy ? " disabled" : ""}` + "><b>" + `${st.busy ? i18n.phrase("Adding…", true) : i18n.phrase("Use %@ next time", true, `${esc(word)}`)}` + "</b><span class=\"small muted\">" + i18n.phrase("Sign in with a look next time, without waiting for a text.", true) + "</span></button>");
    showRaw(("<div class=\"ac-page ac-one\"><div class=\"ac-main\"><h1>" + i18n.phrase("Keep your account safe", true) + "</h1>\n      <p class=\"muted ac-lead\">" + i18n.phrase("Two quick things so you can always get back in, even on a new phone or when a text doesn't come.", true) + "</p>" + `${m}` + "\n      <div class=\"panel ac-form safe\">" + `${emailRow}` + `${pkRow}` + "</div>\n      <div class=\"btnrow ac-gap\"><button class=\"btn lg\" id=\"sf-done\" type=\"button\"" + `${required && !st.emailDone ? " disabled" : ""}` + ">" + `${i18n.ui("Done")}` + "</button>" + `${required && !st.emailDone ? "" : `<button class="btn line" id="sf-later" type="button">${i18n.ui("Not now")}</button>`}` + "</div></div></div>"));
    const say = (msg, kind = "err") => { st.msg = msg; st.kind = kind; draw(); };
    const ae = document.getElementById("sf-add-email"); if (ae) ae.onclick = () => { st.step = "email"; st.msg = ""; draw(); document.getElementById("sf-email")?.focus(); };
    const fe = document.getElementById("sf-e"); if (fe) fe.onsubmit = async (e) => { e.preventDefault(); st.newEmail = val("sf-email").toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(st.newEmail)) return say(i18n.phrase("Check your email address and try again.", false));
      try { await Auth.call("user", { email: st.newEmail }, { method: "PUT", token: await Auth.token() }); st.step = "code"; say("", "ok"); document.getElementById("sf-code")?.focus(); }
      catch (err) { say(/already|exists|in use/i.test(err.message || "") ? i18n.phrase("That email is already on another account. Use another, or sign in with it.", false) : err.message || i18n.phrase("That didn't work. Try again.", false)); } };
    const fc = document.getElementById("sf-c"); if (fc) fc.onsubmit = async (e) => { e.preventDefault(); const code = digitsOf(val("sf-code")).replace(/\s+/g, "");
      if (!/^\d{6}$/.test(code)) return say(i18n.phrase("Type the 6-digit code.", false));
      try { const j = await Auth.call("verify", { type: "email_change", email: st.newEmail, token: code }); if (j.access_token) Auth.save(j); st.emailDone = true; st.email = st.newEmail; st.step = "list"; say(i18n.phrase("Your email is added.", false), "ok"); }
      catch { say(i18n.phrase("That code didn't work. It may be mistyped or too old.", false)); } };
    const ap = document.getElementById("sf-add-pk"); if (ap) ap.onclick = async () => { st.busy = true; st.msg = ""; draw();
      try { await addPasskey(); markPasskeyHere(u.id); st.pkDone = true; st.busy = false; say(i18n.phrase("%@ sign-in is on.", false, `${word === "a passkey" ? i18n.phrase("Passkey", true) : word}`), "ok"); }
      catch (err) { st.busy = false; say(err.message || i18n.phrase("That didn't work. Try again.", false)); } };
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
const NAV = [["profile", "#/account", i18n.tr("Profile")], ["saved", "#/account/saved", i18n.tr("Saved")], ["credit", "#/account/credit", CREDIT === "Early Bird credit" ? i18n.tr("Early Bird credit") : CREDIT],
["notifications", "#/account/notifications", i18n.tr("Notifications")], ["bookings", "#/bookings", i18n.language === "en" ? i18n.phrase("My bookings", false) : i18n.tr("Bookings")], ["help", "../support.html", i18n.tr("Help")]];
// The name in the menu header belongs to one signed-in user: kept with that user's id, shown only while the same user is
// signed in (web-n55-01: after a sign-out and another sign-in in the same tab, My bookings showed the last person's email).
// Whole dollars without ".00" in the invite words (web-n55-01: "$10 off", "$5 of Early Bird credit").
const dollars = (c) => i18n.money(c, "USD", true);
let who = "", whoUid = "";
const uidNow = () => Auth.session()?.user?.id || "";
const setWho = (v) => { who = v; whoUid = uidNow(); };
const whoNow = () => { const u = Auth.session()?.user; if (!u) return ""; return (u.id === whoUid && who) || u.email || prettyPhone(u.phone || "") || ""; };
// The account screens: the side menu + one column (the mock-ups' layout).
// Owner, 30 Nov 2026: "when u click to bookings u cant get back to the profile stuf easily". The same account menu is on
// every signed-in account screen (My bookings, a booking, AI bookings, change email, delete too), so Profile is one tap away.
export const acNav = (on) => ("<nav class=\"ac-nav\" aria-label=\"" + i18n.phrase("Your account", true) + "\"><p class=\"eyebrow\">" + `${esc(whoNow() || i18n.phrase("Your account", false))}` + "</p>" + `${NAV.map(([k, h, l]) => `<a href="${h}"${k === on ? ' class="on" aria-current="page"' : ""}>${esc(l)}</a>`).join("")}` + "<a class=\"ac-out\" href=\"#\" id=\"ac-out\">" + `${i18n.ui("Sign out")}` + "</a></nav>");
export const bindAcNav = () => { const out = document.getElementById("ac-out"); if (out) out.onclick = async (e) => { e.preventDefault(); setWho(""); whoUid = ""; await Auth.signOut(); navigate("#/"); }; };
const acPage = (on, inner, one = false) => {
  ensureCss();
  const nav = !one || Auth.session();   // a one-column screen still gets the menu while signed in (not after "account deleted")
  showRaw(`<div class="ac-page${nav ? "" : " ac-one"}">${nav ? acNav(on) : ""}<div class="ac-main">${inner}</div></div>`);
  bindAcNav();
};
const note = (m, k = "err") => `<div class="notice ${k === "err" ? "gold" : ""} ac-msg" role="alert">${esc(m)}</div>`;
const fmtDay = (iso) => { try { return new Date(iso).toLocaleDateString(i18n.locale, { month: "short", day: "numeric" }); } catch { return ""; } };

/* ───────────────────────────── profile ───────────────────────────── */
// "Email me Early Bird news and offers" (0298), the Settings switch: on/off is the diner's latest answer, sent with source
// "settings". Hidden if the server doesn't answer.
export function drawNewsCard() {
  const card = document.getElementById("news-card"); if (!card) return;
  rpc("email_consent", {}).then((ec) => {
    if (!ec) return;
    card.innerHTML = ("<h2>" + i18n.phrase("Emails", true) + "</h2><div class=\"ac-list\"><label class=\"ac-switch\"><div><b>" + i18n.phrase("Email me Early Bird news and offers", true) + "</b>" + `${ec.has_email ? "" : ("<span class=\"muted small\">" + i18n.phrase("Add your email to get them.", true) + "</span>")}` + "</div><span class=\"toggle\"><input type=\"checkbox\" id=\"news-sw\" " + `${ec.on ? "checked" : ""}` + "></span></label></div>");
    card.hidden = false;
    const sw = document.getElementById("news-sw");
    sw.onchange = async () => {
      sw.disabled = true;
      try { const r = await rpc("set_email_consent", { p_on: sw.checked, p_source: "settings" }); sw.checked = !!r?.on; toast(sw.checked ? i18n.phrase("You'll get Early Bird news and offers by email.", false) : i18n.phrase("No more Early Bird news and offers by email.", false)); }
      catch (e) { sw.checked = !sw.checked; toast(friendly(e)); }
      sw.disabled = false;
    };
  }).catch(() => {});
}
// What every restaurant you book sees on the booking step (0299): saved diet, allergies and considerations. Edit or clear
// here (set_booking_defaults: each key sent replaces what's saved; empty clears it; `note` works before and after 0310).
// account-allergy-01 (owner 25 Dec, "remove the alergy thing"): no Allergies field here; Save and Clear all leave out the allergies key, so the server keeps what is saved
export function drawPrefsCard() {
  const card = document.getElementById("prefs-card"); if (!card) return;
  rpc("booking_defaults", {}).then((bd) => {
    if (!bd) return;
    const diet = bd.dietary || [], noteTxt = bd.considerations ?? bd.note ?? "";
    card.innerHTML = ("<h2>" + i18n.phrase("Booking defaults", true) + "</h2><div class=\"panel ac-form\"><p class=\"muted\">" + i18n.phrase("Filled in on every booking, where you can change it for that booking.", true) + "</p>\n      <form id=\"prefs-f\" novalidate>\n        <fieldset class=\"ac-prefs\"><legend>" + i18n.phrase("Dietary needs", true) + "</legend>" + `${DIETS.map(([k, l]) => `<label><input type="checkbox" name="pf-diet" value="${k}" ${diet.includes(k) ? "checked" : ""}><span>${l}</span></label>`).join("")}` + "</fieldset>\n        <label class=\"field\"><span>" + i18n.phrase("Special considerations", true) + "</span><input id=\"pf-note\" type=\"text\" maxlength=\"120\" value=\"" + `${esc(noteTxt)}` + "\" placeholder=\"" + i18n.phrase("A quiet table, a high chair…", true) + "\"></label>\n        <div class=\"btnrow ac-gap\"><button class=\"btn sm\" type=\"submit\">" + `${i18n.ui("Save")}` + "</button><button class=\"btn line sm\" type=\"button\" id=\"pf-clear\">" + `${i18n.ui("Clear all")}` + "</button></div></form></div>");
    card.hidden = false;
    const save = async (vals) => {
      try { await rpc("set_booking_defaults", { p_defaults: vals }); toast(i18n.phrase("Saved.", false)); drawPrefsCard(); }
      catch (e) { toast(friendly(e)); }
    };
    document.getElementById("prefs-f").onsubmit = (e) => {
      e.preventDefault();
      const t = (id) => document.getElementById(id).value.trim().slice(0, 120);
      save({ dietary: [...document.querySelectorAll('input[name="pf-diet"]:checked')].map((x) => x.value), note: t("pf-note") });
    };
    document.getElementById("pf-clear").onclick = () => save({ dietary: [], note: "" });
  }).catch(() => {});
}
export async function viewAccount() {
  setTitle(i18n.tr("Profile"));
  const [p, cr, au, ps] = await Promise.all([rpc("profile"), rpc("my_credit", { p_device: deviceId }).catch(() => null), Auth.user(), rpc("my_passes", { p_device: deviceId }).catch(() => null)]);
  const passes = (ps?.passes || []).filter((x) => x.status === "available");
  const email = au?.email || "", phone = au?.phone || "", pendingEmail = au?.new_email || "";
  setWho([p.first_name, p.last_name].filter(Boolean).join(" ") || email || prettyPhone(phone) || "");
  const passCard = passes.length ? ("<section class=\"ac-sec\"><h2>" + i18n.phrase("Free booking fees", true) + "</h2><div class=\"ac-list\">" + `${passes.map((x) => ("<div><div class=\"ac-rowtop\"><b>" + `${esc(x.title)}` + "</b><b>" + i18n.phrase("Up to %@", true, `${money(x.cap_cents, x.currency)}`) + "</b></div>" + `${x.expires_at ? ("<span class=\"muted small\">" + i18n.phrase("Use by %@", true, `${esc(fmtStamp(x.expires_at))}`) + "</span>") : ""}` + "</div>")).join("")}` + "</div>\n    <p class=\"fine\" style=\"margin-top:8px\">" + i18n.phrase("Taken off your next booking fee automatically, before any credit.", true) + "</p></section>") : "";
  const codeCard = ("<section class=\"ac-sec\"><h2>" + i18n.phrase("Have a code?", true) + "</h2><div class=\"panel ac-form\"><form id=\"codef\" novalidate><label class=\"field\"><span>" + i18n.phrase("Code or invite link", true) + "</span><input id=\"code-in\" autocomplete=\"off\" autocapitalize=\"characters\" spellcheck=\"false\" placeholder=\"" + i18n.phrase("Code or invite link", true) + "\"></label><button class=\"btn sm\" type=\"submit\">" + i18n.phrase("Apply", true) + "</button></form><div id=\"code-msg\"></div></div></section>");
  const sign = ("<section class=\"ac-sec\"><h2>" + i18n.phrase("Sign-in", true) + "</h2><dl class=\"kv ac-kv\"><dt>" + i18n.phrase("Phone", true) + "</dt><dd>" + `${phone ? esc(prettyPhone(phone)) : ("<span class=\"muted\">" + i18n.phrase("Not added", true) + "</span>")}` + "</dd>\n      <dt>" + `${i18n.ui("Email")}` + "</dt><dd>" + `${email ? esc(email) : pendingEmail ? ("<span class=\"muted\">" + i18n.phrase("Waiting for you to confirm %@", true, `${esc(pendingEmail)}`) + "</span>") : ("<span class=\"muted\">" + i18n.phrase("Not added", true) + "</span>")}` + "</dd></dl>\n    <p class=\"muted ac-gap\">" + `${!email ? i18n.phrase("Add an email and a password to sign in with them too, in the app or on the website. It stays the same account, with the same bookings and balance.", true) : !phone ? i18n.phrase("Add your phone number to sign in with a texted code too. It stays the same account.", true) : i18n.phrase("You can sign in either way. It is the same account.", true)}` + "</p>\n    <div id=\"link-area\" class=\"ac-gap\">" + `${!email && !pendingEmail ? ("<button class=\"btn line sm\" id=\"add-email\" type=\"button\">" + i18n.phrase("Add email and password", true) + "</button>") : !phone ? ("<button class=\"btn line sm\" id=\"add-phone\" type=\"button\">" + i18n.phrase("Add phone number", true) + "</button>") : ""}` + `${email && window.EB_FEATURES?.emailChange ? ("<div class=\"btnrow\"><a class=\"btn line sm\" href=\"#/account/email\">" + i18n.phrase("Change my email", true) + "</a></div>") : ""}` + "</div></section>");
  acPage("profile", ("<h1>" + `${i18n.ui("Profile")}` + "</h1>\n    <section class=\"ac-sec\"><h2>" + i18n.phrase("You", true) + "</h2><div class=\"panel ac-form\"><form id=\"namef\" novalidate>\n      <label class=\"field\"><span>" + `${i18n.ui("First name")}` + "</span><input id=\"nm-first\" autocomplete=\"given-name\" maxlength=\"60\" value=\"" + `${esc(p.first_name || "")}` + "\"></label>\n      <label class=\"field\"><span>" + i18n.phrase("Last name", true) + "</span><input id=\"nm-last\" autocomplete=\"family-name\" maxlength=\"60\" value=\"" + `${esc(p.last_name || "")}` + "\"></label>\n      <button class=\"btn sm\" type=\"submit\">" + `${i18n.ui("Save")}` + "</button></form></div></section>\n    <section class=\"ac-sec\" id=\"prefs-card\" hidden></section>\n    " + `${sign}` + "\n    " + `${cr ? ("<section class=\"ac-sec\"><h2>" + `${esc(CREDIT)}` + "</h2><p class=\"bk-bal\">" + `${money(cr.balance_cents, cr.currency)}` + "</p>" + `${cr.pending_cents ? ("<p class=\"muted small\">" + i18n.phrase("%@ pending (available after your visit)", true, `${money(cr.pending_cents, cr.currency)}`) + "</p>") : ""}` + "\n      <p class=\"muted\">" + i18n.phrase("Credit from a cancellation is used first on your next booking fee. Credit you earn is used only when it covers a whole booking fee. It's for booking fees only and has no cash value.", true) + " <a class=\"link\" href=\"../credit-terms.html\">" + i18n.phrase("%@ terms", true, `${esc(CREDIT)}`) + "</a></p>\n      <div class=\"btnrow ac-gap\"><a class=\"btn line sm\" href=\"#/account/credit\">" + i18n.phrase("See history", true) + "</a></div></section>") : ("<section class=\"ac-sec\"><h2>" + `${esc(CREDIT)}` + "</h2><p class=\"muted\">" + i18n.phrase("We couldn't load your balance.", true) + " <a class=\"link\" href=\"#/account/credit\">" + `${i18n.ui("Try again")}` + "</a></p></section>")}` + "\n    " + `${passCard}` + `${codeCard}` + "\n    <section class=\"ac-sec\" id=\"news-card\" hidden></section>\n    <section class=\"ac-sec\"><h2>" + `${i18n.ui("Account")}` + "</h2><div class=\"btnrow\"><a class=\"btn line sm\" href=\"#/account/delete\">" + i18n.phrase("Delete my account", true) + "</a></div></section>"));
  // guest-paths-01 (owner 25 Dec 2026, "i like all of them build then get live"): no "More" block and no second Sign out on Profile; Saved, Notifications, Help and Sign out are in the menu above
  document.getElementById("namef").onsubmit = async (e) => {
    e.preventDefault();
    // settings-qa: a first name is needed (a blank one saved and showed "Saved."); one tap, one save.
    const first = val("nm-first").trim(), last = val("nm-last").trim(), b = e.submitter || e.target.querySelector("button");
    if (!first) { toast(i18n.phrase("Type your first name.", false)); return; }
    if (b) b.disabled = true;
    try { await rpc("save_profile", { p_first: first, p_last: last }); toast(i18n.phrase("Saved.", false)); }
    catch (err) { toast(friendly(err)); }
    finally { if (b) b.disabled = false; }
  };
  drawNewsCard();
  drawPrefsCard();
  rpc("ai_booking_status").then((a) => { const el = document.getElementById("ai-state"); if (el && a) el.textContent = a.enabled ? i18n.phrase("On · %@", false, `${a.card ? `${cap(a.card.brand || "card")} •• ${a.card.last4}` : i18n.phrase("no card", true)}`) : i18n.phrase("Off", false); }).catch(() => {});
  document.getElementById("codef").onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById("code-in"), out = document.getElementById("code-msg"), btn = e.target.querySelector("button");
    const code = inp.value.trim();
    if (!code) { out.innerHTML = note(i18n.phrase("Type or paste your code.", false)); inp.focus(); return; }
    btn.disabled = true;
    try {
      const r = await rpc("redeem_code", { p_code: code, p_device: deviceId });
      if (r.ok) { toast(r.message || i18n.phrase("Code added.", false)); return route(); }
      out.innerHTML = note(r.message || i18n.phrase("That code didn't work.", false));
    } catch (err) { out.innerHTML = note(friendly(err)); }
    btn.disabled = false;
  };
  const area = document.getElementById("link-area");
  const ae = document.getElementById("add-email");
  if (ae) ae.onclick = () => {
    area.innerHTML = ("<div class=\"panel ac-form\"><form id=\"ef\" novalidate><label class=\"field\"><span>" + `${i18n.ui("Email")}` + "</span><input id=\"l-email\" type=\"email\" dir=\"ltr\" autocomplete=\"email\" inputmode=\"email\" required></label>\n      <label class=\"field\"><span>" + `${i18n.ui("Password")}` + "</span><input id=\"l-pw\" type=\"password\" autocomplete=\"new-password\" minlength=\"8\" required><span class=\"hint\">" + i18n.phrase("8 or more characters. You'll use it with this email to sign in.", true) + "</span></label>\n      <div id=\"l-msg\"></div><button class=\"btn sm\" id=\"l-go\" type=\"submit\">" + i18n.phrase("Add email", true) + "</button></form></div>");
    document.getElementById("ef").onsubmit = async (e) => {
      e.preventDefault();
      const em = val("l-email"), pw = document.getElementById("l-pw").value, m = document.getElementById("l-msg");
      if (!/^\S+@\S+\.\S+$/.test(em)) return (m.innerHTML = note(i18n.phrase("Check your email address and try again.", false)));
      if (pw.length < 8) return (m.innerHTML = note(i18n.phrase("Choose a longer password (8+ characters).", false)));
      const b = document.getElementById("l-go"); b.disabled = true; b.textContent = i18n.tr("One moment…");
      try { await Auth.addEmail(em, pw); area.innerHTML = note(i18n.phrase("We emailed a link to %@. Open it to finish: after that you can sign in with this email and password.", false, `${em}`), "ok"); }
      catch (err) { b.disabled = false; b.textContent = i18n.phrase("Add email", false); m.innerHTML = note(err.code === "email_exists" ? i18n.phrase("That email already belongs to another Early Bird account.", false) : err.message); }
    };
  };
  const ap = document.getElementById("add-phone");
  if (ap) ap.onclick = () => {
    area.innerHTML = ("<div class=\"panel ac-form\"><form id=\"pf2\" novalidate><label class=\"field\"><span>" + `${i18n.ui("Phone number")}` + "</span><input id=\"l-num\" type=\"tel\" dir=\"ltr\" inputmode=\"tel\" autocomplete=\"tel\" placeholder=\"+1 310 555 0101\"></label>\n      <div id=\"l-msg\"></div><button class=\"btn sm\" id=\"l-go\" type=\"submit\">" + i18n.phrase("Send code", true) + "</button></form></div>");
    document.getElementById("pf2").onsubmit = async (e) => {
      e.preventDefault();
      const num = normalisePhone(val("l-num")), m = document.getElementById("l-msg");
      if (!num) return (m.innerHTML = note(i18n.phoneHint));
      const b = document.getElementById("l-go"); b.disabled = true; b.textContent = i18n.tr("Sending…");
      try { await Auth.addPhone(num); } catch (err) { b.disabled = false; b.textContent = i18n.phrase("Send code", false); return (m.innerHTML = note(err.message)); }
      area.innerHTML = ("<p>" + i18n.phrase("We texted a 6-digit code to %@.", true, `${esc(prettyPhone(num))}`) + "</p>" + `${codeBoxesHtml()}` + "<div id=\"l-msg\" style=\"margin-top:10px\"></div>");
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
  const fn = { saved: viewSaved, rewards: viewCreditHistory /* puck-web-01: Venuu is its own app */, credit: viewCreditHistory, notifications: viewNotifications, email: window.EB_FEATURES?.emailChange ? viewChangeEmail : null, delete: viewDeleteAccount }[name];
  if (!fn) return acPage("", ("<h1>" + i18n.phrase("Page not found", true) + "</h1><p class=\"ac-lead muted\">" + i18n.phrase("That page isn't here.", true) + " <a class=\"link\" href=\"#/account\">" + i18n.phrase("Back to your profile", true) + "</a></p>"));
  return fn(q, { au, p });
}

async function viewSaved() {
  setTitle(i18n.tr("Saved"));
  const r = await rpc("saved", {});
  let places = r?.places || [], dishes = r?.dishes || [];
  const draw = (tab = "pl") => {
    acPage("saved", ("<h1>" + `${i18n.ui("Saved")}` + "</h1><p class=\"muted ac-lead\">" + i18n.phrase("Places and dishes you've hearted.", true) + "</p>\n      <div class=\"ac-tabs\"><button class=\"chip " + `${tab === "pl" ? "on" : ""}` + "\" data-tab=\"pl\" type=\"button\">" + `${i18n.ui("Places")}` + " (" + `${places.length}` + ")</button><button class=\"chip " + `${tab === "di" ? "on" : ""}` + "\" data-tab=\"di\" type=\"button\">" + `${i18n.ui("Dishes")}` + " (" + `${dishes.length}` + ")</button></div>\n      <div class=\"ac-tab\" " + `${tab === "pl" ? "" : "hidden"}` + ">" + `${places.length ? `<div class="ac-cards">${places.map((x) => ("<div class=\"ac-card\"><a href=\"#/r/" + `${esc(x.slug || "id:" + x.venue_id)}` + "\" class=\"ac-card\">" + `${x.photo ? `<div class="ph"><img src="${esc(x.photo)}" alt="" loading="lazy" onerror="this.remove()"></div>` : ""}` + "<div><b>" + `${esc(x.name)}` + "</b><div class=\"muted small\">" + `${esc(x.area || "")}` + "</div>" + `${x.has_deal && x.listable ? ("<span class=\"deal\">" + i18n.phrase("Deal on Early Bird", true) + "</span>") : ""}` + "</div></a><div><button class=\"btn line sm\" data-unplace=\"" + `${esc(x.venue_id)}` + "\" type=\"button\">" + i18n.phrase("♥ Remove", true) + "</button></div></div>")).join("")}</div>`
        : ("<div class=\"panel ac-empty center\"><h3>" + i18n.phrase("No places saved", true) + "</h3><p class=\"muted\">" + i18n.phrase("Tap the ♡ on a place to keep it here.", true) + "</p><a class=\"btn line sm\" href=\"#/\">" + i18n.phrase("Find a table", true) + "</a></div>")}` + "</div>\n      <div class=\"ac-tab\" " + `${tab === "di" ? "" : "hidden"}` + ">" + `${dishes.length ? `<div class="panel">${dishes.map((d) => ("<div class=\"dish\"><div><b>" + `${esc(d.name)}` + "</b><div class=\"d\">" + `${esc(d.description || "")}` + `${d.description ? " · " : ""}` + "<a class=\"link\" href=\"#/r/" + `${esc("id:" + d.venue_id)}` + "\">" + `${esc(d.venue_name || "")}` + "</a></div></div><div>" + `${d.price_minor ? `<b>${money(d.price_minor, d.currency ?? d.menu_currency ?? null)}</b> ` : ""}` + "<button class=\"ac-heart\" data-undish=\"" + `${esc(d.id)}` + "\" data-v=\"" + `${esc(d.venue_id)}` + "\" type=\"button\" aria-label=\"" + i18n.phrase("Remove from saved", true) + "\">♥</button></div></div>")).join("")}</div>`
        : ("<div class=\"panel ac-empty center\"><h3>" + i18n.phrase("No dishes saved", true) + "</h3><p class=\"muted\">" + i18n.phrase("Tap the ♡ on a dish to keep it here.", true) + "</p></div>")}` + "</div>"));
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
  acPage("credit", ("<h1>" + `${esc(CREDIT)}` + "</h1><p class=\"bk-bal\">" + `${money(cr.balance_cents, cr.currency)}` + "</p>" + `${cr.pending_cents ? ("<p class=\"muted small\">" + i18n.phrase("%@ pending (available after your visit)", true, `${money(cr.pending_cents, cr.currency)}`) + "</p>") : ""}` + "\n    <p class=\"muted\">" + i18n.phrase("Pays booking fees only. It comes from cancellations, invites and offers.", true) + " <a class=\"link\" href=\"../credit-terms.html\">" + i18n.phrase("%@ terms", true, `${esc(CREDIT)}`) + "</a></p>\n    <div class=\"notice ac-gap\">" + i18n.phrase("You can use it at checkout when you pay the booking fee.", true) + "</div>\n    " + `${(cr.credits || []).length ? ("<section class=\"ac-sec\"><h2>" + i18n.phrase("Use soonest", true) + "</h2><div class=\"ac-list\">" + `${cr.credits.map((c) => `<div><div class="ac-rowtop"><b>${esc(c.title)}</b><b>${money(c.cents, c.currency ?? cr.currency)}</b></div><span class="muted small">${c.pending ? i18n.phrase("Pending", true) : c.expires_at ? (i18n.phrase("Use by", false) + " ") + esc(fmtStamp(c.expires_at)) : ""}</span></div>`).join("")}` + "</div></section>") : ""}` + "\n    <section class=\"ac-sec\"><h2>" + i18n.phrase("History", true) + "</h2>" + `${act.length ? `<div class="ac-list">${act.map((a) => { const c = a.cents ?? a.amount_cents ?? (a.amount != null ? Math.round(a.amount * 100) : 0); return `<div><div class="ac-rowtop"><b>${esc(a.title || a.label || a.kind || "")}</b><b class="${c < 0 ? "" : "tag-ok"}">${c < 0 ? "−" : "+"}${money(Math.abs(c), a.currency ?? cr.currency)}</b></div><span class="muted small">${a.at || a.created_at || a.date ? esc(fmtDay(a.at || a.created_at || a.date)) : ""}</span></div>`; }).join("")}</div>` : `<p class="muted">${i18n.ui("Nothing yet.")}</p>`}` + "</section>"));
}

async function viewInviteFriends() {
  setTitle(i18n.phrase("Invite friends", false));
  const r = await rpc("my_referrals", { p_device: deviceId });
  if (!r?.enabled) return acPage("invite", ("<h1>" + i18n.phrase("Invite friends", true) + "</h1><p class=\"muted ac-lead\">" + i18n.phrase("Invites are off right now.", true) + "</p>"));
  const link = r.link || "", ref = r.referrer_cents;
  acPage("invite", ("<h1>" + i18n.phrase("Invite friends", true) + "</h1><div class=\"panel ac-form ac-gap\"><h3>" + i18n.phrase("You get %@%@ when a friend you invite books.", true, `${ref ? dollars(ref) + (i18n.language==="en" ? " of " : " ") : ""}`, `${r.referrer_kind === "credit" ? esc(CREDIT) : i18n.phrase("a reward", true)}`) + "</h3>\n    <p class=\"muted\">" + i18n.phrase("Share your link. You get your reward when they book in their first 3 days. It's taken back if that booking is cancelled, refunded or a no-show.", true) + "</p>\n    <label class=\"field\"><span>" + i18n.phrase("Your invite link", true) + "</span><input id=\"inv-link\" readonly value=\"" + `${esc(link)}` + "\"></label>\n    <div class=\"btnrow ac-gap\"><button class=\"btn\" id=\"inv-copy\" type=\"button\">" + i18n.phrase("Copy my invite link", true) + "</button>" + `${navigator.share ? `<button class="btn line" id="inv-share" type="button">${i18n.ui("Share")}</button>` : ""}` + "</div></div>\n    " + `${r.earned_cents ? ("<p class=\"ac-gap\">" + i18n.phrase("You've earned", true) + " <b>" + `${money(r.earned_cents, r.currency)}` + "</b> " + i18n.phrase("from %@ friend%@.", true, `${r.counts?.paid || 0}`, `${(r.counts?.paid || 0) === 1 ? "" : "s"}`) + "</p>") : ""}` + "\n    <section class=\"ac-sec\"><h2>" + `${i18n.ui("How it works")}` + "</h2><ol class=\"steps-list\"><li><div><b>" + i18n.phrase("Send your link", true) + "</b><span class=\"muted\">" + i18n.phrase("By text, email or any app.", true) + "</span></div></li><li><div><b>" + i18n.phrase("They book a table", true) + "</b><span class=\"muted\">" + i18n.phrase("In their first 3 days.", true) + "</span></div></li><li><div><b>" + i18n.phrase("You get credit", true) + "</b><span class=\"muted\">" + i18n.phrase("It pays booking fees only.", true) + "</span></div></li></ol>" + `${r.monthly_cap ? ("<p class=\"fine ac-gap\">" + i18n.phrase("Up to %@ friends a month.", true, `${r.monthly_cap}`) + "</p>") : ""}` + "</section>"));
  document.getElementById("inv-copy").onclick = async () => { try { await navigator.clipboard.writeText(link); toast(i18n.phrase("Copied.", false)); } catch { document.getElementById("inv-link").select(); } };
  const sh = document.getElementById("inv-share"); if (sh) sh.onclick = () => navigator.share({ title: "Early Bird", text: i18n.phrase("Join me on Early Bird:", false), url: link }).catch(() => {});
}

// Notifications: the app's push choices (api.push_preferences / save_push_preferences) and restaurant messages (api.message_prefs).
async function viewNotifications() {
  setTitle(i18n.tr("Notifications"));
  const [pp, mp] = [await rpc("push_preferences", {}), null];   // unsub-live-01: live has no api.message_prefs, so no restaurant-messages part
  const SW = [["bookings", "p_bookings", i18n.phrase("Booking confirmed, changed or canceled", false), i18n.phrase("So you always know where you stand.", false)], ["reminders", "p_reminders", i18n.phrase("Before you go", false), i18n.phrase("A nudge before your table.", false)],
    ["credit", "p_credit", i18n.phrase("%@ added", false, `${CREDIT}`), i18n.phrase("When credit lands in your account.", false)], ["restaurant", "p_restaurant", i18n.phrase("Messages from restaurants", false), i18n.phrase("Replies and notes about your visit.", false)],
    ["offers", "p_offers", i18n.phrase("Offers", false), i18n.phrase("Deals from places you've been.", false)], ["deals_saved", "p_deals_saved", i18n.phrase("Deals at places you saved", false), i18n.phrase("When a saved place has a deal.", false)], ["friends", "p_friends", i18n.phrase("Friends", false), i18n.phrase("When friends join or invite you.", false)]];
  const sw = (k, p, t, d) => `<label class="ac-switch"><div><b>${esc(t)}</b><span class="muted small">${esc(d)}</span></div><span class="toggle"><input type="checkbox" data-k="${p}" ${pp[k] ? "checked" : ""}></span></label>`;
  const choices = { off: i18n.phrase("Off", false), weekly: i18n.phrase("Once a week", false), as_it_happens: i18n.phrase("As it happens", false) };
  acPage("notifications", ("<h1>" + `${i18n.ui("Notifications")}` + "</h1><p class=\"muted ac-lead\">" + i18n.phrase("Choose what we send you.", true) + "</p>\n    <section class=\"ac-sec\"><h2>" + i18n.phrase("On your phone", true) + "</h2>" + `${pp.devices ? "" : ("<p class=\"muted ac-msg\">" + i18n.phrase("These go to the Early Bird app. Install it and sign in to get them.", true) + "</p>")}` + "<div class=\"ac-list\">" + `${SW.slice(0, 3).map((x) => sw(...x)).join("")}` + "</div></section>\n    <section class=\"ac-sec\"><h2>" + i18n.phrase("Offers and more", true) + "</h2><div class=\"ac-list\">" + `${SW.slice(3).map((x) => sw(...x)).join("")}` + "</div></section>\n    " + `${mp ? ("<section class=\"ac-sec\"><h2>" + i18n.phrase("Messages from restaurants", true) + "</h2><div class=\"panel ac-form\"><label class=\"field\"><span>" + i18n.phrase("How often", true) + "</span><select id=\"mp-overall\">" + `${(mp.choices || []).map((c) => `<option value="${esc(c)}" ${mp.overall === c ? "selected" : ""}>${esc(choices[c] || c)}</option>`).join("")}` + "</select></label><p class=\"fine\" style=\"margin-top:8px\">" + `${esc(mp.safety || "")}` + "</p></div></section>") : ""}` + "\n    <section class=\"ac-sec\" id=\"news-card\" hidden></section>"));
  document.querySelectorAll("input[data-k]").forEach((i) => (i.onchange = async () => {
    i.disabled = true;
    try { await rpc("save_push_preferences", { [i.dataset.k]: i.checked }); toast(i18n.phrase("Saved.", false)); } catch (e) { i.checked = !i.checked; toast(friendly(e)); }
    i.disabled = false;
  }));
  const mo = document.getElementById("mp-overall");
  // settings-qa: like the switches above, a failed save puts the old choice back (it kept the unsaved one).
  if (mo) { let saved = mo.value; mo.onchange = async () => {
    mo.disabled = true;
    try { await rpc("save_message_prefs", { p_overall: mo.value }); saved = mo.value; toast(i18n.phrase("Saved.", false)); } catch (e) { mo.value = saved; toast(friendly(e)); }
    mo.disabled = false;
  }; }
  drawNewsCard();
}

// Change the sign-in email: a code to the OLD address, then one to the NEW one (0402_signin_email_change). Auth sends both
// codes; api.email_change_old_verify / email_change_check_new decide the order and refuse an address another account uses.
async function viewChangeEmail(q, { au }) {
  setTitle(i18n.phrase("Change your email", false));
  const old = au?.email || "";
  if (!old) return acPage("", ("<h1>" + i18n.phrase("Change your sign-in email", true) + "</h1><p class=\"ac-lead muted\">" + i18n.phrase("You don't have an email on this account yet.", true) + " <a class=\"link\" href=\"#/account\">" + i18n.phrase("Add one on your profile.", true) + "</a></p>"), true);
  const st = { step: 1, sent: false, newEmail: "" };
  const authReq = async (path, method, body) => {
    const t = await Auth.token();
    const res = await fetch(`${CFG.url}/auth/v1/${path}`, { method, headers: { apikey: CFG.key, Authorization: `Bearer ${t}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }).catch(() => { throw new ApiError("offline", i18n.phrase("No connection. Check your internet and try again.", false)); });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(j.error_code || "auth_failed", j.msg || j.error_description || i18n.phrase("That didn't work. Try again.", false), res.status);
    return j;
  };
  const REASON = { wrong_code: i18n.phrase("That code didn't work. It may be mistyped or too old.", false), code_expired: i18n.phrase("That code ran out. Ask for a new one.", false), too_many_tries: i18n.phrase("Too many tries. Ask for a new code and try again.", false), start_again: i18n.phrase("Please start again from the first step.", false), bad_email: i18n.phrase("Check the new email address.", false), same_email: i18n.phrase("That's your current email.", false), email_in_use: i18n.phrase("That email already belongs to another Early Bird account.", false), no_email: i18n.phrase("This account has no email to change.", false) };
  const draw = (msg = "", kind = "err") => {
    if (st.step === 1) {
      acPage("", ("<h1>" + i18n.phrase("Change your sign-in email", true) + "</h1><p class=\"muted ac-lead\">" + i18n.phrase("Two codes: first to your current email, then to the new one.", true) + "</p><div class=\"progress\"><i class=\"on\"></i><i></i></div><p class=\"stepnum\">" + i18n.phrase("Step 1 of 2", true) + "</p>\n        <div class=\"panel ac-form ac-gap\">" + `${msg ? note(msg, kind) : ""}` + "<p>" + i18n.phrase("We'll send a code to your current email,", true) + " <b>" + `${esc(old)}` + "</b>" + i18n.phrase(", to check it's you.", true) + "</p>\n        " + `${st.sent ? ("<form id=\"ce1\" novalidate><label class=\"field\"><span>" + i18n.phrase("Your new email", true) + "</span><input id=\"ce-new\" type=\"email\" dir=\"ltr\" autocomplete=\"off\" inputmode=\"email\" value=\"" + `${esc(st.newEmail)}` + "\"></label>\n          <label class=\"field\"><span>" + i18n.phrase("The 6-digit code we sent to your current email", true) + "</span><input id=\"ce-old\" inputmode=\"numeric\" autocomplete=\"one-time-code\" maxlength=\"10\"><span class=\"hint\">" + i18n.phrase("Didn't get it? Check spam, or", true) + " <button class=\"linklike\" type=\"button\" id=\"ce-again\">" + i18n.phrase("send it again", true) + "</button>.</span></label>\n          <button class=\"btn lg\" type=\"submit\">" + `${i18n.ui("Next")}` + "</button></form>") : ("<button class=\"btn lg\" id=\"ce-send\" type=\"button\">" + i18n.phrase("Send me a code", true) + "</button>")}` + "</div>\n        <p class=\"ac-note\"><a class=\"link\" href=\"#/account\">" + i18n.phrase("Keep my email", true) + "</a></p>"), true);
      const send = async (btn) => { btn.disabled = true; try { await authReq("reauthenticate", "GET"); await rpc("email_change_old_sent"); st.sent = true; draw(i18n.phrase("We sent a code to your current email.", false), "ok"); } catch (e) { btn.disabled = false; draw(e.message || friendly(e)); } };
      const sb = document.getElementById("ce-send"); if (sb) sb.onclick = () => send(sb);
      const ag = document.getElementById("ce-again"); if (ag) ag.onclick = () => send(ag);
      const f = document.getElementById("ce1");
      if (f) f.onsubmit = async (e) => {
        e.preventDefault();
        st.newEmail = val("ce-new").toLowerCase(); const code = val("ce-old");
        if (!/^\S+@\S+\.\S+$/.test(st.newEmail)) return draw(i18n.phrase("Check the new email address.", false));
        if (!/^\d{6}$/.test(code)) return draw(i18n.phrase("Type the 6-digit code.", false));
        try {
          const a = await rpc("email_change_old_verify", { p_code: code }); if (!a?.ok) return draw(REASON[a?.reason] || i18n.phrase("That code didn't work.", false));
          const c = await rpc("email_change_check_new", { p_email: st.newEmail }); if (!c?.ok) return draw(REASON[c?.reason] || i18n.phrase("That email didn't work.", false));
          await authReq("user", "PUT", { email: c.email || st.newEmail });
          st.step = 2; draw();
        } catch (err) { draw(err.message || friendly(err)); }
      };
    } else {
      acPage("", ("<h1>" + i18n.phrase("Change your sign-in email", true) + "</h1><div class=\"progress\"><i class=\"on\"></i><i class=\"on\"></i></div><p class=\"stepnum\">" + i18n.phrase("Step 2 of 2", true) + "</p>\n        <div class=\"panel ac-form ac-gap\">" + `${msg ? note(msg, kind) : ""}` + "<form id=\"ce2\" novalidate><p>" + i18n.phrase("Now we've sent a code to", true) + " <b>" + `${esc(st.newEmail)}` + "</b>.</p>\n        <label class=\"field\"><span>" + i18n.phrase("The 6-digit code we sent to the new email", true) + "</span><input id=\"ce-code\" inputmode=\"numeric\" autocomplete=\"one-time-code\" maxlength=\"10\"><span class=\"hint\">" + i18n.phrase("Didn't get it? Check spam, or", true) + " <button class=\"linklike\" type=\"button\" id=\"ce-again2\">" + i18n.phrase("send it again", true) + "</button>.</span></label>\n        <button class=\"btn lg\" type=\"submit\">" + i18n.phrase("Change my email", true) + "</button></form></div>"), true);
      document.getElementById("ce-again2").onclick = async () => { try { await authReq("user", "PUT", { email: st.newEmail }); draw(i18n.phrase("We sent a new code.", false), "ok"); } catch (e) { draw(e.message); } };
      document.getElementById("ce2").onsubmit = async (e) => {
        e.preventDefault();
        const code = val("ce-code"); if (!/^\d{6}$/.test(code)) return draw(i18n.phrase("Type the 6-digit code.", false));
        try { const j = await Auth.call("verify", { type: "email_change", email: st.newEmail, token: code }); if (j.access_token) Auth.save(j); toast(i18n.phrase("Your sign-in email is changed.", false)); navigate("#/account"); }
        catch (err) { draw(/email_in_use|already/i.test(err.message || "") ? REASON.email_in_use : i18n.phrase("That code didn't work. It may be mistyped or too old.", false)); }
      };
    }
  };
  draw();
}

async function viewDeleteAccount() {
  setTitle(i18n.phrase("Delete your account", false));
  acPage("", ("<h1>" + i18n.phrase("Delete your account", true) + "</h1><div class=\"panel ac-form ac-gap\"><p>" + i18n.phrase("This closes your Early Bird account.", true) + "</p>\n    <ul class=\"ac-how\"><li>" + i18n.phrase("Your bookings, saved places and credit go with it.", true) + "</li><li>" + i18n.phrase("Upcoming bookings are canceled first. The usual cancellation rules apply to any fee.", true) + "</li><li>" + i18n.phrase("It can't be undone.", true) + "</li></ul>\n    <div id=\"del-msg\"></div><label class=\"check\"><input type=\"checkbox\" id=\"del-ok\"><span>" + i18n.phrase("I understand and want to delete my account.", true) + "</span></label>\n    <div class=\"btnrow ac-gap\"><button class=\"btn navy\" id=\"del-go\" type=\"button\" disabled>" + i18n.phrase("Delete my account", true) + "</button><a class=\"btn line\" href=\"#/account\">" + i18n.phrase("Keep my account", true) + "</a></div></div>"), true);
  const ok = document.getElementById("del-ok"), go = document.getElementById("del-go");
  ok.onchange = () => (go.disabled = !ok.checked);
  go.onclick = async () => {
    go.disabled = true; go.textContent = i18n.phrase("Deleting…", false);
    try {
      await rpc("delete_my_account");
      Auth.save(null);
      acPage("", ("<h1>" + i18n.phrase("Your account is deleted", true) + "</h1><div class=\"panel ac-form center ac-gap\"><p>" + i18n.phrase("It's done. You're signed out, and we've closed your account.", true) + "</p><div class=\"btnrow ac-gap\"><a class=\"btn\" href=\"#/\">" + i18n.phrase("Back to Early Bird", true) + "</a></div></div>"), true);
    } catch (e) { go.disabled = false; go.textContent = i18n.phrase("Delete my account", false); document.getElementById("del-msg").innerHTML = note(friendly(e)); }
  };
}

/* ───────────────────────────── Profile → AI bookings (0213/0216, backend/AI_BOOKINGS.md) ─────────────────────────────
   One switch (off by default), the card that pays booking fees, two limits, the assistants connected to this account
   (Supabase Auth OAuth grants) and what they booked. The card is saved with Stripe's Payment Element in setup mode
   (pay: card_setup → confirmSetup → card_saved); the assistant never sees the card number. */
export async function viewAiBookings() {
  setTitle(i18n.phrase("AI bookings", false));
  const authFetch = async (path, method = "GET") => {
    const token = await Auth.token();
    const r = await fetch(`${CFG.url}/auth/v1${path}`, { method, headers: { apikey: CFG.key, Authorization: `Bearer ${token}` } });
    if (r.status === 404) return null;   // OAuth server off (the local test stack)
    if (!r.ok) throw new ApiError(`http_${r.status}`, i18n.phrase("That didn't work. Try again.", false));
    return r.status === 204 ? true : r.json().catch(() => true);
  };
  const [st, hist, grants] = await Promise.all([rpc("ai_booking_status"), rpc("ai_booking_history").catch(() => []), authFetch("/user/oauth/grants").catch(() => null)]);
  const A = { st, hist: hist || [], grants: Array.isArray(grants) ? grants : grants?.grants || [], msg: "", adding: false };
  const cardTxt = (c) => `${cap(c.brand || i18n.phrase("Card", false))} •• ${esc(c.last4)}${c.exp_month ? ` <span class="muted">· ${String(c.exp_month).padStart(2, "0")}/${String(c.exp_year).slice(-2)}</span>` : ""}`;
  const gName = (g) => g.client?.client_name || g.client?.name || g.client_name || g.name || i18n.phrase("An assistant", false);
  const gId = (g) => g.client?.client_id || g.client?.id || g.client_id || g.id;
  const who = (c) => (/claude/i.test(c || "") ? "Claude" : /chatgpt|openai/i.test(c || "") ? "ChatGPT" : i18n.phrase("An assistant", false));
  let stripe = null, elements = null;

  function draw() {
    const s = A.st, on = !!s.enabled;
    acPage("", ("<p style=\"margin:10px 0 0\"><a href=\"#/account\">" + i18n.phrase("‹ Profile", true) + "</a></p>\n      <h1 class=\"display\" style=\"margin:8px 0 6px\">" + i18n.phrase("AI bookings", true) + "</h1>\n      <p class=\"muted\" style=\"margin:0 0 16px\">" + i18n.phrase("Let AI assistants book for you. When you ask Claude or ChatGPT for a table, they can book it and pay the booking fee with this card. They never see your card number. Off by default.", true) + "</p>\n      " + `${A.msg ? `<div class="msg err" role="alert">${esc(A.msg)}</div>` : ""}` + "\n      <div class=\"card aiswitch\"><div><b>" + i18n.phrase("Let assistants book and pay", true) + "</b><small>" + `${on ? i18n.phrase("On. An assistant asks you to confirm each booking in the chat first.", true) : s.card ? i18n.phrase("Off. Assistants send you a link to book instead.", true) : i18n.phrase("Add a card to switch this on.", true)}` + "</small></div>\n        <button type=\"button\" class=\"sw\" id=\"ai-sw\" role=\"switch\" aria-checked=\"" + `${on}` + "\" aria-label=\"" + i18n.phrase("Let assistants book and pay", true) + "\"><i></i></button></div>\n      <div class=\"card\"><div class=\"title\">" + i18n.phrase("Card for booking fees", true) + "</div>\n        " + `${A.adding ? ("<div id=\"ai-pe\" style=\"margin:10px 0\"></div><div id=\"ai-pe-msg\"></div><div class=\"actions\"><button class=\"btn\" id=\"ai-save\" type=\"button\">" + i18n.phrase("Save card", true) + "</button><button class=\"btn grey\" id=\"ai-cancel\" type=\"button\">" + `${i18n.ui("Cancel")}` + "</button></div><p class=\"tiny muted\" style=\"margin:8px 0 0\">" + i18n.phrase("By saving it, you let Early Bird charge this card later for the booking fee on bookings an assistant makes for you, after you confirm each one in the chat and within your limits. Stored by Stripe; Early Bird keeps only the brand, last 4 digits and expiry.", true) + "</p>")
          : s.card ? ("<div class=\"item\"><div><span>" + `${cardTxt(s.card)}` + "</span></div></div><div class=\"actions\"><button class=\"btn pale\" id=\"ai-add\" type=\"button\">" + i18n.phrase("Replace card", true) + "</button><button class=\"btn grey\" id=\"ai-rm\" type=\"button\">" + `${i18n.ui("Remove")}` + "</button></div>")
          : ("<p class=\"small muted\" style=\"margin:6px 0 10px\">" + i18n.phrase("No card yet.", true) + "</p><button class=\"btn pale\" id=\"ai-add\" type=\"button\">" + `${i18n.ui("Add a card")}` + "</button>")}` + "</div>\n      <div class=\"card\"><div class=\"title\">" + i18n.phrase("Limits", true) + "</div>\n        <div class=\"ai-lim\"><label for=\"ai-party\">" + i18n.phrase("Biggest party", true) + "</label><select id=\"ai-party\">" + `${Array.from({ length: BOOKING_PARTY_MAX }, (_, i) => `<option value="${i + 1}" ${i + 1 === clampParty(s.max_party, BOOKING_PARTY_MAX) ? "selected" : ""}>${i + 1} ${i ? i18n.phrase("diners", true) : i18n.phrase("diner", true)}</option>`).join("")}` + "</select></div>\n        <div class=\"ai-lim\"><label for=\"ai-fee\">" + i18n.phrase("Highest booking fee", true) + "</label><span class=\"ai-money\">$<input id=\"ai-fee\" type=\"number\" inputmode=\"numeric\" min=\"0\" max=\"200\" step=\"1\" value=\"" + `${Math.round((s.max_fee_cents ?? 3000) / 100)}` + "\"></span></div>\n        <p class=\"small muted\" style=\"margin:8px 0 10px\">" + i18n.phrase("Bigger parties or higher fees get a link to book yourself instead.", true) + "</p>\n        <button class=\"btn pale\" id=\"ai-lims\" type=\"button\">" + i18n.phrase("Save limits", true) + "</button></div>\n      <div class=\"card\"><div class=\"title\">" + i18n.phrase("Connected assistants", true) + "</div>\n        " + `${A.grants.length ? A.grants.map((g) => ("<div class=\"item\"><div><span>" + `${esc(gName(g))}` + "</span>" + `${g.granted_at || g.created_at ? ("<div class=\"d\">" + i18n.phrase("Connected %@", true, `${esc(fmtStamp(g.granted_at || g.created_at))}`) + "</div>") : ""}` + "</div><button class=\"btn grey ai-dc\" type=\"button\" data-id=\"" + `${esc(gId(g))}` + "\">" + i18n.phrase("Disconnect", true) + "</button></div>")).join("")
          : ("<p class=\"small muted\" style=\"margin:6px 0 0\">" + i18n.phrase("None yet.", true) + "</p>")}` + "</div>\n      <div class=\"card\"><div class=\"title\">" + i18n.phrase("Booked by an assistant", true) + "</div>\n        " + `${A.hist.length ? A.hist.map((h) => `<a class="item" href="#/booking/${esc(h.booking_id)}"><div><span>${esc(h.venue)}</span><div class="d">${esc(fmtDate(h.date, { weekday: "short", day: "numeric", month: "short" }))}, ${time12(h.time)} · ${h.party} ${h.party === 1 ? i18n.phrase("diner", true) : i18n.phrase("diners", true)} · ${who(h.client)}${h.status && h.status !== "confirmed" ? ` · ${esc(cap(h.status))}` : ""}</div></div><b>${money(h.fee_cents, h.currency)}</b></a>`).join("")
          : `<p class="small muted" style="margin:6px 0 0">${i18n.ui("Nothing yet.")}</p>`}` + "</div>"));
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
    $("ai-lims").onclick = async () => { if (await setAi(!!A.st.enabled)) toast(i18n.phrase("Limits saved.", false)); };
    if ($("ai-add")) $("ai-add").onclick = startAdd;
    if ($("ai-cancel")) $("ai-cancel").onclick = () => { A.adding = false; draw(); };
    if ($("ai-rm")) $("ai-rm").onclick = async () => {
      if (!confirm(i18n.phrase("Remove this card? AI bookings switch off.", false))) return;
      try { await pay("card_remove"); A.st = await rpc("ai_booking_status"); toast(i18n.phrase("Card removed.", false)); draw(); } catch (e) { fail(e); }
    };
    if ($("ai-save")) $("ai-save").onclick = async () => {
      const b = $("ai-save"); b.disabled = true; b.textContent = i18n.tr("Saving…");
      // settings-qa: a rejected confirmSetup (network) left "Saving…" grey for good.
      let error, setupIntent;
      try { ({ error, setupIntent } = await stripe.confirmSetup({ elements, redirect: "if_required", confirmParams: { return_url: location.href } })); }
      catch (e) { error = { message: friendly(e) }; }
      if (error) { b.disabled = false; b.textContent = i18n.phrase("Save card", false); $("ai-pe-msg").innerHTML = `<div class="msg err" role="alert">${esc(error.message || i18n.phrase("That card didn't work.", false))}</div>`; return; }
      try { await pay("card_saved", { setup_intent: setupIntent.id }); A.st = await rpc("ai_booking_status"); A.adding = false; toast(i18n.phrase("Card saved.", false)); draw(); if (A.wantOn && !A.st.enabled) { A.wantOn = false; await setAi(true); } } catch (e) { fail(e); }
    };
    document.querySelectorAll(".ai-dc").forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { await authFetch(`/user/oauth/grants?client_id=${encodeURIComponent(b.dataset.id)}`, "DELETE"); A.grants = A.grants.filter((g) => gId(g) !== b.dataset.id); toast(i18n.phrase("Disconnected.", false)); draw(); } catch (e) { fail(e); }
    }));
  }
  draw();
}
