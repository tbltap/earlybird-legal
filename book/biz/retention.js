import i18n from "../language.js?v=global37";
// EB Perks (owner, 15 Dec 2026): perks for guests who come back, $49 a month for each restaurant, on the website only. The Restaurant Terms call it Guest retention.
// web-perksjoinwords01 (2 Jan 2027): perks start with a tap on Join or an accepted receipt, as Restaurant Terms v15.9 say; before that it was following (perks-buy-web-09).
// perks-buy-web-08 (30 Dec 2026): 2 tables a day on 5 days a week that the restaurant picks (owner, 30 Dec: "A 5 days a week", "They can choose, if there are issues email us").
// perks-buy-web-07 (30 Dec 2026): by the button "It renews every month" and a link to the Restaurant Terms; a failed card says the plan ends if it stays unpaid.
// perks-buy-web-06 (30 Dec 2026): "Restaurant Terms" is a link to this plan's section, and without 1731 the form says what a changed perk means for guests who earned it (words: eb-words, words-perks01).
// perks-buy-web-05 (30 Dec 2026): buttons in the site's own colours (look.css: black on white cards, white on the dark card), "Guests use it", and Back from Stripe's page gives a working button again.
// perks-buy-web-04 (30 Dec 2026): both sets named 03 in one page, nothing else changed: changing an earned perk (perkchange02) and the free first month + refund (perks-first-month01).
// perks-buy-web-03 (28 Dec 2026, owner on the board: "The new perk", a notification, a reason, how many guests): changing a perk guests have earned. Needs 1731 with perk_change.on; without it the form is as in 02.
// perks-buy-web-03 (29 Dec 2026): the first month is free when a restaurant starts on the day it signs up (owner, 29 Dec). Only what the server says: free_offer_until, free_until.
// perks-buy-web-02 (28 Dec 2026): perks-buy-web-01 on today's site, words through i18n.phrase, the name the owner uses, receipts named, "service fee".
// perks-buy-web-01 (owner 17 Dec: "get perks purchasable online please"): menu item "Perks", one Buy button, ?tab=perks also opens it (email link /e/perks/<id>).
// #/biz/v/<id>?tab=perks or ?tab=retention (Stripe returns to ?tab=retention). Reads api.guest_retention; starting, the card, bills and cancelling are Stripe's pages (billing function:
// retention_checkout, retention_portal). Perks: api.perk_ladder, save_visit_perk, remove_visit_perk; the server decides who may add one. This page never turns the plan on: only Stripe's signed message to our server does.
import { errText, note, billingCall, busyForm } from "./biz.js?v=global37";
import { showPortal, venueInfo, loadingFrame, failFrame, darkCard, pic } from "./portal.js?v=global37";
const { rpc, esc, setTitle, toast } = window.EB;
const money = (c) => new Intl.NumberFormat(i18n.locale, { style: "currency", currency: "USD", maximumFractionDigits: c % 100 ? 2 : 0 }).format((c || 0) / 100);
const day = (v) => (v ? new Date(v).toLocaleDateString(i18n.locale, { month: "long", day: "numeric", year: "numeric" }) : "");
const P = (k, ...v) => i18n.phrase(k, false, ...v), H = (k, ...v) => i18n.phrase(k, true, ...v);   // P: plain text (put through esc or note); H: straight into the page, values already escaped
const weekday = (d) => new Date(Date.UTC(2023, 0, 1 + d)).toLocaleDateString(i18n.locale, { weekday: "long", timeZone: "UTC" });   // 0 = Sunday
const SAY = {
  words_changed: P("The price or your restaurant's name just changed. Read the line by the box again, then continue."),
  test_place: P("This is a test restaurant, so nothing can be bought for it."), not_open_yet: P("EB Perks isn't open yet for this restaurant."),
  tables_needed: P("EB Perks needs more tables in your offer first."), tables: "",
  not_allowed: P("Only the owner or a manager can see this page."), no_plan: P("There's no plan for this restaurant yet."),
  guest_retention_needed: P("You need a paid-up EB Perks plan to add or change perks."),
  visit_taken: P("You already have a perk for that visit. Pick another visit, or change that one."), title_required: P("Say what guests get, in up to 60 letters."),
  note_too_long: P("Keep the detail to 140 letters."), too_many_steps: P("That's the most perks you can have. End one first."), bad_visit: P("Pick a visit from 1 to 50."),
  not_found: P("That perk has already ended."),
  reason_needed: P("Say why you're changing it."), bad_reason: P("Say why you're changing it."), reason_too_long: P("Keep the reason to 80 letters."),
};
const say = (e) => SAY[e?.code] || (/^stripe_|^[a-z_]+$/.test(e?.code || "") && !/\s/.test(e?.message || "") ? P("That page couldn't open. Try again in a minute.") : errText(e));
if (!document.getElementById("gr-style")) document.head.insertAdjacentHTML("beforeend", `<style id="gr-style">#gr-perks.pt-dark .gr-pk .btn.sm.pt-ghost{border-color:#8A909C!important}#gr-agree{accent-color:#14171f}#gr-visit{-webkit-appearance:none;appearance:none;min-height:48px;padding:0 40px 0 14px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none' stroke='%23111' stroke-width='2'%3E%3Cpath d='M1 1l5 5 5-5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center}.gr-why{min-height:44px;padding:0 18px;border:0;border-radius:22px;background:#E5E8EE;color:#14171f;font:600 16px var(--sans,inherit);cursor:pointer}.gr-why[aria-pressed=true]{background:#14171f;color:#fff}</style>`);
let timer = null, perks = null;   // perks = the answer of api.perk_ladder; null = it didn't load
const REASONS = { menu: P("Off our menu"), season: P("Out of season"), soldout: P("Sold out too often"), other: P("Another reason") };   // 1731: the four the server knows
const plain = (t, n) => `${t || ""}\n${n || ""}`.toLowerCase().replace(/[ \t]+/g, " ").replace(/ ?\n ?/, "\n").trim();   // capitals and spaces are not a change
const ladder = (vid) => rpc("perk_ladder", { p_venue: vid }).catch(() => null);

