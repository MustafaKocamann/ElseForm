// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "../app/providers";
import { ReviewQueue } from "../components/reviews/ReviewQueue";
import { ApiError } from "../lib/api";
import { destinations } from "../lib/navigation";
import type {
  DecisionInput,
  Page,
  PendingCard,
  ReviewView,
} from "../lib/types";
import { demo } from "./fixtures/demo";

afterEach(cleanup);

const base: PendingCard = {
  id: 1,
  category: "food",
  title: "Kart 1",
  difference: "Limon ekledim",
  materials: "Nohut",
  steps: "Karıştır",
  minutes: 12,
  photo: "/api/cards/1/photo",
  photo_alt: "Kenarda limon var",
  photo_equivalent: false,
  status: "pending",
  published_at: null,
  submission: 1,
  reason: null,
  author: "Deniz",
  previous_reason: null,
};
function pendingCard(id: number, extra: Partial<PendingCard> = {}) {
  return {
    ...base,
    id,
    title: "Kart " + id,
    photo: "/api/cards/" + id + "/photo",
    ...extra,
  };
}
function page(
  items: PendingCard[],
  next_cursor: string | null = null,
): Page<PendingCard> {
  return { items, next_cursor };
}
const empty = page([]);

function setup(first: Page<PendingCard>, ...later: Page<PendingCard>[]) {
  const user = userEvent.setup();
  const pending =
    vi.fn<(cursor: string | null) => Promise<Page<PendingCard>>>();
  for (const value of later) pending.mockResolvedValueOnce(value);
  const decide = vi.fn<
    (id: number, input: DecisionInput) => Promise<ReviewView>
  >(demo.decide);
  render(
    <Providers api={{ ...demo, pending, decide }}>
      <ReviewQueue first={first} />
    </Providers>,
  );
  return { user, pending, decide };
}
const button = (name: string) => screen.getByRole("button", { name });
const title = (id: number) =>
  screen.findByRole("heading", { name: "Kart " + id });
const image = () => screen.getByAltText("Kenarda limon var");
async function finishPhoto(width = 720) {
  Object.defineProperty(image(), "naturalWidth", { value: width });
  // next/image reports the event after decoding the photo.
  await act(async () => {
    fireEvent.load(image());
  });
}
async function reject(
  user: ReturnType<typeof userEvent.setup>,
  reason = "Süre eksik",
) {
  await user.click(button("Reddet"));
  await user.type(screen.getByLabelText("Gerekçe"), reason);
  await user.click(button("Reddet"));
}

it("shows the whole submission with its author and previous reason", async () => {
  setup(page([pendingCard(1, { submission: 3, previous_reason: "Adım yok" })]));
  await title(1);
  for (const text of [
    /Deniz/,
    /Food/,
    "Limon ekledim",
    /Nohut/,
    "Karıştır",
    /12 dakika/,
    /Adım yok/,
  ])
    expect(screen.getByText(text)).toBeVisible();
  expect(image()).toHaveAttribute(
    "src",
    expect.stringMatching(/\/api\/cards\/1\/photo\?v=3$/),
  );
});

it("enables approval only after this photo has loaded", async () => {
  const { user, decide } = setup(page([pendingCard(1)]), empty);
  expect(button("Onayla")).toBeDisabled();
  expect(button("Onayla")).toHaveAccessibleDescription(/fotoğraf/i);
  await finishPhoto();
  expect(button("Onayla")).toBeEnabled();
  await user.click(button("Onayla"));
  expect(decide.mock.calls).toEqual([
    [1, { submission: 1, decision: "approved" }],
  ]);
});

it("does not treat a broken photo as loaded", async () => {
  // next/image also reports a load when a broken photo finished early.
  setup(page([pendingCard(1)]));
  await finishPhoto(0);
  expect(button("Onayla")).toBeDisabled();
});

it("lets a reviewer reject or skip but not approve after the photo fails", async () => {
  const { user, decide } = setup(page([pendingCard(1), pendingCard(2)]));
  fireEvent.error(image());
  expect(await screen.findByText(/Fotoğraf yüklenemedi ·/)).toBeVisible();
  expect(button("Onayla")).toBeDisabled();
  expect(button("Onayla")).toHaveAccessibleDescription(/yüklenemedi/);
  expect(button("Sonraki kart")).toBeEnabled();
  await reject(user);
  expect(decide).toHaveBeenCalledWith(1, {
    submission: 1,
    decision: "rejected",
    reason: "Süre eksik",
  });
  await title(2);
});

