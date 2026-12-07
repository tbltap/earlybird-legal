// errfirst-web-01: errors that need another step first say which, with a button to it (biz.js errNote)
// Early Bird for restaurants: the newer owner portal screens (W7, 29 Nov 2026), drawn in the shared portal frame from portal.js.
// Results (api.venue_results), What guests like (api.guest_likes + api.guest_insights), one guest (api.guest_profile,
// api.add_guest_note, api.delete_guest_note, with the row from api.customers), Reviews (api.venue_reviews, api.reply_review),
// QR codes and pucks (api.venue_codes, make_sticker_code, rename_code, remove_sticker_code, venue_supply_orders, order_supplies)
// and the monthly statement (api.statement). Every number comes from the server; nothing is sample data.
// Mock-ups: portal-results(-empty), portal-guest-likes, portal-guest, portal-reviews, portal-qr, portal-statement.
import { errText, note, confirmInline, billingCall, busyForm, errNote } from "./biz.js?v=20261207sg1";
import { rate10 } from "../core.js?v=20261207sg1";
import { showPortal, venueInfo, loadingFrame, failFrame, tiles, lineChart, darkCard, pic, num } from "./portal.js?v=20261207sg1";
const EB = window.EB;
const { rpc, esc, toast, go, setTitle } = EB;

