// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'design/**'],
  },
  {
    // Reanimated's hook is read once at launch; lib/motion's follows the setting live (a11y audit M1). Tests mock it.
    files: ['app/**', 'components/**', 'lib/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native-reanimated',
              importNames: ['useReducedMotion'],
              message: "Import useReducedMotion from lib/motion: Reanimated's is read once at launch and never follows the setting.",
            },
          ],
        },
      ],
    },
  },
  {
    // A test calls jest.mock and jest.resetModules before it loads what it tests, and its probe components hand values
    // out to the test. These rules are for app code.
    files: ['__tests__/**', '__mocks__/**'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'import/first': 'off',
      'react/display-name': 'off',
      'react-hooks/globals': 'off',
      'react-hooks/immutability': 'off',
    },
  },
  {
    files: ['lib/motion.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
