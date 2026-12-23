import React, { useState } from 'react';
import { Header } from './components/Header';
import { FileUpload } from './components/FileUpload';
import { Preview } from './components/Preview';

import { generateDocx } from './services/docxService';
import { Loader2, AlertCircle } from 'lucide-react';

enum AppStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}

export default function App() {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [extractedText, setExtractedText] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const [selection, setSelection] = useState<File | null>(null);

  const handleFileSelect = (file: File) => {
    if (!file.size || file.size > 40 * 1024 * 1024) {
      setErrorMessage('Choose a nonempty PDF no larger than 40 MiB.');
      setStatus(AppStatus.ERROR);
      return;
    }
    setSelection(file);
  };

  const handleExtract = async () => {
    if (!selection || status !== AppStatus.IDLE) return;
    const file = selection;
    setStatus(AppStatus.PROCESSING);
    setFileName(file.name);
    setErrorMessage('');
    setExtractedText('');

    try {
      const response = await fetch('/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf', 'X-PDF-Consent': 'yes' },
        body: file,
      });
      const { text, error } = await response.json();
      if (!response.ok || !text) throw new Error(error || 'Failed to process the PDF.');
      setExtractedText(text);
      setStatus(AppStatus.SUCCESS);
    } catch (error) {
      setStatus(AppStatus.ERROR);
      setErrorMessage(error instanceof Error ? error.message : 'Failed to process the PDF.');
    }
  };

  const handleDownload = async () => {
    if (!extractedText) return;
    try {
      await generateDocx(extractedText, fileName.replace(/\.pdf$/i, '') + '_converted.docx');
    } catch {
      alert('Failed to generate Word document.');
    }
  };

  const handleReset = () => {
    setSelection(null);
    setStatus(AppStatus.IDLE);
    setExtractedText('');
    setFileName('');
    setErrorMessage('');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">

          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Convert PDF to Word
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Choose a PDF to extract its text, review the result and save an editable Word document.
            </p>
          </div>

          {status === AppStatus.IDLE && !selection && (
            <FileUpload onFileSelect={handleFileSelect} />
          )}

          {status === AppStatus.IDLE && selection && (
            <section className="mx-auto max-w-xl rounded-2xl border bg-white p-6 space-y-4">
              <h3 className="font-semibold break-all">{selection.name}</h3>
              <p className="text-slate-700">
                This PDF is still on your device. Sending it shares the entire file with
                Google Gemini for text extraction. Large files also use the Gemini Files API.
                Your API account may incur charges. Only send files you have permission to share.
              </p>
              <div className="flex flex-wrap gap-3">
                <button onClick={handleExtract} className="px-4 py-2 bg-blue-600 text-white rounded-lg">
                  Send PDF to Gemini
                </button>
                <button onClick={handleReset} className="px-4 py-2 border rounded-lg">Cancel</button>
              </div>
            </section>
          )}

          {status === AppStatus.PROCESSING && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in zoom-in duration-300">
              <div className="relative">
                <div className="absolute inset-0 bg-blue-100 rounded-full animate-ping opacity-75"></div>
                <div className="relative bg-blue-50 p-4 rounded-full">
                  <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                </div>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Processing Document</h3>
                <p className="text-slate-500 mt-1">Uploading and analyzing PDF with Gemini AI...</p>
                <p className="text-xs text-slate-400 mt-2">Larger files may take several minutes.</p>
              </div>
            </div>
          )}

          {status === AppStatus.ERROR && (
             <div className="bg-red-50 rounded-2xl border border-red-100 p-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="bg-red-100 p-3 rounded-full">
                <AlertCircle className="w-8 h-8 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-red-900">Extraction Failed</h3>
                <p className="text-red-700 mt-1 max-w-md mx-auto">{errorMessage}</p>
              </div>
              <button
                onClick={handleReset}
                className="mt-4 px-4 py-2 bg-white border border-red-200 text-red-700 font-medium rounded-lg hover:bg-red-50 transition-colors shadow-sm"
              >
                Try Another File
              </button>
            </div>
          )}

          {status === AppStatus.SUCCESS && (
            <Preview
              extractedText={extractedText}
              fileName={fileName}
              onDownload={handleDownload}
              onReset={handleReset}
            />
          )}

        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 mt-12">
        <div className="max-w-5xl mx-auto px-4 text-center text-slate-400 text-sm">
          <p>Check names, numbers and formatting against the original PDF before using the document.</p>
        </div>
      </footer>
    </div>
  );
}
