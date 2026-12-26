/**
 * Phones can show the "desktop site". The page is then laid out as wide as on a PC and shrunk to fit, so that
 * everything is tiny, and the map has nine times as many pixels as needed. This brings back the normal size.
 */

interface Sizes {
  /** Width and height of the page. */
  layout: readonly [number, number];
  /** Both sides of the screen. Which one is the width depends on the browser when the phone is turned. */
  screen: readonly [number, number];
  isTouch: boolean;
}

export function zoomFor({ layout: [width, height], screen, isTouch }: Sizes): number {
  const screenWidth = width > height ? Math.max(...screen) : Math.min(...screen);
  // On a PC, a wide layout only means that the user made the page smaller.
  if (!isTouch || screenWidth <= 0) return 1;
  const zoom = width / screenWidth;
  return zoom > 1.1 ? zoom : 1;
}

/** Call it before anything is measured. */
export function keepNormalSize() {
  const adjust = () => {
    const zoom = zoomFor({
      layout: [innerWidth, innerHeight],
      screen: [screen.width, screen.height],
      isTouch: matchMedia("(any-pointer: coarse)").matches,
    });
    document.documentElement.style.setProperty("--zoom", String(zoom));
  };
  adjust();
  addEventListener("resize", adjust);
}