export default async function viewRetention(vid, q) {
  clearTimeout(timer);
  setTitle("EB Perks"); loadingFrame(vid, "retention", "EB Perks");
  let r, venue;
  try { [r, venue, perks] = await Promise.all([rpc("guest_retention", { p_venue: vid }), venueInfo(vid), ladder(vid)]); }
  catch (e) { return failFrame(vid, "retention", "EB Perks", SAY[e?.code] ? { code: "x", message: SAY[e.code] } : e); }
  if (!here(vid)) return;   // left while it loaded
  draw(vid, q, r, venue, 0);
}
const here = (vid) => location.hash.includes(`/biz/v/${vid}`) && /tab=(retention|perks)\b/.test(location.hash);

function draw(vid, q, r, venue, tries) {
  const on = r.status === "active", due = r.status === "past_due", ended = r.status === "ended", price = money(r.price_cents);
  const freeOffer = !on && !due && r.can_start && r.free_offer_until ? day(r.free_offer_until) : "", free = on && r.free_until ? day(r.free_until) : "";
  const refund = on && !free && r.refund_until ? day(r.refund_until) : "";   // the first month it pays for; asked for by email, a person refunds it
  const waiting = q.plan === "done" && !on && !due;
  const top = waiting ? (tries < 6 ? note(P("Thanks. We're waiting for Stripe to confirm your card. This page updates by itself."), "ok")
      : note(P("Stripe hasn't confirmed your card yet. This can take a few minutes. Please don't pay again. Open this page again later."), "info"))
    : q.plan === "done" && on ? note(P("EB Perks is on."), "ok")
    : q.plan === "back" && !on && !due ? note(P("You didn't finish. Nothing was charged."), "info") : "";
  const state = on ? (free && !r.ends_at ? P("Free until %@", free) : r.ends_at ? P("Ends %@", day(r.ends_at)) : P("On")) : due ? P("Payment needed") : ended ? P("Ended") : "";
  const line = on && r.ends_at && free ? P("You cancelled. It stays on until %@, and nothing is charged.", day(r.ends_at)) : on && r.ends_at ? P("You cancelled. It stays on until %@, and you won't be charged again.", day(r.ends_at))
    : on ? [free ? P("Your first month is free. First payment: %@ on %@. Cancel before that day and you pay nothing. You still honor perks guests have earned, for 180 days.", price, free) : r.renews_at ? P("Next payment: %@ on %@.", price, day(r.renews_at)) : "", r.perks === 1 ? P("1 perk on.") : r.perks ? P("%@ perks on.", r.perks) : P("Now add your first perk below.")].filter(Boolean).join(" ")
    : due ? P("Your last payment didn't go through. Add a new card at Stripe, then tap Pay now there. Until it's paid you can't add perks, but your guests still earn the ones you have. If it stays unpaid, the plan ends.")
    : ended ? [r.ended_at ? P("EB Perks ended on %@.", day(r.ended_at)) : P("EB Perks ended."), P("Perks your guests already earned are still good. Start again any time.")].join(" ")
    : "";
  // At least 2 tables a day on 5 days a week that the restaurant picks, from its weekly offers; open fewer days: every open day (owner, 30 Dec 2026). The server counts; this only says it.
  const tb = r.tables || {}, low = tb.low_days || [], few = low.map((d) => `${weekday(d.weekday)} (${d.tables})`).join(", ");
  const tables = low.length && r.why_not !== "test_place" && r.why_not !== "not_open_yet" ? `<div class="pt-notice"><b>${tb.every_open_day ? H("You need at least %@ tables a day in your offer, every day you're open", esc(tb.needed)) : H("You need at least %@ tables a day in your offer, on %@ days a week", esc(tb.needed), esc(tb.days_needed))}</b><br>${tb.every_open_day ? "" : `${H("You pick the days.")} `}${H("You have %@ of %@ days.", esc(tb.days_ok), esc(tb.days_needed))} ${(on || due)
      ? `${tb.fix_by && new Date(tb.fix_by) <= new Date() ? H("You can't add perks until this is fixed.") : tb.fix_by ? H("Add tables by %@, or you can't add new perks.", esc(day(tb.fix_by))) : H("Add tables, or you can't add new perks soon.")} ${H("Your guests keep their perks.")}` : H("Add tables, then you can start EB Perks.")}
      <br>${H("Too few: %@.", esc(few))}<br>${H("Any trouble? Email %@.", `<a href="mailto:support@eatearlybird.com?subject=${encodeURIComponent("Perks tables")}">support@eatearlybird.com</a>`)}<div class="pt-btns"><a class="btn line sm" href="#/biz/v/${esc(vid)}?tab=deals">${H("Change your offer")}</a></div></div>` : "";
  const manage = on || due, start = !manage && !waiting && r.can_start;
  const action = manage ? `<div class="pt-btns"><button class="btn line" type="button" id="gr-manage">${due ? H("Update card and pay") : r.ends_at ? H("Keep my plan, card or bills") : H("Card, bills or cancel")}</button></div><p class="small" style="margin-top:12px">${H("Opens Stripe, the company that handles the card.")}</p>`
    : start ? `<label class="check" for="gr-agree"><input type="checkbox" id="gr-agree"><span>${esc(r.agree)}</span></label>
        <div class="pt-btns"><button class="btn" type="button" id="gr-start" disabled>${freeOffer ? H("Start my free month") : H("Subscribe")}</button></div>
        <p class="small" style="margin-top:12px">${H("You enter your card on the next page, at Stripe.")}${freeOffer ? ` ${H("Nothing is charged today. Then %@ a month from %@, until you cancel.", esc(price), esc(freeOffer))} ${H("It renews every month.")}` : ` ${H("It renews every month until you cancel.")}`} <a id="gr-terms2" href="/restaurant-terms.html#guest-retention" target="_blank" rel="noopener">${H("Read the Restaurant Terms")}</a></p>`
    : !waiting && r.why_not && r.why_not !== "tables" ? `<p class="pt-notice">${esc(SAY[r.why_not] || SAY.not_open_yet)}</p>` : "";
  const body = `${top}<div class="pt-split">
    <div style="display:grid;gap:20px;align-content:start;min-width:0"><article class="pt-card pt-plan${on ? " current" : ""}"><div class="pt-fh"><h3>${H("EB Perks: perks for guests who come back")}</h3>${state ? `<span class="pt-st${on && !r.ends_at ? " ok" : ""}">${esc(state)}</span>` : ""}</div>
      <div class="pt-price">${freeOffer ? H("First month free, then %@ a month", esc(price)) : H("%@ a month", esc(price))}</div>${freeOffer ? `<p style="margin:0 0 10px">${H("Free until %@ if you start today. If you start another day, you pay from the first day.", esc(freeOffer))}</p>` : ""}<p class="small" style="margin:0 0 14px">${H("For %@ only. Each restaurant has its own plan.", esc(r.name || venue.name))} ${H("Our %@ call this plan Guest retention.", `<a id="gr-terms" href="/restaurant-terms.html#guest-retention" target="_blank" rel="noopener">${H("Restaurant Terms")}</a>`)}</p>
      ${line ? `<p>${esc(line)}</p>` : ""}${refund ? `<p id="gr-refund">${H("Not happy with your first paid month? Email %@ before %@ and we refund it. Your plan then ends the day we make the refund. You still honor perks guests have earned, for 180 days.", `<a href="mailto:support@eatearlybird.com?subject=${encodeURIComponent("Perks refund")}">support@eatearlybird.com</a>`, esc(refund))}</p>` : ""}${!manage && r.refund_offer && r.can_start ? `<p class="small" style="margin:0 0 14px">${H("Not happy with the first month you pay for? Email us before it ends and we refund it. After that there are no refunds.")}</p>` : ""}${tables}<div id="gr-err"></div>${action}</article>${waiting ? "" : perksHtml(r)}</div>
    <article class="pt-card"><h3>${H("How it works")}</h3>
      <div class="pt-kv"><span>${H("You pick the perks")}<small>${H("For example, a free dessert on the third visit. You pay for the perk itself.")}</small></span></div>
      <div class="pt-kv"><span>${H("You keep tables open")}<small>${H("At least %@ a day in your offer, on %@ days a week that you pick. Open fewer days? Then every day you're open.", esc(tb.needed || 2), "5")}</small></span></div>
      <div class="pt-kv"><span>${H("We count the visits")}<small>${H("Guests tap Join in the app or send us a receipt. We count each check-in and each receipt we accept, one visit a day. You don’t count anything.")}</small></span></div>
      <div class="pt-kv"><span>${H("Guests use it")}<small>${H("They show the perk at your restaurant when they've earned it, on a full-price visit.")}</small></span></div>
      <div class="pt-kv"><span>${H("Cancel any time")}<small>${H("It ends with the month you've paid for. Perks guests earned stay good for 180 days.")}</small></span></div></article></div>`;
  showPortal(venue, "retention", "EB Perks", body);
  if (!waiting) wirePerks(vid, q, r, venue);
  const agree = document.getElementById("gr-agree"), go = document.getElementById("gr-start"), mg = document.getElementById("gr-manage");
  if (agree) agree.onchange = () => { go.disabled = !agree.checked; };
  const open = async (b, send) => {
    const words = b.textContent; b.disabled = true; b.textContent = P("Opening…"); document.getElementById("gr-err").innerHTML = "";
    addEventListener("pageshow", (e) => { if (e.persisted && b.isConnected) { b.disabled = false; b.textContent = words; } }, { once: true });   // Back from Stripe: Safari shows this page as it was left
    try {
      const u = new URL((await billingCall(send)).url);
      if (u.protocol !== "https:" || !/(^|\.)stripe\.com$/.test(u.hostname)) throw new Error("not Stripe's page");
      location.href = u.href;
    } catch (e) {
      if (e?.code === "words_changed") { const n = await rpc("guest_retention", { p_venue: vid }).catch(() => null); if (n && here(vid)) draw(vid, {}, n, venue, 0); }
      const box = document.getElementById("gr-err"); if (box) box.innerHTML = note(e?.code ? say(e) : P("That page couldn't open. Try again in a minute."));
      if (b.isConnected) { b.disabled = false; b.textContent = words; }
    }
  };
  if (go) go.onclick = () => { if (agree.checked) open(go, { action: "retention_checkout", venue_id: vid, agreed: r.agree }); };
  if (mg) mg.onclick = () => open(mg, { action: "retention_portal", venue_id: vid });
  // Back from Stripe: their message reaches our server a moment later. Ask six times in about half a minute, then stop.
  if (waiting && tries < 6) timer = setTimeout(async () => {
    const n = here(vid) && await rpc("guest_retention", { p_venue: vid }).catch(() => r);
    if (n && n.status === "active") perks = await ladder(vid);   // the plan is on: adding is open now
    if (n && here(vid)) draw(vid, q, n, venue, tries + 1);
  }, 2000 + tries * 1500);
}

