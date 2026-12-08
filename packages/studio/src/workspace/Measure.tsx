import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { GENERIC_BOTS, type GenericBot, type ProjectRound } from "@openseas/bots/project";
import type { Document } from "@openseas/puzzle";
import { t } from "@openseas/boards";
import { useBox } from "../studio/useBox.js";
import { MEASURE_DEFAULT_SEEDS, MEASURE_SEEDS, emptyRun, meanOf, owed, roundsPlayed, seedLabel, tierOf, whole, withRound, type MeasureReply, type MeasureRequest, type Run } from "./measure.js";

/** What Measure holds of a project while its page is open: the run on show, the one before it, and whether one is being played. */
export interface Measured {
  readonly run: Run | null;
  /** The whole run before this one, drawn behind it (ADR 0153 decision 5). */
  readonly before: Run | null;
  readonly running: boolean;
  readonly problem: string | null;
  readonly seeds: number;
  setSeeds(n: number): void;
  play(): void;
  stop(): void;
}

/**
 * Measure's runs for one project. A run is played only when asked for (decision 4), in a worker, on the two files
 * the page holds; `of` says what the project was, so the page can tell a run that is out of date.
 */
export function useMeasure(id: string, files: Readonly<Record<string, string>>, of: string): Measured {
  const [state, setState] = useState<{ run: Run | null; before: Run | null; running: boolean; problem: string | null }>({ run: null, before: null, running: false, problem: null });
  const [seeds, setSeeds] = useState<number>(MEASURE_DEFAULT_SEEDS);
  const worker = useRef<Worker | null>(null);
  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    setState((s) => (s.running ? { ...s, running: false } : s));
  }, []);
  useEffect(() => () => worker.current?.terminate(), []);
  // Another project's runs are not this one's.
  useEffect(() => {
    worker.current?.terminate();
    worker.current = null;
    setState({ run: null, before: null, running: false, problem: null });
  }, [id]);
  const play = (): void => {
    worker.current?.terminate();
    const w = new Worker(new URL("./measure.worker.ts", import.meta.url), { type: "module" });
    worker.current = w;
    setState((s) => ({ run: emptyRun(of, seeds), before: s.run && whole(s.run) ? s.run : s.before, running: true, problem: null }));
    w.onmessage = (e: MessageEvent<MeasureReply>) => {
      if (worker.current !== w) return;
      const m = e.data;
      if (m.type === "round") return setState((s) => (s.run ? { ...s, run: withRound(s.run, m.round) } : s));
      w.terminate();
      worker.current = null;
      setState((s) => ({ ...s, running: false, problem: m.type === "error" ? m.message : null }));
    };
    w.onerror = (e) => {
      if (worker.current !== w) return;
      worker.current = null;
      setState((s) => ({ ...s, running: false, problem: e.message || t("workspace.measure.failed") }));
    };
    const request: MeasureRequest = { id, files: { "puzzle.json": files["puzzle.json"] ?? "", "parts.ts": files["parts.ts"] ?? "" }, seeds };
    w.postMessage(request);
  };
  return { ...state, seeds, setSeeds, play, stop };
}

const SET_TIERS = ["steady", "sharp", "masterful", "legendary"] as const;
const H_ROW = 44;
const TOP = 46;
/** Where a round stands off its row's line, so rounds of one score are told apart: by its place in the row. */
const offset = (i: number): number => (((i * 7) % 5) - 2) * 4;
const round10 = (n: number): string => String(Math.round(n));
const botName = (bot: GenericBot): string => t(`workspace.measure.bot.${bot.replace(" ", "_")}`);

