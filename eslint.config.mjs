import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/test-results/**',
      '**/playwright-report/**',
      'ravintio-north-star/**',
      '.claude/**',
      'plan/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // A partner copies this file, so it holds no lint comment.
    files: ['src/partner-portal/public/samples/*.mjs'],
    languageOptions: { globals: { Buffer: 'readonly', console: 'readonly', process: 'readonly' } },
  },
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
