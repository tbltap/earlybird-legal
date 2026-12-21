// person-links-01 (owner 18 Dec 2026: "GIVE ME OUR WEBSITE WITH A LINK TO KNOW IF A SPECIFIC PERSON VIEWED IT PLEASE").
// #/people, Early Bird staff only (the server checks: api.admin_person_link_make / api.admin_person_links, migration 1181).
// Type a name, tap Make link, send the link yourself. The list shows who opened theirs: first and last time, how many times,
// and the pages they looked at. The link is eatearlybird.com/go/<7 random letters>: no name in it, and the site looks the same.
import { Auth, rpc } from "../core.js?v=20261220wlo1";
import { esc, setTitle, showRaw } from "../app.js?v=20261220wlo1";

const CSS = `.pl{max-width:560px;margin:0 auto;padding:24px 20px 60px;font:16px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;color:#14171f}
.pl h1{font-size:28px;line-height:1.15;margin:0 0 6px;letter-spacing:-.01em}.pl .sub{color:#5b6170;margin:0 0 20px}
.pl form{display:flex;gap:10px}.pl input{flex:1;min-width:0;font:inherit;padding:14px 16px;border:1px solid #d6d9df;border-radius:14px;background:#fff}
.pl .go{flex:none;font:inherit;font-weight:700;padding:14px 18px;border:0;border-radius:14px;background:#FFE450;color:#14171f;cursor:pointer}
.pl .go[disabled]{opacity:.5}
.pl .made{margin:14px 0 0;padding:14px 16px;border-radius:16px;background:#f4f5f7}.pl .made b{display:block;font-size:15px}
.pl .url{display:block;margin:4px 0 10px;font-size:17px;font-weight:600;word-break:break-all}
.pl .sm{font:inherit;font-size:14px;font-weight:600;padding:8px 14px;border-radius:999px;border:1px solid #d6d9df;background:#fff;color:#14171f;cursor:pointer;text-decoration:none;display:inline-block}
.pl .row2{display:flex;gap:8px;flex-wrap:wrap}
.pl h2{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#6b7280;margin:28px 0 8px}
.pl ul{list-style:none;margin:0;padding:0;border-top:1px solid #eceef2}.pl li{padding:14px 0;border-bottom:1px solid #eceef2}
.pl .pl-top{display:flex;align-items:center;gap:10px}.pl .nm{flex:1;min-width:0;font-weight:700;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl .st{flex:none;font-size:13px;font-weight:700;padding:4px 10px;border-radius:999px}.pl .st.y{background:#14171f;color:#fff}.pl .st.n{background:#eceef2;color:#5b6170}
.pl .ln{margin:4px 0 0;font-size:14px;color:#5b6170}.pl .ln strong{color:#14171f;font-weight:600}
.pl .acts{margin-top:8px}.pl .empty,.pl .err{color:#5b6170;padding:12px 0}.pl .stop .nm{color:#8a8f99}`;

const ago = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now"; if (s < 3600) return `${Math.round(s / 60)} min ago`; if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return when(iso);
};
const when = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
// a page path, in plain words
const pageName = (p) => {
  const r = String(p || "");
  let m;
  if (r === "/" || r === "/book/" || r === "/book" || r === "/book/#/") return "Find a table";
  if ((m = r.match(/#\/r\/([a-z0-9-]+)/))) return `Restaurant: ${m[1].replace(/-/g, " ")}`;
  if (r.startsWith("/restaurants")) return "For restaurants";
  if (r.startsWith("/waitlist") || r.startsWith("/app")) return "Get the app";
  if (r.includes("#/biz")) return "Restaurant sign-up";
  if (r.includes("#/book")) return "Booking a table";
  if ((m = r.match(/^\/restaurant\/([a-z0-9-]+)/))) return `Restaurant page: ${m[1].replace(/-/g, " ")}`;
  return r;
};
const copy = async (text, btn) => {
  try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* old browser */ } t.remove(); }
  const was = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = was; }, 1400);
};

let made = null;   // the link just made: { name, url }
function rowHtml(p) {
  const seen = p.opens > 0;
  const lines = [];
  if (seen) {
    lines.push(`Opened <strong>${p.opens} time${p.opens === 1 ? "" : "s"}</strong> · first ${esc(when(p.first_open))} · last ${esc(ago(p.last_open))}`);
    if (p.devices > 1) lines.push(`On ${p.devices} different phones or computers (they may have passed it on)`);
    if ((p.pages || []).length) lines.push(`Looked at: ${p.pages.slice(0, 6).map((g) => esc(pageName(g.path))).join(", ")}`);
  } else lines.push(`Made ${esc(when(p.made_at))}`);
  return `<li class="${p.stopped ? "stop" : ""}"><div class="pl-top"><span class="nm">${esc(p.name)}</span>
    <span class="st ${seen ? "y" : "n"}">${p.stopped ? "Stopped" : seen ? "Opened" : "Not yet"}</span></div>
    ${lines.map((l) => `<p class="ln">${l}</p>`).join("")}
    ${p.stopped ? "" : `<div class="acts row2"><button class="sm" type="button" data-copy="${esc(p.url)}">Copy link</button><button class="sm" type="button" data-stop="${esc(p.id)}">Stop link</button></div>`}</li>`;
}

async function draw() {
  let list = null, err = "";
  try { list = await rpc("admin_person_links"); } catch (e) { err = e?.code === "not_admin" ? "This page is for Early Bird staff. Sign in with your staff account." : "Couldn't load your links. Pull down or try again."; }
  showRaw(`<style>${CSS}</style><div class="pl">
    <h1>Who opened your link</h1>
    <p class="sub">Make a link for one person and send it to them. You'll see here when they open it.</p>
    <form id="pl-form" autocomplete="off"><input id="pl-name" type="text" maxlength="120" placeholder="Their name" aria-label="Their name" ${err ? "disabled" : ""}><button class="go" type="submit" ${err ? "disabled" : ""}>Make link</button></form>
    ${made ? `<div class="made" role="status"><b>Link for ${esc(made.name)}</b><span class="url">${esc(made.url.replace(/^https:\/\//, ""))}</span>
      <div class="row2"><button class="sm" type="button" data-copy="${esc(made.url)}">Copy link</button><a class="sm" href="sms:?&body=${encodeURIComponent(made.url)}">Text it</a></div></div>` : ""}
    <h2>Your links</h2>
    ${err ? `<p class="err">${esc(err)}</p>` : !list?.length ? `<p class="empty">No links yet.</p>` : `<ul>${list.map(rowHtml).join("")}</ul>`}
  </div>`);
  const form = document.getElementById("pl-form");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("pl-name").value.trim(); if (!name) return document.getElementById("pl-name").focus();
    const b = form.querySelector("button"); b.disabled = true; b.textContent = "Making…";
    try { const r = await rpc("admin_person_link_make", { p_name: name }); made = { name: r.name, url: r.url }; } catch { b.disabled = false; b.textContent = "Make link"; return; }
    draw();
  });
  document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => copy(b.dataset.copy, b)));
  document.querySelectorAll("[data-stop]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Stop this link? It will open the home page without counting.")) return;
    try { await rpc("admin_archive_link", { p_link: b.dataset.stop, p_archived: true }); } catch { /* shown as still on */ }
    draw();
  }));
}

let wired = false;
export async function viewPeople() {
  setTitle("Who opened your link");
  made = null;
  if (!wired) { wired = true; document.addEventListener("visibilitychange", () => { if (!document.hidden && location.hash.startsWith("#/people")) draw(); }); }
  if (!Auth.session()) return;
  return draw();
}
