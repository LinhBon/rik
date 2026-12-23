import React from 'react';
import { Download, RefreshCw, FileText, CheckCircle2 } from 'lucide-react';

interface PreviewProps {
  extractedText: string;
  fileName: string;
  onDownload: () => void;
  onReset: () => void;
}

export const Preview: React.FC<PreviewProps> = ({ extractedText, fileName, onDownload, onReset }) => {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

      <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3 text-green-800">
        <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
        <p className="text-sm font-medium">Successfully extracted text from <span className="font-bold">{fileName}</span></p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col max-h-[600px]">
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <h3 className="font-semibold text-slate-700 flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Document Preview
          </h3>
          <span className="text-xs text-slate-500 uppercase tracking-wider font-medium">Read Only</span>
        </div>
        <div className="p-6 overflow-y-auto font-serif text-slate-800 leading-relaxed whitespace-pre-wrap">
          {extractedText}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
        <button
          onClick={onReset}
          className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 transition-colors focus:ring-2 focus:ring-slate-200 focus:outline-none"
        >
          <RefreshCw className="w-5 h-5" />
          Convert Another
        </button>
        <button
          onClick={onDownload}
          className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all hover:scale-105 active:scale-95 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:outline-none"
        >
          <Download className="w-5 h-5" />
          Download Word Doc
        </button>
      </div>
    </div>
  );
};
