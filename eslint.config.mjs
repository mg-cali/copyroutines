import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Flat config. Next 16's shareable configs are no longer loadable through FlatCompat.
 *  React Hooks 7 (pulled in by eslint-config-next 16) errors on patterns this app already uses.
 *  Leave those new rules off so the upgrade does not rewrite existing components. */
const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/preserve-manual-memoization": "off",
    },
  },
];

export default eslintConfig;
