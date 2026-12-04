import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: [".claude/**", "**/node_modules/**", "ravintio-zero/**", "plan/**", "docs/**", "**/dist/**", "**/coverage/**"] },
  ...tseslint.configs.recommended,
);
