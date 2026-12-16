export function initImages() {
  document.querySelectorAll("img").forEach((image) => {
    const isInteractive = Boolean(
      image.closest(".hero, .swap, .fleet-scene, .a-flot, .demo-visual, .lanes, .a-marks, [hidden]")
    );
    if (!isInteractive && !image.hasAttribute("loading")) {
      image.loading = "lazy";
    }
    if (!image.closest(".hero")) {
      image.decoding = "async";
    }

    const fail = () => {
      image.style.visibility = "hidden";
      image.classList.add("is-broken");
    };

    const recover = () => {
      if (image.naturalWidth > 0) {
        image.style.visibility = "";
        image.classList.remove("is-broken");
      }
    };

    image.addEventListener("load", recover);
    image.addEventListener("error", fail);
    if (image.complete && image.naturalWidth === 0) fail();
  });
}
