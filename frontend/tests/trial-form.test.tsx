// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";

import { demo } from "./fixtures/demo";
vi.mock("../lib/api",async()=>({api:(await import("./fixtures/demo")).demo}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

import { TrialForm } from "../components/trials/TrialForm";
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
      <Providers>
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

import { api } from "../lib/api";
it("preserves the note and key on a lost response and changes the key on editing", async () => {
  const card = await demo.detail(36);
  const submit = vi
    .spyOn(api, "submit")
    .mockRejectedValue(new TypeError("offline"));
  const user = userEvent.setup();
  render(
    <Providers>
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
  await user.click(send);
  expect(submit.mock.calls[0][1].request_id).toBeTruthy();
  expect(submit.mock.calls[1]).toEqual(submit.mock.calls[0]);
  await user.type(note, " Çok kalın.");
  await user.click(send);
  expect(submit.mock.calls[2][1].request_id).not.toEqual(
    submit.mock.calls[0][1].request_id,
  );
});
