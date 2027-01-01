/**
 * @fileoverview PDF and DOCX generation service.
 * Converts completed legal document text into downloadable file buffers
 * using pdfmake (PDF) and the docx package (DOCX).
 * Supports headings, centered lines, bold/italic inline runs, tables,
 * two-column headers, and stamp paper top margins.
 */

import PdfPrinter from 'pdfmake';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  PageNumber,
  Footer,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
} from 'docx';
import { parseDocumentBlocks } from './templateEngine.js';

// ─── Shared helpers ──────────────────────────────────────────────────────────

/**
 * Sanitize characters unsupported by PDF standard 14 WinAnsiEncoding fonts.
 * Prevents tofu boxes / corrupted glyphs in Times-Roman, Helvetica, and Courier.
 * @param {string} text
 * @returns {string}
 */
function sanitizePdfText(text) {
  if (!text) return '';
  return String(text)
    .replace(/₹/g, 'Rs. ')
    .replace(/❖/g, '• ')
    .replace(/▪|▸|◆|◇/g, '• ')
    .replace(/ˢᵗ/g, 'st')
    .replace(/ⁿᵈ/g, 'nd')
    .replace(/ʳᵈ/g, 'rd')
    .replace(/ᵗʰ/g, 'th')
    .replace(/—/g, '--')
    .replace(/–/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

/**
 * Parse inline markdown (**bold**, *italic*) into typed segments.
 * @param {string} text
 * @returns {Array<{ text: string, bold?: boolean, italics?: boolean }>}
 */
function tokenizeInline(text) {
  if (!text) return [];
  const cleaned = String(text).replace(/<\/?(u|b|i|mark|span|p)[^>]*>/gi, '');
  const tokens = [];

  // Match **bold** first, then *italic*
  const regex = /\*\*([^*]+?)\*\*|(^|[\s(])\*([^*\s](?:[^*]*?[^*\s])?)\*(?=$|[\s.,;:)!?])/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: cleaned.slice(lastIndex, match.index) });
    }

    if (match[1] !== undefined) {
      tokens.push({ text: match[1], bold: true });
    } else if (match[3] !== undefined) {
      if (match[2]) tokens.push({ text: match[2] });
      tokens.push({ text: match[3], italics: true });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    tokens.push({ text: cleaned.slice(lastIndex) });
  }

  // Strip any leftover stray ** pairs
  return tokens
    .map((t) => ({ ...t, text: t.text.replace(/\*\*/g, '') }))
    .filter((t) => t.text.length > 0);
}

/**
 * Convert inline markdown text into pdfmake formatted text runs.
 * @param {string} text
 * @param {boolean} [forceBold=false]
 * @returns {Array|string}
 */
function parsePdfInline(text, forceBold = false) {
  const safe = sanitizePdfText(text);
  const tokens = tokenizeInline(safe);
  if (tokens.length === 0) return '';
  if (tokens.length === 1 && !tokens[0].bold && !tokens[0].italics && !forceBold) {
    return tokens[0].text;
  }
  return tokens.map((t) => ({
    text: t.text,
    ...(forceBold || t.bold ? { bold: true } : {}),
    ...(t.italics ? { italics: true } : {}),
  }));
}

// ═══════════════════════════════════════════════════════════════════════════════
// PDF GENERATION  (pdfmake with PdfPrinter for Node.js)
// ═══════════════════════════════════════════════════════════════════════════════

function getFontDescriptors() {
  return {
    Helvetica: {
      normal: 'Helvetica',
      bold: 'Helvetica-Bold',
      italics: 'Helvetica-Oblique',
      bolditalics: 'Helvetica-BoldOblique',
    },
    Times: {
      normal: 'Times-Roman',
      bold: 'Times-Bold',
      italics: 'Times-Italic',
      bolditalics: 'Times-BoldItalic',
    },
    Courier: {
      normal: 'Courier',
      bold: 'Courier-Bold',
      italics: 'Courier-Oblique',
      bolditalics: 'Courier-BoldOblique',
    },
  };
}

