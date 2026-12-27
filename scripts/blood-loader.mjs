// Loads the Blood WebAssembly pixel kernels used by the build scripts.
//
// The module is compiled from blood/kernels.blood:
//   npm run blood:build
//
// Uses a grow-only scratch buffer pool in WASM linear memory so repeated calls
// (like quantizing 216 directory frames) avoid per-call blood_alloc/blood_free
// churn. When the wasm is missing or fails to load, loadBloodKernels() returns
// null and callers keep their pure-JS fallback path.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const WASM_PATH = fileURLToPath(new URL("./blood/kernels.wasm", import.meta.url));

export function loadBloodKernels() {
  let module;
  try {
    module = new WebAssembly.Module(readFileSync(WASM_PATH));
  } catch {
    return null;
  }
  let e;
  try {
    e = new WebAssembly.Instance(module, {}).exports;
    e.__wasm_call_ctors?.();
  } catch {
    return null;
  }

  // Reusable slot pool keyed by nesting depth. Each slot grows monotonically
  // and is never freed per call, eliminating allocator overhead in hot loops.
  const slots = [];
  let depth = 0;

  const acquireSlot = (minBytes) => {
    const idx = depth++;
    let slot = slots[idx];
    if (!slot || slot.cap < minBytes) {
      if (slot && slot.ptr) e.blood_free(slot.ptr, slot.cap);
      const cap = Math.max(minBytes, 4096);
      const ptr = e.blood_alloc(cap, 16);
      if (!ptr) throw new Error("blood_alloc failed");
      slot = { ptr, cap };
      slots[idx] = slot;
    }
    return slot;
  };

  // Copies `arr` into a pooled wasm buffer, runs fn(ptr, len), optionally writes
  // back. Views are rebuilt inside because memory.buffer can detach on growth.
  const withBuffer = (arr, fn, writeBack = false) => {
    const data = ArrayBuffer.isView(arr) ? arr : Uint32Array.from(arr);
    const size = data.byteLength;
    const slot = acquireSlot(size);
    try {
      new Uint8Array(e.memory.buffer, slot.ptr, size).set(
        new Uint8Array(data.buffer, data.byteOffset, size)
      );
      const result = fn(slot.ptr, data.length);
      if (writeBack) {
        new Uint8Array(data.buffer, data.byteOffset, size).set(
          new Uint8Array(e.memory.buffer, slot.ptr, size)
        );
      }
      return result;
    } finally {
      depth -= 1;
    }
  };

  return {
    // Snaps every pixel of `px` to its nearest `pal` color, in place.
    paletteLock(px, pal) {
      withBuffer(
        px,
        (ptr, len) =>
          withBuffer(pal, (palPtr, palLen) => e.cl_palette_lock(ptr, len, palPtr, palLen)),
        true
      );
    },
    // One halo snap pass over `px` (w x h), in place. Returns changed pixels.
    haloPass(px, w, h) {
      return withBuffer(px, (ptr, len) => e.cl_halo_pass(ptr, len, w, h), true);
    },
    // Returns { colors, orphans, speckles, changed, visible } for `px`.
    metrics(px, orig, alpha, w, h) {
      const res = new Uint32Array(5);
      withBuffer(
        px,
        (p, pl) =>
          withBuffer(
            orig,
            (o, ol) =>
              withBuffer(
                alpha,
                (a, al) =>
                  withBuffer(res, (r, rl) => e.cl_metrics(p, pl, o, ol, a, al, w, h, r, rl), true)
              )
          )
      );
      return {
        colors: res[0],
        orphans: res[1],
        speckles: res[2],
        changed: res[3],
        visible: res[4],
      };
    },
    // RGBA checkerboard preview of a cutout at 8x, as a Uint8Array.
    cutout(layer, alpha, w, h) {
      const out = new Uint8Array(w * 8 * h * 8 * 4);
      withBuffer(
        layer,
        (lp, ll) =>
          withBuffer(
            alpha,
            (ap, al) => withBuffer(out, (op, ol) => e.cl_cutout(lp, ll, ap, al, w, h, op, ol), true)
          )
      );
      return out;
    },
    // Isolated single pixels inside one landmark box.
    orphansIn(rgb, w, h, lm) {
      return withBuffer(rgb, (ptr, len) => e.cl_orphans_in(ptr, len, w, h, lm.x, lm.y, lm.w, lm.h));
    },
    // One despeckle/merge pass. share or dominance of 0 disables that check.
    islandPass(px, w, h, { maxSize, contrast, share = 0, dominance = 0 }) {
      return withBuffer(
        px,
        (ptr, len) => e.cl_island_pass(ptr, len, w, h, maxSize, contrast, share, dominance),
        true
      );
    },
    // Ordered-dither Bayer 4x4 quantization returning Uint8Array of palette indices.
    bayerQuantize(rgb, w, h, pal, spread) {
      const out = new Uint8Array(w * h);
      withBuffer(rgb, (rp, rl) =>
        withBuffer(pal, (pp, pl) =>
          withBuffer(out, (op, ol) => e.cl_bayer_quantize(rp, rl, w, h, pp, pl, spread, op, ol), true)
        )
      );
      return out;
    },
    // Recolors sky (#164A2B -> #0F5E8E), stadium lit halo, open sea & water reflections.
    recolorSkySea(px, w, h, isLit) {
      return withBuffer(px, (ptr, len) => e.cl_recolor_sky_sea(ptr, len, w, h, isLit ? 1 : 0), true);
    },
    // Browser/Node parity helper: transforms center panorama RGBA buffer for day/night sky & sea.
    backdropRecolorRgba(rgba, w, h, skyPad, worldX, isNight) {
      withBuffer(
        rgba,
        (ptr, len) => e.cl_backdrop_recolor_rgba(ptr, len, w, h, skyPad, worldX, isNight ? 1 : 0),
        true
      );
    },
    raw: e,
  };
}
