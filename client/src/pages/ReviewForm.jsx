import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles, X } from 'lucide-react';
import Stepper from '../components/Stepper';
import ReviewFormComponent from '../components/ReviewForm';
import { useDocument } from '../context/DocumentContext';
import * as api from '../services/api';
import {
  autofillFromCache,
  saveLastSessionData,
  clearLastSessionData,
} from '../utils/formCache';

/* Default fallback rental agreement fields mirroring server/templates/rental-agreement.js */
const DEFAULT_FIELDS = [
  { key: 'landlord_full_name', label: 'Landlord Full Name', type: 'text', group: 'landlord_info', required: true, placeholder: 'e.g. Ramesh Kumar Sharma' },
  { key: 'landlord_father_or_spouse_name', label: "Landlord's Father/Spouse Name", type: 'text', group: 'landlord_info', required: false, placeholder: 'e.g. S/o Mohan Lal Sharma' },
  { key: 'landlord_address', label: 'Landlord Permanent Address', type: 'textarea', group: 'landlord_info', required: true, placeholder: 'Full permanent address' },
  { key: 'landlord_id_number', label: 'Landlord Aadhaar / PAN Number', type: 'text', group: 'landlord_info', required: false, placeholder: 'e.g. XXXX-XXXX-1234' },
  { key: 'tenant_full_name', label: 'Tenant Full Name', type: 'text', group: 'tenant_info', required: true, placeholder: 'e.g. Priya Nair' },
  { key: 'tenant_father_or_spouse_name', label: "Tenant's Father/Spouse Name", type: 'text', group: 'tenant_info', required: false, placeholder: 'e.g. D/o Suresh Nair' },
  { key: 'tenant_address', label: 'Tenant Permanent Address', type: 'textarea', group: 'tenant_info', required: true, placeholder: 'Full permanent address' },
  { key: 'tenant_id_number', label: 'Tenant Aadhaar / PAN Number', type: 'text', group: 'tenant_info', required: false, placeholder: 'e.g. XXXX-XXXX-5678' },
  { key: 'property_address', label: 'Rental Property Address', type: 'textarea', group: 'property_details', required: true, placeholder: 'Full address of the rental property' },
  { key: 'property_type', label: 'Property Type', type: 'select', group: 'property_details', required: true, options: ['Apartment', 'Independent House', 'Villa', 'Studio', 'PG / Shared', 'Commercial Space', 'Other'] },
  { key: 'property_description', label: 'Property Description / Inventory', type: 'textarea', group: 'property_details', required: false, placeholder: 'e.g. 2BHK flat, 3rd floor, with 2 fans, 4 lights, modular kitchen' },
  { key: 'monthly_rent', label: 'Monthly Rent (₹)', type: 'number', group: 'rental_terms', required: true, placeholder: 'e.g. 25000' },
  { key: 'monthly_rent_words', label: 'Monthly Rent (in words)', type: 'text', group: 'rental_terms', required: false, placeholder: 'e.g. Twenty-Five Thousand Only' },
  { key: 'security_deposit', label: 'Security Deposit (₹)', type: 'number', group: 'rental_terms', required: true, placeholder: 'e.g. 75000' },
  { key: 'security_deposit_words', label: 'Security Deposit (in words)', type: 'text', group: 'rental_terms', required: false, placeholder: 'e.g. Seventy-Five Thousand Only' },
  { key: 'lease_start_date', label: 'Lease Commencement Date', type: 'date', group: 'rental_terms', required: true },
  { key: 'lease_duration', label: 'Lease Duration (months)', type: 'number', group: 'rental_terms', required: true, placeholder: 'e.g. 11' },
  { key: 'payment_due_date', label: 'Rent Payment Due Day (of month)', type: 'number', group: 'rental_terms', required: true, placeholder: 'e.g. 5' },
  { key: 'maintenance_charges', label: 'Monthly Maintenance (₹)', type: 'text', group: 'rental_terms', required: false, placeholder: 'e.g. 2500 or Included' },
  { key: 'notice_period', label: 'Notice Period (months)', type: 'number', group: 'rental_terms', required: true, placeholder: 'e.g. 1' },
  { key: 'lock_in_period', label: 'Lock-in Period (months)', type: 'number', group: 'rental_terms', required: false, placeholder: 'e.g. 6' },
  { key: 'max_occupants', label: 'Maximum Occupants', type: 'number', group: 'other_details', required: false, placeholder: 'e.g. 4' },
  { key: 'electricity_responsibility', label: 'Electricity Charges Borne By', type: 'select', group: 'other_details', required: false, options: ['Tenant', 'Landlord', 'Shared Equally'] },
  { key: 'water_responsibility', label: 'Water Charges Borne By', type: 'select', group: 'other_details', required: false, options: ['Tenant', 'Landlord', 'Shared Equally'] },
  { key: 'renewal_terms', label: 'Renewal Terms', type: 'textarea', group: 'other_details', required: false, placeholder: 'e.g. Renewable by mutual consent with a 5% to 10% rent escalation' },
  { key: 'special_terms', label: 'Special Terms & Conditions', type: 'textarea', group: 'other_details', required: false, placeholder: 'e.g. Pets allowed, no smoking indoors' },
  { key: 'agreement_date', label: 'Date of Agreement', type: 'date', group: 'other_details', required: true },
  { key: 'agreement_place', label: 'Place of Agreement (City, State)', type: 'text', group: 'other_details', required: true, placeholder: 'e.g. Bengaluru, Karnataka' },
];

