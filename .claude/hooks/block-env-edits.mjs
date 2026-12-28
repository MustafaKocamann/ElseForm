// PreToolUse hook: refuses writes to .env files (.env, .env.local, ...) from the file tools,
// Bash and PowerShell. .env.example and similar templates stay editable.
// Exit code 2 blocks the call and sends the message back to the agent.
// It catches ordinary mistakes. It is not a sandbox: a script can still write the file.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const tool = input.tool_name ?? "";
const toolInput = input.tool_input ?? {};

const isProtectedEnvName = (name) =>
  /^\.env(\..+)?$/i.test(name) && !/\.(example|sample|template)$/i.test(name);

const block = () => {
  process.stderr.write(
    "Editing .env files is blocked in this project. Ask the user to change the file by hand.",
  );
  process.exit(2);
};

if (["Edit", "MultiEdit", "Write"].includes(tool)) {
  const path = String(toolInput.file_path ?? "").replace(/\\/g, "/");
  if (isProtectedEnvName(basename(path))) block();
}

if (["Bash", "PowerShell"].includes(tool)) {
  // An e-mail in angle brackets and a discarded stream are not file writes. Without this,
  // a commit message that mentions .env and carries a Co-Authored-By line would be blocked.
  const command = String(toolInput.command ?? "")
    .replace(/<[^<>\s]+@[^<>\s]+>/g, "")
    .replace(/\d?>\s*(\/dev\/null|\$null|&\d)/gi, "");
  // Each .env name is checked on its own, so `cp .env.example .env` is still caught.
  const names = [...command.matchAll(/(?:^|[\s'"=/\\>])(\.env(?:\.[\w.-]+)?)(?![\w.-])/gi)];
  const writes =
    />|\btee\b|\bsed\s+(-\w*i|--in-place)|\bperl\s+-\w*i|\b(cp|mv|rm|touch|truncate|del|copy|move|ren|ni|ri|mi|ci|sc|ac)\s|\b(Set|Add|Clear)-Content\b|\bOut-File\b|\b(New|Remove|Move|Copy|Rename)-Item\b|\bWriteAll/i;
  if (names.some((match) => isProtectedEnvName(match[1])) && writes.test(command)) block();
}
