// PreToolUse hook: refuses writes to .env files (.env, .env.local, ...) from the file tools,
// Bash and PowerShell. .env.example and similar templates stay editable.
// Exit code 2 blocks the call and sends the message back to the agent.
// It catches ordinary mistakes. It is not a sandbox: a script can still write the file.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { shellSegments } from "./shell-segments.mjs";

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
  const command = String(toolInput.command ?? "");
  // Each .env name is checked on its own, so `cp .env.example .env` is still caught.
  const namesEnv = (text) =>
    [...text.matchAll(/(?:^|[\s'"=/\\>:,])(\.env(?:\.[\w.-]+)?)(?![\w.-])/gi)].some((match) => isProtectedEnvName(match[1]));
  const WRITERS =
    /^(tee|cp|mv|rm|dd|touch|truncate|del|erase|copy|move|ren|ni|ri|mi|ci|sc|ac|(set|add|clear)-content|out-file|(new|remove|move|copy|rename)-item)$/;

  for (const words of shellSegments(command)) {
    const text = words.join(" ");
    const redirectsToEnv = [...text.matchAll(/>\s*([^\s<>]+)/g)].some((match) => namesEnv(match[1]));
    const writes =
      WRITERS.test(words[0]) ||
      (/^(sed|perl)$/.test(words[0]) && words.some((word) => /^(-[a-z]*i|--in-place)/i.test(word))) ||
      (words[0] === "find" && words.some((word) => /^(-delete|rm)$/.test(word)));
    if (redirectsToEnv || (writes && namesEnv(text))) block();
  }
  if (/\bWriteAll/i.test(command) && namesEnv(command)) block();
}