it("announces the result, focuses the next card and waits for its photo", async () => {
  const { user } = setup(page([pendingCard(1), pendingCard(2)]));
  await finishPhoto();
  await user.click(button("Onayla"));
  expect(await title(2)).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("Kart onaylandı");
  expect(screen.queryByText("Kart 1")).toBeNull();
  expect(button("Onayla")).toBeDisabled();
  await finishPhoto();
  expect(button("Onayla")).toBeEnabled();
});

it("waits for the new photo when the same card returns", async () => {
  const { user } = setup(
    page([pendingCard(1)]),
    page([pendingCard(1, { submission: 2, previous_reason: "Süre eksik" })]),
  );
  await finishPhoto();
  await reject(user);
  await screen.findByText(/Önceki ret gerekçesi/);
  expect(await title(1)).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("Kart reddedildi");
  expect(image()).toHaveAttribute("src", expect.stringMatching(/\?v=2$/));
  expect(button("Onayla")).toBeDisabled();
  expect(screen.queryByLabelText("Gerekçe")).toBeNull();
});

it("requires a reason of at most 500 characters", async () => {
  const { user, decide } = setup(page([pendingCard(1)]), empty);
  await user.click(button("Reddet"));
  const reason = screen.getByLabelText("Gerekçe");
  expect(reason).toHaveFocus();
  await user.type(reason, "  ");
  await user.click(button("Reddet"));
  expect(reason).toBeInvalid();
  expect(reason).toHaveFocus();
  expect(reason).toHaveAccessibleDescription(/yaz/);
  fireEvent.change(reason, { target: { value: "ş".repeat(501) } });
  await user.click(button("Reddet"));
  expect(reason).toHaveAccessibleDescription(/500/);
  expect(decide).not.toHaveBeenCalled();
  fireEvent.change(reason, { target: { value: " " + "😀".repeat(500) } });
  await user.click(button("Reddet"));
  expect(decide).toHaveBeenCalledWith(1, {
    submission: 1,
    decision: "rejected",
    reason: "😀".repeat(500),
  });
});

it("returns to the actions without deciding when rejection is cancelled", async () => {
  const { user, decide } = setup(page([pendingCard(1)]));
  await user.click(button("Reddet"));
  await user.click(button("Vazgeç"));
  expect(button("Reddet")).toHaveFocus();
  expect(screen.queryByLabelText("Gerekçe")).toBeNull();
  expect(decide).not.toHaveBeenCalled();
});

it("sends one decision while the first is in progress", async () => {
  const response = Promise.withResolvers<ReviewView>();
  const { user, decide } = setup(page([pendingCard(1), pendingCard(2)]));
  decide.mockReturnValueOnce(response.promise);
  await finishPhoto();
  await user.click(button("Onayla"));
  for (const control of screen.getAllByRole("button"))
    await user.click(control);
  expect(decide).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText("Gerekçe")).toBeNull();
  await act(async () =>
    response.resolve(
      await demo.decide(1, { submission: 1, decision: "approved" }),
    ),
  );
  await title(2);
});

