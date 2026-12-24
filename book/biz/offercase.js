// offer-case-web-01 (eb-web, 23 Dec 2026): the web side of pos-case01 (review/2026-12-23-pos-case01), same words as the app's
// OwnerOfferCase.swift. Results gets "The case for a higher offer" (api.offer_case, read-only, last 90 days); its page shows
// Your numbers, By offer you ran and Offers near you; "Connect your POS" shows only while api.pos_status says available.
// Every forward number says "Estimate". Connecting Square is app-only: Square's sign-in returns to the app (earlybird://),
// so the web shows the status, Read again and Disconnect, and what we read (offer-case-web-02: no line where the button would be).
// global12b: every visible line goes through i18n (book/locales/<lang>.json); English output is unchanged.
import i18n from "../language.js?v=global04";
import { showPortal, venueInfo, loadingFrame, failFrame, num } from "./portal.js?v=global04";
const EB = window.EB;
const { rpc, esc, setTitle, Auth, CFG } = EB;

export const band = (b) => (b >= 40 ? `${num(40)}–${num(50)}%` : `${num(b)}–${num(b + 9)}%`);
export const pct = (f) => (f == null ? "–" : `${num(Math.round(f * 100))}%`);
const isArea = (d) => d.compare_scope === "area";
export function noEstimateLine(d) {
  const area = isArea(d);
  switch (d.no_estimate_reason) {
    case "already_top": return i18n.phrase("You already offer the top range (40–50% off).", false);
    case "higher_not_fuller": return area
      ? i18n.phrase("Places near you with higher offers didn't fill more of their tables in these %@ days.", false, `${num(d.days)}`)
      : i18n.phrase("Places in your city with higher offers didn't fill more of their tables in these %@ days.", false, `${num(d.days)}`);
    case "no_live_offer": return i18n.phrase("Once your offer is live, this shows how it compares.", false);
    default: return area
      ? i18n.phrase("Not enough offers near you yet to compare. This fills in as more places run offers.", false)
      : i18n.phrase("Not enough offers in your city yet to compare. This fills in as more places run offers.", false);
  }
}
// The card's lines: own numbers, then the estimate (or why there is none).
export function summaryHtml(d) {
  const o = d.own || {}, e = d.estimate, area = isArea(d);
  return `${d.offer_pct != null ? `<p class="oc-now">${i18n.phrase("Your offer now: %@% off", true, `${num(d.offer_pct)}`)}</p>` : ""}
    <p class="oc-line">${i18n.phrase("%@ claims · %@ bookings · %@ guests booked · %@ came", true, `${num(o.claims)}`, `${num(o.bookings)}`, `${num(o.guests)}`, `${num(o.came)}`)}</p>
    ${o.tables_offered > 0 ? `<p class="small muted">${i18n.phrase("%@ of your offered tables were booked (%@ of about %@).", true, `${pct(o.fill)}`, `${num(o.bookings)}`, `${num(o.tables_offered)}`)}</p>` : ""}
    ${e ? `<div class="oc-est"><span class="oc-tag">${i18n.phrase("Estimate", true)}</span>
      <p class="oc-big">${i18n.phrase("At %@ off, about +%@ tables and +%@ guests a month.", true, `${band(e.to_band)}`, `${num(e.extra_tables_month)}`, `${num(e.extra_guests_month)}`)}</p>
      <p class="small muted">${area
        ? i18n.phrase("Places near you at %@ off filled %@ of their tables; at %@ off, %@ (%@ places). Applied to your %@ tables a month.", true, `${band(e.to_band)}`, `${pct(e.fill_to)}`, `${band(e.from_band)}`, `${pct(e.fill_from)}`, `${num(e.restaurants)}`, `${num(e.tables_offered_month)}`)
        : i18n.phrase("Places in your city at %@ off filled %@ of their tables; at %@ off, %@ (%@ places). Applied to your %@ tables a month.", true, `${band(e.to_band)}`, `${pct(e.fill_to)}`, `${band(e.from_band)}`, `${pct(e.fill_from)}`, `${num(e.restaurants)}`, `${num(e.tables_offered_month)}`)}</p></div>`
      : `<p class="small muted">${esc(noEstimateLine(d))}</p>`}`;
}
export const cardHtml = (vid, d) => `<a class="pt-card oc-card" href="#/biz/v/${esc(vid)}?tab=results&case=1">
  <div class="oc-head"><h3>${i18n.phrase("The case for a higher offer", true)}</h3><span class="small muted">${i18n.phrase("Last %@ days", true, `${num(d.days)}`)}</span></div>
  ${summaryHtml(d)}<p class="oc-more">${i18n.phrase("See the numbers", true)} ›</p></a>`;
