// Lake sprites for the interactive hero coast (28x18 cells, transparent, scaled x4 = 112x72).
import { Raster, rgb, savePNG } from '../pixel.mjs';
import { C, X } from './common.mjs';

const OUT = 'public/assets/art';

function wake(r, y, x0, x1, seed = 1) {
  for (let x = x0; x <= x1; x++) if ((x + seed) % 3 !== 0) r.set(x, y, (x + seed) % 2 ? C.blue4 : C.blue3);
  for (let x = x0 + 2; x <= x1 - 2; x++) if ((x + seed) % 4 === 0) r.set(x, y + 1, C.blue5);
}

function velero() {
  const r = new Raster(28, 18);
  // reflection
  for (const [x, y, c] of [[8, 13, C.blue5], [9, 13, C.blue5], [10, 14, C.blue6], [15, 13, C.blue4], [16, 14, C.blue5], [12, 15, C.blue6], [13, 15, C.blue5], [20, 13, C.blue6]]) r.set(x, y, c);
  wake(r, 12, 2, 25, 2);
  // hull
  r.hline(6, 21, 9, C.navy); r.hline(7, 20, 10, C.ink); r.hline(9, 19, 11, C.navy);
  r.set(5, 8, C.blue6); r.set(22, 8, C.blue6); r.hline(7, 20, 9, C.blue6);
  // mast
  r.vline(13, 1, 8, C.navy); r.vline(14, 2, 8, C.blue5);
  // main sail (right)
  for (let y = 2; y <= 8; y++) { const w = Math.round(((y - 1) / 7) * 8); for (let k = 0; k <= w; k++) r.set(14 + k, y, k === w && y > 3 ? C.blue3 : y + k > 11 ? C.blue2 : C.cream); }
  // jib (left)
  for (let y = 3; y <= 8; y++) { const w = Math.round(((y - 2) / 6) * 5); for (let k = 0; k < w; k++) r.set(12 - k, y, k === w - 1 ? C.blue3 : C.cream); }
  // pennant
  r.set(14, 1, C.coral); r.set(15, 1, C.coral); r.set(15, 2, C.coral); r.set(13, 0, C.navy);
  // little lantern at bow
  r.set(20, 8, C.sun);
  return r;
}

function lancha() {
  const r = new Raster(28, 18);
  for (const [x, y, c] of [[9, 13, C.blue5], [10, 13, C.blue5], [11, 14, C.blue6], [16, 13, C.blue4], [17, 13, C.blue5], [13, 14, C.blue5], [21, 13, C.blue6]]) r.set(x, y, c);
  wake(r, 12, 1, 26, 1);
  // hull
  r.poly([[5, 8], [23, 8], [21, 11], [8, 11]], C.navy);
  r.hline(6, 22, 8, C.blue6); r.hline(9, 20, 10, C.ink); r.poly([[23, 8], [25, 6], [25, 9], [22, 9]], C.blue6);
  // canopy
  r.vline(9, 5, 8, C.navy); r.vline(18, 5, 8, C.navy);
  r.rect(8, 3, 10, 2, C.cream); r.hline(8, 17, 4, C.blue3); r.set(18, 3, C.coral); r.set(19, 3, C.coral);
  // passengers + lantern
  r.rect(11, 6, 2, 2, C.ink); r.rect(15, 6, 2, 2, C.ink);
  r.set(21, 6, C.sun); r.set(21, 7, C.mango); r.vline(21, 7, 8, C.navy);
  // bow light
  r.set(24, 7, C.cream);
  return r;
}

function cayuco() {
  const r = new Raster(28, 18);
  for (const [x, y, c] of [[8, 13, C.blue5], [9, 13, C.blue5], [14, 14, C.blue6], [18, 13, C.blue5], [19, 14, C.blue6]]) r.set(x, y, c);
  wake(r, 12, 2, 25, 3);
  // long dugout hull
  r.poly([[3, 9], [25, 9], [22, 12], [6, 12]], C.navy);
  r.hline(4, 24, 9, C.blue6); r.hline(7, 21, 11, C.ink);
  r.set(2, 8, C.blue5); r.set(26, 8, C.blue5);
  // paddler
  r.rect(12, 5, 3, 4, C.navy); r.ellipse(13, 4, 2, 1.6, C.sun); r.hline(11, 15, 4, C.cream); r.set(15, 4, C.mango);
  r.line(15, 6, 20, 11, X.woodLight); r.line(20, 11, 22, 11, C.wood);
  // basket + lantern
  r.rect(8, 7, 3, 2, C.coral); r.set(8, 7, C.cream); r.set(23, 6, C.sun); r.vline(23, 6, 8, C.navy); r.set(22, 7, C.cream);
  return r;
}

export async function buildLakeSprites() {
  await savePNG(velero(), `${OUT}/lake-1.png`, 4);
  await savePNG(lancha(), `${OUT}/lake-2.png`, 4);
  await savePNG(cayuco(), `${OUT}/lake-3.png`, 4);
  console.log('lake sprites written');
}
