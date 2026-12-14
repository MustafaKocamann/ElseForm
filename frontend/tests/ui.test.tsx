// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { TextField } from "../components/ui/TextField";
import { TextArea } from "../components/ui/TextArea";
import { RadioGroup } from "../components/ui/RadioGroup";
import { StatusMessage } from "../components/ui/StatusMessage";
import { AppShell } from "../components/layout/AppShell";

afterEach(cleanup);

it("prevents repeat submission and explains unavailable actions", async () => {
  const user = userEvent.setup();
  const submit = vi.fn();
  render(
    <>
      <Button pending onClick={submit}>
        Sonucu paylaş
      </Button>
      <Button disabledReason="Önce fotoğrafı yükle" onClick={submit}>
        Onayla
      </Button>
    </>,
  );
  const pending = screen.getByRole("button", { name: "Gönderiliyor…" });
  const unavailable = screen.getByRole("button", { name: "Onayla" });
  expect(pending).toBeDisabled();
  expect(unavailable).toHaveAccessibleDescription("Önce fotoğrafı yükle");
  await user.click(pending);
  await user.click(unavailable);
  expect(submit).not.toHaveBeenCalled();
});

it.each([TextField, TextArea])(
  "keeps input, label and hint when a field error changes",
  async (Field) => {
    const user = userEvent.setup();
    const props = { label: "Not", hint: "Ne oldu?" };
    const { rerender } = render(<Field {...props} />);
    const field = screen.getByRole("textbox", { name: "Not" });
    await user.type(field, "Işık");
    rerender(<Field {...props} error="Biraz daha anlat." />);
    expect(field).toHaveValue("Işık");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Ne oldu? Biraz daha anlat.");
    rerender(<Field {...props} />);
    expect(field).not.toBeInvalid();
    expect(field).toHaveAccessibleDescription("Ne oldu?");
  },
);

it("selects one named choice with the keyboard and submits its value", async () => {
  const user = userEvent.setup();
  const options = [
    { label: "İşe yaradı", value: "positive" },
    { label: "Kısmen işe yaradı", value: "mixed" },
  ];
  render(
    <form aria-label="Deneme">
      <RadioGroup label="Nasıl sonuçlandı?" name="result" options={options} />
    </form>,
  );
  expect(
    screen.getByRole("group", { name: "Nasıl sonuçlandı?" }),
  ).toBeVisible();
  expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  await user.tab();
  await user.keyboard(" {ArrowRight}");
  expect(
    screen.getByRole("radio", { name: "Kısmen işe yaradı" }),
  ).toBeChecked();
  expect(screen.getByRole("form")).toHaveFormValues({ result: "mixed" });
});

it("clears the required result when a controlled trial is reset", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const result = (value?: string) => (
    <RadioGroup
      required
      name="result"
      label="Sonuç"
      options={[
        { label: "İşe yaradı", value: "positive" },
        { label: "İşe yaramadı", value: "negative" },
      ]}
      value={value}
      onChange={onChange}
    />
  );
  const { rerender } = render(result());
  const choice = screen.getByRole("radio", { name: "İşe yaramadı" });
  await user.click(choice);
  expect(onChange).toHaveBeenCalledOnce();
  rerender(result("negative"));
  expect(choice).toBeChecked();
  expect(choice).toBeValid();
  rerender(result());
  expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  expect(choice).toBeInvalid();
});

it("updates a single live region and reserves alerts for blocking errors", () => {
  const { rerender } = render(<StatusMessage>Bekleniyor…</StatusMessage>);
  const status = screen.getByRole("status");
  rerender(<StatusMessage tone="success">Kaydedildi</StatusMessage>);
  expect(screen.getByRole("status")).toBe(status);
  expect(status).toHaveTextContent("Kaydedildi");
  rerender(<StatusMessage tone="error">Tekrar dene</StatusMessage>);
  expect(screen.queryByRole("alert")).toBeNull();
  rerender(
    <StatusMessage tone="error" urgent>
      Oturumun sona erdi.
    </StatusMessage>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Oturumun sona erdi.");
  expect(screen.queryByRole("status")).toBeNull();
});

it("names the dialog, focuses its title, and restores focus on Escape and close", async () => {
  const user = userEvent.setup();
  render(
    <Dialog title="Deneme" trigger={<Button>Aç</Button>}>
      <TextArea label="Not" />
    </Dialog>,
  );
  const trigger = screen.getByRole("button", { name: "Aç" });
  await user.click(trigger);
  expect(screen.getByRole("dialog", { name: "Deneme" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Deneme" })).toHaveFocus();
  await user.keyboard("{Escape}");
  await vi.waitFor(() => expect(trigger).toHaveFocus());
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Kapat" }));
  await vi.waitFor(() => expect(trigger).toHaveFocus());
});

it("links only available sections and shows review only with access", () => {
  const { rerender } = render(<AppShell current="/">İçerik</AppShell>);
  expect(screen.getByRole("main")).toHaveTextContent("İçerik");
  expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(
    "Keşfet",
  );
  expect(screen.queryByText("İnceleme")).toBeNull();
  expect(screen.queryByRole("link", { name: "Paylaş" })).toBeNull();
  rerender(
    <AppShell current="/review" available={["/review", "/saved"]}>
      İçerik
    </AppShell>,
  );
  expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(
    "İnceleme",
  );
  expect(screen.getByRole("link", { name: "Kaydedilenler" })).toHaveAttribute(
    "href",
    "/saved",
  );
});
