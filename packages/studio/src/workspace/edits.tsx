import { useId, useMemo, useState, type ReactNode } from "react";
import { t } from "@openseas/boards";
import type { Document } from "@openseas/puzzle";
import { Tool } from "../studio/icons.jsx";
import { added, broughtBy, declared, nameProblem, restored } from "./docEdit.js";
import { Glyph, type GlyphGroup } from "./glyphs.js";
import type { Place } from "./modes.js";
import { docText, type Edit } from "./panels.jsx";
import { holds, idProblem, namedBy, removed, renamed, renameProblem, type Kind, type Ref } from "./refs.js";

/**
 * How a list in a chapter is changed (ADR 0158), drawn once for every list: a declaration is added by its id at the
 * foot of its list, renamed by typing over its id, and removed by the button at its end, which is refused while
 * anything names it and says what does.
 */

type Problem = ReturnType<typeof renameProblem>;
type Files = Readonly<Record<string, string>>;

export const Plus = ({ size = 12 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
);

/** Why a name typed cannot be one, in words. Nothing for a name not typed yet. */
function saysProblem(problem: Problem, name: string, what: string): string | null {
  switch (problem) {
    case "taken": return t("workspace.edit.taken", { id: name, what });
    case "shape": return t("workspace.edit.shape");
    case "reserved": return t("workspace.edit.reserved");
    case "label": return t("workspace.edit.label_taken", { id: name });
    case "asset": return t("workspace.edit.asset_taken", { id: name });
    default: return null;
  }
}

/**
 * The button at the foot of a list that names what it adds. Pressed, it is a row with one field, the id, focused:
 * Enter adds it once it is an id no other of the list has, and Escape drops it.
 */
export function Adder({ what, check, onAdd, small = false, testId }: { what: string; check(id: string): Problem; onAdd(id: string): void; small?: boolean; testId: string }) {
  const feedback = useId();
  const [text, setText] = useState<string | null>(null);
  if (text === null)
    return (
      <button type="button" className={`ch-add${small ? " is-small" : ""}`} onClick={() => setText("")} aria-label={small ? t("workspace.edit.add", { what }) : undefined} title={small ? t("workspace.edit.add", { what }) : undefined} data-testid={`add-${testId}`}>
        <Plus size={small ? 11 : 12} />
        {!small && what}
      </button>
    );
  const id = text.trim();
  const problem = check(id);
  const says = saysProblem(problem, id, what.toLowerCase());
  return (
    <span className={`ch-adding${small ? " is-small" : ""}`}>
      <input
        autoFocus
        type="text"
        className="ch-input mono"
        value={text}
        placeholder={t("workspace.edit.id")}
        aria-label={t("workspace.edit.new_id", { what: what.toLowerCase() })}
        aria-invalid={says !== null}
        aria-describedby={says ? feedback : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (problem === null) onAdd(id);
          setText(null);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") setText(null);
          if (e.key === "Enter" && problem === null) {
            onAdd(id);
            setText(null);
          }
        }}
        data-testid={`new-${testId}`}
      />
      {!small && <span className="ch-hint">{t("workspace.edit.enter")}</span>}
      {says && (
        <span id={feedback} className="ch-refused" role="alert" data-testid={`new-${testId}-wrong`}>
          {says}
        </span>
      )}
    </span>
  );
}

/** Only scan the project while a declaration is being renamed. */
function RenameImpact({ files, kind, id }: { files: Files; kind: Kind; id: string }) {
  const refs = useMemo(() => namedBy(files, kind, id), [files, kind, id]);
  const changed = new Set(["puzzle.json"]);
  const manual = new Set<string>();
  for (const ref of refs) (ref.place.chapter === "code" ? manual : changed).add(ref.file);
  return (
    <span className="ch-hint ch-impact" data-testid="rename-impact">
      {t("workspace.edit.updates", { files: [...changed].join(", ") })}
      {manual.size > 0 && <span className="is-owed"> {t("workspace.edit.manual", { files: [...manual].join(", ") })}</span>}
    </span>
  );
}