/* ───────────────────────────── your perks: list, add, change, end ───────────────────────────── */
// Shown with a plan, and after it while perks are left to end. The server checks the plan, the tables and the words again on every save.
function perksHtml(r) {
  const run = r.status === "active" || r.status === "past_due", list = perks?.perks || [];
  if (!run && !list.length) return "";
  if (!perks) return `<section class="pt-card"><h3>${H("Your perks")}</h3>${note(P("Your perks didn't load. Reload this page to try again."))}</section>`;
  const st = (p) => (!run ? ["", H("Off")] : p.check === "waiting" ? ["", H("Being checked")] : p.check === "refused" ? ["bad", H("Not shown")] : ["ok", H("On")]);
  const rows = list.map((p) => `<div class="pt-row gr-pk" style="grid-template-columns:minmax(0,1fr) auto" data-id="${esc(p.id)}">
      <div class="pt-mc"><b>${esc(p.title)}</b><span>${H("Visit %@", esc(p.visit))}${p.secret ? ` · ${H("Surprise: guests don't see what it is")}` : ""}${p.note ? ` · ${esc(p.note)}` : ""}</span>${p.check_message ? `<span>${esc(p.check_message)}</span>` : ""}${p.change ? `<span class="gr-ch" style="margin-top:6px">${p.change.state === "waiting" ? H("New perk, being checked: %@", esc(p.change.title)) : H("Not accepted: %@", esc(p.change.title))}<br>${esc(p.change.message)}</span>` : ""}</div>
      <div class="pt-act"><span class="pt-st ${st(p)[0]}" style="margin-right:8px">${st(p)[1]}</span>${perks.on ? `<button class="btn sm pt-ghost gr-edit" type="button">${H("Change")}</button>` : ""}<button class="btn sm pt-ghost gr-end" type="button" id="gr-end-${esc(p.id)}">${H("End")}</button></div></div>`).join("");
  const full = list.length >= (perks.limits?.steps_max || 12);
  const why = perks.on ? "" : r.status === "past_due" ? P("Pay your open bill to add or change perks.") : !run ? P("Your plan has ended, so guests can't earn these any more. Start it again to turn them back on.")
    : (perks.missing || []).includes("tables") ? P("Add tables to your offer to add or change perks.") : P("You can't add perks right now.");
  return `${darkCard(P("Your perks"), rows || `<p class="pt-none">${H("No perks yet. Add the first one.")}</p>`, { id: "gr-perks", right: perks.on && !full ? `<button class="btn sm white" type="button" id="gr-add">${pic("plus")}${H("Add a perk")}</button>` : "",
    foot: why || (full ? P("That's the most perks you can have.") : P("If you end a perk, guests who already earned it keep it. An ended perk can't be switched back on, only added again.")) })}<form class="pt-card" id="gr-form" novalidate hidden></form>`;
}

