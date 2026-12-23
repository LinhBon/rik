import React from 'react';
import { FileText, Sparkles } from 'lucide-react';

export const Header: React.FC = () => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50 bg-opacity-90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="bg-blue-600 p-1.5 rounded-lg">
            <FileText className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            PDF<span className="text-blue-600">2Docx</span>
          </h1>
        </div>
        <div className="flex items-center space-x-2 text-sm font-medium text-slate-600 bg-slate-50 px-3 py-1 rounded-full border border-slate-200">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Google Gemini</span>
        </div>
      </div>
    </header>
  );
};