it.each([new ApiError(503), new TypeError("network")])(
  "keeps the reason after %s and repeats the same decision",
  async (error) => {
    const { user, decide } = setup(page([pendingCard(1), pendingCard(2)]));
    decide.mockRejectedValueOnce(error);
    await reject(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(/tekrar/i);
    expect(screen.getByLabelText("Gerekçe")).toHaveValue("Süre eksik");
    await user.click(button("Reddet"));
    await title(2);
    expect(decide.mock.calls[1]).toEqual(decide.mock.calls[0]);
  },
);

it.each([409, 404])(
  "removes a card whose decision gets %i and explains why",
  async (status) => {
    const { user, decide } = setup(page([pendingCard(1), pendingCard(2)]));
    decide.mockRejectedValueOnce(new ApiError(status));
    await finishPhoto();
    await user.click(button("Onayla"));
    expect(await title(2)).toHaveFocus();
    expect(screen.queryByText("Kart 1")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/durumu değişti/);
  },
);

it("reads the next page and then the start once more before it is empty", async () => {
  const { user, pending } = setup(
    page([pendingCard(1)], "next"),
    page([pendingCard(2)]),
    page([pendingCard(3, { submission: 2 })]),
    empty,
  );
  for (const id of [1, 2, 3]) {
    await title(id);
    expect(screen.queryByText("İncelenecek kart yok")).toBeNull();
    await reject(user);
  }
  await screen.findByText("İncelenecek kart yok");
  expect(pending.mock.calls).toEqual([["next"], [null], [null]]);
  expect(screen.getByRole("heading", { name: "İnceleme" })).toHaveFocus();
});

it("reads the start again when the next page is already empty", async () => {
  const { user, pending } = setup(
    page([pendingCard(1)], "next"),
    empty,
    page([pendingCard(3, { submission: 2 })]),
  );
  await reject(user);
  expect(await title(3)).toHaveFocus();
  expect(pending.mock.calls).toEqual([["next"], [null]]);
});

it("counts skipped cards across pages and offers them again", async () => {
  const cards = [pendingCard(1), pendingCard(2)];
  const { user, decide, pending } = setup(
    page([cards[0]], "next"),
    page([cards[1]]),
    // The whole queue is read again, and both pages hold only skipped cards.
    page([cards[0]], "next"),
    page([cards[1]]),
    page([cards[0]], "next"),
  );
  await user.click(button("Sonraki kart"));
  expect(await title(2)).toHaveFocus();
  await user.click(button("Sonraki kart"));
  expect(await screen.findByText(/2 atlanan kart/)).toBeVisible();
  expect(screen.queryByText("İncelenecek kart yok")).toBeNull();
  await user.click(button("Atlananları yeniden göster"));
  expect(await title(1)).toHaveFocus();
  expect(decide).not.toHaveBeenCalled();
  expect(pending.mock.calls).toEqual([["next"], [null], ["next"], [null]]);
});

it("shows a skipped card again after its author resubmits it", async () => {
  const { user } = setup(
    page([pendingCard(1)]),
    page([pendingCard(1, { submission: 3 })]),
  );
  await user.click(button("Sonraki kart"));
  await waitFor(() =>
    expect(image()).toHaveAttribute("src", expect.stringMatching(/\?v=3$/)),
  );
});

it("offers a retry instead of an empty queue when the next read fails", async () => {
  const { user, pending } = setup(page([pendingCard(1)], "next"));
  pending
    .mockRejectedValueOnce(new ApiError(503))
    .mockResolvedValueOnce(page([pendingCard(2)]));
  await reject(user);
  const retry = await screen.findByRole("button", { name: "Tekrar dene" });
  expect(screen.queryByText("İncelenecek kart yok")).toBeNull();
  expect(screen.queryByText("Kart 1")).toBeNull();
  await user.click(retry);
  expect(await title(2)).toHaveFocus();
  expect(pending.mock.calls).toEqual([["next"], ["next"]]);
});

it.each(["decision", "read"])(
  "clears the queue when the role is revoked before a %s",
  async (operation) => {
    const deciding = operation === "decision";
    const { user, decide, pending } = setup(
      page(deciding ? [pendingCard(1), pendingCard(2)] : [pendingCard(1)]),
    );
    if (deciding) decide.mockRejectedValueOnce(new ApiError(403));
    else pending.mockRejectedValueOnce(new ApiError(403));
    await reject(user);
    expect(
      await screen.findByText("İçerik artık erişilebilir değil"),
    ).toBeVisible();
    expect(screen.queryByText(/Kart \d/)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("İncelenecek kart yok")).toBeNull();
    expect(screen.getByRole("heading", { name: "İnceleme" })).toHaveFocus();
  },
);

it("says that the queue is empty when the server returns no card", () => {
  const { pending } = setup(empty);
  expect(screen.getByText("İncelenecek kart yok")).toBeVisible();
  expect(pending).not.toHaveBeenCalled();
});

it("links the queue only for reviewers", () => {
  const session = { csrf: "csrf", tag: "tag" };
  expect(destinations(null)).toEqual(["/saved"]);
  expect(destinations(session)).toEqual(["/saved", "/cards/new", "/mine"]);
  expect(destinations({ ...session, reviewer: true })).toContain("/review");
});
