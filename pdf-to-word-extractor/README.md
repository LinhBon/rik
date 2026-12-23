# PDF to Word Extractor

Choose a PDF, confirm sending it to Google Gemini, review the transcription, and download an editable Word document. The React interface runs in a browser. A local Node server handles the Gemini key and calls. The browser creates the DOCX.

## Run on your computer

Use Node.js 22 or newer and npm. In this directory, run:

```sh
npm install
npm run build
```

Set `GEMINI_API_KEY` in the server environment and set `GEMINI_MODEL` to a PDF-capable Gemini model ID available to your account. For example, in Bash:

```bash
read -rsp 'Gemini API key: ' GEMINI_API_KEY
echo
read -rp 'Gemini model ID: ' GEMINI_MODEL
export GEMINI_API_KEY GEMINI_MODEL
npm start
```

Open <http://127.0.0.1:4173>. Choose a PDF and press **Send PDF to Gemini** only if you have permission to share it. After reviewing the preview, click **Download Word Doc**. Stop the server with Ctrl+C and clear the variables with `unset GEMINI_API_KEY GEMINI_MODEL`.

## Privacy and limitations

- Use this on a trusted, single-user computer. The service binds to IPv4 loopback and has no login. Other local processes could use its API quota. Keep it off public networks and avoid forwarding its port.
- Each confirmed request sends the PDF content to Google. Charges and Google's applicable data policies may apply. Keep API keys, PDFs and conversions out of source control.
- The app accepts up to 40 MiB per PDF. Files over 10 MiB use the Gemini Files API. The server requests deletion after processing, including failed extractions when an upload reference is available. Cleanup can fail. Provider and model limits can be lower.
- This tool transcribes text and basic formatting. It represents table rows as text. It can omit text or introduce errors. Check the result against the original, especially names, dates and numbers.

## Offline tests

Run `npm test` with Node.js installed, even before installing dependencies. The tests exercise the local HTTP endpoint with a fake Gemini client, including permission checks, error handling, large file cleanup and truncated results. They use synthetic bytes and make no Google requests. They do not exercise the frontend build or a real model.
