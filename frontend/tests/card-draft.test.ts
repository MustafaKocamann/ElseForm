// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  clearDraft,
  draftSnapshot,
  readDraft,
  removeSnapshot,
  saveDraft,
} from "../lib/card-draft";

const text = {
  category: "",
  title: "başlık ",
  difference: "",
  materials: "",
  steps: "",
  minutes: "01.",
};
const key = "elseform.card-draft.v1";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

it("keeps only unfinished editable text for a single login", () => {
  const form = {
    ...text,
    csrf: "secret",
    photo: new File([], "image"),
    photo_alt: "private",
    photo_equivalent: false,
  };
  expect(saveDraft("one", form).saved).toBe(true);
  expect(JSON.parse(draftSnapshot()!)).toEqual({
    version: 1,
    tag: "one",
    ...text,
  });
  expect(readDraft("one").draft).toEqual(text);
  expect(readDraft("another-login").draft).toBeNull();
  expect(draftSnapshot()).toBeNull();
});

it.each([
  "",
  "not json",
  "null",
  JSON.stringify({ version: 2, tag: "one", ...text }),
  JSON.stringify({ ...text, tag: "one", version: 1, title: 12 }),
  JSON.stringify({ ...text, version: 1, tag: "one", photo: "url" }),
])("removes malformed records (%s)", (raw) => {
  sessionStorage.setItem(key, raw);
  expect(readDraft("one").draft).toBeNull();
  expect(draftSnapshot()).toBeNull();
});

it("a stale owner cannot write or clear a newer draft", () => {
  saveDraft("old", text);
  const snapshot = draftSnapshot();
  readDraft("new");
  saveDraft("new", text);
  removeSnapshot(snapshot);
  expect(clearDraft("old")).toBe(false);
  expect(saveDraft("old", text).saved).toBe(false);
  expect(readDraft("new").draft).toEqual(text);
});

it("reports inaccessible storage without writing blindly", () => {
  vi.stubGlobal("sessionStorage", {
    getItem() {
      throw new Error("blocked");
    },
    setItem: vi.fn(),
  });
  expect(readDraft("one").unavailable).toBe(true);
  expect(saveDraft("one", text).saved).toBe(false);
  expect(clearDraft("one")).toBe(false);
  expect(sessionStorage.setItem).not.toHaveBeenCalled();
});

it("reports failed stale text cleanup and retries when storage works", () => {
  saveDraft("one", text);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  vi.spyOn(Storage.prototype, "removeItem").mockImplementationOnce(() => {
    throw new Error("blocked");
  });
  expect(saveDraft("one", text)).toEqual({ saved: false, cleanupFailed: true });
  expect(readDraft("one").draft).toEqual(text);
  expect(saveDraft("one", text)).toEqual({
    saved: false,
    cleanupFailed: false,
  });
  expect(draftSnapshot()).toBeNull();
});
