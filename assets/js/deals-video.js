// deals-video-01 (owner, 3 Dec 2026: "the early bird deals use the same visual video we have on the appstore search thing").
// The App Store search video (the rolling photo board) on the home page and the Santa Monica page: muted, inline, loops.
// It loads only when it scrolls near and pauses off screen; with reduced motion it stays on the poster and loads nothing.
(function () {
  var vids = document.querySelectorAll("video[data-deals-video]");
  if (!vids.length) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var start = function (v) {
    if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  };
  if (!("IntersectionObserver" in window)) { vids.forEach(start); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) start(e.target); else if (e.target.getAttribute("src")) e.target.pause(); });
  }, { rootMargin: "200px 0px" });
  vids.forEach(function (v) { io.observe(v); });
})();
