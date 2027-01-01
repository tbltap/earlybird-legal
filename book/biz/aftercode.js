// web-planchat28 (30 Dec 2026): the first screen after the form's code, in the form's look. Off unless EB_FEATURES.guided (links.js).
// The restaurant named on the form is looked up by itself: our own places first, then the same outside search the old page makes. One match = "Let's confirm a few things";
// more = they pick; none = the old search, so nobody is stuck. A place they already claimed goes on where they left off; one that has an owner says so and offers two ways on.
import i18n from "../language.js?v=global36";
import { errNote, errText, note, myClaims, uid } from "./biz.js?v=global36";
import { showRaw } from "../app.js?v=global36";
import { abroadOn, landOf, landHere, zoneBox, wireZone } from "./timezone.js?v=global36";
import { allPlaces, restaurantFunction, savePrefill, linkJoin, clearJoin, RIGHTS_LINE } from "./onboarding.js?v=global36";
const { rpc, esc, setTitle, go, toast } = window.EB;
const T = (s, ...a) => i18n.phrase(s, false, ...a), H = (s, ...a) => i18n.phrase(s, true, ...a);
const KEY = "eb.biz.after", DAYS = i18n.weekdays("short"), $ = (id) => document.getElementById(id);
const CSS = `body:has(.ac){background:#f5f4fb}.ac{box-sizing:border-box;max-width:440px;min-height:100dvh;margin:0 auto;display:flex;flex-direction:column;background:#f5f4fb;color:#111;font-size:16px;line-height:1.36}.ac *{box-sizing:border-box;min-width:0}
.ac header{display:flex;align-items:center;gap:14px;padding:14px 18px 6px}.ac header img{height:31px;display:block}.ac header small{color:#111;font-weight:600;font-size:14px;white-space:nowrap}.ac .bar{flex:1;height:7px;border-radius:9px;background:#e2e0ea;overflow:hidden}.ac .bar b{display:block;height:7px;border-radius:9px;background:linear-gradient(90deg,#ff9bd2,#c3a1fa,#ffd0a0)}
.ac main{flex:1;padding:10px 18px 16px;display:flex;flex-direction:column;gap:12px}.ac .sy{display:flex;gap:12px;align-items:center}.ac .sy img{width:60px;height:60px;border-radius:50%;flex:none}.ac .sy>div{flex:1;background:#fff;border:1.5px solid #e6e4ec;border-radius:18px;padding:12px 16px}.ac h1:is(h1,#_lk){font:700 19px/1.25 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif!important;text-transform:none!important;letter-spacing:normal!important;margin:0;overflow-wrap:anywhere}.ac h1:focus{outline:0}.ac .sy p{margin:4px 0 0;color:#5c5c60;font-size:15px}
.ac .cd{background:#fff;border:1.5px solid #e6e4ec;border-radius:18px;padding:4px 16px}.ac .cd>button{display:flex;justify-content:space-between;gap:14px;width:100%;min-height:48px;align-items:center;padding:9px 0;border:0;border-top:1px solid #efedf4;background:none;font:inherit;color:inherit;text-align:left;cursor:pointer}.ac .cd>button:first-of-type{border-top:0}.ac .cd span{color:#5c5c60;flex:none}.ac .cd b{text-align:right;overflow-wrap:anywhere}.ac .cd p{margin:0;padding:0 0 10px;font-size:14px;color:#5c5c60}
.ac .op{display:block;width:100%;min-height:58px;padding:11px 16px;border:1.5px solid #e6e4ec;border-radius:18px;background:#fff;font:inherit;font-weight:600;color:inherit;text-align:left;cursor:pointer}.ac .op small{display:block;font-weight:400;color:#5c5c60;font-size:14px}
.ac label{font-weight:600;font-size:15px}.ac input[type=text],.ac input[type=tel],.ac select{display:block;width:100%;min-height:48px;margin-top:5px;padding:0 14px;border:1.5px solid #d3d0dd;border-radius:14px;background:#fff;font:inherit;font-weight:400;color:inherit}.ac .cd input{margin:0 0 10px}
.ac .hr{display:grid;grid-template-columns:44px 1fr 1fr;gap:8px;align-items:center;padding-bottom:8px}.ac .hr select{margin:0;padding:0 10px;height:44px;min-height:44px;-webkit-appearance:none;appearance:none}.ac .hr select:only-of-type{grid-column:2/4}.ac fieldset{border:0;padding:0;margin:0;display:flex;gap:10px}.ac fieldset label{flex:1;display:flex;align-items:center;gap:9px;min-height:48px;padding:0 14px;border:1.5px solid #d3d0dd;border-radius:14px;background:#fff}.ac .agr{display:flex;gap:11px;align-items:flex-start;font-weight:400;font-size:14px}.ac input[type=checkbox]{flex:none;width:24px;height:24px;margin:0;accent-color:#111}.ac input[type=radio]{width:20px;height:20px;margin:0;accent-color:#111}
.ac footer{position:sticky;bottom:0;display:flex;gap:8px;padding:10px 14px max(14px,env(safe-area-inset-bottom));background:#f5f4fbf2;border-top:1px solid #e6e4ec}.ac footer a,.ac footer button{display:flex;align-items:center;justify-content:center;height:52px;border-radius:16px;border:1.5px solid #d3d0dd;background:#fff;color:#111;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}.ac .bk{width:54px;font-size:20px}.ac .ak{width:70px}.ac footer .go{flex:1;border:0;background:#111;color:#fff}.ac footer .go:disabled{background:#8f8d98}.ac .lk{align-self:center;border:0;background:none;min-height:44px;font:inherit;font-weight:600;color:#111;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.ac :focus-visible{outline:3px solid #7a4be0;outline-offset:2px}
/* web-pilotwide01 (owner, 1 Jan 2027: "Yes, make it wide"): from 1000 px the form's picture stays on the left, as on restaurants/fit/ */
.ebpic{display:none}
@media(min-width:1000px){
@font-face{font-family:"EB Serif";src:url("/fonts/InstrumentSerif-Regular.woff2") format("woff2");font-display:block}
@font-face{font-family:"EB Serif";src:url("/fonts/InstrumentSerif-Italic.woff2") format("woff2");font-style:italic;font-display:block}
body:has(.ac) .ebpic{position:fixed;left:0;top:0;bottom:0;width:50vw;overflow:hidden;background:#000;color:#fff;text-align:center;display:flex;flex-direction:column;align-items:center;padding-top:clamp(28px,6vh,64px)}
.ebpic p,.ebpic picture{margin:0}.ebpic-h{font:400 clamp(50px,min(6vw,11.5vh),104px)/.92 "EB Serif",Georgia,serif;letter-spacing:-.035em;white-space:nowrap}
.ebpic-h span{display:block;width:max-content;margin:0 auto -.14em;padding:0 .1em .17em;color:transparent;-webkit-text-fill-color:transparent;background:linear-gradient(180deg,#fff 22%,#c4c4c6 86%);-webkit-background-clip:text;background-clip:text}
.ebpic-h span+span{font-style:italic;margin-bottom:0;background-image:linear-gradient(180deg,#e4e4e6 18%,#86868a 88%)}
.ebpic .ebpic-p{font-size:clamp(16px,1.3vw,19px);font-weight:600;margin-top:2px;position:relative;z-index:1}
.ebpic img{flex:none;display:block;height:min(76vh,69vw);width:auto;margin-top:-3vh}
.ebpic small{position:absolute;left:0;right:0;bottom:0;padding:12px 20px 12px;font-size:13px;line-height:1.3;color:#b4b4b9;background:linear-gradient(180deg,transparent,#000 45%)}
body:has(.ac){background:#f7f6fa!important}#app:has(.ac){background:none!important}.ac{background:#f7f6fa}.ac footer{background:#f7f6faf2}
.ac{width:min(540px,50vw - 48px);max-width:none;margin:0 0 0 calc(75vw - min(540px,50vw - 48px)/2)}
}`;
const SIDE = `<aside class="ebpic" aria-hidden="true"><p class="ebpic-h"><span>Bring in</span><span>more guests</span></p><p class="ebpic-p">with strategic offers and perks.</p><picture><source media="(min-width:1000px)" srcset="/img/fit-side-1.jpg"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="" width="1100" height="1650"></picture><small>Example restaurant and numbers. Results vary.</small></aside>`;
export const after = () => { try { const a = JSON.parse(sessionStorage.getItem(KEY) || "null"); return a && typeof a.name === "string" && Date.now() - Date.parse(a.at) < 864e5 ? a : null; } catch { return null; } };
const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^the /, "");
/* the next page for a claim this person already sent: the paper, or their set-up page with what is left */
export const onWith = (c) => c.status === "rejected" ? [`/biz/claim/${c.id}`] : c.status === "approved" || c.is_new_venue ? [`/biz/ready/${c.venue_id}`] : [`/biz/confirm/${c.venue_id}`];
const hm = (h) => String(h % 24).padStart(2, "0") + ":00", clock = (t) => window.EB.time12(t);
const hoursOf = (hrs, brk) => Array.isArray(hrs) && hrs.length === 7 ? hrs.flatMap((t, i) => { if (!Array.isArray(t) || !t.every(Number.isInteger) || t[0] % 24 === t[1] % 24) return [];
  const cut = Array.isArray(brk) && brk[0] > t[0] && brk[1] < t[1]; return (cut ? [[t[0], brk[0]], [brk[1], t[1]]] : [t]).map(([o, c]) => ({ d: (i + 1) % 7, o: hm(o), c: hm(c) })); }) : [];
