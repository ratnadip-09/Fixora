// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Blocks imports from layers above the one being linted. */
const forbid = (level, folders, message) => [
  level,
  { patterns: [{ regex: `^(\\.\\./)+(${folders})(/|$)`, message }] },
];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  // Tests read loosely typed HTTP bodies and mocks.
  { files: ['tests/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  // Module boundaries (see docs/ARCHITECTURE.md).
  {
    files: ['src/services/**', 'src/repositories/**'],
    rules: { 'no-restricted-imports': forbid('error', 'controllers|routes|middleware', 'Business and data layers must not depend on HTTP code.') },
  },
  {
    files: ['src/utils/**'],
    rules: { 'no-restricted-imports': forbid('error', 'controllers|routes|middleware|services|repositories', 'utils must stay independent of application layers.') },
  },
  // A warning until Task 1.2 moves the existing database calls into services; then make it an error.
  {
    files: ['src/controllers/**', 'src/routes/**'],
    rules: { 'no-restricted-imports': forbid('warn', 'config/prisma|repositories', 'Controllers and routes should go through a service.') },
  },
  prettier,
);
