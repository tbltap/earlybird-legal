import i18n from "../language.js?v=global04";
// review-steps-02 (owner 25 Dec 2026, "i like all of them build then get live"; review/2026-12-25-while-we-review/PLAN.md and its mocks;
// replaces review-steps-01, whose answers moved to the per-restaurant server calls of review/2026-12-25-reviewanswers01):
// the "while we review" steps, shown once right after a listing is sent for review (biz.js sbFinish, after Agree and join):
// Congrats → About your restaurant (one question per screen) → Menu and photos → Done. Every screen has Back and Skip for now.
// Route: #/biz/wait/<venue id>[?at=menu] (?at=menu = back from the setup's menu import, dealsetup.js ?step=3&wait=1).
// - About your restaurant: the fit check's own questions and answers (restaurants/fit/, q17 "New customers, or more frequent visits?"
//   included: 13), shown for every restaurant and saved once at the end of the step through api.venue_review_save (one answers object
//   per restaurant, 20 saves a day). The server replaces the whole object, so the saved answers are read first (api.venue_review_get)
//   and only the questions answered here are added. Nothing is picked for the owner, a skipped question is not sent, and nothing
//   answered = no save call.
// - Step marks (about, menu, photos: done or skipped) go to api.venue_review_step. Only if that call fails are they kept in this
//   browser (localStorage), as review-steps-01 did.
// - Menu and photos: the same code as the setup and Your page: the setup's menu import (website, photo or PDF, typing; dealsetup.js
//   step 3), the CSV import with "Get an example file" (listing.js wireMenu: menuFromCsv + api.save_menu) and the photo upload
//   (listing.js photosHtml + wirePhotos: api.add_venue_photo).
// - Perks for regulars and the example receipt: built, but off (PERKS_STEP). There is no web endpoint that can save them for a
//   restaurant today (api.save_visit_perk needs the Guest retention plan; nothing stores a receipt), so the step never shows.
import { wireMenu, photosHtml, wirePhotos } from "./listing.js?v=global04";
import { errNote, note } from "./biz.js?v=global04";
const EB = window.EB;
const { rpc, esc, ic, navigate, setTitle, showPage } = EB;

const PERKS_STEP = false;   // off: see the NOTE of review-steps-01 for what the server needs first (unchanged in review-steps-02)
const LOGO = `<img src="/img/logo-boxes.svg?v=20261220bls1" alt="Early Bird" style="width:4.75rem;height:auto;display:block">`;
const KEY = (vid) => `eb.biz.wait.${vid}`;
const load = (vid) => { try { return JSON.parse(localStorage.getItem(KEY(vid)) || "{}") || {}; } catch { return {}; } };
const keep = (vid, st) => { try { localStorage.setItem(KEY(vid), JSON.stringify(st)); } catch { /* storage may be off */ } };
// the new calls' errors that biz.js has no words for (not_signed_in and not_allowed use biz.js's own)
const RS_ERRS = () => ({ invalid_answers: i18n.phrase("One of these answers couldn't be saved. Go back, pick again, and try again.", false),
  invalid_step: i18n.phrase("That step couldn't be saved. Try again.", false), too_many_tries: i18n.phrase("That's a lot of saves for one day. Try again tomorrow.", false) });
const rsErr = (e, vid) => { const raw = `${e?.code || ""} ${e?.message || ""}`, k = Object.keys(RS_ERRS()).find((c) => raw.includes(c)); return k ? note(RS_ERRS()[k]) : errNote(e, vid); };

