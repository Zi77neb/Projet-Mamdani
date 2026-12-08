const {defineConfig, devices} = require('@playwright/test');

module.exports = defineConfig({
  testDir:'./tests',
  testMatch:'player-ui.spec.js',
  timeout:30000,
  use:{baseURL:'http://127.0.0.1:4173',...devices['Desktop Chrome'],...(process.env.CM_FUZZY_BROWSER ? {channel:process.env.CM_FUZZY_BROWSER} : {})},
  webServer:{command:'node tests/serve.cjs',port:4173,reuseExistingServer:true}
});
