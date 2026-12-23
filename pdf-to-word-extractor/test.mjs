import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.mjs';
import { extractTextFromPdf } from './services/geminiService.mjs';

test('local confirmation, input checks, successful extraction and error handling', async t => {
  const calls = [];
  const ai = { models: { async generateContent(request) {
    calls.push(request);
    if (calls.length > 1) throw new Error('private provider diagnostic');
    return { text: 'Đà Nẵng' };
  } } };
  const app = createApp(ai, 'mock');
  await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const origin = 'http://127.0.0.1:' + app.address().port;
  const post = (headers = {}, body = '%PDF-mock') => fetch(origin + '/extract', {
    method: 'POST', body,
    headers: { origin, 'Content-Type': 'application/pdf', 'X-PDF-Consent': 'yes', ...headers },
  });
  assert.equal((await fetch(origin + '/server.mjs')).status, 404);
  assert.equal((await post({ origin: 'null' })).status, 403);
  assert.equal((await post({ 'X-PDF-Consent': 'no' })).status, 403);
  assert.equal((await post({ 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post({}, 'invalid')).status, 400);
  assert.equal(calls.length, 0);
  const ok = await post();
  assert.deepEqual(await ok.json(), { text: 'Đà Nẵng' });
  assert.equal(calls[0].contents[0].parts[0].inlineData.data, Buffer.from('%PDF-mock').toString('base64'));
  const failed = await post();
  assert.equal(failed.status, 502);
  assert.doesNotMatch(await failed.text(), /private provider diagnostic/);
});

test('large file cleanup runs even on a truncated response', async () => {
  const deleted = [];
  const ai = {
    files: {
      upload: async () => ({ name: 'files/mock', state: 'ACTIVE', uri: 'mock:document' }),
      delete: async data => deleted.push(data),
    },
    models: {
      generateContent: async () => ({ text: 'partial', candidates: [{ finishReason: 'MAX_TOKENS' }] }),
    },
  };
  await assert.rejects(extractTextFromPdf(Buffer.alloc(10 * 1024 * 1024 + 1), ai, 'mock'), /Incomplete/);
  assert.deepEqual(deleted, [{ name: 'files/mock' }]);
});
