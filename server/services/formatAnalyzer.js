/**
 * @fileoverview Gemini AI document format analysis service.
 * Analyzes uploaded format files (PDF, JPEG, PNG, etc.), detects fillable blank
 * spaces, highlighted portions, party name parts, dates, amounts, etc., and constructs
 * a reusable template with standard {{variable_key}} substitution tokens.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'node:fs/promises';
import path from 'node:path';
import mime from 'mime-types';
import { validateFormatTemplate } from '../schemas/format.js';

let genAI = null;

function getClient() {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      throw new Error('GEMINI_API_KEY is not configured. Set it in server/.env');
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

const FORMAT_ANALYSIS_PROMPT = `You are an expert legal document and typography analyzer.
You are given one or more document images or PDFs that constitute a complete format/template (which may span across multiple pages or files in sequential order).

Your mission is:
1. Analyze the document's TYPOGRAPHY, FONT STYLE & FORMATTING:
   - Identify the primary font family: "times" (traditional serif / Times New Roman / legal court style), "courier" (typewriter / stamp paper mono), or "helvetica" (modern sans-serif / Arial).
   - Estimate body font size in points (e.g. 10, 11, 12).
   - Estimate line spacing / line height (e.g. 1.2, 1.35, 1.5).
   - Text alignment: "justify" or "left".
   - Stamp paper spacing: true if blank space was left at the top of the first page for stamp paper printing.

2. Replicate the EXACT TYPOGRAPHY, HEADINGS, BOLDNESS & ALIGNMENT PATTERN in the reconstructed template:
   - EXACT BOLD vs NON-BOLD PATTERN: Carefully examine every single line, word, and character. Where text was BOLD in the original document, you MUST enclose it in markdown bold: **bold text**. Where text was normal/light weight, keep it as plain text without asterisks.
   - HEADINGS & FONT SIZES:
     * Use "# [center]TITLE[/center]" for the top document title (e.g. # [center]"RENT AGREEMENT"[/center]).
     * Use "## HEADING" for major section headers / lead-in clauses (e.g. ## NOW THIS LEASE AGREEMENT WITNESSETH AS UNDER: -).
     * Numbered clauses: "1. That...", "2. That..." (normal body size).
   - ALIGNMENT:
     * If a word or line is centered (such as title, "AND", "BETWEEN"), write it wrapped in [center]...[/center] or on its own centered line.
     * For signature blocks, preserve the layout (e.g. WITNESSES on left, OWNER / TENANT on right).

3. Determine the REQUIRED IDENTITY DOCUMENTS (expectedDocuments) needed to fill this agreement:
   - For tenancy/lease agreements involving Landlord/Lessor and Tenant/Lessee, specify 2 required document slots:
     Slot 1: Lessor / Landlord ID Document (party: "landlord", required: true)
     Slot 2: Lessee / Tenant ID Document (party: "tenant", required: true)
   - For two-party contracts (Buyer & Seller, Employer & Employee, First & Second Party), specify 2 slots.
   - For unilateral declarations (Affidavits, Undertakings, Applications), specify 1 slot (party: "first_party").

4. Detect ALL the places where variables need to be filled in:
   - Highlighted parts (yellow, colored, or boxed text)
   - Blank spaces (e.g. "________", ".........", "[     ]", or empty writing lines)
   - Party names, designations, and signatories (e.g. "between Mr. ____", "Lessor: ____", "Lessee: ____")
   - Dates, amounts in figures & words, addresses, property terms, durations, and notice periods
   - Where a blank/highlight was bold in the original document, wrap the token in bold: **{{variable_key}}**.

5. Reconstruct the COMPLETE UNIFIED DOCUMENT BODY (combining all pages in sequential order) with {{variable_key}} tokens replacing blanks/highlights, exactly replicating the original bold and non-bold words.

Respond ONLY with valid JSON matching this exact structure:
{
  "name": "Title of the Format (e.g. Residential Lease Agreement)",
  "jurisdiction": "India (General) or State",
  "category": "Rental & Real Estate / Affidavits / Business",
  "description": "Short description of the format.",
  "styling": {
    "fontFamily": "times",
    "fontSize": 11,
    "lineHeight": 1.35,
    "alignment": "justify",
    "hasStampPaperSpacing": true
  },
  "expectedDocuments": [
    {
      "slotId": "lessor_doc",
      "label": "Lessor / Landlord ID Document (Owner)",
      "party": "landlord",
      "description": "Aadhaar or PAN Card of Landlord/Owner",
      "required": true
    },
    {
      "slotId": "lessee_doc",
      "label": "Lessee / Tenant ID Document (Renter)",
      "party": "tenant",
      "description": "Aadhaar or PAN Card of Tenant/Lessee",
      "required": true
    }
  ],
  "fields": [
    {
      "key": "lessor_full_name",
      "label": "Lessor Full Name",
      "type": "text",
      "group": "parties_info",
      "required": true,
      "placeholder": "e.g. Ramesh Kumar Sharma",
      "detectedFrom": "name_or_party",
      "sampleValue": "Ramesh Kumar Sharma",
      "defaultValue": "Ramesh Kumar Sharma",
      "options": []
    }
  ],
  "template": "FULL DOCUMENT TEXT HERE WITH {{tokens}} IN PLACE OF BLANKS/HIGHLIGHTS"
}`;

/**
 * Extract JSON from raw response string.
 * @param {string} text
 * @returns {any}
 */
