// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { PhotoInput } from "../components/ui/PhotoInput";
import { Photo } from "../components/cards/CardPreview";
import { type PhotoFields, photoUpload, samePhoto } from "../lib/photo-schema";
import { trialSchema } from "../lib/trial-schema";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Picker() {
  const [value, setValue] = useState<PhotoFields>({});
  return <PhotoInput value={value} errors={{}} onChange={setValue} />;
}

it("rejects multiple or oversized files, resets the picker and releases every preview", () => {
  const revoke = vi.fn();
  const create = vi
    .fn()
    .mockReturnValueOnce("blob:1")
    .mockReturnValueOnce("blob:2")
    .mockReturnValueOnce("blob:3");
  vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
  const { unmount } = render(<Picker />);
  const picker = screen.getByLabelText("Fotoğraf");
  const file = new File([new Uint8Array(5_000_000)], "photo.jpg");
  function select(...files: File[]) {
    fireEvent.change(picker, { target: { files } });
  }
  select(file, file);
  expect(picker).toHaveAccessibleDescription(/Yalnızca bir/);
  select(new File([file, "x"], "photo.jpg"));
  expect(picker).toBeInvalid();
  expect(create).not.toHaveBeenCalled();
  select(file);
  expect(picker).toHaveValue("");
  expect(screen.getByRole("img")).toHaveAttribute("src", "blob:1");
  fireEvent.click(screen.getByLabelText("Hayır"));
  fireEvent.change(screen.getByLabelText("Fotoğraf açıklaması"), {
    target: { value: "Eski" },
  });
  const replacement = new File(["new"], "photo.jpg");
  select(replacement);
  expect(revoke).toHaveBeenCalledWith("blob:1");
  expect(screen.getByLabelText("Hayır")).not.toBeChecked();
  expect(screen.getByLabelText("Fotoğraf açıklaması")).toHaveValue("");
  fireEvent.click(screen.getByText("Fotoğrafı kaldır"));
  expect(revoke).toHaveBeenCalledWith("blob:2");
  expect(screen.queryByLabelText("Hayır")).toBeNull();
  select(replacement);
  unmount();
  expect(revoke).toHaveBeenCalledWith("blob:3");
  expect(revoke).toHaveBeenCalledTimes(3);
});

it("requires an explicit declaration and validates trimmed code points and NULs", () => {
  const trial = {
    outcome: "positive",
    note: "Deneme",
    photo: new File(["test"], "1.png"),
  };
  const unique = { ...trial, photo_equivalent: false };
  const full = { ...unique, photo_alt: "  " + "🌱".repeat(350) + " " };
  const valid = (row: unknown) => trialSchema.safeParse(row).success;
  expect(valid(trial)).toBe(false);
  expect(valid({ ...trial, photo: "multiple" })).toBe(false);
  expect(valid({ ...unique, photo_alt: "   " })).toBe(false);
  expect(valid({ ...unique, photo_alt: "A\0" })).toBe(false);
  expect(valid(full)).toBe(true);
  expect(valid({ ...full, note: "A\0" })).toBe(false);
  expect(valid({ ...full, photo_alt: full.photo_alt + "x" })).toBe(false);
  expect(valid({ ...trial, photo_equivalent: true })).toBe(true);
  expect(
    valid({ ...full, photo_equivalent: true, photo_alt: "x".repeat(351) }),
  ).toBe(false);
  expect(samePhoto(full, photoUpload(full))).toBe(true);
});

it("retains unique information after failure, resets for a new URL and hides redundant text", () => {
  const metadata = { photo_equivalent: false, photo_alt: "Düğümler çapraz" };
  const { rerender } = render(<Photo src="/one" metadata={metadata} />);
  fireEvent.error(screen.getByRole("img", { name: metadata.photo_alt }));
  expect(
    screen.getByText(/Fotoğraf yüklenemedi.*Düğümler çapraz/),
  ).toBeVisible();
  rerender(
    <Photo src="/two" metadata={{ ...metadata, photo_equivalent: null }} />,
  );
  expect(screen.getByRole("img", { name: metadata.photo_alt })).toBeVisible();
  rerender(
    <Photo src="/two" metadata={{ ...metadata, photo_equivalent: true }} />,
  );
  expect(screen.getByAltText("")).toBeVisible();
  rerender(<Photo src="/one" metadata={metadata} />);
  expect(screen.getByRole("img", { name: metadata.photo_alt })).toBeVisible();
});
