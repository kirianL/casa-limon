// Optional lazy browser loader for the Blood WebAssembly pixel kernels
// (/assets/wasm/kernels.wasm). Never blocks first paint and silently falls back
// to JS if WebAssembly or the file is unavailable.

const WASM_URL = "/assets/wasm/kernels.wasm";

let cached = null;
let loadPromise = null;

function wrapExports(e) {
  let slotPtr = 0;
  let slotCap = 0;

  const ensureSlot = (size) => {
    if (slotCap < size) {
      if (slotPtr) e.blood_free(slotPtr, slotCap);
      const nextCap = Math.max(size, 65536);
      const ptr = e.blood_alloc(nextCap, 16);
      if (!ptr) return 0;
      slotPtr = ptr;
      slotCap = nextCap;
    }
    return slotPtr;
  };

  return {
    backdropRecolorRgba(rgba, w, h, skyPad, worldX, isNight) {
      if (typeof e.cl_backdrop_recolor_rgba !== "function") return false;
      const size = rgba.byteLength;
      const ptr = ensureSlot(size);
      if (!ptr) return false;
      new Uint8Array(e.memory.buffer, ptr, size).set(
        new Uint8Array(rgba.buffer, rgba.byteOffset, size)
      );
      e.cl_backdrop_recolor_rgba(ptr, rgba.length, w, h, skyPad, worldX, isNight ? 1 : 0);
      new Uint8Array(rgba.buffer, rgba.byteOffset, size).set(
        new Uint8Array(e.memory.buffer, ptr, size)
      );
      return true;
    },
  };
}

export function getBrowserWasmKernels() {
  return cached;
}

export function loadBrowserWasmKernels() {
  if (cached) return Promise.resolve(cached);
  if (loadPromise) return loadPromise;
  if (typeof WebAssembly !== "object" || typeof fetch !== "function") {
    return Promise.resolve(null);
  }
  loadPromise = fetch(WASM_URL)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => (buf ? WebAssembly.instantiate(buf, {}) : null))
    .then((inst) => {
      if (!inst) return null;
      const e = inst.instance.exports;
      e.__wasm_call_ctors?.();
      cached = wrapExports(e);
      return cached;
    })
    .catch(() => null);
  return loadPromise;
}
