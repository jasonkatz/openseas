/**
 * How many pixels a board's canvas holds. A board's pieces are drawings, shapes on a 24 unit square painted
 * fresh every frame, so they are as sharp as the canvas they land on: the canvas holds one pixel for each
 * pixel of the screen it covers, its width on the page times the screen's density. A canvas of a fixed size
 * is stretched by the browser to fill its box, and a stretched canvas is a blurred one.
 */

/** The densest screen a board is drawn for: past three, a pixel more is not seen and still costs one. */
const MOST_DENSE = 3;
/** The widest a board's canvas grows, in pixels, however wide its box: a full screen at the densest. */
const MOST_WIDE = 4096;

/**
 * The pixels a canvas holds to fill `cssWidth` page pixels at `density` screen pixels to each, keeping the
 * sheet's shape. Null while the canvas has no width yet: it is not on the page, and keeps what it holds.
 */
export function backingSize(cssWidth: number, density: number, sheetWidth: number, sheetHeight: number): { width: number; height: number } | null {
  if (!(cssWidth > 0) || sheetWidth <= 0 || sheetHeight <= 0) return null;
  const dense = Math.min(MOST_DENSE, Math.max(1, density || 1));
  const width = Math.max(1, Math.min(MOST_WIDE, Math.round(cssWidth * dense)));
  return { width, height: Math.max(1, Math.round((width * sheetHeight) / sheetWidth)) };
}

/**
 * Keeps `el` holding a pixel for every pixel of the screen it covers, as its box or the screen's density
 * changes. `sheet` is the board's size in cells, read each time, as a board may grow. Call `fit` once a frame,
 * before painting: it is cheap when nothing changed, and resizing a canvas clears it, so the paint must
 * follow. Returns the means to stop watching.
 */
export function sharpCanvas(el: HTMLCanvasElement, sheet: () => { width: number; height: number }): { fit(): void; stop(): void } {
  let cssWidth = el.getBoundingClientRect().width;
  const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(([entry]) => entry && (cssWidth = entry.contentRect.width));
  watch?.observe(el);
  return {
    fit() {
      const { width, height } = sheet();
      const size = backingSize(cssWidth, window.devicePixelRatio, width, height);
      if (!size) return;
      if (el.width !== size.width) el.width = size.width;
      if (el.height !== size.height) el.height = size.height;
    },
    stop() {
      watch?.disconnect();
    },
  };
}
