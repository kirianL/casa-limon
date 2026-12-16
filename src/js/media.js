const cache = new Map();

export function loadImage(url) {
  if (!url) return Promise.resolve(null);
  if (!cache.has(url)) {
    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Image load failed: ${url}`));
      img.src = url;
      if (img.complete && img.naturalWidth > 0) {
        resolve(img);
      }
    })
      .then(async (img) => {
        if (typeof img.decode === "function") {
          try {
            await img.decode();
          } catch {
            /* decode rejection after load still leaves usable raster */
          }
        }
        return img;
      })
      .catch((error) => {
        cache.delete(url);
        throw error;
      });
    cache.set(url, promise);
  }
  return cache.get(url);
}

export function preload(urls) {
  const unique = new Set(urls.filter(Boolean));
  return Promise.all([...unique].map((url) => loadImage(url).catch(() => null)));
}

export function onIdle(fn) {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(fn, { timeout: 1500 });
  } else {
    window.setTimeout(fn, 150);
  }
}
