// Photo cell shared by the stays and food directory rows. The data files carry
// one image per listing (src, size, bilingual alt, source) plus, when it exists,
// a 4-frame pixel-art version in two grids: 88x66 and 176x132 for small screens.
// The pixel version animates on hover; rows without an image keep the text layout.
import { isEn } from "./i18n.js";
import { reducedMotion } from "./helpers.js";

const FRAME_MS = 420;
const SMALL_SCREEN = "(max-width: 672px)";

function playOnHover(img, source, pixel) {
  const frames = pixel.frames;
  const frames2x = pixel.frames2x?.length ? pixel.frames2x : frames;
  if (frames.length < 2 || reducedMotion()) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let timer = 0;
  let index = 0;
  let warmed = false;
  const show = (next) => {
    img.src = frames[next];
    if (source) source.srcset = frames2x[next];
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = 0;
    index = 0;
    show(0);
  };
  const start = () => {
    if (!warmed) {
      warmed = true;
      const active = source && window.matchMedia(source.media).matches ? frames2x : frames;
      active.slice(1).forEach((src) => {
        const preload = new Image();
        preload.src = src;
      });
    }
    if (timer) return;
    timer = window.setInterval(() => {
      if (!img.isConnected) {
        stop();
        return;
      }
      index = (index + 1) % frames.length;
      show(index);
    }, FRAME_MS);
  };
  img.addEventListener("pointerenter", start);
  img.addEventListener("pointerleave", stop);
  img.addEventListener("pointercancel", stop);
}

export function photoCell(item) {
  const image = item?.image;
  if (!image?.src) return null;
  const pixel = image.pixel?.frames?.length ? image.pixel : null;
  const wrap = document.createElement("div");
  wrap.className = "stay-photo";
  const img = document.createElement("img");
  img.alt = (isEn ? image.alt_en : image.alt_es) || "";
  img.loading = "lazy";
  img.decoding = "async";

  if (pixel) {
    const source = document.createElement("source");
    source.media = SMALL_SCREEN;
    source.srcset = pixel.frames2x?.[0] || pixel.frames[0];
    img.src = pixel.frames[0];
    img.width = pixel.width;
    img.height = pixel.height;
    const picture = document.createElement("picture");
    picture.append(source, img);
    wrap.appendChild(picture);
    playOnHover(img, source, pixel);
  } else {
    img.src = image.src;
    img.width = image.width || 720;
    img.height = image.height || 480;
    wrap.appendChild(img);
  }
  return wrap;
}

export function appendRow(row, photo, ...cells) {
  if (photo) row.classList.add("has-photo");
  row.append(...[photo, ...cells].filter(Boolean));
}
