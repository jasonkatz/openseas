// Freefall's board: one part of its own, the shaft, which paints everything on one canvas from the skin's drawings.
// A rocker is a cradle and an arm drawn edge to edge, mirrored when its cradle is on the right, so the SDK's own
// painting of pieces is turned off. A drop is played a row at a time down the cells the rules say it fell through,
// and each rocker turns as the pod reaches it. A strip over the shaft holds each side's points in the leg, the
// quota and the legs done; the berths under it show what each pays this leg. Every drawing and every length is in
// skin.json, and every word is in words.json.
import { board, part, type Cell, type Frame, type Pen } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const LEGS = 5;
/** A rocker as the board shows it: the left of its two lanes, its row, which side its cradle is on, and whether a pod rests in it. */
interface Rocker { readonly lane: number; readonly row: number; cradle: 0 | 1; pod: number }
interface Shaft {
  rockers: Rocker[];
  /** What is falling, in the sheet's cells, and whose it is. */
  pods: { x: number; y: number; scale: number }[];
  side: number;
  leg: number;
  points: [number, number];
  /** Who reached the leg's quota first. */
  took: number | null;
  /** The lane in hand: under the mouse, or picked by the keys. */
  lane: number | null;
}

const write = (pen: Pen, frame: Frame, text: string, x: number, y: number, size: number, tone: string, align: "left" | "center" | "right" = "center"): void => {
  pen.save();
  pen.scale(0.01, 0.01);
  pen.font = `700 ${Math.round(size * 100)}px ${frame.face("mono")}`;
  pen.textAlign = align;
  pen.textBaseline = "middle";
  pen.fillStyle = frame.tone(tone);
  pen.fillText(text, x * 100, y * 100);
  pen.restore();
};

