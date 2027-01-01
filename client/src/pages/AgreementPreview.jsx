import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Printer, AlertCircle } from 'lucide-react';
import Stepper from '../components/Stepper';
import DocumentPreview from '../components/DocumentPreview';
import { useDocument } from '../context/DocumentContext';

export default function AgreementPreview() {
  const { documentPreview, documentMetadata, setStep } = useDocument();
  const navigate = useNavigate();
  const [animate] = useState(true);

  useEffect(() => {
    setStep(4);
    if (!documentPreview) {
      navigate('/review');
    }
  }, [documentPreview, navigate, setStep]);

  const handlePrint = () => {
    window.print();
  };

  const handleFieldClick = useCallback(() => {
    navigate('/review');
  }, [navigate]);

  if (!documentPreview) return null;

  const missingCount = documentMetadata?.fieldsMissing?.length || 0;

  return (
    <div className="px-4 sm:px-6 lg:px-10 py-6 max-w-5xl mx-auto">
      <Stepper />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-xl font-bold text-navy-900 dark:text-white">Agreement Preview</h1>
          <span className="text-[10px] uppercase font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 px-2.5 py-0.5 rounded-full tracking-wider">
            Draft
          </span>
          {typeof documentMetadata?.completionPercent === 'number' && (
            <span className="text-xs font-medium text-gray-500 dark:text-slate-400">
              {documentMetadata.completionPercent}% complete
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors no-print cursor-pointer"
          >
            <Printer size={16} />
            Print
          </button>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 p-4 mb-6 no-print space-y-1.5">
        <div className="flex items-start gap-2">
          <AlertCircle size={16} className="text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            This is a computer-generated draft. Please review all details carefully before use.
            Verify applicable state stamp duty and registration requirements before execution.
          </p>
        </div>
        {missingCount > 0 && (
          <p className="text-xs text-amber-900 dark:text-amber-200 font-medium ml-6">
            {missingCount} highlighted placeholder{missingCount === 1 ? ' is' : 's are'} still empty — click any highlighted <span className="font-mono">[field]</span> in the document to return and fill it in.
          </p>
        )}
      </div>

      {/* Document */}
      <DocumentPreview
        content={documentPreview}
        animate={animate}
        onFieldClick={handleFieldClick}
      />

      {/* Actions */}
      <div className="flex items-center justify-between mt-8 no-print">
        <button
          type="button"
          onClick={() => navigate('/review')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          Edit Details
        </button>
        <button
          type="button"
          onClick={() => {
            setStep(5);
            navigate('/export');
          }}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors cursor-pointer shadow-md"
        >
          Proceed to Export
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
