/**
 * @fileoverview Template mapping engine.
 * Resolves template placeholders with form data and returns
 * completed legal document text, clean plain text, and styled HTML.
 * Supports built-in templates and user-uploaded custom templates stored in the database.
 */

import rentalAgreementTemplate from '../templates/rental-agreement.js';
import formatDb from '../db/formatDb.js';

/** Registry of built-in templates keyed by id. */
const builtInTemplates = new Map();
builtInTemplates.set(rentalAgreementTemplate.id, rentalAgreementTemplate);

/**
 * Resolve a template by ID from built-in templates or custom database.
 * @param {string} templateId
 * @returns {object|null}
 */
export function resolveTemplate(templateId) {
  if (!templateId) return null;
  let tpl = null;
  if (builtInTemplates.has(templateId)) {
    tpl = builtInTemplates.get(templateId);
  } else {
    tpl = formatDb.getById(templateId);
  }
  if (!tpl) return null;

  // Ensure styling object is populated with sensible legal defaults if missing
  if (!tpl.styling) {
    const name = (tpl.name || '').toLowerCase();
    const isRentOrAffidavit =
      name.includes('rent') ||
      name.includes('lease') ||
      name.includes('affidavit') ||
      name.includes('deed') ||
      name.includes('tenan');
    tpl.styling = {
      fontFamily: 'times',
      fontSize: 11,
      lineHeight: 1.35,
      alignment: 'justify',
      hasStampPaperSpacing: isRentOrAffidavit,
    };
  }

  return tpl;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Strip markdown heading prefixes (#, ##, ###), [center]...[/center] tags,
 * and stray inline HTML tags from a line while reporting alignment/heading metadata.
 * @param {string} rawLine
 */
export function unwrapLineMarkers(rawLine) {
  let text = String(rawLine || '').trim();
  let headingLevel = 0;
  let centered = false;

  const hMatch = text.match(/^(#{1,3})\s+/);
  if (hMatch) {
    headingLevel = hMatch[1].length;
    text = text.slice(hMatch[0].length).trim();
  }

  if (/\[center\]/i.test(text) || /\[\/center\]/i.test(text)) {
    centered = true;
    text = text.replace(/\[center\]/gi, '').replace(/\[\/center\]/gi, '').trim();
  }

  // Strip stray inline HTML tags that AI might occasionally emit
  text = text.replace(/<\/?(u|b|i|mark|span|p)[^>]*>/gi, '');

  return { text, headingLevel, centered };
}

/**
 * Check whether a trimmed line is part of a markdown table.
 * @param {string} trimmed
 */
function isTableRowLine(trimmed) {
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.indexOf('|', 1) !== -1;
}

/**
 * Check whether a table row is a markdown separator row like |---|---|---|.
 * @param {string} trimmed
 */
function isTableSeparatorLine(trimmed) {
  if (!isTableRowLine(trimmed)) return false;
  const cells = trimmed
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

/**
 * Split a markdown table row into trimmed cell strings.
 * @param {string} trimmed
 */
function splitTableRow(trimmed) {
  return trimmed
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
}

/**
 * Render inline markdown (**bold**, *italic*) and [placeholder_key] badges to safe HTML.
 * Note: Call AFTER unwrapLineMarkers so [center] is never mistaken for a placeholder!
 * @param {string} text
 * @returns {string}
 */
function renderInlineHtml(text) {
  // 1. Escape HTML first
  let html = escapeHtml(text);

  // 2. Highlight **bold** spans (supports nested placeholders inside bold!)
  html = html.replace(/\*\*([^*]+?)\*\*/g, '<strong class="font-bold text-navy-950">$1</strong>');

  // 3. Highlight *italic* spans (only when closing * is preceded by non-space and not trailing footnote marker like "fee*")
  html = html.replace(/(^|[\s(])\*([^*\s](?:[^*]*?[^*\s])?)\*(?=$|[\s.,;:)!?])/g, '$1<em class="italic">$2</em>');

  // 4. Clean any stray unpaired double-asterisks left by malformed templates
  html = html.replace(/\*\*/g, '');

  // 5. Highlight unfilled [field_key] placeholders (excluding formatting keywords)
  html = html.replace(/\[([a-zA-Z0-9_]+)\]/g, (match, key) => {
    const lower = key.toLowerCase();
    if (lower === 'center' || lower === 'left' || lower === 'right' || lower === 'pagebreak') {
      return '';
    }
    return `<span class="highlight-field font-mono text-xs text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300" data-field="${key}">[${key}]</span>`;
  });

  return html;
}

/**
 * Check if a string is a plain ordinal or day number and convert (e.g. "1" -> "1st", "5" -> "5th").
 * @param {string} val
 * @returns {string}
 */
function toOrdinalDay(val) {
  const s = String(val).trim();
  if (!/^\d{1,2}$/.test(s)) return s;
  const n = parseInt(s, 10);
  if (n < 1 || n > 31) return s;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/**
 * Format ISO date string YYYY-MM-DD as DD/MM/YYYY for Indian legal documents.
 * Leaves other date strings (e.g. "09-Sep-2026" or "01/10/2026") untouched.
 * @param {string} val
 * @returns {string}
 */
function formatDisplayDate(val) {
  const s = String(val).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return s;
}

/**
 * Parse a document string into structured blocks: paragraphs, headings, tables, two-column lines, etc.
 * Shared conceptually with documentGen.js.
 * @param {string} text
 * @returns {Array<object>}
 */
export function parseDocumentBlocks(text) {
  const rawLines = String(text || '').split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < rawLines.length) {
    const rawLine = rawLines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      blocks.push({ type: 'blank' });
      i++;
      continue;
    }

    // Markdown table block (contiguous |...| lines)
    if (isTableRowLine(trimmed)) {
      const tableLines = [];
      while (i < rawLines.length && isTableRowLine(rawLines[i].trim())) {
        tableLines.push(rawLines[i].trim());
        i++;
      }

      if (tableLines.length >= 2 && isTableSeparatorLine(tableLines[1])) {
        const headers = splitTableRow(tableLines[0]);
        const rows = tableLines
          .slice(2)
          .filter((l) => !isTableSeparatorLine(l))
          .map(splitTableRow);
        blocks.push({ type: 'table', hasHeader: true, headers, rows });
      } else {
        const rows = tableLines
          .filter((l) => !isTableSeparatorLine(l))
          .map(splitTableRow);
        if (rows.length > 0) {
          blocks.push({ type: 'table', hasHeader: false, headers: [], rows });
        }
      }
      continue;
    }

    const { text: cleanText, headingLevel, centered } = unwrapLineMarkers(trimmed);
    if (!cleanText) {
      i++;
      continue;
    }

    const plainForCheck = cleanText
      .replace(/\*\*/g, '')
      .replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, '')
      .trim();

    // Tab-separated two-column header line (e.g. "Ref: 123\t\tDATE: 09-Sep-2026")
    if (rawLine.includes('\t')) {
      const cols = rawLine
        .split(/\t+/)
        .map((c) => unwrapLineMarkers(c).text)
        .filter(Boolean);
      if (cols.length >= 2) {
        blocks.push({ type: 'two_column', left: cols[0], right: cols.slice(1).join(' ') });
        i++;
        continue;
      }
    }

    // Markdown heading 1
    if (headingLevel === 1) {
      blocks.push({ type: 'title', text: cleanText, centered: true });
      i++;
      continue;
    }

    // Markdown heading 2 or 3
    if (headingLevel >= 2) {
      blocks.push({ type: 'section_heading', text: cleanText, centered });
      i++;
      continue;
    }

    // Explicit [center]...[/center] line
    if (centered) {
      blocks.push({ type: 'centered', text: cleanText });
      i++;
      continue;
    }

    // Centered single emphasis words (AND, BETWEEN)
    if (/^(AND|A\s*N\s*D|BETWEEN)$/i.test(plainForCheck)) {
      blocks.push({ type: 'centered', text: cleanText, bold: true });
      i++;
      continue;
    }

    // Lead-in witnesseth / execution lines
    if (
      /WITNESSETH|WITHNESSTH|NOW THIS|NOW THEREFORE|IN WITNESS WHEREOF/i.test(plainForCheck) &&
      plainForCheck === plainForCheck.toUpperCase()
    ) {
      blocks.push({ type: 'lead_in', text: cleanText });
      i++;
      continue;
    }

    // Document title near start of document
    if (
      i < 5 &&
      plainForCheck.length >= 4 &&
      plainForCheck === plainForCheck.toUpperCase() &&
      /^[A-Z /\\()\-–—&.,':;0-9]+$/.test(plainForCheck) &&
      !/^\d{1,2}\./.test(plainForCheck)
    ) {
      blocks.push({ type: 'title', text: cleanText, centered: true });
      i++;
      continue;
    }

    // Numbered clause heading vs numbered clause body sentence
    const numberedMatch = cleanText.match(/^(\d{1,2})\.\s+(.+)$/);
    if (numberedMatch) {
      const restPlain = numberedMatch[2].replace(/\*\*/g, '').trim();
      // Treat as bold clause heading if short uppercase (e.g. "1. DESCRIPTION OF PREMISES")
      const isUppercaseHeading =
        restPlain.length <= 70 &&
        restPlain === restPlain.toUpperCase() &&
        /[A-Z]/.test(restPlain);
      if (isUppercaseHeading) {
        blocks.push({ type: 'clause_heading', text: cleanText });
      } else {
        blocks.push({ type: 'numbered_clause', text: cleanText });
      }
      i++;
      continue;
    }

    // Two-column signature lines separated by 4+ spaces
    if (/\s{4,}/.test(cleanText) && /(OWNER|TENANT|LESSOR|LESSEE|WITNESS|DEPONENT)/i.test(cleanText)) {
      const parts = cleanText.split(/\s{4,}/).map((p) => p.trim()).filter(Boolean);
      blocks.push({ type: 'signature_columns', left: parts[0] || '', right: parts.slice(1).join(' ') });
      i++;
      continue;
    }

    // Signature section headers (WITNESSES:-, SIGNATURES:, LANDLORD / LESSOR, TENANT / LESSEE)
    if (/^(WITNESSES|SIGNATURES)[:\s-]*$/i.test(plainForCheck)) {
      blocks.push({ type: 'signature_header', text: cleanText });
      i++;
      continue;
    }

    if (/^(LANDLORD\s*\/\s*LESSOR|TENANT\s*\/\s*LESSEE|FIRST\s+PARTY|SECOND\s+PARTY|DEPONENT[:\s]*)$/i.test(plainForCheck)) {
      blocks.push({ type: 'party_sig_header', text: cleanText });
      i++;
      continue;
    }

    // Signature lines / labels
    if (/^[-_]{3,}/.test(cleanText) || /^(Name|Date|Signature|Address|Witness):\s*/i.test(plainForCheck)) {
      blocks.push({ type: 'signature_line', text: cleanText });
      i++;
      continue;
    }

    // Sub-clauses (a), (b), (i), (ii)
    if (/^\([a-z]\)\s/i.test(plainForCheck) || /^\([ivxlc]+\)\s/i.test(plainForCheck)) {
      blocks.push({ type: 'sub_clause', text: cleanText });
      i++;
      continue;
    }

    blocks.push({ type: 'paragraph', text: cleanText });
    i++;
  }

  return blocks;
}

/**
 * Convert plain text legal document to clean, semantic HTML.
 * @param {string} text
 * @param {object} [styling={}]
 * @returns {string}
 */
export function convertTextToHtml(text, styling = {}) {
  const blocks = parseDocumentBlocks(text);
  const htmlParts = [];

  const fontFamilyClass =
    styling.fontFamily === 'courier'
      ? 'font-mono'
      : styling.fontFamily === 'helvetica'
      ? 'font-sans'
      : 'font-serif';

  const textAlignClass = styling.alignment === 'left' ? 'text-left' : 'text-justify';

  if (styling.hasStampPaperSpacing) {
    htmlParts.push(
      `<div class="no-print mb-8 p-4 rounded-lg border-2 border-dashed border-amber-300 bg-amber-50/70 text-amber-900 text-center text-xs tracking-wider font-mono"><span class="font-bold uppercase block text-xs mb-1">Non-Judicial E-Stamp Paper Space Reserved</span>This top header margin is preserved for the government stamp paper imprint during final execution.</div>`
    );
    htmlParts.push(`<div class="hidden print:block h-[45mm]" aria-hidden="true"></div>`);
  }

  for (const block of blocks) {
    switch (block.type) {
      case 'blank':
        break;

      case 'table': {
        const colCount = Math.max(
          block.headers?.length || 0,
          ...block.rows.map((r) => r.length),
          1
        );
        let tableHtml = `<div class="my-4 overflow-x-auto"><table class="${fontFamilyClass} w-full border-collapse border border-gray-400 text-xs sm:text-sm">`;

        if (block.hasHeader && block.headers.length > 0) {
          tableHtml += '<thead><tr class="bg-gray-100">';
          for (let c = 0; c < colCount; c++) {
            const cell = block.headers[c] || '';
            tableHtml += `<th class="border border-gray-400 px-3 py-2 text-left font-bold text-navy-950">${renderInlineHtml(cell)}</th>`;
          }
          tableHtml += '</tr></thead>';
        }

        tableHtml += '<tbody>';
        for (const row of block.rows) {
          tableHtml += '<tr>';
          for (let c = 0; c < colCount; c++) {
            const cell = row[c] || '';
            const isKeyCol = !block.hasHeader && c === 0;
            tableHtml += `<td class="border border-gray-400 px-3 py-2 ${isKeyCol ? 'font-semibold bg-gray-50 w-1/3' : ''}">${renderInlineHtml(cell)}</td>`;
          }
          tableHtml += '</tr>';
        }
        tableHtml += '</tbody></table></div>';
        htmlParts.push(tableHtml);
        break;
      }

      case 'two_column':
        htmlParts.push(
          `<div class="${fontFamilyClass} flex flex-wrap justify-between items-baseline gap-2 my-3 text-sm"><span>${renderInlineHtml(block.left)}</span><span class="font-semibold">${renderInlineHtml(block.right)}</span></div>`
        );
        break;

      case 'title':
        htmlParts.push(
          `<h1 class="${fontFamilyClass} text-lg sm:text-xl font-bold text-center my-4 uppercase tracking-wider text-navy-950">${renderInlineHtml(block.text)}</h1>`
        );
        break;

      case 'section_heading':
        htmlParts.push(
          `<h2 class="${fontFamilyClass} text-sm sm:text-base font-bold mt-6 mb-2 ${block.centered ? 'text-center' : 'text-left'} text-navy-900 border-b border-gray-300 pb-1">${renderInlineHtml(block.text)}</h2>`
        );
        break;

      case 'centered':
        htmlParts.push(
          `<p class="${fontFamilyClass} text-center ${block.bold ? 'font-bold uppercase tracking-wider' : ''} my-2 text-sm text-navy-900">${renderInlineHtml(block.text)}</p>`
        );
        break;

      case 'lead_in':
        htmlParts.push(
          `<p class="${fontFamilyClass} font-bold text-left mt-5 mb-3 text-sm uppercase text-navy-900">${renderInlineHtml(block.text)}</p>`
        );
        break;

      case 'clause_heading':
        htmlParts.push(
          `<h2 class="${fontFamilyClass} text-sm sm:text-base font-bold mt-6 mb-2 text-navy-900 border-b border-gray-200 pb-1">${renderInlineHtml(block.text)}</h2>`
        );
        break;

      case 'numbered_clause':
        htmlParts.push(
          `<p class="${fontFamilyClass} mb-3 ${textAlignClass} text-sm leading-relaxed">${renderInlineHtml(block.text)}</p>`
        );
        break;

      case 'sub_clause':
        htmlParts.push(
          `<p class="${fontFamilyClass} ml-6 mb-2 ${textAlignClass} text-sm leading-relaxed">${renderInlineHtml(block.text)}</p>`
        );
        break;

      case 'signature_columns':
        htmlParts.push(
          `<div class="${fontFamilyClass} flex justify-between items-center my-4 text-sm"><span>${renderInlineHtml(block.left)}</span><span class="font-bold uppercase">${renderInlineHtml(block.right)}</span></div>`
        );
        break;

      case 'signature_header':
        htmlParts.push(
          `<div class="${fontFamilyClass} mt-6 pt-3 border-t-2 border-gray-800 font-bold text-sm text-left uppercase tracking-wider mb-3">${renderInlineHtml(block.text)}</div>`
        );
        break;

      case 'party_sig_header':
        htmlParts.push(
          `<div class="${fontFamilyClass} mt-6 mb-2 font-bold text-sm uppercase tracking-wide text-navy-950">${renderInlineHtml(block.text)}</div>`
        );
        break;

      case 'signature_line':
        htmlParts.push(
          `<div class="${fontFamilyClass} my-1.5 text-sm text-gray-800">${renderInlineHtml(block.text)}</div>`
        );
        break;

      default:
        htmlParts.push(
          `<p class="${fontFamilyClass} mb-3 ${textAlignClass} text-sm leading-relaxed">${renderInlineHtml(block.text)}</p>`
        );
        break;
    }
  }

  return htmlParts.join('\n');
}

/**
 * Strip markdown/layout tags from filled document text to produce crisp plain text for clipboard copy.
 * @param {string} text
 * @returns {string}
 */
export function toPlainText(text) {
  const blocks = parseDocumentBlocks(text);
  const out = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'blank':
        if (out.length > 0 && out[out.length - 1] !== '') out.push('');
        break;
      case 'table': {
        if (block.hasHeader && block.headers.length > 0) {
          out.push(block.headers.map((c) => c.replace(/\*\*/g, '')).join(' | '));
        }
        for (const row of block.rows) {
          out.push(row.map((c) => c.replace(/\*\*/g, '')).join(' | '));
        }
        break;
      }
      case 'two_column':
        out.push(`${block.left.replace(/\*\*/g, '')}    ${block.right.replace(/\*\*/g, '')}`);
        break;
      case 'signature_columns':
        out.push(`${block.left.replace(/\*\*/g, '')}    ${block.right.replace(/\*\*/g, '')}`);
        break;
      default:
        out.push(String(block.text || '').replace(/\*\*/g, ''));
        break;
    }
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Convert numeric amounts to Indian legal English words (e.g. 10000 -> "Ten Thousand Only").
 * @param {string|number} val
 * @returns {string}
 */
export function numberToLegalWords(val) {
  if (val === null || val === undefined || val === '') return '';
  const digitsOnly = String(val).replace(/[^0-9]/g, '');
  if (!digitsOnly) return '';
  const num = parseInt(digitsOnly, 10);
  if (isNaN(num)) return '';
  if (num === 0) return 'Zero Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
  ];

  function twoDigits(x) {
    if (x < 20) return ones[x];
    return tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
  }

  function threeDigits(x) {
    if (x >= 100) {
      return ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' and ' + twoDigits(x % 100) : '');
    }
    return twoDigits(x);
  }

  let result = '';
  let remainder = num;

  if (remainder >= 10000000) {
    result += threeDigits(Math.floor(remainder / 10000000)) + ' Crore ';
    remainder %= 10000000;
  }
  if (remainder >= 100000) {
    result += twoDigits(Math.floor(remainder / 100000)) + ' Lakh ';
    remainder %= 100000;
  }
  if (remainder >= 1000) {
    result += twoDigits(Math.floor(remainder / 1000)) + ' Thousand ';
    remainder %= 1000;
  }
  if (remainder > 0) {
    result += threeDigits(remainder);
  }

  const str = result.trim();
  return str ? `${str} Only` : '';
}

/**
 * Substitute {{key}} tokens in a single line without breaking surrounding **bold** spans.
 * If a token is already inside a **...** span, we insert the value cleanly without extra **.
 * If a token is outside any **...** span, we wrap populated values in **...** for emphasis.
 *
 * @param {string} line
 * @param {Record<string, any>} effectiveData
 * @param {Map<string, string>} fieldTypes
 * @param {Set<string>} fieldsUsed
 * @param {Set<string>} fieldsMissing
 * @returns {string}
 */
function substituteLineBoldAware(line, effectiveData, fieldTypes, fieldsUsed, fieldsMissing) {
  // Split line into alternating plain / **bold** segments
  const segments = line.split(/(\*\*.*?\*\*)/g);

  return segments
    .map((seg) => {
      const isBoldSpan = seg.startsWith('**') && seg.endsWith('**') && seg.length >= 4;
      const inner = isBoldSpan ? seg.slice(2, -2) : seg;

      const replaced = inner.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
        const rawVal = effectiveData[key];
        if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
          fieldsUsed.add(key);
          let strVal = String(rawVal).trim();

          if (fieldTypes.get(key) === 'date') {
            strVal = formatDisplayDate(strVal);
          } else if (key === 'payment_due_date') {
            strVal = toOrdinalDay(strVal);
          }

          return isBoldSpan ? strVal : `**${strVal}**`;
        }
        fieldsMissing.add(key);
        return `[${key}]`;
      });

      return isBoldSpan ? `**${replaced}**` : replaced;
    })
    .join('');
}

