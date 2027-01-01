import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Home,
  FileText,
  Stamp,
  Receipt,
  ScrollText,
  Scale,
  Lock,
  UploadCloud,
  Sparkles,
  Database,
  Trash2,
  ArrowRight,
  Plus,
  Pencil,
} from 'lucide-react';
import Stepper from '../components/Stepper';
import { useDocument } from '../context/DocumentContext';
import { getTemplates, deleteCustomFormat } from '../services/api';

/* Fallback template list if the API is not yet available */
const FALLBACK_TEMPLATES = [
  {
    id: 'rental-agreement',
    name: 'Rental / Lease Agreement',
    description: 'Standard 11-month rental agreement with all essential clauses for residential properties.',
    icon: 'Home',
    jurisdiction: 'India',
    active: true,
    isCustom: false,
  },
  {
    id: 'affidavit',
    name: 'Affidavit',
    description: 'General-purpose affidavit template for sworn statements on stamp paper.',
    icon: 'Stamp',
    jurisdiction: 'India',
    active: false,
    isCustom: false,
  },
  {
    id: 'rent-receipt',
    name: 'Rent Receipt',
    description: 'Monthly rent receipt for income tax HRA exemption purposes.',
    icon: 'Receipt',
    jurisdiction: 'India',
    active: false,
    isCustom: false,
  },
  {
    id: 'leave-licence',
    name: 'Leave & Licence Agreement',
    description: 'Maharashtra-specific leave and licence agreement for residential premises.',
    icon: 'ScrollText',
    jurisdiction: 'Maharashtra',
    active: false,
    isCustom: false,
  },
  {
    id: 'nda',
    name: 'Non-Disclosure Agreement',
    description: 'Mutual or one-way NDA to protect confidential business information.',
    icon: 'Lock',
    jurisdiction: 'India',
    active: false,
    isCustom: false,
  },
];

const ICON_MAP = {
  Home,
  FileText,
  Stamp,
  Receipt,
  ScrollText,
  Scale,
  Lock,
  Database,
};

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};

const cardVariant = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

