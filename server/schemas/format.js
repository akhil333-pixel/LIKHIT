/**
 * @fileoverview Zod schemas for format analysis, creation, and updating.
 */

import { z } from 'zod';

export const fieldTypeEnum = z.enum([
  'text',
  'textarea',
  'number',
  'date',
  'select',
]);

export const formatFieldSchema = z.object({
  key: z
    .string()
    .min(1, 'Field key is required.')
    .regex(/^[a-z0-9_]+$/, 'Field key must be lowercase alphanumeric with underscores.'),
  label: z.string().min(1, 'Field label is required.'),
  type: fieldTypeEnum.default('text'),
  group: z.string().default('general_details'),
  required: z.boolean().default(false),
  placeholder: z.string().optional().default(''),
  options: z.array(z.string()).optional().default([]),
  detectedFrom: z
    .enum([
      'highlighted_part',
      'blank_space',
      'name_or_party',
      'date_or_time',
      'financial_amount',
      'address_or_location',
      'other_term',
    ])
    .optional()
    .default('blank_space'),
  sampleValue: z.string().optional().default(''),
  defaultValue: z.string().optional().default(''),
});

export const expectedDocumentSchema = z.object({
  slotId: z.string().default('doc_1'),
  label: z.string().min(1, 'Document slot label is required.'),
  party: z.string().default('first_party'), // 'landlord' | 'tenant' | 'first_party' | 'second_party'
  description: z.string().optional().default(''),
  required: z.boolean().default(true),
});

export const formatStylingSchema = z.object({
  fontFamily: z.enum(['times', 'helvetica', 'courier']).default('times'),
  fontSize: z.number().default(11),
  lineHeight: z.number().default(1.35),
  alignment: z.enum(['justify', 'left']).default('justify'),
  hasStampPaperSpacing: z.boolean().default(false),
});

export const formatTemplateSchema = z.object({
  name: z.string().min(2, 'Format name must be at least 2 characters.'),
  jurisdiction: z.string().optional().default('India (General)'),
  category: z.string().optional().default('General Document'),
  description: z.string().optional().default(''),
  fields: z.array(formatFieldSchema).min(1, 'At least one variable field must be detected or defined.'),
  template: z.string().min(10, 'Template text must be at least 10 characters.'),
  expectedDocuments: z.array(expectedDocumentSchema).optional().default([]),
  styling: formatStylingSchema.optional().default({
    fontFamily: 'times',
    fontSize: 11,
    lineHeight: 1.35,
    alignment: 'justify',
    hasStampPaperSpacing: false,
  }),
});

export function validateFormatTemplate(data) {
  return formatTemplateSchema.safeParse(data);
}