/** A name pressed and typed over in place: Enter or leaving it renames, Escape leaves it as it was. */
export function Name({ value, what, check, onRename, testId, chip = false, impact }: { impact?: ReactNode; value: string; what: string; check(name: string): Problem; onRename(to: string): void; testId: string; chip?: boolean }) {
  const feedback = useId();
  const [text, setText] = useState<string | null>(null);
  if (text === null)
    return (
      <button type="button" className={chip ? "ch-chip ch-name mono" : "ch-id ch-name mono"} onClick={() => setText(value)} title={t("workspace.edit.rename", { id: value })} data-testid={testId}>
        {value}
      </button>
    );
  const next = text.trim();
  const problem = next === value ? null : check(next);
  const says = saysProblem(problem, next, what);
  const commit = (): void => {
    if (problem === null && next !== value) onRename(next);
    setText(null);
  };
  return (
    <span className="ch-adding is-small">
      <input
        autoFocus
        type="text"
        className="ch-input mono"
        style={{ width: `${Math.max(6, text.length + 2)}ch`, maxWidth: "100%" }}
        onFocus={(e) => e.currentTarget.select()}
        value={text}
        aria-label={t("workspace.edit.rename", { id: value })}
        aria-invalid={says !== null}
        aria-describedby={says ? feedback : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") setText(null);
          if (e.key === "Enter" && problem === null) commit();
        }}
        data-testid={`${testId}-input`}
      />
      {!says && impact}
      {says && (
        <span id={feedback} className="ch-refused" role="alert" data-testid={`${testId}-wrong`}>
          {says}
        </span>
      )}
    </span>
  );
}

/** One line of prose a declaration holds, typed in place and written when it is left. Where it wraps, it is shown whole on as many rows as it takes. */
export function Line({ value, label, placeholder, wraps = false, onChange, testId }: { value: string; label: string; placeholder: string; wraps?: boolean; onChange(text: string): void; testId: string }) {
  const [text, setText] = useState(value);
  const [was, setWas] = useState(value);
  if (value !== was) {
    setWas(value);
    setText(value);
  }
  const shared = {
    value: text,
    placeholder,
    "aria-label": label,
    onBlur: () => {
      if (text.trim() !== value) onChange(text.trim());
    },
    "data-testid": testId,
  };
  if (wraps)
    return (
      <textarea
        {...shared}
        rows={1}
        className="ch-line-input is-wraps"
        onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setText(value);
        }}
      />
    );
  return (
    <input
      {...shared}
      type="text"
      className="ch-line-input"
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setText(value);
      }}
    />
  );
}

/** The button at a row's end that removes it. It is never greyed out: pressed where the remove is refused, the row says why. */
export function Remove({ what, refused = false, onPress, testId }: { what: string; refused?: boolean; onPress(): void; testId: string }) {
  const says = t("workspace.edit.remove", { id: what });
  return (
    <button type="button" className={`ch-remove${refused ? " is-refused" : ""}`} onClick={onPress} aria-label={says} title={says} data-testid={testId}>
      <Cross />
    </button>
  );
}

/** The places that name a declaration, each a link to where. */
export function Links({ refs, onGoto, tone, testId }: { refs: readonly Ref[]; onGoto(place: Place): void; tone?: "bad"; testId: string }) {
  return (
    <span className="ch-links" data-testid={testId}>
      {refs.map((r, i) => (
        <button key={i} type="button" className={`ch-chip ch-link${tone ? ` is-${tone}` : " is-link"}`} onClick={() => onGoto(r.place)} title={r.text ?? t("workspace.edit.goto")}>
          <span className="ch-link-what">{r.what}</span>
          {r.line !== undefined ? t("workspace.edit.line", { n: String(r.line) }) : r.name}
        </button>
      ))}
    </span>
  );
}

