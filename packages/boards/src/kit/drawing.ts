// The one painter of a piece drawn from data (ADR 0065, docs/BRAND.md section 3). It is the board SDK's
// (ADR 0110): every board's pieces and the studio's sprite editor paint through it, so what the editor shows is
// what a board draws.
export { paintDrawing, paintLayer } from "@openseas/board";
