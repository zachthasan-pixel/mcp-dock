// Browser checks for the UI findings. Uses an installed Chrome through playwright-core; nothing is downloaded.
// Build first (npm run build). Skips when dist/index.html or Chrome is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const page = path.resolve(import.meta.dirname, '../dist/index.html');
const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']
  .find(p => p && fs.existsSync(p));
const skip = !fs.existsSync(page) ? 'Run npm run build first' : !chrome ? 'Chrome not found (set CHROME_PATH)' : false;

let browser;
async function open(width = 1280, firstVisit = false) {
  if (!browser) browser = await (await import('playwright-core')).chromium.launch({executablePath: chrome});
  const ctx = await browser.newContext({viewport: {width, height: 900}});
  const p = await ctx.newPage();
  // No network: every request other than the local page is refused.
  await p.route(/^https?:/, r => r.abort());
  await p.goto(pathToFileURL(page).href);
  if (!firstVisit) await p.evaluate(() => { localStorage.setItem('dock.started', 'true'); document.querySelector('#modal').close(); });
  return p;
}
test.after(() => browser?.close());

test('Start screen leads from app choice to a one-line command', {skip}, async () => {
  const p = await open(1280, true);
  assert.ok(await p.isVisible('#modal[open] .appGrid'));
  await p.click('[data-app=code]');
  await p.click('#startLearn');
  await p.waitForSelector('.primaryCmd');
  assert.match(await p.textContent('#action .oneLine'), /^claude mcp add --scope project --transport http microsoft-learn https:\/\/learn\.microsoft\.com\/api\/mcp$/);
  assert.equal(await p.evaluate(() => localStorage.getItem('dock.started')), 'true');
});

test('D11 Quick guide keeps its accessible name at every width', {skip}, async () => {
  for (const w of [360, 390, 768, 860, 1280]) {
    const p = await open(w);
    const name = await p.locator('#help').evaluate(b => b.getAttribute('aria-label'));
    assert.equal(name, 'Quick guide', 'width ' + w);
    assert.ok(await p.getByRole('button', {name: 'Quick guide'}).isVisible(), 'width ' + w);
    await p.context().close();
  }
});

test('D15 one result is announced in the singular', {skip}, async () => {
  const p = await open();
  await p.fill('#search', 'stripe');
  assert.equal(await p.textContent('#results'), '1 server shown');
  await p.fill('#search', 'zzzz');
  assert.equal(await p.textContent('#results'), '0 servers shown');
  await p.fill('#search', '');
  assert.equal(await p.textContent('#results'), '12 servers shown');
});

test('D10 Stripe caution sits above the install action', {skip}, async () => {
  const p = await open();
  await p.click('[data-id=stripe]');
  await p.selectOption('#client', 'vscode');
  const order = await p.$$eval('#action > *', els => els.map(e => e.className));
  assert.ok(order.indexOf('message note') < order.indexOf('primary'), order.join());
  assert.match(await p.textContent('#action .message.note'), /Start in a sandbox/);
});

test('D01 merged output warns first and offers the new entries alone', {skip}, async () => {
  const p = await open();
  await p.evaluate(() => location.hash = 'tools');
  await p.selectOption('#target', 'cursor');
  await p.fill('#paste', JSON.stringify({mcpServers: {notes: {url: 'https://example.org/mcp', headers: {Authorization: ''}}}}));
  await p.check('#choices input[value=notion]');
  await p.click('#combine');
  const kids = await p.$$eval('#output > *', els => els.map(e => e.className + '|' + e.textContent));
  const warn = kids.findIndex(k => k.startsWith('message warn') && /Never replace a working file/.test(k));
  const firstDownload = kids.findIndex(k => /Download/.test(k) && k.startsWith('btn'));
  assert.ok(warn > -1 && warn < firstDownload, kids.join('\n'));
  const extra = JSON.parse(await p.textContent('.codebox.additions pre'));
  assert.deepEqual(Object.keys(extra.mcpServers), ['notion']);
});

test('D02 a rejected file clears the earlier download', {skip}, async () => {
  const p = await open();
  await p.evaluate(() => location.hash = 'tools');
  await p.selectOption('#target', 'cursor');
  await p.check('#choices input[value=notion]');
  await p.click('#combine');
  assert.ok(await p.isVisible('#saveMerged'));
  await p.setInputFiles('#upload', {name: 'big.json', mimeType: 'application/json', buffer: Buffer.alloc(900000, 120)});
  await p.waitForSelector('#validMsg .message');
  assert.equal(await p.locator('#saveMerged, #saveAdditions').count(), 0);
  assert.match(await p.textContent('#validMsg'), /Could not use “big\.json”/);
  assert.equal(await p.isDisabled('#combine'), false);
});

test('D04 adding a custom server keeps the chosen app', {skip}, async () => {
  const p = await open();
  await p.evaluate(() => location.hash = 'tools');
  await p.selectOption('#target', 'claude');
  await p.click('#tools .customBtn');
  await p.fill('#nickname', 'Lesson notes');
  await p.fill('#url', 'https://notes.example.org/mcp');
  await p.selectOption('#auth', 'none');
  await p.click('#custom button[type=submit]');
  assert.equal(await p.inputValue('#target'), 'claude');
  assert.match(await p.textContent('#validMsg'), /Customize › Connectors/);
});

test('Review: VS Code local server keeps the file route as the main action', {skip}, async () => {
  const p = await open();
  await p.click('[data-id=time]');
  await p.selectOption('#client', 'vscode');
  assert.equal(await p.locator('.primaryCmd').count(), 0);
  assert.equal(await p.locator('.primaryCopy').count(), 1);
  assert.equal(await p.locator('.tab[data-tab=cmd]').count(), 1);
});

test('Claude Code offers This project or All projects', {skip}, async () => {
  const p = await open();
  await p.click('[data-id=deepwiki]');
  await p.selectOption('#client', 'code');
  assert.match(await p.textContent('#action .oneLine'), /--scope project/);
  await p.check('input[name=scope][value=user]');
  assert.match(await p.textContent('#action .oneLine'), /^claude mcp add --scope user --transport http deepwiki /);
  assert.match(await p.textContent('#instructions'), /any folder/);
  assert.doesNotMatch(await p.textContent('#instructions'), /approve the project server/);
  await p.click('[data-id=github]');
  assert.equal(await p.isDisabled('input[name=scope][value=user]'), true);
  assert.match(await p.textContent('#action .oneLine'), /--scope project/);
  assert.match(await p.textContent('#action'), /one project only/);
});
