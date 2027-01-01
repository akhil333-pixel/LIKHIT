import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, FileSpreadsheet, Copy, Check, ArrowLeft, RotateCcw } from 'lucide-react';
import Stepper from '../components/Stepper';
import { useDocument } from '../context/DocumentContext';
import * as api from '../services/api';
import { downloadBlob, formatCurrency, formatDate } from '../utils/helpers';

export default function Export() {
  const {
    selectedTemplate,
    formData,
    documentPreview,
    documentText,
    documentMetadata,
    setStep,
    resetAll,
  } = useDocument();

  const navigate = useNavigate();
  const [downloadingPDF, setDownloadingPDF] = useState(false);
  const [downloadingDOCX, setDownloadingDOCX] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setStep(5);
    if (!documentPreview) {
      navigate('/preview');
    }
  }, [documentPreview, navigate, setStep]);

  const templateId = selectedTemplate?.id || documentMetadata?.templateId || 'rental-agreement';
  const baseFilename = (selectedTemplate?.name || documentMetadata?.templateName || 'Legal_Document')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const handleDownloadPDF = useCallback(async () => {
    setError('');
    setDownloadingPDF(true);
    try {
      const blob = await api.downloadPDF(templateId, formData);
      downloadBlob(blob, `${baseFilename}.pdf`);
      setDownloadSuccess('pdf');
      setTimeout(() => setDownloadSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to download PDF');
    } finally {
      setDownloadingPDF(false);
    }
  }, [templateId, baseFilename, formData]);

  const handleDownloadDOCX = useCallback(async () => {
    setError('');
    setDownloadingDOCX(true);
    try {
      const blob = await api.downloadDOCX(templateId, formData);
      downloadBlob(blob, `${baseFilename}.docx`);
      setDownloadSuccess('docx');
      setTimeout(() => setDownloadSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to download DOCX');
    } finally {
      setDownloadingDOCX(false);
    }
  }, [templateId, baseFilename, formData]);

  const handleCopyText = useCallback(async () => {
    try {
      let plainText = documentText;
      if (!plainText) {
        const tmp = document.createElement('div');
        tmp.innerHTML = documentPreview;
        plainText = tmp.textContent || tmp.innerText || '';
      }
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Failed to copy text to clipboard');
    }
  }, [documentText, documentPreview]);

  const handleCreateAnother = useCallback(() => {
    resetAll();
    navigate('/new');
  }, [resetAll, navigate]);

  // Dynamic summary supporting both built-in rental agreements and any custom template
  const summary = useMemo(() => {
    const pick = (...keys) => {
      for (const k of keys) {
        if (formData[k] !== undefined && formData[k] !== null && String(formData[k]).trim() !== '') {
          return String(formData[k]);
        }
      }
      return '';
    };

    const rows = [
      { label: 'Document Type', value: selectedTemplate?.name || documentMetadata?.templateName || 'Legal Document' },
    ];

    const isRental = Boolean(
      pick('landlord_full_name', 'lessor_name', 'lessor_full_name', 'tenant_full_name', 'lessee_name', 'lessee_full_name')
    );

    if (isRental) {
      const landlord = pick('landlord_full_name', 'lessor_name', 'lessor_full_name', 'landlordName');
      const tenant = pick('tenant_full_name', 'lessee_name', 'lessee_full_name', 'tenantName');
      const property = pick('property_address', 'propertyAddress', 'premises_address');
      const rent = pick('monthly_rent', 'monthly_rent_amount', 'monthlyRent');
      const deposit = pick('security_deposit', 'security_deposit_amount', 'securityDeposit');
      const duration = pick('lease_duration', 'lease_period', 'agreementDuration');
      const startDate = pick('lease_start_date', 'commencement_date');

      if (landlord) rows.push({ label: 'Landlord / Lessor', value: landlord });
      if (tenant) rows.push({ label: 'Tenant / Lessee', value: tenant });
      if (property) rows.push({ label: 'Property', value: property.length > 65 ? `${property.slice(0, 65)}…` : property });
      if (rent) rows.push({ label: 'Monthly Rent', value: /^\d+(\.\d+)?$/.test(rent) ? formatCurrency(rent) : rent });
      if (deposit) rows.push({ label: 'Security Deposit', value: /^\d+(\.\d+)?$/.test(deposit) ? formatCurrency(deposit) : deposit });
      if (duration) rows.push({ label: 'Duration', value: /month|year/i.test(duration) ? duration : `${duration} months` });
      if (startDate) rows.push({ label: 'Start Date', value: /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? formatDate(startDate) : startDate });
    } else {
      // Custom non-rental templates: display up to 6 key populated fields cleanly
      Object.entries(formData)
        .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
        .slice(0, 6)
        .forEach(([k, v]) => {
          const strVal = String(v);
          rows.push({
            label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
            value: strVal.length > 65 ? `${strVal.slice(0, 65)}…` : strVal,
          });
        });
    }

    if (typeof documentMetadata?.completionPercent === 'number') {
      rows.push({ label: 'Completion', value: `${documentMetadata.completionPercent}%` });
    }

    return rows;
  }, [formData, selectedTemplate, documentMetadata]);

  return (
    <div className="px-4 sm:px-6 lg:px-10 py-6 max-w-4xl mx-auto">
      <Stepper />

      <div className="mb-8">
        <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-1">Export Document</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400">Download your document or copy its contents.</p>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 p-4 mb-6">
          <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* Document summary */}
      <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 mb-8 shadow-sm">
        <h2 className="text-sm font-semibold text-navy-800 dark:text-slate-200 mb-4">Document Summary</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
          {summary.map((s) => (
            <div key={s.label} className="flex items-baseline gap-2">
              <dt className="text-xs text-gray-500 dark:text-slate-400 min-w-[125px] shrink-0">{s.label}:</dt>
              <dd className="text-sm font-medium text-navy-900 dark:text-white break-words">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Export options */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {/* PDF */}
        <button
          type="button"
          onClick={handleDownloadPDF}
          disabled={downloadingPDF}
          className={`
            relative flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all duration-200 cursor-pointer
            ${downloadSuccess === 'pdf'
              ? 'border-green-400 bg-green-50 dark:bg-green-950/40'
              : 'border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-primary-400 dark:hover:border-primary-500 hover:shadow-lg'}
            disabled:opacity-60 disabled:cursor-not-allowed
          `}
        >
          {downloadingPDF ? (
            <span className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
          ) : downloadSuccess === 'pdf' ? (
            <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-950/60 flex items-center justify-center">
              <Check size={20} className="text-green-600 dark:text-green-400" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/50 flex items-center justify-center">
              <FileText size={22} className="text-red-500 dark:text-red-400" />
            </div>
          )}
          <span className="text-sm font-semibold text-navy-900 dark:text-white">
            {downloadSuccess === 'pdf' ? 'Downloaded!' : 'Download PDF'}
          </span>
          <span className="text-[11px] text-gray-400 dark:text-slate-400">Print-ready format</span>
        </button>

        {/* DOCX */}
        <button
          type="button"
          onClick={handleDownloadDOCX}
          disabled={downloadingDOCX}
          className={`
            relative flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all duration-200 cursor-pointer
            ${downloadSuccess === 'docx'
              ? 'border-green-400 bg-green-50 dark:bg-green-950/40'
              : 'border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-primary-400 dark:hover:border-primary-500 hover:shadow-lg'}
            disabled:opacity-60 disabled:cursor-not-allowed
          `}
        >
          {downloadingDOCX ? (
            <span className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
          ) : downloadSuccess === 'docx' ? (
            <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-950/60 flex items-center justify-center">
              <Check size={20} className="text-green-600 dark:text-green-400" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center">
              <FileSpreadsheet size={22} className="text-blue-500 dark:text-blue-400" />
            </div>
          )}
          <span className="text-sm font-semibold text-navy-900 dark:text-white">
            {downloadSuccess === 'docx' ? 'Downloaded!' : 'Download DOCX'}
          </span>
          <span className="text-[11px] text-gray-400 dark:text-slate-400">Editable Word document</span>
        </button>

        {/* Copy */}
        <button
          type="button"
          onClick={handleCopyText}
          className={`
            relative flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all duration-200 cursor-pointer
            ${copied
              ? 'border-green-400 bg-green-50 dark:bg-green-950/40'
              : 'border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-primary-400 dark:hover:border-primary-500 hover:shadow-lg'}
          `}
        >
          {copied ? (
            <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-950/60 flex items-center justify-center">
              <Check size={20} className="text-green-600 dark:text-green-400" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-lg bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center">
              <Copy size={22} className="text-violet-500 dark:text-violet-400" />
            </div>
          )}
          <span className="text-sm font-semibold text-navy-900 dark:text-white">
            {copied ? 'Copied!' : 'Copy Text'}
          </span>
          <span className="text-[11px] text-gray-400 dark:text-slate-400">Plain text to clipboard</span>
        </button>
      </div>

      {/* Bottom actions */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => navigate('/review')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          Edit & Regenerate
        </button>
        <button
          type="button"
          onClick={handleCreateAnother}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary-500 text-white text-sm font-semibold
                     hover:bg-primary-600 transition-colors cursor-pointer"
        >
          <RotateCcw size={16} />
          Create Another Document
        </button>
      </div>
    </div>
  );
}