const row = (t, sub, right) => `<div class="pt-kv"><span>${t}<small>${sub}</small></span><b>${right || ""}</b></div>`;
export function pageHtml(vid, d, pos) {
  const area = isArea(d), by = d.own_by_offer || [], cmp = d.compare || [];
  return `<section class="pt-card"><div class="oc-head"><h3>${i18n.phrase("Your numbers", true)}</h3><span class="small muted">${i18n.phrase("Last %@ days", true, `${num(d.days)}`)}</span></div>${summaryHtml(d)}</section>
    ${by.length ? `<section class="pt-card"><h3>${i18n.phrase("By offer you ran", true)}</h3>${by.map((r) => row(i18n.phrase("%@% off", true, `${num(r.pct)}`), i18n.phrase("%@ bookings · %@ guests", true, `${num(r.bookings)}`, `${num(r.guests)}`), r.tables_offered > 0 ? i18n.phrase("%@ booked", true, `${pct(r.fill)}`) : "")).join("")}
      <p class="small muted">${i18n.phrase("Tables offered are counted from your weekly plan as it is now.", true)}</p></section>` : ""}
    ${cmp.length ? `<section class="pt-card"><div class="oc-head"><h3>${area ? i18n.phrase("Offers near you", true) : i18n.phrase("Offers in your city", true)}</h3><span class="small muted">${i18n.phrase("Same meals", true)}</span></div>
      ${cmp.map((b) => row(i18n.phrase("%@ off", true, `${band(b.band)}`), i18n.phrase("%@ places · %@ tables offered", true, `${num(b.restaurants)}`, `${num(b.tables_offered)}`), i18n.phrase("%@ booked", true, `${pct(b.fill)}`))).join("")}
      <p class="small muted">${area
        ? i18n.phrase("Real bookings at other restaurants near you; groups of fewer than 3 places are left out. What a higher offer would do for you is an estimate.", true)
        : i18n.phrase("Real bookings at other restaurants in your city; groups of fewer than 3 places are left out. What a higher offer would do for you is an estimate.", true)}</p></section>` : "" /* offer-case-web-03: nothing to compare = no card; Your numbers already says why */}
    ${pos?.available ? `<section class="pt-card"><h3>${i18n.phrase("More data", true)}</h3>
      <a class="pt-kv oc-pos" href="#/biz/v/${esc(vid)}?tab=results&pos=1"><span>${i18n.phrase("Connect your POS", true)}</span><b>${pos.status === "connected" ? i18n.phrase("Connected", true) : "Square"} ›</b></a>
      <p class="small muted">${i18n.phrase("Your sales by hour make the quiet times and the estimate more exact.", true)}</p></section>` : ""}`;
}
const statusWord = (s) => (s?.status === "connected" ? i18n.phrase("Connected", true) : s?.status === "error" ? i18n.phrase("Needs attention", true) : i18n.phrase("Not connected", true));
const day = (iso) => { const t = Date.parse(iso || ""); return isNaN(t) ? "" : new Date(t).toLocaleString(i18n.locale, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); };
export function posHtml(s, note = "") {
  const on = s?.status === "connected";
  return `<section class="pt-card"><div class="oc-head"><h3>Square</h3><span class="small muted">${statusWord(s)}</span></div>
    ${on ? `${s.merchant_name ? `<p>${i18n.phrase("Connected to %@.", true, `${esc(s.merchant_name)}`)}</p>` : ""}
      ${s.last_sync_orders != null && day(s.last_sync_at) ? `<p class="small muted">${i18n.phrase("Last read %@: %@ orders.", true, `${esc(day(s.last_sync_at))}`, `${num(s.last_sync_orders)}`)}</p>` : ""}
      ${s.last_error ? `<p class="small muted">${esc(s.last_error)}</p>` : ""}
      <div class="pt-btns"><button class="btn line sm" type="button" data-pos="sync">${i18n.phrase("Read again", true)}</button><button class="btn line sm" type="button" data-pos="disconnect">${i18n.phrase("Disconnect", true)}</button></div>`
    : `<p>${i18n.phrase("Connect your Square account so we can read your sales by day and hour. It takes a minute, and you sign in on Square's own page.", true)}</p>`}
    ${note ? `<p class="small muted" id="oc-note">${esc(note)}</p>` : ""}</section>
    <section class="pt-card"><h3>${i18n.phrase("What we read", true)}</h3><ul class="oc-ul"><li>${i18n.phrase("Your business name and locations.", true)}</li><li>${i18n.phrase("Completed orders from the last 8 weeks: time, total, and item names and counts.", true)}</li></ul>
      <h4>${i18n.phrase("What we never read", true)}</h4><ul class="oc-ul"><li>${i18n.phrase("Card numbers or payment details.", true)}</li><li>${i18n.phrase("Guests' names, emails or phone numbers.", true)}</li></ul>
      <h4>${i18n.phrase("What we keep", true)}</h4><ul class="oc-ul"><li>${i18n.phrase("Your sales by day and hour, and your top items. We use them to find your quiet times and size your offer.", true)}</li></ul>
      <p class="small muted">${i18n.phrase("Read-only: Early Bird can't change anything in Square. Disconnect any time; sales by hour already read stay, like an uploaded report.", true)}</p></section>`;
}
export const CSS = `.oc-card{display:block;color:inherit;text-decoration:none}.oc-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.oc-head h3{margin:0 0 10px}
.oc-now{font-weight:600;margin:0 0 6px}.oc-line{margin:0 0 6px}.oc-est{background:rgba(0,0,0,.05);border-radius:14px;padding:12px;margin-top:10px}
.oc-tag{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;opacity:.7}.oc-big{font-weight:600;margin:4px 0 6px}
.oc-more{text-align:right;font-weight:600;margin:10px 0 0}.oc-pos{color:inherit;text-decoration:none}.oc-ul{margin:6px 0 10px;padding-left:20px}`;
const css = () => { if (!document.getElementById("oc-css")) { const s = document.createElement("style"); s.id = "oc-css"; s.textContent = CSS; document.head.appendChild(s); } };

