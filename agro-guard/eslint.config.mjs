import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // Older components set state in effects. Kept as warnings until they are reworked.
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  {
    ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "public/ort/**", "next-env.d.ts"],
  },
];

export default eslintConfig;
