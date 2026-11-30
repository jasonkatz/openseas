// Navigation's board: one part of its own, the chart, which paints the stars and the markers itself. The chart is
// drawn unrolled: a ring is a row and a sector a column, and the rows are turned over, the outermost ring at the top
// and the innermost at the foot, so a star falls down the sky into the first column and packs toward the foot. A star
// is a shape in a colour, and wears the drawing for the two. Which star falls, which is next and how long it takes
// are the rules' to say, and they say it as an event. Where it will come to rest the board reads from what stands in
// the first column, as a player does. A swipe along a ring turns it, a tap on a ring turns it toward the half
// tapped, and a tap on the falling star brings it down. Every drawing and every length is in skin.json, and every
// word is in words.json.
import { board, part, type Cell } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const SKY = "sky";
interface Chart {
  /** The kind of the star in the sky and of the one after it, each counted from 1, and nothing while none falls. */
  falling: number;
  next: number;
  /** The ticks the star takes to come down, and when it set off, in the frame's time. Null until a frame has seen it. */
  ticks: number;
  since: number | null;
  /** The row the cursor is on, and whether the keys have moved it. */
  row: number;
  keys: boolean;
  /** Constellations charted in a row. */
  streak: number;
}

const chart = part<Chart>({
  name: "chart",
  state: () => ({ falling: 0, next: 0, ticks: 0, since: null, row: 0, keys: false, streak: 0 }),
  arrange(sheet, ctx) {
    const field = sheet.field({ y: 1, pieces: false, terrain: false });
    const [width, rows] = [field.width, field.height];
    sheet.size(width, rows + 1);
    sheet.zone(SKY, { x: 0, y: 0, spots: 1 });
    const colors = Math.max(1, Number(ctx.settings.colors ?? 3));
    /** The drawing a kind wears: its shape, and its colour. */
    const worn = (what: "star" | "marker", kind: number): string => `${what}-${Math.floor((kind - 1) / colors)}-${(kind - 1) % colors}`;
    /** How far down the sheet a ring's row is drawn: the outermost at the top. */
    const down = (ring: number): number => 1 + (rows - 1 - ring) + 0.5;

    sheet.canvas("chart", {
      x: 0,
      y: 0,
      width,
      height: rows + 1,
      paint(pen, frame) {
        const s = ctx.state;
        // Each ring a band, every other one a shade lighter, and the sector stars fall down lighter still.
        for (let ring = 0; ring < rows; ring++) {
          pen.globalAlpha = ring % 2 === 0 ? 0.1 : 0.18;
          pen.fillStyle = frame.tone("line");
          pen.beginPath();
          pen.roundRect(0.04, down(ring) - 0.46, width - 0.08, 0.92, 0.2);
          pen.fill();
        }
        pen.globalAlpha = 0.16;
        pen.fillStyle = frame.tone("cream");
        pen.beginPath();
        pen.roundRect(0.04, 0.04, 0.92, rows + 0.92, 0.2);
        pen.fill();
        pen.globalAlpha = 1;

        // The markers, and a dot in every other empty slot.
        const stands = new Set(ctx.scene.pieces.filter((p) => p.at && !p.leaving).map((p) => `${p.at!.x},${p.at!.y}`));
        for (let ring = 0; ring < rows; ring++)
          for (let x = 0; x < width; x++) {
            const ground = ctx.scene.ground[ring]?.[x];
            if (ground?.terrain === "marker") frame.draw(pen, worn("marker", Number(String(ground.state).slice(5))), { x: x + 0.5, y: down(ring), size: 0.94 });
            else if (!stands.has(`${x},${ring}`)) {
              pen.fillStyle = frame.tone("dim");
              pen.beginPath();
              pen.arc(x + 0.5, down(ring), 0.04, 0, Math.PI * 2);
              pen.fill();
            }
          }

        // The stars, each where the SDK has it on its way, its row turned over.
        for (const p of ctx.scene.pieces) frame.draw(pen, worn("star", p.kind ?? 1), { x: p.x, y: 2 * field.y + rows - p.y, size: 0.76 * p.scale, alpha: p.alpha });

        // Where the falling star will rest: over the outermost star of the first column, ringed. A full column is ringed in red, dashed.
        const top = Math.max(-1, ...Array.from({ length: rows }, (_, ring) => ring).filter((ring) => stands.has(`0,${ring}`)));
        pen.lineWidth = 0.05;
        pen.strokeStyle = frame.tone(top + 1 < rows ? "amber" : "danger");
        if (top + 1 >= rows) pen.setLineDash([0.12, 0.1]);
        pen.beginPath();
        pen.roundRect(0.06, down(Math.min(top + 1, rows - 1)) - 0.44, 0.88, 0.88, 0.16);
        pen.stroke();
        pen.setLineDash([]);

        // The sky: the falling star in a ring that fills as it comes down, and the star after it.
        if (s.falling > 0) {
          s.since ??= frame.time;
          const whole = s.ticks * ctx.length("tick");
          const through = whole > 0 ? Math.min(1, (frame.time - s.since) / whole) : 0;
          pen.strokeStyle = frame.tone("line");
          pen.lineWidth = 0.06;
          pen.beginPath();
          pen.arc(0.5, 0.5, 0.42, 0, Math.PI * 2);
          pen.stroke();
          pen.strokeStyle = frame.tone("cream");
          pen.beginPath();
          pen.arc(0.5, 0.5, 0.42, -Math.PI / 2, -Math.PI / 2 + through * Math.PI * 2);
          pen.stroke();
          frame.draw(pen, worn("star", s.falling), { x: 0.5, y: 0.5, size: 0.6 });
        }
        if (s.next > 0) frame.draw(pen, worn("star", s.next), { x: width - 0.5, y: 0.5, size: 0.46, alpha: 0.6 });

        // The ring the keys are on.
        if (s.keys) {
          pen.strokeStyle = frame.tone("cream");
          pen.lineWidth = 0.05;
          pen.beginPath();
          pen.roundRect(0.04, 1 + s.row + 0.04, width - 0.08, 0.92, 0.2);
          pen.stroke();
        }
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    switch (event.event) {
      case "star":
        s.falling = event.fields.kind as number;
        s.next = event.fields.next as number;
        s.ticks = event.fields.ticks as number;
        s.since = null;
        return true;
      case "land":
        s.falling = 0;
        playback.changes();
        return true;
      case "lost":
        s.falling = 0;
        s.streak = 0;
        playback.changes();
        playback.callout("callout.lost", 9);
        return true;
      case "charted":
        s.streak++;
        playback.changes();
        playback.callout("callout.charted", (event.fields.stars as readonly Cell[]).length + s.streak);
        return true;
      case "constellation":
        // A constellation dealt onto an empty chart opens a round.
        if (field && !ctx.scene.pieces.some((p) => !p.leaving)) s.streak = 0;
        return;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (!field) return false;
    /** The ring a row of the sheet is: the rows are turned over. */
    const ring = (row: number): number => field.height - 1 - row;
    const turn = (row: number, dir: number): void => moves.make({ move: "turn", ring: ring(row), dir });
    const drop = (): void => moves.make({ move: "drop" });
    switch (g.gesture) {
      case "point":
        // By the keys, up and down pick a ring. Left and right are not a step along it: they turn it, as a swipe.
        if (g.by !== "keys") return true;
        s.keys = true;
        if (g.at.y === s.row) return false;
        s.row = g.at.y;
        return true;
      case "tap":
        // By the keys Enter brings the star down. By pointer a tap turns the ring toward the half tapped.
        if (g.by === "keys") drop();
        else {
          s.row = g.at.y;
          turn(g.at.y, g.at.x * 2 >= field.width ? 1 : -1);
        }
        return true;
      case "swipe":
        if (g.by !== "keys") s.row = g.from.y;
        if (g.direction === "left" || g.direction === "right") turn(g.from.y, g.direction === "right" ? 1 : -1);
        else if (g.direction === "down" && g.by !== "keys") drop();
        return true;
      case "pick":
        if (g.zone !== SKY) return false;
        drop();
        return true;
      case "hold":
        // A press that rests on a ring is still a tap.
        if (g.by !== "keys") return false;
        drop();
        return true;
      default:
        return true;
    }
  },
});

export default board(document, [chart]);
