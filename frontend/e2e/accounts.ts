import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import type { AuthorCard } from "../lib/types";

type Guest = number | "new" | "expired" | "reviewer" | "pilot-member";

/** Every call starts Python in the container, so ask for all guests at once. */
export function invitations(...guests: Guest[]) {
  const output = execFileSync(
    "docker",
    [
      "exec",
      process.env.ELSEFORM_E2E_API_CONTAINER ?? "elseform-e2e-api-1",
      "python",
      "-m",
      "tests.seed",
      ...guests.map((guest) =>
        typeof guest === "string" ? "--" + guest : String(guest),
      ),
    ],
    { encoding: "utf8" },
  );
  return output.trim().split(/\r?\n/);
}

export function invitation(guest: Guest = "new") {
  return invitations(guest)[0];
}

export async function signIn(page: Page, token = invitation()) {
  const response = await page.request.post("/api/invites/accept", {
    data: { name: "Aslı", token },
    headers: { Origin: "http://127.0.0.1:3105" },
  });
  expect(response.status()).toBe(200);
  const account: { id: number } = await response.json();
  return account.id;
}

// Let Chromium send the original multipart bytes. Replaying a routed
// request through route.fetch() can drop the file part.
export async function loseFirstConfirmation(page: Page) {
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = async (...args) => {
      const response = await original(...args);
      if (args[1]?.method === "POST" && response.ok) {
        window.fetch = original;
        await response.arrayBuffer();
        throw new TypeError("Connection lost");
      }
      return response;
    };
  });
}

async function writeHeaders(page: Page) {
  const response = await page.request.get("/api/me/cards");
  return {
    "X-CSRF-Token": response.headers()["x-csrf-token"],
    Origin: "http://127.0.0.1:3105",
  };
}

/** Prepares a state that the scenario itself does not check. */
export async function post<T>(page: Page, path: string, data?: unknown) {
  const response = await page.request.post("/api" + path, {
    headers: await writeHeaders(page),
    data,
  });
  expect(response.ok()).toBe(true);
  return (await response.json()) as T;
}

export async function createCard(page: Page, title: string) {
  const response = await page.request.post("/api/cards", {
    headers: await writeHeaders(page),
    multipart: {
      category: "food",
      title,
      difference: "Limon ekledim.",
      steps: "Nohut ve limonu karıştır.",
      photo_equivalent: "true",
      request_id: crypto.randomUUID(),
      photo: {
        name: "food.webp",
        mimeType: "image/webp",
        buffer: readFileSync("../backend/tests/fixtures/food.webp"),
      },
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as AuthorCard;
}

/** Skips the pending cards that other tests left before this one. */
export async function openInQueue(page: Page, title: string) {
  await page.goto("/review");
  // The queue can hold dozens of cards, so skip inside the page, one per frame.
  await page.waitForFunction((wanted) => {
    if (document.querySelector("article h2")?.textContent === wanted)
      return true;
    for (const button of document.querySelectorAll("button"))
      if (button.textContent === "Sonraki kart") button.click();
    return false;
  }, title);
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
}
