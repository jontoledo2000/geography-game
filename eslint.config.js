import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'data-pipeline/.cache'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    files: ['data-pipeline/**/*.ts', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    // The app must never bundle pipeline-only dependencies.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['d3-geo', 'topojson-*', 'polylabel', '**/data-pipeline/**'],
              message: 'Pipeline-only dependency: not allowed in src/.',
            },
          ],
        },
      ],
    },
  },
  {
    // Architecture boundary: src/core must stay portable (web, Capacitor, future native).
    files: ['src/core/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-dom', 'react/*'],
              message: 'src/core must not depend on React.',
            },
            {
              group: ['**/map/**', '**/features/**', '**/ui/**', '**/platform/**'],
              message: 'src/core must not import UI or platform layers.',
            },
            {
              group: ['d3-geo', 'topojson-*', 'polylabel', '**/data-pipeline/**'],
              message: 'Pipeline-only dependency: not allowed in src/.',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage'],
    },
  },
);
