// PreToolUse hook for Bash and PowerShell: enforces "Yetki sınırları" and "Yerel commit düzeni"
// in AGENTS.md.
//   deny: push and other uploads, which belong to the user, and skipping Git hooks.
//   ask:  PRs, merges, releases, destructive and shared-state commands, which need the user's
//         explicit approval.
// It reads the command text, so it catches ordinary use, not deliberate evasion.
import { existsSync, readFileSync } from "node:fs";
import { shellSegments } from "./shell-segments.mjs";

const decide = (permissionDecision, reason) => {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision,
        permissionDecisionReason: `${reason} (AGENTS.md, .claude/hooks/guard-approvals.mjs)`,
      },
    }),
  );
  process.exit(0);
};

let raw;
try {
  raw = String(JSON.parse(readFileSync(0, "utf8")).tool_input?.command ?? "");
} catch {
  process.stderr.write("guard-approvals could not read the tool call, so it was blocked.");
  process.exit(2);
}

const segments = shellSegments(raw);

// Drops options that come before the subcommand, with their values.
const afterOptions = (words, withValue) => {
  let index = 1;
  while (words[index]?.startsWith("-")) index += withValue.includes(words[index]) ? 2 : 1;
  return words.slice(index);
};
const has = (args, pattern) => args.some((arg) => pattern.test(arg));

// `git checkout README.md` discards edits like `git restore` does; `git checkout main` does not.
const checksOutFiles = (args) => {
  if (has(args, /^(--|\.|-f|--force|-B)$/)) return true;
  if (has(args, /^(-b|--orphan|--detach|-t|--track)$/)) return false;
  const names = args.filter((arg) => !/^(-|\d?>)/.test(arg));
  return names.length > 1 || (names.length === 1 && (existsSync(names[0]) || /\.[a-z]\w{0,4}$/i.test(names[0])));
};

const REBUILT =
  /(^|[\\/])(node_modules|\.next|coverage|test-results|playwright-report|\.playwright-mcp|__pycache__|\.(pytest|ruff|mypy)_cache)([\\/]|$)|^\/tmp\/.|[\\/]AppData[\\/]Local[\\/]Temp[\\/]./i;

const denied = [];
const asked = [];

for (const words of segments) {
  const program = words[0];

  if (program === "git") {
    const [sub, ...args] = afterOptions(words, ["-C", "-c", "--git-dir", "--work-tree"]);
    if (/^(push|send-pack)$/.test(sub ?? "") || (/^(subtree|lfs)$/.test(sub ?? "") && args[0] === "push")) denied.push("Push yalnızca kullanıcıya aittir.");
    if (has(args, /^--no-verify$/) || (sub === "commit" && has(args, /^-[a-ln-zA-EG-Z]*n/)))
      denied.push("Git hook'ları atlanmaz.");
    if (has(words, /^(-c)?core\.hookspath=/i)) denied.push("Git hook'ları atlanmaz.");
    const destructive =
      (sub === "reset" && has(args, /^--(hard|merge|keep)$/)) ||
      (sub === "clean" && !has(args, /^(-\w*n\w*|--dry-run)$/)) ||
      (sub === "checkout" && checksOutFiles(args)) ||
      (sub === "switch" && has(args, /^(-f|--force|--discard-changes|-C)$/)) ||
      (sub === "restore" && (!has(args, /^(--staged|-S)$/) || has(args, /^(--worktree|-W)$/))) ||
      (sub === "branch" && has(args, /^(-D|-[fM]|--force)$/)) || // Git itself refuses -d on unmerged work.
      (sub === "tag" && has(args, /^(-d|--delete|-f|--force)$/)) ||
      (sub === "stash" && /^(drop|clear)$/.test(args[0] ?? "")) ||
      (sub === "worktree" && args[0] === "remove") ||
      (sub === "commit" && has(args, /^--amend$/)) ||
      (sub === "rebase" && !has(args, /^--(abort|continue|skip|quit)$/)) ||
      /^(filter-branch|filter-repo|update-ref)$/.test(sub ?? "") ||
      (sub === "reflog" && /^(expire|delete)$/.test(args[0] ?? ""));
    if (destructive) asked.push(`\`git ${sub}\` iş kaybettirebilir veya geçmişi yeniden yazabilir.`);
  }

  if (program === "gh") {
    const [group = "help", ...args] = words.slice(1);
    const action = args[0] ?? "list";
    const readsOnly =
      group === "api"
        ? !has(args, /^(-X|--method|-[fF]|--field|--raw-field|--input)/)
        : /^(search|status|help|auth|browse|config|-.*)$/.test(group) ||
          /^(list|view|status|checks|diff|watch|checkout|clone|download)$/.test(action);
    if (!readsOnly) asked.push(`\`gh ${group}\` GitHub'daki paylaşılan durumu değiştirebilir.`);
  }

  if (program === "docker") {
    const text = words.join(" ");
    if (/^docker (image )?push\b/.test(text) || /\s--push\b/.test(text)) denied.push("Uzak depoya yayın kullanıcıya aittir.");
    // The e2e project holds only synthetic data, so its volumes may go.
    const volumes = /\bcompose\b.*\sdown\b.*\s(-v|--volumes)\b|\bcompose\b.*\srm\b.*\s-\w*v/.test(text);
    if ((volumes && !/\s(-p|--project-name)[ =]elseform-e2e\b/.test(text)) || /\bvolume (rm|remove|prune)\b|\bsystem prune\b/.test(text))
      asked.push("Bu komut Docker volume'undaki kalıcı veriyi silebilir.");
  }

  if (/^(npm|pnpm|yarn|bun|uv|twine)$/.test(program) && /^(publish|upload)$/.test(words[1] ?? "")) denied.push("Paket yayını kullanıcıya aittir.");
  if (words.includes("alembic") && words.includes("downgrade")) asked.push("Şema geri alma veri silebilir.");
  if (/^(dropdb|pg_restore)$/.test(program) || has(words, /^(dropdb|pg_restore)$/)) asked.push("Bu komut veritabanını değiştirir veya siler.");

  const deletes =
    (program === "rm" && has(words, /^(-\w*[rR]\w*|--recursive)$/)) ||
    (/^(remove-item|ri|rd|rmdir|del|erase|rm)$/.test(program) && has(words, /^(-r(ecurse)?|\/s)$/i));
  if (deletes) {
    const targets = words.slice(1).filter((word) => !/^(-|\/[sq]$|\d?>)/i.test(word));
    if (!targets.length || targets.some((target) => target.includes("..") || !REBUILT.test(target)))
      asked.push("Özyinelemeli silme geri alınamaz.");
  }
  if (program === "find" && has(words, /^(-delete|rm)$/)) asked.push("Toplu silme geri alınamaz.");
}

// Searching for SQL text is not running it.
const runsSql = segments.some(
  (words) =>
    (!/^(rg|grep|git|find|ls|cat|echo)$/.test(words[0]) && has(words, /^psql(\.exe)?$/i)) ||
    (/^(python3?|py|uv|node)$/.test(words[0]) && /\b(asyncpg|psycopg|sqlalchemy|execute)\b/i.test(raw)),
);
if (runsSql && /\b(drop\s+(table|database|schema)|truncate\s+(table\s+)?\w|delete\s+from)\b/i.test(raw))
  asked.push("SQL komutu veri siler.");

if (denied.length) decide("deny", [...new Set(denied)].join(" "));
if (asked.length) decide("ask", [...new Set(asked)].join(" "));
