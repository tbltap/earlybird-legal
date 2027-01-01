import i18n from "../language.js?v=global31";
// web-plan06 (owner 28 Dec 2026: "Show what we really expect"; the year first, week and day small. 27 Dec 2026; drawings plan-goal-4 screen 4 and plan-carry-4 screen 4). Two pages, reached only when PLAN_PAGES in biz.js is on:
//   #/biz/plan          "Welcome back": their plan and the one step left, the proof photo
//   #/biz/week/<venue>  "Your first week": what the plan was for and what came
// The plan's numbers come finished from the plan page (this browser, eb.biz.goal-plan, 30 days). No sums here.
// Server calls: only ones the site already has (my_venue_claims, profile, the claim photo upload) and owner_quiet_week (1511).
import { errNote, myClaims, setupMode } from "./biz.js?v=global31";
import { wireDocUpload } from "./onboarding.js?v=global31";
import { showRaw } from "../app.js?v=global31";
const { rpc, esc, navigate, setTitle } = window.EB;
const T = (k, ...v) => i18n.phrase(k, true, ...v), t = (k, ...v) => i18n.phrase(k, false, ...v);
const GOAL = { new: "New guests", slow: "Full tables in slower periods", regulars: "More regulars", name: "A name people know" };
const low = (n) => (Math.round(n) ? usd(n) : t("under %@", usd(1))), usd = (n) => i18n.money(Math.round(n) * 100, "USD", true), sign = (n) => (Math.round(n) ? (n < 0 ? "−" : "+") : "") + usd(Math.abs(n));

export function readGoalPlan() {
  try {
    const p = JSON.parse(localStorage.getItem("eb.biz.goal-plan") || "null"), age = Date.now() - Date.parse(p?.at), num = (x) => typeof x === "number" && Number.isFinite(x);
    if (p?.v !== 5 || !(age > -2 * 864e5 && age <= 30 * 864e5) || !Array.isArray(p.when) || !p.when.every((x) => typeof x === "string")) return null;
    const three = (x) => [x?.sales, x?.profit].every(num);
    return three(p.year) && three(p.week) && (p.day === null || three(p.day)) && num(p.week_tables) && num(p.expect_tables) && three(p.full?.year) ? p : null;
  } catch { return null; }
}

const CSS = `body.pp-on{overflow:hidden}.pp{position:fixed;inset:0;z-index:900;background:#FDFDFB;color:#111;font:17px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif;letter-spacing:normal;text-align:start}
.pp *{box-sizing:border-box}.pp p{margin:0}.pp a{color:inherit;text-decoration:none}.pp button{font:inherit;color:inherit;cursor:pointer}.pp :focus-visible{outline:3px solid #7a3df0;outline-offset:2px}
.pp-in{height:100%;max-width:480px;margin:0 auto;display:flex;flex-direction:column}.pp-top{flex:none;height:62px;padding:14px 16px 0;display:flex;align-items:center;gap:16px}.pp-top img{display:block;width:84px;height:auto}
.pp-bar{flex:1;height:8px;border-radius:9px;background:#ececef;overflow:hidden}.pp-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(100deg,#FF9AD5,#C9A2FF 55%,#FFD6A8)}.pp-n{font-size:15px;color:#6b6b6b}
.pp-m{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:12px 16px 24px}
.pp h1#pp-h:is(#pp-h,#_lk){font-family:-apple-system,"SF Pro Display",system-ui,sans-serif!important;font-stretch:75%;font-weight:800;text-transform:uppercase;line-height:1!important;font-size:28px!important;letter-spacing:normal;margin:0 0 8px!important;overflow-wrap:anywhere;max-width:none;color:#111;text-align:start}.pp h1#pp-h:focus{outline:0}
.pp-sub{color:#6b6b6b;font-size:16px;line-height:1.35}.pp-r{border:1px solid #dcdce2;border-radius:18px;background:#fff;padding:4px 17px;margin-top:12px}.pp-r>div{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:9px 0;border-top:1px solid #ececf0}.pp-r>div:first-child{border:0}.pp-r b{text-align:end}.pp-r b span{display:block}.pp-r>div>span{flex:none}.pp-r b,.pp-r small{text-wrap:balance}.pp-r small{display:block;font-weight:400;font-size:14px;line-height:1.35;color:#5d5d66}.pp p.pp-q.s{font-size:14px;margin-top:10px}
.pp-r .pp-ed{border:1px solid #c4c4ca;border-radius:12px;padding:0 15px;min-height:44px;display:flex;align-items:center;font-weight:600;font-size:15px}
.pp h2#pp-h2:is(#pp-h2,#_lk){font:700 18px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif!important;letter-spacing:normal;text-transform:none;margin:16px 0 2px!important;color:#111}.pp-q{color:#6b6b6b;font-size:15px;line-height:1.4}.pp p.pp-q.a{margin-top:13px}
.pp-up{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;position:relative;border:2px dashed #b9b9c2;border-radius:16px;min-height:112px;margin-top:10px;padding:14px;font-weight:600;text-align:center;overflow-wrap:anywhere;background:#fff}.pp-up.on{border:2px solid #111;background:#f6f1ff}.pp-up small{font-weight:400;font-size:15px;color:#5d5d66}.pp-up input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;margin:0}
.pp-e:empty{display:none}.pp-e{margin-top:12px}.pp-e .msg{margin:0}.pp-c{flex:none;display:flex;gap:10px;border-top:1px solid #ececef;padding:10px 16px max(14px,env(safe-area-inset-bottom))}
.pp .pp-go{flex:1;min-width:0;height:54px;border:0;border-radius:15px;background:#111;color:#fff;font-weight:600;font-size:17px;display:flex;align-items:center;justify-content:center;padding:0 8px;text-align:center;line-height:1.15}.pp .pp-go:disabled{background:#c9c9ce;cursor:default}.pp .pp-go.w{background:#fff;color:#111;border:1px solid #c4c4ca}
@media(min-width:800px){.pp-in{max-width:560px}.pp h1#pp-h:is(#pp-h,#_lk){font-size:36px!important}}@media(max-width:350px){.pp .pp-go{font-size:15px}}`;

