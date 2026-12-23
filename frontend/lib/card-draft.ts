import { z } from "zod";

const key = "elseform.card-draft.v1";
const fields = z.object({
  category: z.string(),
  title: z.string(),
  difference: z.string(),
  materials: z.string(),
  steps: z.string(),
  minutes: z.string(),
});
export type CardDraft = z.infer<typeof fields>;
const record = fields
  .extend({ version: z.literal(1), tag: z.string().min(1) })
  .strict();

function parse(raw: string) {
  try {
    return record.safeParse(JSON.parse(raw)).data;
  } catch {
    return undefined;
  }
}

export function draftSnapshot() {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return undefined;
  }
}

export function removeSnapshot(raw: string | null | undefined) {
  if (raw === undefined) return false;
  if (raw === null) return true;
  try {
    if (sessionStorage.getItem(key) === raw) sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function readDraft(tag: string) {
  const raw = draftSnapshot();
  const stored = raw != null ? parse(raw) : undefined;
  const draft = stored?.tag === tag ? fields.parse(stored) : null;
  return {
    draft,
    unavailable: raw === undefined,
    cleanupFailed: !draft && !removeSnapshot(raw),
  };
}

export function clearDraft(tag: string) {
  const raw = draftSnapshot();
  const owner = raw != null ? parse(raw)?.tag : undefined;
  if (owner && owner !== tag) return false;
  return removeSnapshot(raw);
}

export function saveDraft(tag: string, draft: CardDraft) {
  const raw = draftSnapshot();
  const owner = raw != null ? parse(raw)?.tag : undefined;
  if (raw === undefined || (owner && owner !== tag)) {
    return { saved: false, cleanupFailed: true };
  }
  try {
    // Pick only editable text, even when given the entire form.
    sessionStorage.setItem(
      key,
      JSON.stringify({ version: 1, tag, ...fields.parse(draft) }),
    );
    return { saved: true, cleanupFailed: false };
  } catch {
    return { saved: false, cleanupFailed: !removeSnapshot(raw) };
  }
}
