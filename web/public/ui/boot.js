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
  const palette = document.documentElement.dataset.initialPalette === "system"
    && globalThis.matchMedia?.("(prefers-color-scheme: light)")?.matches ? "light" : "dark";
  document.documentElement.dataset.theme = preference("theme", ["dark", "light"], palette);
  // On a slow line the English source used to show first and move the page when
  // the translation arrived. theme.css shows a loading sign during the wait.
  // locale.js ends it. If a script is missing, the end of parsing does, and the
  // timer covers a request that never answers.
  if (document.documentElement.lang !== "en" && globalThis.setTimeout) {
    const show = () => { delete document.documentElement.dataset.wait; };
    document.documentElement.dataset.wait = "";
    document.addEventListener("DOMContentLoaded", show, {once:true});
    setTimeout(show, 20000);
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

// Say for a few seconds that a link was copied. The message lies over the lower
// edge of the window, so nothing on the page moves.
(() => {
  if (!globalThis.document?.createElement) return;
  let box, timer;
  globalThis.mossSay = text => {
    if (!box) {
      box = document.createElement("p");
      box.id = "moss-say";
      box.setAttribute("role", "status");
      document.body.append(box);
    }
    clearTimeout(timer);
    // A screen reader announces a change in a region it already knows.
    timer = setTimeout(() => {
      box.textContent = text;
      timer = setTimeout(() => { box.textContent = ""; }, Math.max(4000, text.length * 65));
    }, 60);
  };
})();
