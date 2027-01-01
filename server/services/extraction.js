/**
 * @fileoverview Gemini AI extraction service.
 * Reads uploaded identity/property documents, sends them to the
 * Gemini 2.0 Flash model, and returns structured extraction results.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'node:fs/promises';
import path from 'node:path';
import mime from 'mime-types';
import { validateExtractionResult } from '../schemas/extraction.js';

// ─── Gemini client initialisation ────────────────────────────────────────────

/** @type {GoogleGenerativeAI | null} */
let genAI = null;

/**
 * Lazily initialise the Gemini client so that the module can be imported
 * without immediately requiring the API key (useful for tests).
 * @returns {GoogleGenerativeAI}
 */
function getClient() {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      throw new Error(
        'GEMINI_API_KEY is not configured. Set it in the .env file.',
      );
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

// ─── Prompt ──────────────────────────────────────────────────────────────────

const EXTRACTION_PROMPT = `You are an expert Indian identity document analysis system. You will be given one or more images or PDFs of Indian identity documents (Aadhaar card, PAN card, Passport, Voter ID, Driving License, property documents, etc.).

For EACH document provided, extract the following information and return a JSON response.

CRITICAL RULES:
1. LANGUAGE RULE (MANDATORY):
   - All extracted text values (full_name, address, father_or_spouse_name, gender, etc.) MUST be returned in ENGLISH (Latin script).
   - Many Indian ID documents (like Aadhaar cards) contain text in both a regional Indian script (Hindi, Bengali, Tamil, etc.) and in English. Always extract the English text or English transliteration.
   - ONLY return values in a non-English language if the document is 100% written in that language with zero English text present.

2. ADDRESS & FATHER/SPOUSE SEPARATION RULE (MANDATORY):
   - In Indian documents (especially Aadhaar card back side), the address block frequently starts with "C/O: [Name]", "S/O: [Name]", "D/O: [Name]", "W/O: [Name]" (or Hindi "आत्मज: [नाम]", "पत्नी: [नाम]").
   - If "C/O", "S/O", "D/O", or "W/O" is present in or before the address:
     a) Extract that person's name as "father_or_spouse_name" (e.g. "Rajesh Kumar Kanth" or "Awadhesh Kumar").
     b) STRIP the "C/O: [Name]", "S/O: [Name]", etc. prefix completely OUT of the "address" field!
     c) The "address" field must start AFTER the father's/care-of name and only contain the physical location (e.g. "Kayseth Tola, Ward No. 28, Saharsa, Kahra, Bihar - 852201").
     d) NEVER leave the father's name or "C/O" prefix inside the "address" field.

3. Fields to extract for each document — each field must be an object with "value" (string or null) and "confidence" ("high", "medium", or "low"):
   - full_name: The person's full name in English.
   - address: The clean physical residential address in English (without C/O or S/O or father's name).
   - father_or_spouse_name: Father's name, spouse's name, or care-of person's name in English.
   - date_of_birth: In DD/MM/YYYY format if available.
   - id_number: The unique identifier (Aadhaar number, PAN number, passport number, etc.).
   - gender: Male, Female, or Other.

4. Do NOT assign a "role" (landlord/tenant) — always set role to null.
5. If a field is not present or unreadable, set its value to null.
6. Provide an overall confidence for the document: "high", "medium", or "low".
7. List any fields that are missing or could not be extracted in "missing_fields".
8. Include any warnings in "warnings".
9. Include the file index (0-based) in "source.file_index".

Respond ONLY with valid JSON matching this exact structure:

{
  "documents": [
    {
      "document_type": "aadhaar",
      "person": {
        "role": null,
        "data": {
          "full_name":            { "value": "...", "confidence": "high" },
          "address":              { "value": "...", "confidence": "medium" },
          "father_or_spouse_name":{ "value": "...", "confidence": "high" },
          "date_of_birth":        { "value": "...", "confidence": "high" },
          "id_number":            { "value": "...", "confidence": "high" },
          "gender":               { "value": "...", "confidence": "high" }
        }
      },
      "source": { "file_name": "original.jpg", "file_index": 0 },
      "confidence": "high",
      "missing_fields": [],
      "warnings": []
    }
  ]
}`;

// ─── Core extraction function ────────────────────────────────────────────────

/**
 * Extract structured information from one or more uploaded document files.
 * All files are sent in a single Gemini API call for cross-document analysis.
 *
 * @param {{ filePath: string; originalName: string }[]} files
 *   Array of objects describing the uploaded files.
 * @returns {Promise<import('../schemas/extraction.js').extractionResultSchema>}
 *   Validated extraction results.
 */
export async function extractFromDocuments(files) {
  if (!files || files.length === 0) {
    throw Object.assign(new Error('No files provided for extraction.'), {
      statusCode: 400,
    });
  }

  const client = getClient();

  // Build multi-part content: the text prompt + every file as inline data.
  const parts = [{ text: EXTRACTION_PROMPT }];

  for (let i = 0; i < files.length; i++) {
    const { filePath, originalName } = files[i];
    const absolutePath = path.resolve(filePath);

    // Read file into base64
    let buffer;
    try {
      buffer = await fs.readFile(absolutePath);
    } catch (err) {
      throw Object.assign(
        new Error(`Cannot read file "${originalName}": ${err.message}`),
        { statusCode: 400 },
      );
    }

    const mimeType = mime.lookup(absolutePath) || 'application/octet-stream';
    const base64 = buffer.toString('base64');

    parts.push({
      inlineData: {
        mimeType,
        data: base64,
      },
    });

    // Add a context marker so the model knows which file index this is.
    parts.push({
      text: `[The above is file index ${i}, original name "${originalName}"]`,
    });
  }

  let responseText;

  // Try primary model gemini-3.5-flash, fallback to gemini-3.5-flash-lite on demand spikes
  const modelsToTry = ['gemini-3.5-flash', 'gemini-3.5-flash-lite'];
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
      const response = result.response;
      responseText = response.text();
      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      const message = err.message || String(err);
      console.warn(`[extraction] Model ${modelName} call failed: ${message}. Retrying with next model...`);
    }
  }

  if (!responseText && lastError) {
    const message = lastError.message || String(lastError);
    if (
      message.includes('429') ||
      message.toLowerCase().includes('rate limit') ||
      message.toLowerCase().includes('quota')
    ) {
      throw Object.assign(
        new Error(`[GoogleGenerativeAI] Rate limit exceeded: ${message}`),
        { statusCode: 429 },
      );
    }
    throw new Error(`[GoogleGenerativeAI] ${message}`);
  }

  // Parse JSON — the model sometimes wraps output in ```json ... ```
  let parsed;
  try {
    parsed = extractJSON(responseText);
  } catch {
    throw Object.assign(
      new Error(
        'Failed to parse AI response as JSON. The model returned an invalid format.',
      ),
      { statusCode: 502 },
    );
  }

  // Deterministic post-processing: separate C/O, S/O, D/O, W/O from address
  if (parsed && Array.isArray(parsed.documents)) {
    parsed.documents.forEach((doc) => {
      cleanExtractedAddressAndGuardian(doc.person?.data);
    });
  }

  // Validate with Zod
  const validation = validateExtractionResult(parsed);
  if (!validation.success) {
    console.error(
      '[extraction] Zod validation failed:',
      JSON.stringify(validation.error.errors, null, 2),
    );
    // Attempt to salvage — wrap in { documents: [...] } if the model returned an array
    if (Array.isArray(parsed)) {
      const retry = validateExtractionResult({ documents: parsed });
      if (retry.success) {
        retry.data.documents.forEach((doc) => cleanExtractedAddressAndGuardian(doc.person?.data));
        return retry.data;
      }
    }
    throw Object.assign(
      new Error('AI response did not match the expected schema.'),
      { statusCode: 502 },
    );
  }

  return validation.data;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Clean guardian / parent name from address if present and ensure clean separation.
 * @param {object} personData
 */