// The fit check's questions (restaurants/fit/index.html), in the plan's order: easy taps first, then goals, then regulars last.
const Q = () => [
  { k: "years_in_business", h: i18n.phrase("How long have you been in business?", true), s: i18n.phrase("Your restaurant, or you as its owner or operator.", true),
    o: [["u1", i18n.phrase("Under 1 year", true)], ["1to3", i18n.phrase("1 to 3 years", true)], ["4to10", i18n.phrase("4 to 10 years", true)], ["o10", i18n.phrase("Over 10 years", true)]] },
  { k: "type", h: i18n.phrase("What type of restaurant do you have?", true), s: i18n.phrase("Pick the closest one.", true),
    o: [["fc", i18n.phrase("Fast casual", true)], ["ca", i18n.phrase("Casual", true)], ["up", i18n.phrase("Upscale", true)], ["fi", i18n.phrase("Fine dining", true)], ["uf", i18n.phrase("Ultra fine dining", true)]] },
  { k: "party_size", h: i18n.phrase("What’s your typical party size?", true), s: "",
    o: [["2", i18n.phrase("1 or 2", true)], ["34", i18n.phrase("3 or 4", true)], ["5", i18n.phrase("5 or more", true)]] },
  { k: "walk_ins_hour", h: i18n.phrase("In your quiet hours, how many groups walk in without booking?", true), s: i18n.phrase("On a usual day, about how many an hour.", true),
    o: [[0, i18n.phrase("Almost none", true)], [1, i18n.phrase("About 1", true)], [2, i18n.phrase("2 or 3", true)], [5, i18n.phrase("4 to 6", true)], [8, i18n.phrase("More than 6", true)]] },
  { k: "meal_minutes", h: i18n.phrase("How long does a meal usually take?", true), s: i18n.phrase("From sitting down to leaving.", true),
    o: [[45, i18n.phrase("About 45 minutes", true)], [60, i18n.phrase("About an hour", true)], [75, i18n.phrase("About 75 minutes", true)], [90, i18n.phrase("An hour and a half or more", true)]] },
  { k: "prime_cost", h: i18n.phrase("What is your prime cost?", true), s: i18n.phrase("Food, drink and staff together, as a share of sales. If a $100 order takes $30 of ingredients and $30 of staff pay, it’s 60%.", true),
    o: [[55, i18n.phrase("55% or less", true)], [60, i18n.phrase("56% to 60%", true)], [65, i18n.phrase("61% to 65%", true)], [70, i18n.phrase("Over 65%", true)]] },
  { k: "new_or_frequent", h: i18n.phrase("New customers, or more frequent visits?", true), s: "",   // q17, the plan's 7th
    o: [["new", i18n.phrase("New customers", true)], ["freq", i18n.phrase("Visit frequency", true)], ["both", i18n.phrase("Both", true)]] },
  { k: "ideal_guests", m: true, h: i18n.phrase("Who is your ideal guest?", true), s: i18n.phrase("Pick all that apply.", true),
    o: [["st", i18n.phrase("Students", true)], ["yp", i18n.phrase("Young professionals", true)], ["fa", i18n.phrase("Families", true)], ["cp", i18n.phrase("Couples", true)], ["oa", i18n.phrase("Older adults", true)], ["vt", i18n.phrase("Visitors and tourists", true)]] },
  { k: "flexible_help", h: i18n.phrase("Would you like help bringing in people with flexible schedules?", true), s: i18n.phrase("People who might otherwise order online or cook at home, coming in to dine at your restaurant.", true),
    o: [["yes", i18n.phrase("Yes", true)], ["maybe", i18n.phrase("Maybe", true)], ["no", i18n.phrase("No", true)]] },
  { k: "wants", h: i18n.phrase("What would you like most?", true), s: "",
    o: [["story", i18n.phrase("More guests getting to know my brand, through storytelling and trivia", true)], ["quiet", i18n.phrase("Just more guests in my quiet hours", true)], ["both", i18n.phrase("Both", true)]] },
  { k: "attract_now", m: true, h: i18n.phrase("What are you doing now to bring in guests?", true), s: i18n.phrase("Pick all that apply.", true),
    o: [["sm", i18n.phrase("Social media", true)], ["gy", i18n.phrase("Google or Yelp", true)], ["ra", i18n.phrase("Reservation apps", true)], ["hh", i18n.phrase("Happy hour or specials", true)], ["ev", i18n.phrase("Events", true)], ["no", i18n.phrase("Nothing yet", true), 1]] },
  { k: "regulars_now", m: true, h: i18n.phrase("How do you keep guests coming back as regulars?", true), s: i18n.phrase("Pick all that apply.", true),
    o: [["lp", i18n.phrase("A loyalty or points program", true)], ["el", i18n.phrase("An email or text list", true)], ["pk", i18n.phrase("Perks for regulars", true)], ["sn", i18n.phrase("Our staff know them by name", true)], ["no", i18n.phrase("Nothing formal yet", true), 1]] },
  { k: "openness", n: true, h: i18n.phrase("How open are you to experimenting, if we fill your quiet hours with new guests?", true), s: i18n.phrase("0 is not open at all. 10 is very open.", true),
    o: Array.from({ length: 11 }, (_, i) => [i, String(i)]) },
];
// Perks for regulars: the app's ideas (VisitPerkIdeas), only while PERKS_STEP is on
const PERKS = () => [{ t: i18n.phrase("A free coffee", true), v: 2 }, { t: i18n.phrase("A free dessert", true), v: 3 }, { t: i18n.phrase("A free side", true), v: 5 }];

