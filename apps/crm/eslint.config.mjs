import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
});

// eslint-config-next todavía se publica en formato eslintrc, así que hay que
// envolverlo con FlatCompat para usarlo con la config plana de ESLint 9.
const config = [
  {
    ignores: [".next/**", "node_modules/**", ".datos/**", "next-env.d.ts"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];

export default config;
