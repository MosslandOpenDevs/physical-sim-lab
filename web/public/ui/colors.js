// Canvas text and strokes follow the page theme. Avoid style reads in animation loops.
export const palette = {};
function readColors() {
  const css = getComputedStyle(document.documentElement);
  for (const name of ["ink","muted","line","reference","shaded","a","b","normal","fault"]) {
    palette[name] = css.getPropertyValue("--" + name).trim();
  }
}
readColors();
window.addEventListener("moss:display", readColors);
