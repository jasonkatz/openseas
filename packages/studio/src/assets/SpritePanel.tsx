import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { EnginePuzzleId } from "@openseas/engine";
import { SHIPPED_PIECES, drawingProblems, t } from "@openseas/boards";
import { PALETTE, type Token } from "@openseas/boards/look";
import { DrawingSchema, type Drawing, type Layer, type LayerKind } from "@openseas/protocol";
import { useFrame } from "../frame/RoundFrame.jsx";
import { Tool } from "../studio/icons.js";
import { useBodyHeight, useBox } from "../studio/useBox.js";
import { useWidePanel } from "../studio/wide.js";
import { ALIKE, NUMBER_FIELDS, dragged, extent, fresh, handles, mask, overlap, paintPreview, snap } from "./sprite.js";

/**
 * The Sprites mode (ADR 0065): every piece the puzzle's board draws, as the layers on the 24 unit
 * square that `boards/data/pieces/<puzzle>.json` holds, and an editor for one of them. A change is
 * part of the draft, as a number is: the board draws it at once, a link carries it, and Save writes
 * it into the pieces file. The checks beside it are the brand book's (docs/BRAND.md section 3), as
 * notes: the owner decides.
 */

const KINDS: readonly LayerKind[] = ["rect", "disc", "poly", "bar", "arc", "path"];
const STAGE = 288;
/** Designed, as a sidebar, the stage stands still over the list (ADR 0169): smaller, so the list keeps its room. */
const PINNED_STAGE = 208;
/** The stage in a panel opened wide (ADR 0068): a piece large enough to place a handle by eye, as large as the room allows up to this. */
const WIDE_STAGE = 560;
const isToken = (v: unknown): v is Token => typeof v === "string" && v in PALETTE;
const tintOf = (d: Drawing): Token => (isToken(d.tint) ? d.tint : "cream");

/** A drawing painted into a canvas of its own, redrawn whenever it changes. */
function Picture({ drawing, px, color, fit = 1, testId }: { drawing: Drawing; px: number; color: Token; fit?: number; testId?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(px * dpr);
    canvas.height = Math.round(px * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, px, px);
    paintPreview(ctx, drawing, px, color, fit);
  }, [drawing, px, color, fit]);
  return <canvas ref={ref} style={{ width: px, height: px }} aria-hidden="true" data-testid={testId} />;
}