function extractJSON(text) {
  let cleaned = text.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  return JSON.parse(cleaned);
}

/**
 * Clean and normalize field keys so they are valid lowercase snake_case.
 * @param {Array} fields
 * @param {string} templateText
 * @returns {{ fields: Array, template: string }}
 */
function normalizeKeys(fields, templateText) {
  let updatedTemplate = templateText;
  const keyMap = new Map();

  const normalizedFields = fields.map((f, idx) => {
    let rawKey = (f.key || f.label || `field_${idx + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!rawKey) rawKey = `field_${idx + 1}`;

    // Ensure uniqueness
    let uniqueKey = rawKey;
    let counter = 1;
    while (keyMap.has(uniqueKey)) {
      uniqueKey = `${rawKey}_${counter++}`;
    }
    keyMap.set(uniqueKey, true);

    if (f.key && f.key !== uniqueKey) {
      // Replace old key in template if needed
      const escapedOldKey = f.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\{\\{${escapedOldKey}\\}\\}`, 'g');
      updatedTemplate = updatedTemplate.replace(regex, `{{${uniqueKey}}}`);
    }

    return {
      key: uniqueKey,
      label: f.label || uniqueKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      type: ['text', 'textarea', 'number', 'date', 'select'].includes(f.type) ? f.type : 'text',
      group: f.group || 'general_details',
      required: Boolean(f.required),
      placeholder: f.placeholder || '',
      options: Array.isArray(f.options) ? f.options : [],
      detectedFrom: [
        'highlighted_part',
        'blank_space',
        'name_or_party',
        'date_or_time',
        'financial_amount',
        'address_or_location',
        'other_term',
      ].includes(f.detectedFrom)
        ? f.detectedFrom
        : 'blank_space',
      sampleValue: f.sampleValue || '',
      defaultValue: f.defaultValue !== undefined ? f.defaultValue : (f.sampleValue || ''),
    };
  });

  return { fields: normalizedFields, template: updatedTemplate };
}

/**
 * Analyze one or more uploaded format documents/pages with Gemini Vision.
 * Supports multiple pages/files to construct a single unified template.
 * @param {Array<{ filePath: string; originalName: string; mimeType?: string }> | { filePath: string; originalName: string; mimeType?: string }} inputFiles
 * @returns {Promise<Object>}
 */
