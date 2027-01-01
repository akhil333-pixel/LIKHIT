/**
 * @fileoverview Zod validation schemas for document extraction results
 * and rental agreement form data. All schemas enforce the data contracts
 * between the Gemini AI extraction service and the rest of the application.
 */

import { z } from 'zod';

// ─── Person Data Schema ──────────────────────────────────────────────────────

/** Schema for confidence level of an extracted field. */
const confidenceLevel = z.enum(['high', 'medium', 'low']);

/** Schema for a single extracted field value with its confidence. */
const extractedField = z
  .object({
    value: z.union([z.string(), z.null()]),
    confidence: confidenceLevel.optional().default('medium'),
  })
  .passthrough();

/** Schema for a person extracted from an identity document. */
export const personSchema = z
  .object({
    full_name: extractedField,
    address: extractedField,
    father_or_spouse_name: extractedField,
    date_of_birth: extractedField,
    id_number: extractedField,
    gender: extractedField,
  })
  .passthrough();

// ─── Single Document Extraction Result ───────────────────────────────────────

/** Supported document types the model can identify. */
export const documentTypeEnum = z.enum([
  'aadhaar',
  'pan',
  'passport',
  'voter_id',
  'driving_license',
  'property_doc',
  'other',
]);

/** Schema for one document's extraction result. */
export const documentExtractionSchema = z
  .object({
    document_type: documentTypeEnum,
    person: z.object({
      role: z.union([z.string(), z.null()]).default(null),
      data: personSchema,
    }),
    source: z.object({
      file_name: z.string().optional().default('unknown'),
      file_index: z.number().int().nonnegative().optional().default(0),
    }),
    confidence: confidenceLevel,
    missing_fields: z.array(z.string()).default([]),
    warnings: z.array(z.string()).default([]),
  })
  .passthrough();

/** Schema for the full extraction API response (array of documents). */
export const extractionResultSchema = z.object({
  documents: z.array(documentExtractionSchema).min(1),
});

// ─── Rental Agreement Form Data Schema ───────────────────────────────────────

export const rentalAgreementFormSchema = z.object({
  // Landlord info
  landlord_full_name: z.string().min(1, 'Landlord name is required'),
  landlord_father_or_spouse_name: z.string().optional().default(''),
  landlord_address: z.string().min(1, 'Landlord address is required'),
  landlord_id_number: z.string().optional().default(''),

  // Tenant info
  tenant_full_name: z.string().min(1, 'Tenant name is required'),
  tenant_father_or_spouse_name: z.string().optional().default(''),
  tenant_address: z.string().min(1, 'Tenant address is required'),
  tenant_id_number: z.string().optional().default(''),

  // Property details
  property_address: z.string().min(1, 'Property address is required'),
  property_type: z.string().min(1, 'Property type is required'),
  property_description: z.string().optional().default(''),

  // Rental terms
  monthly_rent: z.union([z.string(), z.number()]).transform(String),
  monthly_rent_words: z.string().optional().default(''),
  security_deposit: z.union([z.string(), z.number()]).transform(String),
  security_deposit_words: z.string().optional().default(''),
  lease_start_date: z.string().min(1, 'Lease start date is required'),
  lease_duration: z.union([z.string(), z.number()]).transform(String),
  payment_due_date: z.union([z.string(), z.number()]).transform(String),
  maintenance_charges: z.string().optional().default('N/A'),
  notice_period: z.union([z.string(), z.number()]).transform(String),
  lock_in_period: z
    .union([z.string(), z.number()])
    .optional()
    .default('N/A')
    .transform(String),

  // Other details
  max_occupants: z
    .union([z.string(), z.number()])
    .optional()
    .default('Not specified')
    .transform(String),
  electricity_responsibility: z.string().optional().default('Tenant'),
  water_responsibility: z.string().optional().default('Tenant'),
  renewal_terms: z
    .string()
    .optional()
    .default(
      'This Agreement may be renewed by mutual consent of both parties with a rent escalation of up to 10% per annum.',
    ),
  special_terms: z
    .string()
    .optional()
    .default('No special terms or conditions have been agreed upon.'),
  agreement_date: z.string().min(1, 'Agreement date is required'),
  agreement_place: z.string().min(1, 'Agreement place is required'),
});

// ─── Helper Functions ────────────────────────────────────────────────────────

/**
 * Validate extraction results returned from the Gemini model.
 * @param {unknown} data - Raw data to validate.
 * @returns {{ success: true, data: z.infer<typeof extractionResultSchema> } | { success: false, error: z.ZodError }}
 */
export function validateExtractionResult(data) {
  const result = extractionResultSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error };
}

/**
 * Validate and parse rental agreement form data.
 * @param {unknown} data - Raw form data to validate.
 * @returns {{ success: true, data: z.infer<typeof rentalAgreementFormSchema> } | { success: false, error: z.ZodError }}
 */
export function validateRentalAgreementForm(data) {
  const result = rentalAgreementFormSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error };
}

/**
 * Parse extraction results strictly – throws on failure.
 * @param {unknown} data
 * @returns {z.infer<typeof extractionResultSchema>}
 */
export function parseExtractionResult(data) {
  return extractionResultSchema.parse(data);
}

/**
 * Parse rental agreement form data strictly – throws on failure.
 * @param {unknown} data
 * @returns {z.infer<typeof rentalAgreementFormSchema>}
 */
export function parseRentalAgreementForm(data) {
  return rentalAgreementFormSchema.parse(data);
}
