// Splits a Bash or PowerShell command into simple commands, one word list each, for the hooks
// that judge what a command runs. It reads text; it is not a full shell parser.

// Text in quotes and heredocs is data (a commit message may mention `git push`), unless a nested
// shell runs it. One-word quotes are unwrapped, so `git "push"` still counts as a push. A quoted
// path with spaces keeps its .env file name.
const unquote = (_, quote, text) => {
  if (/^\S*$/.test(text) || (quote === '"' && /\$\(|`/.test(text))) return text;
  return `QUOTED${text.match(/[\\/]\.env[\w.-]*$/i)?.[0] ?? ""}`;
};

const NESTED_SHELL = /(^|[;&|(\n])\s*(bash|sh|pwsh|powershell|cmd|eval|iex|Invoke-Expression)(\.exe)?\s/i;
const WRAPPER = /^(\w+=.*|sudo|env|command|time|timeout|nohup|nice|setsid|stdbuf|xargs|exec|eval|iex|then|do|else|\$)$/;
const WRAPPER_ARGUMENT = /^(-\S*|\d[\d.]*[smhd]?)$/;

export const shellSegments = (raw) => {
  const command = NESTED_SHELL.test(raw)
    ? raw.replace(/['"]/g, " ; ")
    : raw
        // The rest of the heredoc's first line is still command: `cat <<X > file`.
        .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)??\s*\2(?=\W|$)/g, " $3\n")
        .replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, " QUOTED ")
        .replace(/(['"])((?:(?!\1)[^\\]|\\[\s\S])*)\1/g, unquote);

  return command
    .replace(/(\\|`)\r?\n/g, " ")
    .split(/&&|\|\||[;|&\n(){}`]/)
    .map((segment) => {
      const words = segment.trim().split(/\s+/).filter(Boolean);
      let wrapped = false;
      while (words.length && (WRAPPER.test(words[0]) || (wrapped && WRAPPER_ARGUMENT.test(words[0])))) {
        wrapped = true;
        words.shift();
      }
      words[0] = (words[0] ?? "").replace(/^.*[\\/]/, "").replace(/\.(exe|cmd)$/i, "").toLowerCase();
      return words;
    });
};