/**
 * Generate a completed document by replacing all {{PLACEHOLDER}} tokens
 * in the selected template with the supplied form data values.
 *
 * @param {string} templateId - ID of the template to use.
 * @param {Record<string, string>} formData - Key-value pairs for substitution.
 * @returns {{ text: string, plainText: string, html: string, metadata: object }}
 *   The filled document text, clean plain text, html, and metadata about the generation.
 */
export function generateDocument(templateId, formData = {}) {
  const tpl = resolveTemplate(templateId);
  if (!tpl) {
    throw Object.assign(
      new Error(`Template "${templateId}" not found.`),
      { statusCode: 404 },
    );
  }

  // Clone formData and automatically generate missing words fields from matching number fields
  const effectiveData = { ...formData };

  const amountPairs = [
    ['monthly_rent_amount', 'monthly_rent_words'],
    ['monthly_rent', 'monthly_rent_words'],
    ['security_deposit_amount', 'security_deposit_words'],
    ['security_deposit', 'security_deposit_words'],
    ['rent_amount', 'rent_words'],
  ];

  for (const [numKey, wordsKey] of amountPairs) {
    if (effectiveData[numKey] && (!effectiveData[wordsKey] || String(effectiveData[wordsKey]).trim() === '')) {
      const generated = numberToLegalWords(effectiveData[numKey]);
      if (generated) {
        effectiveData[wordsKey] = generated;
      }
    }
  }

  const fieldTypes = new Map();
  (tpl.fields || []).forEach((field) => {
    fieldTypes.set(field.key, field.type || 'text');

    if (field.key.endsWith('_words') || field.key.endsWith('_in_words')) {
      if (!effectiveData[field.key] || String(effectiveData[field.key]).trim() === '') {
        const baseKey = field.key.replace(/_in_words$|_words$/, '');
        const candidateKeys = [`${baseKey}_amount`, baseKey, `${baseKey}_num`, `${baseKey}_numeric`];
        for (const cKey of candidateKeys) {
          if (effectiveData[cKey]) {
            const gen = numberToLegalWords(effectiveData[cKey]);
            if (gen) {
              effectiveData[field.key] = gen;
              break;
            }
          }
        }
      }
    }
  });

  // Track which unique fields were populated vs left blank.
  const fieldsUsedSet = new Set();
  const fieldsMissingSet = new Set();

  let text = tpl.template
    .split(/\r?\n/)
    .map((line) =>
      substituteLineBoldAware(line, effectiveData, fieldTypes, fieldsUsedSet, fieldsMissingSet)
    )
    .join('\n');

  // Tidy non-numeric maintenance charges like "Rs. **Included in rent**/-" -> "**Included in rent**"
  if (
    effectiveData.maintenance_charges &&
    !/^[\d,\s.]+$/.test(String(effectiveData.maintenance_charges).trim())
  ) {
    text = text.replace(
      /Rs\.\s*\*\*([^*\n]+)\*\*\/-/g,
      '**$1**'
    );
  }

  const fieldsUsed = Array.from(fieldsUsedSet);
  const fieldsMissing = Array.from(fieldsMissingSet);

  const styling = tpl.styling || {
    fontFamily: 'times',
    fontSize: 11,
    lineHeight: 1.35,
    alignment: 'justify',
    hasStampPaperSpacing: false,
  };

  const html = convertTextToHtml(text, styling);
  const plainText = toPlainText(text);

  const metadata = {
    templateId: tpl.id,
    templateName: tpl.name,
    jurisdiction: tpl.jurisdiction,
    version: tpl.version || '1.0',
    isCustom: Boolean(tpl.isCustom),
    styling,
    expectedDocuments: tpl.expectedDocuments || [],
    generatedAt: new Date().toISOString(),
    fieldsUsed,
    fieldsMissing,
    totalFields: tpl.fields ? tpl.fields.length : 0,
    completionPercent: Math.round(
      (fieldsUsed.length / Math.max(1, fieldsUsed.length + fieldsMissing.length)) * 100,
    ),
  };

  return { text, plainText, html, metadata };
}

