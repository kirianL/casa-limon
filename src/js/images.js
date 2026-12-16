export function initImages() {
  document.querySelectorAll("img").forEach((image) => {
    if (!image.closest(".hero") && !image.hasAttribute("loading")) {
      image.loading = "lazy";
    }
    image.decoding = "async";

    const fail = () => {
      image.style.visibility = "hidden";
      image.classList.add("is-broken");
    };

    image.addEventListener("error", fail);
    if (image.complete && image.naturalWidth === 0) fail();
  });
}