function wirePerks(vid, q, r, venue) {
  const form = document.getElementById("gr-form"); if (!form) return;
  const again = (next) => { perks = next; if (here(vid)) draw(vid, {}, { ...r, perks: (next.perks || []).length }, venue, 0); };
  const words = (e) => { const k = Object.keys(SAY).find((c) => c !== "tables" && `${e?.code || ""} ${e?.message || ""}`.includes(c)); return k ? SAY[k] : errText(e); };
  const open = async (p, btn) => {
    let info = null;   // 1731: how many guests have this perk now (a number, no names)
    if (p && perks.perk_change) {
      if (btn) btn.disabled = true;
      try { info = await rpc("perk_change_info", { p_venue: vid, p_step: p.id }); } catch (err) { toast(words(err)); return; } finally { if (btn) btn.disabled = false; }
      if (!here(vid) || !form.isConnected) return;
    }
    const was = p, w = p?.change?.state === "waiting" ? p.change : null; if (w) p = { ...p, title: w.title, note: w.note, visit: w.visit };   // go on from the change that waits
    let why = w?.reason || "";
    const others = (perks.perks || []).filter((x) => x.id !== p?.id), taken = [...others.map((x) => x.visit), ...others.filter((x) => x.change?.state === "waiting").map((x) => x.change.visit)], free = Array.from({ length: perks.limits?.visit_max || 50 }, (_, i) => i + 1).filter((n) => !taken.includes(n));
    const pick = p?.visit || free.find((n) => n > 1) || free[0];
    form.innerHTML = `<h3>${p ? H("Change this perk") : H("Add a perk")}</h3>
      <label class="field"><span>${H("What do guests get?")}</span><input id="gr-title" maxlength="${perks.limits?.title_max || 60}" value="${esc(p?.title || "")}" placeholder="${esc(P("For example: A free dessert"))}"></label>
      <label class="field"><span>${H("On which visit?")}</span><select id="gr-visit">${free.map((n) => `<option value="${n}"${n === pick ? " selected" : ""}>${H("Visit %@", n)}</option>`).join("")}</select></label>
      <label class="field"><span>${H("More detail (optional)")}</span><input id="gr-note" maxlength="${perks.limits?.note_max || 140}" value="${esc(p?.note || "")}" placeholder="${esc(P("For example: One per table"))}"></label>
      <p class="small muted">${H("Food or drinks without alcohol. You give it yourself. It can't be about Early Bird's service fee or credit.")}</p>
      <div id="gr-who"></div><div id="gr-msg" role="alert"></div><div class="pt-btns"><button class="btn" type="submit" id="gr-save">${p ? H("Save") : H("Add perk")}</button><button class="btn line" type="button" id="gr-close">${H("Cancel")}</button></div>`;
    const val = (id) => document.getElementById(id).value.trim(), changed = () => plain(val("gr-title"), val("gr-note")) !== plain(was?.title, was?.note), cnt = () => info?.guests || 0;
    const label = () => { const b = document.getElementById("gr-save"); if (b && cnt() && !b.disabled) b.textContent = !changed() ? P("Save") : cnt() === 1 ? P("Change it and tell 1 guest") : P("Change it and tell %@ guests", cnt()); };
    const who = () => {   // who has it, and why it changes
      const box = document.getElementById("gr-who"), said = document.getElementById("gr-said")?.value ?? w?.reason_text ?? ""; if (!cnt()) { box.innerHTML = was && !perks.perk_change ? `<div class="pt-notice" id="gr-earned" style="margin-top:16px">${H("Guests who earned it get the new perk instead.")}</div>` : ""; return; }
      box.innerHTML = `<div class="pt-notice" id="gr-count" style="margin-top:16px"><b>${cnt() === 1 ? H("1 guest has earned it now") : H("%@ guests have earned it now", cnt())}</b><br>${cnt() === 1 ? H("They have “%@” and haven't used it. If you change it, they get the new perk, and we tell them.", esc(was.title)) : H("They have “%@” and haven't used it. If you change it, they get the new perk, and we tell them.", esc(was.title))}</div>
        <div role="group" aria-labelledby="gr-why-h" style="margin:16px 0"><b id="gr-why-h">${H("Why are you changing it?")}</b><p class="small muted" style="margin:2px 0 10px">${H("Guests see your reason.")}</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px">${Object.entries(REASONS).map(([k, t]) => `<button class="gr-why" type="button" data-why="${k}" aria-pressed="${k === why}">${esc(t)}</button>`).join("")}</div>
        <label class="field" id="gr-said-f" style="margin-top:12px"${why === "other" ? "" : " hidden"}><span>${H("Your reason, in a few words")}</span><input id="gr-said" maxlength="${info.reason_max || 80}" value="${esc(said)}"></label></div>`;
      box.querySelectorAll(".gr-why").forEach((b) => { b.onclick = () => { why = b.dataset.why; box.querySelectorAll(".gr-why").forEach((x) => x.setAttribute("aria-pressed", x === b)); const f = document.getElementById("gr-said-f"); f.hidden = why !== "other"; if (!f.hidden) document.getElementById("gr-said").focus(); }; });
    };
    who(); label(); form.oninput = label;
    const ad = document.getElementById("gr-add"); if (ad) ad.hidden = true;   // one main button at a time
    form.hidden = false; form.scrollIntoView({ behavior: "smooth", block: "center" }); document.getElementById("gr-title").focus({ preventScroll: true });
    document.getElementById("gr-close").onclick = () => { form.hidden = true; form.innerHTML = ""; const ad = document.getElementById("gr-add"); if (ad) ad.hidden = false; };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const msg = document.getElementById("gr-msg"), title = document.getElementById("gr-title").value.trim(); msg.innerHTML = "";
      if (!title) { msg.innerHTML = note(SAY.title_required); return; }
      const said = why === "other" ? val("gr-said") : "", tell = cnt() && changed();
      if (tell && (!why || (why === "other" && !said))) { msg.innerHTML = note(SAY.reason_needed); return; }
      await busyForm(form, async () => {
        try {
          const n = await rpc("save_visit_perk", { p_venue: vid, p_step: { ...(p ? { id: p.id } : {}), visit: +document.getElementById("gr-visit").value, title, note: document.getElementById("gr-note").value.trim(), ...(tell ? { reason: why, ...(said ? { reason_text: said } : {}) } : {}) } });
          if (n.change) { const c = n.change; toast(c.state === "waiting" ? P("Saved. We check it first. Until then guests keep the old perk.") : c.state === "refused" ? P("We can't accept this change. Read why in the list.") : c.words && c.guests ? (c.guests === 1 ? P("Perk changed. We're telling 1 guest.") : P("Perk changed. We're telling %@ guests.", c.guests)) : P("Perk changed.")); again(n); return; }
          const c = (n.perks || []).find((x) => x.id === n.saved_id)?.check;
          toast(c === "waiting" ? P("Saved. We check it before guests see it.") : c === "refused" ? P("Saved, but guests can't see it. Read why in the list.") : p ? P("Perk changed.") : P("Perk added.")); again(n);
        } catch (err) {
          if (p && perks.perk_change && /reason_needed/.test(`${err?.code || ""} ${err?.message || ""}`)) { info = await rpc("perk_change_info", { p_venue: vid, p_step: p.id }).catch(() => info); who(); }   // somebody earned it while this was open
          msg.innerHTML = note(words(err));
        }
      });
      label();
    };
  };
  const add = document.getElementById("gr-add"); if (add) add.onclick = () => open(null);
  const of = (b) => (perks.perks || []).find((x) => x.id === b.closest(".gr-pk").dataset.id);
  document.querySelectorAll(".gr-edit").forEach((b) => { b.onclick = () => open(of(b), b); });
  document.querySelectorAll(".gr-end").forEach((b) => { b.onclick = async () => {
    if (!b.dataset.armed) {   // first tap: say what ending means, then ask (16 Dec 2026)
      const row = b.closest(".gr-pk"), words0 = b.textContent, w = document.createElement("div");
      b.dataset.armed = "1"; b.textContent = P("End this perk");
      w.setAttribute("role", "status"); w.style.gridColumn = "1/-1";
      w.innerHTML = `<p style="margin:4px 0 10px">${H("Guests who already earned this perk keep it. You can't switch an ended perk back on. You can only add it again as a new one.")}</p><button class="btn sm pt-ghost" type="button">${H("Keep it")}</button>`;
      w.querySelector("button").onclick = () => { w.remove(); delete b.dataset.armed; b.textContent = words0; b.focus(); };
      row.append(w); return;
    }
    b.disabled = true;
    try { const n = await rpc("remove_visit_perk", { p_venue: vid, p_step: of(b).id }); toast(P("Perk ended. Guests who earned it keep it.")); again(n); }
    catch (err) { toast(words(err)); const n = await ladder(vid); if (n) again(n); }
  }; });
}
