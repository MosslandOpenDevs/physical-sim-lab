// Apply saved colors before the first paint, also in storage-restricted tabs.
(() => {
  const params = new URLSearchParams(location.search);
  function preference(key, allowed, fallback = allowed[0]) {
    const value = params.get(key);
    try {
      if (allowed.includes(value)) localStorage.setItem("moss." + key, value);
      const stored = localStorage.getItem("moss." + key);
      if (allowed.includes(stored)) return stored;
    } catch { /* the URL still works */ }
    return allowed.includes(value) ? value : fallback;
  }
  // A first visit follows the browser. A link or an earlier choice comes first.
  const languages = ["en", "ko", "ja"];
  const reader = [...globalThis.navigator?.languages ?? []]
    .map(tag => tag.toLowerCase().split("-")[0]).find(tag => languages.includes(tag));
  document.documentElement.lang = preference("lang", languages, reader);
  document.documentElement.dataset.theme = preference("theme", ["dark", "light"]);
  // On a slow line the English source used to show first and move the page when
  // the translation arrived. locale.js ends the wait, or this timer does.
  if (document.documentElement.lang !== "en" && globalThis.setTimeout) {
    document.documentElement.dataset.wait = "";
    setTimeout(() => { delete document.documentElement.dataset.wait; }, 4000);
  }
})();

// Camera controls claim the wheel, so a page used to stop scrolling whenever the
// pointer crossed a 3D view. Pass the wheel on after a press on that view, with
// Ctrl or ⌘ held, or from a trackpad pinch. Otherwise the page scrolls.
(() => {
  if (!globalThis.addEventListener) return;
  let pressed = null;
  addEventListener("pointerdown", event => { pressed = event.target; }, true);
  addEventListener("pointerout", event => { if (event.target === pressed) pressed = null; }, true);
  addEventListener("wheel", event => {
    const view = event.target;
    if (view.tagName === "CANVAS" && view !== pressed && !event.ctrlKey && !event.metaKey) event.stopPropagation();
  }, {capture:true, passive:true});
})();
