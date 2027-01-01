import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Sparkles,
  Pencil,
  User,
  ArrowLeftRight,
  CheckCircle2,
  FileCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { numberToLegalWords } from '../utils/helpers';

const CATEGORY_ORDER = [
  'landlord_info',
  'tenant_info',
  'parties_info',
  'student_info',
  'course_info',
  'certificate_meta',
  'property_details',
  'property_info',
  'lease_terms',
  'rental_terms',
  'financial_terms',
  'fee_structure',
  'bank_details',
  'legal_terms',
  'agreement_terms',
  'general_details',
  'other_details',
  'Landlord Info',
  'Tenant Info',
  'Property Details',
  'Rental Terms',
  'Other',
];

const CATEGORY_NAMES = {
  landlord_info: 'Landlord (Lessor) Details',
  tenant_info: 'Tenant (Lessee) Details',
  parties_info: 'Parties Information',
  student_info: 'Student Information',
  course_info: 'Course & Admission Details',
  certificate_meta: 'Certificate Details',
  property_details: 'Rental Property Details',
  property_info: 'Property Details',
  lease_terms: 'Lease Terms & Periods',
  financial_terms: 'Financial Terms & Rent',
  fee_structure: 'Fee Structure',
  bank_details: 'Bank Remittance Details',
  legal_terms: 'Legal & Jurisdiction Terms',
  agreement_terms: 'Agreement Terms & Clauses',
  rental_terms: 'Rent & Lease Terms',
  general_details: 'General Document Details',
  other_details: 'Utilities & Additional Terms',
  'Landlord Info': 'Landlord Details',
  'Tenant Info': 'Tenant Details',
  'Property Details': 'Property Details',
  'Rental Terms': 'Rental Terms',
  Other: 'Other Details',
};

const FIRST_PARTY_TOKENS = new Set([
  'lessor', 'landlord', 'owner', 'licensor', 'vendor', 'seller',
  'employer', 'deponent', 'donor', 'transferor', 'firstparty',
  'declarant', 'applicant', 'student',
]);
const FIRST_PARTY_PHRASES = ['first party', 'party 1', 'party one', 'first_party', 'party_1', 'party_one'];

const SECOND_PARTY_TOKENS = new Set([
  'lessee', 'tenant', 'renter', 'licensee', 'purchaser', 'buyer',
  'employee', 'donee', 'transferee', 'secondparty',
]);
const SECOND_PARTY_PHRASES = ['second party', 'party 2', 'party two', 'second_party', 'party_2', 'party_two'];

const NON_PERSON_TOKENS = new Set([
  'bank', 'beneficiary', 'property', 'rental', 'premises', 'witness',
  'company', 'college', 'institution', 'university', 'account', 'firm',
  'branch', 'program', 'course', 'society',
]);

const ID_TOKENS = new Set(['id', 'aadhaar', 'aadhar', 'pan', 'passport', 'uid', 'uidai']);

const MONTH_MAP = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

/**
 * Normalize common Indian date formats (DD/MM/YYYY, DD-MMM-YYYY) to YYYY-MM-DD
 * so HTML <input type="date"> renders them properly instead of showing blank.
 */
