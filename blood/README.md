# Blood kernels

Pixel kernels for the build scripts, written in [Blood](https://blood-lang.org)
and compiled to WebAssembly. They replace the hottest pure-JS loops of
`scripts/trace-jetty.mjs`; the JS code stays as a fallback.

| Export | Replaces in trace-jetty.mjs |
| --- | --- |
| `cl_palette_lock` | palette lock (nearest palette color per pixel) |
| `cl_halo_pass` | halo snap pass |
| `cl_metrics` | `metrics()` |
| `cl_cutout` | cutout checkerboard preview |
| `cl_orphans_in` | `orphansIn()` |
| `cl_island_pass` | despeckle and merge passes |

Every kernel must be bit-identical to its JS counterpart: `npm run trace` is
verified by comparing md5 hashes of all its outputs.

## Build and test

```sh
npm run blood:build   # blood/kernels.blood -> scripts/blood/kernels.wasm
npm run blood:test    # kernels vs JS reference implementations
```

`kernels_tests.blood` holds Blood-native property tests (invariants over random
inputs). Run them inside the WSL distro or any Blood machine:

```sh
cd blood && blood test --engine vm
```

The wasm is committed so `npm run trace` gets the speedup without a Blood
toolchain. The loader (`scripts/blood-loader.mjs`) returns null when the wasm
is missing and the trace falls back to the original JS.

On Windows the build runs inside WSL because Blood ships macOS and Linux
hosts only. `scripts/build-blood.mjs` documents the environment variables
(`BLOOD_WSL_DISTRO`, `BLOOD_BIN`, `BLOOD_CC`).

## Still in JS

`planePolish()` (with `componentMap()`), the sky-lock BFS and `cutLayer()` are
the next candidates. They were left in JS on purpose: they are the most
delicate part of the pipeline and the remaining gain is small compared with
the risk.
