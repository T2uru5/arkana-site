/* Back-to-top button: shown after about one screen of scrolling, smooth scroll, respects prefers-reduced-motion. */
(function () {
  "use strict";
  var btn = document.getElementById("to-top");
  if (!btn) return;
  var ticking = false;
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  function update() {
    ticking = false;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    btn.classList.toggle("show", y > window.innerHeight);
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
