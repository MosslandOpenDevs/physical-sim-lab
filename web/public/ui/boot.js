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