/** A declaration removed while its chapter is open: what it was, and where. */
interface Gone {
  readonly kind: Kind;
  readonly id: string;
  readonly decl: unknown;
  readonly index: number;
  /** The layers that brought it, and where in each. */
  readonly brought: readonly { readonly layer: string; readonly index: number }[];
}

/** What the lists of one chapter are changed by, and what the chapter remembers while it is open. */
export interface ListEdits {
  readonly doc: Document;
  readonly files: Files;
  readonly onGoto: (place: Place) => void;
  write(next: Document, summary: string): void;
  check(kind: Kind, id: string): Problem;
  add(kind: Kind, id: string): void;
  rename(kind: Kind, id: string, to: string): void;
  /** Removes it, or opens what still names it under its row. */
  remove(kind: Kind, id: string): void;
  putBack(gone: Gone): void;
  /** The declaration whose remove was refused, if its row is still saying why. */
  readonly refusing: string | null;
  readonly gone: readonly Gone[];
  /** The id a declaration had before it was renamed in this visit, by its kind and its id now. */
  readonly was: Readonly<Record<string, string>>;
}

const key = (kind: Kind, id: string): string => `${kind}:${id}`;

export function useListEdits(doc: Document, projectFiles: Files, edit: Edit, onGoto: (place: Place) => void): ListEdits {
  const [refusing, setRefusing] = useState<string | null>(null);
  const [gone, setGone] = useState<readonly Gone[]>([]);
  const [was, setWas] = useState<Readonly<Record<string, string>>>({});
  const files: Files = { ...projectFiles, "puzzle.json": docText(doc) };
  const write = (next: Document, summary: string): void => {
    if (next !== doc) edit("puzzle.json", docText(next), summary);
  };
  return {
    doc,
    files,
    onGoto,
    write,
    refusing,
    gone,
    was,
    check: (kind, id) => idProblem(doc, kind, id),
    add(kind, id) {
      if (idProblem(doc, kind, id)) return;
      const next = added(doc, kind, id);
      if (next) write(next, `${kind} ${id}: added`);
    },
    rename(kind, id, to) {
      const next = renamed(files, kind, id, to);
      if (next === files) return;
      for (const [file, text] of Object.entries(next)) if (text !== files[file]) edit(file as Parameters<Edit>[0], text, `${kind} ${id}: renamed ${to}`);
      // A thing renamed twice still says what the code may still call it: its first id.
      setWas(({ [key(kind, id)]: first, ...rest }) => ({ ...rest, ...((first ?? id) === to ? {} : { [key(kind, to)]: first ?? id }) }));
      setRefusing(null);
    },
    remove(kind, id) {
      const at = declared(doc, kind, id);
      const next = removed(files, kind, id);
      if (!at || !next) return setRefusing(key(kind, id));
      write(next, `${kind} ${id}: removed`);
      setGone((g) => [...g, { kind, id, ...at, brought: broughtBy(doc, kind, id) }]);
      setRefusing(null);
    },
    putBack(g) {
      if (idProblem(doc, g.kind, g.id) === "taken") return;
      const next = restored(doc, g.kind, g.decl, g.index, g.brought);
      if (next === doc) return;
      write(next, `${g.kind} ${g.id}: put back`);
      setGone((all) => all.filter((x) => x !== g));
    },
  };
}

/**
 * One declaration of a list that is changed in place: its id, typed over to rename it, the line that says what it is,
 * and the button that removes it. Under them, while it matters: what still names it when its remove was refused, and
 * the lines of code that still say the id it had.
 */
