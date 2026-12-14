import next from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    ".next/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
  tseslint.configs.recommended,
  {
    files: ["app/**/*.tsx", "components/**/*.tsx"],
    extends: [next.configs["core-web-vitals"], hooks.configs.flat.recommended],
  },
]);
