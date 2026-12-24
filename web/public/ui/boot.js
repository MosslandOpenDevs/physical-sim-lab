// Apply saved colors before the first paint, also in storage-restricted tabs.
(() => {
  const params = new URLSearchParams(location.search);
  function preference(key, allowed) {
    const value = params.get(key);
    try {
      if (allowed.includes(value)) localStorage.setItem("moss." + key, value);
      const stored = localStorage.getItem("moss." + key);
      if (allowed.includes(stored)) return stored;
    } catch { /* the URL still works */ }
    return allowed.includes(value) ? value : allowed[0];
  }
  document.documentElement.lang = preference("lang", ["en", "ko", "ja"]);
  document.documentElement.dataset.theme = preference("theme", ["dark", "light"]);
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
