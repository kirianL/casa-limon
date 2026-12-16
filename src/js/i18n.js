export const LANG = (document.documentElement.lang || "").toLowerCase().startsWith("en")
  ? "en"
  : "es";

export const isEn = LANG === "en";

export const t = (es, en) => (isEn ? en : es);

export function initLangSwitch() {
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[data-lang-switch]");
    if (!link) return;
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    const baseHref = link.getAttribute("href");
    if (!baseHref) return;
    event.preventDefault();
    window.location.assign(`${baseHref}${hash}`);
  });
}
