import React, { useCallback, useState } from 'react';
import { UploadCloud, FileType } from 'lucide-react';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'application/pdf') {
        onFileSelect(file);
      } else {
        alert('Please upload a PDF file.');
      }
    }
  }, [onFileSelect]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.type === 'application/pdf') {
        onFileSelect(file);
      } else {
        alert('Please upload a PDF file.');
      }
    }
  }, [onFileSelect]);

  return (
    <div
      className={`relative group cursor-pointer rounded-3xl border-2 border-dashed transition-all duration-300 ease-in-out
        ${isDragging
          ? 'border-blue-500 bg-blue-50 scale-[1.01]'
          : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50'
        }
      `}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        accept=".pdf"
        aria-label="Choose a PDF"
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        onChange={handleFileInput}
      />

      <div className="p-10 sm:p-16 flex flex-col items-center justify-center text-center space-y-4">
        <div className={`p-4 rounded-full transition-colors duration-300 ${isDragging ? 'bg-blue-200' : 'bg-slate-100 group-hover:bg-blue-100'}`}>
          <UploadCloud className={`w-10 h-10 transition-colors duration-300 ${isDragging ? 'text-blue-600' : 'text-slate-400 group-hover:text-blue-500'}`} />
        </div>

        <div className="space-y-1">
          <p className="text-lg font-semibold text-slate-700">
            Choose a PDF or drop it here
          </p>
          <p className="text-sm text-slate-500">
            Up to 40 MiB. You will confirm before sending the file to Google Gemini.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 mt-4 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-sm">
          <FileType className="w-3 h-3" />
          <span>Supports text and scanned PDFs</span>
        </div>
      </div>
    </div>
  );
};
