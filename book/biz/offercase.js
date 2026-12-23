// offer-case-web-01 (eb-web, 23 Dec 2026): the web side of pos-case01 (review/2026-12-23-pos-case01), same words as the app's
// OwnerOfferCase.swift. Results gets "The case for a higher offer" (api.offer_case, read-only, last 90 days); its page shows
// Your numbers, By offer you ran and Offers near you; "Connect your POS" shows only while api.pos_status says available.
// Every forward number says "Estimate". Connecting Square is app-only: Square's sign-in returns to the app (earlybird://),
// so the web shows the status, Read again and Disconnect, and what we read (offer-case-web-02: no line where the button would be).
import { showPortal, venueInfo, loadingFrame, failFrame, num } from "./portal.js?v=20261220bls1";
const EB = window.EB;
const { rpc, esc, setTitle, Auth, CFG } = EB;

export const band = (b) => (b >= 40 ? "40–50%" : `${b}–${b + 9}%`);
export const pct = (f) => (f == null ? "–" : `${Math.round(f * 100)}%`);
const nearOf = (d) => (d.compare_scope === "area" ? "near you" : "in your city");
export function noEstimateLine(d) {
  const near = nearOf(d);
  switch (d.no_estimate_reason) {
    case "already_top": return "You already offer the top range (40–50% off).";
    case "higher_not_fuller": return `Places ${near} with higher offers didn't fill more of their tables in these ${d.days} days.`;
    case "no_live_offer": return "Once your offer is live, this shows how it compares.";
    default: return `Not enough offers ${near} yet to compare. This fills in as more places run offers.`;
  }
}
// The card's lines: own numbers, then the estimate (or why there is none).
export function summaryHtml(d) {
  const o = d.own || {}, e = d.estimate, near = nearOf(d);
  return `${d.offer_pct != null ? `<p class="oc-now">Your offer now: ${num(d.offer_pct)}% off</p>` : ""}
    <p class="oc-line">${num(o.claims)} claims · ${num(o.bookings)} bookings · ${num(o.guests)} guests booked · ${num(o.came)} came</p>
    ${o.tables_offered > 0 ? `<p class="small muted">${pct(o.fill)} of your offered tables were booked (${num(o.bookings)} of about ${num(o.tables_offered)}).</p>` : ""}
    ${e ? `<div class="oc-est"><span class="oc-tag">Estimate</span>
      <p class="oc-big">At ${band(e.to_band)} off, about +${num(e.extra_tables_month)} tables and +${num(e.extra_guests_month)} guests a month.</p>
      <p class="small muted">Places ${near} at ${band(e.to_band)} off filled ${pct(e.fill_to)} of their tables; at ${band(e.from_band)} off, ${pct(e.fill_from)} (${num(e.restaurants)} places). Applied to your ${num(e.tables_offered_month)} tables a month.</p></div>`
      : `<p class="small muted">${esc(noEstimateLine(d))}</p>`}`;
}
export const cardHtml = (vid, d) => `<a class="pt-card oc-card" href="#/biz/v/${esc(vid)}?tab=results&case=1">
  <div class="oc-head"><h3>The case for a higher offer</h3><span class="small muted">Last ${num(d.days)} days</span></div>
  ${summaryHtml(d)}<p class="oc-more">See the numbers ›</p></a>`;