export async function analyzeFormatDocument(inputFiles) {
  const files = Array.isArray(inputFiles) ? inputFiles : [inputFiles];

  if (!files || files.length === 0) {
    throw Object.assign(new Error('No format files provided for analysis.'), {
      statusCode: 400,
    });
  }

  const parts = [{ text: FORMAT_ANALYSIS_PROMPT }];

  for (let i = 0; i < files.length; i++) {
    const { filePath, originalName, mimeType } = files[i];
    const absolutePath = path.resolve(filePath);

    let buffer;
    try {
      buffer = await fs.readFile(absolutePath);
    } catch (err) {
      throw Object.assign(
        new Error(`Cannot read format file "${originalName}": ${err.message}`),
        { statusCode: 400 },
      );
    }

    const detectedMime = mimeType || mime.lookup(absolutePath) || 'application/pdf';
    const base64 = buffer.toString('base64');

    parts.push({
      inlineData: {
        mimeType: detectedMime,
        data: base64,
      },
    });

    parts.push({
      text: `[The above is Page/File #${i + 1} of ${files.length}: "${originalName}", MIME: ${detectedMime}]`,
    });
  }

  const client = getClient();
  const modelsToTry = [
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-flash-latest',
  ];
  let responseText = null;
  let lastError = null;

  for (const modelName of modelsToTry) {
    try {
      const model = client.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      });
      const result = await model.generateContent(parts);
      responseText = result.response.text();
      break;
    } catch (err) {
      lastError = err;
      console.warn(`[formatAnalyzer] Model ${modelName} failed: ${err.message}. Retrying next model...`);
      await new Promise((r) => setTimeout(r, 600));
    }
  }

  if (!responseText) {
    throw new Error(`[GoogleGenerativeAI] AI format analysis failed: ${lastError?.message || 'No response from model'}`);
  }

  let parsed;
  try {
    parsed = extractJSON(responseText);
  } catch {
    throw Object.assign(
      new Error('Failed to parse AI format analysis response as JSON.'),
      { statusCode: 502 },
    );
  }

  if (!parsed || typeof parsed !== 'object') {
    throw Object.assign(
      new Error('Invalid format analysis response received from AI.'),
      { statusCode: 502 },
    );
  }

  const { fields, template } = normalizeKeys(parsed.fields || [], parsed.template || '');

  const primaryName = files[0]?.originalName
    ? path.parse(files[0].originalName).name.replace(/[-_]/g, ' ')
    : 'Custom Format';

  // Resolve or synthesize expected document upload slots
  let expectedDocuments = Array.isArray(parsed.expectedDocuments) && parsed.expectedDocuments.length > 0
    ? parsed.expectedDocuments
    : [];

  if (expectedDocuments.length === 0) {
    const fieldKeys = fields.map((f) => f.key.toLowerCase());
    const hasLessor = fieldKeys.some((k) => k.includes('lessor') || k.includes('landlord') || k.includes('owner'));
    const hasLessee = fieldKeys.some((k) => k.includes('lessee') || k.includes('tenant') || k.includes('renter'));

    if (hasLessor && hasLessee) {
      expectedDocuments = [
        {
          slotId: 'lessor_doc',
          label: 'Lessor / Landlord ID Document (Owner)',
          party: 'landlord',
          description: 'Aadhaar or PAN Card of the Landlord/Owner',
          required: true,
        },
        {
          slotId: 'lessee_doc',
          label: 'Lessee / Tenant ID Document (Renter)',
          party: 'tenant',
          description: 'Aadhaar or PAN Card of the Tenant/Lessee',
          required: true,
        },
      ];
    } else {
      expectedDocuments = [
        {
          slotId: 'party_1_doc',
          label: 'Primary Party / Deponent Document',
          party: 'first_party',
          description: 'Aadhaar, PAN, or Identity Document',
          required: true,
        },
      ];
    }
  }

  // Resolve font and visual format styling
  const rawFont = (parsed.styling?.fontFamily || '').toLowerCase();
  const fontFamily = rawFont.includes('courier') || rawFont.includes('mono')
    ? 'courier'
    : rawFont.includes('helvetica') || rawFont.includes('sans') || rawFont.includes('arial')
    ? 'helvetica'
    : 'times';

  const styling = {
    fontFamily,
    fontSize: Number(parsed.styling?.fontSize) || 11,
    lineHeight: Number(parsed.styling?.lineHeight) || 1.35,
    alignment: parsed.styling?.alignment === 'left' ? 'left' : 'justify',
    hasStampPaperSpacing: Boolean(parsed.styling?.hasStampPaperSpacing),
  };

  const payload = {
    name: parsed.name || primaryName,
    jurisdiction: parsed.jurisdiction || 'India (General)',
    category: parsed.category || 'Custom Format',
    description: parsed.description || `Uploaded custom format (${files.length} page/file${files.length > 1 ? 's' : ''}).`,
    fields,
    template,
    expectedDocuments,
    styling,
  };

  const validation = validateFormatTemplate(payload);
  if (!validation.success) {
    console.warn('[formatAnalyzer] Minor validation warning:', validation.error.format());
  }

  return payload;
}
