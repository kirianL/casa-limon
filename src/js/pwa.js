// Registers the offline shell. Only in real builds over https: the worker
// lives at dist/sw.js, which vite.config.js writes at the end of every build.
export function initPwa() {
  if (!import.meta.env.PROD) return;
  if (window.location.protocol !== "https:") return;
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener(
    "load",
    () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    },
    { once: true }
  );
}
