/* Endless sprite loops only cost something while their section is on screen.
   The CSS animations painted by season.css and hero.css run on the main thread
   (they animate SVG nodes, so they cannot be composited), which means a looping
   icon three screens away still forces a style recalc and a repaint every frame.
   This module asks the browser which animations are actually running, groups
   them by section, and pauses each section that is out of view. */

const SCOPES = "header, section, footer, [data-motion-scope]";

export function initMotionIdle() {
  if (typeof IntersectionObserver !== "function") return;
  if (typeof document.getAnimations !== "function") return;

  const scopes = new Set();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        entry.target.dataset.motion = entry.isIntersecting ? "on" : "off";
      }
    },
    { rootMargin: "200px 0px" }
  );

  const collect = () => {
    for (const animation of document.getAnimations()) {
      if (animation.playState !== "running") continue;
      if (!animation.animationName) continue;
      const target = animation.effect?.target;
      const scope = target?.closest?.(SCOPES);
      if (!scope || scopes.has(scope)) continue;
      scopes.add(scope);
      observer.observe(scope);
    }
  };

  collect();

  /* New sprites (a weather cell that becomes selected, a theme swap) start
     animating after this point. They live inside an already observed section,
     so they inherit its paused state from the CSS rule. */
  document.fonts?.ready?.then(() => requestAnimationFrame(collect));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    requestAnimationFrame(collect);
  });
}
