// Lake sprites for the interactive hero coast (28x18 cells, transparent,
// scaled x4 = 112x72). Lit like every other sprite: one key from the
// upper-left, three tones per material, no outline.
import { savePNG } from '../pixel.mjs';
import { M, Scene } from '../core/lit.mjs';

const OUT = 'public/assets/art';

function art(build) {
  const scene = new Scene(28, 18);
  const a = {
    s(opts, draw) {
      const m = M(28, 18);
      draw(m);
      scene.add(m, opts);
    },
    group(opts, pieces) {
      const m = M(28, 18);
      pieces.forEach((draw) => draw(m));
      scene.add(m, opts);
    },
  };
  build(a);
  return scene.bake();
}

const velero = art((a) => {
  a.group({ mat: 'sea', shift: -0.3 }, [
    (m) => m.rect(6, 12, 16, 1),
    (m) => m.set(10, 13), (m) => m.set(15, 13), (m) => m.set(19, 13),
  ]);
  a.group({ mat: 'metal', gain: 0.8 }, [(m) => m.line(13, 9, 13, 1)]);
  a.group({ mat: 'canvas' }, [(m) => m.poly([[14, 2], [14, 9], [20, 9]])]);
  a.group({ mat: 'canvas', gain: 0.9 }, [(m) => m.poly([[12, 3], [12, 9], [7, 9]])]);
  a.group({ mat: 'wood' }, [(m) => m.poly([[6, 9], [21, 9], [20, 11], [8, 11]])]);
  a.group({ mat: 'canvas', gain: 1.1 }, [(m) => m.line(7, 9, 20, 9)]);
  a.group({ mat: 'coral' }, [(m) => m.set(14, 1), (m) => m.set(15, 1), (m) => m.set(15, 2)]);
  a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.set(20, 8)]);
});

const lancha = art((a) => {
  a.group({ mat: 'sea', shift: -0.3 }, [
    (m) => m.rect(6, 12, 17, 1),
    (m) => m.set(11, 13), (m) => m.set(17, 13), (m) => m.set(21, 13),
  ]);
  a.group({ mat: 'metal', gain: 0.8 }, [
    (m) => m.rect(9, 5, 1, 4),
    (m) => m.rect(18, 5, 1, 4),
  ]);
  a.group({ mat: 'canvas' }, [(m) => m.rect(8, 3, 11, 2)]);
  a.group({ mat: 'deep' }, [
    (m) => m.rect(11, 6, 2, 2),
    (m) => m.rect(15, 6, 2, 2),
  ]);
  a.group({ mat: 'wood' }, [(m) => m.poly([[5, 8], [23, 8], [21, 11], [8, 11]])]);
  a.group({ mat: 'canvas', gain: 1.1 }, [(m) => m.line(6, 8, 22, 8)]);
  a.group({ mat: 'coral' }, [(m) => m.rect(18, 3, 2, 1)]);
  a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.rect(21, 6, 1, 1)]);
});

const cayuco = art((a) => {
  a.group({ mat: 'sea', shift: -0.3 }, [
    (m) => m.rect(5, 13, 19, 1),
    (m) => m.set(9, 14), (m) => m.set(14, 14), (m) => m.set(20, 14),
  ]);
  a.group({ mat: 'wood', form: 'cyl' }, [(m) => m.line(15, 6, 21, 11)]);
  a.group({ mat: 'sand', form: 'sphere' }, [(m) => m.disc(13, 4, 1.6)]);
  a.group({ mat: 'canvas' }, [(m) => m.rect(11, 4, 5, 1)]);
  a.group({ mat: 'canvas', gain: 0.85 }, [(m) => m.rect(12, 5, 3, 4)]);
  a.group({ mat: 'coral' }, [(m) => m.rect(8, 7, 3, 2)]);
  a.group({ mat: 'wood' }, [(m) => m.poly([[3, 9], [25, 9], [22, 12], [6, 12]])]);
  a.group({ mat: 'canvas', gain: 1.1 }, [(m) => m.line(4, 9, 24, 9)]);
  a.group({ mat: 'sun', form: 'sphere' }, [(m) => m.set(23, 6), (m) => m.set(23, 7)]);
});

export async function buildLakeSprites() {
  await savePNG(velero, `${OUT}/lake-1.png`, 4);
  await savePNG(lancha, `${OUT}/lake-2.png`, 4);
  await savePNG(cayuco, `${OUT}/lake-3.png`, 4);
  console.log('lake sprites written');
}