function screen(h, body, cta, last = false) {
  if (!document.getElementById("pp-css")) { const s = document.createElement("style"); s.id = "pp-css"; s.textContent = CSS; document.head.appendChild(s); }
  document.body.classList.add("pp-on");
  const off = () => { if (!/^#\/biz\/(plan(\?|$)|week\/)/.test(location.hash)) { document.body.classList.remove("pp-on"); removeEventListener("hashchange", off); } }; addEventListener("hashchange", off);
  showRaw(`<div class="pp"><div class="pp-in"><div class="pp-top"><a href="/restaurants/" aria-label="Early Bird"><img src="/img/logo-boxes.svg?v=20261220bls1" alt="Early Bird" width="84" height="33"></a>${last ? `<div class="pp-bar" role="progressbar" aria-label="${T("Progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="88"><i style="width:88%"></i></div><span class="pp-n">${T("Last one")}</span>` : ""}</div>
    <main class="pp-m"><h1 id="pp-h" tabindex="-1">${h}</h1>${body}</main><div class="pp-c">${cta}</div></div></div>`);
}
const row = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;

async function welcome() {
  setTitle(t("Your plan"));
  const here = () => /^#\/biz\/plan/.test(location.hash);
  const [mine, prof] = await Promise.all([myClaims(), rpc("profile").catch(() => ({}))]); if (!here()) return;
  const c = mine.find((x) => x.status === "pending" && !(x.documents || []).filter((d) => d.verdict !== "rejected").length);
  if (!c) { navigate(mine.some((x) => ["pending", "approved"].includes(x.status)) ? "#/biz" : "#/biz/start"); return; }   // nothing left to do here
  const p = readGoalPlan(), who = String(prof?.first_name || "").trim(), name = p?.name || c.venue_name || "";
  screen(who && who !== "Early Bird" ? T("Welcome back, %@", esc(who)) : T("Welcome back"), `${p ? `<p class="pp-sub">${name ? T("Your plan for %@ is saved.", esc(name)) : T("Your plan is saved.")}</p>
    <div class="pp-r"><div><b>${T("Your plan")}</b><a class="pp-ed" href="/restaurants/fit/#change">${T("Edit")}</a></div>${GOAL[p.goal] ? row(T("Your goal"), T(GOAL[p.goal])) : ""}${row(T("Slower periods"), p.when.map((w) => `<span>${esc(w)}</span>`).join(""))}${row(T("Estimated sales"), `${T("About %@ a year", usd(p.year.sales))}<small>${p.day ? T("%@ a week, %@ a day", low(p.week.sales), low(p.day.sales)) : T("%@ a week", low(p.week.sales))}</small><small>${T("Up to %@ if every table books", usd(p.full.year.sales))}</small>`)}${row(T("Extra profit"), `${T("%@ a year", sign(p.year.profit))}<small>${T("%@ a week", sign(p.week.profit))}</small>`)}</div>
    <p class="pp-q s">${T("50 weeks. This is an estimate. We’re in our pilot, so expect fewer bookings at first. Two numbers are our own estimates, not from a study: how many tables book, and that up to 1 in 10 of them are regulars.")} ${T("Results vary, subject to local consumer traffic.")}</p>` : ""}
    <h2 id="pp-h2">${T("Show us it’s yours")}</h2><p class="pp-q">${T("One photo of a license, permit, bill or lease with the restaurant’s name and address.")}</p>
    <label class="pp-up" id="pp-up"><span id="pp-un">${T("Add a photo")}</span><small id="pp-us">${T("Whole page, clear")}</small><input type="file" id="doc-file" accept="image/jpeg,image/png,image/webp,image/*"></label><div id="doc-msg" class="pp-e" role="status"></div>`,
  `<button type="button" class="pp-go" id="pp-go" disabled>${T("Send")}</button>`, true);
  const $ = (id) => document.getElementById(id), inp = $("doc-file"), go = $("pp-go");
  // the same upload as "Confirm it's you" (onboarding.js); it starts on Send, not when the photo is picked
  let sent = false; wireDocUpload(c, () => { sent = true; });
  const send = inp.onchange;
  inp.onchange = () => { const f = inp.files?.[0]; go.disabled = !f; $("pp-up").classList.toggle("on", !!f); $("pp-un").textContent = f ? f.name : t("Add a photo"); $("pp-us").textContent = f ? t("Tap to pick another") : t("Whole page, clear"); $("doc-msg").innerHTML = ""; };
  go.onclick = async () => { if (!inp.files?.[0]) return; go.disabled = true; go.textContent = t("Sending…"); await send(); if (!here() || !go.isConnected) return;
    if (sent) { navigate("#/biz"); return; }
    const why = $("doc-msg").innerHTML; go.textContent = t("Send"); inp.value = ""; inp.onchange(); $("doc-msg").innerHTML = why; };
}

const day = (s) => new Intl.DateTimeFormat(i18n.locale || undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${s}T00:00:00Z`));
// The server call answers for the last full week and doesn't know which week was the first: only link here right after a restaurant's first full week (NOTE.md)
async function week(vid) {
  setTitle(t("Your first week"));
  const w = await rpc("owner_quiet_week", { p_venue: vid }); if (!/^#\/biz\/week\//.test(location.hash)) return;
  const p = readGoalPlan(), n = Math.max(0, Math.round(Number(w?.guests) || 0)), v = encodeURIComponent(vid);
  screen(T("Your first week"), `<p class="pp-sub">${esc(t("%@ to %@", day(w.week_start), day(w.week_end)))}</p>
    <div class="pp-r">${p ? row(T("Your plan"), `${p.week_tables === 1 ? T("Up to 1 table") : T("Up to %@ tables", `${p.week_tables}`)}<small>${p.expect_tables ? T("We expected about %@", `${p.expect_tables}`) : T("We expected fewer than 1")}</small>`) : ""}${row(T("You got"), n === 0 ? T("No guests yet") : n === 1 ? T("1 guest") : T("%@ guests", `${n}`))}</div>
    <p class="pp-q a">${T("We’re in our pilot, so your tables may not fill yet. Offers like yours give more people a reason to join and turn on notifications.")}</p>`,
  `<a class="pp-go w" href="#/biz/v/${v}?tab=offers">${T("Change my plan")}</a><a class="pp-go" href="#/biz/v/${v}?tab=bookings">${T("See my bookings")}</a>`);
}

export default async function planPages(path) {
  setupMode(true);
  try { await (path === "/biz/plan" ? welcome() : week(decodeURIComponent(path.slice(10)))); }
  catch (e) { screen(T("Your plan"), `<div class="pp-e">${errNote(e)}</div>`, `<a class="pp-go" href="#/biz">${T("Your restaurants")}</a>`); }
}
