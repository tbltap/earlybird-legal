// web-ending09 (30 Dec 2026): what a restaurant sees after "Agree". Off unless EB_FEATURES.ending (links.js). Takes the place of web-ending02.
//   "Go live" also sends the offer they set up and accepts the Terms named above the button (api.go_live_when_ready), so nothing is left to do after the code.
//   guests can book now          "Congratulations, you're live!", the real offers, Log me in
//   autoapprove02 on             a photo of a business paper, then a code to the restaurant's own phone or email with "Go live". No person: a no comes with its reason and another try.
//   autoapprove02 off or absent  "We're checking that you run this place", as in web-ending01: a person decides, so that is what it says.
// Which one is decided by the server's answer each time (api.instant_approval), never by this page.
import i18n from "../language.js?v=global31";
import { myClaims, errNote, prepareImage, checkPhoto, upload, uid, fname } from "./biz.js?v=global31";
import { askAI, showTold, addTold, TERMS_VERSION, PLEDGE_URL, termsHref, termsUrl } from "./onboarding.js?v=global31";
const { rpc, esc, ic, showPage, setTitle, navigate, time12, Auth, CFG } = window.EB;
const T = (s, ...a) => i18n.phrase(s, false, ...a), H = (s, ...a) => i18n.phrase(s, true, ...a);
const DAYS = i18n.weekdays("long");
const CSS = `.en{max-width:30rem;margin:0 auto;font-size:1.0625rem;line-height:1.5}.en{padding:.5rem 0 2rem}.en-l{display:inline-block;margin:0 0 2rem}.en-l img{width:4.75rem;height:auto;display:block}.en h1{margin:0 0 .75rem;overflow-wrap:anywhere}.en h1:focus{outline:0}.en .c{border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:18px 0}
.en .lv{display:inline-flex;align-items:center;gap:8px;font-weight:700;color:#1f6b40}.en .lv i{width:10px;height:10px;border-radius:50%;background:#2e7d4f}.en .r{display:flex;justify-content:space-between;gap:14px;padding:10px 0;border-top:1px solid var(--line)}.en .r:first-of-type{margin-top:10px}.en .r b{white-space:nowrap}
.en .btn{width:100%;margin-top:10px}.en .k{color:var(--muted);font-size:15px;margin:10px 0 0}.en label{display:block;font-weight:600;margin-top:14px}.en input{display:block;width:100%;box-sizing:border-box;min-height:50px;margin-top:6px;padding:0 14px;border:1px solid var(--line);border-radius:12px;font:inherit;background:#fff;color:var(--ink)}
.en input.code{font-size:26px;letter-spacing:.3em;font-variant-numeric:tabular-nums}.en h2{margin:0 0 6px;font-size:22px}.en label.en-tick{display:flex;gap:12px;align-items:flex-start;font-weight:400}.en label.en-tick input{flex:none;width:24px;height:24px;min-height:0;margin:1px 0 0}.en label.btn{display:flex;align-items:center;justify-content:center;font-weight:700;cursor:pointer}.en label.btn input{position:absolute;opacity:0;width:1px;height:1px;min-height:0;margin:0}.en label.btn:focus-within{outline:3px solid var(--ink);outline-offset:2px}.en label.en-tick span{flex:1;min-width:0}.en ul{margin:10px 0;padding-left:1.2em}`;
const NOT = () => ({ today: T("That's all for today. Try again tomorrow."), night: T("One call a night. Try again after 9 AM."), week: T("No more calls this week."), hours: T("We can't call right now."), busy: T("Try again later."),
  no_phone_match: T("The number we have isn't the one Google or the website shows, so we can't call it."), wrong_target: T("Use an address that's shown on the restaurant's website."), no_site: T("We couldn't check the website, so we can't email a code."), try_later: T("That didn't work. Try again in a few minutes."), other_address: T("We can't send a code to that address. Use one at the restaurant's own website."), bad_code: T("That code doesn't work. Check it, or ask for a new one.") });
