// Loads the Blood WebAssembly pixel kernels used by the build scripts.
//
// The module is compiled from blood/kernels.blood:
//   npm run blood:build
//
// Every wrapper here must behave exactly like its JS counterpart in
// trace-jetty.mjs: the trace pipeline is verified by comparing md5 hashes of
// its outputs. When the wasm is missing or fails to load, loadBloodKernels()
// returns null and callers keep their pure-JS path.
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

  // Runs fn(ptr, len) with `arr` copied into wasm memory. `arr` is a typed
  // array or a plain array of u32 values. Copies the buffer back into `arr`
  // when `writeBack` is set. Views are rebuilt inside because memory.buffer
  // detaches whenever wasm memory grows.
  const withBuffer = (arr, fn, writeBack = false) => {
    const data = ArrayBuffer.isView(arr) ? arr : Uint32Array.from(arr);
    const size = data.byteLength;
    const ptr = e.blood_alloc(size, 16);
    if (!ptr) throw new Error("blood_alloc failed");
    try {
      new Uint8Array(e.memory.buffer, ptr, size).set(
        new Uint8Array(data.buffer, data.byteOffset, size)
      );
      const result = fn(ptr, data.length);
      if (writeBack) {
        new Uint8Array(data.buffer, data.byteOffset, size).set(
          new Uint8Array(e.memory.buffer, ptr, size)
        );
      }
      return result;
    } finally {
      e.blood_free(ptr, size);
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
    raw: e,
  };
}
