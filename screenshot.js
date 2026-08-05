const { chromium } = require('playwright');

(async () => {
  // We need to start the dev server first to take a screenshot
  const { spawn } = require('child_process');
  const server = spawn('npm', ['run', 'dev'], { stdio: 'inherit' });

  // wait a few seconds for the server to start
  await new Promise(r => setTimeout(r, 5000));

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:1420');
  await page.waitForTimeout(2000); // Wait for fonts and WASM to load

  await page.screenshot({ path: 'app_screenshot.png' });

  await browser.close();
  server.kill();
})();