const AGAIN = () => ({ unclear: T("We can't use this one. Send a license, permit or bill."), name: T("The name on it isn't this restaurant's."), address: T("We need to see the restaurant's address on it."), no_date: T("We need to see a date on it."), expired: T("This one has expired."),
  old: T("Send one from the last 3 months."), health_permit: T("A health permit hangs on the wall, so we can't use it."),
  no_ai_yes: askAI() ? T("Nobody has read that photo: the box below wasn't ticked.") : T("That photo hasn't been checked yet. Send it again."), not_read: T("We couldn't read that one."), photo_doubt: T("We can't use this photo. Send a new one of the whole paper.") });
const HELP = () => T("Think that's wrong? Write to support@eatearlybird.com.");
const NO = () => ({ undone_before: T("We took back an earlier approval of yours."), has_owner: T("Somebody already manages this restaurant on Early Bird. Ask them to add you."), listed_already: T("This restaurant is already on Early Bird. Go back and pick it from the list."), stopped: T("The restaurant asked us not to send codes."), no_page: T("This restaurant's page is closed.") });
// the words of the box and their version belong together: change both, here and in autoapprove02 (core.ai_consent_version_ok)
const AI_VERSION = "2026-12-30.doc-ai-v5", AI_TEXT = () => T("Yes, check my photo with AI. We send it to Anthropic to check the restaurant's name and address, the kind of paper and its date.");
const OWN = ["verified", "document", "review", "live"];

