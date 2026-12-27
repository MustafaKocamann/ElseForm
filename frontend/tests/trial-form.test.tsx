// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { ApiError } from "../lib/api";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";

import { demo } from "./fixtures/demo";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

import { TrialForm } from "../components/trials/TrialForm";
import { TrialList } from "../components/trials/TrialList";
import type { Trial } from "../lib/types";

it("returns focus as soon as the repeat button mounts after a delayed response", async () => {
  const user = userEvent.setup();
  const card = await demo.detail(35);
  const response = Promise.withResolvers<Trial>();
  vi.spyOn(demo, "submit").mockReturnValueOnce(response.promise);
  render(
    <Providers api={demo}>
      <TrialList card={card} announce={vi.fn()} />
    </Providers>,
  );
  const start = screen.getByRole("button", { name: "Denedim" });
  expect(start).not.toHaveFocus();
  await user.click(start);
  await user.click(screen.getAllByRole("radio")[0]);
  await user.type(screen.getByLabelText("Kısa not"), "Güzel oldu.");
  await user.click(screen.getByText("Sonucu paylaş"));
  expect(screen.getByText("Gönderiliyor…")).toBeDisabled();
  await act(async () => {
    response.resolve({
      id: 1234,
      outcome: "positive",
      author: "Aslı",
      is_owner: false,
      photo: null,
      photo_alt: null,
      photo_equivalent: null,
      note: "Güzel oldu.",
    });
  });
  expect(screen.getByRole("button", { name: "Tekrar denedim" })).toHaveFocus();
});

it.each([
  ["food", "Beğendim", "Kararsızım", "Beğenmedim"],
  ["life_hacks", "İşe yaradı", "Kısmen işe yaradı", "İşe yaramadı"],
] as const)(
  "requires a result and 1–500 trimmed characters for %s",
  async (category, ...labels) => {
    const user = userEvent.setup();
    const card = await demo.detail(category === "food" ? 37 : 36);
    const success = vi.fn();
    render(
      <Providers api={demo}>
        <TrialForm card={card} onSuccess={success} onCancel={() => {}} />
      </Providers>,
    );
    for (const label of labels)
      expect(screen.getByRole("radio", { name: label })).not.toBeChecked();
    const submit = screen.getByText("Sonucu paylaş");
    const note = screen.getByLabelText("Kısa not");
    await user.type(note, "  ");
    await user.click(submit);
    expect(note).toBeInvalid();
    expect(screen.getAllByRole("radio")[0]).toBeInvalid();
    await user.click(screen.getByLabelText(labels[2]));
    await user.click(note);
    await user.paste("ş".repeat(501));
    await user.click(submit);
    expect(note).toBeInvalid();
    expect(success).not.toHaveBeenCalled();
    await user.keyboard("{Backspace}");
    await user.click(submit);
    expect(success).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "negative", note: "ş".repeat(500) }),
    );
  },
);

const api = demo;
it("preserves the note and key on a lost response and changes the key on editing", async () => {
  const card = await demo.detail(36);
  const submit = vi
    .spyOn(api, "submit")
    .mockRejectedValue(new TypeError("offline"));
  const user = userEvent.setup();
  render(
    <Providers api={demo}>
      <TrialForm card={card} onSuccess={vi.fn()} onCancel={vi.fn()} />
    </Providers>,
  );
  await user.click(screen.getByLabelText("İşe yaramadı"));
  const note = screen.getByLabelText("Kısa not");
  await user.type(note, "Kablo sığmadı.");
  const send = screen.getByText("Sonucu paylaş");
  await user.click(send);
  await screen.findByText(/Paylaşım sonucu doğrulanamadı/);
  expect(note).toHaveValue("Kablo sığmadı.");
  await user.type(note, "  ");
  await user.click(send);
  expect(submit.mock.calls[0][1].request_id).toBeTruthy();
  expect(submit.mock.calls[1]).toEqual(submit.mock.calls[0]);
  await user.type(note, " Çok kalın.");
  await user.click(send);
  expect(submit.mock.calls[2][1].request_id).not.toEqual(
    submit.mock.calls[0][1].request_id,
  );
});

