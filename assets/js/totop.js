/* Back-to-top button. Shown only after more than one screen and only while the reader scrolls up,
   or when the page end is reached; hidden while reading downwards, so it never covers text then.
   Smooth scroll, respects prefers-reduced-motion. */
(function () {
  "use strict";
  var btn = document.getElementById("to-top");
  if (!btn) return;
  var UP_SHOW = 24;   // px scrolled upwards before the button appears
  var NEAR_END = 24;  // px from the page end where the button is shown
  var lastY = window.pageYOffset || 0;
  var up = 0;
  var ticking = false;
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  function update() {
    ticking = false;
    var doc = document.documentElement;
    var y = window.pageYOffset || doc.scrollTop || 0;
    var dy = y - lastY;
    lastY = y;
    if (dy < 0) up += -dy; else if (dy > 0) up = 0;
    var past = y > window.innerHeight;
    var max = doc.scrollHeight - window.innerHeight;
    var nearEnd = max > window.innerHeight && y >= max - NEAR_END;
    if (!past) up = 0;
    btn.classList.toggle("show", past && (up >= UP_SHOW || nearEnd));
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener("resize", update);

  btn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
    var target = document.querySelector(".brand") || document.body;
    try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
  });
  update();
})();