const shaft = part<Shaft>({
  name: "shaft",
  state: () => ({ rockers: [], pods: [], side: 0, leg: 0, points: [0, 0], took: null, lane: null }),
  arrange(sheet, ctx) {
    // The strip, the row a pod is let go from, the shaft, and the berths at its foot.
    const field = sheet.field({ y: 2, pieces: false });
    const [width, rows] = [field.width, field.height];
    sheet.size(width, rows + 3);
    const list = (id: string): readonly number[] => (ctx.settings[id] as readonly number[] | undefined) ?? [];
    sheet.canvas("shaft", {
      x: 0,
      y: 0,
      width,
      height: rows + 3,
      paint(pen, frame) {
        const s = ctx.state;
        const leg = Math.min(s.leg, LEGS - 1);
        const entry = Number(ctx.settings.entry ?? width);
        const lo = (width - entry) / 2;
        pen.fillStyle = frame.tone("ground");
        pen.fillRect(0, 1, width, rows + 2);

        // The strip: the player's points in the leg on the left, the rival's on the right under a ringed pod, the quota between them over a pip for each leg.
        frame.draw(pen, "pod", { x: 0.4, y: 0.42, size: 0.5 });
        write(pen, frame, String(s.points[0]), 0.75, 0.44, 0.42, "cream", "left");
        frame.draw(pen, "pod", { x: width - 0.4, y: 0.42, size: 0.5, tone: "rose" });
        pen.lineWidth = 0.04;
        pen.strokeStyle = frame.tone("rose");
        pen.beginPath();
        pen.arc(width - 0.4, 0.42, 0.3, 0, Math.PI * 2);
        pen.stroke();
        write(pen, frame, String(s.points[1]), width - 0.82, 0.44, 0.42, "rose", "right");
        if (s.leg < LEGS) write(pen, frame, String(list("quotas")[leg] ?? ""), width / 2, 0.36, 0.34, "dim");
        for (let i = 0; i < LEGS; i++) {
          const x = width / 2 + (i - (LEGS - 1) / 2) * 0.26;
          pen.beginPath();
          pen.arc(x, 0.78, 0.07, 0, Math.PI * 2);
          if (i < s.leg) {
            pen.fillStyle = frame.tone("cream");
            pen.fill();
          } else {
            pen.strokeStyle = frame.tone(i === s.leg ? "cream" : "dim");
            pen.stroke();
          }
        }

        // The lanes a pod is dropped down, each under a dot. The one in hand wears a chevron.
        for (let l = lo; l < lo + entry; l++) {
          if (s.lane === l && s.pods.length === 0) {
            pen.strokeStyle = frame.tone("amber");
            pen.lineWidth = 0.08;
            pen.lineJoin = pen.lineCap = "round";
            pen.beginPath();
            pen.moveTo(l + 0.3, 1.36);
            pen.lineTo(l + 0.5, 1.6);
            pen.lineTo(l + 0.7, 1.36);
            pen.stroke();
          } else {
            pen.fillStyle = frame.tone("dim");
            pen.beginPath();
            pen.arc(l + 0.5, 1.5, 0.07, 0, Math.PI * 2);
            pen.fill();
          }
        }

        // The rockers. A drawing has its cradle on the left, so one with its cradle on the right is mirrored.
        for (const k of s.rockers) {
          const flip = k.cradle === 1;
          const y = 2 + k.row + 0.5;
          const cup = k.lane + k.cradle + 0.5;
          frame.draw(pen, "cradle", { x: cup, y, flip });
          frame.draw(pen, "arm", { x: k.lane + 1 - k.cradle + 0.5, y, flip });
          if (k.pod > 0) frame.draw(pen, "pod", { x: cup + (flip ? 1 : -1) / 12, y: y - 0.12, size: 0.56 });
        }

        // The line a fall ends on, and under it each lane's berth with what it pays this leg, from the middle lane outward.
        pen.strokeStyle = frame.tone("line");
        pen.lineWidth = 0.03;
        pen.beginPath();
        pen.moveTo(0, rows + 2);
        pen.lineTo(width, rows + 2);
        pen.stroke();
        const half = width / 2;
        const values = list(`berths${leg + 1}`);
        for (let l = 0; l < width; l++) {
          frame.draw(pen, "berth", { x: l + 0.5, y: rows + 2.5 });
          write(pen, frame, String(values[l < half ? half - 1 - l : l - half] ?? 0), l + 0.5, rows + 2.52, 0.36, "cream");
        }

        // What is falling: the rival's in a ring.
        for (const p of s.pods) {
          frame.draw(pen, "pod", { x: p.x, y: p.y, size: 0.7 * p.scale, ...(s.side === 1 ? { tone: "rose" } : {}) });
          if (s.side !== 1 || p.scale < 1) continue;
          pen.strokeStyle = frame.tone("rose");
          pen.lineWidth = 0.04;
          pen.beginPath();
          pen.arc(p.x, p.y, 0.42, 0, Math.PI * 2);
          pen.stroke();
        }
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const rows = ctx.scene.field?.height ?? 0;
    /** Shows a row's rockers as the round now holds them. */
    const settle = (row: number): void => {
      for (const k of s.rockers) {
        if (k.row !== row) continue;
        const left = ctx.at({ x: k.lane, y: k.row });
        const right = ctx.at({ x: k.lane + 1, y: k.row });
        k.cradle = left?.piece === "cradle" ? 0 : 1;
        k.pod = Number((k.cradle === 0 ? left : right)?.state ?? 0);
      }
    };
    switch (event.event) {
      case "deal": {
        // A rocker is dealt as a cradle and then its arm.
        const places = event.changes.flatMap((c) => (c.change === "arrive" ? [c.at] : []));
        s.rockers = [];
        for (let i = 0; i + 1 < places.length; i += 2) s.rockers.push({ lane: Math.min(places[i]!.x, places[i + 1]!.x), row: places[i]!.y, cradle: 0, pod: 0 });
        for (let row = 0; row < rows; row++) settle(row);
        s.pods = [];
        s.leg = 0;
        s.points = [0, 0];
        s.took = null;
        return true;
      }
      case "drop": {
        const path = event.fields.path as readonly Cell[];
        const lane = event.fields.lane as number;
        let shown = -1;
        // The pod is let go a row over the shaft and falls a row at a time. A rocker turns as the fall is half through its row.
        playback.tween(
          (rows + 1) * ctx.length("row"),
          (t) => {
            const at = -1 + t * (rows + 1);
            const row = Math.min(rows - 1, Math.floor(at));
            const through = at - row;
            s.side = event.fields.side as number;
            for (; shown < (through >= 0.5 ? row : row - 1); ) settle(++shown);
            const cells = row < 0 ? [{ x: lane, y: -1 }] : path.filter((c) => c.y === row);
            s.pods = t >= 1 ? [] : cells.map((c) => ({ x: c.x + 0.5, y: 2 + c.y + through, scale: 1 }));
            if (t >= 1) for (; shown < rows - 1; ) settle(++shown);
          },
          "linear",
        );
        return true;
      }
      case "land": {
        const side = event.fields.side as number;
        const pods = event.fields.pods as number;
        const lane = event.fields.lane as number;
        s.points[side as 0 | 1] += event.fields.worth as number;
        // What lands shrinks into its berth.
        playback.tween(ctx.length("land"), (t) => {
          s.side = side;
          // Landings of one drop play together, each in its own lane.
          s.pods = [...s.pods.filter((p) => p.x !== lane + 0.5), ...(t >= 1 ? [] : [{ x: lane + 0.5, y: 2 + rows + 0.3 * t, scale: 1 - 0.6 * t }])];
        });
        if (side === 0 && pods >= 2) playback.callout("callout.cluster", pods);
        return true;
      }
      case "quota":
        s.took ??= event.fields.side as number;
        return true;
      case "leg":
        if (s.took !== null) playback.callout(s.took === 0 ? "callout.leg_won" : "callout.leg_lost", 12);
        s.leg = (event.fields.leg as number) + 1;
        s.points = [0, 0];
        s.took = null;
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const width = ctx.scene.field?.width ?? 0;
    const entry = Number(ctx.settings.entry ?? width);
    const lo = (width - entry) / 2;
    const inLane = (x: number): boolean => x >= lo && x < lo + entry;
    switch (g.gesture) {
      case "point":
        // The keys walk the lane in hand along the entry lanes. A mouse picks the lane it is over.
        s.lane = g.by === "keys" ? Math.max(lo, Math.min(lo + entry - 1, g.at.x)) : inLane(g.at.x) ? g.at.x : null;
        return true;
      case "tap": {
        const lane = g.by === "keys" ? (s.lane ?? Math.max(lo, Math.min(lo + entry - 1, g.at.x))) : g.at.x;
        // A tap outside the entry lanes drops nothing.
        if (!inLane(lane)) return true;
        if (g.by !== "mouse") s.lane = lane;
        moves.make({ move: "drop", lane });
        return true;
      }
      case "leave":
        s.lane = null;
        return true;
      case "hold":
        // A press that rests is still a tap when it is let go.
        return false;
      default:
        return true;
    }
  },
});

export default board(document, [shaft]);