/** A layer's kind as a mark, where the design canvas draws one. */
const KIND_MARK: Readonly<Record<LayerKind, ReactNode>> = {
  rect: <path d="M5 6h14v12H5z" />,
  disc: <path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" />,
  poly: <path d="M12 3l8 6-3 10H7L4 9z" />,
  bar: <path d="M5 19L19 5" />,
  arc: <path d="M4 17a8 8 0 0 1 16 0" />,
  path: <path d="M3 16c4-9 6 3 10-3s4-5 8-4" />,
};
function KindMark({ kind, size = 14 }: { kind: LayerKind; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {KIND_MARK[kind]}
    </svg>
  );
}
const TickMark = () => (
  <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** Two names for one kind's variants (`sign-disc`, `sign-disc-hollow`): not held to looking unlike each other. */
const variants = (a: string, b: string): boolean => a.startsWith(`${b}-`) || b.startsWith(`${a}-`);

/** The pairs of drawings that look alike with their colour taken away, by name. */
export function lookAlike(drawings: ReadonlyArray<readonly [string, Drawing]>): [string, string][] {
  const masks = drawings.filter(([, d]) => !d.detail).map(([n, d]) => [n, mask(d)] as const);
  const out: [string, string][] = [];
  for (let i = 0; i < masks.length; i++) for (let k = i + 1; k < masks.length; k++) if (!variants(masks[i]![0], masks[k]![0]) && overlap(masks[i]![1], masks[k]![1]) >= ALIKE) out.push([masks[i]![0], masks[k]![0]]);
  return out;
}

export function SpritePanel({ puzzle, focus, onFocus }: { puzzle: EnginePuzzleId; focus: string | null; onFocus(name: string): void }) {
  const { look, setPiece } = useFrame();
  const shipped = SHIPPED_PIECES[puzzle];
  return <PiecesPanel id={puzzle} shipped={shipped} drawn={look.pieces} focus={focus} onFocus={onFocus} onChange={setPiece} />;
}

export interface PiecesPanelProps {
  /** Whose pieces these are: a puzzle's or a project's id. */
  readonly id: string;
  /** Every piece as it was before any change here, by its name: what Reset restores. */
  readonly shipped: Readonly<Record<string, Drawing>>;
  /** The pieces redrawn here, over those. */
  readonly drawn: Readonly<Record<string, Drawing>>;
  readonly focus: string | null;
  onFocus(name: string): void;
  /** A piece redrawn, or reset to what it was (null). */
  onChange(name: string, drawing: Drawing | null): void;
  /** Laid out as the studio's design canvas draws Drawings (ADR 0163): the project page's. The older page's is as it was. */
  readonly designed?: boolean;
}

/**
 * The pieces and the editor for one of them. It reads and writes through its props, so a draft's pieces
 * (ADR 0065) and a project's skin's (ADR 0136) are drawn with the same tools.
 */
export function PiecesPanel({ id, shipped, drawn, focus, onFocus, onChange, designed = false }: PiecesPanelProps) {
  const names = Object.keys(shipped);
  const [mono, setMono] = useState(false);
  const name = focus && focus in shipped ? focus : (names[0] ?? null);
  const current = (n: string): Drawing => drawn[n] ?? shipped[n]!;

  const alike = useMemo(() => (designed ? lookAlike(names.map((n) => [n, drawn[n] ?? shipped[n]!] as const)) : []), [designed, shipped, drawn]);
  const grid = (
    <div className="sprite-grid" role="listbox" aria-label={t("studio.sprites.pieces", { count: names.length })}>
      {names.map((n) => {
        const d = current(n);
        return (
          <button key={n} type="button" role="option" aria-selected={n === name} className="sprite-tile" title={n} onClick={() => onFocus(n)} data-testid={`piece-${n}`}>
            <Picture drawing={d} px={40} color={mono ? "cream" : tintOf(d)} fit={20 / 24} />
            <span className="sprite-tile-name mono">{n}</span>
            {n in drawn && <i className="rail-dot" data-testid={`piece-dot-${n}`} />}
          </button>
        );
      })}
    </div>
  );
  const piecesSec = designed ? (
    <section className="panel-sec sprite-pieces is-designed">
      <h3 className="ch-h">
        {t("workspace.drawings.kinds")}
        <span className="ch-n">{names.length}</span>
      </h3>
      <p className="ch-says">{t("workspace.drawings.kinds_says")}</p>
      {grid}
      <div className="sprite-plain" data-testid="sprites-plain">
        <label className="switch-label" title={t("studio.sprites.mono_hint")}>
          {t("workspace.drawings.plain")}
          <input type="checkbox" role="switch" className="switch" checked={mono} onChange={(e) => setMono(e.target.checked)} data-testid="sprites-mono" />
        </label>
        <span className={alike.length > 0 ? "is-owed" : "is-ok"} data-testid="sprites-apart" data-alike={alike.length}>
          {alike.length === 0 ? t("workspace.drawings.apart") : t("workspace.drawings.alike", { a: alike[0]![0], b: alike[0]![1] })}
        </span>
        <div className="sprite-strip">
          {names.map((n) => (
            <Picture key={n} drawing={current(n)} px={18} color="cream" fit={20 / 24} />
          ))}
        </div>
      </div>
    </section>
  ) : (
    <section className="panel-sec sprite-pieces">
      <div className="sprite-head">
        <h3 className="panel-cap">{t("studio.sprites.pieces", { count: names.length })}</h3>
        <label className="switch-label" title={t("studio.sprites.mono_hint")}>
          {t("studio.sprites.mono")}
          <input type="checkbox" role="switch" className="switch" checked={mono} onChange={(e) => setMono(e.target.checked)} data-testid="sprites-mono" />
        </label>
      </div>
      {grid}
    </section>
  );
  if (!name) return <p className="panel-empty">{t("studio.sprites.none")}</p>;
  return (
    <div className={`sprites${designed ? " is-designed" : ""}`} data-testid="sprites">
      <SpriteEditor key={name} designed={designed} pieces={piecesSec} puzzle={id} name={name} drawing={current(name)} shipped={shipped[name]!} others={names.filter((n) => n !== name).map((n) => [n, current(n)] as const)} onChange={(d) => onChange(name, d)} />
    </div>
  );
}

function SpriteEditor({ puzzle, name, drawing, shipped, others, pieces, onChange, designed }: { designed: boolean; puzzle: string; name: string; drawing: Drawing; shipped: Drawing; others: ReadonlyArray<readonly [string, Drawing]>; pieces: ReactNode; onChange(d: Drawing | null): void }) {
  const wide = useWidePanel();
  const room = useRef<HTMLElement>(null);
  const box = useBox(room, wide);
  // Wide, the editor is pinned in the panel's view, as tall as it, while the column beside it scrolls;
  // the stage takes the editor's width and leaves its height for the tools over and under it.
  const bodyH = useBodyHeight(room, wide);
  const fit = Math.floor(Math.min(WIDE_STAGE, box.width - 32, bodyH - 150));
  const stage = wide && box.width > 0 && bodyH > 0 ? Math.max(STAGE, fit) : designed ? PINNED_STAGE : STAGE;
  const [sel, setSel] = useState(0);
  // What the stage shows while a handle is held: the draft is written when it is let go.
  const [held, setHeld] = useState<Drawing | null>(null);
  const [past, setPast] = useState<Drawing[]>([]);
  const [fine, setFine] = useState(false);
  const shown = held ?? drawing;
  const layer = shown.layers[Math.min(sel, shown.layers.length - 1)];
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; start: Layer; ox: number; oy: number } | null>(null);
  const changed = JSON.stringify(drawing) !== JSON.stringify(shipped);
  const color = tintOf(drawing);

  const commit = (next: Drawing): void => {
    const ok = DrawingSchema.safeParse(next);
    if (!ok.success) return;
    setPast((p) => [...p.slice(-49), drawing]);
    onChange(ok.data);
  };
  const setLayer = (i: number, next: Layer): void => commit({ ...drawing, layers: drawing.layers.map((l, k) => (k === i ? next : l)) });
  const undo = (): void => {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    onChange(last);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = svg.current!.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * 24, ((e.clientY - box.top) / box.height) * 24];
  };
  const step = (e: { altKey: boolean }): number => (e.altKey || fine ? 0.1 : 0.5);
  const down = (e: ReactPointerEvent, id: string): void => {
    if (!layer) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    const [x, y] = at(e);
    drag.current = { id, start: layer, ox: snap(x, step(e)), oy: snap(y, step(e)) };
  };
  const move = (e: ReactPointerEvent): void => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = at(e);
    const next = dragged(d.start, d.id, snap(x, step(e)), snap(y, step(e)), d.ox, d.oy);
    setHeld({ ...drawing, layers: drawing.layers.map((l, k) => (k === sel ? next : l)) });
  };
  const up = (): void => {
    if (!drag.current) return;
    drag.current = null;
    if (held) commit(held);
    setHeld(null);
  };

  // The checks: the layers' own, and what the raster shows.
  const notes = useMemo(() => {
    const out = drawingProblems(shown).map((p) => t(p.key, p.vars));
    if (!shown.detail) {
      const m = mask(shown);
      const box = extent(m);
      if (box && (box.x0 < 1.9 || box.y0 < 1.9 || box.x1 > 22.1 || box.y1 > 22.1)) out.push(t("studio.check.bounds"));
      let alike: [string, number] | null = null;
      for (const [other, d] of others) {
        if (d.detail || variants(name, other)) continue;
        const o = overlap(m, mask(d));
        if (o >= ALIKE && (!alike || o > alike[1])) alike = [other, o];
      }
      if (alike) out.push(t("studio.check.alike", { other: alike[0], percent: Math.round(alike[1] * 100) }));
    }
    return out;
  }, [shown, others, name]);

  const editSec = (
      <section ref={room} className="panel-sec sprite-edit" data-testid="sprite-editor">
        <div className="sprite-head">
          {designed ? (
            <div>
              <h3 className="mo-title mono">{name}</h3>
              <p className="ch-says">{t("workspace.drawings.drag")}</p>
            </div>
          ) : (
            <h3 className="panel-cap">
              <code className="mono">{name}</code>
            </h3>
          )}
          <div className="sprite-tools">
            <button type="button" className="btn btn-mini btn-sq tip" disabled={past.length === 0} onClick={undo} aria-label={t("studio.sprites.undo")} data-tip={t("studio.sprites.undo")} data-testid="sprite-undo">
              <Tool icon="undo" size={14} />
            </button>
            <button type="button" className="btn btn-mini btn-sq tip" disabled={!changed} onClick={() => onChange(null)} aria-label={t("studio.reset")} data-tip={t("studio.reset")} data-testid="sprite-reset">
              <Tool icon="reset" size={14} />
            </button>
          </div>
        </div>
        {shown.detail && <p className="panel-note small">{t("studio.sprites.detail")}</p>}
        <div className="sprite-stage" style={{ width: stage, height: stage }}>
          {/* The grid lies under the piece, the handles over it. */}
          <svg viewBox="0 0 24 24" width={stage} height={stage} className="sprite-over sprite-under" aria-hidden="true">
            {Array.from({ length: 23 }, (_, i) => (
              <g key={i} className={i % 6 === 5 ? "grid-major" : "grid-minor"}>
                <line x1={i + 1} y1={0} x2={i + 1} y2={24} />
                <line x1={0} y1={i + 1} x2={24} y2={i + 1} />
              </g>
            ))}
            {/* The 20 units a piece fills. */}
            <rect x={2} y={2} width={20} height={20} className="grid-frame" />
          </svg>
          <Picture drawing={shown} px={stage} color={color} />
          <svg ref={svg} viewBox="0 0 24 24" width={stage} height={stage} className="sprite-over" onPointerMove={move} onPointerUp={up} onPointerCancel={up} data-testid="sprite-stage" aria-label={t("studio.sprites.stage", { piece: name })}>
            {layer &&
              handles(layer).map((h) => (
                <circle key={h.id} cx={h.x} cy={h.y} r={h.body ? 0.85 : 0.65} className={h.body ? "handle handle-body" : "handle"} onPointerDown={(e) => down(e, h.id)} data-testid={`handle-${h.id}`} />
              ))}
          </svg>
        </div>
        <div className="sprite-previews">
          {designed ? (
            <>
              <figure className="sprite-shot">
                <Picture drawing={shown} px={24} color={color} fit={20 / 24} />
                <figcaption>{t("workspace.drawings.px", { n: "24" })}</figcaption>
              </figure>
              <figure className="sprite-shot">
                <Picture drawing={shown} px={48} color={color} fit={20 / 24} />
                <figcaption>{t("workspace.drawings.px", { n: "48" })}</figcaption>
              </figure>
              <figure className="sprite-shot">
                <Picture drawing={shown} px={48} color="cream" fit={20 / 24} />
                <figcaption>{t("workspace.drawings.no_colour")}</figcaption>
              </figure>
            </>
          ) : (
            <>
              <Picture drawing={shown} px={24} color={color} fit={20 / 24} />
              <Picture drawing={shown} px={48} color={color} fit={20 / 24} />
              <Picture drawing={shown} px={48} color="cream" fit={20 / 24} />
            </>
          )}
          <label className="switch-label small" title={t("studio.sprites.fine_hint")}>
            {t("studio.sprites.fine")}
            <input type="checkbox" role="switch" className="switch" checked={fine} onChange={(e) => setFine(e.target.checked)} />
          </label>
        </div>
        {designed && notes.length === 0 && !shown.detail && (
          <ul className="sprite-checks" data-testid="sprite-ok">
            <li>
              <TickMark />
              {t("workspace.drawings.ok_frame")}
            </li>
            <li>
              <TickMark />
              {t("workspace.drawings.ok_unlike")}
            </li>
          </ul>
        )}
        {notes.length > 0 && (
          <ul className={designed ? "sprite-checks is-owed" : "sprite-notes"} data-testid="sprite-notes">
            {notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        )}
      </section>
  );
  const layersSec = (
      <section className="panel-sec sprite-layers">
        {designed ? (
          <>
            <h3 className="ch-h">
              {t("workspace.drawings.layers")}
              <span className="ch-n">{shown.layers.length}</span>
            </h3>
            <p className="ch-says">{t("workspace.drawings.layers_says")}</p>
          </>
        ) : (
          <h3 className="panel-cap">{t("studio.sprites.layers", { count: shown.layers.length })}</h3>
        )}
        <ol className="layers" data-testid="layers">
          {shown.layers.map((l, i) => (
            <li key={i} className={i === sel ? "is-selected" : ""} data-testid={`layer-${i}`}>
              <button type="button" className="layer-pick" onClick={() => setSel(i)} aria-pressed={i === sel}>
                {designed && <KindMark kind={l.kind} />}
                <span className="mono layer-kind">{designed ? l.kind : t(`studio.sprites.kind.${l.kind}`)}</span>
                <span className="layer-name">{l.name ?? ""}</span>
                {l.cut && <span className={designed ? "ch-chip" : "cue-voice"}>{designed ? t("workspace.drawings.cut") : t("studio.sprites.cut")}</span>}
              </button>
              <button type="button" className="btn btn-mini btn-sq" disabled={i === 0} aria-label={t("studio.sprites.up")} title={t("studio.sprites.up")} onClick={() => { const ls = drawing.layers.slice(); [ls[i - 1], ls[i]] = [ls[i]!, ls[i - 1]!]; commit({ ...drawing, layers: ls }); setSel(i - 1); }}>
                ↑
              </button>
              <button type="button" className="btn btn-mini btn-sq" disabled={drawing.layers.length === 1} aria-label={t("studio.sprites.remove")} title={t("studio.sprites.remove")} onClick={() => { commit({ ...drawing, layers: drawing.layers.filter((_, k) => k !== i) }); setSel(Math.max(0, i - 1)); }} data-testid={`layer-remove-${i}`}>
                ×
              </button>
            </li>
          ))}
        </ol>
        {designed && <p className="ch-label">{t("workspace.drawings.add")}</p>}
        <div className={`layer-add${designed ? " is-tiles" : ""}`}>
          {KINDS.map((k) => (
            <button key={k} type="button" className={designed ? "layer-tile" : "btn btn-mini"} aria-label={designed ? t("workspace.drawings.add_kind", { kind: k }) : undefined} onClick={() => { commit({ ...drawing, layers: [...drawing.layers, fresh(k)] }); setSel(drawing.layers.length); }} data-testid={`layer-add-${k}`}>
              {designed ? (
                <>
                  <KindMark kind={k} size={16} />
                  <span className="mono">{k}</span>
                </>
              ) : (
                <>+ {t(`studio.sprites.kind.${k}`)}</>
              )}
            </button>
          ))}
        </div>
      </section>
  );
  const inspector = (
    <>
      {layer && <Inspector key={`${puzzle}.${name}.${sel}`} layer={layer} onChange={(l) => setLayer(sel, l)} />}
      {designed && (
        <section className="panel-sec sprite-tint" data-testid="sprite-tint" data-value={color}>
          <h3 className="ch-h">
            {t("workspace.drawings.tint")}
            <span className="ch-n mono">{color}</span>
          </h3>
          <div className="tint-row" role="radiogroup" aria-label={t("workspace.drawings.tint")}>
            {(Object.keys(PALETTE) as Token[]).map((token) => (
              <button key={token} type="button" role="radio" aria-checked={token === color} aria-label={token} title={token} className="tint-dot" style={{ background: PALETTE[token] }} onClick={() => token !== color && commit({ ...drawing, tint: token })} data-testid={`tint-${token}`} />
            ))}
          </div>
        </section>
      )}
    </>
  );
  // Wide (ADR 0068): the controls are one column that scrolls on its own, and the stage a pane
  // beside it that never moves, as the board stands still beside a closed panel.
  if (wide)
    return (
      <>
        <div className="sprite-side" data-testid="sprite-side">
          {pieces}
          {layersSec}
          {inspector}
        </div>
        {editSec}
      </>
    );
  // Designed, as a sidebar (ADR 0169): the drawing stands still at the head and the rest scrolls under it.
  if (designed)
    return (
      <>
        {editSec}
        <div className="sprite-rest">
          {pieces}
          {layersSec}
          {inspector}
        </div>
      </>
    );
  return (
    <>
      {pieces}
      {editSec}
      {layersSec}
      {inspector}
    </>
  );
}

