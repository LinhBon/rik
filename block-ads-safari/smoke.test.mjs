// Offline checks of the actual JavaScript entry points with minimal platform doubles.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

function fixture(html) {
  const element = () => ({
    classList: { add() {}, remove() {}, toggle() {} },
    appendChild() {}, insertBefore() {}, setAttribute() {},
    addEventListener(type, handler) { this[type] = handler; },
  });
  const byId = new Map([...read(html).matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], element()]));
  return {
    body: element(),
    querySelectorAll: () => [],
    createElement: element,
    getElementById: id => byId.get(id)
  };
}

test('settings bridge starts, toggles the filter and saves a rule', () => {
  const app = 'Shared (App)/Resources/';
  const document = fixture(app + 'Base.lproj/Main.html');
  const el = document.getElementById;
  const messages = [];
  const controller = { postMessage: m => messages.push(m) };
  const window = { webkit: { messageHandlers: { controller } } };
  runInNewContext(read(app + 'Script.js'), { window, document, setTimeout() {}, clearTimeout() {} });
  assert.equal(messages[0].action, 'getState');
  assert.equal(el('sw-on').checked, true);
  el('power-btn').click();
  assert.equal(messages.at(-1).settings.on, false);
  el('rule-input').value = '.example-banner';
  el('rule-add-btn').click();
  assert.equal(messages.at(-1).global.sel[0], '.example-banner');
  window.receiveNativeState({ platform: 'mac', settings: { on: true } });
  assert.equal(el('sw-on').checked, true);
  el('btn-open-mac-safari-prefs').click();
  assert.equal(messages.at(-1).action, 'openSafari');
});

test('popup reads global and per-site rules and writes a setting', async () => {
  const ext = 'Shared (Extension)/Resources/';
  const document = fixture(ext + 'popup.html');
  const el = document.getElementById;
  const store = { global: { sel: ['.sample'] }, 'site:example.invalid': { txt: ['sample', 'sample2'] } };
  const browser = {
    storage: { local: {
      get: (_, cb) => cb(store),
      set: (v, cb) => { Object.assign(store, v); cb(); }
    } },
    runtime: { sendMessage: (_, cb) => cb() },
    tabs: {
      query: (_, cb) => cb([{ id: 7, url: 'https://example.invalid/' }]),
      sendMessage() {}
    }
  };
  await runInNewContext(read(ext + 'popup.js'), { browser, document, URL });
  assert.equal(el('st-site-lbl').textContent, 'example.invalid');
  assert.equal(el('st-glb').textContent, '1');
  assert.equal(el('st-site').textContent, '2');
  el('sw-pop').checked = false;
  await el('sw-pop').change();
  assert.equal(JSON.parse(store.settings).pop, false);
});
