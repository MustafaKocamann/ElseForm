// Stop hook: when frontend/ or backend/ has uncommitted changes, runs that side's lint and type
// checks. Tests are not run here. The first failure blocks the stop so the agent can fix it. If
// checks still fail when the agent stops again (stop_hook_active), the user gets a warning
// instead, which prevents an endless loop.
import { exec, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

const AREAS = [
  { dir: "frontend", needs: "node_modules", files: /\.(tsx?|mjs|js|json|css)$/, commands: ["npm run lint", "npm run typecheck"] },
  { dir: "backend", needs: ".venv", files: /\.(py|toml|lock)$/, commands: ["uv run --frozen ruff check .", "uv run --frozen ty check"] },
];

const status = spawnSync("git", ["-c", "core.quotepath=false", "status", "--porcelain", "-uall", "--no-renames"], {
  cwd: root,
  encoding: "utf8",
});
const changed = (status.stdout ?? "").split("\n").map((line) => line.slice(3).replace(/^"|"$/g, ""));

const run = (command, cwd) =>
  new Promise((resolve) => {
    exec(command, { cwd, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) =>
      resolve(error ? `${command}\n${`${stdout}${stderr}`.split("\n").slice(-80).join("\n")}` : null),
    );
  });

const skipped = [];
const jobs = [];
for (const { dir, needs, files, commands } of AREAS) {
  if (!changed.some((path) => path.startsWith(`${dir}/`) && files.test(path))) continue;
  const cwd = join(root, dir);
  if (existsSync(join(cwd, needs))) jobs.push(...commands.map((command) => run(command, cwd)));
  else skipped.push(`${dir}: ${needs} is missing, so its checks did not run.`);
}

const failures = (await Promise.all(jobs)).filter(Boolean);
const report = [...failures, ...skipped].join("\n\n");

if (failures.length && !input.stop_hook_active) {
  process.stdout.write(
    JSON.stringify({ decision: "block", reason: `Quick checks failed. Fix these errors, then finish the turn:\n${report}` }),
  );
} else if (report) {
  process.stdout.write(JSON.stringify({ systemMessage: `Quick checks need attention:\n${report}` }));
}