export default function ReviewFormPage() {
  const {
    selectedTemplate,
    extractedData,
    formData,
    updateFormData,
    setDocumentPreview,
    setDocumentText,
    setDocumentMetadata,
    setStep,
    setProcessing,
    isProcessing,
    addError,
    clearErrors,
    errors,
  } = useDocument();

  const navigate = useNavigate();
  const [templateFields, setTemplateFields] = useState(null);
  const [templateLoaded, setTemplateLoaded] = useState(false);
  const [cachedFillInfo, setCachedFillInfo] = useState(null);
  const hasCheckedCacheRef = useRef(false);
  const formDataRef = useRef(formData);
  formDataRef.current = formData;

  const templateId = selectedTemplate?.id || 'rental-agreement';

  // Fetch exact template fields before rendering ReviewForm (avoids flashing wrong fields or breaking cache)
  useEffect(() => {
    setStep(3);
    let cancelled = false;

    (async () => {
      try {
        const res = await api.getTemplate(templateId);
        const tpl = res.data || res;
        if (!cancelled && Array.isArray(tpl?.fields) && tpl.fields.length > 0) {
          setTemplateFields(tpl.fields);

          // Pre-populate template default values for currently empty keys
          const defaults = {};
          tpl.fields.forEach((f) => {
            const cur = formDataRef.current[f.key];
            if (f.defaultValue && (cur === undefined || cur === null || String(cur).trim() === '')) {
              defaults[f.key] = f.defaultValue;
            }
          });

          // Only apply built-in rental defaults when using the built-in rental-agreement template
          if (templateId === 'rental-agreement') {
            const today = new Date().toISOString().split('T')[0];
            const builtins = {
              lease_duration: 11,
              notice_period: 1,
              payment_due_date: 5,
              property_type: 'Apartment',
              electricity_responsibility: 'Tenant',
              water_responsibility: 'Tenant',
              agreement_date: today,
              lease_start_date: today,
            };
            Object.entries(builtins).forEach(([k, v]) => {
              const cur = formDataRef.current[k];
              if (cur === undefined || cur === null || String(cur).trim() === '') {
                defaults[k] = v;
              }
            });
          }

          if (Object.keys(defaults).length > 0) {
            updateFormData(defaults);
          }
        } else if (!cancelled) {
          setTemplateFields(selectedTemplate?.fields || DEFAULT_FIELDS);
        }
      } catch {
        if (!cancelled) {
          setTemplateFields(selectedTemplate?.fields || DEFAULT_FIELDS);
        }
      } finally {
        if (!cancelled) {
          setTemplateLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [templateId, selectedTemplate, setStep, updateFormData]);

  const fields = useMemo(
    () => templateFields || selectedTemplate?.fields || DEFAULT_FIELDS,
    [templateFields, selectedTemplate]
  );

  // Called once by ReviewFormComponent after AI extraction values are mapped into formData
  const handleInitialMapped = useCallback(
    (aiMappedKeys = []) => {
      if (hasCheckedCacheRef.current || !fields || fields.length === 0) return;
      hasCheckedCacheRef.current = true;

      const aiSet = new Set(aiMappedKeys);
      const { merged, restoredCount, restoredKeys, templateName } = autofillFromCache(
        formDataRef.current,
        fields
      );

      if (restoredCount > 0) {
        const safeUpdates = {};
        const appliedKeys = [];
        restoredKeys.forEach((k) => {
          // Never overwrite keys that came from the current AI extraction
          if (!aiSet.has(k)) {
            safeUpdates[k] = merged[k];
            appliedKeys.push(k);
          }
        });

        if (appliedKeys.length > 0) {
          updateFormData(safeUpdates);
          setCachedFillInfo({ count: appliedKeys.length, keys: appliedKeys, templateName });
        }
      }
    },
    [fields, updateFormData]
  );

  const handleClearCache = useCallback(() => {
    if (!cachedFillInfo?.keys) return;
    const cleared = {};
    cachedFillInfo.keys.forEach((k) => {
      cleared[k] = '';
    });
    updateFormData(cleared);
    clearLastSessionData();
    setCachedFillInfo(null);
  }, [cachedFillInfo, updateFormData]);

  const warnings = useMemo(() => {
    const w = [];
    const docs = extractedData?.documents || (Array.isArray(extractedData) ? extractedData : []);

    if (docs.length === 0) {
      w.push('No identity documents were uploaded or processed. Please enter the required details manually below.');
    } else {
      docs.forEach((d, idx) => {
        if (d.warnings && Array.isArray(d.warnings) && d.warnings.length > 0) {
          d.warnings.forEach((warn) => w.push(`Document #${idx + 1} (${(d.document_type || 'ID').replace(/_/g, ' ')}): ${warn}`));
        }
        if (d.missing_fields && Array.isArray(d.missing_fields) && d.missing_fields.length > 0) {
          w.push(`Document #${idx + 1} (${(d.document_type || 'ID').replace(/_/g, ' ')}) is missing: ${d.missing_fields.map((m) => m.replace(/_/g, ' ')).join(', ')}`);
        }
      });
    }
    return w;
  }, [extractedData]);

  const handleUpdate = useCallback(
    (keyOrObj, value) => {
      if (typeof keyOrObj === 'object' && keyOrObj !== null) {
        updateFormData(keyOrObj);
      } else {
        updateFormData({ [keyOrObj]: value });
      }
    },
    [updateFormData]
  );

  const handleGenerate = useCallback(async () => {
    clearErrors();
    setProcessing(true);

    try {
      const currentData = formDataRef.current;
      saveLastSessionData(templateId, currentData, selectedTemplate?.name || 'Legal Document');

      const result = await api.generatePreview(templateId, currentData);
      const payload = result.data || result;
      const html = payload.html || payload.text || '';
      const plainText = payload.plainText || payload.text || '';

      setDocumentPreview(html);
      setDocumentText(plainText);
      setDocumentMetadata(payload.metadata || null);
      setStep(4);
      navigate('/preview');
    } catch (err) {
      addError(err.message || 'Failed to generate document preview. Please check required fields.');
    } finally {
      setProcessing(false);
    }
  }, [
    templateId,
    selectedTemplate,
    clearErrors,
    setProcessing,
    setDocumentPreview,
    setDocumentText,
    setDocumentMetadata,
    setStep,
    addError,
    navigate,
  ]);

  return (
    <div className="px-4 sm:px-6 lg:px-10 py-6 max-w-5xl mx-auto">
      <Stepper />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-1">
            Review & Complete {selectedTemplate?.name || 'Legal Agreement'}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400">
            Verify AI-extracted personal data, complete remaining fields, and generate your legal document preview.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/upload')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-gray-300 dark:border-slate-700 text-xs font-semibold text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors self-start sm:self-auto shadow-sm cursor-pointer"
        >
          <ArrowLeft size={14} />
          Back to Upload
        </button>
      </div>

      {/* Cache notification banner */}
      {cachedFillInfo && cachedFillInfo.count > 0 && (
        <div className="mb-6 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-r from-indigo-50 to-purple-50/50 dark:from-indigo-950/50 dark:to-purple-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Sparkles size={16} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-indigo-950 dark:text-indigo-200">
                Auto-filled {cachedFillInfo.count} missing field(s) from your previous session
              </p>
              <p className="text-[11px] text-indigo-700 dark:text-indigo-300/90">
                Details not provided in the current document were filled from your last {cachedFillInfo.templateName || 'session'}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClearCache}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-slate-700 border border-indigo-200 dark:border-indigo-800 px-3 py-1.5 rounded-lg transition-colors cursor-pointer self-start sm:self-auto shrink-0"
          >
            <X size={13} />
            Clear Cached Data
          </button>
        </div>
      )}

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

      {!templateLoaded ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <div className="skeleton-title" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="skeleton h-10 w-full rounded-lg" />
                <div className="skeleton h-10 w-full rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ReviewFormComponent
          key={templateId}
          fields={fields}
          extractedData={extractedData}
          formData={formData}
          warnings={warnings}
          onUpdate={handleUpdate}
          onInitialMapped={handleInitialMapped}
          onSubmit={handleGenerate}
          isSubmitting={isProcessing}
        />
      )}
    </div>
  );
}
