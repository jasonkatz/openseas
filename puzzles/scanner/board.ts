// Scanner's board: one part of its own, the scope. Fog is a plate on each cell the numbers have not proven empty, and
// a proven cell is bare ground with a dot: the board works that out from what stands on it, as a player does. A ping
// is its number, written in the theme's type over a tick for each step. A strip over the sector counts the pings the
// sector still allows and the contacts still hidden. A tap pings, a press held on a cell locks it, and a tap on a
// number lights the ring it speaks of. Every drawing and every length is in skin.json, and every word is in words.json.
import { board, part, type Cell } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

const same = (a: Cell | null, b: Cell): boolean => a !== null && a.x === b.x && a.y === b.y;
const steps = (a: Cell, b: Cell): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

interface Scope {
  /** The pings the sector allows, those spent, its contacts and those known. */
  par: number;
  spent: number;
  contacts: number;
  known: number;
  /** The ping whose ring is lit, and the cell a finger rests on. */
  lit: Cell | null;
  aim: Cell | null;
}

const scope = part<Scope>({
  name: "scope",
  state: () => ({ par: 0, spent: 0, contacts: 0, known: 0, lit: null, aim: null }),
  arrange(sheet, ctx) {
    const field = sheet.field({ y: 1 });
    sheet.size(field.width, field.height + 1);
    const pings = (): { at: Cell; distance: number }[] => ctx.scene.pieces.flatMap((p) => (p.piece === "ping" && p.at && !p.leaving ? [{ at: p.at, distance: p.state as number }] : []));
    /** Whether the numbers prove a cell empty: it was pinged or wrongly locked, or it is nearer a ping than its number. */
    const clear = (at: Cell, heard: readonly { at: Cell; distance: number }[]): boolean => ctx.terrain(at) === "miss" || heard.some((p) => steps(p.at, at) < p.distance);

    // The strip: a pip for each ping the sector allows, filled while it is left, and a bracket for each contact, filled once it is known.
    sheet.canvas("strip", {
      x: 0,
      y: 0,
      width: field.width,
      height: 1,
      paint(pen, frame) {
        const s = ctx.state;
        const over = Math.max(0, s.spent - s.par);
        pen.lineWidth = 0.05;
        for (let i = 0; i < s.par + over; i++) {
          const x = 0.34 + i * 0.3;
          if (x > frame.width / 2 + 0.6) break;
          pen.beginPath();
          pen.moveTo(x, 0.36);
          pen.lineTo(x + 0.13, 0.5);
          pen.lineTo(x, 0.64);
          pen.lineTo(x - 0.13, 0.5);
          pen.closePath();
          if (i >= s.par) {
            // A ping past the allowance: a struck pip.
            pen.strokeStyle = frame.tone("danger");
            pen.stroke();
            pen.beginPath();
            pen.moveTo(x - 0.13, 0.64);
            pen.lineTo(x + 0.13, 0.36);
            pen.stroke();
          } else if (i < s.par - s.spent) {
            pen.fillStyle = frame.tone("cream");
            pen.fill();
          } else {
            pen.strokeStyle = frame.tone("dim");
            pen.stroke();
          }
        }
        for (let i = 0; i < s.contacts; i++) {
          const x = frame.width - 0.36 - i * 0.36;
          pen.strokeStyle = frame.tone(i < s.contacts - s.known ? "dim" : "cream");
          pen.strokeRect(x - 0.12, 0.38, 0.24, 0.24);
          if (i >= s.contacts - s.known) {
            pen.fillStyle = frame.tone("cream");
            pen.fillRect(x - 0.06, 0.44, 0.12, 0.12);
          }
        }
      },
    });

    // The ground and the fog, under everything.
    sheet.canvas("fog", {
      under: true,
      paint(pen, frame) {
        pen.fillStyle = frame.tone("ground");
        pen.fillRect(0, 0, frame.width, frame.height);
        const heard = pings();
        for (let y = 0; y < field.height; y++)
          for (let x = 0; x < field.width; x++) {
            const at = { x, y };
            const here = ctx.at(at);
            if (here && !here.leaving) continue;
            pen.beginPath();
            if (clear(at, heard)) {
              // Proven empty: bare ground and a dot, where a ping is safe.
              if (ctx.terrain(at) === "miss") continue;
              pen.fillStyle = frame.tone("dim");
              pen.arc(x + 0.5, y + 0.5, 0.06, 0, Math.PI * 2);
            } else {
              pen.fillStyle = frame.tone("raised");
              pen.roundRect(x + 0.08, y + 0.08, 0.84, 0.84, 0.12);
            }
            pen.fill();
          }
      },
    });

    // Each ping's number, over its ticks.
    sheet.canvas("numbers", {
      paint(pen, frame) {
        pen.save();
        pen.scale(0.01, 0.01);
        pen.font = `700 52px ${frame.face("mono")}`;
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        pen.fillStyle = frame.tone("cream");
        for (const p of ctx.scene.pieces) {
          if (p.piece !== "ping" || p.leaving) continue;
          pen.globalAlpha = Math.max(0, Math.min(1, p.alpha));
          pen.fillText(String(p.state), (p.x - field.x) * 100, (p.y - field.y - 0.08) * 100);
        }
        pen.restore();
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const at = event.fields.at as Cell | undefined;
    const field = ctx.scene.field;
    /** The cells a number speaks of: every cell that many steps away. */
    const ring = (from: Cell, distance: number): Cell[] => {
      const out: Cell[] = [];
      for (let y = 0; y < (field?.height ?? 0); y++) for (let x = 0; x < (field?.width ?? 0); x++) if (steps(from, { x, y }) === distance) out.push({ x, y });
      return out;
    };
    const unlit = (): void => {
      s.lit = s.aim = null;
      ctx.mark("lit", null);
      ctx.mark("ring", null);
      ctx.mark("aim", null);
    };
    switch (event.event) {
      case "sector":
        s.contacts = event.fields.contacts as number;
        s.par = Number(ctx.settings.parBase ?? 0) + Number(ctx.settings.parPerContact ?? 0) * s.contacts;
        s.spent = s.known = 0;
        unlit();
        playback.changes();
        return true;
      case "ping":
        s.spent++;
        unlit();
        playback.changes();
        // The ping goes out: the ring it heard a contact on is washed.
        playback.mark({ shape: "wash", places: ring(at!, event.fields.distance as number), tone: "cream", alpha: 0.14 });
        playback.mark({ shape: "ring", places: [at!], tone: "cream" });
        return true;
      case "resound":
        playback.changes();
        playback.mark({ shape: "ring", places: [at!], tone: "cream", alpha: 0.6 });
        return true;
      case "find":
        s.known++;
        unlit();
        playback.changes();
        playback.mark({ shape: "ring", places: [at!], tone: "amber" });
        return true;
      case "spook":
        s.spent++;
        s.known++;
        unlit();
        playback.changes();
        playback.mark({ shape: "ring", places: [at!], tone: "danger" });
        playback.callout("callout.spooked", 1);
        return true;
      case "wrong":
        unlit();
        playback.changes();
        playback.mark({ shape: "ring", places: [at!], tone: "danger" });
        playback.callout("callout.miss", 1);
        return true;
      case "clean":
      case "cleared":
        // The cleared sector is held a moment, so a tap meant for it never lands on the next.
        playback.callout(`callout.${event.event}`, event.event === "clean" ? 6 : 4);
        playback.wait(ctx.length("hold"));
        playback.changes();
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const field = ctx.scene.field;
    const light = (at: Cell | null): void => {
      s.lit = at;
      const distance = at ? (ctx.at(at)?.state as number) : 0;
      const heard = ctx.scene.pieces.flatMap((p) => (p.piece === "ping" && p.at && !p.leaving ? [{ at: p.at, distance: p.state as number }] : []));
      const could: Cell[] = [];
      // Where the contact it hears can still be: its ring, less what stands known and what the numbers prove empty.
      if (at)
        for (let y = 0; y < (field?.height ?? 0); y++)
          for (let x = 0; x < (field?.width ?? 0); x++) {
            const c = { x, y };
            if (steps(at, c) === distance && !ctx.at(c) && ctx.terrain(c) !== "miss" && !heard.some((p) => steps(p.at, c) < p.distance)) could.push(c);
          }
      ctx.mark("lit", at ? { shape: "ring", places: [at], tone: "amber" } : null);
      ctx.mark("ring", could.length > 0 ? { shape: "ring", places: could, tone: "amber", alpha: 0.75, dash: true } : null);
    };
    const aim = (at: Cell | null): void => {
      s.aim = at;
      ctx.mark("aim", at ? { shape: "ring", places: [at], tone: "amber", alpha: 0.6 } : null);
    };
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        // A finger resting on a cell is on its way to a lock.
        else if (g.by === "touch") aim(g.at);
        return true;
      case "tap":
        aim(null);
        if (ctx.at(g.at)?.piece === "ping") light(same(s.lit, g.at) ? null : g.at);
        else moves.make({ move: "ping", at: g.at });
        return true;
      case "hold":
        aim(null);
        moves.make({ move: "lock", at: g.at });
        return true;
      case "cancel":
        aim(null);
        light(null);
        return true;
      case "leave":
        aim(null);
        return true;
      default:
        // A press that slid off its cell means neither a ping nor a lock.
        aim(null);
        return true;
    }
  },

  rest(time, ctx) {
    // The host's hint breathes: amber where a lock is proven, cream where a ping is safe.
    const at = ctx.hinted?.[0];
    if (!at) return;
    const heard = ctx.scene.pieces.flatMap((p) => (p.piece === "ping" && p.at ? [{ at: p.at, distance: p.state as number }] : []));
    const safe = heard.some((p) => steps(p.at, at) < p.distance);
    ctx.mark("hint", { shape: "ring", places: [at], tone: safe ? "cream" : "amber", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

export default board(document, [scope]);
