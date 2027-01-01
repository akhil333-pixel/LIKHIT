import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Save,
  ArrowRight,
  Eye,
  Sliders,
  FileCode,
  Tag,
  Highlighter,
  HelpCircle,
  X,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Layers,
  Files,
  Pencil,
  ArrowLeft,
} from 'lucide-react';
import * as api from '../services/api';
import { useDocument } from '../context/DocumentContext';

const DETECTED_BADGES = {
  highlighted_part: { label: 'Highlighted Part', color: 'bg-amber-100 text-amber-800 border-amber-300', icon: Highlighter },
  blank_space: { label: 'Blank Space (____)', color: 'bg-blue-100 text-blue-800 border-blue-300', icon: Tag },
  name_or_party: { label: 'Party / Name', color: 'bg-purple-100 text-purple-800 border-purple-300', icon: Tag },
  date_or_time: { label: 'Date / Time', color: 'bg-indigo-100 text-indigo-800 border-indigo-300', icon: Tag },
  financial_amount: { label: 'Amount / Currency', color: 'bg-emerald-100 text-emerald-800 border-emerald-300', icon: Tag },
  address_or_location: { label: 'Address / Location', color: 'bg-sky-100 text-sky-800 border-sky-300', icon: Tag },
  other_term: { label: 'Term / Variable', color: 'bg-gray-100 text-gray-800 border-gray-300', icon: Tag },
};

const FIELD_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Text (Textarea)' },
  { value: 'number', label: 'Number / Amount' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown Select' },
];

const GROUP_OPTIONS = [
  { value: 'parties_info', label: 'Parties Information' },
  { value: 'property_details', label: 'Property / Asset Details' },
  { value: 'financial_terms', label: 'Financial Terms & Rent' },
  { value: 'agreement_terms', label: 'Agreement Terms & Dates' },
  { value: 'general_details', label: 'General Details' },
];