async function photoTrial() {
  const user = userEvent.setup();
  const submit = vi.fn(demo.submit).mockRejectedValue(new TypeError("lost"));
  const card = await demo.detail(36);
  const cancel = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:test";
      static revokeObjectURL = vi.fn();
    },
  );
  render(
    <Providers api={{ ...demo, submit }}>
      <TrialForm card={card} onSuccess={vi.fn()} onCancel={cancel} />
    </Providers>,
  );
  const picker = screen.getByLabelText("Fotoğraf");
  const file = new File(["photo"], "photo.png", { type: "image/png" });
  const send = screen.getByText("Sonucu paylaş");
  async function fill() {
    await user.click(screen.getAllByRole("radio")[0]);
    await user.type(screen.getByLabelText("Kısa not"), "Dar geldi.");
  }
  return { user, submit, picker, file, send, fill, cancel };
}

it("moves focus to the first error only after submission", async () => {
  const { user, picker, file, send } = await photoTrial();
  const radios = screen.getAllByRole("radio");
  const note = screen.getByLabelText("Kısa not");
  await user.upload(picker, file);
  await user.click(send);
  expect(radios[0]).toHaveFocus();
  await user.click(radios[1]);
  expect(radios[1]).toHaveFocus();
  const alt = screen.getByLabelText("Fotoğraf açıklaması");
  await user.type(alt, "Kırmızı");
  expect(alt).toHaveFocus();
  expect(alt).toHaveValue("Kırmızı");
  await user.click(send);
  expect(note).toHaveFocus();
});

it("says that the result is uncertain before leaving with a photo", async () => {
  const { user, submit, picker, file, send, fill } = await photoTrial();
  await fill();
  await user.upload(picker, file);
  await user.click(screen.getByText("Vazgeç"));
  expect(screen.getByRole("dialog")).not.toHaveTextContent(/doğrulanamadı/);
  await user.click(screen.getByText("Yazmaya devam et"));
  await user.click(screen.getByLabelText("Evet"));
  await user.click(send);
  expect(submit).toHaveBeenCalledOnce();
  await user.click(screen.getByText("Vazgeç"));
  expect(screen.getByRole("dialog")).toHaveAccessibleName(
    "Paylaşım sonucu doğrulanamadı. Çıkarsan fotoğraf ve formdaki bilgiler silinecek.",
  );
});

it("guards photo-only edits and requires explicit removal before text-only sharing", async () => {
  const { user, submit, picker, file, send, fill, cancel } = await photoTrial();
  await user.upload(picker, file);
  await user.click(screen.getByText("Vazgeç"));
  expect(cancel).not.toHaveBeenCalled();
  await user.click(screen.getByText("Yazmaya devam et"));
  await fill();
  fireEvent.change(picker, { target: { files: [file, file] } });
  await user.click(send);
  expect(submit).not.toHaveBeenCalled();
  expect(picker).toHaveFocus();
  await user.click(screen.getByText("Fotoğrafı kaldır"));
  await user.click(send);
  expect(submit.mock.calls[0][1]).toEqual({
    note: "Dar geldi.",
    outcome: "positive",
    request_id: expect.any(String),
  });
});

it("keeps UUID and File on a lost confirmation, blocks unchanged 409s and allows a photo-only change", async () => {
  const { user, submit, picker, file, send, fill } = await photoTrial();
  await fill();
  await user.upload(picker, file);
  await user.click(send);
  expect(screen.getByLabelText("Evet")).toHaveFocus();
  await user.click(screen.getByLabelText("Hayır"));
  const alt = screen.getByLabelText("Fotoğraf açıklaması");
  await user.type(alt, " Kırmızı ");
  const pending = Promise.withResolvers<Trial>();
  submit.mockReturnValueOnce(pending.promise);
  await user.dblClick(send);
  expect(submit).toHaveBeenCalledOnce();
  await act(async () => pending.reject(new TypeError("lost")));
  await user.type(alt, " ");
  submit.mockRejectedValueOnce(new ApiError(409));
  await user.click(send);
  const first = submit.mock.calls[0][1];
  expect(first.photo).toBe(file);
  expect(first).toMatchObject({
    photo_alt: "Kırmızı",
    photo_equivalent: false,
  });
  expect(submit.mock.calls[1][1]).toBe(first);
  await user.type(alt, " ");
  expect(send).toBeDisabled();
  const next = new File(["photo"], file.name, { type: file.type });
  await user.upload(picker, next);
  expect(alt).toHaveValue("");
  await user.click(screen.getByLabelText("Hayır"));
  await user.type(alt, "Kırmızı");
  await user.click(send);
  expect(submit.mock.calls[2][1].photo).toBe(next);
  expect(submit.mock.calls[2][1].request_id).not.toBe(first.request_id);
});
