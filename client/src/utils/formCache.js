/**
 * @fileoverview Single-session LocalStorage cache for Likhit.
 * Stores only the single most recent document's form data ("ek previous bala").
 * Auto-fills missing fields that were not extracted from the provided documents.
 */

const STORAGE_KEY = 'likhit_last_session';

/**
 * Save the latest document form data to localStorage.
 * Overwrites any previously stored document (keeps only 1 previous session).
 *
 * @param {string} templateId - Identifier of the template.
 * @param {Record<string, any>} formData - Current form field values.
 * @param {string} [templateName] - Optional display name of template.
 */
export function saveLastSessionData(templateId, formData, templateName = '') {
  try {
    if (!formData || typeof formData !== 'object') return;

    // Filter out internal or blank values
    const cleanedData = {};
    for (const [k, v] of Object.entries(formData)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        cleanedData[k] = v;
      }
    }

    if (Object.keys(cleanedData).length === 0) return;

    const sessionPayload = {
      templateId,
      templateName,
      savedAt: new Date().toISOString(),
      timestamp: Date.now(),
      formData: cleanedData,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionPayload));
  } catch (err) {
    console.warn('[formCache] Failed to save last session to localStorage:', err);
  }
}

/**
 * Retrieve the single most recent saved session from localStorage.
 * @returns {{ templateId: string, templateName: string, savedAt: string, timestamp: number, formData: Record<string, any> } | null}
 */
export function getLastSessionData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.formData === 'object') {
      return parsed;
    }
  } catch (err) {
    console.warn('[formCache] Failed to read last session from localStorage:', err);
  }
  return null;
}

/**
 * Clear the cached previous session data.
 */
export function clearLastSessionData() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('[formCache] Failed to clear last session:', err);
  }
}

/**
 * Fill missing fields in targetFormData using the cached previous session.
 * Does NOT overwrite fields already populated by ID extraction or user input.
 *
 * @param {Record<string, any>} currentFormData
 * @param {Array<{ key: string }>} fields
 * @returns {{ merged: Record<string, any>, restoredCount: number, restoredKeys: string[] }}
 */
export function autofillFromCache(currentFormData = {}, fields = []) {
  const cached = getLastSessionData();
  if (!cached || !cached.formData) {
    return { merged: currentFormData, restoredCount: 0, restoredKeys: [] };
  }

  const cachedData = cached.formData;
  const merged = { ...currentFormData };
  const restoredKeys = [];

  // 1. Direct key matches for template fields
  fields.forEach((field) => {
    const key = field.key;
    const curVal = merged[key];
    const isCurBlank = curVal === undefined || curVal === null || String(curVal).trim() === '';

    if (isCurBlank && cachedData[key] !== undefined && String(cachedData[key]).trim() !== '') {
      merged[key] = cachedData[key];
      restoredKeys.push(key);
    }
  });

  // 2. Fuzzy/synonym matches for common legal fields (e.g. lessor_full_name <-> landlord_full_name)
  const synonyms = [
    ['landlord_full_name', 'lessor_full_name', 'first_party_name', 'owner_name'],
    ['landlord_address', 'lessor_address', 'first_party_address', 'owner_address'],
    ['landlord_id_number', 'lessor_id_number', 'first_party_id'],
    ['tenant_full_name', 'lessee_full_name', 'second_party_name', 'renter_name'],
    ['tenant_address', 'lessee_address', 'second_party_address', 'renter_address'],
    ['tenant_id_number', 'lessee_id_number', 'second_party_id'],
    ['monthly_rent', 'monthly_rent_amount', 'rent_amount'],
    ['monthly_rent_words', 'rent_in_words'],
    ['security_deposit', 'security_deposit_amount', 'deposit_amount'],
    ['security_deposit_words', 'deposit_in_words'],
    ['property_address', 'premises_address', 'leased_premises_address'],
    ['lease_duration', 'tenancy_period', 'lease_period_months'],
    ['lease_start_date', 'commencement_date'],
  ];

  fields.forEach((field) => {
    const key = field.key;
    const curVal = merged[key];
    const isCurBlank = curVal === undefined || curVal === null || String(curVal).trim() === '';

    if (isCurBlank) {
      for (const group of synonyms) {
        if (group.includes(key)) {
          // Look for any cached synonym
          const matchKey = group.find(
            (gKey) => cachedData[gKey] !== undefined && String(cachedData[gKey]).trim() !== ''
          );
          if (matchKey) {
            merged[key] = cachedData[matchKey];
            if (!restoredKeys.includes(key)) {
              restoredKeys.push(key);
            }
            break;
          }
        }
      }
    }
  });

  return {
    merged,
    restoredCount: restoredKeys.length,
    restoredKeys,
    savedAt: cached.savedAt,
    templateName: cached.templateName,
  };
}