/** A step for the score axis that gives about five ticks. */
function stepFor(top: number): number {
  const rough = top / 5;
  const pow = 10 ** Math.floor(Math.log10(Math.max(1, rough)));
  return [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow;
}

function Strip({ doc, run, before, picked, onOpen }: { doc: Document; run: Run; before: Run | null; picked: string | null; onOpen(round: ProjectRound): void }) {
  const room = useRef<HTMLDivElement>(null);
  const measured = useBox(room).width;
  const width = Math.max(320, measured > 0 ? Math.round(measured) : 640);
  const starts = doc.evaluation?.tierStarts;
  const all = [...GENERIC_BOTS.flatMap((b) => [...run.rounds[b], ...(before?.rounds[b] ?? [])].map((r) => r.score)), ...(starts ? SET_TIERS.map((tier) => starts[tier]) : [])];
  const top = Math.max(10, ...all) * 1.06;
  const left = 84;
  const x = (score: number): number => left + (Math.max(0, Math.min(top, score)) / top) * (width - left - 16);
  const height = TOP + GENERIC_BOTS.length * H_ROW + 22;
  const foot = height - 22;
  const step = stepFor(top);
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const press = (round: ProjectRound) => ({
    role: "button" as const,
    tabIndex: 0,
    onClick: () => onOpen(round),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      onOpen(round);
    },
  });
  return (
    <div ref={room} className="ms-room">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="ms-strip" role="group" aria-label={t("workspace.measure.strip")} data-testid="ms-strip">
        {starts &&
          SET_TIERS.map((tier, i) => (
            <g key={tier} className="ms-tier">
              <line x1={x(starts[tier])} x2={x(starts[tier])} y1={TOP - 8} y2={foot} />
              {/* The tiers take turns over three heights, so close starts do not print over each other. */}
              <text x={x(starts[tier]) + (x(starts[tier]) > width - 110 ? -4 : 4)} y={12 + (i % 3) * 12} textAnchor={x(starts[tier]) > width - 110 ? "end" : "start"}>
                {t(`workspace.tier.${tier}`)} {starts[tier]}
              </text>
            </g>
          ))}
        <line x1={left} x2={width - 16} y1={foot} y2={foot} className="ms-axis" />
        {ticks.map((v) => (
          <g key={v} className="ms-tick">
            <line x1={x(v)} x2={x(v)} y1={foot} y2={foot + 4} />
            <text x={x(v)} y={foot + 16} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        {GENERIC_BOTS.map((bot, row) => {
          const y = TOP + row * H_ROW + H_ROW / 2 - 6;
          const mean = meanOf(run.rounds[bot]);
          const was = before ? meanOf(before.rounds[bot]) : null;
          return (
            <g key={bot} data-testid="ms-row" data-bot={bot}>
              <text x={0} y={y + 4} className="ms-bot">
                {botName(bot)}
                {mean !== null && <title>{t("workspace.measure.mean", { bot: botName(bot), score: round10(mean) })}</title>}
              </text>
              <line x1={left} x2={width - 16} y1={y} y2={y} className="ms-line" />
              {before?.rounds[bot].map((r, i) => <circle key={`was-${r.seed}`} cx={x(r.score)} cy={y + offset(i)} r={4} className="ms-was" />)}
              {was !== null && <rect x={x(was) - 1} y={y - 13} width={2} height={26} className="ms-was-mean" />}
              {run.rounds[bot].map((r, i) => (
                <circle key={r.seed} cx={x(r.score)} cy={y + offset(i)} r={r.seed === picked ? 6.5 : 4.5} className={`ms-round${picked === null ? "" : r.seed === picked ? " is-picked" : " is-dim"}`} data-testid="ms-round" data-bot={bot} data-seed={r.seed} data-score={r.score} {...press(r)}>
                  <title>{t("workspace.measure.round", { bot: botName(bot), seed: r.seed, score: String(r.score) })}</title>
                </circle>
              ))}
              {mean !== null && (
                <rect x={x(mean) - 1.5} y={y - 15} width={3} height={30} className="ms-mean">
                  <title>{t("workspace.measure.mean", { bot: botName(bot), score: round10(mean) })}</title>
                </rect>
              )}
            </g>
          );
        })}
        {/* The seed picked in the table: its three rounds, joined, over the rest. */}
        {picked !== null && (
          <polyline
            className="ms-picked"
            data-testid="ms-picked"
            points={GENERIC_BOTS.flatMap((bot, row) => {
              const i = run.rounds[bot].findIndex((r) => r.seed === picked);
              return i < 0 ? [] : [`${x(run.rounds[bot][i]!.score)},${TOP + row * H_ROW + H_ROW / 2 - 6 + offset(i)}`];
            }).join(" ")}
          />
        )}
      </svg>
    </div>
  );
}

/**
 * Measure (ADR 0153): the three generic bots over the seeds, drawn as a strip on the score axis with where each tier
 * starts, the run before it hollow behind, and the table of seeds folded under, which opens in the room the strip
 * leaves and scrolls in itself (ADR 0154): the seeds out of order alone where asked, and a seed picked lit on the strip. A round pressed opens on the
 * timeline as a take. `stale` says the project has changed since the run on show was played.
 */
export function Measure({ doc, of, measured, onOpen, onStarts }: { doc: Document; of: string; measured: Measured; onOpen(round: ProjectRound, name: string): void; onStarts(starts: Record<(typeof SET_TIERS)[number], number>): void }) {
  const { run, before, running } = measured;
  const stale = run !== null && !running && run.of !== of;
  const done = run !== null && whole(run);
  const due = done && !stale ? owed(run, doc) : null;
  const open = (round: ProjectRound): void => {
    onOpen(round, t("workspace.measure.take", { bot: botName(round.bot), n: seedLabel(round.seed) }));
  };
  const [table, setTable] = useState(false);
  const [oddOnly, setOddOnly] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  // A seed picked in one run is not the next run's.
  useEffect(() => setPicked(null), [run?.of, run?.seeds, running]);
  const seedRows = run
    ? Array.from({ length: run.rounds.careless.length }, (_, n) => {
        const row = GENERIC_BOTS.map((bot) => run.rounds[bot][n]);
        return { n, row, odd: row.some((r, i) => r !== undefined && row[i + 1] !== undefined && r.score > row[i + 1]!.score) };
      })
    : [];
  const odds = seedRows.filter((r) => r.odd).length;
  const best = run ? Math.max(0, ...GENERIC_BOTS.flatMap((b) => run.rounds[b].map((r) => r.score))) : 0;
  return (
    <div className="ws-measure st" data-testid="ws-measure" data-running={running ? "1" : "0"} data-stale={stale ? "1" : "0"} data-rounds={run ? roundsPlayed(run) : 0}>
      <div className="ms-bar">
        <span className="ms-lead">{t("workspace.measure.lead")}</span>
        <span className="ms-grow" />
        {stale && (
          <span className="ms-chip is-stale" data-testid="ms-stale">
            {t("workspace.measure.stale")}
          </span>
        )}
        {running && run && (
          <span className="ms-chip" role="status" data-testid="ms-progress">
            {t("workspace.measure.progress", { done: String(roundsPlayed(run)), all: String(run.seeds * GENERIC_BOTS.length) })}
          </span>
        )}
        <label className="ms-seeds">
          <span>{t("workspace.measure.seeds")}</span>
          <select id="ms-seeds" value={measured.seeds} disabled={running} onChange={(e) => measured.setSeeds(Number(e.target.value))} data-testid="ms-seeds">
            {MEASURE_SEEDS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {running ? (
          <button type="button" className="btn btn-mini" onClick={measured.stop} data-testid="ms-stop">
            {t("workspace.measure.stop")}
          </button>
        ) : (
          <button type="button" className="btn btn-mini btn-brass" onClick={measured.play} data-testid="ms-run">
            {run ? t("workspace.measure.run_again") : t("workspace.measure.run")}
          </button>
        )}
      </div>
      {measured.problem && (
        <p className="ms-note is-wrong" role="alert" data-testid="ms-problem">
          {t("workspace.measure.cannot", { why: measured.problem })}
        </p>
      )}
      {!run && !measured.problem && (
        <p className="ms-note" data-testid="ms-empty">
          {t("workspace.measure.empty")}
        </p>
      )}
      {run && roundsPlayed(run) > 0 && (
        <>
          <Strip doc={doc} run={run} before={before} picked={table ? picked : null} onOpen={open} />
          <div className="ms-foot">
            {GENERIC_BOTS.map((bot) => {
              const mean = meanOf(run.rounds[bot]);
              const was = before ? meanOf(before.rounds[bot]) : null;
              const moved = mean !== null && was !== null ? Math.round(mean) - Math.round(was) : null;
              return (
                <span key={bot} data-testid={`ms-mean-${bot.replace(" ", "-")}`} data-mean={mean === null ? "" : round10(mean)}>
                  {botName(bot)} <b>{mean === null ? "" : round10(mean)}</b>
                  {moved !== null && moved !== 0 && <i>{moved > 0 ? `+${moved}` : String(moved)}</i>}
                </span>
              );
            })}
            <span>
              {t("workspace.measure.best")} <b>{best}</b>
            </span>
            <span className="ms-grow" />
            {due?.is === "none" && (
              <span className="ms-why" data-testid="ms-no-starts">
                {t("workspace.measure.no_starts", { why: due.problem })}
              </span>
            )}
            {due?.is === "match" && (
              <span className="ms-why" data-testid="ms-starts-match">
                {t("workspace.measure.starts_match")}
              </span>
            )}
            {due && (due.is === "unset" || due.is === "differs") && (
              <button type="button" className={`btn btn-mini${due.is === "differs" ? " is-owed" : ""}`} onClick={() => onStarts(due.starts)} title={`${due.is === "differs" ? `${t("workspace.measure.starts_differ")}. ` : ""}${t("workspace.measure.starts_hint", { steady: String(due.starts.steady), sharp: String(due.starts.sharp), masterful: String(due.starts.masterful), legendary: String(due.starts.legendary) })}`} data-testid="ms-set-starts" data-owed={due.is}>
                {t("workspace.measure.set_starts")}
              </button>
            )}
          </div>
          {/* Every seed (ADR 0154): a table in the room the strip leaves, scrolled in itself, so the strip stays in sight. */}
          <div className="ms-table-bar">
            <button type="button" className="ms-fold" aria-expanded={table} onClick={() => setTable(!table)} data-testid="ms-table-toggle">
              <i aria-hidden="true" />
              {t("workspace.measure.table")}
            </button>
            <span className="ms-grow" />
            {table && (
              <>
                <button type="button" className="ms-pick" aria-pressed={!oddOnly} onClick={() => setOddOnly(false)} data-testid="ms-all">
                  {t("workspace.measure.filter_all", { n: String(seedRows.length) })}
                </button>
                <button type="button" className="ms-pick" aria-pressed={oddOnly} disabled={odds === 0} onClick={() => setOddOnly(true)} title={t("workspace.measure.odd")} data-testid="ms-odd">
                  {t("workspace.measure.filter_odd", { n: String(odds) })}
                </button>
              </>
            )}
          </div>
          {table && (
            <div className="ms-seeds-table" data-testid="ms-table" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t("workspace.measure.seed")}</th>
                    {GENERIC_BOTS.map((bot) => (
                      <th key={bot} scope="col">
                        {botName(bot)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {seedRows
                    .filter((r) => !oddOnly || r.odd)
                    .map(({ n, row, odd }) => {
                      const seed = row[0]?.seed ?? null;
                      return (
                        <tr key={n} className={`${odd ? "is-odd" : ""}${seed !== null && seed === picked ? " is-picked" : ""}`} data-odd={odd ? "1" : "0"} data-testid="ms-seed-row">
                          <th scope="row">
                            <button type="button" aria-pressed={seed !== null && seed === picked} onClick={() => setPicked(seed === picked ? null : seed)} title={odd ? t("workspace.measure.odd") : t("workspace.measure.pick", { seed: seed ?? "" })} data-testid="ms-seed">
                              {seed}
                              {odd && <i aria-label={t("workspace.measure.odd")}> ≠</i>}
                            </button>
                          </th>
                          {row.map((r, i) => (
                            <td key={i}>
                              {r && (
                                <button type="button" onClick={() => open(r)} data-testid="ms-cell">
                                  <b>{r.score}</b>
                                  {tierOf(doc, r.score) && <i>{t(`workspace.tier.${tierOf(doc, r.score)}`)}</i>}
                                </button>
                              )}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
