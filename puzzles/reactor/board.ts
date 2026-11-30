// Reactor's board: the stock grid set inside a wall, and one part of its own. The wall is a hairline round the
// core, and each open port is a chevron pointing out of it at the end of the lane it serves. A swipe anywhere on
// the core slides every rod, and an arrow key does the same. A rod is drawn from skin.json with a pip cut for each
// grade, and every word is in words.json.
import { board, grid, part, type Cell, type Direction } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** A port on the rim: its wall (0 top, 1 right, 2 bottom, 3 left) and its lane on that wall. */
interface Port {
  readonly side: number;
  readonly lane: number;
}
/** The number the rules know each way by. */
const WAY: Record<Direction, number> = { up: 0, right: 1, down: 2, left: 3 };

const core = part<{ ports: Port[] }>({
  name: "core",
  state: () => ({ ports: [] }),
  arrange(sheet, ctx) {
    // A cell of room on every side, for the wall and the ports in it.
    const field = sheet.field({ x: 1, y: 1 });
    const [width, height] = [field.width + 2, field.height + 2];
    sheet.size(width, height);
    sheet.canvas("wall", {
      x: 0,
      y: 0,
      width,
      height,
      under: true,
      paint(pen, frame) {
        pen.lineWidth = 0.05;
        pen.strokeStyle = frame.tone("line");
        pen.strokeRect(0.9, 0.9, width - 1.8, height - 1.8);
        // An open port: a chevron pointing out through the wall, in the lane it serves.
        pen.lineWidth = 0.12;
        pen.lineCap = pen.lineJoin = "round";
        pen.strokeStyle = frame.tone("cream");
        for (const { side, lane } of ctx.state.ports) {
          const across = side === 0 || side === 2;
          const x = across ? 1.5 + lane : side === 1 ? width - 0.5 : 0.5;
          const y = across ? (side === 0 ? 0.5 : height - 0.5) : 1.5 + lane;
          // Drawn pointing up, and turned to its wall.
          pen.save();
          pen.translate(x, y);
          pen.rotate((side * Math.PI) / 2);
          pen.beginPath();
          pen.moveTo(-0.24, 0.14);
          pen.lineTo(0, -0.14);
          pen.lineTo(0.24, 0.14);
          pen.stroke();
          pen.restore();
        }
      },
    });
  },
  play(event, playback, ctx) {
    const { state } = ctx;
    const hotGrade = Number(ctx.settings.hotGrade ?? 0);
    // A hot rod is ringed in red wherever it stands: it fuses no more, and must go out through a port.
    const hot = ctx.scene.pieces.flatMap((p) => (!p.leaving && p.at && hotGrade > 0 && (p.kind ?? 0) >= hotGrade ? [p.at] : []));
    ctx.mark("hot", hot.length > 0 ? { shape: "ring", places: hot, tone: "danger" } : null);
    switch (event.event) {
      case "port":
        state.ports = [...state.ports, { side: event.fields.side as number, lane: event.fields.lane as number }];
        return;
      case "discharge": {
        // The port it left through closes.
        state.ports = state.ports.filter((p) => !(p.side === event.fields.side && p.lane === event.fields.lane));
        playback.changes();
        playback.mark({ shape: "ring", places: [event.fields.at as Cell], tone: "amber" });
        return true;
      }
      case "salvo":
        playback.changes();
        playback.callout("callout.salvo", 2);
        return true;
      case "scram":
        playback.changes();
        playback.callout("callout.scram", 3);
        return true;
      default:
        return;
    }
  },
  touch(g, moves) {
    if (g.gesture !== "swipe") return false;
    moves.make({ move: "swipe", dir: WAY[g.direction] });
    return true;
  },
});

export default board(document, [grid(), core]);