export default function NewDocument() {
  const { setTemplate, setStep } = useDocument();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedDropdownId, setSelectedDropdownId] = useState('');

  const fetchTemplates = async () => {
    try {
      const res = await getTemplates();
      const serverTemplates = res.data?.templates || res.templates || [];
      const activeIds = new Set(serverTemplates.map((t) => t.id));

      const merged = [
        ...serverTemplates.map((t) => ({
          ...t,
          active: true,
          icon: t.isCustom ? 'Database' : t.id === 'rental-agreement' ? 'Home' : 'FileText',
        })),
        ...FALLBACK_TEMPLATES.filter((t) => !activeIds.has(t.id)),
      ];
      setTemplates(merged);

      // Pre-select the first custom format or first active template in the dropdown
      const firstChoice = merged.find((t) => t.isCustom) || merged.find((t) => t.active);
      if (firstChoice) {
        setSelectedDropdownId(firstChoice.id);
      }
    } catch {
      setTemplates(FALLBACK_TEMPLATES);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStep(0);
    fetchTemplates();
  }, [setStep]);

  const handleSelect = (tpl) => {
    if (!tpl.active) return;
    setTemplate(tpl);
    navigate('/upload');
  };

  const handleDropdownSelectAndProceed = () => {
    if (!selectedDropdownId) return;
    if (selectedDropdownId === '__upload_new__') {
      navigate('/upload-format');
      return;
    }
    const tpl = templates.find((t) => t.id === selectedDropdownId);
    if (tpl) {
      handleSelect(tpl);
    }
  };

  const selectedDropdownTemplate = templates.find((t) => t.id === selectedDropdownId);

  const handleDeleteCustom = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this custom format from the database?')) {
      return;
    }
    setDeletingId(id);
    try {
      await deleteCustomFormat(id);
      setTemplates((prev) => {
        const remaining = prev.filter((t) => t.id !== id);
        if (selectedDropdownId === id) {
          const nextChoice = remaining.find((t) => t.isCustom) || remaining.find((t) => t.active);
          setSelectedDropdownId(nextChoice ? nextChoice.id : '');
        }
        return remaining;
      });
    } catch (err) {
      alert(err.message || 'Failed to delete template.');
    } finally {
      setDeletingId(null);
    }
  };

  const customTemplates = templates.filter((t) => t.isCustom);
  const standardTemplates = templates.filter((t) => !t.isCustom);

  return (
    <div className="px-4 sm:px-6 lg:px-10 py-6 max-w-5xl mx-auto">
      <Stepper />

      {/* ─── TOP DROPDOWN SELECTOR: QUICK SELECTION OF UPLOADED DOCUMENTS ─── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border-2 border-primary-200 dark:border-slate-800 shadow-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <label htmlFor="document-selector" className="text-sm sm:text-base font-bold text-navy-950 dark:text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary-500 animate-pulse" />
              Quick Select Document Format
            </label>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Choose from your saved custom formats or standard templates to start immediately.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/50 border border-primary-200 dark:border-primary-800 px-2.5 py-1 rounded-full self-start sm:self-auto">
            {customTemplates.length} Custom Format{customTemplates.length === 1 ? '' : 's'} in Database
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <select
              id="document-selector"
              value={selectedDropdownId}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__upload_new__') {
                  navigate('/upload-format');
                } else {
                  setSelectedDropdownId(val);
                }
              }}
              className="w-full appearance-none rounded-xl border-2 border-gray-300 dark:border-slate-700 hover:border-primary-400 dark:hover:border-primary-500 bg-gray-50/50 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-800 text-navy-950 dark:text-slate-100 px-4 py-3 text-sm font-semibold transition-all focus:border-primary-500 focus:bg-white dark:focus:bg-slate-800 focus:ring-4 focus:ring-primary-100 dark:focus:ring-primary-900/40 focus:outline-none cursor-pointer pr-10"
            >
              {customTemplates.length > 0 && (
                <optgroup label="📂 My Uploaded Formats (Saved in Database)">
                  {customTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      ★ {tpl.name} ({tpl.fieldCount || 0} fillable variables)
                    </option>
                  ))}
                </optgroup>
              )}

              <optgroup label="📜 Standard Legal Templates">
                {standardTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id} disabled={!tpl.active}>
                    {tpl.name} {!tpl.active ? '(Coming Soon)' : ''}
                  </option>
                ))}
              </optgroup>

              <optgroup label="➕ Add New">
                <option value="__upload_new__">+ Upload a New Document Format (PDF/Images)...</option>
              </optgroup>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-gray-500">
              <ArrowRight size={16} className="rotate-90" />
            </div>
          </div>

          {selectedDropdownTemplate?.isCustom && (
            <button
              type="button"
              onClick={() => navigate(`/upload-format?edit=${selectedDropdownTemplate.id}`)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-primary-300 dark:border-slate-700 hover:border-primary-500 bg-primary-50 dark:bg-slate-800 hover:bg-primary-100 dark:hover:bg-slate-700 text-primary-800 dark:text-primary-300 font-semibold text-sm transition-all shadow-sm cursor-pointer shrink-0"
              title="Edit variables and placeholders for this format"
            >
              <Pencil size={15} />
              Edit Format
            </button>
          )}

          <button
            type="button"
            onClick={handleDropdownSelectAndProceed}
            disabled={!selectedDropdownTemplate || !selectedDropdownTemplate.active}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            Start with Selected Document
            <ArrowRight size={16} />
          </button>
        </div>

        {/* Selected Document Details Card */}
        {selectedDropdownTemplate && (
          <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-navy-900 dark:text-white">{selectedDropdownTemplate.name}</span>
              {selectedDropdownTemplate.isCustom ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                  <Database size={10} /> Saved in DB
                </span>
              ) : (
                <span className="inline-flex items-center text-[10px] font-semibold uppercase bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-full">
                  Standard Template
                </span>
              )}
              {selectedDropdownTemplate.fieldCount !== undefined && (
                <span className="text-gray-500 dark:text-slate-400 font-mono">
                  • {selectedDropdownTemplate.fieldCount} fields
                </span>
              )}
              {selectedDropdownTemplate.styling?.fontFamily && (
                <span className="text-gray-500 dark:text-slate-400 font-mono">
                  • Font: {selectedDropdownTemplate.styling.fontFamily}
                </span>
              )}
            </div>

            {selectedDropdownTemplate.expectedDocuments?.length > 0 && (
              <span className="text-primary-700 dark:text-primary-300 font-medium">
                Requires: {selectedDropdownTemplate.expectedDocuments.map((d) => d.label?.split('(')[0]?.trim() || d.slotId).join(', ')}
              </span>
            )}
          </div>
        )}
      </motion.div>

      {/* Hero Banner: Upload Custom Format */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 rounded-2xl bg-gradient-to-r from-emerald-900 via-teal-900 to-navy-900 text-white p-6 sm:p-7 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-5 border border-emerald-700/40"
      >
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            <Sparkles size={12} />
            New Feature: Custom Format Engine
          </div>
          <h2 className="text-xl font-bold">Have a Custom Document Format?</h2>
          <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
            Upload any PDF or image format (rental deed, affidavit, application, sales deed, NDA).
            Our AI scans the blank lines (____), highlighted sections, and names, automatically extracting
            variables and saving the format into your database for repeated use.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/upload-format')}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-navy-950 font-bold text-sm transition-all shadow-md shrink-0 cursor-pointer self-start md:self-auto"
        >
          <UploadCloud size={18} />
          Upload New Format
        </button>
      </motion.div>

      {/* ─── SECTION 1: CUSTOM SAVED FORMATS (FROM DATABASE) ─── */}
      {customTemplates.length > 0 && (
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <Database size={16} className="text-emerald-600 dark:text-emerald-400" />
                My Saved Formats (Database)
              </h2>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Custom formats uploaded and analyzed by AI, stored for future reuse.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/upload-format')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer"
            >
              <Plus size={14} />
              Upload Another
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {customTemplates.map((tpl) => (
              <motion.div
                key={tpl.id}
                variants={cardVariant}
                onClick={() => handleSelect(tpl)}
                className="relative text-left rounded-xl border border-emerald-200 dark:border-slate-800 bg-gradient-to-b from-white to-emerald-50/20 dark:from-slate-900 dark:to-emerald-950/20 p-6 hover:border-emerald-500 hover:shadow-lg transition-all cursor-pointer group flex flex-col justify-between shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                      <Database size={10} /> Saved in DB
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/upload-format?edit=${tpl.id}`);
                        }}
                        className="text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 p-1 rounded transition-colors cursor-pointer"
                        title="Edit format and placeholders"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        disabled={deletingId === tpl.id}
                        onClick={(e) => handleDeleteCustom(e, tpl.id)}
                        className="text-gray-400 hover:text-red-600 p-1 rounded transition-colors cursor-pointer"
                        title="Delete format from database"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-navy-900 dark:text-white mb-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                    {tpl.name}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed mb-3 line-clamp-2">
                    {tpl.description || 'Custom format with AI-detected variables.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded">
                    {tpl.fieldCount || 0} fillable variables
                  </span>
                  <span className="text-xs font-bold text-navy-800 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center gap-1">
                    Use Format <ArrowRight size={13} />
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ─── SECTION 2: STANDARD LEGAL TEMPLATES ─── */}
      <div className="mb-4">
        <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">Standard Legal Templates</h2>
        <p className="text-xs text-gray-500 dark:text-slate-400">
          Professionally vetted templates with standardized clauses.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <div className="skeleton w-10 h-10 rounded-lg" />
              <div className="skeleton-title" />
              <div className="skeleton-text" />
              <div className="skeleton-text w-2/3" />
            </div>
          ))}
        </div>
      ) : (
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {standardTemplates.map((tpl) => {
            const Icon = ICON_MAP[tpl.icon] || FileText;
            const isActive = tpl.active !== false;

            return (
              <motion.button
                key={tpl.id}
                variants={cardVariant}
                type="button"
                disabled={!isActive}
                onClick={() => handleSelect(tpl)}
                className={`
                  relative text-left rounded-xl border p-6 transition-all duration-200
                  ${isActive
                    ? 'border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-primary-400 dark:hover:border-primary-500 hover:shadow-lg cursor-pointer group shadow-sm'
                    : 'border-gray-100 dark:border-slate-800/50 bg-gray-50 dark:bg-slate-900/50 cursor-not-allowed opacity-60'}
                `}
              >
                {!isActive && (
                  <span className="absolute top-3 right-3 text-[10px] uppercase font-bold bg-gray-200 dark:bg-slate-800 text-gray-500 dark:text-slate-400 px-2 py-0.5 rounded-full">
                    Coming Soon
                  </span>
                )}
                <div className={`inline-flex items-center justify-center w-10 h-10 rounded-lg mb-4 ${isActive ? 'bg-primary-50 dark:bg-slate-800 text-primary-600 dark:text-primary-400' : 'bg-gray-200 dark:bg-slate-800 text-gray-400'}`}>
                  <Icon size={20} />
                </div>
                <h3 className="text-sm font-semibold text-navy-900 dark:text-white mb-1 group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">
                  {tpl.name}
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed mb-3">{tpl.description}</p>
                <span className="inline-block text-[10px] font-medium uppercase bg-navy-50 dark:bg-slate-800 text-navy-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
                  {tpl.jurisdiction}
                </span>
              </motion.button>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
