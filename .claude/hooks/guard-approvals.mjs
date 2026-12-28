// PreToolUse hook for Bash and PowerShell: enforces "Yetki sınırları" and "Yerel commit düzeni"
// in AGENTS.md.
//   deny: publishing, which belongs to the user, and skipping Git hooks.
//   ask:  destructive or shared-state commands, which need the user's explicit approval.
// It reads the command text, so it catches ordinary use, not deliberate evasion.
import { readFileSync } from "node:fs";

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

// Text in quotes and heredocs is data (a commit message may mention `git push`), unless a nested
// shell runs it. One-word quotes are unwrapped, so `git "push"` still counts as a push.
const nestedShell = /(^|[;&|(\n])\s*(bash|sh|pwsh|powershell|cmd|eval|iex|Invoke-Expression)(\.exe)?\s/i.test(raw);
const unquote = (_, quote, text) =>
  /^\S*$/.test(text) || (quote === '"' && /\$\(|`/.test(text)) ? text : "QUOTED";
const command = nestedShell
  ? raw.replace(/['"]/g, " ; ")
  : raw
      .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\W|$)/g, " ")
      .replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, " QUOTED ")
      .replace(/(['"])((?:(?!\1)[^\\]|\\[\s\S])*)\1/g, unquote);

const segments = command
  .replace(/(\\|`)\r?\n/g, " ")
  .split(/&&|\|\||[;|&\n(){}`]/)
  .map((segment) => {
    const words = segment.trim().split(/\s+/).filter(Boolean);
    while (/^(\w+=.*|sudo|env|command|time|xargs|exec|eval|iex|then|do|else|\$)$/.test(words[0] ?? "")) words.shift();
    words[0] = (words[0] ?? "").replace(/^.*[\\/]/, "").replace(/\.(exe|cmd)$/i, "").toLowerCase();
    return words;
  });

// Drops options that come before the subcommand, with their values.
const afterOptions = (words, withValue) => {
  let index = 1;
  while (words[index]?.startsWith("-")) index += withValue.includes(words[index]) ? 2 : 1;
  return words.slice(index);
};
const has = (args, pattern) => args.some((arg) => pattern.test(arg));

const REBUILT =
  /(^|[\\/])(node_modules|\.next|coverage|test-results|playwright-report|\.playwright-mcp|__pycache__|\.(pytest|ruff|mypy)_cache)([\\/]|$)|^\/tmp\/.|[\\/]AppData[\\/]Local[\\/]Temp[\\/]./i;

const denied = [];
const asked = [];

for (const words of segments) {
  const program = words[0];

  if (program === "git") {
    const [sub, ...args] = afterOptions(words, ["-C", "-c", "--git-dir", "--work-tree"]);
    if (sub === "push" || sub === "send-pack") denied.push("Push yalnızca kullanıcıya aittir.");
    if (has(args, /^--no-verify$/) || (sub === "commit" && has(args, /^-[a-ln-zA-EG-Z]*n/)))
      denied.push("Git hook'ları atlanmaz.");
    if (has(words, /^(-c)?core\.hookspath=/i)) denied.push("Git hook'ları atlanmaz.");
    const destructive =
      (sub === "reset" && has(args, /^--(hard|merge|keep)$/)) ||
      (sub === "clean" && !has(args, /^(-\w*n\w*|--dry-run)$/)) ||
      (sub === "checkout" && has(args, /^(--|\.|-f|--force|-B)$/)) ||
      (sub === "switch" && has(args, /^(-f|--force|--discard-changes|-C)$/)) ||
      (sub === "restore" && (!has(args, /^(--staged|-S)$/) || has(args, /^(--worktree|-W)$/))) ||
      (sub === "branch" && has(args, /^(-D|-[dfM]|--delete|--force)$/)) ||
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
    const published = (group === "pr" && /^(create|merge)$/.test(action)) || (group === "release" && !/^(list|view|download)$/.test(action));
    const readsOnly =
      group === "api"
        ? !has(args, /^(-X|--method|-[fF]|--field|--raw-field|--input)/)
        : /^(search|status|help|auth|browse|config|-.*)$/.test(group) ||
          /^(list|view|status|checks|diff|watch|checkout|clone|download)$/.test(action);
    if (published) denied.push("PR, birleştirme ve sürüm yayını kullanıcıya aittir.");
    else if (!readsOnly) asked.push(`\`gh ${group}\` GitHub'daki paylaşılan durumu değiştirebilir.`);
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
}

if (/\b(psql|asyncpg|sqlalchemy|execute)\b/i.test(raw) && /\b(drop\s+(table|database|schema)|truncate\s+(table\s+)?\w|delete\s+from)\b/i.test(raw))
  asked.push("SQL komutu veri siler.");

if (denied.length) decide("deny", [...new Set(denied)].join(" "));
if (asked.length) decide("ask", [...new Set(asked)].join(" "));