export default function UploadFormat() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const { setTemplate } = useDocument();
  const timerIdsRef = useRef([]);

  useEffect(() => {
    return () => {
      timerIdsRef.current.forEach((id) => clearTimeout(id));
      timerIdsRef.current = [];
    };
  }, []);

  // Step 1: Upload & Analyze state (Supports multiple files)
  const [formatFiles, setFormatFiles] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState('');
  const [error, setError] = useState(null);

  // Step 2: Review & Edit Format state
  const [formatData, setFormatData] = useState(null);
  const [activeTab, setActiveTab] = useState('variables'); // 'variables' | 'preview' | 'template'
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(null);

  // Load existing format when editing
  useEffect(() => {
    if (!editId) return;
    setAnalyzing(true);
    setAnalysisStep('Loading saved format from database...');
    (async () => {
      try {
        const res = await api.getCustomFormat(editId);
        const data = res.data || res;
        if (data) {
          setFormatData({
            id: data.id,
            name: data.name || 'Custom Format Template',
            jurisdiction: data.jurisdiction || 'India (General)',
            category: data.category || 'Custom Format',
            description: data.description || '',
            styling: data.styling || {
              fontFamily: 'times',
              fontSize: 11,
              lineHeight: 1.35,
              alignment: 'justify',
              hasStampPaperSpacing: false,
            },
            expectedDocuments: data.expectedDocuments || [],
            fields: (data.fields || []).map((f) => ({
              ...f,
              defaultValue: f.defaultValue !== undefined ? f.defaultValue : (f.sampleValue || ''),
            })),
            template: data.template || '',
          });
        }
      } catch (err) {
        setError(err.message || 'Failed to load format for editing.');
      } finally {
        setAnalyzing(false);
        setAnalysisStep('');
      }
    })();
  }, [editId]);

  // Dropzone setup with multiple files support
  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    setError(null);
    if (rejectedFiles && rejectedFiles.length > 0) {
      setError('Please upload valid PDF, JPEG, or PNG files under 10MB each.');
      return;
    }
    if (acceptedFiles.length > 0) {
      setFormatFiles((prev) => {
        const existingNames = new Set(prev.map((f) => `${f.name}_${f.size}`));
        const freshFiles = acceptedFiles.filter(
          (f) => !existingNames.has(`${f.name}_${f.size}`)
        );
        return [...prev, ...freshFiles];
      });
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive, open: openFileDialog } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
    maxSize: 10 * 1024 * 1024,
    multiple: true,
    noClick: formatFiles.length > 0, // don't trigger click on outer container if files already uploaded
  });

  // Reordering and removing files
  const handleRemoveFile = (index) => {
    setFormatFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMoveFile = (index, direction) => {
    setFormatFiles((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleClearFiles = () => {
    setFormatFiles([]);
  };

  // Start Gemini Analysis for all uploaded files
  const handleAnalyze = async () => {
    if (formatFiles.length === 0) return;
    setError(null);
    setAnalyzing(true);
    const count = formatFiles.length;
    setAnalysisStep(`Uploading ${count} format document file${count > 1 ? 's' : ''}...`);

    try {
      timerIdsRef.current.forEach((id) => clearTimeout(id));
      timerIdsRef.current = [
        setTimeout(() => {
          setAnalysisStep(`Gemini Multimodal AI is scanning text & visual layout across all ${count} page${count > 1 ? 's' : ''}...`);
        }, 1500),
        setTimeout(() => {
          setAnalysisStep('Detecting blank lines (____), highlighted portions & variables...');
        }, 4500),
        setTimeout(() => {
          setAnalysisStep('Synthesizing unified multi-page reusable template...');
        }, 8500),
      ];

      const res = await api.analyzeFormat(formatFiles);
      const data = res.data || res;

      setFormatData({
        name: data.name || (formatFiles[0]?.name ? formatFiles[0].name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ') : 'Custom Format Template'),
        jurisdiction: data.jurisdiction || 'India (General)',
        category: data.category || 'Custom Format',
        description: data.description || `Custom uploaded format template (${count} page${count > 1 ? 's' : ''}).`,
        styling: data.styling || {
          fontFamily: 'times',
          fontSize: 11,
          lineHeight: 1.35,
          alignment: 'justify',
          hasStampPaperSpacing: false,
        },
        expectedDocuments: Array.isArray(data.expectedDocuments) ? data.expectedDocuments : [],
        fields: data.fields || [],
        template: data.template || '',
      });
    } catch (err) {
      setError(err.message || 'Failed to analyze format. Please check the documents and try again.');
    } finally {
      timerIdsRef.current.forEach((id) => clearTimeout(id));
      timerIdsRef.current = [];
      setAnalyzing(false);
      setAnalysisStep('');
    }
  };

  // Variable mutations (syncs {{oldKey}} -> {{newKey}} in template body!)
  const handleUpdateField = (index, key, value) => {
    if (!formatData) return;
    const oldField = formatData.fields[index];
    const updated = [...formatData.fields];
    updated[index] = { ...oldField, [key]: value };

    let nextTemplate = formatData.template;
    if (key === 'key' && oldField?.key && value && oldField.key !== value) {
      const escapedOld = oldField.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      nextTemplate = nextTemplate.replace(new RegExp(`\\{\\{${escapedOld}\\}\\}`, 'g'), `{{${value}}}`);
    }

    setFormatData({ ...formatData, fields: updated, template: nextTemplate });
  };

  const handleDeleteField = (index) => {
    if (!formatData) return;
    const updated = formatData.fields.filter((_, idx) => idx !== index);
    setFormatData({ ...formatData, fields: updated });
  };

  const handleAddField = () => {
    if (!formatData) return;
    const newIdx = formatData.fields.length + 1;
    const newKey = `custom_field_${newIdx}`;
    const newField = {
      key: newKey,
      label: `New Field ${newIdx}`,
      type: 'text',
      group: 'general_details',
      required: false,
      placeholder: '',
      detectedFrom: 'other_term',
      sampleValue: '',
      options: [],
    };
    setFormatData({
      ...formatData,
      fields: [...formatData.fields, newField],
    });
  };

  // Save format to Database (or Update if editing an existing format)
  const handleSaveToDb = async () => {
    if (!formatData) return;
    setError(null);

    if (!formatData.name || formatData.name.trim().length < 2) {
      setError('Please enter a template name (at least 2 characters).');
      return;
    }
    if (!formatData.fields || formatData.fields.length === 0) {
      setError('Please add at least one fillable variable before saving.');
      return;
    }
    if (!formatData.template || formatData.template.trim().length < 10) {
      setError('Template body text is too short.');
      return;
    }

    setSaving(true);

    try {
      let saved;
      if (formatData.id || editId) {
        const targetId = formatData.id || editId;
        const res = await api.updateCustomFormat(targetId, formatData);
        saved = res.data || res;
      } else {
        const res = await api.saveCustomFormat(formatData);
        saved = res.data || res;
      }
      setSavedSuccess(saved);
    } catch (err) {
      setError(err.message || 'Failed to save format to database.');
    } finally {
      setSaving(false);
    }
  };

  // Proceed to use saved template
  const handleUseTemplate = (tpl) => {
    setTemplate(tpl);
    navigate('/upload');
  };

  // Live rendered preview with clean headings, bold, centered lines, and highlighted placeholders
  const previewHtml = useMemo(() => {
    if (!formatData?.template) return '';
    return formatData.template
      .split(/\r?\n/)
      .map((rawLine) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return '<div class="h-2"></div>';
        const isH1 = /^#\s+/.test(trimmed);
        const isH2 = /^##\s+/.test(trimmed);
        const isCentered = /\[center\]/i.test(trimmed);
        const cleaned = trimmed
          .replace(/^#{1,3}\s+/, '')
          .replace(/\[center\]/gi, '')
          .replace(/\[\/center\]/gi, '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
          .replace(
            /\{\{(\w+)\}\}/g,
            '<span class="inline-block bg-primary-100 dark:bg-primary-950/70 text-primary-800 dark:text-primary-300 font-mono text-xs px-1.5 py-0.5 rounded border border-primary-300 dark:border-primary-700 font-bold mx-0.5">[$1]</span>'
          );
        const cls = [
          isH1 ? 'text-lg font-bold my-3' : isH2 ? 'text-base font-bold mt-4 mb-2' : 'mb-2 leading-relaxed',
          isCentered ? 'text-center' : '',
        ].join(' ');
        return `<p class="${cls}">${cleaned}</p>`;
      })
      .join('');
  }, [formatData?.template]);

  return (
    <div className="px-4 sm:px-6 lg:px-10 py-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 mb-2">
            <Sparkles size={12} className="text-primary-600 dark:text-primary-400" />
            {editId ? 'Editing Custom Format' : 'AI Multi-Page Document Format Analyzer'}
          </div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            {editId ? 'Edit Custom Format & Placeholders' : 'Upload & Save Custom Format'}
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            {editId
              ? 'Modify the variables, placeholder keys, labels, default values, and template text of this saved format.'
              : 'Upload one or more pages/files (PDF, PNG, JPG). AI analyzes all pages sequentially, identifying fillable blanks, highlighted spaces, and names, and saves it into your database for repeated future use.'}
          </p>
        </div>

        {formatData && !savedSuccess && (
          <button
            type="button"
            onClick={handleSaveToDb}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm transition-all shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Save size={16} />
            {saving ? 'Saving Changes...' : (editId || formatData.id ? 'Update Format in Database' : 'Save Format to Database')}
          </button>
        )}
      </div>

      {/* Error alert */}
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 p-4 flex items-start gap-3">
          <AlertCircle size={18} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <div className="text-sm text-red-700 dark:text-red-400 font-medium">{error}</div>
        </div>
      )}

      {/* ─── SUCCESS MODAL / BANNER ─── */}
      {savedSuccess && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-8 rounded-2xl bg-gradient-to-br from-emerald-900 via-teal-900 to-navy-900 text-white p-6 sm:p-8 shadow-xl"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold">Format Saved to Database Successfully!</h2>
              <p className="text-xs text-emerald-200">
                Template ID: <span className="font-mono">{savedSuccess.id}</span> · Ready for future use
              </p>
            </div>
          </div>

          <p className="text-sm text-teal-100 mb-6 max-w-2xl leading-relaxed">
            Your custom format <strong>"{savedSuccess.name}"</strong> with{' '}
            <strong>{savedSuccess.fields?.length || 0} detected fillable variables</strong> is now saved in the database.
            You can generate agreements with it immediately or find it anytime under <em>My Saved Formats</em> in the template catalog.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleUseTemplate(savedSuccess)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-navy-950 font-bold text-sm transition-colors shadow-lg cursor-pointer"
            >
              Use This Template Now
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/new')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-colors border border-white/20 cursor-pointer"
            >
              Go to Templates Catalog
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedSuccess(null);
                setFormatData(null);
                setFormatFiles([]);
                if (editId) setSearchParams({});
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-emerald-200 hover:text-white text-xs font-semibold cursor-pointer ml-auto"
            >
              <RotateCcw size={14} />
              Upload Another Format
            </button>
          </div>
        </motion.div>
      )}

      {/* ─── STAGE 1: UPLOAD & ANALYZE (If format not yet analyzed) ─── */}
      {!formatData && (
        <div className="space-y-6">
          {/* Multi-file dropzone */}
          <div
            {...getRootProps()}
            className={`
              relative rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all cursor-pointer
              ${
                isDragActive
                  ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-950/40 scale-[1.01]'
                  : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 hover:border-primary-400 dark:hover:border-primary-500 hover:bg-gray-50/50 dark:hover:bg-slate-800/80'
              }
            `}
          >
            <input {...getInputProps()} />
            <div className="mx-auto w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center mb-4 shadow-inner">
              <UploadCloud size={32} />
            </div>

            <h3 className="text-base font-bold text-navy-900 dark:text-white mb-1">
              {formatFiles.length > 0
                ? 'Drop more files/pages here to add them to your format'
                : 'Drag & drop one or more format files here, or click to browse'}
            </h3>
            <p className="text-xs text-gray-500 dark:text-slate-400 mb-4 max-w-md mx-auto">
              Supports <strong>multiple files and multi-page formats</strong> in PDF, JPG, or PNG format (up to 10 files, 10MB each).
            </p>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openFileDialog();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-xs font-semibold text-gray-700 dark:text-slate-200 transition-colors border border-gray-300 dark:border-slate-700 cursor-pointer"
            >
              <Files size={14} />
              {formatFiles.length > 0 ? 'Select More Files' : 'Browse Files'}
            </button>
          </div>

          {/* List of uploaded files/pages */}
          {formatFiles.length > 0 && (
            <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Layers size={16} className="text-primary-600 dark:text-primary-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-navy-900 dark:text-white">
                    Uploaded Format Pages ({formatFiles.length} file{formatFiles.length > 1 ? 's' : ''})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={openFileDialog}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 cursor-pointer"
                  >
                    <Plus size={13} />
                    Add More Pages
                  </button>
                  <button
                    type="button"
                    onClick={handleClearFiles}
                    className="text-xs font-semibold text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {formatFiles.map((file, idx) => (
                  <motion.div
                    key={`${file.name}_${file.size}_${idx}`}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center justify-between p-3 rounded-lg border border-gray-200 dark:border-slate-800 bg-gray-50/60 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-primary-100 dark:bg-primary-950/70 text-primary-800 dark:text-primary-300 text-xs font-bold shrink-0">
                        #{idx + 1}
                      </span>
                      <FileText size={18} className="text-primary-600 dark:text-primary-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] text-gray-400 dark:text-slate-400">
                          {(file.size / 1024).toFixed(1)} KB · Page {idx + 1} of {formatFiles.length}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-3">
                      {/* Reorder buttons */}
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveFile(idx, -1)}
                        className="p-1 text-gray-400 hover:text-navy-900 dark:hover:text-white disabled:opacity-30 disabled:hover:text-gray-400 rounded transition-colors cursor-pointer"
                        title="Move Page Up"
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === formatFiles.length - 1}
                        onClick={() => handleMoveFile(idx, 1)}
                        className="p-1 text-gray-400 hover:text-navy-900 dark:hover:text-white disabled:opacity-30 disabled:hover:text-gray-400 rounded transition-colors cursor-pointer"
                        title="Move Page Down"
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        className="p-1 text-gray-400 hover:text-red-500 dark:hover:text-red-400 rounded transition-colors cursor-pointer ml-1"
                        title="Remove file"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>

              {formatFiles.length > 1 && (
                <p className="text-[11px] text-gray-500 dark:text-slate-400 italic pt-1">
                  💡 Tip: The pages will be combined in the sequential order shown above to produce a single continuous template.
                </p>
              )}
            </div>
          )}

          {/* Action button */}
          <div className="flex justify-end">
            <button
              type="button"
              disabled={formatFiles.length === 0 || analyzing}
              onClick={handleAnalyze}
              className={`
                inline-flex items-center gap-2 px-6 py-3 rounded-lg text-white font-semibold text-sm transition-all shadow-md
                ${
                  formatFiles.length === 0 || analyzing
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-primary-600 hover:bg-primary-700 shadow-primary-500/25 cursor-pointer'
                }
              `}
            >
              <Sparkles size={18} />
              {analyzing
                ? `Analyzing ${formatFiles.length} File${formatFiles.length > 1 ? 's' : ''} with AI...`
                : `Analyze Format (${formatFiles.length || 0} File${formatFiles.length !== 1 ? 's' : ''}) & Detect Variables`}
            </button>
          </div>

          {/* Analyzing loading animation */}
          {analyzing && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-primary-200 dark:border-primary-900/50 bg-primary-50/60 dark:bg-primary-950/30 p-6 text-center space-y-3"
            >
              <div className="inline-block animate-spin text-primary-600 dark:text-primary-400">
                <Sparkles size={30} />
              </div>
              <h4 className="text-sm font-bold text-navy-900 dark:text-white">{analysisStep}</h4>
              <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm mx-auto">
                Gemini Vision is scanning across all uploaded pages for blank underscores (____), highlighted sections, party names, dates, and amounts.
              </p>
            </motion.div>
          )}

          {/* Feature Highlights Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
            <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-2">
                <Layers size={16} />
              </div>
              <h4 className="text-xs font-bold text-navy-900 dark:text-white mb-1">Multi-Page & Multi-File</h4>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-relaxed">
                Upload multiple scanned pages or separate contract sheets. AI stitches them into one continuous template.
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-2">
                <Highlighter size={16} />
              </div>
              <h4 className="text-xs font-bold text-navy-900 dark:text-white mb-1">Detects Highlighted & Blanks</h4>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-relaxed">
                Finds colored highlights, marked text, and underscores (____) to convert them into fillable variable inputs.
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2">
                <Save size={16} />
              </div>
              <h4 className="text-xs font-bold text-navy-900 dark:text-white mb-1">Saved into Database</h4>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-relaxed">
                Stored permanently in the database so you can generate completed documents with one click anytime.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ─── STAGE 2: REVIEW & EDIT DETECTED FORMAT ─── */}
      {formatData && !savedSuccess && (
        <div className="space-y-6">
          {/* Metadata Bar */}
          <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                Format Template Metadata
              </span>
              <button
                type="button"
                onClick={() => {
                  setFormatData(null);
                  setFormatFiles([]);
                }}
                className="text-xs text-gray-500 dark:text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
              >
                Upload different file(s)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Template Name *</label>
                <input
                  type="text"
                  value={formatData.name}
                  onChange={(e) => setFormatData({ ...formatData, name: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-3 py-2 font-medium focus:ring-2 focus:ring-primary-300 focus:outline-none"
                  placeholder="e.g. Commercial Lease Agreement"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Category</label>
                <input
                  type="text"
                  value={formatData.category}
                  onChange={(e) => setFormatData({ ...formatData, category: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-3 py-2 focus:ring-2 focus:ring-primary-300 focus:outline-none"
                  placeholder="e.g. Rental, Affidavits, Business"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Jurisdiction</label>
                <input
                  type="text"
                  value={formatData.jurisdiction}
                  onChange={(e) => setFormatData({ ...formatData, jurisdiction: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-3 py-2 focus:ring-2 focus:ring-primary-300 focus:outline-none"
                  placeholder="e.g. India (General) or Maharashtra"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Description</label>
                <input
                  type="text"
                  value={formatData.description}
                  onChange={(e) => setFormatData({ ...formatData, description: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-3 py-2 focus:ring-2 focus:ring-primary-300 focus:outline-none"
                  placeholder="Brief description of when this format is used"
                />
              </div>
            </div>
          </div>

          {/* Stats bar & Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('variables')}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'variables'
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-200 dark:border-slate-800'
                }`}
              >
                Detected Variables ({formatData.fields.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'preview'
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-200 dark:border-slate-800'
                }`}
              >
                Template Layout Preview
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('template')}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'template'
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-200 dark:border-slate-800'
                }`}
              >
                Edit Template Text
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddField}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 transition-colors border border-gray-300 dark:border-slate-700 self-start sm:self-auto cursor-pointer"
            >
              <Plus size={14} />
              Add Variable
            </button>
          </div>

          {/* TAB 1: DETECTED VARIABLES LIST */}
          {activeTab === 'variables' && (
            <div className="space-y-3">
              {formatData.fields.map((field, idx) => {
                const badgeInfo = DETECTED_BADGES[field.detectedFrom] || DETECTED_BADGES.blank_space;
                const BadgeIcon = badgeInfo.icon;

                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-gray-300 dark:hover:border-slate-700 transition-all"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-navy-900 dark:text-white bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          #{idx + 1}
                        </span>
                        <span className="font-mono text-xs font-bold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/60 px-2 py-0.5 rounded border border-primary-200 dark:border-primary-800">
                          {`{{${field.key}}}`}
                        </span>
                        <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${badgeInfo.color}`}>
                          <BadgeIcon size={11} />
                          {badgeInfo.label}
                        </span>
                        {field.sampleValue && (
                          <span className="text-[11px] text-gray-500 dark:text-slate-400 italic">
                            Sample: "{field.sampleValue}"
                          </span>
                        )}
                        {field.defaultValue && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                            Predefined: "{field.defaultValue}"
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(field.required)}
                            onChange={(e) => handleUpdateField(idx, 'required', e.target.checked)}
                            className="rounded text-primary-600 focus:ring-primary-500"
                          />
                          Required
                        </label>

                        <button
                          type="button"
                          onClick={() => handleDeleteField(idx)}
                          className="text-gray-400 hover:text-red-500 dark:hover:text-red-400 p-1 rounded transition-colors cursor-pointer"
                          title="Delete Variable"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-gray-100 dark:border-slate-800">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-slate-400 mb-1">
                          Display Label
                        </label>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => handleUpdateField(idx, 'label', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-2.5 py-1.5 focus:ring-1 focus:ring-primary-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-slate-400 mb-1">
                          Variable Key
                        </label>
                        <input
                          type="text"
                          value={field.key}
                          onChange={(e) => {
                            const cleanKey = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_');
                            handleUpdateField(idx, 'key', cleanKey);
                          }}
                          className="w-full text-xs font-mono rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-2.5 py-1.5 focus:ring-1 focus:ring-primary-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-slate-400 mb-1">
                          Input Type
                        </label>
                        <select
                          value={field.type}
                          onChange={(e) => handleUpdateField(idx, 'type', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-2.5 py-1.5 focus:ring-1 focus:ring-primary-400 focus:outline-none"
                        >
                          {FIELD_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-slate-400 mb-1">
                          Group / Category
                        </label>
                        <select
                          value={field.group}
                          onChange={(e) => handleUpdateField(idx, 'group', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-2.5 py-1.5 focus:ring-1 focus:ring-primary-400 focus:outline-none"
                        >
                          {GROUP_OPTIONS.map((g) => (
                            <option key={g.value} value={g.value}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Predefined Default Value / Placeholder Input */}
                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/60 p-3 rounded-lg">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
                        <label className="text-[11px] font-bold text-navy-900 dark:text-white flex items-center gap-1.5">
                          <Sliders size={13} className="text-primary-600 dark:text-primary-400" />
                          Predefined Default Value (Autofills in form, editable by user)
                        </label>
                        {field.sampleValue && field.defaultValue !== field.sampleValue && (
                          <button
                            type="button"
                            onClick={() => handleUpdateField(idx, 'defaultValue', field.sampleValue)}
                            className="text-[10px] font-semibold text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300 hover:underline cursor-pointer"
                          >
                            Set to Sample: "{field.sampleValue}"
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                          value={field.defaultValue || ''}
                          onChange={(e) => handleUpdateField(idx, 'defaultValue', e.target.value)}
                          placeholder={field.sampleValue ? `e.g. ${field.sampleValue}` : `Enter a default predefined value`}
                          className="w-full text-xs rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-3 py-1.5 focus:ring-1 focus:ring-primary-400 focus:outline-none"
                        />
                        {field.defaultValue && (
                          <button
                            type="button"
                            onClick={() => handleUpdateField(idx, 'defaultValue', '')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 text-[10px] cursor-pointer"
                            title="Clear default value"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400 dark:text-slate-400 mt-1">
                        When creating a new document, this field will come pre-filled with this value. You can change it at any time.
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: TEMPLATE LAYOUT PREVIEW */}
          {activeTab === 'preview' && (
            <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100 dark:border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  Formatted Document Preview with Variable Slots
                </span>
                <span className="text-xs text-primary-600 dark:text-primary-400 font-medium">
                  Variables are highlighted in blue badges
                </span>
              </div>
              <div
                className="font-serif text-sm leading-relaxed text-gray-800 dark:text-slate-200 bg-gray-50/50 dark:bg-slate-950 p-6 rounded-lg border border-gray-100 dark:border-slate-800 max-h-[500px] overflow-y-auto whitespace-pre-wrap"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
          )}

          {/* TAB 3: EDIT RAW TEMPLATE TEXT */}
          {activeTab === 'template' && (
            <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-slate-200">
                    Template Body Text
                  </h4>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">
                    Use <code className="font-mono text-primary-700 dark:text-primary-400">{`{{variable_key}}`}</code> tokens where inputs should be dynamically inserted.
                  </p>
                </div>
              </div>

              <textarea
                rows={16}
                value={formatData.template}
                onChange={(e) => setFormatData({ ...formatData, template: e.target.value })}
                className="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 font-mono text-xs text-gray-800 dark:text-slate-200 focus:ring-2 focus:ring-primary-300 focus:outline-none resize-y leading-relaxed"
              />
            </div>
          )}

          {/* Bottom Save Bar */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setFormatData(null);
                setFormatFiles([]);
                if (editId) setSearchParams({});
              }}
              className="text-xs font-semibold text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-white cursor-pointer"
            >
              Cancel & Upload Another
            </button>

            <button
              type="button"
              onClick={handleSaveToDb}
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-lg shadow-emerald-600/25 cursor-pointer"
            >
              <Save size={16} />
              {saving
                ? 'Saving Changes...'
                : editId || formatData.id
                ? 'Update Format in Database'
                : 'Save Format to Database'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