const RS_CSS = `.rs-owner>.owner-brand{display:none}.rs-owner .owner-content{max-width:27.5rem;margin:0 auto;width:100%;box-sizing:border-box}
.rs{display:flex;flex-direction:column;min-height:calc(100dvh - 6rem);font-size:1.0625rem;line-height:1.5;color:#111}
.rs-top{display:flex;align-items:center;gap:.875rem;padding:.25rem 0 0}.rs-top a{flex:none}.rs-pb{flex:1;height:.625rem;border-radius:.3125rem;background:#ececec;overflow:hidden}
.rs-pb i{display:block;height:100%;border-radius:.3125rem;background:linear-gradient(90deg,#FFC4E6,#C9A2FF 55%,#FFD3A8);transition:width .6s cubic-bezier(.4,0,.2,1)}
.rs-top span{flex:none;color:#6b6b6b;font-size:.9375rem;font-variant-numeric:tabular-nums;max-width:9rem;text-align:right}
.rs-main{flex:1;padding:2.25rem 0 1.5rem}
.rs h1#rs-h:is(#rs-h,#_lk){font-size:2.5rem!important;line-height:.95!important;margin:0 0 .75rem;overflow-wrap:anywhere;max-width:none!important}
.rs h1#rs-h.rs-long:is(#rs-h,#_lk){font-size:1.75rem!important;line-height:1.1!important;text-transform:none}
.rs h1#rs-h.rs-long.rs-longer:is(#rs-h,#_lk){font-size:1.5rem!important}
.rs-csv .msg.info{display:block}.rs-csv .msg .actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.75rem}
.rs h1:focus{outline:0}.rs-s{color:#6b6b6b;margin:0 0 .5rem}
.rs-o{display:block;width:100%;box-sizing:border-box;text-align:left;font:inherit;font-weight:600;background:#fff;color:#111;border:.09375rem solid #111;border-radius:1rem;padding:1rem 1.25rem;margin-top:.75rem;cursor:pointer;min-height:2.75rem}
.rs-o[aria-pressed=true]{background:#111;color:#fff}.rs-o:focus-visible,.rs a:focus-visible,.rs button:focus-visible{outline:.1875rem solid #111;outline-offset:.1875rem}
.rs-sc{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:.5rem;margin-top:.75rem}.rs-sc .rs-o{margin:0;text-align:center;padding:.75rem 0}
.rs-st{display:flex;align-items:center;gap:.75rem;background:#F1EBFF;border-radius:.875rem;padding:.875rem 1rem;margin:0 0 1.5rem;font-weight:600;font-size:.9375rem}
.rs-st svg{flex:none;width:1.375rem;height:1.375rem}.rs-st b{font-weight:700}.rs-st span{font-weight:400}
.rs-list{list-style:none;margin:1.25rem 0 0;padding:0;border:1px solid #e6e6e6;border-radius:1rem;background:#fff}
.rs-list li{display:flex;align-items:center;gap:.875rem;padding:1rem;border-top:1px solid #eee}.rs-list li:first-child{border-top:0}
.rs-list .n{flex:none;width:1.75rem;height:1.75rem;border-radius:50%;background:#111;color:#fff;display:grid;place-items:center;font-weight:700;font-size:.875rem}
.rs-list .n.ok{background:#2e7d4f}.rs-list .n.sk{background:#e9e9e9;color:#6b6b6b}.rs-list .n svg{width:1rem;height:1rem}
.rs-list b{display:block;font-size:1rem}.rs-list small{display:block;color:#6b6b6b;font-size:.875rem;line-height:1.35}
.rs-tile{display:flex;align-items:flex-start;gap:.875rem;border:.09375rem solid #111;border-radius:1rem;padding:1rem;margin-top:1rem;color:#111;text-decoration:none;background:#fff;cursor:pointer}
.rs-tile .ic{flex:none;width:2.25rem;height:2.25rem;border-radius:.625rem;background:#F1EBFF;display:grid;place-items:center;color:#6b3fd6}.rs-tile .ic svg{width:1.125rem;height:1.125rem}
.rs-tile b{display:block}.rs-tile small{display:block;color:#6b6b6b;font-size:.875rem;line-height:1.35;margin-top:.125rem}
.rs-csv table{width:100%;border-collapse:collapse;font-size:.75rem;margin-top:.75rem;table-layout:fixed}.rs-csv th,.rs-csv td{border:1px solid #e3e3e3;padding:.375rem;text-align:left;overflow-wrap:anywhere}
.rs-csv th{background:#fafafa}.rs-csv .lk{display:inline-block;margin-top:.5rem;color:#111;font-weight:600;padding:.5rem 0}
.rs-csv .msg{margin-top:.75rem}.rs-csv .lp-menu{margin-top:.75rem}.rs-csv .actions{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.5rem}
.rs-ph .bizphotos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem;margin:1rem 0 .5rem}
.rs-ph .bizphotos>*{aspect-ratio:1;border-radius:.75rem;margin:0}.rs-ph .bizphotos .rs-add{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.25rem;background:#111!important;color:#fff!important;border:0!important;font-weight:700;font-size:.875rem;cursor:pointer;padding:0;width:auto}
.rs-ph .bizphotos .rs-add svg{width:1.25rem;height:1.25rem}.rs-ph .bizphotos .rs-ph0{border:.09375rem dashed #ccc;display:grid;place-items:center;color:#bbb;font-size:1.5rem}
.rs-ph>p.small{margin:0}.rs-gate{color:#6b6b6b;font-size:.875rem;margin:.5rem 0 0}
.rs-foot{position:sticky;bottom:0;background:#FDFDFB;border-top:1px solid #eee;padding:.75rem 0 max(.75rem,env(safe-area-inset-bottom));margin-top:auto}
.rs-links{display:flex;justify-content:space-between;align-items:center;min-height:2.75rem}
.rs-links button,.rs-links a{font:inherit;background:none;border:0;padding:.625rem .25rem;color:#111;text-decoration:underline;cursor:pointer;min-height:2.75rem}
.rs-go{display:block;width:100%;font:inherit;font-weight:700;border:0;border-radius:.75rem;padding:1rem;margin-top:.5rem;background:#111;color:#fff;cursor:pointer;text-align:center;text-decoration:none;box-sizing:border-box}
.rs-go:disabled{background:#a3a3a3;color:#f2f2f2;cursor:default}
.rs-pk p{margin:.5rem 0 0}.rs-price{background:#F1EBFF;border-radius:.75rem;padding:.75rem 1rem;margin:1rem 0 .25rem;font-weight:600}
.rs-o small{display:block;font-weight:400;opacity:.8;font-size:.875rem}
.rs-rc{display:flex;gap:1rem;margin-top:1rem}.rs-rc ol{margin:0;padding-left:1.25rem}.rs-rc li{margin:.25rem 0}
@media(prefers-reduced-motion:reduce){.rs-pb i{transition:none}}`;
const CLOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="#7c4dff" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v5"/></svg>`;
const PHOTO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="8" y="8" width="8" height="8" rx="1"/></svg>`;
const PLUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
const DASH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M7 12h10"/></svg>`;

