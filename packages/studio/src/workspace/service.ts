import { WorkingCopyListSchema, WorkingCopySchema, PullRefSchema, type WritableFile, type OpenWorkingCopy, type PullRef, type WorkingCopy } from "@openseas/protocol";
import { SERVICE_URL } from "../service/client.js";

// The workspace's calls to the studio's service (ADR 0102). Each answers null, or a code, when the service
// cannot be reached or refuses: the workspace still plays and reads every merged project without it.

async function owned(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${SERVICE_URL}${path}`, { ...init, credentials: "include", headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers } });
}

export type Refusal = "not_found" | "conflict" | "bad_request" | "unreachable";
const refusal = async (r: Response): Promise<Refusal> => {
  if (r.status === 404) return "not_found";
  if (r.status === 409) return "conflict";
  if (r.status === 400) return "bad_request";
  return "unreachable";
};

export async function listCopies(): Promise<WorkingCopy[] | null> {
  try {
    const r = await owned("/workspace");
    const list = r.ok ? WorkingCopyListSchema.safeParse(await r.json()) : null;
    return list?.success ? list.data.copies : null;
  } catch {
    return null;
  }
}

/** The caller's working copy of a project, made if they have none; with `from`, a new project as a copy. */
export async function openCopy(input: OpenWorkingCopy): Promise<WorkingCopy | Refusal> {
  try {
    const r = await owned("/workspace", { method: "POST", body: JSON.stringify(input) });
    if (!r.ok) return refusal(r);
    const copy = WorkingCopySchema.safeParse(await r.json());
    return copy.success ? copy.data : "unreachable";
  } catch {
    return "unreachable";
  }
}

export async function writeFile(project: string, file: WritableFile, text: string, summary?: string): Promise<WorkingCopy | Refusal> {
  try {
    const r = await owned(`/workspace/${encodeURIComponent(project)}/files/${file}`, { method: "PUT", body: JSON.stringify({ text, ...(summary ? { summary } : {}) }) });
    if (!r.ok) return refusal(r);
    const copy = WorkingCopySchema.safeParse(await r.json());
    return copy.success ? copy.data : "unreachable";
  } catch {
    return "unreachable";
  }
}

export async function saveCopy(project: string): Promise<PullRef | Refusal> {
  try {
    const r = await owned(`/workspace/${encodeURIComponent(project)}/save`, { method: "POST", body: "{}" });
    if (!r.ok) return refusal(r);
    const pull = PullRefSchema.safeParse(((await r.json()) as { pull?: unknown }).pull);
    return pull.success ? pull.data : "unreachable";
  } catch {
    return "unreachable";
  }
}

export async function discardCopy(project: string): Promise<boolean> {
  try {
    return (await owned(`/workspace/${encodeURIComponent(project)}`, { method: "DELETE" })).ok;
  } catch {
    return false;
  }
}
