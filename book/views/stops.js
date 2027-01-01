// web-stops01 (hz-stops, owner 27 Dec 2026: "Yes, build it. yes and tie it to the go high level").
// #/stops, Early Bird staff only (the server checks: api.admin_signup_stops). Counts only: no restaurant name, email or phone
// ever reaches this page. "See who" opens the list in HighLevel, which asks for its own sign-in.
import { rpc } from "../core.js?v=global35";
import { esc, setTitle, showRaw } from "../app.js?v=global35";

const HL = "https://app.gohighlevel.com/";
const CSS = `.ws{max-width:440px;margin:0 auto;padding:24px 20px 60px;font:16px/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;color:#111}
.ws h1,.ws h2{font:800 32px/1 "Open Sans",-apple-system,system-ui,sans-serif;font-stretch:75%;text-transform:uppercase;letter-spacing:-.2px;margin:18px 0 8px}
.ws h2{margin-top:44px}.ws .ws-sub{color:#666;margin:0 0 16px}.ws .ws-st{margin-top:18px}
.ws .ws-top{display:flex;justify-content:space-between;gap:12px}.ws .ws-bar{height:10px;border-radius:9px;background:#ececf0;margin:6px 0 5px;overflow:hidden}
.ws .ws-bar i{display:block;height:100%;border-radius:9px;background:#111}
.ws .ws-low{display:flex;justify-content:space-between;align-items:center;min-height:20px;color:#666;font-size:14.5px}
.ws .ws-who{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid #c6c6cd;border-radius:12px;background:#fff;color:#111;font-weight:700;font-size:14.5px;text-decoration:none}
.ws .ws-go{display:flex;align-items:center;justify-content:center;height:54px;border-radius:16px;background:#111;color:#fff;font-weight:600;font-size:17px;margin-top:26px;text-decoration:none}
.ws .ws-msg{color:#444;padding:12px 0}`;

const n = (v) => Math.max(0, Math.round(Number(v) || 0));
const row = (label, count, first, low, url) => `<div class="ws-st"><div class="ws-top"><span>${label}</span><span>${count}</span></div>
  <div class="ws-bar"><i style="width:${first ? Math.min(100, (100 * count) / first) : 0}%"></i></div>
  <div class="ws-low"><span>${low}</span>${url ? `<a class="ws-who" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="See who: ${low}, ${label}">See who</a>` : ""}</div></div>`;

function html(d) {
  const w = d.website || {}, r = d.restaurants || {}, who = d.see_who || {};
  const [o, p, s] = [w.opened, w.plan, w.start].map(n), [c, a, b, f] = [r.claimed, r.agreed, r.bookable, r.booked].map(n);
  // a button only where somebody is waiting and the list's address is known
  const link = (k, left) => (left > 0 && String(who[k] || "").startsWith(HL) ? who[k] : "");
  return `<h1>Where they stop</h1><p class="ws-sub">Last ${n(d.days)} days</p>
    ${d.tracking_on ? "" : `<p class="ws-msg">Website counting is off, so these stay at 0.</p>`}
    ${row("Opened the questions", o, o, "")}${row("Saw their plan", p, o, `${o - p} left before their plan`)}${row("Tapped Start my free pilot", s, o, `${p - s} left on their plan`)}
    <a class="ws-go" href="/restaurants/fit/">See the questions</a>
    <h2>After they join</h2><p class="ws-sub">Restaurants that joined in these ${n(d.days)} days</p>
    ${row("Claimed their restaurant", c, c, "")}${row("Agreed and joined", a, c, `${c - a} left`, link("agree", c - a))}
    ${row("Guests can book", b, c, `${a - b} left`, link("bookable", a - b))}${row("First booking", f, c, `${b - f} waiting`, link("first_booking", b - f))}
    <a class="ws-go" href="${HL}" target="_blank" rel="noopener noreferrer">Open HighLevel</a>`;
}

export async function viewStops() {
  setTitle("Where they stop");
  let body;
  try {
    const d = await rpc("admin_signup_stops", { p_days: 30 });
    body = d?.on ? html(d) : `<h1>Where they stop</h1><p class="ws-msg">This page is switched off.</p>`;
  } catch (e) {
    body = `<h1>Where they stop</h1><p class="ws-msg">${e?.code === "not_admin" ? "This page is for Early Bird staff. Sign in with your staff account."
      : e?.code === "admin_step_up_required" ? "Unlock your admin account in the app first, then open this page again." : "Couldn't load the numbers. Try again."}</p>`;
  }
  if (location.hash.startsWith("#/stops")) showRaw(`<style>${CSS}</style><div class="ws">${body}</div>`);
}
