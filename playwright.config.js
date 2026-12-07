const {defineConfig, devices} = require('@playwright/test');

module.exports = defineConfig({
  testDir:'./tests',
  testMatch:'player-ui.spec.js',
  timeout:30000,
  use:{baseURL:'http://127.0.0.1:4173',...devices['Desktop Chrome']},
  webServer:{command:'python -m http.server 4173 --bind 127.0.0.1',port:4173,reuseExistingServer:true}
});
