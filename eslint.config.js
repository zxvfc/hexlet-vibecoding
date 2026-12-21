import { defineConfig } from 'eslint/config';
import globals from 'globals';
import js from '@eslint/js';
import noComments from './eslint-rules/no-comments.js';

export default defineConfig([
  { ignores: ['node_modules/'] },
  { files: ['**/*.js'], plugins: { js }, extends: ['js/recommended'] },
  {
    files: ['**/*.js'],
    plugins: { local: { rules: { 'no-comments': noComments } } },
    rules: { 'local/no-comments': 'error' },
  },
  { files: ['src/app.js'], languageOptions: { globals: globals.browser } },
  { files: ['tests/**/*.js', 'eslint.config.js'], languageOptions: { globals: globals.node } },
]);
