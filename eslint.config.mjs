import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/', 'test-results/', 'public/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: { allowDefaultProject: ['vite.config.ts', 'vitest.config.ts'] } } },
    rules: {
      // Leaving something out of an object, as in `const { id: _, ...rest } = plot`
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // Three.js types the geometry and material of a mesh found with `instanceof` as `any`
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
  {
    // Scripts and browser tests mix the globals of Node and of the page, and are not type-checked
    files: ['**/*.mjs'],
    rules: { 'no-undef': 'off' },
  }
);
