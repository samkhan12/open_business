import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { Builder, By, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';

const baseUrl = 'http://127.0.0.1:3000';
const server = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server.ts'], {
  stdio: 'inherit',
  env: { ...process.env, HOST: '127.0.0.1' },
});

let driver;

async function waitForServer() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Development server exited with code ${server.exitCode}`);
    }

    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }

    await delay(500);
  }

  throw new Error('Development server did not become ready within 60 seconds');
}

try {
  await waitForServer();

  const options = new chrome.Options().addArguments(
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--window-size=1440,1000'
  );

  driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  await driver.get(baseUrl);
  await driver.wait(until.elementLocated(By.css('main')), 15_000);

  const title = await driver.getTitle();
  assert.match(title, /Idrisian Bros/i, 'home page title identifies the site');

  const visitLink = await driver.findElement(By.css('header nav a[href="#appointments-desk"]'));
  await visitLink.click();

  const visitSection = await driver.wait(
    until.elementLocated(By.id('appointments-desk')),
    10_000
  );
  await driver.wait(until.elementIsVisible(visitSection), 10_000);

  assert.equal(new URL(await driver.getCurrentUrl()).hash, '#appointments-desk');
  console.log('UI smoke test passed: home page loads and Book Visit navigation works.');
} finally {
  if (driver) await driver.quit();
  if (server.exitCode === null) {
    server.kill('SIGTERM');
    await Promise.race([new Promise((resolve) => server.once('exit', resolve)), delay(5_000)]);
    if (server.exitCode === null) server.kill('SIGKILL');
  }
}
