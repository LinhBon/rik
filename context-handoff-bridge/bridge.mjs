import { once } from 'node:events';
import { buildContextMetrics, createHandoffDocument, inputSchema } from './core.mjs';

const tools = [
  { name: 'ctx_status', description: 'Estimate token use by role for supplied messages.', inputSchema },
  { name: 'ctx_handoff', description: 'Prepare a Markdown handoff for manual review.', inputSchema }
];

function rpc(message) {
  const { id, method, params } = message ?? {};
  const fail = (code, reason) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message: reason } });
  if (message?.jsonrpc !== '2.0' || typeof method !== 'string') {
    return fail(-32600, 'Invalid request');
  }
  if (id === undefined) return;
  const reply = result => ({ jsonrpc: '2.0', id, result });
  switch (method) {
    case 'initialize':
      return reply({
        protocolVersion: '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'ctx-handoff-bridge', version: '1.0.0' }
      });
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools });
    case 'tools/call': {
      if (!tools.some(tool => tool.name === params?.name)) return fail(-32602, 'Unknown tool');
      try {
        const text = params.name === 'ctx_handoff'
          ? createHandoffDocument(params.arguments)
          : JSON.stringify(buildContextMetrics(params.arguments));
        return reply({ content: [{ type: 'text', text }] });
      } catch (error) {
        return reply({ isError: true, content: [{ type: 'text', text: error.message }] });
      }
    }
    default:
      return fail(-32601, 'Method not found');
  }
}

const limit = 8 * 1024 * 1024;

async function send(line) {
  if (!line.trim()) return;
  let result;
  try {
    result = rpc(JSON.parse(line));
  } catch {
    result = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON' } };
  }
  if (result && !process.stdout.write(JSON.stringify(result) + '\n')) {
    await once(process.stdout, 'drain');
  }
}

async function run(mode) {
  const server = mode === 'mcp';
  let buffer = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    buffer += chunk;
    if (server) {
      let end;
      while ((end = buffer.indexOf('\n')) !== -1) {
        if (end > limit) throw new Error('Input too large.');
        await send(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
      }
    }
    if (buffer.length > limit) throw new Error('Input too large.');
  }
  if (server) return send(buffer);
  let input;
  try {
    input = JSON.parse(buffer);
  } catch {
    throw new Error('Expected a JSON document on stdin.');
  }
  process.stdout.write(mode === 'status'
    ? JSON.stringify(buildContextMetrics(input), null, 2) + '\n'
    : createHandoffDocument(input));
}

const mode = process.argv[2];
if (!['status', 'handoff', 'mcp'].includes(mode)) {
  console.error('Usage: node bridge.mjs status|handoff|mcp');
  if (mode !== '--help') process.exitCode = 1;
} else {
  try {
    await run(mode);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