/* "Mon to Thu, 11 AM to 10 PM; Sun, 11 AM to 9 PM" */
export function hoursLine(L) {
  const G = []; for (let i = 0; i < 7; i++) { const s = L.filter((x) => x.d === (i + 1) % 7).map((x) => T("%@ to %@", clock(x.o), clock(x.c))).join(" + "); if (!s) continue; const g = G[G.length - 1]; if (g && g.s === s && g.b === i - 1) g.b = i; else G.push({ s, a: i, b: i }); }
  const n = (i) => DAYS[(i + 1) % 7]; return G.map((g) => `${g.a === g.b ? n(g.a) : T("%@ to %@", n(g.a), n(g.b))}, ${g.s}`).join("; ");
}
/* web-backhere71: "Not you?" = signed out in this browser (core.js clears what it kept), then the form, empty */
export const notYou = () => { try { sessionStorage.removeItem("eb.biz.back"); } catch { /* private browser */ } window.EB.Auth.signOut(); setTimeout(() => location.assign("/restaurants/fit/#times"), 400); };   // a moment for the sign-out to reach our server
export default async function afterCode(q, search) {
  if (!document.getElementById("css-ac")) { const s = document.createElement("style"); s.id = "css-ac"; s.textContent = CSS; document.head.append(s); document.body.insertAdjacentHTML("beforeend", SIDE); }
  setTitle(T("Your restaurant"));
  try { sessionStorage.setItem("eb.biz.guided", "1"); } catch { /* private browser */ }
  const A = after() || { name: "" }, name = A.name || "", here = location.hash, still = () => location.hash === here, old = () => search({ q: [name, A.zip || A.city].filter(Boolean).join(", ") || q.q || "" });
  const put = (head, sub, body, main, act) => {
    showRaw(`<div class="ac"><header><img src="/img/logo-boxes.svg?v=20261220bls1" alt="Early Bird"><div class="bar"><b style="width:30%"></b></div><small>${H("%@ to go", "3")}</small></header>
      <main><div class="sy"><img src="/img/terence.jpg" alt="Terence"><div><h1 tabindex="-1">${esc(head)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div></div>${body}</main>
      <footer><a class="bk" href="/restaurants/fit/" aria-label="${H("Back")}">←</a><a class="ak" href="/restaurants/contact/">${H("Ask")}</a>${main ? `<button class="go" type="button" id="ac-go">${esc(main)}</button>` : ""}</footer></div>`);
    if (main) $("ac-go").onclick = act; document.querySelector(".ac h1").focus({ preventScroll: true }); window.scrollTo(0, 0);
  };
  put(T("You're in."), T("One moment, I'm looking up your restaurant."), "");
  if (q.go) {   // web-goonwith67: from the form's "Go on with ...": that request, where our server says it stands
    const c = (await myClaims().catch(() => [])).find((x) => x.venue_id === q.go && x.status !== "withdrawn"); if (!still()) return;
    return c ? onOwn(c, []) : go("/biz");
  }
  linkJoin(!!q.join);
  if (!name) return old();
  let claims = []; try { claims = await myClaims(); } catch { /* the look-up below says it too */ }
  if (!still()) return;
  const same = (n) => plain(n) === plain(name), zip = (r) => !A.zip || !/\b\d{5}\b/.test(r.address || "") || r.address.includes(A.zip);
  const mine = claims.filter((c) => c.status !== "withdrawn" && c.venue_status !== "closed" && c.venue_id && same(c.venue_name) && zip({ address: c.venue_address }));
  if (mine.length === 1) return onOwn(mine[0]);
  const pk = A.pick && ["early_bird", "directory", "google"].includes(A.pick.src) && typeof A.pick.id === "string" ? A.pick : null;   // web-formplaces41: the place they picked on the form
  if (pk && pk.src === "google") return confirm({ name, address: A.city || "", autofill: { source: "google", source_id: pk.id, place_id: pk.id, name } });
  let L = [];
  try {
    const ask = (city) => rpc("search_places", { p_query: name, p_lat: null, p_lng: null, p_city: city, p_limit: 12 });
    let r = await ask(A.city || null); if (A.city && r?.more_needed) r = await ask(null);
    L = (r?.places || []).map((x) => ({ ...x, ours: x.source === "early_bird" }));
    if (pk) { const x = L.find((y) => String(y.id) === pk.id); if (x && still()) return confirm(x); }
    if (!pk && !A.zip && L.some((x) => same(x.name))) {   // web-findplace80: we have one of that name, but they didn't say which. Its other locations too, so they can pick
      const o = await allPlaces(name, A.city), at = (x) => line1(x.address), own = L.map(at);
      L.push(...o.google.filter((x) => !at(x) || !own.includes(at(x))));
    } else if (!L.some((x) => same(x.name) && zip(x))) {   // not one of ours: the outside search, once, as on the old page
      const o = await restaurantFunction({ action: "outside_search", q: name, city: A.city || A.zip || undefined, lat: null, lng: null, ...(await abroadOn() ? { anywhere: true } : {}) }).catch(() => null);
      L.push(...(o?.places || []).map((p) => ({ name: p.name, address: p.address || "", autofill: { ...p, source_id: p.place_id || null } })));
    }
  } catch { /* nothing found: the old search is the way on */ }
  if (!still()) return;
  const near = L.filter((x) => same(x.name) && zip(x));
  if (near.length === 1) return confirm(near[0]);
  const some = (near.length ? near : L.filter(zip)).slice(0, 6);
  if (!some.length) return old();
  pick(some);

  function pick(P) {
    put(T("You're in. Which one is yours?"), "", P.map((r, i) => `<button class="op" type="button" data-i="${i}">${esc(r.name)}<small>${esc([r.address, r.area].filter(Boolean).join(" · "))}</small></button>`).join("") + `<button class="lk" type="button" id="ac-no">${H("None of these")}</button>`);
    document.querySelectorAll(".ac .op").forEach((b) => { b.onclick = () => confirm(P[+b.dataset.i]); }); $("ac-no").onclick = old;
  }
  /* web-ownplace65 (owner, 31 Dec 22:47: "didn't answer" after "All correct", because their own request from the afternoon already had the place).
     A request of their own: go on with that one. What is saved on it stays. Only when it has no offer yet, the times and hours of this run go in, as for a new request */
  /* web-backhere71 (owner, 1 Jan: "we dont need to say because u were here before we kept your answers ... just take them back and say welcome back name heres where we left off") */
  function hello(person) { const n = String(person || "").trim().split(/\s+/)[0]; return n ? T("Welcome back, %@. Here's where we left off.", n) : T("Welcome back. Here's where we left off."); }
  async function onOwn(c, hours = hoursOf(A.hrs, A.brk)) {
    const empty = c.status === "pending" && c.is_new_venue && await rpc("listing_status", { p_venue: c.venue_id }).then((x) => !x?.setup?.meals?.length && ["", "none", "draft"].includes(x?.status || ""), () => false);
    if (!still()) return;
    clearJoin();
    if (c.status !== "rejected") { const hi = window.EB_BACK = { v: c.venue_id, t: hello(c.contact_name) }; setTimeout(() => { if (window.EB_BACK === hi) { window.EB_BACK = null; toast(hi.t); } }, 1200); }   // the set-up page says it itself (viewReady); any other page gets it on top
    if (empty) { try { sessionStorage.removeItem(KEY); if (hours.length) sessionStorage.setItem(`eb.gh.${c.venue_id}`, JSON.stringify(hours)); } catch { /* private browser */ } return go(`/biz/deal/${c.venue_id}`, { first: "1", auto: "1" }); }
    go(...onWith(c));
  }
  function line1(s) { return plain(String(s || "").split(",")[0]); }
  function zipOf(s) { return (/\b\d{5}\b(?!.*\b\d{5}\b)/.exec(s || "") || [""])[0]; }
  function kept(c) { return c.status !== "withdrawn" && c.venue_status !== "closed" && !!c.venue_id; }
  /* the same place under the name we found (the form or the link may call it something else): same name, same street, no other ZIP. Two of them = no guess */
  function ownAt(n, adr) { const M = claims.filter((c) => kept(c) && plain(c.venue_name) === plain(n) && line1(adr) && line1(c.venue_address) === line1(adr) && (!zipOf(adr) || !zipOf(c.venue_address) || zipOf(adr) === zipOf(c.venue_address))); return M.length === 1 ? M[0] : null; }
  function owned(r) { put(T("This restaurant already has an owner on Early Bird."), T("If it's yours, write to us and we'll sort it out with you."), `<div class="cd"><button type="button" disabled><span>${esc(r.name)}</span><b>${esc(r.address || "")}</b></button></div><button class="lk" type="button" id="ac-no">${H("Pick another restaurant")}</button>`, T("Write to us"), () => location.assign("/restaurants/contact/")) || ($("ac-no").onclick = old); }
  async function confirm(r) {
    const c = claims.find((x) => r.ours && x.venue_id === r.id && x.status !== "withdrawn") || (!r.ours && ownAt(r.name, r.address)); if (c) return onOwn(c);
    if (r.claimed) return owned(r);
    let a = { ...(r.autofill || {}) };
    if (!r.ours && a.source === "google" && a.place_id) { a = (await restaurantFunction({ action: "details", place_id: a.place_id, ...(await abroadOn() ? { anywhere: true } : {}) }).catch(() => null))?.autofill || a; if (!still()) return; }
    const c2 = !r.ours && ownAt(a.name || r.name, a.address || r.address); if (c2) return onOwn(c2);
    /* web-findplace80: no country on it isn't "abroad": our own directory has none. Then the address, then what this phone is set to */
    const abroad = !r.ours && await abroadOn(); if (!still()) return;
    if (abroad && (landOf({ ...a, address: a.address || r.address }) || landHere()) !== "US") { savePrefill(a); return go("/biz/new", { prefill: "1" }); }   // outside the US the old page asks for the country too
    const p = await rpc("profile").catch(() => ({})); if (!still()) return;
    const me = [p?.first_name, p?.last_name].filter(Boolean).join(" ").replace(/^Early Bird diner$/, "");
    const V = { address: a.address || r.address || "", phone: a.phone || "", hours: r.ours && a.hours?.length ? a.hours : hoursOf(A.hrs, A.brk).length ? hoursOf(A.hrs, A.brk) : a.hours || [] };
    const shown = { address: () => V.address || T("Add it"), hours: () => hoursLine(V.hours) || T("Add them"), phone: () => V.phone || (r.phone_hint ? T("Ends in %@", r.phone_hint) : T("Add it")) };
    const rows = [["address", T("Address")], ["hours", T("Open")], ["phone", T("Phone")]].filter(([k]) => !r.ours || (k === "address" ? V.address : k === "hours" ? a.hours?.length : r.phone_hint));   // of a place we have, only what we really have
    put(q.hi ? hello(me) : T("You're in. Let's confirm a few things."), r.ours ? T("Here's the information we have.") : T("Here's the information we have. Tap anything that's not right."),
      `<div class="cd"><p style="padding:12px 0 6px;font-size:17px;font-weight:700;color:#111">${esc(r.name)}</p>${rows.map(([k, l]) => `<button type="button" data-k="${k}" aria-expanded="false"><span>${esc(l)}</span><b>${esc(shown[k]())}</b></button><div data-e="${k}" hidden></div>`).join("")}${abroad ? zoneBox("ac-z") : ""}</div>
      <label>${H("Your name")}<input type="text" id="ac-n" autocomplete="name" maxlength="120" value="${esc(me)}"></label>
      <fieldset aria-label="${H("You are the")}"><label><input type="radio" name="ac-r" value="owner" checked>${H("Owner")}</label><label><input type="radio" name="ac-r" value="manager">${H("Manager")}</label></fieldset>
      <label class="agr"><input type="checkbox" id="ac-ok"><span>${esc(RIGHTS_LINE)}</span></label><div id="ac-msg" role="alert"></div><button class="lk" type="button" id="ac-no">${H("Not my restaurant")}</button>${q.hi ? `<button class="lk" type="button" id="ac-nu">${H("Not you?")}</button>` : ""}`, T("All correct"), send);
    const tz = abroad ? wireZone("ac-z", () => ({ country: "US", address: V.address, zone: V.address === (a.address || r.address) ? a.timezone || "" : "" })) : null;
    if (q.hi) $("ac-nu").onclick = notYou;
    $("ac-no").onclick = old;
    const label = (k) => { document.querySelector(`.ac [data-k="${k}"] b`).textContent = shown[k](); };
    document.querySelectorAll(".ac [data-k]").forEach((b) => { b.onclick = () => {
      const k = b.dataset.k, e = document.querySelector(`.ac [data-e="${k}"]`), open = e.hidden; e.hidden = !open; b.setAttribute("aria-expanded", String(open)); if (!open || e.firstChild) return;
      if (r.ours) { e.innerHTML = `<p>${H("You can change this once we know it's your restaurant.")}</p>`; return; }
      if (k !== "hours") { e.innerHTML = `<input type="${k === "phone" ? "tel" : "text"}" maxlength="${k === "phone" ? 40 : 400}" aria-label="${esc(b.firstChild.textContent)}" value="${esc(V[k])}">`; const i = e.firstChild; i.oninput = () => { V[k] = i.value.trim(); label(k); if (k === "address") tz?.draw(); }; i.focus(); return; }
      const day = (at) => { let n = -1; e.innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => { const X = V.hours.filter((h) => h.d === d), opt = (v, on) => `<option value="${v}"${on ? " selected" : ""}>${esc(clock(v))}</option>`, all = (cur) => { const t = Array.from({ length: 24 }, (_, h) => hm(h)); if (cur && !t.includes(cur)) t.push(cur); return t.sort(); };
        return (X.length ? X : [null]).map((x, i) => `<div class="hr"><span>${i ? "" : esc(DAYS[d])}</span><select data-n="${++n}" data-d="${d}" data-i="${i}" data-p="o" aria-label="${esc(DAYS[d])}, ${H("opens")}"><option value="">${H("Closed")}</option>${all(x?.o).map((v) => opt(v, x?.o === v)).join("")}</select>${x ? `<select data-n="${++n}" data-d="${d}" data-i="${i}" data-p="c" aria-label="${esc(DAYS[d])}, ${H("closes")}">${all(x.c).map((v) => opt(v, x.c === v)).join("")}</select>` : ""}</div>`).join(""); }).join("");
        e.querySelectorAll("select").forEach((s) => { s.onchange = () => { const d = +s.dataset.d, pt = s.dataset.p, x = V.hours.filter((h) => h.d === d)[+s.dataset.i]; if (!s.value) V.hours = V.hours.filter((h) => h !== x); else if (x) x[pt] = s.value; else V.hours = [...V.hours, { d, o: s.value, c: s.value < "17:00" ? "22:00" : "23:00" }]; label("hours"); day(s.dataset.n); }; }); if (at) e.querySelector(`[data-n="${at}"]`)?.focus(); };
      V.hours = V.hours.map((h) => ({ ...h })); day();
    }; });
    async function send() {
      const n = $("ac-n").value.trim(), role = document.querySelector('[name="ac-r"]:checked').value, msg = $("ac-msg"), b = $("ac-go"), say = (t, f) => { msg.innerHTML = note(t); msg.scrollIntoView({ block: "center" }); f?.focus({ preventScroll: true }); };
      if (!r.ours && !V.address) return say(T("Add the restaurant's address."));
      if (V.hours.some((h) => h.o === h.c)) return say(T("One day opens and closes at the same time. Please check your hours."));
      if (!n) return say(T("Add your name."), $("ac-n"));
      if (!$("ac-ok").checked) return say(T("Tick this box to go on. It says you own or manage this restaurant."), $("ac-ok"));
      b.disabled = true; msg.innerHTML = "";
      try {
        await linkJoin();
        const c = r.ours ? await rpc("start_venue_claim", { p_venue: r.id, p_name: n, p_role: role })
          : await rpc("request_new_venue", { p_venue_name: r.name, p_address: V.address, p_phone: V.phone, p_website: a.website || "", p_name: n, p_role: role, p_lat: V.address === (a.address || r.address) ? a.lat ?? null : null, p_lng: V.address === (a.address || r.address) ? a.lng ?? null : null, p_place_id: V.address === (a.address || r.address) ? a.place_id || null : null });
        if (c.venue_id && tz?.value()) await rpc("set_venue_timezone", { p_venue: c.venue_id, p_timezone: tz.value(), p_country: "US" }).catch(() => {});   // refused or down: the listing page asks
        clearJoin();
        try { sessionStorage.removeItem(KEY); if (c.venue_id && V.hours.length && !r.ours) sessionStorage.setItem(`eb.gh.${c.venue_id}`, JSON.stringify(V.hours)); } catch { /* private browser */ }
        // their times, offers and tables are known from the form: the offer screen saves them by itself (auto=1) and goes on to the paper
        if (c.venue_id && (!r.ours || c.status === "approved")) return go(`/biz/deal/${c.venue_id}`, { first: "1", auto: "1" });
        go(...onWith({ ...c, venue_id: c.venue_id || r.id }));
      } catch (e) { if (await settled(e)) return; if (!still() || !msg.isConnected) return; msg.innerHTML = errNote(e.status >= 400 && e.status < 500 && ![408, 429].includes(e.status) && errText(e) === errText({ code: "statement timeout" }) ? { code: "not_available" } : e); msg.scrollIntoView({ block: "center" }); b.disabled = false; }   // a clear no is never "didn't answer": trying again can't help
    }
    /* web-ownplace65: the server has this place already (it names it in the hint), or it is theirs, or it has an owner. True = they are on another page now */
    async function settled(e) {
      const no = `${e?.code || ""}`; if (no === "already_claimed") { owned(r); return true; }
      if (no !== "venue_exists" && no !== "already_yours") return false;
      const id = no === "venue_exists" ? e.hint : r.id, all = await myClaims().catch(() => null); if (!still()) return true; if (!all) return false;
      claims = all; const M = all.filter((c) => id && c.venue_id === id && kept(c)), c = M.find((x) => x.status === "pending" || x.status === "approved") || M[0];
      if (c) { await onOwn(c, V.hours); return true; }
      if (no === "already_yours") { go("/biz"); toast(errText(e)); return true; }
      const x = id && (await rpc("search_places", { p_query: r.name, p_lat: null, p_lng: null, p_city: null, p_limit: 12 }).catch(() => null))?.places?.find((y) => y.id === id && (y.source || "early_bird") === "early_bird"); if (!still()) return true;
      if (x) { await confirm({ ...x, ours: true }); return true; }   // a place on Early Bird: its own page, and they tap themselves
      put(T("We already have this restaurant."), T("If it's yours, write to us and we'll sort it out with you."), `<div class="cd"><button type="button" disabled><span>${esc(r.name)}</span><b>${esc(V.address)}</b></button></div><button class="lk" type="button" id="ac-no">${H("Pick another restaurant")}</button>`, T("Write to us"), () => location.assign("/restaurants/contact/")); $("ac-no").onclick = old;
      return true;
    }
  }
}
