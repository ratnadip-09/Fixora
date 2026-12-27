// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Blocks `@/` and `../` imports from the given folders. */
const forbid = (level, folders, message) => [
  level,
  { patterns: [{ regex: `^(@/|(\\.\\./)+)(${folders})(/|$)`, message }] },
];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  // Module boundaries (see docs/ARCHITECTURE.md).
  {
    files: ['src/services/**', 'src/utils/**', 'src/types/**'],
    rules: { 'no-restricted-imports': forbid('error', 'pages|components|contexts|layouts|hooks', 'This layer must not depend on the UI.') },
  },
  {
    files: ['src/components/**'],
    rules: { 'no-restricted-imports': forbid('error', 'pages|layouts', 'Components must not depend on pages or layouts.') },
  },
  {
    files: ['src/components/ui/**'],
    rules: { 'no-restricted-imports': forbid('error', 'pages|layouts|services|contexts', 'components/ui should be presentation only.') },
  },
  // Cache keys are defined once, so queries and invalidations can't drift apart.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/services/queryKeys.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "Property[key.name='queryKey'] > ArrayExpression", message: 'Use queryKeys from @/services/queryKeys.' },
      ],
    },
  },
  prettier,
);
