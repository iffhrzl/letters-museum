// Dark is the default. The sun/moon switch in the footer turns light mode on and remembers the choice.
(function () {
  var root = document.documentElement, sw = document.getElementById("theme");
  var apply = function (light) {
    if (light) root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme");
    if (sw) { sw.setAttribute("aria-checked", light ? "true" : "false"); sw.setAttribute("aria-label", light ? "Light mode on. Switch to dark mode" : "Dark mode on. Switch to light mode"); }
  };
  apply(root.getAttribute("data-theme") === "light");
  if (sw) sw.addEventListener("click", function () {
    var light = root.getAttribute("data-theme") !== "light";
    apply(light);
    try { localStorage.setItem("theme", light ? "light" : "dark"); } catch (e) {}
  });
})();
