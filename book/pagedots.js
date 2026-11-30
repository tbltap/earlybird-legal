// Photo page dots, iOS page-control style (owner, 30 Nov 2026: "a few then the ends are smaller to indicate it keeps
// going"). One component for every photo carousel: at most 7 dots show; the active one is full size and bright; when
// more photos lie beyond an edge, the last two dots on that side step down (75%, then 50%). The window slides smoothly
// as the photo changes. CSS: .pgdots in site.css. Plain functions (no imports) so the puck page can use the same code.
export const DOTS_MAX = 7;

export function pageDotsHtml(n, id = "") {
  if (n < 2) return "";
  return `<div class="pgdots"${id ? ` id="${id}"` : ""} aria-hidden="true" style="--slots:${Math.min(n, DOTS_MAX)}"><div class="pgd-track">${Array.from({ length: n }, () => "<i></i>").join("")}</div></div>`;
}

export function setPageDots(el, active) {
  if (!el) return;
  const dots = el.querySelectorAll(".pgd-track i"), n = dots.length;
  const start = n <= DOTS_MAX ? 0 : Math.max(0, Math.min(active - Math.floor(DOTS_MAX / 2), n - DOTS_MAX));
  const end = start + Math.min(n, DOTS_MAX) - 1, moreL = start > 0, moreR = end < n - 1;
  el.querySelector(".pgd-track").style.transform = `translateX(calc(${-start} * var(--pgd-slot)))`;
  dots.forEach((d, k) => {
    let s = k < start || k > end ? 0.5 : 1;
    if (moreL && k === start) s = 0.5; else if (moreL && k === start + 1) s = 0.75;
    if (moreR && k === end) s = 0.5; else if (moreR && k === end - 1) s = 0.75;
    if (k === active) s = 1;
    d.style.transform = `scale(${s})`;
    d.classList.toggle("on", k === active);
  });
}
