import { drawingKeys, type Look, type Skin } from "@openseas/board";
import type { Ground } from "@openseas/puzzle";
import { stockPiece } from "../look/stock.js";
import { FONT, PALETTE, css, type Token } from "../look/tokens.js";

/** One of the theme's colours by its name. A name the palette does not hold is drawn in cream. */
const tone = (token: string): string => (token in PALETTE ? css(token as Token) : css("cream"));

/**
 * What the board SDK's painter is told by this host (ADR 0110): the space theme's colours and type, each piece's
 * drawing from the project's skin, or the stock outline of its kind where the skin has none, and each terrain's look.
 */
export function lookOf(skin: Skin): Look {
  return {
    tone,
    worn(p) {
      for (const k of drawingKeys(p)) {
        const drawing = skin.pieces[k];
        if (drawing) return { drawing, tone: drawing.tint ?? "cream" };
      }
      const stock = stockPiece(p.kind ?? 1);
      return { drawing: stock.drawing, tone: stock.color };
    },
    terrain: (g: Ground) => (g.state === undefined ? undefined : skin.terrain?.[`${g.terrain}-${g.state}`]) ?? skin.terrain?.[g.terrain] ?? null,
    font: FONT,
  };
}
