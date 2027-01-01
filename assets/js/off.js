/* web-planchat17 (29 Dec 2026): the "off" choice on the Privacy page, for this browser. The page holds <div id="eb-off"></div>; eb-words writes the sentences around it.
   Off = visit.js, ev.js, PostHog and the restaurant form's record send nothing from this browser, and an "Agree" from the popup for Europe and the UK is taken back.
   Do Not Track and Global Privacy Control still win: with them nothing runs anyway. Nothing is sent from here. */
(function () {
  var box = document.getElementById("eb-off"); if (!box) return;
  var K = "eb.web.off", get = function () { try { return localStorage.getItem(K) === "1"; } catch (e) { return null; } };
  var b = document.createElement("button"), p = document.createElement("p"); b.type = "button"; p.setAttribute("role", "status");
  b.style.cssText = "min-height:48px;padding:0 18px;border-radius:14px;border:1px solid #111;background:#fff;color:#111;font:inherit;font-weight:600;cursor:pointer";
  function draw() { var o = get(); b.hidden = o === null; b.textContent = o ? "Turn it back on" : "Turn off analytics and form tracking"; b.setAttribute("aria-pressed", String(!!o));
    p.textContent = o === null ? "This browser blocks storage, so we can't keep your choice." : o ? "Off in this browser." : "On in this browser, unless it asks sites not to track, or you're in Europe or the UK, or we can't tell your country."; }
  b.onclick = function () { try { if (get()) localStorage.removeItem(K); else { localStorage.setItem(K, "1"); localStorage.removeItem("eb.biz.form-agree"); } } catch (e) {} draw(); };
  box.append(b, p); draw();
})();