export function EditDecl({ L, kind, id, says, onSays, gloss, testId, children }: { L: ListEdits; kind: Kind; id: string; says?: string; onSays?: (text: string) => void; gloss?: ReactNode; testId: string; children?: ReactNode }) {
  const what = t(`workspace.kind.${kind}`);
  const refused = L.refusing === key(kind, id);
  const held = refused ? holds(L.files, kind, id) : [];
  const last = kind === "move" && L.doc.moves.length === 1;
  const old = L.was[key(kind, id)];
  const stale = old === undefined ? [] : namedBy(L.files, kind, old).filter((r) => r.place.chapter === "code");
  return (
    <div className="ch-decl" data-testid={testId}>
      <div className="ch-decl-head is-edit">
        <Name value={id} impact={<RenameImpact files={L.files} kind={kind} id={id} />} what={what} check={(to) => renameProblem(L.files, L.doc, kind, id, to)} onRename={(to) => L.rename(kind, id, to)} testId={`id-${kind}-${id}`} />
        {old !== undefined && <span className="ch-was">{t("workspace.was", { value: old })}</span>}
        {gloss && <span className="ch-gloss">{gloss}</span>}
        <Remove what={id} refused={refused} onPress={() => L.remove(kind, id)} testId={`remove-${kind}-${id}`} />
      </div>
      {onSays && <Line value={says ?? ""} label={t("workspace.edit.says", { id })} placeholder={t(kind === "move" ? "workspace.edit.says_move" : kind === "event" ? "workspace.edit.says_event" : "workspace.edit.says_any")} onChange={onSays} testId={`says-${kind}-${id}`} />}
      {refused && (
        <div className="ch-held" role="alert" data-testid={`held-${kind}-${id}`}>
          <p className="ch-refused">{held.length > 0 ? t("workspace.edit.stays", { id, n: String(held.length) }) : last ? t("workspace.edit.last_move", { id }) : t("workspace.edit.stays_none", { id })}</p>
          <Links refs={held} onGoto={L.onGoto} tone="bad" testId={`held-links-${kind}-${id}`} />
        </div>
      )}
      {stale.length > 0 && (
        <div className="ch-held" data-testid={`stale-${kind}-${id}`}>
          <p className="ch-desc is-owed">{t("workspace.edit.code_says", { id: old! })}</p>
          <Links refs={stale} onGoto={L.onGoto} testId={`stale-links-${kind}-${id}`} />
        </div>
      )}
      {children}
    </div>
  );
}

/** The foot of a list: what was removed from it in this visit, each with the button that puts it back, then the button that adds. */
export function ListFoot({ L, kind, disabled }: { L: ListEdits; kind: Kind; disabled?: string | undefined }) {
  const what = t(`workspace.kind.${kind}`);
  return (
    <div className="ch-foot">
      {L.gone
        .filter((g) => g.kind === kind)
        .map((g, index) => {
          const taken = L.check(kind, g.id) === "taken";
          return (
            <div key={`${g.id}-${index}`} className="ch-gone" data-testid={`gone-${kind}-${g.id}`}>
              <span className="mono">{g.id}</span>
              <span>{t("workspace.edit.removed")}</span>
              <button type="button" className="ch-add" disabled={taken} onClick={() => L.putBack(g)} data-testid={`back-${kind}-${g.id}`}>
                <Tool icon="undo" size={12} />
                {t("workspace.edit.put_back")}
              </button>
              {taken && <span className="ch-refused">{t("workspace.edit.restore_taken", { id: g.id })}</span>}
            </div>
          );
        })}
      {disabled ? <p className="ch-desc">{disabled}</p> : <Adder what={what.charAt(0).toUpperCase() + what.slice(1)} check={(id) => L.check(kind, id)} onAdd={(id) => L.add(kind, id)} testId={kind} />}
    </div>
  );
}

/**
 * What a move or an event carries: a chip a field, its name with its type's glyph. Pressed, a chip opens under the row
 * as its name, the types it may be and its remove; the round plus adds one. `readBy` says what reads a field, which
 * keeps it from being removed.
 */
