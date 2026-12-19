(function () {
  try {
    var t = localStorage.getItem("ft-theme");
    if (t !== "light" && t !== "dark") t = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    var l = localStorage.getItem("ft-lang");
    document.documentElement.lang = l === "en" ? "en" : "pl";
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
