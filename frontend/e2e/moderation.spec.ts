import { expect, test as base, type Page } from "@playwright/test";
import {
  createCard,
  invitations,
  loseFirstConfirmation,
  openInQueue,
  post,
  signIn,
} from "./accounts";

type Role = "new" | "reviewer";
const test = base.extend<{ join: (...roles: Role[]) => Promise<Page[]> }>({
  join: async ({ browser, baseURL }, use) => {
    const pages: Page[] = [];
    await use((...roles) =>
      Promise.all(
        invitations(...roles).map(async (token) => {
          const page = await browser.newPage({ baseURL });
          pages.push(page);
          await signIn(page, token);
          return page;
        }),
      ),
    );
    await Promise.all(pages.map((page) => page.close()));
  },
});

const lost = "İçerik artık erişilebilir değil";
const approve = (page: Page) => page.getByRole("button", { name: "Onayla" });

async function publish(author: Page, reviewer: Page) {
  const card = await createCard(author, "Yayın " + crypto.randomUUID());
  await post(reviewer, "/cards/" + card.id + "/reviews", {
    submission: 1,
    decision: "approved",
  });
  return card;
}
async function writeTrial(page: Page, note: string) {
  await page.getByRole("button", { name: /denedim/i }).click();
  await page.getByRole("radio").first().check();
  await page.getByLabel("Kısa not").fill(note);
}