/** A number typed in: set when it parses, left as typed until then. */
function NumberField({ label, value, onSet, step = 0.1, testId }: { label: string; value: number; onSet(v: number): void; step?: number; testId?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <label className="insp-field">
      <span className="mono">{label}</span>
      <input
        type="number"
        step={step}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const v = Number(e.target.value);
          if (e.target.value.trim() !== "" && Number.isFinite(v)) onSet(v);
        }}
        data-testid={testId}
      />
    </label>
  );
}

/** Every number of the selected layer, its name, whether it is cut out, and how it is turned and repeated. */
function Inspector({ layer, onChange }: { layer: Layer; onChange(l: Layer): void }) {
  const fields = NUMBER_FIELDS[layer.kind];
  const record = layer as unknown as Record<string, number>;
  const [pointsText, setPointsText] = useState("");
  const listed = layer.kind === "poly" ? pairsText(layer.points) : layer.kind === "path" ? JSON.stringify(layer.steps) : "";
  useEffect(() => setPointsText(listed), [listed]);
  return (
    <section className="panel-sec sprite-insp" data-testid="inspector">
      <h3 className="panel-cap">{t("studio.sprites.layer", { kind: t(`studio.sprites.kind.${layer.kind}`) })}</h3>
      <label className="insp-field insp-wide">
        <span>{t("studio.sprites.name")}</span>
        <input type="text" value={layer.name ?? ""} maxLength={32} onChange={(e) => onChange({ ...layer, name: e.target.value || undefined })} />
      </label>
      <div className="insp-grid">
        {fields.map((f) => (
          <NumberField key={f} label={f} value={record[f] ?? 0} onSet={(v) => onChange({ ...layer, [f]: v } as Layer)} testId={`field-${f}`} />
        ))}
        <NumberField label="turn" value={layer.turn ?? 0} step={5} onSet={(v) => onChange({ ...layer, turn: v || undefined })} testId="field-turn" />
        <NumberField label="copies" value={layer.copies ?? 1} step={1} onSet={(v) => onChange({ ...layer, copies: Math.max(1, Math.round(v)) === 1 ? undefined : Math.max(1, Math.min(12, Math.round(v))) })} testId="field-copies" />
        <NumberField label="spread" value={layer.spread ?? 0} step={5} onSet={(v) => onChange({ ...layer, spread: v || undefined })} testId="field-spread" />
      </div>
      <div className="insp-flags">
        <label className="switch-label">
          {t("studio.sprites.cut")}
          <input type="checkbox" role="switch" className="switch" checked={layer.cut ?? false} onChange={(e) => onChange({ ...layer, cut: e.target.checked || undefined })} data-testid="field-cut" />
        </label>
        {(layer.kind === "arc" || layer.kind === "path") && (
          <label className="switch-label">
            {t("studio.sprites.round_ends")}
            <input type="checkbox" role="switch" className="switch" checked={layer.cap ?? false} onChange={(e) => onChange({ ...layer, cap: e.target.checked || undefined })} />
          </label>
        )}
        {layer.kind === "path" && (
          <label className="switch-label">
            {t("studio.sprites.filled")}
            <input type="checkbox" role="switch" className="switch" checked={layer.fill ?? false} onChange={(e) => onChange({ ...layer, fill: e.target.checked || undefined })} />
          </label>
        )}
      </div>
      {(layer.kind === "poly" || layer.kind === "path") && (
        <label className="insp-field insp-wide">
          <span>{t(layer.kind === "poly" ? "studio.sprites.points" : "studio.sprites.steps")}</span>
          <textarea
            rows={3}
            className="mono"
            value={pointsText}
            onChange={(e) => {
              setPointsText(e.target.value);
              if (layer.kind === "poly") {
                const nums = e.target.value.split(/[\s,;]+/).filter(Boolean).map(Number);
                if (nums.length >= 6 && nums.length % 2 === 0 && nums.every(Number.isFinite)) onChange({ ...layer, points: nums });
              } else {
                try {
                  const steps = JSON.parse(e.target.value) as unknown;
                  if (Array.isArray(steps)) onChange({ ...layer, steps } as Layer);
                } catch {
                  /* still being typed */
                }
              }
            }}
            data-testid="field-points"
          />
        </label>
      )}
    </section>
  );
}

const pairsText = (p: readonly number[]): string => {
  const out: string[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push(`${p[i]} ${p[i + 1]}`);
  return out.join(", ");
};
