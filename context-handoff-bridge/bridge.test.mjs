import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildContextMetrics, createHandoffDocument, estimateTokensFromText } from './core.mjs';

const input = JSON.parse(readFileSync(new URL('example.json', import.meta.url), 'utf8'));
const cli = (mode, text) => spawnSync(process.execPath, [
  fileURLToPath(new URL('bridge.mjs', import.meta.url)), mode
], { input: text, encoding: 'utf8' });

test('estimates empty, multilingual and long input', () => {
  assert.equal(estimateTokensFromText(''), 0);
  assert.ok(estimateTokensFromText('Ảnh') > 0);
  assert.equal(estimateTokensFromText('ế'.repeat(40001)), Math.ceil(40001 / 2.25));
});

test('totals include tool text and never report negative remaining tokens', () => {
  const metrics = buildContextMetrics({ maxTokens: 1, messages: [
    { role: 'tool', content: '123456789' }, ...input.messages
  ] });
  assert.equal(metrics.status, 'full');
  assert.equal(metrics.remainingTokens, 0);
  assert.equal(metrics.usedTokens, Object.values(metrics.breakdown).reduce((a, b) => a + b));
  assert.equal(metrics.measured, false);
});

test('handoff quotes excerpts and omits system and tool messages', () => {
  const markdown = createHandoffDocument({ ...input, messages: [
    { role: 'system', content: 'internal' }, { role: 'tool', content: 'internal' },
    ...input.messages, { role: 'assistant', content: 'line\n# heading\n<img>' }
  ] });
  assert.doesNotMatch(markdown, /internal/);
  assert.match(markdown, /    line # heading <img>/);
  assert.ok(markdown.includes(input.nextStepsOverride));
});

test('CLI status and handoff match the library', () => {
  const status = cli('status', JSON.stringify(input));
  assert.equal(status.status, 0);
  assert.deepEqual(JSON.parse(status.stdout), buildContextMetrics(input));
  assert.equal(cli('handoff', JSON.stringify(input)).stdout, createHandoffDocument(input));
});

test('invalid input fails without echoing it', () => {
  for (const text of ['malformed private input', '{"maxTokens":0}', '{"maxTokens":500,"messages":[null]}']) {
    const result = cli('handoff', text);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /private input/);
  }
});

test('MCP exposes only two stateless tools and recovers from bad JSON', () => {
  const request = (id, method, params) => JSON.stringify({ jsonrpc: '2.0', id, method, params });
  const out = cli('mcp', [
    request(1, 'initialize'), request(undefined, 'notifications/initialized'), 'oops',
    request(2, 'tools/list'), request(3, 'tools/call', { name: 'ctx_status', arguments: input }),
    request(4, 'tools/call', { name: 'ctx_handoff', arguments: input }),
    request(5, 'tools/call', { name: 'other' })
  ].join('\n'));
  assert.equal(out.status, 0);
  const [init, parse, list, status, handoff, other] = out.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.ok(init.result.capabilities.tools);
  assert.equal(parse.error.code, -32700);
  assert.deepEqual(list.result.tools.map(t => t.name), ['ctx_status', 'ctx_handoff']);
  assert.deepEqual(JSON.parse(status.result.content[0].text), buildContextMetrics(input));
  assert.equal(handoff.result.content[0].text, createHandoffDocument(input));
  assert.equal(other.error.code, -32602);
});
