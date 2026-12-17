// Photo cell shared by the stays and food directory rows. The data files carry
// one image per listing (src, size, bilingual alt, source) plus, when it exists,
// a 4-frame pixel-art version that animates on hover. Rows without an image
// simply keep the text layout.
import { isEn } from "./i18n.js";
import { reducedMotion } from "./helpers.js";

const FRAME_MS = 420;

function playOnHover(img, frames) {
  if (frames.length < 2 || reducedMotion()) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let timer = 0;
  let index = 0;
  let warmed = false;
  const stop = () => {
    window.clearInterval(timer);
    timer = 0;
    index = 0;
    img.src = frames[0];
  };
  const start = () => {
    if (!warmed) {
      warmed = true;
      frames.slice(1).forEach((src) => {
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
      img.src = frames[index];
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
  img.src = pixel ? pixel.frames[0] : image.src;
  img.alt = (isEn ? image.alt_en : image.alt_es) || "";
  img.width = pixel ? pixel.width : image.width || 720;
  img.height = pixel ? pixel.height : image.height || 480;
  img.loading = "lazy";
  img.decoding = "async";
  if (pixel) playOnHover(img, pixel.frames);
  wrap.appendChild(img);
  return wrap;
}

export function appendRow(row, photo, ...cells) {
  if (photo) row.classList.add("has-photo");
  row.append(...[photo, ...cells].filter(Boolean));
}
