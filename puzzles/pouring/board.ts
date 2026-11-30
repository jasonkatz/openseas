// Pouring's board: one part of its own, the bar. A drink is a glass and a brew, thirty-six looks from twelve
// drawings, so the board paints every piece itself from the skin: the glass in its brew's colour with the brew's
// mark cut out of it. The player's hand is a zone under the bar, filled from what the rules say is dealt. A drink
// is picked by a tap and poured by a tap on a square, or carried there in one drag, and a dot marks every square
// the picked drink suits: the board asks the rules, and never works a suit out. Every drawing and every length is in
// skin.json, and every word is in words.json.
import { board, part, type Cell, type Frame, type Pen } from "@openseas/board";
import document from "./puzzle.json" with { type: "json" };

/** A piece in the hand: a drink (0), ice (1) or a rag (2), and the turns it has waited. */
interface Held { readonly kind: number; readonly glass: number; readonly brew: number; age: number }
interface Bar {
  hand: (Held | null)[];
  /** The slot in hand. There is always one. */
  picked: number;
  turns: number;
  drunk: number;
  /** The squares a drink has rung, as `x,y`. */
  rung: Set<string>;
  /** The squares the picked piece may go on, and whether they must be asked for again. */
  suits: Cell[];
  stale: boolean;
}
/** A drink on the bar holds its glass and its brew in one number. */
const BREWS = 6;
const HAND = "hand";

