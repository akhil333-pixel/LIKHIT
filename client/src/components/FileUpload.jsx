import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { CloudUpload, FileText, X, Image as ImageIcon } from 'lucide-react';
import { getFileSize } from '../utils/helpers';

const ACCEPTED = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'application/pdf': ['.pdf'],
};
const MAX_FILES = 10;
const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

export default function FileUpload({ files = [], onAdd, onRemove }) {
  const [dropError, setDropError] = useState('');

  const onDrop = useCallback(
    (accepted, rejected) => {
      setDropError('');
      if (rejected.length > 0) {
        const msgs = rejected
          .map((r) => `${r.file.name}: ${r.errors.map((e) => e.message).join(', ')}`)
          .join('\n');
        setDropError(msgs);
      }
      if (accepted.length > 0) {
        const newFiles = accepted.map((file) => ({
          id: `${file.name}-${file.size}-${Date.now()}`,
          name: file.name,
          size: file.size,
          type: file.type,
          preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
          raw: file,
        }));
        onAdd(newFiles);
      }
    },
    [onAdd]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    maxFiles: MAX_FILES,
    maxSize: MAX_SIZE,
    multiple: true,
  });

  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`
          relative flex flex-col items-center justify-center gap-3
          rounded-xl border-2 border-dashed p-10 cursor-pointer
          transition-colors duration-200
          ${isDragActive
            ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
            : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-primary-400 dark:hover:border-primary-500 hover:bg-gray-50 dark:hover:bg-slate-800/80'}
        `}
      >
        <input {...getInputProps()} />
        <CloudUpload
          size={40}
          className={isDragActive ? 'text-primary-500' : 'text-gray-400 dark:text-slate-500'}
        />
        {isDragActive ? (
          <p className="text-primary-600 dark:text-primary-400 font-medium">Drop files here…</p>
        ) : (
          <>
            <p className="text-sm text-gray-600 dark:text-slate-300 text-center">
              <span className="font-semibold text-primary-600 dark:text-primary-400">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs text-gray-400 dark:text-slate-500">
              JPEG, PNG or PDF — max {MAX_FILES} files, {getFileSize(MAX_SIZE)} each
            </p>
          </>
        )}
      </div>

      {/* Drop errors */}
      {dropError && (
        <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 p-3 text-xs text-red-700 dark:text-red-400 whitespace-pre-line">
          {dropError}
        </div>
      )}

      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
            <span>{files.length} file{files.length !== 1 ? 's' : ''} selected</span>
            <span>Total: {getFileSize(totalSize)}</span>
          </div>

          <AnimatePresence mode="popLayout">
            {files.map((file) => (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-3 rounded-lg border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm"
              >
                {/* Thumbnail */}
                <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-gray-100 dark:bg-slate-800 overflow-hidden flex-shrink-0">
                  {file.preview ? (
                    <img src={file.preview} alt={file.name} className="w-full h-full object-cover" />
                  ) : file.type === 'application/pdf' ? (
                    <FileText size={22} className="text-red-500 dark:text-red-400" />
                  ) : (
                    <ImageIcon size={22} className="text-gray-400 dark:text-slate-500" />
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 dark:text-slate-100 truncate">{file.name}</p>
                  <p className="text-xs text-gray-400 dark:text-slate-400">{getFileSize(file.size)}</p>
                </div>

                {/* Remove */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (file.preview) URL.revokeObjectURL(file.preview);
                    onRemove(file.id);
                  }}
                  className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors cursor-pointer"
                  aria-label={`Remove ${file.name}`}
                >
                  <X size={16} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