const money = (c) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: c % 100 ? 2 : 0 }).format((c || 0) / 100);
const dollars = (n) => "$" + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
const short = (iso) => (iso ? new Date(String(iso).length === 10 ? iso + "T12:00:00Z" : iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: String(iso).length === 10 ? "UTC" : undefined }) : "");
const pl = (n, w, ws = w + "s") => `${num(n)} ${n === 1 ? w : ws}`;
const cap = (s) => String(s || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const DAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
const kv = (k, v, sub = "") => `<div class="pt-kv"><span>${k}${sub ? `<small>${sub}</small>` : ""}</span><b>${v}</b></div>`;
// change from the period before: "↑ 12%" style, only when there is a period before with data
const change = (a, b) => {
  if (b === undefined || b === null) return ["", ""];
  if (!b) return a ? ["new", "up"] : ["same", ""];
  const p = Math.round(((a - b) / b) * 100);
  return [p === 0 ? "same" : `${Math.abs(p)}%`, p > 0 ? "up" : p < 0 ? "down" : ""];
};

export default async function viewMore(vid, q) {
  if (q.tab === "results") return viewResults(vid, q);
  if (q.tab === "likes") return viewLikes(vid, q);
  if (q.tab === "guest") return viewGuest(vid, q);
  if (q.tab === "reviews") return viewReviews(vid, q);
  if (q.tab === "codes") return viewCodes(vid, q);
  if (q.tab === "statement") return viewStatement(vid, q);
}

/* ───────────────────────────── Results ───────────────────────────── */
async function viewResults(vid, q) {
  setTitle("Results");
  const period = q.period === "month" ? "month" : "week";
  const toggle = `<div class="pt-seg">${[["week", "Week"], ["month", "Month"]].map(([k, l]) => k === period ? `<span class="on">${l}</span>` : `<a href="#/biz/v/${vid}?tab=results&period=${k}">${l}</a>`).join("")}</div>`;
  loadingFrame(vid, "results", "Results", { toggle });
  // Receipts from guests (0516, the app's Insights): counts only, this month and all time. Any error: the card is left out.
  const from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to = new Date(Date.now() + 864e5).toISOString().slice(0, 10);   // owner-insights: today − 29 to tomorrow
  let r, venue, ins;
  try { [r, venue, ins] = await Promise.all([rpc("venue_results", { p_venue: vid, p_period: period, p_count: period === "week" ? 8 : 6 }), venueInfo(vid),
    rpc("owner_insights", { p_venue: vid, p_from: from, p_to: to }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "results", "Results", e); }
  const rows = r.rows || [], cur = rows[rows.length - 1] || {}, prev = rows[rows.length - 2];
  const label = (x) => period === "week" ? short(x.start) : new Date(x.start + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  const curName = period === "week" ? `Week of ${short(cur.start)}` : new Date((cur.start || "2026-01-01") + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const was = (f, k) => (prev ? `${f(prev[k] || 0)} the ${period} before` : "");
  const t = (k) => change(cur[k] || 0, prev ? prev[k] || 0 : undefined);
  const T = r.totals || {}, meal = cur.covers_by_meal || {}, src = cur.bookings_by_source || {};
  const srcTxt = [["app", "the app"], ["web", "the website"], ["ai", "AI assistants"], ["link", "your links"], ["unknown", "other"]].filter(([k]) => src[k]).map(([k, l]) => `${src[k]} from ${l}`).join(" · ");
  const mealTxt = [["breakfast", "breakfast"], ["lunch", "lunch"], ["dinner", "dinner"]].filter(([k]) => meal[k]).map(([k, l]) => `${meal[k]} at ${l}`).join(" · ");
  const body = `
    ${tiles([["Guests seated", "users", num(cur.covers), t("covers")[0], was(num, "covers"), t("covers")[1]],
      ["Bookings", "cal", num(cur.bookings), t("bookings")[0], was(num, "bookings"), t("bookings")[1]],
      ["Guests paid for food", "card", dollars(cur.food_paid), t("food_paid")[0], was(dollars, "food_paid"), t("food_paid")[1]],
      ["No-shows", "pause", num(cur.no_shows), t("no_shows")[0], was(num, "no_shows"), t("no_shows")[1] === "up" ? "upbad" : t("no_shows")[1] === "down" ? "downgood" : ""]])}
    ${lineChart({ title: `Guests seated by ${period}`, vals: rows.map((x) => x.covers || 0), labels: rows.map(label), pick: rows.length - 1,
      right: `<span class="pt-period">Last ${rows.length} ${period}s</span>`, foot: r.has_data ? `${pl(T.covers || 0, "guest")} seated in the last ${rows.length} ${period}s` : "",
      btn: `<a class="btn line sm" href="#/biz/v/${vid}?tab=bookings">Today</a>`, empty: "Your results show here after your first Early Bird guests check in." })}
    ${darkCard(curName, [
      kv("Bookings", num(cur.bookings)), kv("Diners booked", num(cur.booked_covers)), kv("Diners seated", num(cur.covers), mealTxt),
      kv("No-shows", num(cur.no_shows)), kv("Guests paid for food", dollars(cur.food_paid), "After the incentive."),
      kv("Incentive given", dollars(cur.discount)),
      ...(r.extras_item ? [kv(`Estimated ${esc(String(r.extras_item).toLowerCase())} sold`, dollars(cur.extras_estimate), `${num(cur.covers)} seated × ${dollars(r.extras_price)} from your menu`)] : []),
      kv("Where bookings came from", srcTxt ? esc(srcTxt) : "—")].join(""), { cls: "pt-kvs" })}
    <section class="pt-card"><h3>Last ${rows.length} ${period}s</h3>
      ${kv("Bookings", num(T.bookings))}${kv("Diners seated", num(T.covers))}${kv("No-shows", num(T.no_shows))}${kv("Guests paid for food", dollars(T.food_paid))}${kv("Incentive given", dollars(T.discount))}</section>
    ${"" /* proof-matrix-03 (M-CASH-2): Venuu cash hidden (owner 1 Dec), as in the app: no receipts card */}
    <p class="fine">From your Early Bird bookings. Guests paid for food is the food bill after the incentive; the estimate of extras uses your menu price.</p>`;
  showPortal(venue, "results", "Results", body, { toggle });
}

// Words as the app's "Receipts from guests" page (OwnerInsights.swift).
function receiptsCard(rc) {
  if (!rc || (!rc.month && !rc.all_time)) return "";
  const block = (title, c) => (c ? `<p class="eyebrow pt-rc-h">${title}</p>${kv("Guests who sent one", num(c.guests || 0))}${kv("Receipts", num(c.receipts || 0))}${kv("Approved", num(c.approved || 0))}${kv("Waiting", num(c.waiting || 0))}` : "");
  const g = rc.month?.guests || 0;
  return `<section class="pt-card"><h3>Receipts from guests</h3><p class="small">${g === 1 ? "1 guest" : `${num(g)} guests`} sent a receipt from your place this month.</p>${block("This month", rc.month)}${block("All time", rc.all_time)}
    <p class="small muted">Guests snap their receipt after eating here to earn Venuu cash. Approved: we checked it. Waiting: we're still checking. You never see their photo or name.</p></section>`;
}

/* ───────────────────────────── What guests like ───────────────────────────── */
async function viewLikes(vid, q) {
  setTitle("What guests like");
  loadingFrame(vid, "likes", "What guests like");
  let L, ins, venue;
  try { [L, ins, venue] = await Promise.all([rpc("guest_likes", { p_venue: vid }), rpc("guest_insights", { p_venue: vid }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "likes", "What guests like", e); }
  const g = ins.guests || {}, lp = g.lapsed || {}, lapsed = (lp.d30_60 || 0) + (lp.d60_90 || 0) + (lp.d90_plus || 0);
  const busy = (ins.when || []).slice().sort((a, b) => b.bookings - a.bookings)[0];
  const looked = L.looked || [], ordered = L.ordered || [], rated = L.rated || [], away = L.elsewhere || [];
  const taste = ins.taste || null;
  const chips = (arr, key = "key") => `<div class="pt-chips">${arr.map((x) => `<span class="chip"><b>${esc(cap(x[key]))}</b> ${num(x.guests)}</span>`).join("")}</div>`;
  const body = `
    ${tiles([["New in the last 30 days", "users", num(g.new_30d), "", g.total ? `of ${pl(g.total, "guest")}` : "", ""],
      ["Came back more than once", "star", num(g.repeat), "", g.total ? `of ${pl(g.total, "guest")}` : "", ""],
      ["Not back in over 30 days", "clock", num(lapsed), "", lapsed ? `${lp.d30_60 || 0} + ${lp.d60_90 || 0} + ${lp.d90_plus || 0}` : "", ""],
      ["Busiest", "cal", busy ? DAYS[busy.weekday] : "—", "", busy ? `${busy.meal ? `at ${esc(busy.meal)}, ` : ""}${pl(busy.bookings, "booking")}` : "last 180 days", ""]])}
    ${lineChart({ title: "Most looked at on your menu", vals: looked.map((x) => x.views), labels: looked.map((x) => x.name), fmt: (v) => `${num(v)} views`,
      right: `<span class="pt-period">Last 30 days</span>`, foot: looked.length ? `${esc(looked[0].name)} was opened ${pl(looked[0].views, "time")}` : "",
      empty: "Shows once a dish on your menu has been opened 5 times in 30 days." })}
    ${darkCard("Most ordered here", ordered.length ? ordered.map((x) => `<div class="pt-row pt-lr"><div class="pt-mc"><b>${esc(x.name)}</b></div><div class="pt-c pt-r">${pl(x.guests, "guest")}</div></div>`).join("")
        : `<p class="pt-none">Nothing yet. A dish shows here once ${L.min_here} or more guests added it on a receipt.</p>`,
      { right: `<span class="pt-note0">From receipts guests added</span>`, foot: `A dish shows once ${L.min_here} or more guests are behind it. Nothing here names a guest.` })}
    <div class="pt-two">
      <section class="pt-card"><h3>Best rated here</h3>${rated.length ? rated.map((x) => kv(esc(x.name), `★ ${x.score} · ${pl(x.guests, "guest")}`)).join("") : `<p class="small muted">Shows once ${L.min_here} guests rate a dish.</p>`}
        <p class="small muted">Dishes your guests rated here, out of 10.</p></section>
      <section class="pt-card"><h3>Out and about</h3>
        ${away.length ? `<p class="small muted">Also order elsewhere</p>${chips(away)}` : ""}
        ${taste?.cuisines?.length ? `<p class="small muted">Food they love</p>${chips(taste.cuisines)}` : ""}
        ${taste?.vibes?.length ? `<p class="small muted">The kind of night out</p>${chips(taste.vibes)}` : ""}
        ${!away.length && !taste ? `<p class="small muted">Not enough guests yet.</p>` : ""}
        <p class="small muted">${esc(L.elsewhere_note || "")} ${esc(ins.taste_note || "")}</p></section>
    </div>
    <p class="fine">${esc(ins.privacy || "")} This fills in as guests visit, add receipts and rate dishes.</p>`;
  showPortal(venue, "likes", "What guests like", body);
}

/* ───────────────────────────── One guest ───────────────────────────── */
async function viewGuest(vid, q) {
  setTitle("Guest");
  const back = [`#/biz/v/${vid}?tab=guests`, "Your guests"];
  loadingFrame(vid, "guests", "Guest");
  let p, cs, venue;
  try { [p, cs, venue] = await Promise.all([rpc("guest_profile", { p_venue: vid, p_guest: q.g }), rpc("customers", { p_venue: vid, p_limit: 200 }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "guests", "Guest", e); }
  const c = (cs.customers || []).find((x) => x.id === q.g) || {};
  const name = [c.first_name, c.last_name].filter(Boolean).join(" ") || "Guest";
  if (!p.listed) return showPortal(venue, "guests", name, `${note("This guest isn't in your list any more.", "info")}<p><a class="btn line sm" href="${back[0]}">Your guests</a></p>`);
  const h = p.habits || null, notes = p.notes || [], orders = p.orders || [], rated = p.rated || [], reviews = p.reviews || [], reqs = p.requests || [];
  const said = reviews.map((r) => `<div class="pt-said"><b>★ ${r.score}${r.dish ? ` · ${esc(r.dish)}` : ""} · ${esc(short(r.at))}</b>${r.text ? `<p>“${esc(r.text)}”</p>` : ""}${r.reply ? `<small>Your reply: ${esc(r.reply)}</small>` : ""}</div>`)
    .concat(reqs.map((r) => `<div class="pt-said"><b>Asked when booking · ${esc(short(r.at))}</b><p>“${esc(r.text)}”</p><small>Booking requests are kept for 30 days.</small></div>`)).join("");
  const body = `
    ${tiles([["Visits here", "users", num(c.visits), "", `${pl(c.bookings || 0, "booking")}`, ""],
      ["Usually a table for", "cal", h?.party ? num(h.party) : "—", "", h ? `from ${pl(h.kept, "booking")}` : "shows after 2 bookings", ""],
      ["Last visit", "clock", c.last_visit ? esc(short(c.last_visit)) : "—", "", c.last_booking ? `last booked ${esc(short(c.last_booking))}` : "", ""],
      ["Rated a dish here", "star", num(rated.length), "", rated[0] ? `${esc(rated[0].name)}, ${rated[0].score}` : "", ""]])}
    <div class="pt-split">
      <div class="pt-col">
        ${darkCard("Visits", [kv("Visits", num(c.visits)), kv("Bookings", num(c.bookings)), kv("Diners brought", num(c.covers)),
          kv("Cancellations", num(c.cancellations)), kv("No-shows", num(c.no_shows)), kv("First seen", c.first_seen ? esc(short(c.first_seen)) : "—"),
          ...(c.receipt_visits ? [kv("Visits with a receipt", num(c.receipt_visits))] : []), ...(c.reviews ? [kv("Reviews", num(c.reviews))] : [])].join(""),
          { cls: "pt-kvs", right: `<span class="pt-note0">${[c.share_contact ? "Shared contact" : "", c.marketing ? "Hears your offers" : "", c.favourite ? "♥ Favorite" : "", c.following ? "Follows you" : ""].filter(Boolean).join(" · ")}</span>`,
            foot: "Only this restaurant's visits. Incentivized tables get a percent off the bill unless you add a rule." })}
        ${said ? `<section class="pt-card"><h3>What they've said</h3>${said}<p class="small muted">Their reviews of you and what they asked for when booking.</p></section>` : ""}
      </div>
      <div class="pt-col">
        <section class="pt-card"><h3>Notes from your team</h3>
          ${notes.map((n) => `<div class="pt-noteitem"><p>${esc(n.body)}</p><small>${esc(n.by)} · ${esc(short(n.at))}</small><button class="btn sm line gn-del" type="button" id="gn-${esc(n.id)}" data-id="${esc(n.id)}">Delete</button></div>`).join("") || `<p class="small muted">No notes yet.</p>`}
          <form class="pt-addnote" id="gn" novalidate><label class="field"><span>Add a note</span><textarea id="gn-body" rows="3" maxlength="500" placeholder="Add a note, like “Likes the window table”"></textarea></label><button class="btn navy sm" type="submit">Save</button></form>
          <div id="gn-msg"></div>
          <p class="small muted">Only your team sees notes. No card numbers, phone numbers or anything unkind.</p></section>
        <section class="pt-card"><h3>Contact</h3>${c.share_contact ? `${c.email ? kv("Email", `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`) : ""}${c.phone ? kv("Phone", `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>`) : ""}
          <p class="small muted">Shown only because this guest chose to share it.</p>` : `<p class="small muted">This guest hasn't shared their phone or email.</p>`}</section>
        <section class="pt-card"><h3>What they order here</h3>${orders.map((o) => kv(esc(o.name), o.times === 1 ? "Once" : `${o.times} times`)).join("")}${rated.map((d) => kv(`Rated ${esc(d.name)}`, `★ ${d.score}`)).join("")}
          ${(p.likes || []).length ? `<p class="small muted">Tends to like: ${esc(p.likes.map(cap).join(", "))}</p>` : ""}
          <p class="small muted">${orders.length || rated.length ? "From receipts they added here and dishes they rated here." : "Nothing yet. This fills in from receipts they add here and dishes they rate."}</p></section>
        <section class="pt-card"><h3>How they come</h3>${h ? `${h.party ? kv("Usually a table for", num(h.party)) : ""}${h.weekday !== undefined || h.meal ? kv("Usually comes", `${h.weekday !== undefined ? DAYS[h.weekday] : ""}${h.meal ? `${h.weekday !== undefined ? " for " : ""}${esc(h.meal)}` : ""}`) : ""}${(h.occasions || []).length ? kv("Has told you about", esc(h.occasions.map(cap).join(", "))) : ""}
          <p class="small muted">From ${pl(h.kept, "booking")} here. A habit shows once it happened at least twice.</p>` : `<p class="small muted">Shows after 2 bookings here.</p>`}</section>
      </div>
    </div>`;
  showPortal(venue, "guests", name, body, { extra: `<a class="btn line sm" href="${back[0]}">${pic("back")}Your guests</a>` });
  document.getElementById("gn").onsubmit = async (e) => {
    e.preventDefault();
    const t = document.getElementById("gn-body").value.trim(), msg = document.getElementById("gn-msg");
    if (!t) { msg.innerHTML = note("Type a note first."); return; }
    try { const x = await rpc("add_guest_note", { p_venue: vid, p_guest: q.g, p_body: t }); if (!x.ok) { msg.innerHTML = note(x.reason || "That note couldn't be saved."); return; } toast("Note saved."); viewGuest(vid, q); }
    catch (err) { msg.innerHTML = errNote(err); }
  };
  document.querySelectorAll(".gn-del").forEach((b) => { b.onclick = async () => {
    if (!confirmInline(b.id, "Tap again to delete")) return;
    try { await rpc("delete_guest_note", { p_venue: vid, p_note: b.dataset.id }); toast("Note deleted."); viewGuest(vid, q); }
    catch (err) { toast(errText(err)); }
  }; });
}

/* ───────────────────────────── Reviews ───────────────────────────── */
async function viewReviews(vid, q) {
  setTitle("Reviews");
  loadingFrame(vid, "reviews", "Reviews");
  let r, venue;
  try { [r, venue] = await Promise.all([rpc("venue_reviews", { p_venue: vid, p_limit: 50 }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "reviews", "Reviews", e); }
  const list = (r.reviews || []).slice().sort((a, b) => (!!a.reply - !!b.reply) || (new Date(b.date) - new Date(a.date)));
  const waiting = list.filter((x) => !x.reply).length, replied = list.length - waiting;
  const sub = (x) => [x.ratings?.service ? `Service ${x.ratings.service * 2}` : "", x.ratings?.atmosphere ? `Atmosphere ${x.ratings.atmosphere * 2}` : ""].filter(Boolean).join(" · ");
  const rows = list.map((x) => `<article class="pt-rv" data-id="${esc(x.id)}">
      <div class="pt-rh"><b>${esc(x.author || "Guest")}</b><span>★ ${x.rating * 2}</span>${x.verified ? `<span class="pt-pill gold">Verified booking</span>` : ""}<small>${esc(short(x.date))}${x.edited ? " · edited" : ""}</small></div>
      ${sub(x) ? `<small class="pt-meta">${sub(x)}</small>` : ""}${x.earned_credit ? `<small class="pt-meta">Earned Early Bird credit</small>` : ""}
      ${x.dish ? `<b class="pt-dish">Had the ${esc(x.dish)}</b>` : ""}${x.text ? `<p>${esc(x.text)}</p>` : ""}
      ${(x.good_for || []).length ? `<small class="pt-meta">Good for: ${esc(x.good_for.join(", "))}</small>` : ""}
      ${x.reply ? `<div class="pt-reply"><b>Your reply</b><p>${esc(x.reply.text)}</p></div>` : ""}
      ${r.can_reply ? `<div class="pt-act"><button class="btn sm ${x.reply ? "pt-ghost" : ""} rv-open" type="button">${x.reply ? "Edit reply" : `${pic("reply")}Reply`}</button></div>` : ""}</article>`).join("");
  const body = `
    ${tiles([["Rating", "star", r.rating ? `${rate10(r.rating)}` : "—", "", r.rating ? `(${num(r.review_count)})` : "no rating yet", ""],
      ["Reviews in all", "chat", num(r.review_total), "", "from guests", ""],
      ["Waiting for a reply", "reply", num(waiting), "", waiting ? "shown first below" : "", ""],
      ["Replied", "check", num(replied), "", "in this list", ""]])}
    ${darkCard("All reviews", list.length ? `<p class="pt-sum">${r.rating ? `${rate10(r.rating)} (${num(r.review_count)}) · ` : ""}${pl(r.review_total || 0, "review")} in all.${(r.review_total || 0) > list.length ? ` Showing the ${list.length} newest.` : ""}</p>${rows}` : `<p class="pt-none">No reviews yet. They show here after guests visit.</p>`,
      { right: `<span class="pt-note0">${r.can_reply ? "Replies waiting first, then newest" : "Only an owner or manager can reply"}</span>`, foot: list.length ? "Ratings only count reviews from checked-in visits. Reviews without one still list here." : "" })}`;
  showPortal(venue, "reviews", "Reviews", body);
  document.querySelectorAll(".rv-open").forEach((b) => { b.onclick = () => {
    const art = b.closest(".pt-rv"), x = list.find((y) => y.id === art.dataset.id);
    if (art.querySelector(".rv-box")) return;
    b.closest(".pt-act").hidden = true;
    art.insertAdjacentHTML("beforeend", `<form class="pt-replybox rv-box" novalidate><label class="field"><span>Reply to ${esc(x.author || "this guest")}</span><textarea rows="3" maxlength="600" placeholder="Thanks for coming in…">${esc(x.reply?.text || "")}</textarea></label>
      <p class="small muted">Guests see it under the review. Up to 600 characters.${x.reply ? " Send it empty to remove your reply." : ""} Early Bird may check a reply before guests see it.</p><div class="rv-msg"></div>
      <div class="pt-btns"><button class="btn navy sm" type="submit">Send reply</button><button class="btn line sm rv-cancel" type="button">Cancel</button></div></form>`);
    const f = art.querySelector(".rv-box");
    f.querySelector("textarea").focus();
    f.querySelector(".rv-cancel").onclick = () => { f.remove(); b.closest(".pt-act").hidden = false; };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const t = f.querySelector("textarea").value.trim();
      if (!t && !x.reply) { f.querySelector(".rv-msg").innerHTML = note("Type a reply first."); return; }
      try { const y = await rpc("reply_review", { p_review: x.id, p_text: t }); toast(y.held ? "Early Bird is checking your reply first." : t ? "Reply sent." : "Reply removed."); viewReviews(vid, q); }
      catch (err) { f.querySelector(".rv-msg").innerHTML = note(/reply_too_long/.test(err.code || err.message || "") ? "Keep the reply to 600 characters." : errText(err)); }
    };
  }; });
}

/* ───────────────────────────── QR codes and pucks ───────────────────────────── */
const CODE_KIND = { puck: "Check-in puck · checks guests in", menu: "Menu sticker from Early Bird · checks guests in", sticker: "Your own code · menu and rewards only" };
const ORDER_ST = { requested: "Requested", awaiting_payment: "Waiting for payment", paid: "Paid", sent: "Sent", cancelled: "Cancelled" };
const usd = (c) => (c == null ? "–" : `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`);
async function viewCodes(vid, q) {
  setTitle("QR codes and pucks");
  loadingFrame(vid, "codes", "QR codes and pucks");
  let codes, orders, venue;
  let prices = null;   // 0415: pucks and stickers are paid once prices are set (live); none set = the old free request
  let freePuck = false;   // founding-price-02: 0619 founding_json.free_puck
  try { [codes, orders, venue, prices, freePuck] = await Promise.all([rpc("venue_codes", { p_venue: vid }), rpc("venue_supply_orders", { p_venue: vid }), venueInfo(vid), rpc("supply_prices").catch(() => null),
    rpc("restaurant_pricing", { p_venue: vid }).then((r) => !!r?.founding?.free_puck).catch(() => false)]); }
  catch (e) { return failFrame(vid, "codes", "QR codes and pucks", e); }
  codes = codes || []; orders = orders || [];
  const n = (k) => codes.filter((c) => c.kind === k).length;
  const scans = codes.reduce((a, c) => a + (c.scans_30d || 0), 0), joins = codes.reduce((a, c) => a + (c.joins || 0), 0);
  const rows = codes.map((c) => `<div class="pt-row pt-qr" data-id="${esc(c.id)}">
      <div class="pt-mc"><b>${esc(c.label)}</b><span>${esc(CODE_KIND[c.kind] || c.kind)}</span></div>
      <div class="pt-c"><small>Last 30 days</small>${pl(c.scans_30d || 0, "scan")} · ${num(c.joins)} joined</div>
      <div class="pt-c pt-url"><small>Link</small><span>${esc(c.url)}</span></div>
      <div class="pt-act"><button class="btn sm pt-ghost qr-copy" type="button" data-url="${esc(c.url)}">Copy link</button><button class="btn sm pt-ghost qr-ren" type="button">Rename</button>${c.kind === "sticker" ? `<button class="btn sm pt-ghost qr-del" type="button" id="qd-${esc(c.id)}">Remove</button>` : ""}</div></div>`).join("");
  const body = `
    ${tiles([["Codes", "puck", num(codes.length), "", [n("puck") ? pl(n("puck"), "puck") : "", n("menu") ? pl(n("menu"), "sent sticker") : "", n("sticker") ? `${n("sticker")} your own` : ""].filter(Boolean).join(", "), ""],
      ["Scans in 30 days", "bars", num(scans), "", codes.length > 1 && scans ? codes.map((c) => c.scans_30d || 0).join(" + ") : "", ""],
      ["Guests who joined", "users", num(joins), "", codes.length > 1 && joins ? codes.map((c) => c.joins || 0).join(" + ") : "", ""],
      ["Check guests in", "cal", num(codes.filter((c) => c.can_check_in).length), "", "puck and menu sticker", ""]])}
    ${lineChart({ title: "Scans by code, last 30 days", vals: codes.map((c) => c.scans_30d || 0), labels: codes.map((c) => c.label), right: `<span class="pt-period">Last 30 days</span>`,
      foot: "Guests scan to see your photo menu and join your rewards", btn: `<a class="btn line sm" href="#/biz/v/${vid}?tab=guests">Your guests</a>`,
      empty: codes.length ? "No scans in the last 30 days." : "No codes yet. Make one below, or order a check-in puck." })}
    ${darkCard("Your QR codes", `<p class="pt-sum">Guests scan to see your photo menu and join your rewards, straight from the menu. Check-in pucks and menu stickers we send you also check guests in for their booking.</p>
      ${rows || `<p class="pt-none">No codes yet.</p>`}
      <form class="pt-make" id="qm" novalidate><label class="field"><span>Make a QR code</span><input id="qm-label" maxlength="40" placeholder="Name it, like “Front window”"></label><button class="btn" type="submit">${pic("plus")}Make a QR code</button></form><div id="qm-msg"></div>`,
      { foot: "Codes you make yourself show your menu and rewards only. Removing a code means printed copies of it stop working. People who joined are in Your guests. You get their phone and email only if they chose to share them." })}
    <section class="pt-card"><h3 id="so-h">${prices ? "Order pucks and menu stickers · Step 1 of 2" : "Order pucks and menu stickers"}</h3>
      ${prices ? `<form id="so" novalidate><div id="so-p1">
        <p class="small muted so-lead">One puck per table, or one at the host stand. Clear stickers go on the menus you already have.</p>
        ${prodPhoto("/img/puck-pair.jpg", "/img/puck-pair.jpg", "A black and a white check-in puck: photo menu, tap or scan")}
        <div class="pt-two"><label class="field"><span>Black pucks</span><input id="so-b" type="number" min="0" max="50" value="0" inputmode="numeric"></label>
        <label class="field"><span>White pucks</span><input id="so-w" type="number" min="0" max="50" value="0" inputmode="numeric"></label></div>
        <p class="small muted" style="margin:-4px 0 12px">${usd(prices.puck_cents)} each. Guests scan or tap them to see your menu, join your rewards and check in.</p>
        ${freePuck ? note("Founding partner: your first puck is free. Order just one and there's nothing to pay.", "ok") : ""}
        <label class="field"><span>Sticker rolls</span><input id="so-r" type="number" min="0" max="30" value="0" inputmode="numeric"><small class="hint">${num(prices.stickers_per_sheet)} clear QR stickers a roll, for your menus. ${usd(prices.sticker_sheet_cents)} a roll.</small></label>
        ${stickerPicker(prices)}
        <p class="small muted so-shipline">${prices.ship_la_cents === 0 ? "Shipping is free in Los Angeles County" : `Shipping is ${usd(prices.ship_la_cents)} in Los Angeles County`}, ${usd(prices.ship_other_cents)} anywhere else.</p>
        <div id="so-msg1"></div><div class="pt-btns"><button class="btn navy" type="button" id="so-next" disabled>Next</button></div></div>
        <div id="so-p2" hidden><p><button type="button" class="linkbtn link" id="so-back">← Back</button></p>
        <div class="field so-ship"><span>Send to</span>
          <div class="so-card" id="so-card" hidden><span class="so-tick" aria-hidden="true">✓</span><span id="so-card-t"></span><button type="button" class="btn sm line" id="so-change">Change</button></div>
          <div id="so-edit"><input id="so-find" type="text" autocomplete="off" placeholder="Start typing the address" aria-label="Search for the address" aria-controls="so-sugs">
            <ul class="so-sugs" id="so-sugs" role="listbox" hidden></ul><p class="small muted so-google" id="so-google" hidden>Powered by Google</p>
            <div class="so-edit-links"><button type="button" class="linkbtn link" id="so-keep" hidden>Keep the address on file</button><button type="button" class="linkbtn link" id="so-type">Type it myself</button></div></div>
          <div id="so-manual" hidden><textarea id="so-a" rows="2" maxlength="300" placeholder="Street, city, state ZIP"></textarea><p class="small muted" id="so-a-hint" hidden>Add the street number, then Use this address.</p>
            <button type="button" class="btn sm line" id="so-use">Use this address</button></div></div>
        <label class="field"><span>Anything we should know (optional)</span><textarea id="so-n" rows="2" maxlength="300"></textarea></label>
        <div id="so-sum" class="so-sum"></div>
        <div id="so-q">${kv("Items", "–")}${kv("Shipping", "Add your ZIP")}${kv("<b>Total</b>", "–")}</div>
        <div id="so-msg"></div><div class="pt-btns"><button class="btn navy" type="submit" id="so-go" disabled>Pay</button></div></div></form>` : `<form id="so" novalidate><div class="pt-two"><label class="field"><span>Check-in pucks</span><input id="so-p" type="number" min="0" max="50" value="0" inputmode="numeric"><small class="hint">Check guests in at the table</small></label>
        <label class="field"><span>Menu stickers</span><input id="so-s" type="number" min="0" max="200" value="0" inputmode="numeric"><small class="hint">For your menus: menu, rewards and check-in</small></label></div>
        <label class="field"><span>Send to</span><textarea id="so-a" rows="2" maxlength="300" placeholder="Street, city, ZIP"></textarea></label>
        <label class="field"><span>Anything we should know (optional)</span><textarea id="so-n" rows="2" maxlength="300"></textarea></label>
        <div id="so-msg"></div><div class="pt-btns"><button class="btn navy" type="submit">Send request</button></div></form>`}
      ${orders.length ? `<h3 class="so-past-h">Earlier orders</h3>` : ""}
      ${orders.map((o) => kv(`${[o.black_pucks ? pl(o.black_pucks, "black puck") : "", o.white_pucks ? pl(o.white_pucks, "white puck") : "", !o.black_pucks && !o.white_pucks && o.pucks ? pl(o.pucks, "puck") : "", o.sheets ? pl(o.sheets, "sticker roll") + (o.sticker_color === "white" ? ", white print" : "") : o.stickers ? pl(o.stickers, "menu sticker") : ""].filter(Boolean).join(" · ")}${o.total_cents != null ? ` · ${usd(o.total_cents)}` : ""}`,
        o.status === "awaiting_payment" ? `<button class="btn sm navy so-pay" type="button" data-id="${esc(o.id)}">Pay</button>` : o.status === "requested" && o.free_pucks > 0 && !(o.total_cents > 0) ? "Ordered · your first puck is free" : esc(ORDER_ST[o.status] || cap(o.status)), esc(short(o.ordered_at)))).join("")}
      <p class="small muted">${prices ? "You pay by card on Stripe's page. Early Bird posts your order and marks it sent. You link a puck when it arrives, in the Early Bird app." : "Early Bird sees the request and marks it sent when it is posted. You link a puck when it arrives, in the Early Bird app."}</p></section>`;
  showPortal(venue, "codes", "QR codes and pucks", body);
  const reload = () => viewCodes(vid, q);
  document.querySelectorAll(".qr-copy").forEach((b) => { b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.url); toast("Link copied."); } catch { toast(b.dataset.url); } }; });
  document.querySelectorAll(".qr-ren").forEach((b) => { b.onclick = () => {
    const row = b.closest(".pt-qr"), c = codes.find((x) => x.id === row.dataset.id);
    if (row.querySelector(".qr-renf")) return;
    row.insertAdjacentHTML("beforeend", `<form class="pt-make qr-renf" novalidate><label class="field"><span>New name</span><input maxlength="40" value="${esc(c.label)}"></label><button class="btn sm" type="submit">Save</button><button class="btn sm pt-ghost qr-x" type="button">Cancel</button></form>`);
    const f = row.querySelector(".qr-renf");
    f.querySelector(".qr-x").onclick = () => f.remove();
    f.onsubmit = async (e) => { e.preventDefault(); try { await rpc("rename_code", { p_venue: vid, p_code: c.id, p_label: f.querySelector("input").value.trim() }); toast("Renamed."); reload(); } catch (err) { toast(errText(err)); } };
  }; });
  document.querySelectorAll(".qr-del").forEach((b) => { b.onclick = async () => {
    if (!confirmInline(b.id, "Tap again to remove")) return;
    try { await rpc("remove_sticker_code", { p_venue: vid, p_code: b.closest(".pt-qr").dataset.id }); toast("Code removed."); reload(); }
    catch (err) { toast(errText(err)); }
  }; });
  document.getElementById("qm").onsubmit = async (e) => {
    e.preventDefault(); const l = document.getElementById("qm-label").value.trim(), msg = document.getElementById("qm-msg");
    if (!l) { msg.innerHTML = note("Give the code a name first."); return; }
    await busyForm(e.currentTarget, async () => {
      try { await rpc("make_sticker_code", { p_venue: vid, p_label: l }); toast("QR code made."); reload(); }
      catch (err) { msg.innerHTML = note(/too_many_codes/.test(err.code || err.message || "") ? "You have 50 codes. Remove one first." : errText(err)); }
    });
  };
  if (prices) return bindPaidOrder(vid, q, prices, freePuck);
  document.getElementById("so").onsubmit = async (e) => {
    e.preventDefault(); const msg = document.getElementById("so-msg");
    const P = Math.round(+document.getElementById("so-p").value || 0), St = Math.round(+document.getElementById("so-s").value || 0);
    const why = { nothing_ordered: "Ask for at least one puck or sticker.", too_many: "Up to 50 pucks and 200 stickers at a time.", address_required: "Add the address to send them to.", orders_waiting: "You have 3 requests waiting. We'll send those first." };
    await busyForm(e.currentTarget, async () => {
      try { await rpc("order_supplies", { p_venue: vid, p_pucks: P, p_stickers: St, p_address: document.getElementById("so-a").value.trim(), p_note: document.getElementById("so-n").value.trim() || null }); toast("Request sent."); reload(); }
      catch (err) { const k = Object.keys(why).find((x) => (err.code || err.message || "").includes(x)); msg.innerHTML = note(k ? why[k] : errText(err)); }
    });
  };
}

// Sticker print (0502, the app's SupplyStickerPreview): shown only when api.supply_prices lists sticker_colors. Black print
// is for light menus, white print for dark menus; the photo swaps at once (no animation). The choice goes to
// order_paid_supplies as p_sticker_color when the order has sticker rolls.
// [label, on-menu photo, line, its full photo, roll photo, its full photo]; the roll photos: owner-approved 30 Nov (clear stickers on white liner)
const ROLL_PHOTOS = true;   // the realistic round-3 roll photos (coordinator, 30 Nov)
const STICKER_PRINT = { black: ["Black print", "/img/sticker-print-black.jpg", "Black print stands out on light menus.", "/img/sticker-print-black-full.jpg", "/img/sticker-roll-black.jpg", "/img/sticker-roll-black-full.jpg"],
  white: ["White print", "/img/sticker-print-white.jpg", "White print stands out on dark menus.", "/img/sticker-print-white-full.jpg", "/img/sticker-roll-white.jpg", "/img/sticker-roll-white-full.jpg"] };
// owner 30 Nov ("product images … framed correctly and shown so u can see them"): each photo is cropped to the product;
// a tap opens the full photo (tap it again to see it at full size and scroll), like the app.
const prodPhoto = (src, full, alt, id = "") => `<button type="button" class="so-photo" data-full="${full}" aria-label="See the photo full size: ${esc(alt)}"><img ${id ? `id="${id}" ` : ""}src="${src}" alt="${esc(alt)}" width="928" height="696" loading="lazy"><span class="so-zoomic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg></span></button>`;
function openPhoto(src, alt) {
  // owner 30 Nov: "zoom in to wherever u want and it stay wile u look": pinch or wheel/trackpad zooms at the pointer (up to 8x),
  // it stays zoomed, a drag pans, and only a double-click / double-tap (or Close) goes back to fit. No animation.
  const v = document.createElement("div"); v.className = "so-viewer"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", alt);
  v.innerHTML = `<button type="button" class="so-viewer-x" aria-label="Close">✕</button><div class="so-viewer-in"><img src="${src}" alt="${esc(alt)}" draggable="false"></div>
`;
  const box = v.querySelector(".so-viewer-in"), img = box.querySelector("img"), MAX = 8;
  let s = 1, x = 0, y = 0;
  const apply = () => { img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; v.dataset.scale = s.toFixed(3); v.dataset.x = Math.round(x); v.dataset.y = Math.round(y); };
  const clamp = () => {   // never lose the photo: kept inside the screen when smaller, no gaps at the edges when bigger
    const b = box.getBoundingClientRect(), bl = img.offsetLeft, bt = img.offsetTop, w = img.offsetWidth * s, h = img.offsetHeight * s;   // layout box, not the transformed one
    const fit = (base, size, room, t) => { const a = -base, b = room - size - base; return Math.min(Math.max(a, b), Math.max(Math.min(a, b), t)); };
    x = fit(bl, w, b.width, x); y = fit(bt, h, b.height, y);
  };
  const zoomAt = (cx, cy, ns) => {
    ns = Math.min(MAX, Math.max(1, ns)); const r = img.getBoundingClientRect();
    const px = (cx - r.left) / s, py = (cy - r.top) / s, bl = r.left - x, bt = r.top - y;
    s = ns; x = cx - px * s - bl; y = cy - py * s - bt; if (s === 1) { x = 0; y = 0; } clamp(); apply();
  };
  const fit = () => { s = 1; x = 0; y = 0; apply(); };
  box.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); }, { passive: false });
  v.addEventListener("gesturestart", (e) => e.preventDefault());   // Safari: no page zoom underneath
  const pts = new Map(); let pinch = null, lastTap = 0, moved = false;
  box.addEventListener("pointerdown", (e) => { box.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s }; } });
  box.addEventListener("pointermove", (e) => { const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2 && pinch) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pts.values()];
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.d)); moved = true; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    if (s > 1) { x += dx; y += dy; clamp(); apply(); } });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (e.type === "pointerup" && !moved && pts.size === 0) { const now = Date.now();
      if (now - lastTap < 320) { lastTap = 0; if (s > 1) fit(); else zoomAt(e.clientX, e.clientY, 3); } else lastTap = now; } };
  box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
  const close = () => { v.remove(); document.removeEventListener("keydown", key); last?.focus(); };
  const key = (e) => { if (e.key === "Escape") close(); };
  const last = document.activeElement;
  v.querySelector(".so-viewer-x").onclick = close;
  document.addEventListener("keydown", key); document.body.appendChild(v); apply(); v.querySelector(".so-viewer-x").focus();
}
function bindPhotos() { document.querySelectorAll(".so-photo").forEach((b) => { b.onclick = () => openPhoto(b.dataset.full, b.querySelector("img")?.alt || ""); }); }
function stickerPicker(prices) {
  const cs = (prices.sticker_colors || []).filter((c) => STICKER_PRINT[c]);
  if (!cs.length) return "";
  if (!cs.includes("black")) cs.unshift("black");
  return `<div class="so-print" id="so-print" data-c="black"><span class="so-print-h">Sticker color</span>
    <div class="pt-seg" role="radiogroup" aria-label="Sticker color">${cs.map((c) => `<button type="button" role="radio" data-c="${c}" class="${c === "black" ? "on" : ""}" aria-checked="${c === "black"}">${STICKER_PRINT[c][0]}</button>`).join("")}</div>
    ${ROLL_PHOTOS ? prodPhoto(STICKER_PRINT.black[4], STICKER_PRINT.black[5], "A roll of clear menu stickers with black print on white backing paper", "so-roll-img") : ""}
    ${prodPhoto(STICKER_PRINT.black[1], STICKER_PRINT.black[3], "A clear QR sticker with black print on a light menu", "so-print-img")}
    <p class="small muted" id="so-print-t">${STICKER_PRINT.black[2]}</p></div>`;
}
function bindStickerPicker() {
  const box = document.getElementById("so-print"); if (!box) return;
  const pre = {}; Object.keys(STICKER_PRINT).forEach((c) => { pre[c] = Promise.all((ROLL_PHOTOS ? [1, 4] : [1]).map((k) => { const i = new Image(); i.src = STICKER_PRINT[c][k]; return i.decode ? i.decode().catch(() => {}) : null; })); });
  box.querySelectorAll("button[data-c]").forEach((b) => { b.onclick = () => {
    const c = b.dataset.c; box.dataset.c = c;
    // the photo, pill and line change together, after the photo has decoded (no new words over the old photo)
    Promise.resolve(pre[c]).then(() => { if (box.dataset.c !== c) return;
      box.querySelectorAll("button[data-c]").forEach((x) => { const on = x.dataset.c === c; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
      const img = document.getElementById("so-print-img"); img.src = STICKER_PRINT[c][1]; img.closest(".so-photo").dataset.full = STICKER_PRINT[c][3];
      const roll = document.getElementById("so-roll-img");
      if (roll) { roll.src = STICKER_PRINT[c][4]; roll.closest(".so-photo").dataset.full = STICKER_PRINT[c][5]; roll.alt = `A roll of clear menu stickers with ${c} print on white backing paper`; }
      img.alt = c === "white" ? "A clear QR sticker with white print on a dark menu" : "A clear QR sticker with black print on a light menu";
      document.getElementById("so-print-t").textContent = STICKER_PRINT[c][2]; });
  }; });
}

// "Send to" (owner 30 Nov, eb-venuu-menu): the address on file (api.venue_ship_address: the last order's, else the
// listing's) as a ticked card; "Change" searches Google through find-restaurant (address_suggest / address_details, one
// session per new address, 3+ characters, 300 ms); not a full street address, or Google off: a plain box. The hidden
// #so-a keeps the address the quote and the order use.
const SHIP_OK = /\d+\s+\S+.*,.+,\s*[A-Z]{2}\s+\d{5}(-\d{4})?(,\s*(USA|US|United States))?\s*$/;
async function placesCall(body) {
  const token = await EB.Auth.token();
  const res = await fetch(`${EB.CFG.functionsUrl || EB.CFG.url + "/functions/v1"}/find-restaurant`, { method: "POST",
    headers: { apikey: EB.CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.reason || "error");
  return j;
}
function bindShipTo(vid, changed) {
  const $ = (id) => document.getElementById(id); if (!$("so-edit")) return;
  const a = $("so-a"), card = $("so-card"), edit = $("so-edit"), manual = $("so-manual"), find = $("so-find"), sugs = $("so-sugs");
  let onFile = "", session = null, t = null, seq = 0;
  const set = (v) => { a.value = v; changed(); };
  const show = (mode) => { card.hidden = mode !== "card"; edit.hidden = mode !== "edit"; manual.hidden = mode !== "manual"; $("so-keep").hidden = !onFile; };
  const toCard = (v) => { set(v); $("so-card-t").textContent = v; show("card"); };
  const toManual = (v, partial) => { show("manual"); a.value = v || a.value; $("so-a-hint").hidden = !partial; changed(); a.focus(); };
  const startEdit = () => { session = crypto.randomUUID?.() || String(Date.now()); find.value = ""; sugs.innerHTML = ""; sugs.hidden = true; $("so-google").hidden = true; show("edit"); find.focus(); };
  $("so-change").onclick = startEdit;
  $("so-keep").onclick = () => toCard(onFile);
  $("so-type").onclick = () => toManual("", false);
  $("so-use").onclick = () => { const v = a.value.trim(); if (!SHIP_OK.test(v)) { $("so-msg").innerHTML = note("Write it as street, city, state ZIP, like 123 Ocean Ave, Santa Monica, CA 90401."); return; } $("so-msg").innerHTML = ""; toCard(v); };
  find.oninput = () => { clearTimeout(t); const q = find.value.trim(); if (q.length < 3) { sugs.hidden = true; $("so-google").hidden = true; return; }
    t = setTimeout(async () => { const my = ++seq;
      try { const j = await placesCall({ action: "address_suggest", q, session }); if (my !== seq) return;
        const list = j.suggestions || [];
        sugs.innerHTML = list.map((x) => `<li><button type="button" role="option" class="so-sug" data-id="${esc(x.place_id)}"><b>${esc(x.main)}</b><span>${esc(x.secondary || "")}</span></button></li>`).join("");
        sugs.hidden = !list.length; $("so-google").hidden = !list.length;
        sugs.querySelectorAll(".so-sug").forEach((b) => { b.onclick = async () => {
          try { const d = await placesCall({ action: "address_details", place_id: b.dataset.id, session }); session = null;
            const ad = d.address || {}; if (ad.complete && ad.formatted) toCard(ad.formatted); else toManual(ad.formatted || "", true);
          } catch { toManual("", false); } }; });
      } catch { if (my === seq) toManual(find.value.trim(), false); }   // google_off or any error: type it
    }, 300); };
  rpc("venue_ship_address", { p_venue: vid }).then((r) => { const v = typeof r === "string" ? r : r?.address || r?.formatted || "";
    if (v) { onFile = v; toCard(v); } else show("edit"); }).catch(() => show("edit"));
}

// Paid pucks and stickers (0415, the app's VenueQRCodes.swift): a live total from api.supply_quote, then
// api.order_paid_supplies, then the billing function's Stripe page ({action: "supply_checkout", order_id}). Stripe sends
// the owner back to ?tab=codes&order=paid|cancelled. No card details ever touch this page.
function bindPaidOrder(vid, q, prices, freePuck = false) {
  const $ = (id) => document.getElementById(id), msg = $("so-msg"), go = $("so-go"), nx = $("so-next");
  // Two pages, like the app (owner 30 Nov: "2 step pages please so its easy"): what you order, then where it goes and Pay.
  // One form, so Back keeps every choice; step 2 adds a history entry, so the browser's Back returns to step 1 too.
  const step2 = () => !$("so-p2").hidden;
  const showStep = (n) => { $("so-p1").hidden = n !== 1; $("so-p2").hidden = n !== 2; $("so-h").textContent = n === 1 ? "Order pucks and menu stickers · Step 1 of 2" : "Shipping and payment · Step 2 of 2";
    if (n === 2) { const b = n2("so-b"), w = n2("so-w"), r = n2("so-r"), c = $("so-print")?.dataset.c;
      $("so-sum").innerHTML = [b ? pl(b, "black puck") : "", w ? pl(w, "white puck") : "", r ? pl(r, "sticker roll") + (c === "white" ? ", white print" : "") : ""].filter(Boolean).map((t) => `<p class="small">${esc(t)}</p>`).join(""); }
    $("so-h").scrollIntoView({ block: "start" }); };
  const n2 = (id) => Math.max(0, Math.round(+$(id).value || 0));
  nx.onclick = () => { if (nx.disabled) return; showStep(2); history.pushState({ soStep: 2 }, "", location.href); };
  $("so-back").onclick = () => { if (history.state?.soStep === 2) history.back(); else showStep(1); };
  const onPop = () => { if ($("so-p2") && step2()) showStep(1); };
  addEventListener("popstate", onPop); EB.setCleanup?.(() => removeEventListener("popstate", onPop));
  const n = (id) => Math.max(0, Math.round(+$(id).value || 0));
  const WHY = { nothing_ordered: "Add at least one puck or sticker roll.", too_many: "Up to 50 pucks and 30 sticker rolls at a time.", address_required: "Add the address to send them to.",
    zip_required: "Add the ZIP code to the address.", orders_waiting: "You have 3 orders on the way. Order more once one arrives.", not_for_sale: "Ordering isn't open right now. Try again later.",
    price_changed: "Our prices changed since this order. Start a new order to see the new total.", not_awaiting_payment: "This order is already paid or was replaced by a newer one." };
  const why = (err, fb) => { const k = Object.keys(WHY).find((x) => (err.code || err.message || "").includes(x)); return k ? WHY[k] : fb || errText(err); };
  bindStickerPicker(); bindPhotos();
  if (q.order === "paid") toast("Paid. We'll post your order and mark it sent.");
  if (q.order === "cancelled") msg.innerHTML = note("Payment cancelled. Your order is saved below: tap Pay when you're ready.");
  let seq = 0, timer = null, quote = null;
  const empty = () => kv("Items", "–") + kv("Shipping", "Add your ZIP") + kv("<b>Total</b>", "–");
  const refresh = () => { clearTimeout(timer); timer = setTimeout(async () => {
    const my = ++seq, b = n("so-b"), w = n("so-w"), r = n("so-r"), a = $("so-a").value.trim();
    if (!b && !w && !r) { quote = null; $("so-q").innerHTML = empty(); go.disabled = true; go.textContent = "Pay"; nx.disabled = true; nx.textContent = "Next"; return; }
    try {
      // Tax (coordinator, 2 Dec 2026): billing's "supply_quote" adds Stripe's tax to the database's quote (billing v13);
      // an older billing answers an error: then the database's quote, without a tax row (Stripe's page still adds tax).
      let x = await billingCall({ action: "supply_quote", venue_id: vid, black: b, white: w, sheets: r, address: a || null }).catch(() => null);
      if (!x || x.tax_cents == null) x = await rpc("supply_quote", { p_black: b, p_white: w, p_sheets: r, p_address: a || null });
      if (my !== seq) return;
      // founding-price-02: supply_quote shows full price; the founding first puck comes off (just that puck: free shipping, $0)
      if (freePuck && b + w > 0 && x.subtotal_cents != null) {
        const only = b + w === 1 && !r;
        x = { ...x, free_cents: prices.puck_cents, subtotal_cents: x.subtotal_cents - prices.puck_cents, shipping_cents: only ? 0 : x.shipping_cents, tax_cents: only ? 0 : null };
        x.total_cents = x.shipping_cents == null ? null : x.subtotal_cents + x.shipping_cents + (x.tax_cents || 0);
      }
      quote = x; msg.innerHTML = "";
      $("so-q").innerHTML = (x.free_cents ? kv("First puck", "Free for founding partners") : "") + kv("Items", usd(x.subtotal_cents)) + kv("Shipping", x.shipping_cents == null ? "Add your ZIP" : x.shipping_cents === 0 ? "Free" : usd(x.shipping_cents)) + (x.tax_cents == null ? "" : kv("Tax", "$" + (x.tax_cents / 100).toFixed(2))) + kv("<b>Total</b>", `<b>${x.total_cents == null ? "–" : usd(x.total_cents)}</b>`);
      go.disabled = x.total_cents == null; go.textContent = x.total_cents == null ? "Pay" : x.total_cents === 0 ? "Order my free puck" : `Pay ${usd(x.total_cents)}`;
      nx.disabled = !(x.subtotal_cents > 0 || x.free_cents); nx.textContent = x.subtotal_cents > 0 ? `Next · ${usd(x.subtotal_cents)}` : x.free_cents ? "Next · Free" : "Next";
    } catch (err) { if (my !== seq) return; quote = null; go.disabled = true; go.textContent = "Pay"; nx.disabled = true; nx.textContent = "Next"; (step2() ? msg : $("so-msg1")).innerHTML = note(why(err)); }
  }, 300); };
  ["so-b", "so-w", "so-r", "so-a"].forEach((id) => $(id).addEventListener("input", refresh));
  bindShipTo(vid, refresh);
  const checkout = async (orderId, btn) => {
    btn.disabled = true; const was = btn.textContent; btn.textContent = "Opening the payment page…";
    try { const r = await billingCall({ action: "supply_checkout", order_id: orderId });
      if (r && r.url) { addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }, { once: true }); location.assign(r.url); return; } throw new EB.ApiError("no_url", "The payment page didn't open. Try again."); }
    catch (err) { btn.disabled = false; btn.textContent = was; msg.innerHTML = note(why(err, "The payment page didn't open. Check your internet and try again.")); }
  };
  $("so").onsubmit = async (e) => {
    e.preventDefault(); if (!step2()) { nx.click(); return; }   // Enter on step 1 = Next
    if (!quote || quote.total_cents == null) return;
    if (!SHIP_OK.test($("so-a").value.trim())) { msg.innerHTML = note("Write it as street, city, state ZIP, like 123 Ocean Ave, Santa Monica, CA 90401."); return; }
    go.disabled = true;
    try {
      const args = { p_venue: vid, p_black: n("so-b"), p_white: n("so-w"), p_sheets: n("so-r"), p_address: $("so-a").value.trim(), p_note: $("so-n").value.trim() || null };
      const pc = $("so-print")?.dataset.c; if (pc && args.p_sheets > 0) args.p_sticker_color = pc;
      // founding-price-02: just the founding free puck = api.founding_free_puck ($0, 'requested', no Stripe)
      const free1 = freePuck && args.p_black + args.p_white === 1 && !args.p_sheets && !args.p_note;
      const o = free1 ? await rpc("founding_free_puck", { p_venue: vid, p_address: args.p_address, p_color: args.p_black ? "black" : "white" })
        : await rpc("order_paid_supplies", args);
      if (o && o.status === "requested" && !(o.total_cents > 0)) { toast("Ordered. Your first puck is free. We'll post it and mark it sent."); return viewCodes(vid, q); }
      await checkout(o.id, go);
    } catch (err) { go.disabled = false; msg.innerHTML = note(why(err)); }
  };
  document.querySelectorAll(".so-pay").forEach((b) => { b.onclick = () => checkout(b.dataset.id, b); });
}

/* ───────────────────────────── Monthly statement ───────────────────────────── */
const LINE_KIND = { ad: "Ads", credit: "Venuu cash", offer: "Offer rewards", ad_offset: "Venuu cash, off your ads" };
async function viewStatement(vid, q) {
  setTitle("Statement");
  const back = [`#/biz/v/${vid}?tab=billing`, "Billing"];
  loadingFrame(vid, "billing", "Statement", { back });
  const m = /^\d{4}-\d{2}-01$/.test(q.month || "") ? q.month : null;
  let s, venue;
  try { [s, venue] = await Promise.all([rpc("statement", { p_venue: vid, p_month: m }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "billing", "Statement", e); }
  const mo = s.month || m || "";
  const step = (k) => { const d = new Date(mo + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + k, 1); return d.toISOString().slice(0, 10); };
  const mName = mo ? new Date(mo + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : "This month";
  const stTxt = { open: "This month so far", closed: "Final", upcoming: "Not started" }[s.status] || "";
  const lines = s.lines || [];
  const nav = mo ? `<div class="pt-daynav"><a class="pt-round" href="#/biz/v/${vid}?tab=statement&month=${step(-1)}" aria-label="Month before">${pic("back")}</a><b>${esc(mName)}</b>${s.status !== "open" ? `<a class="pt-round" href="#/biz/v/${vid}?tab=statement&month=${step(1)}" aria-label="Next month">${pic("next")}</a>` : ""}</div>` : "";
  const body = `
    ${tiles([["Bill", "card", money(s.bill_cents), "", stTxt, ""],
      ["Ads", "bars", money(s.spend_cents), "", s.budget_cents ? `of ${money(s.budget_cents)} budget` : "no ad budget", ""],
      ["Offer rewards", "tag", money(s.offers_funded_cents), "", "paid to guests as credit", ""]])}
    ${darkCard(mName, lines.length ? lines.map((l) => `<div class="pt-row pt-line"><div class="pt-mc"><b>${esc(l.label || LINE_KIND[l.kind] || cap(l.kind))}</b><span>${esc(LINE_KIND[l.kind] || cap(l.kind))} · ${esc(short(l.date))}</span></div><div class="pt-c pt-r">${l.cents < 0 ? "−" : ""}${money(Math.abs(l.cents || 0))}</div></div>`).join("")
        + `<div class="pt-row pt-line pt-total"><div class="pt-mc"><b>Bill</b></div><div class="pt-c pt-r"><b>${money(s.bill_cents)}</b></div></div>`
        : `<p class="pt-none">Nothing on this statement${s.status === "open" ? " yet" : ""}.</p>`,
      { right: `<span class="pt-note0">${esc(stTxt)}${s.payment_status ? ` · ${esc(cap(s.payment_status))}` : ""}</span>`, foot: "This statement covers ads and offer rewards. Seated-diner pricing is on the Billing page." })}`;
  showPortal(venue, "billing", "Statement", body, { back, extra: nav });
}
