import { defineConfig } from 'eslint/config';
import globals from 'globals';
import js from '@eslint/js';

export default defineConfig([
  { ignores: ['node_modules/'] },
  { files: ['**/*.js'], plugins: { js }, extends: ['js/recommended'] },
  // calculator.js не получает браузерных глобалов: обращение к document/window — ошибка no-undef.
  { files: ['src/app.js'], languageOptions: { globals: globals.browser } },
  { files: ['tests/**/*.js', 'eslint.config.js'], languageOptions: { globals: globals.node } },
]);
