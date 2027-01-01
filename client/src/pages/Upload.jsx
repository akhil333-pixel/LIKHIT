import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Loader2,
  FileSearch,
  ArrowLeft,
  UploadCloud,
  CheckCircle2,
  Trash2,
  UserCheck,
  FileText,
  AlertCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import Stepper from '../components/Stepper';
import FileUpload from '../components/FileUpload';
import { useDocument } from '../context/DocumentContext';
import * as api from '../services/api';
import { getFileSize } from '../utils/helpers';

/**
 * Determine predefined document upload slots for a given template.
 */
function resolveExpectedSlots(template) {
  if (template?.expectedDocuments && template.expectedDocuments.length > 0) {
    return template.expectedDocuments;
  }

  const name = (template?.name || template?.id || '').toLowerCase();
  const desc = (template?.description || '').toLowerCase();
  const fullText = `${name} ${desc}`;

  // Rental / Lease agreements -> 2 slots: Lessor & Lessee
  if (fullText.includes('rent') || fullText.includes('lease') || fullText.includes('tenan')) {
    return [
      {
        slotId: 'lessor_doc',
        label: 'Lessor / Landlord Document',
        party: 'landlord',
        description: "Upload Property Owner's Aadhaar, PAN card, or Passport.",
        required: true,
      },
      {
        slotId: 'lessee_doc',
        label: 'Lessee / Tenant Document',
        party: 'tenant',
        description: "Upload Tenant's Aadhaar, PAN card, or Passport.",
        required: true,
      },
    ];
  }

  // Affidavit / Declaration -> 1 slot: Deponent
  if (fullText.includes('affidavit') || fullText.includes('declaration')) {
    return [
      {
        slotId: 'deponent_doc',
        label: 'Deponent / Declarant Document',
        party: 'landlord',
        description: "Upload Declarant's Aadhaar, PAN card, or Voter ID.",
        required: true,
      },
    ];
  }

  // Sale / Purchase / Conveyance -> 2 slots: Seller & Buyer
  if (fullText.includes('sale') || fullText.includes('vendor') || fullText.includes('buyer')) {
    return [
      {
        slotId: 'seller_doc',
        label: 'Seller / Vendor Document',
        party: 'landlord',
        description: "Upload Seller's Aadhaar or PAN card.",
        required: true,
      },
      {
        slotId: 'buyer_doc',
        label: 'Buyer / Purchaser Document',
        party: 'tenant',
        description: "Upload Buyer's Aadhaar or PAN card.",
        required: true,
      },
    ];
  }

  // Default: Primary Document Holder
  return [
    {
      slotId: 'primary_doc',
      label: 'Primary Party Document',
      party: 'landlord',
      description: 'Upload Aadhaar, PAN card, or Government ID proof.',
      required: true,
    },
  ];
}