function buildPdfDefinition(blocks, metadata) {
  const styling = metadata.styling || {};
  const pdfFont = styling.fontFamily === 'courier'
    ? 'Courier'
    : styling.fontFamily === 'helvetica'
    ? 'Helvetica'
    : 'Times';

  const bodyFontSize = Number(styling.fontSize) || 11;
  const lineHeight = Number(styling.lineHeight) || 1.35;
  const alignment = styling.alignment === 'left' ? 'left' : 'justify';

  const content = [];

  // Preserve top clearance on page 1 when intended for e-stamp paper printing
  if (styling.hasStampPaperSpacing) {
    content.push({ text: ' ', margin: [0, 0, 0, 120] });
  }

  for (const block of blocks) {
    switch (block.type) {
      case 'blank':
        content.push({ text: ' ', margin: [0, 2, 0, 2] });
        break;

      case 'table': {
        const colCount = Math.max(
          block.headers?.length || 0,
          ...block.rows.map((r) => r.length),
          1
        );
        const body = [];

        if (block.hasHeader && block.headers.length > 0) {
          body.push(
            Array.from({ length: colCount }, (_, c) => ({
              text: parsePdfInline(block.headers[c] || '', true),
              fillColor: '#f3f4f6',
              bold: true,
              fontSize: Math.max(9, bodyFontSize - 1),
              margin: [4, 4, 4, 4],
            }))
          );
        }

        for (const row of block.rows) {
          body.push(
            Array.from({ length: colCount }, (_, c) => ({
              text: parsePdfInline(row[c] || '', !block.hasHeader && c === 0),
              fillColor: !block.hasHeader && c === 0 ? '#f9fafb' : undefined,
              fontSize: Math.max(9, bodyFontSize - 1),
              margin: [4, 3, 4, 3],
            }))
          );
        }

        const widths = !block.hasHeader && colCount === 2
          ? ['35%', '65%']
          : Array.from({ length: colCount }, () => '*');

        content.push({
          table: {
            headerRows: block.hasHeader ? 1 : 0,
            widths,
            body,
          },
          layout: {
            hLineWidth: () => 0.6,
            vLineWidth: () => 0.6,
            hLineColor: () => '#6b7280',
            vLineColor: () => '#6b7280',
          },
          margin: [0, 6, 0, 8],
        });
        break;
      }

      case 'two_column':
        content.push({
          columns: [
            { text: parsePdfInline(block.left), width: '*', fontSize: bodyFontSize },
            { text: parsePdfInline(block.right, true), width: 'auto', alignment: 'right', fontSize: bodyFontSize },
          ],
          margin: [0, 4, 0, 4],
        });
        break;

      case 'title':
        content.push({
          text: parsePdfInline(block.text, true),
          style: 'title',
          alignment: 'center',
          bold: true,
          fontSize: 14,
          margin: [0, 4, 0, 12],
        });
        break;

      case 'section_heading':
        content.push({
          text: parsePdfInline(block.text, true),
          alignment: block.centered ? 'center' : 'left',
          bold: true,
          fontSize: bodyFontSize,
          margin: [0, 10, 0, 4],
        });
        break;

      case 'centered':
        content.push({
          text: parsePdfInline(block.text, Boolean(block.bold)),
          alignment: 'center',
          fontSize: bodyFontSize,
          margin: [0, 4, 0, 4],
        });
        break;

      case 'lead_in':
        content.push({
          text: parsePdfInline(block.text, true),
          alignment: 'left',
          bold: true,
          fontSize: bodyFontSize,
          margin: [0, 10, 0, 5],
        });
        break;

      case 'clause_heading':
        content.push({
          text: parsePdfInline(block.text, true),
          style: 'heading',
          alignment: 'left',
          margin: [0, 10, 0, 3],
        });
        break;

      case 'numbered_clause':
        content.push({
          text: parsePdfInline(block.text),
          style: 'body',
          alignment,
          margin: [0, 3, 0, 3],
        });
        break;

      case 'sub_clause':
        content.push({
          text: parsePdfInline(block.text),
          style: 'subheading',
          alignment,
          margin: [20, 2, 0, 2],
        });
        break;

      case 'signature_columns':
        content.push({
          columns: [
            { text: parsePdfInline(block.left), width: '*' },
            { text: parsePdfInline(block.right, true), width: 'auto', alignment: 'right', bold: true },
          ],
          margin: [0, 6, 0, 4],
        });
        break;

      case 'signature_header':
      case 'party_sig_header':
        content.push({
          text: parsePdfInline(block.text, true),
          bold: true,
          fontSize: bodyFontSize,
          margin: [0, 12, 0, 4],
        });
        break;

      case 'signature_line':
        content.push({
          text: parsePdfInline(block.text),
          style: 'signatureLine',
          margin: [0, 2, 0, 2],
        });
        break;

      default:
        content.push({
          text: parsePdfInline(block.text),
          style: 'body',
          alignment,
          margin: [0, 2, 0, 4],
        });
        break;
    }
  }

  return {
    pageSize: 'A4',
    pageMargins: [54, 45, 54, 45],

    footer(currentPage, pageCount) {
      return {
        text: `Page ${currentPage} of ${pageCount}`,
        alignment: 'center',
        margin: [0, 16, 0, 0],
        fontSize: 8,
        color: '#888888',
        font: pdfFont,
      };
    },

    content,

    styles: {
      title: { font: pdfFont, fontSize: 14, bold: true, characterSpacing: 0.8 },
      heading: { font: pdfFont, fontSize: bodyFontSize, bold: true, lineHeight },
      subheading: { font: pdfFont, fontSize: bodyFontSize, lineHeight },
      body: { font: pdfFont, fontSize: bodyFontSize, lineHeight },
      signatureLine: { font: pdfFont, fontSize: bodyFontSize },
    },

    defaultStyle: { font: pdfFont, fontSize: bodyFontSize, lineHeight },

    info: {
      title: metadata.templateName || 'Legal Document',
      author: 'Likhit - Legal Document Automation',
      subject: metadata.templateName || 'Legal Document',
      creator: 'Likhit',
    },
  };
}

