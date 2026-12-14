import { readFileSync, statSync } from "node:fs";
import { expect, it } from "vitest";

it("ships the two local fonts with their OFL notices within 160 KiB", () => {
  let bytes = 0;
  for (const [name, author] of [
    ["literata", "The Literata Project Authors"],
    ["source-sans-3", "Adobe"],
  ]) {
    const license = readFileSync(`app/fonts/${name}-LICENSE.txt`, "utf8");
    expect(license).toContain(author);
    expect(license).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(license).toContain("DISCLAIMER");
    bytes += statSync(`app/fonts/${name}.woff2`).size;
  }
  expect(bytes).toBeLessThanOrEqual(160 * 1024);
});