const bar = part<Bar>({
  name: "bar",
  state: () => ({ hand: [], picked: 0, turns: 0, drunk: 0, rung: new Set(), suits: [], stale: true }),
  arrange(sheet, ctx) {
    // A strip, the bar, and the hand under it.
    const field = sheet.field({ y: 1, pieces: false });
    const size = field.width;
    const offer = Number(ctx.settings.offer ?? 2);
    const left = (size - offer) / 2;
    sheet.size(size, field.height + 2.2);
    sheet.zone(HAND, { x: left, y: field.height + 1.1, spots: offer });
    const tint = (brew: number): string => ctx.skin.pieces[`brew-${brew}`]?.tint ?? "cream";
    /** A drink is its glass in its brew's colour, with the brew's mark cut out of it. */
    const drink = (pen: Pen, frame: Frame, glass: number, brew: number, at: { x: number; y: number; size: number; alpha?: number }): void => {
      frame.draw(pen, `glass-${glass}`, { ...at, tone: tint(brew) });
      frame.draw(pen, `brew-${brew}`, { ...at, tone: "ground" });
    };
    sheet.canvas("bar", {
      x: 0,
      y: 0,
      width: size,
      height: field.height + 2.2,
      paint(pen, frame) {
        const s = ctx.state;
        pen.fillStyle = frame.tone("ground");
        pen.fillRect(0, 1, size, field.height);

        // The strip: the turns left before last call, and a pip for each drink that would put the player out cold, filled for each downed.
        pen.save();
        pen.scale(0.01, 0.01);
        pen.font = `700 44px ${frame.face("mono")}`;
        pen.textAlign = "left";
        pen.textBaseline = "middle";
        pen.fillStyle = frame.tone("cream");
        pen.fillText(String(Math.max(0, Number(ctx.settings.lastCall ?? 0) - s.turns)), 30, 52);
        pen.restore();
        const most = Number(ctx.settings.tolerance ?? 0);
        pen.lineWidth = 0.05;
        for (let i = 0; i < most; i++) {
          pen.beginPath();
          pen.arc(size - 0.4 - (most - 1 - i) * 0.36, 0.5, 0.12, 0, Math.PI * 2);
          if (i < s.drunk) {
            pen.fillStyle = frame.tone("amber");
            pen.fill();
          } else {
            pen.strokeStyle = frame.tone("dim");
            pen.stroke();
          }
        }

        // The bar: a ring left on each square a drink has stood on, and a dot on each square the picked piece suits.
        pen.lineWidth = 0.03;
        pen.strokeStyle = frame.tone("line");
        for (const key of s.rung) {
          const [x, y] = key.split(",").map(Number) as [number, number];
          pen.beginPath();
          pen.arc(x + 0.5, 1 + y + 0.5, 0.3, 0, Math.PI * 2);
          pen.stroke();
        }
        const wipes = s.hand[s.picked]?.kind === 2;
        for (const c of s.suits) {
          pen.beginPath();
          if (wipes) {
            // A rag goes on a drink: each it can wipe is circled.
            pen.strokeStyle = frame.tone("cream");
            pen.lineWidth = 0.04;
            pen.arc(c.x + 0.5, 1 + c.y + 0.5, 0.46, 0, Math.PI * 2);
            pen.stroke();
          } else {
            pen.fillStyle = frame.tone("cream");
            pen.arc(c.x + 0.5, 1 + c.y + 0.5, 0.07, 0, Math.PI * 2);
            pen.fill();
          }
        }
        for (const p of ctx.scene.pieces) {
          const at = { x: p.x, y: p.y, size: 0.84 * p.scale, alpha: p.alpha };
          if (p.piece === "ice") frame.draw(pen, "ice", at);
          else drink(pen, frame, Math.floor((p.state as number) / BREWS), (p.state as number) % BREWS, at);
        }

        // The hand: each slot's piece over a pip for each turn it has waited, and the picked slot framed.
        const most2 = Number(ctx.settings.ageMax ?? 0);
        s.hand.forEach((h, i) => {
          const [x, y] = [left + i + 0.5, field.height + 1.6];
          if (h) {
            const at = { x, y: y - 0.06, size: 0.74 };
            if (h.kind === 1) frame.draw(pen, "ice", at);
            else if (h.kind === 2) frame.draw(pen, "rag", at);
            else drink(pen, frame, h.glass, h.brew, at);
            pen.fillStyle = frame.tone("cream");
            for (let a = 0; a < Math.min(h.age, most2); a++) {
              pen.beginPath();
              pen.arc(x + (a - (Math.min(h.age, most2) - 1) / 2) * 0.14, y + 0.4, 0.04, 0, Math.PI * 2);
              pen.fill();
            }
          }
          if (i !== s.picked) return;
          pen.strokeStyle = frame.tone("amber");
          pen.lineWidth = 0.06;
          pen.beginPath();
          pen.roundRect(x - 0.45, y - 0.5, 0.9, 1, 0.16);
          pen.stroke();
        });
      },
    });
  },

  play(event, playback, ctx) {
    const s = ctx.state;
    const mine = (event.fields.seat ?? 0) === 0;
    const at = event.fields.at as Cell | undefined;
    switch (event.event) {
      case "deal":
        s.hand = [];
        s.rung = new Set();
        s.turns = s.drunk = s.picked = 0;
        return true;
      case "hand": {
        const slot = event.fields.slot as number;
        const turns = event.fields.turns as number;
        // The rest of the hand has waited a turn.
        if (turns > 0) for (const h of s.hand) if (h) h.age++;
        s.hand[slot] = { kind: event.fields.kind as number, glass: event.fields.glass as number, brew: event.fields.brew as number, age: 0 };
        s.turns = turns;
        s.drunk = event.fields.drunk as number;
        s.stale = true;
        return true;
      }
      case "pour":
        playback.changes({ arrive: ctx.length("pour") });
        // The player's pour is ringed in amber, a rival's in rose with a dash.
        playback.mark({ shape: "ring", places: [at!], tone: mine ? "amber" : "rose", dash: !mine });
        s.stale = true;
        return true;
      case "ring":
        s.rung.add(`${at!.x},${at!.y}`);
        return true;
      case "serve": {
        const taken = event.changes.flatMap((c) => (c.change === "leave" ? [c.at] : []));
        playback.changes({ leave: ctx.length("serve") });
        playback.mark({ shape: "wash", places: taken, tone: mine ? "amber" : "rose", alpha: 0.18 });
        if (mine) playback.callout(event.fields.clean === true ? "callout.clean" : "callout.served", 2 * (event.fields.lines as number));
        s.stale = true;
        return true;
      }
      case "wipe":
        playback.changes();
        playback.mark({ shape: "ring", places: [at!], tone: mine ? "amber" : "rose", dash: !mine });
        s.stale = true;
        return true;
      case "drink":
        if (mine && event.fields.out === true) playback.callout("callout.out_cold", 3);
        return true;
      default:
        return;
    }
  },

  touch(g, moves, ctx) {
    const s = ctx.state;
    const pick = (slot: number): void => {
      s.picked = slot;
      s.stale = true;
    };
    const pour = (slot: number, at: Cell): void => moves.make({ move: "pour", slot, at });
    switch (g.gesture) {
      case "point":
        if (g.by === "keys") ctx.mark("cursor", { shape: "ring", places: [g.at], tone: "cream" });
        return true;
      case "tap":
        pour(s.picked, g.at);
        return true;
      case "carry":
        if (g.zone !== HAND) return false;
        pick(g.spot);
        pour(g.spot, g.to);
        return true;
      case "pick":
        if (g.zone !== HAND) return false;
        // A tap on the picked slot downs it. A tap on another picks that one.
        if (g.spot === s.picked) moves.make({ move: "drink", slot: g.spot });
        else pick(g.spot);
        return true;
      case "hold":
        // By the keys, Shift with Enter downs the drink in hand. A press that rests on a square is still a tap.
        if (g.by !== "keys") return false;
        moves.make({ move: "drink", slot: s.picked });
        return true;
      case "swipe":
        // The down arrow past the bar's foot picks the next slot.
        if (g.by === "keys" && g.direction === "down") pick((s.picked + 1) % Math.max(1, s.hand.length));
        return true;
      default:
        return true;
    }
  },

  rest(time, ctx, moves) {
    const s = ctx.state;
    const field = ctx.scene.field;
    if (s.stale && field) {
      // Which squares the picked piece suits is the rules' to say: each is asked.
      s.stale = false;
      s.suits = [];
      if (s.hand[s.picked])
        for (let y = 0; y < field.height; y++) for (let x = 0; x < field.width; x++) if (moves.preview({ move: "pour", slot: s.picked, at: { x, y } }) !== null) s.suits.push({ x, y });
    }
    if (ctx.hinted) ctx.mark("hint", { shape: "ring", places: ctx.hinted, tone: "cream", alpha: 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.006)) });
  },
});

export default board(document, [bar]);