/**
 * Generate a PDF buffer from the completed document text.
 *
 * @param {string} documentText - Completed document text.
 * @param {{ templateName?: string, generatedAt?: string, styling?: object }} metadata
 * @returns {Promise<Buffer>}
 */
export async function generatePDF(documentText, metadata = {}) {
  const blocks = parseDocumentBlocks(documentText);
  const docDefinition = buildPdfDefinition(blocks, metadata);
  const printer = new PdfPrinter(getFontDescriptors());

  return new Promise((resolve, reject) => {
    try {
      const pdfDoc = printer.createPdfKitDocument(docDefinition);
      const chunks = [];
      pdfDoc.on('data', (chunk) => chunks.push(chunk));
      pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
      pdfDoc.on('error', (err) => reject(err));
      pdfDoc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// DOCX GENERATION  (docx npm package)
// ═══════════════════════════════════════════════════════════════════════════════

function createDocxRuns(text, font, size, extraProps = {}) {
  const tokens = tokenizeInline(text);
  if (tokens.length === 0) return [new TextRun({ text: '', font, size, ...extraProps })];

  return tokens.map(
    (t) =>
      new TextRun({
        text: t.text,
        font,
        size,
        ...extraProps,
        ...(t.bold ? { bold: true } : {}),
        ...(t.italics ? { italics: true } : {}),
      })
  );
}

const tableBorder = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: '6B7280',
};

const tableBorders = {
  top: tableBorder,
  bottom: tableBorder,
  left: tableBorder,
  right: tableBorder,
  insideHorizontal: tableBorder,
  insideVertical: tableBorder,
};

/**
 * Generate a DOCX buffer from the completed document text.
 *
 * @param {string} documentText - Completed document text.
 * @param {{ templateName?: string, generatedAt?: string, styling?: object }} metadata
 * @returns {Promise<Buffer>}
 */
export async function generateDOCX(documentText, metadata = {}) {
  const blocks = parseDocumentBlocks(documentText);
  const children = [];
  const styling = metadata.styling || {};
  const docxFont = styling.fontFamily === 'courier'
    ? 'Courier New'
    : styling.fontFamily === 'helvetica'
    ? 'Arial'
    : 'Times New Roman';
  const baseSize = Math.round((Number(styling.fontSize) || 11) * 2); // half-points
  const topMargin = styling.hasStampPaperSpacing ? 2880 : 1440; // 2 inches for stamp paper, else 1 inch
  const alignType = styling.alignment === 'left' ? AlignmentType.LEFT : AlignmentType.JUSTIFIED;

  for (const block of blocks) {
    switch (block.type) {
      case 'blank':
        children.push(
          new Paragraph({
            children: [],
            spacing: { before: 40, after: 40 },
          })
        );
        break;

      case 'table': {
        const colCount = Math.max(
          block.headers?.length || 0,
          ...block.rows.map((r) => r.length),
          1
        );
        const tableRows = [];

        if (block.hasHeader && block.headers.length > 0) {
          tableRows.push(
            new TableRow({
              tableHeader: true,
              children: Array.from({ length: colCount }, (_, c) =>
                new TableCell({
                  shading: { type: ShadingType.CLEAR, fill: 'F3F4F6' },
                  margins: { top: 80, bottom: 80, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      children: createDocxRuns(block.headers[c] || '', docxFont, Math.max(18, baseSize - 2), { bold: true }),
                    }),
                  ],
                })
              ),
            })
          );
        }

        for (const row of block.rows) {
          tableRows.push(
            new TableRow({
              children: Array.from({ length: colCount }, (_, c) => {
                const isKeyCol = !block.hasHeader && c === 0;
                return new TableCell({
                  shading: isKeyCol ? { type: ShadingType.CLEAR, fill: 'F9FAFB' } : undefined,
                  margins: { top: 60, bottom: 60, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      children: createDocxRuns(row[c] || '', docxFont, Math.max(18, baseSize - 2), isKeyCol ? { bold: true } : {}),
                    }),
                  ],
                });
              }),
            })
          );
        }

        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: tableBorders,
            rows: tableRows,
          })
        );
        children.push(new Paragraph({ children: [], spacing: { before: 40, after: 40 } }));
        break;
      }

      case 'two_column':
        children.push(
          new Paragraph({
            children: [
              ...createDocxRuns(block.left, docxFont, baseSize),
              new TextRun({ text: '\t\t', font: docxFont, size: baseSize }),
              ...createDocxRuns(block.right, docxFont, baseSize, { bold: true }),
            ],
            spacing: { before: 80, after: 80 },
          })
        );
        break;

      case 'title':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, Math.round(baseSize * 1.27), { bold: true }),
            alignment: AlignmentType.CENTER,
            spacing: { before: 160, after: 140 },
            heading: HeadingLevel.TITLE,
          })
        );
        break;

      case 'section_heading':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize, { bold: true }),
            alignment: block.centered ? AlignmentType.CENTER : AlignmentType.LEFT,
            spacing: { before: 180, after: 80 },
          })
        );
        break;

      case 'centered':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize, block.bold ? { bold: true } : {}),
            alignment: AlignmentType.CENTER,
            spacing: { before: 80, after: 80 },
          })
        );
        break;

      case 'lead_in':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize, { bold: true }),
            spacing: { before: 180, after: 100 },
          })
        );
        break;

      case 'clause_heading':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize, { bold: true }),
            spacing: { before: 160, after: 60 },
          })
        );
        break;

      case 'numbered_clause':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize),
            spacing: { before: 60, after: 60 },
            alignment: alignType,
          })
        );
        break;

      case 'sub_clause':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize),
            indent: { left: 720 }, // 0.5 inch
            spacing: { before: 40, after: 40 },
            alignment: alignType,
          })
        );
        break;

      case 'signature_columns':
        children.push(
          new Paragraph({
            children: [
              ...createDocxRuns(block.left, docxFont, baseSize),
              new TextRun({ text: '\t\t\t\t\t', font: docxFont, size: baseSize }),
              ...createDocxRuns(block.right, docxFont, baseSize, { bold: true }),
            ],
            spacing: { before: 80, after: 60 },
          })
        );
        break;

      case 'signature_header':
      case 'party_sig_header':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize, { bold: true }),
            spacing: { before: 200, after: 80 },
          })
        );
        break;

      case 'signature_line':
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize),
            spacing: { before: 40, after: 40 },
          })
        );
        break;

      default:
        children.push(
          new Paragraph({
            children: createDocxRuns(block.text, docxFont, baseSize),
            spacing: { before: 20, after: 40 },
            alignment: alignType,
          })
        );
        break;
    }
  }

  const doc = new Document({
    creator: 'Likhit - Legal Document Automation',
    title: metadata.templateName || 'Legal Document',
    description: metadata.templateName || 'Legal Document',
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: topMargin,
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: '999999',
                    font: docxFont,
                  }),
                ],
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return buffer;
}
