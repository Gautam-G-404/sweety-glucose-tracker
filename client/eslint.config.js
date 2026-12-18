import react from "eslint-plugin-react";
import globals from "globals";
export default [
  {
    files: ["src/**/*.jsx"],
    plugins: { react },
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": "error",
      "react/jsx-uses-vars": "error",
    },
  },
];