function cleanExtractedAddressAndGuardian(personData) {
  if (!personData || typeof personData !== 'object') return;

  // Clean guardian / father name if present: strip S/O, C/O, etc.
  if (personData.father_or_spouse_name?.value && typeof personData.father_or_spouse_name.value === 'string') {
    personData.father_or_spouse_name.value = personData.father_or_spouse_name.value
      .replace(/^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o|care\s+of|son\s+of|daughter\s+of|wife\s+of|आत्मज|सुपुत्र|पुत्र|सुपुत्री|पुत्री|पत्नी)[:\s.-]+/i, '')
      .trim();
  }

  const addrVal = personData.address?.value;
  if (!addrVal || typeof addrVal !== 'string') return;

  let cleanAddr = addrVal.trim();

  // Regex to detect C/O, S/O, D/O, W/O, Care of, Son of at the start of address
  const prefixRegex = /^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o|care\s+of|son\s+of|daughter\s+of|wife\s+of|आत्मज|सुपुत्र|पुत्र|सुपुत्री|पुत्री|पत्नी)[:\s.-]+([^,;\n\r]+)[,;\n\r]\s*(.+)$/is;
  const match = cleanAddr.match(prefixRegex);
  if (match) {
    const extractedGuardian = match[1].trim();
    cleanAddr = match[2].trim();

    // If father_or_spouse_name was not present or empty, populate it with the extracted guardian
    if (!personData.father_or_spouse_name?.value || personData.father_or_spouse_name.value.length < 2) {
      personData.father_or_spouse_name = {
        value: extractedGuardian,
        confidence: 'high',
      };
    }
  }

  // Clean any remaining leading C/O, S/O markers ONLY when clearly separated by punctuation
  cleanAddr = cleanAddr
    .replace(/^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o|care\s+of|son\s+of|daughter\s+of|wife\s+of)[:\s.-]+([^,;\n\r]+)[,;\n\r]\s*/i, '')
    .replace(/^\s*(?:c\/?o|s\/?o|d\/?o|w\/?o)[:\s.-]+$/i, '')
    .trim();

  const gName = personData.father_or_spouse_name?.value;
  if (gName && cleanAddr.toLowerCase().startsWith(gName.toLowerCase())) {
    const remainder = cleanAddr.slice(gName.length).replace(/^[,;\s.-]+/, '').trim();
    if (remainder.length > 0) {
      cleanAddr = remainder;
    }
  }

  personData.address.value = cleanAddr;
}

/**
 * Extract JSON from a string that may contain markdown code fences.
 * @param {string} text
 * @returns {unknown}
 */
function extractJSON(text) {
  // Strip markdown code fences if present
  let cleaned = text.trim();

  // Match ```json ... ``` or ``` ... ```
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  return JSON.parse(cleaned);
}
