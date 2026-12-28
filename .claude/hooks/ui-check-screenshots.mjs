// PreToolUse hook for the `ui-check` subagent (.claude/agents/ui-check.md): every screenshot or
// saved page snapshot goes into .playwright-mcp/, which git ignores. Playwright MCP resolves a
// named file against the project root. Anything else is refused with exit code 2.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const filename = input.tool_input?.filename;

const refuse = (why) => {
  process.stderr.write(
    `${why} Name every file \`.playwright-mcp/ui-check-<screen>-<theme>-<width>.png\`, ` +
      "for example `.playwright-mcp/ui-check-discover-dark-390.png`.",
  );
  process.exit(2);
};

// A page snapshot without a file name only comes back as text, so it is fine.
if (filename === undefined && (input.tool_name ?? "").endsWith("browser_snapshot")) process.exit(0);
if (typeof filename !== "string" || filename === "") refuse("A screenshot needs a file name.");

const path = filename.replace(/\\/g, "/");
if (!/^\.playwright-mcp\/ui-check-[\w.-]+$/.test(path) || path.includes("..")) {
  refuse(`\`${filename}\` is outside .playwright-mcp/.`);
}