export default async function reviewSteps(vid, q = {}) {
  setTitle(i18n.phrase("While we review", false));
  if (!document.getElementById("css-rs")) { const st = document.createElement("style"); st.id = "css-rs"; st.textContent = RS_CSS; document.head.appendChild(st); }
  const show = (inner) => showPage(`<div class="rs">${inner}</div>`, { wash: false, size: "rs-owner" });
  show(`<p class="loading">${i18n.ui("Loading…")}</p>`);
  const [ls, prof, rv] = await Promise.all([rpc("listing_status", { p_venue: vid }).catch(() => null), rpc("venue_profile", { p_venue: vid }).catch(() => null),
    rpc("venue_review_get", { p_venue: vid }).catch(() => null)]);
  const name = ls?.venue_name || prof?.name || i18n.phrase("Your restaurant", false);
  const QS = Q(), N = QS.length;
  const aboutOn = true;   // review-steps-02: every restaurant (the per-restaurant save needs no fit check)
  const steps = [...(aboutOn ? ["about"] : []), "menu", ...(PERKS_STEP ? ["perks"] : [])];
  // the step marks: the server's (venue_review_step) over anything this browser kept when a mark call failed
  // (review-steps-01 kept "about" as {n, of}: not a mark, so it is left out)
  const kept = Object.fromEntries(Object.entries(load(vid)).filter(([, v]) => typeof v === "string"));
  const S = { at: q.at === "menu" ? "menu" : "congrats", qi: 0, ans: {}, st: { ...kept, ...(rv?.steps || {}) }, msg: "", menuN: null, perk: new Set(),
    got: rv?.answers || null, sent: [] };
  const save = () => keep(vid, S.st);
  const mark = async (k, state) => {   // one step mark; the browser memory only when the call fails (its error shows on the next screen)
    S.st[k] = state;
    try { const r = await rpc("venue_review_step", { p_venue: vid, p_step: k, p_state: state }); if (r?.steps) Object.assign(S.st, r.steps); return ""; }
    catch (e) { save(); return rsErr(e, vid); }
  };
  const total = steps.length;
  const stepNo = (k) => steps.indexOf(k) + 1;

  const top = (frac, label, vt) => `<div class="rs-top"><a href="#/biz" aria-label="${i18n.phrase("Early Bird for restaurants", true)}">${LOGO}</a>
    <div class="rs-pb" role="progressbar" aria-label="${i18n.phrase("Progress", true)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(frac * 100)}" aria-valuetext="${esc(vt || label)}"><i style="width:${Math.max(4, Math.round(frac * 100))}%"></i></div>
    <span aria-hidden="true">${esc(label)}</span></div>`;
  const foot = (goLabel, { back = true, skip = true, enabled = true } = {}) => `<div class="rs-foot">${S.msg}<div class="rs-links">${back ? `<button type="button" id="rs-back">${i18n.ui("Back")}</button>` : "<span></span>"}${skip ? `<button type="button" id="rs-skip">${i18n.phrase("Skip for now", true)}</button>` : "<span></span>"}</div>
    <button class="rs-go" type="button" id="rs-go" ${enabled ? "" : "disabled"}>${esc(goLabel)}</button></div>`;
  const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
  const fitHead = () => {   // Apple notes (PLAN §5): the condensed heading at most 3 lines; longer = the smaller sentence-case heading
    const h = document.getElementById("rs-h"); if (!h) return;
    const lh = parseFloat(getComputedStyle(h).lineHeight) || 38;
    const over = () => h.getBoundingClientRect().height > (parseFloat(getComputedStyle(h).lineHeight) || lh) * 3 + 2;
    if (over()) h.classList.add("rs-long");
    if (over()) h.classList.add("rs-longer");
    h.focus({ preventScroll: true });
  };
  const go = (at, msg = "") => { S.at = at; S.msg = msg; draw(); window.scrollTo(0, 0); };
  const after = (k) => { const i = steps.indexOf(k); return i >= 0 && i + 1 < steps.length ? steps[i + 1] : "done"; };
  const before = (k) => { const i = steps.indexOf(k); return i > 0 ? steps[i - 1] : "congrats"; };
  const firstOf = (k) => (k === "about" ? "q" : k === "menu" ? "menu" : k === "perks" ? "perks" : k);
  const lastOf = (k) => (k === "about" ? "q" : k === "menu" ? "photos" : k === "perks" ? "receipt" : k);
  const nextAt = (k) => { const n = after(k); if (n === "about") S.qi = 0; return n === "done" ? "done" : firstOf(n); };
  const prevAt = (k) => { const p = before(k); if (p === "about") S.qi = N - 1; return p === "congrats" ? "congrats" : lastOf(p); };
  const stepFrac = (k, inner = 0) => (stepNo(k) - 1 + inner) / total;

  // About your restaurant: one save at the end of the step, only the questions answered here, added to the saved answers
  async function saveAbout() {
    // pick-all answers go in the server's form, in the question's order: "sm,gy"
    const form = (k, v) => (Array.isArray(v) ? QS.find((x) => x.k === k).o.map(([x]) => x).filter((x) => v.includes(x)).join(",") : v);
    const picked = Object.fromEntries(Object.entries(S.ans).map(([k, v]) => [k, form(k, v)]).filter(([, v]) => v !== undefined && v !== null && v !== ""));
    const n = Object.keys(picked).length;
    const undone = S.sent.filter((k) => !(k in picked));   // saved a moment ago on this visit, then skipped: taken out again
    if (!n && !undone.length) return S.st.about === "done" ? "" : mark("about", "skipped");   // nothing answered: no save call, and answers from before still count
    try {
      const cur = await rpc("venue_review_get", { p_venue: vid });
      if (!cur || typeof cur.answers !== "object" || !cur.answers) throw new Error(i18n.phrase("That didn't work. Try again.", false));
      const r = await rpc("venue_review_save", { p_venue: vid, p_answers: { ...Object.fromEntries(Object.entries(cur.answers).filter(([k]) => !undone.includes(k))), ...picked, v: 1 } });
      S.got = r?.answers || picked; S.sent = Object.keys(picked);
    } catch (e) { S.msg = rsErr(e, vid); return false; }
    return mark("about", Object.keys(S.got).length ? "done" : "skipped");
  }

  function drawCongrats() {
    const rows = [];
    if (aboutOn) rows.push([i18n.phrase("About your restaurant", true), i18n.phrase("%@ quick questions", true, `${N}`)]);
    rows.push([i18n.phrase("Menu and photos", true), i18n.phrase("Photos of your menu, or a CSV file", true)]);
    if (PERKS_STEP) rows.push([i18n.phrase("Perks for regulars", true), i18n.phrase("What you'd like to offer, and one receipt", true)]);
    const label = total === 1 ? i18n.phrase("1 step", false) : i18n.phrase("%@ steps", false, `${total}`);
    show(`${top(0, label)}<div class="rs-main">
      <p class="rs-st" role="status">${CLOCK}${i18n.phrase("We're checking your listing now.", true)}</p>
      <h1 id="rs-h" tabindex="-1">${i18n.phrase("Congrats! %@ is in review.", true, esc(name))}</h1>
      <p class="rs-s">${i18n.phrase("To better serve your business, finish a few short steps while we review your account. You can skip any of them.", true)}</p>
      <ol class="rs-list">${rows.map(([b, s], i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><div><b>${b}</b><small>${s}</small></div></li>`).join("")}</ol></div>
      ${foot(i18n.phrase("Start", false))}`);
    fitHead();
    on("rs-back", () => navigate(`#/biz/ready/${encodeURIComponent(vid)}`));
    on("rs-skip", async () => {   // every step not marked yet = skipped
      const ks = ["about", "menu", "photos"].filter((k) => !S.st[k]);
      const errs = (await Promise.all(ks.map((k) => mark(k, "skipped")))).filter(Boolean);
      go("done", errs[0] || "");
    });
    on("rs-go", () => { if (steps[0] === "about") S.qi = 0; go(firstOf(steps[0])); });
  }

  function drawQuestion() {
    const qq = QS[S.qi], cur = S.ans[qq.k];
    const has = qq.m ? Array.isArray(cur) && cur.length > 0 : cur !== undefined;
    const pressed = (v) => (qq.m ? (cur || []).includes(v) : cur === v);
    const opts = qq.o.map(([v, l, x]) => `<button type="button" class="rs-o" data-v="${esc(String(v))}"${x ? ' data-x="1"' : ""} aria-pressed="${pressed(v)}">${l}</button>`).join("");
    const left = N - S.qi - 1;
    show(`${top(stepFrac("about", S.qi / N), left > 0 ? i18n.phrase("%@ left", false, `${left}`) : i18n.phrase("Last question", false), i18n.phrase("Question %@ of %@", false, `${S.qi + 1}`, `${N}`))}
      <div class="rs-main"><h1 id="rs-h" tabindex="-1">${qq.h}</h1>${qq.s ? `<p class="rs-s">${qq.s}</p>` : ""}
      <div role="group" aria-labelledby="rs-h"${qq.n ? ' class="rs-sc"' : ""}>${opts}</div></div>
      ${foot(i18n.phrase("Next", false), { enabled: has })}`);
    fitHead();
    document.querySelectorAll(".rs-o").forEach((b) => { b.onclick = () => {
      const raw = b.dataset.v, val = qq.o.find(([v]) => String(v) === raw)[0];
      if (qq.m) {
        let a = Array.isArray(S.ans[qq.k]) ? [...S.ans[qq.k]] : [];
        if (a.includes(val)) a = a.filter((x) => x !== val);
        else a = b.dataset.x ? [val] : [...a.filter((x) => !qq.o.find(([v, , ex]) => v === x && ex)), val];   // "Nothing yet" stands alone
        S.ans[qq.k] = a;
      } else S.ans[qq.k] = val;
      const y = window.scrollY; draw(); window.scrollTo(0, y);
      document.querySelector(`.rs-o[data-v="${CSS.escape(raw)}"]`)?.focus({ preventScroll: true });
    }; });
    const out = async () => {   // past the last question: the step ends and its answers are saved once
      if (S.qi < N - 1) { S.qi++; return go("q"); }
      const g = document.getElementById("rs-go"); if (g) g.disabled = true;
      const r = await saveAbout(); if (r !== false) go(nextAt("about"), r || ""); else draw();
    };
    on("rs-back", () => { if (S.qi > 0) { S.qi--; go("q"); } else go("congrats"); });
    on("rs-skip", () => { delete S.ans[qq.k]; out(); });
    on("rs-go", out);
  }

  // the CSV part is listing.js wireMenu's own (its ids, menuFromCsv and api.save_menu), drawn in this step's look
  const csvHtml = ({ pending, info, saved, n, sections, m }) => `<label class="rs-tile"><span class="ic">${ic("share")}</span><span><b>${i18n.phrase("Upload a CSV file", true)}</b>
      <small>${i18n.phrase("Columns: section, name, description, price. One dish per row.", true)}</small></span><input type="file" id="mn-file" accept=".csv,text/csv" hidden></label>
    <table><thead><tr><th>section</th><th>name</th><th>description</th><th>price</th></tr></thead><tbody><tr><td>Mains</td><td>Margherita pizza</td><td>Tomato, basil</td><td>19</td></tr><tr><td>Drinks</td><td>Lemonade</td><td></td><td>5</td></tr></tbody></table>
    <a href="#" id="mn-sample" class="lk">${i18n.phrase("Get an example file", true)}</a>
    ${info || ""}
    ${pending ? `<div class="msg info"><b>${i18n.phrase("%@ dishes in %@ section%@ from your file.", true, `${n}`, `${sections}`, `${sections === 1 ? "" : "s"}`)}</b> ${i18n.phrase("Saving replaces your current menu.", true)}<div class="actions"><button class="btn" type="button" id="mn-save">${i18n.phrase("Save this menu", true)}</button><button class="btn line" type="button" id="mn-cancel">${i18n.ui("Cancel")}</button></div></div>
      <div class="lp-menu">${(m.sections || []).map((sct) => `<div class="lp-sectionh"><h3>${esc(sct.name)}</h3><span>${i18n.phrase("%@ dish%@", true, `${(sct.items || []).length}`, `${(sct.items || []).length === 1 ? "" : "es"}`)}</span></div>`).join("")}</div>`
      : saved ? `<p class="small">${i18n.phrase("%@ dish%@", true, `${saved}`, `${saved === 1 ? "" : "es"}`)}</p>` : ""}
    <div id="mn-edit"></div>`;
  function drawMenu() {
    const k = "menu";
    show(`${top(stepFrac(k, 0.25), i18n.phrase("Menu and photos", false))}<div class="rs-main">
      <h1 id="rs-h" tabindex="-1">${i18n.phrase("Add your menu", true)}</h1>
      <p class="rs-s">${i18n.phrase("We need your current menu and prices so we can price the listing properly and suggest your offer.", true)}</p>
      <a class="rs-tile" href="#/biz/deal/${esc(vid)}?step=3&wait=1"><span class="ic">${PHOTO}</span><span><b>${i18n.phrase("Upload a photo, screenshot or PDF", true)}</b><small>${i18n.phrase("One photo for each page of the menu.", true)}</small></span></a>
      <div class="rs-csv lp"><div id="mn-body"><p class="loading">${i18n.phrase("Loading your menu…", true)}</p></div></div></div>
      ${foot(i18n.phrase("Next", false), { enabled: !!S.menuN })}`);
    fitHead();
    wireMenu(vid, { wait: (d) => { S.menuN = d.saved; const g = document.getElementById("rs-go"); if (g) g.disabled = !d.saved || !!d.pending; return csvHtml(d); } });
    on("rs-back", () => go(prevAt(k)));
    on("rs-skip", async () => go("photos", S.st.menu === "done" ? "" : await mark("menu", "skipped")));
    on("rs-go", async () => go("photos", await mark("menu", "done")));
  }

  async function drawPhotos() {
    const k = "menu";
    const p = await rpc("venue_profile", { p_venue: vid }).catch(() => prof) || {};
    const n = (p.photos || []).length;
    show(`${top(stepFrac(k, 0.75), i18n.phrase("Menu and photos", false))}<div class="rs-main">
      <h1 id="rs-h" tabindex="-1">${i18n.phrase("Add photos of your restaurant", true)}</h1>
      <div class="rs-ph lp">${photosHtml(p)}${n ? "" : `<p class="rs-gate">${i18n.phrase("Guests can't see your restaurant until it has photos.", true)}</p>`}</div></div>
      ${foot(i18n.phrase("Next", false), { enabled: n > 0 })}`);
    // the live upload, its button as the grid's first tile (the mock), then empty tiles up to 6
    const grid = document.querySelector(".rs-ph .bizphotos"), add = document.querySelector(".rs-ph label.bizupload");
    if (grid && add) {
      add.classList.add("rs-add"); add.classList.remove("btn", "line"); add.querySelector("svg")?.replaceWith(Object.assign(document.createElement("span"), { innerHTML: PLUS }));
      grid.prepend(add);
      for (let i = grid.children.length; i < 6; i++) grid.insertAdjacentHTML("beforeend", `<span class="rs-ph0" aria-hidden="true">+</span>`);
    }
    fitHead();
    wirePhotos(vid, () => drawPhotos());
    on("rs-back", () => go("menu"));
    on("rs-skip", async () => go(nextAt(k), S.st.photos === "done" ? "" : await mark("photos", "skipped")));
    on("rs-go", async () => go(nextAt(k), await mark("photos", "done")));
  }

  // Perks for regulars (off: PERKS_STEP). The price line comes before any choice (owner, via the coordinator, 25 Dec).
  function drawPerks() {
    const k = "perks";
    show(`${top(stepFrac(k, 0.25), i18n.phrase("Perks for regulars", false))}<div class="rs-main rs-pk">
      <h1 id="rs-h" tabindex="-1">${i18n.phrase("Perks for regulars", true)}</h1>
      <p class="rs-price">${i18n.phrase("Listing is free. Perks for regulars is an optional $49/month.", true)}</p>
      <p>${i18n.phrase("For your regulars who don't get your Early Bird offers.", true)}</p>
      <p>${i18n.phrase("They scan their receipts and get perks from your restaurant. You give the perk, so you decide what it is.", true)}</p>
      <p><b>${i18n.phrase("What would you like to offer?", true)}</b></p>
      <div role="group" aria-labelledby="rs-h">${PERKS().map((x, i) => `<button type="button" class="rs-o" data-i="${i}" aria-pressed="${S.perk.has(i)}">${x.t}<small>${i18n.phrase("Visit %@", true, `${x.v}`)}</small></button>`).join("")}</div>
      <p class="rs-s" style="margin-top:.75rem">${i18n.phrase("These are ideas. You can change everything, and guests see nothing until you tap Done.", true)}</p></div>
      ${foot(i18n.phrase("Next", false), { enabled: S.perk.size > 0 })}`);
    fitHead();
    document.querySelectorAll(".rs-o").forEach((b) => { b.onclick = () => { const i = +b.dataset.i; if (S.perk.has(i)) S.perk.delete(i); else S.perk.add(i); draw(); }; });
    on("rs-back", () => go(prevAt(k)));
    on("rs-skip", () => { S.st.perks = "skipped"; save(); go(nextAt(k)); });
    on("rs-go", async () => {
      try { for (const i of S.perk) { const x = PERKS()[i]; await rpc("save_visit_perk", { p_venue: vid, p_step: { visit: x.v, title: x.t } }); } go("receipt"); }
      catch (e) { S.msg = errNote(e, vid); draw(); }
    });
  }
  function drawReceipt() {
    const k = "perks";
    show(`${top(stepFrac(k, 0.75), i18n.phrase("Perks for regulars", false))}<div class="rs-main">
      <h1 id="rs-h" tabindex="-1">${i18n.phrase("Send us one of your receipts", true)}</h1>
      <p class="rs-s">${i18n.phrase("One photo of a receipt from your restaurant, so we have something to compare your guests' scans against.", true)}</p>
      <label class="rs-tile"><span class="ic">${PHOTO}</span><span><b>${i18n.phrase("Take or choose a photo", true)}</b><small>JPG, PNG or HEIC</small></span><input type="file" id="rs-rc" accept="image/*" hidden></label></div>
      ${foot(i18n.ui("Done"), { enabled: false })}`);
    fitHead();
    // needs api.save_sample_receipt (not on the server yet; see the NOTE)
    on("rs-back", () => go("perks"));
    on("rs-skip", () => { S.st.perks = S.st.perks || "skipped"; save(); go(nextAt(k)); });
  }

  async function drawDone() {
    const [menu, p] = await Promise.all([rpc("venue_menu", { p_venue: vid }).catch(() => null), rpc("venue_profile", { p_venue: vid }).catch(() => null)]);
    const dishes = (menu?.sections || []).reduce((a, s) => a + (s.items || []).length, 0), photos = (p?.photos || []).length;
    const tick = `<span class="n ok" aria-hidden="true">${ic("check")}</span>`, skip = `<span class="n sk" aria-hidden="true">${DASH}</span>`;
    const rows = [];
    if (aboutOn) {   // the count is the restaurant's saved answers to these questions (venue_review_get / the save's reply)
      const got = S.got || (await rpc("venue_review_get", { p_venue: vid }).catch(() => null))?.answers || {}, a = QS.filter((x) => got[x.k] !== undefined && got[x.k] !== null).length;
      rows.push(S.st.about === "done" && a ? [tick, i18n.phrase("About your restaurant", true), i18n.phrase("%@ of %@ answered", true, `${a}`, `${N}`)] : [skip, i18n.phrase("About your restaurant", true), i18n.phrase("Skipped.", true)]);
    }
    const mp = S.st.menu === "done" || S.st.photos === "done";
    rows.push(mp ? [tick, i18n.phrase("Menu and photos", true), i18n.phrase("%@ dishes, %@ photos", true, `${dishes}`, `${photos}`)] : [skip, i18n.phrase("Menu and photos", true), i18n.phrase("Skipped. Add it any time under Menu and Your page.", true)]);
    if (PERKS_STEP) rows.push(S.st.perks === "done" ? [tick, i18n.phrase("Perks for regulars", true), ""] : [skip, i18n.phrase("Perks for regulars", true), i18n.phrase("Skipped. Add it any time under Offers.", true)]);
    keep(vid, { ...load(vid), seen: true });   // this browser only, as before (the server's "seen" is per step)
    show(`${top(1, i18n.ui("Done"))}<div class="rs-main">
      <h1 id="rs-h" tabindex="-1">${i18n.phrase("That's all for now.", true)}</h1>
      <p class="rs-st" role="status">${CLOCK}<span><b>${i18n.phrase("We're checking your listing.", true)}</b> ${i18n.phrase("We'll let you know when it's live.", true)}</span></p>
      <ul class="rs-list">${rows.map(([n, b, s]) => `<li>${n}<div><b>${b}</b>${s ? `<small>${s}</small>` : ""}</div></li>`).join("")}</ul></div>
      <div class="rs-foot">${S.msg}<div class="rs-links"><button type="button" id="rs-back">${i18n.ui("Back")}</button><span></span></div><a class="rs-go" href="#/biz/v/${esc(vid)}?tab=bookings">${i18n.phrase("Go to Today", true)}</a></div>`);
    fitHead();
    on("rs-back", () => { const l = steps[steps.length - 1]; if (l === "about") S.qi = N - 1; go(lastOf(l)); });   // the last step there is
  }

  function draw() {
    if (S.at === "q" && aboutOn) return drawQuestion();
    if (S.at === "menu") return drawMenu();
    if (S.at === "photos") return drawPhotos();
    if (S.at === "perks" && PERKS_STEP) return drawPerks();
    if (S.at === "receipt" && PERKS_STEP) return drawReceipt();
    if (S.at === "done") return drawDone();
    S.at = "congrats"; return drawCongrats();
  }
  draw();
}