const style = () => { if (!document.getElementById("css-en")) { const s = document.createElement("style"); s.id = "css-en"; s.textContent = CSS; document.head.append(s); } };
export default async function ending(vid) {
  setTitle(T("Your restaurant"));
  style();
  const here = location.hash, V = encodeURIComponent(vid), portal = `#/biz/v/${V}?tab=bookings`, t0 = Date.now(); let shown = "", timer = 0, code = false, seq = 0;
  const still = () => location.hash === here;
  const put = (key, html) => { if (key === shown) return false; shown = key; showPage(`<div class="en"><a class="en-l" href="#/biz" aria-label="${H("Early Bird for restaurants")}"><img src="/img/logo-boxes.svg?v=20261220bls1" alt="Early Bird"></a>${html}</div>`, { wash: false }); const h = document.querySelector(".en h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } window.scrollTo(0, 0); return true; };
  const logIn = (line) => `<a class="btn${line ? " line" : ""}" href="${portal}">${H("Log me in")}</a>`;   // already signed in: this opens the portal
  // the offer from the set-up, kept until they agree to the Terms with "Go live". Only an owner can do that. The set-up keeps it for its own tab; from here on this browser keeps a copy
  // for the same signed-in person (the tab's one too: BY says whose it is), 30 days at most, so "Go live" comes back in a new tab too when sending failed. Gone once it's sent.
  const TAB = `eb.firstsetup.${vid}`, KEEP = `eb.golive.${vid}`, BY = `eb.setupby.${vid}`;
  const kept = () => { try {
    const me = uid(), own = me && sessionStorage.getItem(BY) === me; let tab = sessionStorage.getItem(TAB);
    if (tab && me && !own) { sessionStorage.removeItem(TAB); sessionStorage.removeItem(BY); tab = null; }   // somebody else's, or nobody knows whose
    if (!me) return null;
    const k = JSON.parse(localStorage.getItem(KEEP) || "null"), mine = k && k.u === me && Date.now() - k.at < 30 * 864e5 && k.s && typeof k.s === "object";
    if (k && !mine) localStorage.removeItem(KEEP);
    if (tab) { const s = JSON.parse(tab); if (s && !(mine && JSON.stringify(k.s) === JSON.stringify(s))) localStorage.setItem(KEEP, JSON.stringify({ u: me, at: Date.now(), s })); return s; }
    return mine ? k.s : null; } catch { return null; } };
  const sent = () => { try { sessionStorage.removeItem(TAB); sessionStorage.removeItem(BY); localStorage.removeItem(KEEP); } catch { /* private browser */ } };
  const agree = (c) => !kept() || c?.role === "manager" ? "" : `<p class="k">${H("By tapping Go live, you agree to our %@ and the %@, and confirm you can act for this restaurant.", `<a class="link" href="${esc(termsUrl(c))}" target="_blank" rel="noopener">${H("Restaurant Terms")}</a>`, `<a class="link" href="${esc(termsHref(PLEDGE_URL))}" target="_blank" rel="noopener">${H("fair-offer promise")}</a>`)}</p>`;
  const commit = async (c) => { const s = kept(); if (!s || c?.role === "manager") return; await rpc("go_live_when_ready", { p_venue: vid, p_setup: s, p_terms_version: c?.terms_current_version || TERMS_VERSION }); sent(); try { sessionStorage.setItem(`eb.committed.${vid}`, "1"); } catch { /* private browser */ } };
  const ownerOnly = (e) => /owners_only|not_owner|owner_only/.test(String(e?.code || e?.message || e)) && (location.replace(`#/biz/commit/${V}`), true);   // the screen with "Send the owner a link"
  put("load", `<p class="loading">${i18n.ui("Loading…")}</p>`);

  const look = async () => {
    clearTimeout(timer); const my = ++seq;
    let ls, claim; try { [ls, claim] = await Promise.all([rpc("listing_status", { p_venue: vid }), myClaims().then((c) => (c || []).find((x) => x.venue_id === vid && x.status !== "withdrawn"))]); }
    catch (e) { if (still() && shown === "load") put("err", `${errNote(e)}${logIn()}`); else again(); return; }
    if (!still() || my !== seq) return;
    if (ls?.live) { try { localStorage.removeItem(KEEP); } catch { /* private browser */ } return live(); }
    const pending = claim?.status === "pending";
    const ia = claim ? await rpc("instant_approval", { p_claim: claim.id }).catch(() => null) : null;
    if (!still() || my !== seq) return;
    if (ia?.on && pending) {
      if (ia.state === "no") return no(ia.why);
      if (ia.state === "photo") { if (ia.photo === "checking") { reading(); return again(4000); } return paper(claim.id, ia); }
      if (ia.state === "proof") { proof(claim, ia); return again(["calling", "starting"].includes(ia.sent?.state) ? 3000 : 0); }
      if (ia.state === "soon" && kept() && claim.role !== "manager") return last(claim, T("Your paper and code are right"));   // their offer hasn't gone along yet
      if (ia.state === "soon") { put("soon", `<h1>${H("Your paper and code are right")}</h1><p>${H("We open new restaurants one after another today. You'll be approved automatically. You don't have to do anything.")}</p>${logIn(true)}`); return again(); }
    }
    if (ia?.on && claim?.status === "approved") {
      if (kept() && !("submitted" === ls?.status)) return claim.role === "manager" ? location.replace(`#/biz/commit/${V}`) : last(claim);
      missing(ls); return again(ls?.checking?.state === "checking" ? 5000 : 0); }
    // something is still theirs to do: the page that lists it, never "we're checking"
    const todo = (ls?.checklist || []).some((c) => !c.done && ["document", "verified"].includes(c.key)) && !(claim?.documents || []).length;
    if (claim?.status === "rejected" || (pending && todo) || (!pending && ls?.status !== "submitted" && ls?.status !== "approved")) { location.replace(`#/biz/ready/${V}`); return; }
    put(pending ? "wait" : "wait2", `<h1>${pending ? H("We're checking that you run this place.") : H("We're checking your listing.")}</h1><p>${H("Your offers go live after that.")}</p>
      <p>${H("You can look around and get your page ready now.")}</p>${logIn()}<p class="k"><a class="link" href="#/biz/wait/${V}?steps=1">${H("Tell us more about your restaurant")}</a></p>`);
    again();
  };
  const again = (ms) => { clearTimeout(timer); const age = Date.now() - t0; if (age > 9e5) return; timer = setTimeout(() => { if (still()) look(); }, ms || (age < 18e4 ? 15000 : 60000)); };

  async function live() {
    const vd = await rpc("venue_deal", { p_venue: vid }).catch(() => null); if (!still()) return;
    // the same rule as the offers page (live-bookable-01): own booking link and the tick off = guests can't book yet
    if (vd && String(vd.reservation_url || "").trim() && "tables_held" in vd && !vd.tables_held)
      return put("almost", `<h1>${H("Almost live")}</h1><p>${H("Tick “I keep my Early Bird tables free” so guests can book.")}</p><a class="btn" href="#/biz/v/${V}?tab=deals">${H("Go to your offer")}</a>`);
    if (vd?.status === "paused") { location.replace(portal); return; }
    const seen = new Map();   // one line for each time, with the days that share it
    for (const r of (vd?.rules || []).filter((x) => x.active !== false && Number(x.discount) > 0)) { const k = `${r.start}|${r.end}|${r.discount}`; seen.set(k, [...(seen.get(k) || []), ...(r.weekdays || [r.weekday])].filter((d) => d !== undefined && d !== null)); }
    const rows = [...seen].map(([k, d]) => { const [a, b, p] = k.split("|"), u = [...new Set(d.map(Number))].sort((x, y) => x - y); return `<div class="r"><span>${esc(u.length === 7 ? T("Every day") : u.length > 2 && u.at(-1) - u[0] === u.length - 1 ? T("%@ to %@", DAYS[u[0]].slice(0, 3), DAYS[u.at(-1)].slice(0, 3)) : u.map((i) => DAYS[i].slice(0, 3)).join(", "))}, ${esc(T("%@ to %@", time12(a.slice(0, 5)), time12(b.slice(0, 5))))}</span><b>${esc(p)}%</b></div>`; }).join("");
    put("live", `<h1>${H("Congratulations, you're live!")}</h1><p>${H("Guests can book your offers now. Let's log you in and get you started.")}</p>
      <div class="c"><span class="lv"><i aria-hidden="true"></i>${i18n.ui("Live")}</span>${rows}</div>${logIn()}<p class="k">${H("You can pause any time. Bookings already made still count.")}</p>`);
  }

  // approved without a code (signed in with the restaurant's own number), or the offer didn't go along: one tap left
  function last(c, head = T("It's your restaurant. One tap left.")) {
    if (!put("last", `<h1>${esc(head)}</h1><p id="en-msg" role="alert"></p>${agree(c)}<button class="btn" type="button" id="en-last">${H("Go live")}</button>${logIn(true)}`)) return;
    const b = document.getElementById("en-last"); b.onclick = async () => { b.disabled = true; try { await commit(c); } catch (e) { if (!still() || ownerOnly(e)) return; b.disabled = false; document.getElementById("en-msg").innerHTML = errNote(e); return; } if (still()) { shown = ""; look(); } };
  }
  // approved, but guests can't book yet: say what is missing and let them add it. "Congratulations" only when the server says live.
  function missing(ls) {
    // the menu isn't in the server's list of steps, only in its reason: said here, with the way to it. Once it's in, the server looks again by itself (autoapprove07)
    if (ls?.checking?.state === "held" && ls.checking.reason === "menu_needed") return put("menu", `<h1>${H("It's your restaurant. Almost live.")}</h1><p>${H("Still missing: your menu, with a price for each dish. Once it's in, you go live automatically.")}</p><a class="btn" href="#/biz/v/${V}?tab=menu">${H("Add your menu")}</a>${logIn(true)}`);
    const held = ls?.checking?.state === "held", reading = ls?.checking?.state === "checking", open = (ls?.checklist || []).filter((c) => !c.done && !OWN.includes(c.key));
    if (reading) return put("listing", `<h1>${H("It's your restaurant. Almost live.")}</h1><p role="status">${H("We're reading your listing now. This usually takes a minute or two.")}</p>${logIn(true)}`);
    put(`missing:${open.map((c) => c.key)}:${ls?.checking?.message || ""}`, `<h1>${H("It's your restaurant. Almost live.")}</h1>${held && ls.checking.message ? `<p>${esc(T(ls.checking.message))}</p>` : ""}
      ${open.length ? `<p>${H("Still missing:")}</p><ul>${open.map((c) => `<li>${esc(T(c.title))}</li>`).join("")}</ul>` : ""}<a class="btn" href="#/biz/ready/${V}">${open.length || held ? H("Finish it now") : H("Send my listing")}</a>${logIn(true)}`);
  }
  function no(why) {
    put(`no:${why}`, `<h1>${H("We can't approve this one")}</h1>${NO()[why] ? `<p>${esc(NO()[why])}</p>` : ""}<p>${esc(HELP())}</p>${why === "listed_already" ? `<a class="btn" href="#/biz">${H("Find my restaurant")}</a>` : ""}`);
  }
  const reading = () => put("reading", `<h1>${H("Reading your paper")}</h1><p role="status">${H("This takes a few seconds.")}</p>`);

  function paper(claim, ia) {
    const why = AGAIN()[ia.photo_why], wait = ia.photo === "wait", key = `photo:${ia.photo}:${ia.photo_why || ""}:${ia.photo_tries_left}`;
    if (!put(key, `<h1>${H("Show us it's your restaurant")}</h1>${why ? `<p><b>${esc(why)}</b></p>` : `<p>${H("Two quick checks, so nobody else can list it. First, a photo of a business paper.")}</p>`}
      ${wait ? `<p>${H("That's all the photos for today. Try again tomorrow.")}</p>` : `<p>${H("A business license, seller's permit, liquor license, or a bill from the last 3 months. It has to show the restaurant's name, address and a date.")}</p>
      ${askAI() ? `<label class="en-tick c" for="en-ai"><input type="checkbox" id="en-ai"><span>${esc(AI_TEXT())}</span></label><p class="k">${H("Only AI checks it, so you don't wait for anyone. Without the tick we can't approve you.")}</p>` : ""}
      <p id="en-msg" role="alert"></p><label class="btn" id="en-pick"><span>${why ? H("Take another photo") : H("Take a photo")}</span><input type="file" id="en-file" accept="image/jpeg,image/png,image/webp,image/*"></label><button class="btn" type="button" id="en-retry" hidden>${H("Check it again")}</button>`}
      ${why ? `<p class="k">${esc(HELP())}</p>` : ""}${logIn(true)}`) || wait) return;
    const $ = (i) => document.getElementById(i), msg = (t) => { const e = $("en-msg"); if (e) e.textContent = t; }; let doc = null, busy = false;
    const lock = (b) => { busy = b; $("en-file").disabled = b; $("en-retry").disabled = b; };
    const web = !askAI(), yes = () => web || !!$("en-ai")?.checked; let asTold = false; showTold();   // web-paperphoto59
    if ($("en-ai")) $("en-ai").onchange = () => msg("");
    $("en-file").onclick = (e) => { if (!yes()) { e.preventDefault(); msg(T("Tick the box first. It says that AI reads your photo.")); $("en-ai").focus(); } };   // no photo leaves the phone without the yes
    const check = async () => {
      lock(true); msg(T("Reading your paper. This takes a few seconds."));
      let r = null; try {
        if (!asTold) { if (!$("en-ai")?.checked) throw new Error("no yes"); await rpc("claim_document_ai_consent", { p_doc: doc, p_version: AI_VERSION }); }
        const x = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/claim-doc-check`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${await Auth.token()}`, "Content-Type": "application/json" }, body: JSON.stringify({ doc_id: doc, tz_offset_minutes: new Date().getTimezoneOffset() }) });
        const j = await x.json(); r = x.ok && !j.error && j.verdict ? j : null; } catch { /* said below */ }
      if (!still()) return; lock(false);
      if (r) { shown = ""; return look(); }
      msg(T("We couldn't read it just now. Try again in a minute.")); $("en-retry").hidden = false; $("en-pick").hidden = true;
    };
    $("en-retry").onclick = () => { if (!busy) check(); };
    $("en-file").onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f || busy || !yes()) return; lock(true); msg(T("Sending your photo."));
      try { const pic = await prepareImage(f), path = `${uid()}/${claim}/${fname()}`; try { await checkPhoto(pic); } catch (x) { lock(false); $("en-file").value = ""; msg(x.message); return; } await upload("claim-docs", path, pic.blob); const d = $("doc-told") ? await addTold(claim, path) : await rpc("add_claim_document", { p_claim: claim, p_path: path }); doc = d.id; asTold = d.told === true; }
      catch (x) { if (!still()) return; lock(false); $("en-file").value = ""; msg(x?.code === "too_many_documents" || /too_many_documents/.test(x?.message || "") ? T("That's all the photos for today. Try again tomorrow.") : T("That photo didn't go through. Try again.")); return; }
      if (still()) check();
    };
  }

  function proof(own, ia) {
    const claim = own.id;
    const s = ia.sent || {}, c = ia.call, m = ia.email, busy = ["calling", "starting"].includes(s.state), enter = code || s.state === "sent";
    const key = `proof:${s.way || ""}:${s.state || ""}:${enter}:${c?.can}:${m?.can}`; const typed = document.getElementById("en-code")?.value || "";
    if (!put(key, `<h1>${H("Now a code, sent to your restaurant")}</h1><p>${H("Your paper is right. This is the last step.")}</p><p id="en-msg" role="alert">${s.state === "no_answer" ? H("Nobody picked up.") : ""}</p>
      ${busy ? `<p role="status"><b>${H("We're calling. Pick up and press 1 to hear your code.")}</b></p>` : ""}
      ${busy || enter ? `<form class="c" id="en-f"><label style="margin:0">${H("Type in the code")}<input class="code" id="en-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>${agree(own)}<button class="btn">${H("Go live")}</button></form>` : ""}
      ${c && !busy ? `<section class="c"><h2>${H("By phone")}</h2><p>${c.number_end ? H("We call the number ending in %@ and read out a code.", esc(c.number_end)) : H("We call the number Google lists.")}</p>${c.can ? `<button class="btn" type="button" id="en-call">${H("Call the restaurant")}</button>` : `<p class="k">${esc(NOT()[c.why_not] || NOT().busy)}</p>`}</section>` : ""}
      ${m && !busy ? `<section class="c"><h2>${H("By email")}</h2>${m.can ? `<label>${m.site ? H("Use an address that's shown on %@.", esc(m.site)) : H("Use an address that's shown on the restaurant's website.")}<input id="en-mail" type="email" autocomplete="email"></label><button class="btn" type="button" id="en-send">${H("Email a code")}</button>` : `<p class="k">${esc(NOT()[m.why_not] || NOT().busy)}</p>`}</section>` : ""}
      ${c || m ? "" : `<p>${H("We have no phone number or website for this restaurant that we can send a code to.")}</p><p>${H("Write to support@eatearlybird.com.")}</p>`}
      ${logIn(true)}`)) return;
    const $ = (i) => document.getElementById(i), msg = (t) => { const e = $("en-msg"); if (e) e.textContent = t; };
    if (typed && $("en-code")) $("en-code").value = typed;
    const send = async (b, body) => { b.disabled = true; msg(""); let r = null;
      try { const x = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/claim-code`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${await Auth.token()}`, "Content-Type": "application/json" }, body: JSON.stringify({ claim, ...body }) }); r = await x.json(); } catch { /* said below */ }
      if (!still()) return; if (r?.ok) { code = true; return look(); }
      if (["stopped", "has_owner", "undone_before", "no_page", "listed_already", "photo_first"].includes(r?.reason)) return look();
      b.disabled = false; msg(NOT()[r?.reason] || NOT().try_later); };
    if ($("en-call")) $("en-call").onclick = (e) => {   // only a tap calls; at night it asks once more
      const b = e.currentTarget; if (c.night && !b.dataset.sure) { b.dataset.sure = 1; b.insertAdjacentHTML("beforebegin", `<p><b>${H("It's late there. Call now?")}</b></p>`); b.textContent = T("Call now"); return; }
      send(b, { action: "call" }); };
    if ($("en-send")) $("en-send").onclick = (e) => { const v = $("en-mail").value.trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { msg(T("Type an email address.")); $("en-mail").focus(); return; } send(e.currentTarget, { action: "email", email: v }); };
    if ($("en-f")) $("en-f").onsubmit = async (e) => { e.preventDefault(); const v = $("en-code").value.replace(/\D/g, ""), b = e.target.querySelector("button"); if (v.length !== 6) return msg(T("The code has 6 numbers.")); b.disabled = true; msg("");
      let r = null; try { r = await rpc("autoapprove_code", { p_claim: claim, p_code: v }); } catch { /* said below */ }
      if (!still()) return; if (!r?.ok) { b.disabled = false; msg(r ? NOT()[r.reason] || NOT().bad_code : NOT().try_later); return; }
      // only a right code agrees to the Terms and sends the offer. If sending fails, the next screen has "Go live" again: nothing is lost
      code = false; let err = null; try { await commit(own); } catch (e) { if (!still() || ownerOnly(e)) return; err = e; }
      if (!still()) return; await look(); if (err && $("en-msg")) $("en-msg").innerHTML = errNote(err); };
  }
  look();
}

// the older "Show that you run it" pages say that a person checks the photo. When the server has autoapprove02 on, they lead here instead.
export async function hand(c) {
  if (c?.status !== "pending" || !c.venue_id) return;
  const ia = await rpc("instant_approval", { p_claim: c.id }).catch(() => null), box = document.getElementById("doc-msg")?.parentElement; if (!ia?.on || !box) return;
  box.querySelectorAll(".ls-file,.ls-drop,.ob-docai,.ob-docai-off,#doc-msg").forEach((x) => x.remove());
  box.insertAdjacentHTML("beforeend", `<a class="btn" id="en-hand" href="#/biz/wait/${encodeURIComponent(c.venue_id)}">${ia.state === "proof" ? H("Get my code") : H("Show it's my restaurant")}</a>`);
}

// "Stop these emails" in the email with the code (#/biz/stop-emails/<id>/<key>). No sign-in. Mail programs open links by themselves, so opening it does nothing: only the button does.
export function stopMails(rest) {
  setTitle(T("Stop these emails")); style();
  const [id, key] = String(rest).split("/"), here = location.hash;
  const put = (html) => { showPage(`<div class="en"><a class="en-l" href="/" aria-label="Early Bird"><img src="/img/logo-boxes.svg?v=20261220bls1" alt="Early Bird"></a>${html}</div>`, { wash: false }); const h = document.querySelector(".en h1"); h.tabIndex = -1; h.focus({ preventScroll: true }); };
  const bad = () => put(`<h1>${H("This link doesn't work")}</h1><p>${H("Write to support@eatearlybird.com and we'll stop the emails.")}</p>`);
  if (!/^[0-9a-f-]{36}$/i.test(id || "") || !/^[0-9a-f]{48}$/i.test(key || "")) return bad();
  put(`<h1>${H("Stop these emails?")}</h1><p>${H("Then this person can't ask us to email you a code again. To stop all code emails, write to support@eatearlybird.com.")}</p><p id="en-msg" role="alert"></p><button class="btn" type="button" id="en-stop">${H("Stop these emails")}</button>`);
  const b = document.getElementById("en-stop"); b.onclick = async () => { b.disabled = true;
    let ok = null; try { ok = await rpc("autoapprove_stop_email", { p_id: id, p_token: key }); } catch { /* said below */ }
    if (location.hash !== here) return; if (ok === false) return bad();
    if (ok !== true) { b.disabled = false; document.getElementById("en-msg").textContent = T("That didn't work. Try again in a few minutes."); return; }
    put(`<h1>${H("Done")}</h1><p>${H("This person can't ask us to email you a code again.")}</p>`); };
}