const row = (t, sub, right) => `<div class="pt-kv"><span>${t}<small>${sub}</small></span><b>${right || ""}</b></div>`;
export function pageHtml(vid, d, pos) {
  const near = nearOf(d), by = d.own_by_offer || [], cmp = d.compare || [];
  return `<section class="pt-card"><div class="oc-head"><h3>Your numbers</h3><span class="small muted">Last ${num(d.days)} days</span></div>${summaryHtml(d)}</section>
    ${by.length ? `<section class="pt-card"><h3>By offer you ran</h3>${by.map((r) => row(`${num(r.pct)}% off`, `${num(r.bookings)} bookings · ${num(r.guests)} guests`, r.tables_offered > 0 ? `${pct(r.fill)} booked` : "")).join("")}
      <p class="small muted">Tables offered are counted from your weekly plan as it is now.</p></section>` : ""}
    ${cmp.length ? `<section class="pt-card"><div class="oc-head"><h3>Offers ${near}</h3><span class="small muted">Same meals</span></div>
      ${cmp.map((b) => row(`${band(b.band)} off`, `${num(b.restaurants)} places · ${num(b.tables_offered)} tables offered`, `${pct(b.fill)} booked`)).join("")}
      <p class="small muted">Real bookings at other restaurants ${near}; groups of fewer than 3 places are left out. What a higher offer would do for you is an estimate.</p></section>` : "" /* offer-case-web-03: nothing to compare = no card; Your numbers already says why */}
    ${pos?.available ? `<section class="pt-card"><h3>More data</h3>
      <a class="pt-kv oc-pos" href="#/biz/v/${esc(vid)}?tab=results&pos=1"><span>Connect your POS</span><b>${pos.status === "connected" ? "Connected" : "Square"} ›</b></a>
      <p class="small muted">Your sales by hour make the quiet times and the estimate more exact.</p></section>` : ""}`;
}
const statusWord = (s) => (s?.status === "connected" ? "Connected" : s?.status === "error" ? "Needs attention" : "Not connected");
const day = (iso) => { const t = Date.parse(iso || ""); return isNaN(t) ? "" : new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); };
export function posHtml(s, note = "") {
  const on = s?.status === "connected";
  return `<section class="pt-card"><div class="oc-head"><h3>Square</h3><span class="small muted">${statusWord(s)}</span></div>
    ${on ? `${s.merchant_name ? `<p>Connected to ${esc(s.merchant_name)}.</p>` : ""}
      ${s.last_sync_orders != null && day(s.last_sync_at) ? `<p class="small muted">Last read ${esc(day(s.last_sync_at))}: ${num(s.last_sync_orders)} orders.</p>` : ""}
      ${s.last_error ? `<p class="small muted">${esc(s.last_error)}</p>` : ""}
      <div class="pt-btns"><button class="btn line sm" type="button" data-pos="sync">Read again</button><button class="btn line sm" type="button" data-pos="disconnect">Disconnect</button></div>`
    : `<p>Connect your Square account so we can read your sales by day and hour. It takes a minute, and you sign in on Square's own page.</p>`}
    ${note ? `<p class="small muted" id="oc-note">${esc(note)}</p>` : ""}</section>
    <section class="pt-card"><h3>What we read</h3><ul class="oc-ul"><li>Your business name and locations.</li><li>Completed orders from the last 8 weeks: time, total, and item names and counts.</li></ul>
      <h4>What we never read</h4><ul class="oc-ul"><li>Card numbers or payment details.</li><li>Guests' names, emails or phone numbers.</li></ul>
      <h4>What we keep</h4><ul class="oc-ul"><li>Your sales by day and hour, and your top items. We use them to find your quiet times and size your offer.</li></ul>
      <p class="small muted">Read-only: Early Bird can't change anything in Square. Disconnect any time; sales by hour already read stay, like an uploaded report.</p></section>`;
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
  setTitle("The case for a higher offer"); css();
  loadingFrame(vid, "results", "The case for a higher offer");
  let d, venue, pos;
  try { [d, venue, pos] = await Promise.all([rpc("offer_case", { p_venue: vid, p_days: 90 }), venueInfo(vid), rpc("pos_status", { p_venue: vid }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "results", "The case for a higher offer", e); }
  showPortal(venue, "results", "The case for a higher offer", `<p><a class="link" href="#/biz/v/${esc(vid)}?tab=results">← Results</a></p>${pageHtml(vid, d, pos)}`);
}
async function posCall(action, vid) {
  const token = Auth.session()?.access_token;
  const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/pos-connect`, { method: "POST",
    headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ action, venue_id: vid }) });
  return res.json().catch(() => ({}));
}
export async function viewPos(vid, note = "") {
  setTitle("Connect your POS"); css();
  loadingFrame(vid, "results", "Connect your POS");
  let s, venue;
  try { [s, venue] = await Promise.all([rpc("pos_status", { p_venue: vid }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "results", "Connect your POS", e); }
  showPortal(venue, "results", "Connect your POS", `<p><a class="link" href="#/biz/v/${esc(vid)}?tab=results&case=1">← The case for a higher offer</a></p>${posHtml(s, note)}`);
  document.querySelectorAll("[data-pos]").forEach((b) => b.addEventListener("click", async () => {
    const a = b.dataset.pos;
    if (a === "disconnect" && !window.confirm("Disconnect Square?\n\nEarly Bird stops reading your sales. Your sales by hour already read stay.")) return;
    document.querySelectorAll("[data-pos]").forEach((x) => (x.disabled = true));
    let r; try { r = await posCall(a, vid); } catch { r = {}; }
    const msg = r.ok === true ? "" : r.reason === "too_few_orders" ? "Fewer than 10 completed orders in the last 8 weeks." : "Square didn't answer. Try again.";
    viewPos(vid, msg);
  }));
}