// Results: fill the slot once the numbers load; any error leaves the card out.
export async function fillCard(vid) {
  let d; try { d = await rpc("offer_case", { p_venue: vid, p_days: 90 }); } catch { d = null; }
  const slot = document.getElementById("oc-slot"); if (!slot) return;
  if (!d) { slot.remove(); return; }
  css(); slot.outerHTML = cardHtml(vid, d);
}
export async function viewCase(vid) {
  const title = i18n.phrase("The case for a higher offer", false);
  setTitle(title); css();
  loadingFrame(vid, "results", title);
  let d, venue, pos;
  try { [d, venue, pos] = await Promise.all([rpc("offer_case", { p_venue: vid, p_days: 90 }), venueInfo(vid), rpc("pos_status", { p_venue: vid }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "results", title, e); }
  showPortal(venue, "results", title, `<p><a class="link" href="#/biz/v/${esc(vid)}?tab=results">← ${i18n.phrase("Results", true)}</a></p>${pageHtml(vid, d, pos)}`);
}
async function posCall(action, vid) {
  const token = Auth.session()?.access_token;
  const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/pos-connect`, { method: "POST",
    headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ action, venue_id: vid }) });
  return res.json().catch(() => ({}));
}
export async function viewPos(vid, note = "") {
  const title = i18n.phrase("Connect your POS", false);
  setTitle(title); css();
  loadingFrame(vid, "results", title);
  let s, venue;
  try { [s, venue] = await Promise.all([rpc("pos_status", { p_venue: vid }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "results", title, e); }
  showPortal(venue, "results", title, `<p><a class="link" href="#/biz/v/${esc(vid)}?tab=results&case=1">← ${i18n.phrase("The case for a higher offer", true)}</a></p>${posHtml(s, note)}`);
  document.querySelectorAll("[data-pos]").forEach((b) => b.addEventListener("click", async () => {
    const a = b.dataset.pos;
    if (a === "disconnect" && !window.confirm(i18n.phrase("Disconnect Square?", false) + "\n\n" + i18n.phrase("Early Bird stops reading your sales. Your sales by hour already read stay.", false))) return;
    document.querySelectorAll("[data-pos]").forEach((x) => (x.disabled = true));
    let r; try { r = await posCall(a, vid); } catch { r = {}; }
    const msg = r.ok === true ? "" : r.reason === "too_few_orders" ? i18n.phrase("Fewer than 10 completed orders in the last 8 weeks.", false) : i18n.phrase("Square didn't answer. Try again.", false);
    viewPos(vid, msg);
  }));
}
