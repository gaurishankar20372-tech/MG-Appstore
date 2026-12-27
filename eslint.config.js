import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";

export default [
  {
    ignores: ["dist/**/*", "node_modules/**/*", "app/**/*", "backend/**/*", "frontend/**/*"]
  },
  firebaseRulesPlugin.configs["flat/recommended"]
];
