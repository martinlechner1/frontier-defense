/**
 * Phones can show the "desktop site". The page is then laid out as wide as on a PC and shrunk to fit, so that
 * everything is tiny, and the map has nine times as many pixels as needed. This brings back the normal size.
 */

interface Sizes {
  layoutWidth: number;
  screenWidth: number;
  isTouch: boolean;
}

export function zoomFor({ layoutWidth, screenWidth, isTouch }: Sizes): number {
  // On a PC, a wide layout only means that the user made the page smaller.
  if (!isTouch || screenWidth <= 0) return 1;
  const zoom = layoutWidth / screenWidth;
  return zoom > 1.1 ? zoom : 1;
}

/** Call it before anything is measured. */
export function keepNormalSize() {
  const adjust = () => {
    const zoom = zoomFor({
      layoutWidth: innerWidth,
      screenWidth: screen.width,
      isTouch: matchMedia("(any-pointer: coarse)").matches,
    });
    document.documentElement.style.setProperty("--zoom", String(zoom));
  };
  adjust();
  addEventListener("resize", adjust);
}
