import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

export function invitation(userId?: number | "expired") {
  const target = userId === "expired" ? "--expired" : userId;
  return execFileSync(
    "docker",
    [
      "exec",
      process.env.ELSEFORM_E2E_API_CONTAINER ?? "elseform-e2e-api-1",
      "python",
      "-m",
      "tests.seed",
      ...(target === undefined ? [] : [String(target)]),
    ],
    { encoding: "utf8" },
  ).trim();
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
