import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { extractTextFromPdf } from './services/geminiService.mjs';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.css', ['dist/app.css', 'text/css']],
  ['/app.js', ['dist/app.js', 'text/javascript']],
]);

export function createApp(ai, model) {
  return createServer(async (req, res) => {
    const reply = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    const host = '127.0.0.1:' + req.socket.localPort;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    if (req.headers.host !== host) return reply(403, { error: 'Unexpected host.' });
    if (req.method === 'GET' && assets.has(req.url)) {
      const [path, type] = assets.get(req.url);
      try {
        const file = await readFile(new URL(path, import.meta.url));
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
        res.end(file);
      } catch {
        reply(500, { error: 'Build the frontend first with npm run build.' });
      }
      return;
    }
    if (req.method !== 'POST' || req.url !== '/extract') return reply(404, { error: 'Unknown route.' });
    if (req.headers.origin !== 'http://' + host || req.headers['x-pdf-consent'] !== 'yes') {
      return reply(403, { error: 'Confirm the upload in this app first.' });
    }
    if (req.headers['content-type'] !== 'application/pdf') return reply(415, { error: 'Expected a PDF.' });
    const length = Number(req.headers['content-length']);
    if (!Number.isSafeInteger(length) || length < 5 || length > 40 * 1024 * 1024) {
      return reply(413, { error: 'Choose a nonempty PDF up to 40 MiB.' });
    }
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const pdf = Buffer.concat(chunks);
      if (pdf.length !== length || pdf.toString('latin1', 0, 5) !== '%PDF-') {
        return reply(400, { error: 'The selected file lacks a PDF header.' });
      }
      const text = await extractTextFromPdf(pdf, ai, model);
      reply(200, { text });
    } catch {
      reply(502, { error: 'Extraction failed. Check the model, key and quota, or try a shorter PDF.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GEMINI_API_KEY, GEMINI_MODEL } = process.env;
  if (!GEMINI_API_KEY || !GEMINI_MODEL) throw new Error('Set GEMINI_API_KEY and GEMINI_MODEL before starting.');
  const { GoogleGenAI } = await import('@google/genai');
  createApp(new GoogleGenAI({ apiKey: GEMINI_API_KEY }), GEMINI_MODEL)
    .listen(4173, '127.0.0.1', () => console.log('Open http://127.0.0.1:4173'));
}