test("a card is rejected, corrected, approved, published and archived", async ({
  join,
}) => {
  const [author, reviewer, participant] = await join("new", "reviewer", "new");
  const title = "Limonlu nohut " + crypto.randomUUID();
  const card = await createCard(author, title);
  const reason = "Süreyi ekle " + crypto.randomUUID();

  await openInQueue(reviewer, title);
  await reviewer.getByRole("button", { name: "Reddet" }).click();
  await reviewer.getByLabel("Gerekçe").fill(reason);
  await reviewer.getByRole("button", { name: "Reddet" }).click();
  await expect(reviewer.getByRole("status")).toContainText("Kart reddedildi");
  await expect(reviewer.getByText(title)).toHaveCount(0);

  await author.goto("/mine");
  await expect(author.getByText(reason)).toBeVisible();
  await author
    .getByRole("button", { name: /^Düzeltip yeniden gönder/ })
    .click();
  await author.getByLabel("Tahmini dakika").fill("12");
  await author
    .getByLabel("Fotoğrafı değiştir")
    .setInputFiles("../backend/tests/fixtures/life-hacks.webp");
  await author.getByLabel("Hayır").check();
  await author.getByLabel("Fotoğraf açıklaması").fill("Yeni fotoğraf");
  await author
    .getByRole("button", { name: "Yeniden incelemeye gönder" })
    .click();
  await expect(author.getByRole("status")).toHaveText(
    "Kart yeniden incelemede",
  );

  await openInQueue(reviewer, title);
  await expect(reviewer.getByText(reason)).toBeVisible();
  await expect(reviewer.getByText("12 dakika")).toBeVisible();
  await expect(reviewer.getByAltText("Yeni fotoğraf")).toHaveAttribute(
    "src",
    /\?v=2$/,
  );
  await approve(reviewer).click();
  await expect(reviewer.getByRole("status")).toContainText("Kart onaylandı");

  await participant.goto("/");
  await participant
    .getByRole("button", { name: "Kaydet — " + title, exact: true })
    .click();
  await expect(participant.getByRole("status")).toHaveText("Kaydedildi");

  await author.reload();
  await expect(author.getByText("Yayında")).toBeVisible();
  await expect(
    author.getByRole("button", { name: /^Düzeltip yeniden gönder/ }),
  ).toHaveCount(0);
  await author.getByRole("button", { name: /^Arşivle/ }).click();
  await author
    .getByRole("dialog")
    .getByRole("button", { name: "Arşivle" })
    .click();
  await expect(author.getByRole("status")).toHaveText("Kart arşivlendi");
  await author.getByRole("link", { name: title }).click();
  await expect(author.getByText("Arşivlendi", { exact: true })).toBeVisible();
  await expect(author.getByRole("button")).toHaveCount(0);

  for (const path of ["/", "/saved"]) {
    await participant.goto(path);
    await expect(participant.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(participant.getByText(title)).toHaveCount(0);
  }
  await participant.goto("/cards/" + card.id);
  await expect(participant.getByText(lost)).toBeVisible();
});

test("a card cannot be approved while its photo is blocked", async ({
  join,
}) => {
  const [author, reviewer] = await join("new", "reviewer");
  const title = "Fotoğrafsız " + crypto.randomUUID();
  await createCard(author, title);
  await reviewer.route("**/api/cards/*/photo*", (route) => route.abort());
  await openInQueue(reviewer, title);
  await expect(
    reviewer.getByText("Fotoğraf yüklenemedi", { exact: true }),
  ).toBeVisible();
  await expect(approve(reviewer)).toBeDisabled();
  await expect(approve(reviewer)).toHaveAccessibleDescription(/onaylanamaz/);
  await expect(reviewer.getByRole("button", { name: "Reddet" })).toBeEnabled();
  await reviewer.unroute("**/api/cards/*/photo*");
  await openInQueue(reviewer, title);
  await expect(approve(reviewer)).toBeEnabled();
});

for (const tried of [true, false]) {
  test(
    "archiving during an open trial keeps the note for " +
      (tried ? "an earlier trier" : "someone without archive access"),
    async ({ join }) => {
      const [author, reviewer, participant] = await join(
        "new",
        "reviewer",
        "new",
      );
      const card = await publish(author, reviewer);
      if (tried)
        await post(participant, "/cards/" + card.id + "/trials", {
          request_id: crypto.randomUUID(),
          note: "İlk deneme",
          outcome: "positive",
        });
      await participant.goto("/");
      await participant.getByRole("link", { name: card.title }).click();
      await writeTrial(participant, "Gönderilmemiş not");
      await post(author, "/cards/" + card.id + "/archive");
      await participant.getByRole("button", { name: "Sonucu paylaş" }).click();
      const dialog = participant.getByRole("dialog");
      const note = dialog.getByLabel("Kısa not");
      await expect(note).toHaveAttribute("readonly", "");
      await expect(note).toHaveValue("Gönderilmemiş not");
      await expect(note).toBeFocused();
      await expect(dialog).toHaveAccessibleName(tried ? card.title : lost);
      await expect(dialog.getByText("İlk deneme")).toHaveCount(tried ? 1 : 0);
      await expect(dialog.getByText(/arşiv/i)).toHaveCount(tried ? 2 : 0);
      await expect(participant.locator("#card-" + card.id)).toHaveCount(0);
    },
  );
}

test("a trial saved before archiving is confirmed by sending it again", async ({
  join,
}) => {
  const [author, reviewer, participant] = await join("new", "reviewer", "new");
  const card = await publish(author, reviewer);
  const note = "Arşivden önce " + crypto.randomUUID();
  await participant.goto("/cards/" + card.id);
  await writeTrial(participant, note);
  await loseFirstConfirmation(participant);
  const send = participant.getByRole("button", { name: "Sonucu paylaş" });
  await send.click();
  await expect(participant.getByRole("main").getByRole("alert")).toContainText(
    "doğrulanamadı",
  );
  await post(author, "/cards/" + card.id + "/archive");
  await participant.getByRole("button", { name: /^Kaydet/ }).click();
  await expect(
    participant.getByText("Arşivlendi", { exact: true }),
  ).toBeFocused();
  await expect(participant.getByText(/Notun paylaşılmadı/)).toHaveCount(0);
  await send.click();
  await expect(
    participant.getByRole("heading", { name: "Denemeler" }),
  ).toBeFocused();
  await expect(
    participant.getByRole("listitem").filter({ hasText: note }),
  ).toHaveCount(1);
  await expect(participant.getByLabel("Kısa not")).toHaveCount(0);
});

test("closing a card also closes its open photo address", async ({ join }) => {
  const [author, reviewer, participant] = await join("new", "reviewer", "new");
  const card = await publish(author, reviewer);
  await participant.goto("/cards/" + card.id);
  const src = await participant
    .getByRole("main")
    .locator("img")
    .getAttribute("src");
  expect((await participant.request.get(src!)).status()).toBe(200);
  await expect(
    participant.getByRole("button", { name: "Güvenlik nedeniyle kapat" }),
  ).toHaveCount(0);

  await reviewer.goto("/");
  await reviewer.getByRole("link", { name: card.title }).click();
  await reviewer
    .getByRole("button", { name: "Güvenlik nedeniyle kapat" })
    .click();
  await reviewer.getByLabel("Gerekçe").fill("Tehlikeli adım");
  await reviewer.getByRole("button", { name: "Kartı kapat" }).click();
  await expect(
    reviewer.getByRole("heading", { name: "Kart kapatıldı" }),
  ).toBeFocused();
  await expect(reviewer.locator("#card-" + card.id)).toHaveCount(0);
  await reviewer.keyboard.press("Escape");
  await expect(reviewer.getByRole("dialog")).toHaveCount(0);
  await expect(reviewer.locator(":focus")).toHaveCount(1);

  for (const page of [author, reviewer, participant])
    expect((await page.request.get(src!)).status()).toBe(404);
  await participant.getByRole("button", { name: /^Kaydet/ }).click();
  await expect(participant.getByText(lost)).toBeVisible();
  await expect(participant.getByText(card.title)).toHaveCount(0);
  await author.goto("/mine");
  await expect(author.getByText("Henüz kart paylaşmadın.")).toBeVisible();
});

test("a participant can neither see nor open the review queue", async ({
  join,
}) => {
  const [page] = await join("new");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Kartlarım" })).toBeVisible();
  await expect(page.getByRole("link", { name: "İnceleme" })).toHaveCount(0);
  await page.goto("/review");
  await expect(page.getByText(lost)).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
});