export default function Upload() {
  const {
    selectedTemplate,
    uploadedFiles,
    addFiles,
    removeFile,
    setExtractedData,
    setStep,
    setProcessing,
    isProcessing,
    addError,
    clearErrors,
    errors,
  } = useDocument();

  const navigate = useNavigate();
  const [processingMessage, setProcessingMessage] = useState('');
  const [templateDetails, setTemplateDetails] = useState(null);

  // Files partitioned by slotId: { [slotId]: fileObj[] }
  const [slotFiles, setSlotFiles] = useState({});
  // Extra general files
  const [extraFiles, setExtraFiles] = useState([]);

  useEffect(() => {
    setStep(1);
    if (!selectedTemplate) {
      navigate('/new');
      return;
    }

    // Fetch full template to ensure expectedDocuments and styling are present
    let cancelled = false;
    (async () => {
      try {
        const res = await api.getTemplate(selectedTemplate.id);
        const tpl = res.data || res;
        if (!cancelled && tpl) {
          setTemplateDetails(tpl);
        }
      } catch {
        // Fallback to selectedTemplate
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedTemplate, navigate, setStep]);

  const activeTemplate = templateDetails || selectedTemplate;

  const expectedSlots = useMemo(() => {
    return resolveExpectedSlots(activeTemplate);
  }, [activeTemplate]);

  const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.pdf'];
  const MAX_SLOT_SIZE = 10 * 1024 * 1024;

  // Handle slot file upload (supports multiple photos per slot, e.g. Aadhaar front + back)
  const handleSlotFileChange = (slotId, e, party) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    e.target.value = '';

    clearErrors();
    const validFiles = [];
    for (const file of selected) {
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!ALLOWED_TYPES.includes(file.type) && !ALLOWED_EXTS.includes(ext)) {
        addError(`"${file.name}" is not a supported file type. Please upload JPG, PNG, or PDF.`);
        continue;
      }
      if (file.size > MAX_SLOT_SIZE) {
        addError(`"${file.name}" exceeds the 10 MB size limit.`);
        continue;
      }
      validFiles.push({
        id: `${slotId}-${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: file.type,
        preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
        raw: file,
        slotId,
        assignedRole: party || 'landlord',
      });
    }

    if (validFiles.length === 0) return;

    setSlotFiles((prev) => ({
      ...prev,
      [slotId]: [...(prev[slotId] || []), ...validFiles],
    }));
  };

  const handleRemoveSlotFile = (slotId, fileId) => {
    setSlotFiles((prev) => {
      const current = prev[slotId] || [];
      const target = current.find((f) => f.id === fileId);
      if (target?.preview) URL.revokeObjectURL(target.preview);
      const remaining = current.filter((f) => f.id !== fileId);
      const next = { ...prev };
      if (remaining.length === 0) {
        delete next[slotId];
      } else {
        next[slotId] = remaining;
      }
      return next;
    });
  };

  const handleAddExtraFiles = (newFiles) => {
    clearErrors();
    setExtraFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveExtraFile = (fileId) => {
    setExtraFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  // Check required slots completion
  const totalUploadedCount =
    Object.values(slotFiles).reduce((sum, list) => sum + list.length, 0) + extraFiles.length;

  const handleProcess = useCallback(async () => {
    if (totalUploadedCount === 0) {
      addError('Please upload at least one required identity document to proceed.');
      return;
    }

    clearErrors();
    setProcessing(true);

    try {
      // Gather all files with metadata (flattening multi-photo slots)
      const allFileObjects = [
        ...Object.values(slotFiles).flat(),
        ...extraFiles,
      ];

      setProcessingMessage('Uploading documents…');
      const rawFiles = allFileObjects.map((f) => f.raw).filter(Boolean);
      const uploadResult = await api.uploadFiles(rawFiles);
      const serverFiles = (uploadResult.data?.files || uploadResult.files || []).map((sf, idx) => ({
        ...sf,
        slotId: allFileObjects[idx]?.slotId || null,
        assignedRole: allFileObjects[idx]?.assignedRole || null,
      }));

      // Step 2: Extract data via AI
      setProcessingMessage('AI is analyzing your documents with Gemini…');
      setStep(2);
      const extractionResult = await api.extractData(
        serverFiles,
        activeTemplate?.id || 'rental-agreement'
      );

      // Populate extracted data and tag each doc with its slot-assigned role
      const rawExtraction = extractionResult.data?.extraction || extractionResult.extraction || extractionResult;
      const extraction = { ...rawExtraction };

      if (Array.isArray(extraction.documents)) {
        extraction.documents = extraction.documents.map((doc, idx) => {
          const fileIdx =
            typeof doc.source?.file_index === 'number' && allFileObjects[doc.source.file_index]
              ? doc.source.file_index
              : idx;
          const correspondingFile = allFileObjects[fileIdx];
          return {
            ...doc,
            source: {
              ...(doc.source || {}),
              file_name: correspondingFile?.name || doc.source?.file_name || `Document #${idx + 1}`,
              file_index: fileIdx,
            },
            assignedRole: correspondingFile?.assignedRole || (idx === 0 ? 'landlord' : 'tenant'),
            slotId: correspondingFile?.slotId || null,
          };
        });
      }

      setExtractedData(extraction);
      setStep(3);
      navigate('/review');
    } catch (err) {
      addError(err.message || 'Failed to process documents. Please try again.');
      setStep(1);
    } finally {
      setProcessing(false);
      setProcessingMessage('');
    }
  }, [
    totalUploadedCount,
    slotFiles,
    extraFiles,
    activeTemplate,
    clearErrors,
    setProcessing,
    setStep,
    setExtractedData,
    addError,
    navigate,
  ]);

  return (
    <div className="px-4 sm:px-6 lg:px-10 py-6 max-w-4xl mx-auto">
      <Stepper />

      {/* Processing overlay */}
      {isProcessing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 dark:bg-slate-950/85 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 p-8 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-gray-200 dark:border-slate-800 shadow-2xl">
            <div className="relative">
              <Loader2 size={48} className="text-primary-500 animate-spin" />
              <FileSearch size={20} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary-700 dark:text-primary-300" />
            </div>
            <p className="text-sm font-semibold text-navy-800 dark:text-white">{processingMessage}</p>
            <p className="text-xs text-gray-500 dark:text-slate-400">Extracting name, address, ID numbers & variables…</p>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/60 px-2 py-0.5 rounded border border-primary-200 dark:border-primary-800">
            {activeTemplate?.name || 'Legal Template'}
          </span>
          {activeTemplate?.isCustom && (
            <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
              Custom Format
            </span>
          )}
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-navy-950 dark:text-white">
          Required Document Uploads
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400">
          We analyzed your document format: upload the required identity documents below. Our AI will automatically extract personal information and map it to the respective fields.
        </p>
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 p-4 mb-6">
          {errors.map((err, i) => (
            <p key={i} className="text-xs sm:text-sm text-red-700 dark:text-red-400 font-medium">
              • {err}
            </p>
          ))}
        </div>
      )}

      {/* ─── DYNAMIC PREDEFINED UPLOAD SLOTS ─── */}
      <div className="space-y-5 mb-8">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <UserCheck size={16} className="text-primary-600 dark:text-primary-400" />
            Document Upload Slots ({expectedSlots.filter((s) => s.required !== false).length} Required)
          </h2>
          <span className="text-xs text-gray-500 dark:text-slate-400">
            {Object.keys(slotFiles).length} of {expectedSlots.length} slots uploaded
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {expectedSlots.map((slot, idx) => {
            const uploadedList = slotFiles[slot.slotId] || [];
            const isFilled = uploadedList.length > 0;

            return (
              <div
                key={slot.slotId || idx}
                className={`rounded-2xl border-2 transition-all p-5 flex flex-col justify-between ${
                  isFilled
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-sm'
                    : 'border-dashed border-gray-300 dark:border-slate-700 hover:border-primary-400 dark:hover:border-primary-500 bg-white dark:bg-slate-900 shadow-sm'
                }`}
              >
                <div>
                  {/* Slot Header */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        isFilled ? 'bg-emerald-600 text-white' : 'bg-primary-100 dark:bg-primary-950/70 text-primary-700 dark:text-primary-300'
                      }`}>
                        {idx + 1}
                      </span>
                      <h3 className="font-bold text-sm text-navy-950 dark:text-white">
                        {slot.label}
                      </h3>
                    </div>

                    {isFilled ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                        <CheckCircle2 size={12} /> {uploadedList.length} {uploadedList.length === 1 ? 'File' : 'Files'} Ready
                      </span>
                    ) : slot.required ? (
                      <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-full">
                        Required
                      </span>
                    ) : (
                      <span className="text-[10px] text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                        Optional
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-gray-500 dark:text-slate-400 mb-4 leading-relaxed">
                    {slot.description || 'Upload clear Aadhaar (front & back photos), PAN card, or Government Photo ID.'}
                  </p>

                  {/* Upload State */}
                  {isFilled ? (
                    <div className="space-y-2.5">
                      {uploadedList.map((uploadedFile) => (
                        <div
                          key={uploadedFile.id}
                          className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3 shadow-xs"
                        >
                          <div className="flex items-center gap-3 overflow-hidden">
                            {uploadedFile.preview ? (
                              <img
                                src={uploadedFile.preview}
                                alt="Preview"
                                className="w-10 h-10 object-cover rounded-lg border border-gray-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                <FileText size={20} />
                              </div>
                            )}
                            <div className="overflow-hidden">
                              <p className="text-xs font-semibold text-navy-950 dark:text-white truncate max-w-[180px]">
                                {uploadedFile.name}
                              </p>
                              <p className="text-[11px] text-gray-400 dark:text-slate-400">
                                {getFileSize(uploadedFile.size)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveSlotFile(slot.slotId, uploadedFile.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                            title="Remove file"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}

                      <label className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-700 hover:border-primary-500 bg-white/70 dark:bg-slate-800/50 hover:bg-primary-50/30 text-xs font-semibold text-primary-700 dark:text-primary-300 transition-all cursor-pointer">
                        <Plus size={14} />
                        Add Back Side / Another Photo
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg"
                          onChange={(e) => handleSlotFileChange(slot.slotId, e, slot.party)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 hover:border-primary-500 dark:hover:border-primary-400 bg-gray-50/60 dark:bg-slate-800/60 hover:bg-primary-50/30 dark:hover:bg-slate-800 transition-all cursor-pointer group text-center">
                      <UploadCloud size={28} className="text-gray-400 dark:text-slate-400 group-hover:text-primary-500 mb-2 transition-colors" />
                      <span className="text-xs font-semibold text-navy-800 dark:text-slate-200 group-hover:text-primary-700 dark:group-hover:text-primary-300">
                        Select Document(s) for {slot.label.split('(')[0].trim()}
                      </span>
                      <span className="text-[10px] text-gray-400 dark:text-slate-400 mt-1">
                        Select 1 or more photos (e.g. Front & Back) or PDF (up to 10MB each)
                      </span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.png,.jpg,.jpeg"
                        onChange={(e) => handleSlotFileChange(slot.slotId, e, slot.party)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── ADDITIONAL SUPPORTING DOCUMENTS (OPTIONAL) ─── */}
      <div className="mb-8 p-5 rounded-2xl bg-gray-50/70 dark:bg-slate-900/70 border border-gray-200 dark:border-slate-800">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
          <Plus size={14} />
          Additional Supporting Documents (Optional)
        </h3>
        <p className="text-xs text-gray-500 dark:text-slate-400 mb-4">
          Have utility bills, electricity meter receipts, previous title deeds, or extra witness IDs? Upload them here.
        </p>

        <FileUpload
          files={extraFiles}
          onAdd={handleAddExtraFiles}
          onRemove={handleRemoveExtraFile}
        />
      </div>

      {/* ─── ACTIONS ─── */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-8">
        <button
          type="button"
          onClick={() => navigate('/new')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          Back
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setExtractedData(null);
              setStep(3);
              navigate('/review');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Skip & Fill Details Directly
            <ArrowRight size={15} />
          </button>

          <button
            type="button"
            onClick={handleProcess}
            disabled={totalUploadedCount === 0 || isProcessing}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold
                       disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer"
          >
            Process Documents ({totalUploadedCount})
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
