// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // src/shared is the site's code, copied as is (npm run shared).
    ignores: ['dist/*', 'src/shared/*'],
  },
]);
