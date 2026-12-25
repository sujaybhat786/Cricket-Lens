// While an update goes out, a script or style file can be missing for a moment. Then the page loads itself again:
// at once the first time, after four seconds the second, and after that it stops, so it can never go round in circles.
(function () {
  var going = false;
  function again() {
    if (going) return;
    try {
      var k = "again", was = JSON.parse(sessionStorage.getItem(k) || "[0,0]"), n = Date.now() - was[1] < 120000 ? was[0] : 0;
      if (n >= 2) return;
      going = true; sessionStorage.setItem(k, JSON.stringify([n + 1, Date.now()]));
      setTimeout(function () { location.reload(); }, n ? 4000 : 0);
    } catch (e) { /* storage is off: leave the page as it is */ }
  }
  addEventListener("vite:preloadError", again);
  addEventListener("error", function (e) { var t = e.target; if (t && (t.tagName === "SCRIPT" || t.tagName === "LINK") && /\/app\//.test(t.src || t.href || "")) again(); }, true);
})();
