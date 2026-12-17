// Photo cell shared by the stays and food directory rows. The data files carry
// one image per listing (src, size, bilingual alt, source); rows without one
// simply keep the text layout.
import { isEn } from "./i18n.js";

export function photoCell(item) {
  const image = item?.image;
  if (!image?.src) return null;
  const wrap = document.createElement("div");
  wrap.className = "stay-photo";
  const img = document.createElement("img");
  img.src = image.src;
  img.alt = (isEn ? image.alt_en : image.alt_es) || "";
  img.width = image.width || 720;
  img.height = image.height || 480;
  img.loading = "lazy";
  img.decoding = "async";
  wrap.appendChild(img);
  return wrap;
}

export function appendRow(row, photo, ...cells) {
  if (photo) row.classList.add("has-photo");
  row.append(...[photo, ...cells].filter(Boolean));
}