export function Fields({ fields, types, onField, readBy, testId }: { fields: Readonly<Record<string, string>>; types: readonly string[]; onField(name: string, to: { name?: string; type?: string } | null): void; readBy?: (name: string) => string[]; testId: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const names = Object.keys(fields);
  const at = open !== null && open in fields ? open : null;
  const held = at !== null && refused ? (readBy?.(at) ?? []) : [];
  return (
    <>
      <span className="ch-fields" data-testid={testId}>
        {names.length === 0 && <span className="ch-dim">{t("workspace.none_word")}</span>}
        {names.map((name) => (
          <button
            key={name}
            type="button"
            className={`ch-chip ch-name${name === at ? " is-on" : ""}`}
            aria-expanded={name === at}
            onClick={() => {
              setOpen(name === at ? null : name);
              setRefused(false);
            }}
            data-testid={`${testId}-${name}`}
          >
            <Glyph group="fields" value={fields[name]!} size={13} />
            <span className="mono">{name}</span>
          </button>
        ))}
        <Adder
          small
          what={t("workspace.kind.field")}
          check={(name) => nameProblem(names, name)}
          onAdd={(name) => {
            onField(name, {});
            setOpen(name);
          }}
          testId={testId}
        />
      </span>
      {at !== null && (
        <span className="ch-field-edit" data-testid={`${testId}-edit`}>
          <Name
            chip
            value={at}
            what={t("workspace.kind.field")}
            check={(name) => nameProblem(names, name)}
            onRename={(name) => {
              onField(at, { name });
              setOpen(name);
            }}
            testId={`${testId}-name`}
          />
          <Toggles group="fields" values={types} on={[fields[at]!]} label={t("workspace.edit.type")} onToggle={(type) => (fields[at] === "points" && type !== "points" && (readBy?.(at) ?? []).length > 0 ? setRefused(true) : onField(at, { type }))} testId={`${testId}-type`} />
          <Remove
            what={at}
            refused={held.length > 0}
            onPress={() => {
              if ((readBy?.(at) ?? []).length > 0) return setRefused(true);
              onField(at, null);
              setOpen(null);
            }}
            testId={`${testId}-remove`}
          />
        </span>
      )}
      {at !== null && held.length > 0 && (
        <span className="ch-refused" role="alert" data-testid={`${testId}-held`}>
          {t("workspace.edit.field_stays", { id: at, by: held.join(", ") })}
        </span>
      )}
    </>
  );
}

/** A closed list where any number may hold: each value its glyph, a switch of its own. */
export function Toggles({ group, values, on, label, says, onToggle, testId }: { group: GlyphGroup; values: readonly string[]; on: readonly string[]; label: string; says?: (value: string) => string; onToggle(value: string, on: boolean): void; testId: string }) {
  return (
    <span className="ch-choice" role="group" aria-label={label} data-testid={testId} data-value={on.join(" ")}>
      {values.map((v) => (
        <button key={v} type="button" className="ch-opt tip" aria-pressed={on.includes(v)} aria-label={says ? says(v) : v} data-tip={says ? says(v) : v} onClick={() => onToggle(v, !on.includes(v))} data-testid={`${testId}-${v}`}>
          <Glyph group={group} value={v} />
        </button>
      ))}
    </span>
  );
}

/** The states a terrain or a piece changes between, each a chip typed over in place with its own remove, and a plus that adds one. */
export function States({ states, first, onChange, testId }: { states: readonly string[]; first?: string; onChange(next: string[], summary: string): void; testId: string }) {
  const what = t("workspace.kind.state");
  return (
    <span className="ch-fields" data-testid={testId}>
      {states.length === 0 && <span className="ch-dim">{t("workspace.none_word")}</span>}
      {states.map((s, i) => (
        <span key={s} className="ch-state">
          <Name chip value={s} what={what} check={(name) => nameProblem(states, name)} onRename={(name) => onChange(states.map((x) => (x === s ? name : x)), `state ${s} renamed ${name}`)} testId={`${testId}-${s}`} />
          <Remove what={s} onPress={() => onChange(states.filter((x) => x !== s), `state ${s} removed`)} testId={`${testId}-remove-${s}`} />
          {i === 0 && states.length > 1 && <span className="ch-hint">{first ?? t("workspace.edit.starts")}</span>}
        </span>
      ))}
      <Adder small what={what} check={(name) => nameProblem(states, name)} onAdd={(name) => onChange([...states, name], `state ${name} added`)} testId={testId} />
    </span>
  );
}

/** The setting a declaration reads: the link is the control. Pressed, it lists the settings it may read, each with its unit. */
export function Reads({ doc, value, options, onChange, testId }: { doc: Document; value: string; options: readonly string[]; onChange(id: string): void; testId: string }) {
  return <Pick value={value} what={t("workspace.edit.setting")} label={t("workspace.edit.may_read")} options={options} hint={(id) => doc.settings.find((s) => s.id === id)?.unit ?? ""} onChange={(id) => id !== null && onChange(id)} testId={testId} />;
}

/**
 * One of the project's own ids a declaration names: the link is the control. Pressed, it lists what it may name.
 * Where it may name nothing, the list's first line is none.
 */
export function Pick({ value, what, label, options, hint, none, onChange, testId }: { value: string | null; what: string; label: string; options: readonly string[]; hint?: (id: string) => string; none?: string; onChange(id: string | null): void; testId: string }) {
  const [open, setOpen] = useState(false);
  const all: readonly (string | null)[] = none === undefined ? options : [null, ...options];
  return (
    <>
      <button type="button" className={`ch-chip ch-link${value === null ? "" : " is-link"}`} aria-expanded={open} onClick={() => setOpen(!open)} data-testid={testId}>
        {value !== null && <span className="ch-link-what">{what}</span>}
        {value ?? none}
      </button>
      {open && (
        <span className="ch-listbox" role="listbox" aria-label={label} data-testid={`${testId}-list`}>
          {all.map((id) => (
            <button
              key={id ?? ""}
              type="button"
              role="option"
              aria-selected={id === value}
              onClick={() => {
                if (id !== value) onChange(id);
                setOpen(false);
              }}
              data-testid={`${testId}-${id ?? "none"}`}
            >
              <span className={id === null ? "" : "mono"}>{id ?? none}</span>
              <span className="ch-hint">{id === null ? "" : (hint?.(id) ?? "")}</span>
            </button>
          ))}
        </span>
      )}
    </>
  );
}

/** Which of the project's own ids a declaration names, any number of them: each a chip that is a switch. One that may not be switched says why when pressed. */
export function Many({ what, label, options, on, refuse, onToggle, testId }: { what: string; label: string; options: readonly string[]; on: readonly string[]; refuse?: (id: string, on: boolean) => string | null; onToggle(id: string, on: boolean): void; testId: string }) {
  const [refused, setRefused] = useState<string | null>(null);
  return (
    <>
      <span className="ch-fields" role="group" aria-label={label} data-testid={testId} data-value={on.join(" ")}>
        {options.length === 0 && <span className="ch-dim">{t("workspace.none_word")}</span>}
        {options.map((id) => (
          <button
            key={id}
            type="button"
            className={`ch-chip ch-link ch-many${on.includes(id) ? " is-link" : ""}`}
            aria-pressed={on.includes(id)}
            onClick={() => {
              const why = refuse?.(id, !on.includes(id)) ?? null;
              setRefused(why);
              if (why === null) onToggle(id, !on.includes(id));
            }}
            data-testid={`${testId}-${id}`}
          >
            {on.includes(id) && <span className="ch-link-what">{what}</span>}
            {id}
          </button>
        ))}
      </span>
      {refused && (
        <span className="ch-refused" role="alert" data-testid={`${testId}-refused`}>
          {refused}
        </span>
      )}
    </>
  );
}