/**
 * Return the list of required fields (with metadata) for a template.
 *
 * @param {string} templateId
 * @returns {{ id: string, name: string, fields: object[] }}
 */
export function getTemplateFields(templateId) {
  const tpl = resolveTemplate(templateId);
  if (!tpl) {
    throw Object.assign(
      new Error(`Template "${templateId}" not found.`),
      { statusCode: 404 },
    );
  }

  return {
    id: tpl.id,
    name: tpl.name,
    jurisdiction: tpl.jurisdiction,
    version: tpl.version || '1.0',
    description: tpl.description || '',
    category: tpl.category || '',
    isCustom: Boolean(tpl.isCustom),
    styling: tpl.styling || {
      fontFamily: 'times',
      fontSize: 11,
      lineHeight: 1.35,
      alignment: 'justify',
      hasStampPaperSpacing: false,
    },
    expectedDocuments: tpl.expectedDocuments || [],
    fields: (tpl.fields || []).map((f) => ({
      key: f.key,
      label: f.label,
      type: f.type || 'text',
      required: Boolean(f.required),
      group: f.group || 'general_details',
      placeholder: f.placeholder || '',
      detectedFrom: f.detectedFrom || 'blank_space',
      sampleValue: f.sampleValue || '',
      defaultValue: f.defaultValue !== undefined ? f.defaultValue : (f.sampleValue || ''),
      ...(f.options ? { options: f.options } : {}),
    })),
  };
}

/**
 * List metadata for all registered templates (both built-in and user custom formats).
 * @returns {object[]}
 */
export function listTemplates() {
  const builtIn = Array.from(builtInTemplates.values()).map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    jurisdiction: tpl.jurisdiction,
    version: tpl.version,
    description: tpl.description,
    fieldCount: tpl.fields.length,
    isCustom: false,
    styling: tpl.styling || {
      fontFamily: 'times',
      fontSize: 11,
      lineHeight: 1.35,
      alignment: 'justify',
      hasStampPaperSpacing: true,
    },
    expectedDocuments: tpl.expectedDocuments || [],
  }));

  const custom = formatDb.getAll().map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    jurisdiction: tpl.jurisdiction,
    version: tpl.version || '1.0',
    description: tpl.description,
    category: tpl.category,
    fieldCount: (tpl.fields || []).length,
    isCustom: true,
    styling: tpl.styling || null,
    expectedDocuments: tpl.expectedDocuments || [],
    createdAt: tpl.createdAt,
    updatedAt: tpl.updatedAt,
  }));

  return [...builtIn, ...custom];
}
