import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * Layer boundaries (see docs/ARCHITECTURE.md):
 *   domain        -> pure, depends on nothing else in src/
 *   state         -> pure reducers and selectors over domain
 *   i18n          -> pure, may use domain types
 *   storage       -> implements ports, may use domain
 *   platform      -> optional platform features (dictation, AI), may use domain
 *   ui            -> may use everything except storage adapters directly
 *   app           -> composition root, wires everything together
 */
const restrict = (patterns) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: patterns.map((group) => ({
        group,
        message: 'Layer boundary: see docs/ARCHITECTURE.md',
      })),
    },
  ],
});

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      eqeqeq: ['error', 'always'],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['src/domain/**'],
    rules: restrict([['**/i18n/**', '**/storage/**', '**/platform/**', '**/ui/**', '**/app/**']]),
  },
  {
    files: ['src/state/**'],
    rules: restrict([['**/i18n/**', '**/storage/**', '**/platform/**', '**/ui/**', '**/app/**']]),
  },
  {
    files: ['src/i18n/**'],
    rules: restrict([['**/storage/**', '**/ui/**', '**/app/**']]),
  },
  {
    files: ['src/storage/**', 'src/platform/**'],
    rules: restrict([['**/ui/**', '**/app/**', '**/i18n/**', '**/state/**']]),
  },
  {
    files: ['src/ui/**'],
    rules: restrict([['**/storage/*', '!**/storage/ports', '**/platform/*', '!**/platform/ports']]),
  },
  {
    // UI tests may use the in-memory adapter as a test double.
    files: ['src/ui/**/*.test.tsx'],
    rules: restrict([
      [
        '**/storage/*',
        '!**/storage/ports',
        '!**/storage/memory',
        '**/platform/*',
        '!**/platform/ports',
      ],
    ]),
  },
  { files: ['src/ui/**/*.tsx'], ...reactHooks.configs.flat['recommended-latest'] },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
  prettier,
);
