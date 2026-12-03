// Static pages: small helpers (no server writes). Pictures that arrive later, app badges, the live cancel policy, story filter.
import { badgesHtml, publicRpc } from "/book/shell.js?v=20261203look1";

// A .ph with data-src shows the picture as soon as the file exists; until then it keeps its label.
document.querySelectorAll(".ph[data-src]").forEach((el) => {
  const im = new Image();
  im.alt = "";
  im.onload = () => { el.appendChild(im); el.classList.add("has-img"); };
  im.src = el.dataset.src;
});

document.querySelectorAll("[data-badges]").forEach((el) => { el.innerHTML = badgesHtml(); });

// Guest FAQ: the cancel rules come from the server's config (the same numbers checkout shows). Without them the text stays general.
const cancel = document.querySelector("[data-cancel]");
if (cancel) {
  publicRpc("config").then((c) => {
    if (!c || c.cancel_full_credit_minutes == null || c.cancel_before_day_percent == null) return;
    cancel.textContent = `Yes. Cancel within ${c.cancel_full_credit_minutes} minutes of booking and you get the whole fee back as Early Bird credit. Later, but before the day, you get ${c.cancel_before_day_percent}% of the fee back. On the day, or if you don't show, nothing comes back.` + (c.credit_valid_days ? ` Credit lasts ${c.credit_valid_days} days.` : "");
  }).catch(() => {});
}

// Stories list: topic pills.
const pills = document.querySelectorAll("[data-cat]");
if (pills.length) {
  const cards = document.querySelectorAll("[data-story]");
  const empty = document.getElementById("s15empty");
  pills.forEach((b) => b.addEventListener("click", () => {
    pills.forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
    let n = 0;
    cards.forEach((c) => { const show = b.dataset.cat === "All" || c.dataset.story === b.dataset.cat; c.hidden = !show; if (show) n++; });
    if (empty) empty.hidden = n > 0;
  }));
}

// Restaurant bar: burger opens its drawer.
const rb = document.querySelector("[data-rburger]"), rd = document.getElementById("rdrawer");
if (rb && rd) {
  rb.addEventListener("click", () => { const o = rd.classList.toggle("open"); rb.setAttribute("aria-expanded", String(o)); });
  rd.addEventListener("click", (e) => { if (e.target.closest("a")) { rd.classList.remove("open"); rb.setAttribute("aria-expanded", "false"); } });
}
