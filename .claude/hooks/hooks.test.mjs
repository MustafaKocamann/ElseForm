// Run from the repository root: node --test .claude/hooks/hooks.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const run = (hook, tool_name, tool_input) =>
  spawnSync(process.execPath, [join(here, hook)], { input: JSON.stringify({ tool_name, tool_input }), encoding: "utf8" });

const guard = (command, tool = "Bash") => {
  const { status, stdout, stderr } = run("guard-approvals.mjs", tool, { command });
  assert.equal(status, 0, stderr);
  return stdout ? JSON.parse(stdout).hookSpecificOutput.permissionDecision : "pass";
};

const GUARD = {
  deny: [
    "git push",
    "git push origin main",
    "cd x && git -C . push --force",
    'git "push"',
    "git.exe push",
    'bash -c "git push"',
    "npm test; git push",
    "git commit --no-verify -m x",
    "git commit -nm x",
    "git -c core.hooksPath=/dev/null commit -m x",
    "docker push repo/x",
    "npm publish",
    "timeout 60 git push",
    "timeout -k 5 60s git push origin main",
    "nohup git push &",
    "git subtree push --prefix x origin y",
    "git lfs push origin main",
    "cat <<EOF && git push\nhi\nEOF",
  ],
  ask: [
    "gh pr create --fill",
    "gh pr merge 12 --squash",
    "gh release create v1",
    "git reset --hard HEAD~1",
    "git clean -fd",
    "git checkout -- a.ts",
    "git restore a.ts",
    "git branch -D old",
    "git commit --amend --no-edit",
    "git rebase main",
    "git stash drop",
    "gh pr comment 3 --body hi",
    "gh api -X DELETE repos/x/y",
    "gh workflow run ci.yml",
    "docker compose down -v",
    "docker compose -p elseform down --volumes",
    "docker volume rm elseform_db",
    "docker compose exec -T api alembic downgrade 0003",
    'docker compose exec db psql -c "DROP TABLE cards"',
    "rm -rf docs",
    "rm -rf node_modules/../docs",
    'rm -rf "my folder"',
    "Remove-Item -Recurse -Force docs",
    "git checkout README.md",
    "git checkout docs",
    "git checkout HEAD a.ts",
    "git branch -d -f old",
    "find . -name x -delete",
    'echo "DELETE FROM cards" | docker compose exec -T db psql',
    "uv run python - <<'PY'\nsession.execute('delete from cards')\nPY",
  ],
  pass: [
    "git status",
    "git stash push -m wip",
    "git add a.md && git commit -m 'docs: explain git push'",
    "git commit -m \"$(cat <<'MSG'\nfix: never git push or git reset --hard\nCo-Authored-By: X <x@example.com>\nMSG\n)\"",
    "git log --oneline -n 5",
    "git restore --staged a.ts",
    "git clean -n",
    "git switch -c feature",
    "git grep -n 'rm -rf docs'",
    "gh pr view 3 --json state",
    "gh run watch 1",
    "gh api repos/x/y",
    "docker compose up --build -d --wait",
    "docker compose down",
    "docker compose -p elseform-e2e -f compose.yaml -f compose.e2e.yaml down -v",
    "rm -rf frontend/.next frontend/test-results",
    "rm file.txt",
    "uv run pytest",
    "npm run test:e2e",
    "git checkout main",
    "git checkout docs/opus-5-6-optimizasyon 2>&1",
    "git checkout -b feature main",
    "git branch -d merged",
    "timeout 60 git status",
    "find . -name x",
    'rg "session.execute|delete from" backend/app',
    'git commit -m "docs: psql drop table notu"',
  ],
};
for (const [expected, commands] of Object.entries(GUARD)) {
  test(`guard-approvals: ${expected}`, () => {
    for (const command of commands) assert.equal(guard(command), expected, command);
  });
}
test("guard-approvals: PowerShell and unreadable input", () => {
  assert.equal(guard("git add a; git push", "PowerShell"), "deny");
  assert.equal(guard("git commit -m @'\nfix: mention git push\n'@", "PowerShell"), "pass");
  assert.equal(spawnSync(process.execPath, [join(here, "guard-approvals.mjs")], { input: "x" }).status, 2);
});

test("block-env-edits", () => {
  const status = (tool, input) => run("block-env-edits.mjs", tool, input).status;
  for (const file_path of [".env", "C:\\x\\.env.local", "frontend/.ENV"]) assert.equal(status("Write", { file_path }), 2, file_path);
  for (const file_path of [".env.example", "docs/env.md"]) assert.equal(status("Edit", { file_path }), 0, file_path);
  const shell = {
    2: ["cp .env.example .env", "echo A=1 >> .env", "echo A=1 >.env", "sed -i s/a/b/ .env", "Set-Content .env 'A=1'", "'A=1' | Out-File -FilePath .env", "Remove-Item .env",
      "cat <<EOF > .env\nA=1\nEOF", "echo A=1 | tee .env", "sed -E -i s/a/b/ .env", "cp .env /tmp/x", "cp a 'C:/My Docs/.env'", 'bash -c "echo A=1 > .env"', "[IO.File]::WriteAllText('.env', 'A=1')", "cat .env > .env.bak"],
    0: ["cat .env.example", "docker compose --env-file .env up 2>/dev/null", "git commit -m 'docs: .env setup\n\nCo-Authored-By: X <x@example.com>'", "cp a b",
      "ls -la .env > /tmp/out", "test -f .env && cp a b", "git commit -m 'docs: .env -> settings'", "cat > notes.md <<'EOF'\ncp .env.example .env\nEOF", "rg 'rm .env' docs > out.txt"],
  };
  for (const [expected, commands] of Object.entries(shell))
    for (const command of commands) assert.equal(status(/-Item|-Content|Out-File/.test(command) ? "PowerShell" : "Bash", { command }), Number(expected), command);
});

test("reviewer-read-only", () => {
  const status = (command) => run("reviewer-read-only.mjs", "Bash", { command }).status;
  for (const command of ["git diff main..HEAD --stat", "git log --oneline | head -5", 'grep -nE "a\\|b" README.md', "git branch --show-current", "git log --pretty=%H"])
    assert.equal(status(command), 0, command);
  for (const command of ["git commit -m x", "git diff --output=x", 'git diff "--output=x"', "git grep --open-files-in-pager=x a", "ls; rm x", "cat \\' ; rm x \\'", "cat $(ls)", "ls > x", "npm test", "git branch new"])
    assert.equal(status(command), 2, command);
});

test("ui-check-screenshots", () => {
  const status = (tool, filename) => run("ui-check-screenshots.mjs", `mcp__plugin_playwright_playwright__${tool}`, { filename }).status;
  assert.equal(status("browser_take_screenshot", ".playwright-mcp/ui-check-discover-dark-390.png"), 0);
  assert.equal(status("browser_snapshot"), 0);
  assert.equal(status("browser_take_screenshot"), 2);
  assert.equal(status("browser_take_screenshot", "docs/x.png"), 2);
  assert.equal(status("browser_take_screenshot", ".playwright-mcp/ui-check-../../x.png"), 2);
});
