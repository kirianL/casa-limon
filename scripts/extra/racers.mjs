// Racer sprites for the travel-time chart: 16x16 cells, transparent, scaled x2.
// Now built the pixelcore way: each icon is a stack of surfaces under one key
// light from the upper left, snapped back to its material ramp.
import { Raster, savePNG } from '../pixel.mjs';
import { M, Scene, ascii } from '../core/lit.mjs';

const OUT = 'public/assets/art';

// One 16x16 scene per icon, read top to bottom as back to front.
function art(build) {
  const scene = new Scene(16, 16);
  const api = {
    // A surface: a mask drawn by `draw`, plus its material and form.
    s(opts, draw) {
      const m = M(16, 16);
      draw(m);
      scene.add(m, opts);
    },
    // Union several pieces into one surface so they share a single form.
    group(opts, pieces) {
      const m = M(16, 16);
      pieces.forEach((draw) => draw(m));
      scene.add(m, opts);
    },
  };
  build(api);
  return scene.bake();
}

const RACERS = {
  isla(a) {
    a.group({ mat: 'sea', shift: -0.35 }, [(m) => m.rect(0, 14, 16, 2)]);
    a.group({ mat: 'sand' }, [
      (m) => m.poly([[1, 14], [3, 11], [6, 9.5], [10, 9.5], [13, 11], [15, 14]]),
    ]);
    a.group({ mat: 'wood', gain: 0.8 }, [(m) => m.line(9, 12, 10, 7)]);
    a.group({ mat: 'leaf' }, [
      (m) => m.line(10, 7, 4, 7),
      (m) => m.line(10, 7, 6, 2),
      (m) => m.line(10, 7, 13, 2),
      (m) => m.line(10, 7, 14, 8),
    ]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(12, 1, 2, 2)]);
  },

  muelle(a) {
    a.group({ mat: 'sea', shift: -0.4 }, [(m) => m.rect(0, 14, 16, 2)]);
    a.group({ mat: 'wood', gain: 0.85 }, [
      (m) => m.rect(2, 10, 1, 4),
      (m) => m.rect(6, 10, 1, 4),
      (m) => m.rect(10, 10, 1, 4),
      (m) => m.rect(14, 10, 1, 3),
    ]);
    a.group({ mat: 'wood' }, [(m) => m.rect(1, 8, 14, 2)]);
    a.group({ mat: 'metal' }, [(m) => m.rect(13, 3, 1, 5)]);
    a.group({ mat: 'coral' }, [(m) => m.poly([[13, 3], [9, 4], [13, 5]])]);
    a.group({ mat: 'sea', shift: -0.7 }, [(m) => m.line(1, 13, 4, 13), (m) => m.line(8, 14, 10, 14)]);
  },

  bus(a) {
    a.group({ mat: 'canvas' }, [(m) => m.rect(1, 4, 14, 9)]);
    a.group({ mat: 'coral' }, [(m) => m.rect(2, 8, 12, 4)]);
    a.group({ mat: 'sea', form: 'plane', normal: [-0.35, -0.2, 1] }, [
      (m) => m.rect(3, 5, 3, 3),
      (m) => m.rect(7, 5, 3, 3),
      (m) => m.rect(11, 5, 3, 3),
    ]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(2, 4, 3, 1), (m) => m.rect(6, 4, 3, 1)]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(13, 10, 2, 1)]);
    a.group({ mat: 'deep' }, [
      (m) => m.disc(4, 13, 2),
      (m) => m.disc(12, 13, 2),
    ]);
    a.group({ mat: 'canvas', form: 'sphere' }, [(m) => m.rect(4, 13, 1, 1), (m) => m.rect(12, 13, 1, 1)]);
  },

  ola(a) {
    a.group({ mat: 'sea', shift: -0.3 }, [(m) => m.rect(0, 14, 16, 2)]);
    a.group({ mat: 'sea' }, [
      (m) => m.poly([[1, 14], [1, 9], [3, 6], [6, 4], [10, 4], [13, 6], [11, 8], [8, 7], [7, 9], [10, 10], [14, 9], [15, 11], [15, 14]]),
    ]);
    a.group({ mat: 'canvas' }, [
      (m) => m.line(4, 6, 6, 4),
      (m) => m.line(7, 4, 10, 4),
      (m) => m.line(11, 5, 12, 6),
    ]);
    a.group({ mat: 'canvas', form: 'sphere' }, [
      (m) => m.set(8, 2), (m) => m.set(9, 2), (m) => m.set(7, 3),
    ]);
  },

  snorkel(a) {
    a.group({ mat: 'coral' }, [
      (m) => m.line(3, 8, 1, 5),
      (m) => m.line(3, 9, 1, 11),
    ]);
    a.group({ mat: 'canvas' }, [(m) => m.ellipse(8, 9, 5, 3.2)]);
    a.group({ mat: 'sea', form: 'sphere' }, [(m) => m.ellipse(8, 9, 3.4, 1.8)]);
    a.group({ mat: 'coral' }, [(m) => m.rect(13, 3, 2, 6), (m) => m.rect(12, 2, 2, 1)]);
    a.group({ mat: 'canvas', form: 'sphere' }, [(m) => m.set(12, 1), (m) => m.set(11, 1)]);
  },

  bici(a) {
    a.group({ mat: 'deep' }, [
      (m) => m.ring(4, 11, 3, 1),
      (m) => m.ring(12, 11, 3, 1),
    ]);
    a.group({ mat: 'coral' }, [
      (m) => m.line(4, 11, 8, 6),
      (m) => m.line(8, 6, 12, 11),
      (m) => m.line(8, 6, 9, 11),
    ]);
    a.group({ mat: 'wood' }, [
      (m) => m.line(4, 11, 9, 11),
      (m) => m.line(6, 4, 9, 4),
      (m) => m.line(8, 6, 7, 4),
    ]);
    a.group({ mat: 'metal' }, [(m) => m.line(12, 11, 13, 5), (m) => m.line(12, 5, 14, 5)]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.set(4, 11), (m) => m.set(12, 11)]);
  },

  tren(a) {
    a.group({ mat: 'wood', shift: -0.4 }, [(m) => m.rect(0, 15, 16, 1)]);
    a.group({ mat: 'deep' }, [
      (m) => m.disc(4, 13, 2),
      (m) => m.disc(8, 13, 2),
      (m) => m.disc(12, 13, 2),
    ]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.set(4, 13), (m) => m.set(8, 13), (m) => m.set(12, 13)]);
    a.group({ mat: 'metal' }, [
      (m) => m.rect(2, 6, 12, 6),
      (m) => m.rect(2, 3, 5, 4),
    ]);
    a.group({ mat: 'coral' }, [(m) => m.rect(2, 8, 12, 1)]);
    a.group({ mat: 'sea', form: 'plane', normal: [-0.2, -0.3, 1] }, [(m) => m.rect(3, 4, 3, 2)]);
    a.group({ mat: 'metal' }, [(m) => m.rect(10, 3, 2, 3), (m) => m.rect(9, 2, 4, 1)]);
    a.group({ mat: 'coral' }, [(m) => m.poly([[13, 11], [15, 14], [13, 14]])]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(12, 6, 1, 1)]);
  },

  palmera(a) {
    a.group({ mat: 'sand', shift: -0.2 }, [(m) => m.rect(3, 14, 8, 1)]);
    a.group({ mat: 'wood', form: 'cyl' }, [(m) => m.line(6, 14, 9, 7, 2)]);
    a.group({ mat: 'leaf' }, [
      (m) => m.line(9, 6, 3, 5),
      (m) => m.line(9, 6, 6, 1),
      (m) => m.line(9, 6, 13, 2),
      (m) => m.line(9, 6, 14, 5),
      (m) => m.line(9, 6, 13, 8),
      (m) => m.line(9, 6, 5, 9),
    ]);
    a.group({ mat: 'coral', form: 'sphere' }, [(m) => m.disc(9.5, 7, 1)]);
  },

  casa(a) {
    a.group({ mat: 'coral' }, [(m) => m.poly([[1, 7], [8, 2], [15, 7]])]);
    a.group({ mat: 'canvas' }, [(m) => m.rect(4, 7, 9, 6)]);
    a.group({ mat: 'sea', form: 'plane', normal: [-0.2, -0.2, 1] }, [(m) => m.rect(5, 9, 2, 2)]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(9, 9, 2, 2)]);
    a.group({ mat: 'wood' }, [(m) => m.rect(8, 10, 2, 3)]);
    a.group({ mat: 'deep', shift: -0.2 }, [(m) => m.rect(0, 13, 16, 1)]);
  },

  puente(a) {
    a.group({ mat: 'sea', shift: -0.4 }, [(m) => m.rect(0, 14, 16, 2)]);
    a.group({ mat: 'metal', gain: 0.8 }, [
      (m) => m.rect(3, 4, 1, 7),
      (m) => m.rect(12, 4, 1, 7),
      (m) => m.rect(6, 7, 1, 3),
      (m) => m.rect(9, 7, 1, 3),
    ]);
    a.group({ mat: 'metal' }, [(m) => m.rect(2, 8, 12, 2)]);
    a.group({ mat: 'coral' }, [
      (m) => m.poly([[3, 4], [5, 5], [8, 3], [11, 5], [13, 4], [13, 6], [11, 6], [8, 5], [5, 6], [3, 6]]),
    ]);
    a.group({ mat: 'canvas', form: 'sphere' }, [(m) => m.set(7, 12), (m) => m.set(8, 11)]);
  },

  montana(a) {
    a.group({ mat: 'sea', shift: -0.45 }, [(m) => m.rect(0, 14, 16, 2)]);
    a.group({ mat: 'leaf' }, [(m) => m.poly([[0, 14], [5, 5], [8, 9], [11, 3], [16, 14]])]);
    a.group({ mat: 'canvas' }, [
      (m) => m.poly([[11, 3], [13, 7], [11, 6], [10, 8], [9, 6]]),
      (m) => m.poly([[5, 5], [7, 8], [5, 7], [4, 9], [3, 8]]),
    ]);
    a.group({ mat: 'deep' }, [(m) => m.poly([[12, 9], [16, 14], [10, 14]])]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(3, 2, 2, 2)]);
  },

  lancha(a) {
    a.group({ mat: 'sea', shift: -0.4 }, [(m) => m.rect(0, 14, 16, 2)]);
    a.group({ mat: 'wood' }, [(m) => m.poly([[2, 10], [14, 10], [12, 13], [4, 13]])]);
    a.group({ mat: 'canvas' }, [(m) => m.rect(5, 4, 8, 1)]);
    a.group({ mat: 'metal', gain: 0.8 }, [(m) => m.rect(5, 5, 1, 5), (m) => m.rect(11, 5, 1, 5)]);
    a.group({ mat: 'coral' }, [(m) => m.rect(12, 4, 2, 1)]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(7, 8, 2, 2)]);
    a.group({ mat: 'sea', shift: -0.7 }, [(m) => m.line(1, 13, 4, 13), (m) => m.line(12, 13, 15, 13)]);
  },

  brujula(a) {
    a.group({ mat: 'metal' }, [(m) => m.ring(8, 8, 6.4, 1.4)]);
    a.group({ mat: 'canvas' }, [
      (m) => m.poly([[1.5, 8], [8, 6], [14.5, 8], [8, 10]]),
    ]);
    a.group({ mat: 'coral' }, [(m) => m.poly([[8, 1.5], [10, 8], [8, 14.5], [6, 8]])]);
    a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(7, 7, 2, 2)]);
    a.group({ mat: 'coral', shift: 0.3 }, [
      (m) => m.set(3, 4), (m) => m.set(13, 4), (m) => m.set(3, 11), (m) => m.set(13, 11),
    ]);
  },
};

export async function buildRacers() {
  const names = Object.keys(RACERS);
  for (let i = 0; i < names.length; i++) {
    const raster = art(RACERS[names[i]]);
    await savePNG(raster, `${OUT}/racer-${String(i + 1).padStart(2, '0')}.png`, 2);
    if (process.env.ASCII_ART) console.log(`${names[i]}\n${ascii(raster, 'leaf')}\n`);
  }
  console.log('racers written:', names.length);
}