function normalizeDateForInput(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3];
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${yyyy}-${mm}-${dd}`;
    }
  }

  // DD-MMM-YYYY or DD MMM YYYY (e.g. 09-Sep-2026)
  const dmon = s.match(/^(\d{1,2})[\s/-]([A-Za-z]{3,})[\s/-](\d{4})$/);
  if (dmon) {
    const mm = MONTH_MAP[dmon[2].slice(0, 3).toLowerCase()];
    if (mm) {
      const dd = dmon[1].padStart(2, '0');
      return `${dmon[3]}-${mm}-${dd}`;
    }
  }

  return '';
}

function tokenizeFieldText(str) {
  return String(str || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function matchesParty(key, label, tokenSet, phrases) {
  const kLow = String(key || '').toLowerCase();
  const lLow = String(label || '').toLowerCase();
  const tokens = new Set([...tokenizeFieldText(kLow), ...tokenizeFieldText(lLow)]);

  for (const t of tokenSet) {
    if (tokens.has(t)) return true;
  }
  for (const p of phrases) {
    if (kLow.includes(p) || lLow.includes(p)) return true;
  }
  return false;
}

function hasAnyToken(key, label, tokenSet) {
  const tokens = [...tokenizeFieldText(key), ...tokenizeFieldText(label)];
  return tokens.some((t) => tokenSet.has(t));
}

function confidenceColor(c) {
  if (c === 'high' || c >= 0.8) return 'text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/60 border-green-200 dark:border-green-800';
  if (c === 'medium' || (c >= 0.5 && c < 0.8)) return 'text-yellow-700 dark:text-yellow-300 bg-yellow-50 dark:bg-yellow-950/60 border-yellow-200 dark:border-yellow-800';
  return 'text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800';
}

function SourceBadge({ source, confidence }) {
  if (source === 'ai') {
    const confLabel =
      typeof confidence === 'string'
        ? confidence.toUpperCase()
        : confidence >= 0.8
        ? 'HIGH'
        : confidence >= 0.5
        ? 'MED'
        : 'LOW';

    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
        <Sparkles size={11} className="text-blue-500 dark:text-blue-400" />
        AI Extracted
        {confidence && (
          <span className={`ml-1 text-[10px] px-1 py-0.2 rounded font-semibold border ${confidenceColor(confidence)}`}>
            {confLabel}
          </span>
        )}
      </span>
    );
  }
  if (source === 'user') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
        <Pencil size={10} className="text-emerald-600 dark:text-emerald-400" /> User Confirmed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
      <AlertTriangle size={10} className="text-amber-600 dark:text-amber-400" /> Missing
    </span>
  );
}

function FieldInput({ field, value, onChange }) {
  const baseClasses =
    'w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500 transition-colors focus:border-primary-500 dark:focus:border-primary-400 focus:ring-2 focus:ring-primary-200 dark:focus:ring-primary-900/50 focus:outline-none';

  const placeholderText =
    field.placeholder ||
    (field.defaultValue
      ? `Default: ${field.defaultValue}`
      : `Enter ${field.label.toLowerCase()}`);

  switch (field.type) {
    case 'textarea':
      return (
        <textarea
          rows={3}
          value={value ?? ''}
          onChange={(e) => onChange(field.key, e.target.value)}
          placeholder={placeholderText}
          className={baseClasses + ' resize-y'}
        />
      );

    case 'select':
      return (
        <select
          value={value ?? ''}
          onChange={(e) => onChange(field.key, e.target.value)}
          className={baseClasses}
        >
          <option value="">Select {field.label.toLowerCase()}</option>
          {(field.options || []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );

    case 'date': {
      const normalized = normalizeDateForInput(value);
      // If value is a non-standard date text (e.g. "15th day of Jan"), fallback to text input so user can see and edit it
      if (value && !normalized) {
        return (
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(field.key, e.target.value)}
            placeholder="YYYY-MM-DD or DD/MM/YYYY"
            className={baseClasses}
          />
        );
      }
      return (
        <input
          type="date"
          value={normalized}
          onChange={(e) => onChange(field.key, e.target.value)}
          className={baseClasses}
        />
      );
    }

    case 'number':
      return (
        <input
          type="number"
          value={value ?? ''}
          onChange={(e) => onChange(field.key, e.target.value)}
          placeholder={placeholderText}
          className={baseClasses}
        />
      );

    default:
      return (
        <input
          type="text"
          value={value ?? ''}
          onChange={(e) => onChange(field.key, e.target.value)}
          placeholder={placeholderText}
          className={baseClasses}
        />
      );
  }
}

export default function ReviewForm({
  fields = [],
  extractedData = {},
  formData = {},
  warnings = [],
  onUpdate,
  onInitialMapped,
  onSubmit,
  isSubmitting = false,
}) {
  const [collapsed, setCollapsed] = useState({});
  const [assignedRoles, setAssignedRoles] = useState({}); // { docIndex: 'landlord' | 'tenant' | null }
  // Track which field keys came from AI extraction and their original extracted value/confidence
  const [aiMetaMap, setAiMetaMap] = useState({}); // { [fieldKey]: { value, confidence } }
  const hasAutoMappedRef = useRef(false);

  // Extract documents array
  const documents = useMemo(() => {
    if (!extractedData) return [];
    if (Array.isArray(extractedData.documents)) return extractedData.documents;
    if (Array.isArray(extractedData)) return extractedData;
    return [];
  }, [extractedData]);

  const isRentalTemplate = useMemo(() => {
    return fields.some((f) => {
      const k = f.key.toLowerCase();
      return (
        k.includes('landlord') ||
        k.includes('lessor') ||
        k.includes('tenant') ||
        k.includes('lessee')
      );
    });
  }, [fields]);

  // Pure helper to clean guardian name and strip guardian from address safely
  const cleanPersonDetails = useCallback((p) => {
    const rawAddress = p?.address?.value || '';
    const rawGuardian = p?.father_or_spouse_name?.value || '';

    let guardianName = String(rawGuardian)
      .replace(/^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o|care\s+of|son\s+of|daughter\s+of|wife\s+of|आत्मज|सुपुत्र|पुत्र|सुपुत्री|पुत्री|पत्नी)[:\s.-]+/i, '')
      .trim();

    let cleanAddress = String(rawAddress).trim();

    const guardianPrefixRegex =
      /^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o|care\s+of|son\s+of|daughter\s+of|wife\s+of|आत्मज|सुपुत्र|पुत्र|सुपुत्री|पुत्री|पत्नी)[:\s.-]+([^,;\n\r]+)[,;\n\r]\s*(.+)$/is;
    const gMatch = cleanAddress.match(guardianPrefixRegex);
    if (gMatch) {
      if (!guardianName) {
        guardianName = gMatch[1].trim();
      }
      cleanAddress = gMatch[2].trim();
    }

    // Only strip C/O / S/O prefix if cleanly followed by punctuation delimiter + remainder
    cleanAddress = cleanAddress
      .replace(/^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o|care\s+of|son\s+of|daughter\s+of|wife\s+of)[:\s.-]+([^,;\n\r]+)[,;\n\r]\s*/i, '')
      .replace(/^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o)[:\s.-]+$/i, '')
      .trim();

    if (guardianName && cleanAddress.toLowerCase().startsWith(guardianName.toLowerCase())) {
      const remainder = cleanAddress.slice(guardianName.length).replace(/^[,;\s.-]+/, '').trim();
      if (remainder.length > 0) {
        cleanAddress = remainder;
      }
    }

    return {
      fullName: p?.full_name?.value || '',
      guardianName,
      cleanAddress,
      idNumber: p?.id_number?.value || '',
      dob: p?.date_of_birth?.value || '',
      gender: p?.gender?.value || '',
      confidences: {
        fullName: p?.full_name?.confidence || null,
        guardianName: p?.father_or_spouse_name?.confidence || null,
        cleanAddress: p?.address?.confidence || null,
        idNumber: p?.id_number?.confidence || null,
        dob: p?.date_of_birth?.confidence || null,
        gender: p?.gender?.confidence || null,
      },
    };
  }, []);

  /**
   * Determine which template field keys belong to `role` ('landlord' | 'tenant')
   * and compute both values (using '' when the person's doc is missing that attribute)
   * and AI metadata.
   */
  const computeMappedFieldsForRole = useCallback(
    (role, p, targetFields, docConfidence = 'medium', includeClears = false) => {
      if (!targetFields || targetFields.length === 0) return { updates: {}, meta: {} };
      const isFirst = role === 'landlord';
      const person = p ? cleanPersonDetails(p) : null;

      const hasFirstPartyFields = targetFields.some((f) =>
        matchesParty(f.key, f.label, FIRST_PARTY_TOKENS, FIRST_PARTY_PHRASES)
      );
      const hasSecondPartyFields = targetFields.some((f) =>
        matchesParty(f.key, f.label, SECOND_PARTY_TOKENS, SECOND_PARTY_PHRASES)
      );
      const hasPartySpecificFields = hasFirstPartyFields || hasSecondPartyFields;

      const targetTokens = isFirst ? FIRST_PARTY_TOKENS : SECOND_PARTY_TOKENS;
      const targetPhrases = isFirst ? FIRST_PARTY_PHRASES : SECOND_PARTY_PHRASES;

      const updates = {};
      const meta = {};

      const assign = (fieldKey, value, confidence) => {
        if (value) {
          updates[fieldKey] = value;
          meta[fieldKey] = { value, confidence: confidence || docConfidence || 'medium' };
        } else if (includeClears) {
          updates[fieldKey] = '';
        }
      };

      targetFields.forEach((field) => {
        const k = field.key.toLowerCase();
        const lbl = (field.label || '').toLowerCase();

        // Skip institutional/property/bank/witness fields completely
        if (hasAnyToken(k, lbl, NON_PERSON_TOKENS)) return;

        let belongsToThisParty = false;
        if (hasPartySpecificFields) {
          belongsToThisParty = matchesParty(k, lbl, targetTokens, targetPhrases);
          // Allow standalone father/spouse field in single-party documents (e.g. Bonafide Certificate)
          if (
            !belongsToThisParty &&
            isFirst &&
            !hasSecondPartyFields &&
            (k.includes('father') || k.includes('spouse') || lbl.includes('father') || lbl.includes('spouse'))
          ) {
            belongsToThisParty = true;
          }
        } else {
          belongsToThisParty = isFirst;
        }

        if (!belongsToThisParty) return;

        // FATHER / SPOUSE / CARE_OF MATCH (check before generic name match!)
        if (
          k.includes('father') || lbl.includes('father') ||
          k.includes('spouse') || lbl.includes('spouse') ||
          k.includes('husband') || lbl.includes('husband') ||
          k.includes('parent') || lbl.includes('parent') ||
          k.includes('care_of') || k.includes('careof') ||
          k.includes('c_o') || lbl.includes('care of')
        ) {
          assign(field.key, person?.guardianName, person?.confidences?.guardianName);
          return;
        }

        // NAME MATCH
        if (k.includes('name') || lbl.includes('name')) {
          assign(field.key, person?.fullName, person?.confidences?.fullName);
          return;
        }

        // ADDRESS MATCH
        if (
          k.includes('address') || lbl.includes('address') ||
          k.includes('residence') || lbl.includes('residence') ||
          k.includes('residing') || lbl.includes('residing') ||
          k.includes('resident') || lbl.includes('resident')
        ) {
          assign(field.key, person?.cleanAddress, person?.confidences?.cleanAddress);
          return;
        }

        // ID NUMBER MATCH (exact tokens only — avoids 'residing', 'provided', 'paid', etc.)
        if (hasAnyToken(k, lbl, ID_TOKENS)) {
          assign(field.key, person?.idNumber, person?.confidences?.idNumber);
          return;
        }

        // DATE OF BIRTH MATCH
        if (k.includes('dob') || k.includes('birth') || lbl.includes('dob') || lbl.includes('birth')) {
          const val = field.type === 'date' ? normalizeDateForInput(person?.dob) || person?.dob : person?.dob;
          assign(field.key, val, person?.confidences?.dob);
          return;
        }

        // GENDER MATCH
        if (k.includes('gender') || k.includes('sex') || lbl.includes('gender') || lbl.includes('sex')) {
          assign(field.key, person?.gender, person?.confidences?.gender);
        }
      });

      return { updates, meta };
    },
    [cleanPersonDetails]
  );

  // Run one-time role assignment & AI auto-population per extraction session
  useEffect(() => {
    if (hasAutoMappedRef.current) return;
    if (!fields || fields.length === 0) return;

    hasAutoMappedRef.current = true;

    if (documents.length === 0) {
      onInitialMapped?.([]);
      return;
    }

    const roles = {};
    const usedRoles = new Set();

    // Respect explicit slot-assigned roles first
    documents.forEach((doc, idx) => {
      const candidate = doc.assignedRole || doc.targetRole || null;
      if (candidate && !usedRoles.has(candidate)) {
        roles[idx] = candidate;
        usedRoles.add(candidate);
      }
    });

    // Assign any remaining unmapped documents to free slots
    documents.forEach((_doc, idx) => {
      if (roles[idx] !== undefined) return;
      if (!usedRoles.has('landlord')) {
        roles[idx] = 'landlord';
        usedRoles.add('landlord');
      } else if (!usedRoles.has('tenant')) {
        roles[idx] = 'tenant';
        usedRoles.add('tenant');
      } else {
        roles[idx] = null;
      }
    });

    setAssignedRoles(roles);

    const batchUpdates = {};
    const nextMeta = {};
    const mappedKeys = new Set();

    Object.entries(roles).forEach(([idxStr, role]) => {
      if (!role) return;
      const doc = documents[parseInt(idxStr, 10)];
      if (!doc?.person?.data) return;
      const { updates, meta } = computeMappedFieldsForRole(role, doc.person.data, fields, doc.confidence, false);
      Object.assign(batchUpdates, updates);
      Object.assign(nextMeta, meta);
      Object.keys(updates).forEach((k) => mappedKeys.add(k));
    });

    if (Object.keys(nextMeta).length > 0) {
      setAiMetaMap(nextMeta);
    }

    if (Object.keys(batchUpdates).length > 0) {
      onUpdate(batchUpdates);
    }

    onInitialMapped?.(Array.from(mappedKeys));
  }, [documents, fields, computeMappedFieldsForRole, onUpdate, onInitialMapped]);

  // Apply role mapping cleanly for the entire roles map, clearing stale fields when swapping/unassigning
  const applyRolesMapping = useCallback(
    (nextRoles) => {
      setAssignedRoles(nextRoles);

      const batchUpdates = {};
      const nextMeta = {};

      // Start by clearing both party slots so missing attributes on the new person never inherit old values
      ['landlord', 'tenant'].forEach((role) => {
        const assignedEntry = Object.entries(nextRoles).find(([, r]) => r === role);
        if (assignedEntry) {
          const doc = documents[parseInt(assignedEntry[0], 10)];
          const { updates, meta } = computeMappedFieldsForRole(
            role,
            doc?.person?.data || null,
            fields,
            doc?.confidence,
            true
          );
          Object.assign(batchUpdates, updates);
          Object.assign(nextMeta, meta);
        } else {
          const { updates } = computeMappedFieldsForRole(role, null, fields, null, true);
          Object.assign(batchUpdates, updates);
        }
      });

      setAiMetaMap(nextMeta);
      if (Object.keys(batchUpdates).length > 0) {
        onUpdate(batchUpdates);
      }
    },
    [documents, fields, computeMappedFieldsForRole, onUpdate]
  );

  // Handle changing a document's role manually
  const handleRoleChange = useCallback(
    (docIndex, newRole) => {
      const updatedRoles = { ...assignedRoles };
      Object.keys(updatedRoles).forEach((k) => {
        if (parseInt(k, 10) !== docIndex && updatedRoles[k] === newRole) {
          updatedRoles[k] = null;
        }
      });
      updatedRoles[docIndex] = assignedRoles[docIndex] === newRole ? null : newRole;
      applyRolesMapping(updatedRoles);
    },
    [assignedRoles, applyRolesMapping]
  );

  // Swap roles cleanly
  const handleSwapRoles = useCallback(() => {
    const updatedRoles = {};
    Object.entries(assignedRoles).forEach(([k, v]) => {
      if (v === 'landlord') updatedRoles[k] = 'tenant';
      else if (v === 'tenant') updatedRoles[k] = 'landlord';
      else updatedRoles[k] = v;
    });
    applyRolesMapping(updatedRoles);
  }, [assignedRoles, applyRolesMapping]);

  // Auto-generate words when any rent, deposit, or numeric amount changes
  const handleFieldChange = useCallback(
    (key, val) => {
      const updates = { [key]: val };

      if (val !== undefined && val !== null && String(val).trim() !== '') {
        const isAmountKey =
          key === 'monthly_rent' ||
          key === 'monthly_rent_amount' ||
          key === 'security_deposit' ||
          key === 'security_deposit_amount' ||
          key.endsWith('_amount') ||
          fields.some((f) => f.key === `${key}_words` || f.key === `${key}_in_words`);

        if (isAmountKey) {
          const words = numberToLegalWords(val);
          if (words) {
            if (key === 'monthly_rent' || key === 'monthly_rent_amount') {
              const wf = fields.find((f) => f.key === 'monthly_rent_words' || f.key === 'rent_in_words' || f.key === 'rent_words');
              if (wf) updates[wf.key] = words;
            } else if (key === 'security_deposit' || key === 'security_deposit_amount') {
              const wf = fields.find((f) => f.key === 'security_deposit_words' || f.key === 'deposit_in_words' || f.key === 'deposit_words');
              if (wf) updates[wf.key] = words;
            } else if (key.endsWith('_amount')) {
              const base = key.replace(/_amount$/, '');
              const wf = fields.find((f) => f.key === `${base}_words` || f.key === `${base}_in_words`);
              if (wf) updates[wf.key] = words;
            } else {
              const wf = fields.find((f) => f.key === `${key}_words` || f.key === `${key}_in_words`);
              if (wf) updates[wf.key] = words;
            }
          }
        }
      }

      onUpdate(updates);
    },
    [onUpdate, fields]
  );

  // Group fields by category/group
  const grouped = useMemo(() => {
    const groups = {};
    fields.forEach((f) => {
      const cat = f.group || f.category || 'other_details';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(f);
    });

    const sorted = {};
    CATEGORY_ORDER.forEach((cat) => {
      if (groups[cat]) sorted[cat] = groups[cat];
    });
    Object.keys(groups).forEach((cat) => {
      if (!sorted[cat]) sorted[cat] = groups[cat];
    });
    return sorted;
  }, [fields]);

  const toggleGroup = useCallback((cat) => {
    setCollapsed((prev) => ({ ...prev, [cat]: !prev[cat] }));
  }, []);

  // Determine source & confidence badge accurately for both built-in and custom templates
  const getFieldMeta = useCallback(
    (key) => {
      const val = formData[key];
      if (val === undefined || val === null || String(val).trim() === '') {
        return { source: 'missing', confidence: null };
      }

      const aiEntry = aiMetaMap[key];
      if (aiEntry && String(aiEntry.value) === String(val)) {
        return { source: 'ai', confidence: aiEntry.confidence };
      }

      return { source: 'user', confidence: null };
    },
    [formData, aiMetaMap]
  );

  // Validation: count missing required
  const missingRequired = useMemo(
    () => fields.filter((f) => f.required && (formData[f.key] === undefined || formData[f.key] === null || String(formData[f.key]).trim() === '')),
    [fields, formData]
  );

  return (
    <div className="space-y-6">
      {/* Extraction Warnings */}
      {warnings.length > 0 && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-sm">
            <AlertTriangle size={16} /> Warnings & Notifications
          </div>
          {warnings.map((w, i) => (
            <p key={i} className="text-xs text-amber-700 dark:text-amber-200/90 ml-6 leading-relaxed">
              • {w}
            </p>
          ))}
        </div>
      )}

      {/* Role Assignment Card */}
      {documents.length > 0 && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-primary-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-100 dark:border-slate-800 pb-3">
            <div>
              <div className="flex items-center gap-2 text-navy-900 dark:text-white font-bold text-sm">
                <User size={18} className="text-primary-600 dark:text-primary-400" />
                Assign Extracted Document Holders
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                AI extracted the following person(s) from your uploaded documents. Verify or swap who is the {isRentalTemplate ? 'Landlord or Tenant' : 'First Party or Second Party'}.
              </p>
            </div>
            {documents.length >= 2 && (
              <button
                type="button"
                onClick={handleSwapRoles}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-xs font-medium text-navy-800 dark:text-slate-200 transition-colors shadow-sm self-start sm:self-auto cursor-pointer"
              >
                <ArrowLeftRight size={14} />
                {isRentalTemplate ? 'Swap Landlord & Tenant' : 'Swap Parties'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {documents.map((doc, idx) => {
              const p = doc.person?.data || {};
              const { fullName, guardianName, cleanAddress, idNumber } = cleanPersonDetails(p);
              const currentRole = assignedRoles[idx] || '';

              return (
                <div
                  key={idx}
                  className={`rounded-lg border p-4 transition-all ${
                    currentRole === 'landlord'
                      ? 'border-blue-400 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/40 ring-1 ring-blue-300 dark:ring-blue-800'
                      : currentRole === 'tenant'
                      ? 'border-indigo-400 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/40 ring-1 ring-indigo-300 dark:ring-indigo-800'
                      : 'border-gray-200 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3 gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-navy-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 px-2 py-0.5 rounded truncate">
                      <FileCheck size={12} className="text-primary-600 dark:text-primary-400 shrink-0" />
                      {(doc.document_type || 'ID Document').replace(/_/g, ' ')} #{idx + 1}
                    </span>
                    <span className="text-[11px] text-gray-500 dark:text-slate-400 font-medium shrink-0">
                      Confidence: <strong className="text-navy-900 dark:text-white capitalize">{doc.confidence || 'high'}</strong>
                    </span>
                  </div>

                  <div className="space-y-1 mb-4 text-xs">
                    <div className="font-semibold text-gray-900 dark:text-white text-sm">
                      {fullName || 'Name not detected'}
                    </div>
                    {guardianName && (
                      <div className="text-gray-600 dark:text-slate-300">
                        Father/Spouse: <strong className="text-gray-900 dark:text-white">{guardianName}</strong>
                      </div>
                    )}
                    {idNumber && (
                      <div className="text-gray-500 dark:text-slate-400 font-mono text-[11px]">
                        ID: {idNumber}
                      </div>
                    )}
                    {cleanAddress ? (
                      <div className="text-gray-500 dark:text-slate-400 line-clamp-2 mt-1">
                        Address: {cleanAddress}
                      </div>
                    ) : (
                      <div className="text-amber-600 dark:text-amber-400 text-[11px] italic mt-1">
                        Address not found on this document — please enter manually below.
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-gray-200/80 dark:border-slate-800">
                    <label className="block text-[11px] font-semibold text-gray-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                      Assign Role:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleRoleChange(idx, 'landlord')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-all cursor-pointer ${
                          currentRole === 'landlord'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : 'bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 border-gray-300 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {isRentalTemplate ? 'Landlord (Owner)' : 'First Party (Party 1)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoleChange(idx, 'tenant')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-all cursor-pointer ${
                          currentRole === 'tenant'
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 border-gray-300 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {isRentalTemplate ? 'Tenant (Renter)' : 'Second Party (Party 2)'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Field Groups Accordion */}
      {Object.entries(grouped).map(([category, catFields]) => {
        const isCollapsed = collapsed[category];
        const filledCount = catFields.filter(
          (f) => formData[f.key] !== undefined && formData[f.key] !== null && String(formData[f.key]).trim() !== ''
        ).length;
        const displayName = CATEGORY_NAMES[category] || category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

        return (
          <div key={category} className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            {/* Header */}
            <button
              type="button"
              onClick={() => toggleGroup(category)}
              className="w-full flex items-center justify-between px-5 py-4 bg-gray-50/70 dark:bg-slate-800/60 hover:bg-gray-100/70 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                {isCollapsed ? (
                  <ChevronRight size={18} className="text-gray-400 dark:text-slate-500" />
                ) : (
                  <ChevronDown size={18} className="text-gray-400 dark:text-slate-500" />
                )}
                <span className="text-sm font-bold text-navy-900 dark:text-white">{displayName}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500 dark:text-slate-400">
                  {filledCount}/{catFields.length} completed
                </span>
                {filledCount === catFields.length && (
                  <CheckCircle2 size={16} className="text-green-500 dark:text-green-400" />
                )}
              </div>
            </button>

            {/* Inputs */}
            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 px-5 py-5 border-t border-gray-100 dark:border-slate-800">
                    {catFields.map((field) => {
                      const { source, confidence } = getFieldMeta(field.key);
                      const isFilled =
                        formData[field.key] !== undefined &&
                        formData[field.key] !== null &&
                        String(formData[field.key]).trim() !== '';

                      return (
                        <div
                          key={field.key}
                          className={field.type === 'textarea' ? 'md:col-span-2' : ''}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                            <label className="text-xs font-semibold text-gray-800 dark:text-slate-200">
                              {field.label}
                              {field.required && <span className="text-red-500 ml-0.5">*</span>}
                            </label>
                            <div className="flex items-center gap-2 flex-wrap">
                              {field.defaultValue && String(formData[field.key] ?? '') !== String(field.defaultValue) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleFieldChange(
                                      field.key,
                                      field.type === 'date'
                                        ? normalizeDateForInput(field.defaultValue) || field.defaultValue
                                        : field.defaultValue
                                    )
                                  }
                                  className="text-[10px] text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300 font-medium underline cursor-pointer"
                                  title="Reset to predefined default"
                                >
                                  Use Default
                                </button>
                              )}
                              {(field.key.endsWith('_words') || (field.label || '').toLowerCase().includes('in words')) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const base = field.key.replace(/_in_words$|_words$/, '');
                                    const candidates = [
                                      `${base}_amount`,
                                      base,
                                      'monthly_rent_amount',
                                      'monthly_rent',
                                      'security_deposit_amount',
                                      'security_deposit',
                                    ];
                                    const matchKey = candidates.find((k) => formData[k]);
                                    if (matchKey && formData[matchKey]) {
                                      const words = numberToLegalWords(formData[matchKey]);
                                      if (words) handleFieldChange(field.key, words);
                                    }
                                  }}
                                  className="text-[10px] text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 font-medium bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 cursor-pointer transition-colors"
                                  title="Convert numeric amount to words"
                                >
                                  Auto-generate Words
                                </button>
                              )}
                              <SourceBadge
                                source={isFilled ? source : 'missing'}
                                confidence={source === 'ai' ? confidence : undefined}
                              />
                            </div>
                          </div>
                          <FieldInput
                            field={field}
                            value={formData[field.key] ?? ''}
                            onChange={handleFieldChange}
                          />
                          {field.required && !isFilled && (
                            <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">
                              This legal field is required
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-gray-200 dark:border-slate-800 shadow-lg rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div className="text-xs text-gray-600 dark:text-slate-300">
          {missingRequired.length > 0 ? (
            <span className="text-amber-700 dark:text-amber-300 font-medium flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-amber-500 dark:text-amber-400" />
              {missingRequired.length} required field{missingRequired.length !== 1 ? 's' : ''} remaining
            </span>
          ) : (
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
              <CheckCircle2 size={16} className="text-emerald-500 dark:text-emerald-400" />
              All essential clauses and fields populated!
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold
                     disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Generating Legal Preview…
            </>
          ) : (
            'Generate Agreement Preview →'
          )}
        </button>
      </div>
    </div>
  );
}
