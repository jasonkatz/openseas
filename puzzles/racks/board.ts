// Racks' board: the stock grid and one part of its own, the yard. The cells are drawn by the SDK from skin.json, each
// kind a vessel of its own outline. The crate hangs over its rack in a zone of one spot that moves with it: its cells
// small, the lowest at the foot, over the moves left before it lands. Dim shapes in the rack show where they will
// sit, and a rack with no room for them is ringed in red: the board reads that from what stands on it, as a player
// does. A rack's top is lifted by a tap and set down by a tap on another, or carried there in one drag. A tap on the
// crate calls it down. Every word is in words.json.
import { board, grid, part, type Cell } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** The rows over the racks the crate hangs in. */
const TOP = 1.6;
const CRATE = "crate";
interface Yard {
  /** The crate that hangs: its cells' kinds, the lowest first, its rack, and the moves before it lands. */
  kinds: number[];
  rack: number;
  lands: number;
  /** The rack whose top is lifted. */
  held: number | null;
  /** Shipments on actions in a row. */
  chain: number;
}

const yard = part<Yard>({
  name: "yard",
  state: () => ({ kinds: [], rack: 0, lands: 0, held: null, chain: 0 }),
  arrange(sheet, ctx) {
    const field = sheet.field({ y: TOP });
    const [width, rows] = [field.width, field.height];
    sheet.size(width, rows + TOP);
    sheet.zone(CRATE, { x: 0, y: 0, spots: 1 });
    ctx.mark("cursor", { shape: "ring", places: [{ x: 0, y: 0 }], tone: "cream" });
    /** How many cells stand on a rack. */
    const stands = (rack: number): number => ctx.scene.pieces.filter((p) => p.at?.x === rack && !p.leaving).length;

    // Under the cells: each rack's walls, a dot for each empty slot, and where the crate's cells will sit.
    sheet.canvas("racks", {
      under: true,
      paint(pen, frame) {
        const s = ctx.state;
        pen.lineWidth = 0.04;
        pen.lineJoin = pen.lineCap = "round";
        for (let r = 0; r < width; r++) {
          pen.strokeStyle = frame.tone("line");
          pen.beginPath();
          pen.moveTo(r + 0.06, 0.1);
          pen.lineTo(r + 0.06, rows - 0.06);
          pen.lineTo(r + 0.94, rows - 0.06);
          pen.lineTo(r + 0.94, 0.1);
          pen.stroke();
          const height = stands(r);
          const fits = r === s.rack && height + s.kinds.length <= rows;
          for (let n = height; n < rows; n++) {
            const kind = fits ? s.kinds[n - height] : undefined;
            if (kind !== undefined) frame.draw(pen, `cell-${kind}`, { x: r + 0.5, y: rows - 0.5 - n, size: 0.8, alpha: 0.28 });
            else {
              pen.fillStyle = frame.tone("dim");
              pen.beginPath();
              pen.arc(r + 0.5, rows - 0.5 - n, 0.05, 0, Math.PI * 2);
              pen.fill();
            }
          }
        }
      },
    });

    // The crate: its cells small in its spot, the lowest at the foot, and under them the moves before it lands.
    sheet.canvas("crate", {
      x: 0,
      y: 0,
      width,
      height: TOP,
      paint(pen, frame) {
        const s = ctx.state;
        if (s.kinds.length === 0) return;
        const room = stands(s.rack) + s.kinds.length <= rows;
        const unit = Math.min(0.3, 0.84 / s.kinds.length);
        s.kinds.forEach((kind, n) => frame.draw(pen, `cell-${kind}`, { x: s.rack + 0.5, y: 0.5 + ((s.kinds.length - 1) / 2 - n) * unit, size: unit * 0.94 }));
        pen.save();
        pen.scale(0.01, 0.01);
        pen.font = `700 34px ${frame.face("mono")}`;
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        pen.fillStyle = frame.tone(room ? "cream" : "danger");
        pen.fillText(String(s.lands), (s.rack + 0.5) * 100, 130);
        pen.restore();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    const column = (rack: number): Cell[] => Array.from({ length: field?.height ?? 0 }, (_, y) => ({ x: rack, y }));
    switch (event.event) {
      case "crate": {
        s.kinds = [];
        s.rack = event.fields.rack as number;
        s.lands = event.fields.lands as number;
        const zone = ctx.scene.zones.find((z) => z.id === CRATE);
        if (zone) zone.x = s.rack;
        return true;
      }
      case "packed":
        s.kinds[event.fields.place as number] = event.fields.kind as number;
        return true;
      case "shift":
        s.lands = Math.max(0, s.lands - 1);
        playback.changes();
        return true;
      case "ship":
        s.chain++;
        playback.changes();
        playback.mark({ shape: "span", places: column(event.fields.rack as number), tone: "amber" });
        playback.callout(s.chain >= 2 ? "callout.chain" : "callout.ship", s.chain);
        return true;
      case "spill":
        s.chain = 0;
        playback.changes();
        playback.mark({ shape: "span", places: column(event.fields.rack as number), tone: "danger" });
        playback.callout("callout.smashed", 9);
        return true;
      case "land":
        // The crate is empty until the next is hung.
        s.kinds = [];
        playback.changes();
        return true;
      case "lapse":
        s.chain = 0;
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const lift = (rack: number | null): void => {
      s.held = rack;
    };
    const shift = (from: number, to: number): void => {
      lift(null);
      moves.make({ move: "shift", from, to });
    };
    const call = (): void => {
      lift(null);
      moves.make({ move: "call" });
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        return true;
      case "tap":
        // A tap on the rack that is lifted puts its top back.
        if (s.held !== null && s.held !== g.at.x) shift(s.held, g.at.x);
        else lift(s.held === null ? g.at.x : null);
        return true;
      case "drag":
        if (g.from.x !== g.to.x) shift(g.from.x, g.to.x);
        return true;
      case "pick":
        if (g.zone !== CRATE) return false;
        call();
        return true;
      case "carry":
        return g.zone === CRATE;
      case "swipe":
        // A drag is read when it is let go, so it may cross several racks. The up arrow past the racks' top calls the crate.
        if (g.by !== "keys") return false;
        if (g.direction === "up") call();
        return true;
      case "hold":
        // A press that rests on a rack is still a tap.
        return false;
      case "cancel":
        lift(null);
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (!field) return;
    const column = (rack: number): Cell[] => Array.from({ length: field.height }, (_, y) => ({ x: rack, y }));
    // The rack whose top is lifted, and the rack a crate will smash.
    if (s.held !== null) ctx.mark("held", { shape: "span", places: column(s.held), tone: "amber" });
    const height = ctx.scene.pieces.filter((p) => p.at?.x === s.rack && !p.leaving).length;
    if (s.kinds.length > 0 && height + s.kinds.length > field.height) ctx.mark("no-room", { shape: "span", places: column(s.rack), tone: "danger", dash: true });
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

export default board(document, [grid(), yard]);
