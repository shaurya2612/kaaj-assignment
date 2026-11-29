import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', 'storage/**', 'coverage/**', '**/drizzle/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // Small, focused files (AGENTS.md → Code size). Comments and blank lines don't count.
      'max-lines': ['error', { max: 100, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // Test files can be as long as they need to be.
    files: ['**/__tests__/**', '**/test/**'],
    rules: { 'max-lines': 'off' },
  },
  {
    // The web app runs in the browser; shadcn/ui components are generated library code, kept as generated.
    files: ['apps/web/**'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['apps/web/src/components/ui/**'],
    rules: { 'max-lines': 'off' },
  },
);
