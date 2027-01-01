/**
 * @fileoverview Document generation routes.
 * POST /api/documents/preview          — text preview of a filled template
 * POST /api/documents/generate/pdf     — download PDF
 * POST /api/documents/generate/docx    — download DOCX
 * GET  /api/documents/templates        — list available templates
 * GET  /api/documents/templates/:id    — get template details
 */

import { Router } from 'express';
import { z } from 'zod';
import {
  generateDocument,
  getTemplateFields,
  listTemplates,
} from '../services/templateEngine.js';
import { generatePDF, generateDOCX } from '../services/documentGen.js';

const router = Router();

// ─── Shared request schema for preview / generate ────────────────────────────

const documentRequestSchema = z.object({
  templateId: z.string().min(1, 'Template ID is required.'),
  formData: z.record(z.string(), z.any()).refine(
    (data) => Object.keys(data).length > 0,
    { message: 'Form data must contain at least one field.' },
  ),
});

// ─── POST /api/documents/preview ─────────────────────────────────────────────

/**
 * Generate a plain-text preview of the document with all placeholders filled.
 */
router.post('/preview', (req, res, next) => {
  try {
    const { templateId, formData } = documentRequestSchema.parse(req.body);
    const { text, plainText, html, metadata } = generateDocument(templateId, formData);

    return res.status(200).json({
      success: true,
      data: { text, plainText, html, metadata },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/documents/generate/pdf ────────────────────────────────────────

/**
 * Generate a PDF file and return it as a download.
 */
router.post('/generate/pdf', async (req, res, next) => {
  try {
    const { templateId, formData } = documentRequestSchema.parse(req.body);
    const { text, metadata } = generateDocument(templateId, formData);
    const pdfBuffer = await generatePDF(text, metadata);

    const fileName = `${metadata.templateName || 'document'}.pdf`
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', pdfBuffer.length);

    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/documents/generate/docx ──────────────────────────────────────

/**
 * Generate a DOCX file and return it as a download.
 */
router.post('/generate/docx', async (req, res, next) => {
  try {
    const { templateId, formData } = documentRequestSchema.parse(req.body);
    const { text, metadata } = generateDocument(templateId, formData);
    const docxBuffer = await generateDOCX(text, metadata);

    const fileName = `${metadata.templateName || 'document'}.docx`
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', docxBuffer.length);

    return res.send(docxBuffer);
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/documents/templates ────────────────────────────────────────────

/**
 * List all available templates with summary metadata.
 */
router.get('/templates', (_req, res) => {
  const templates = listTemplates();
  return res.status(200).json({
    success: true,
    data: { templates },
  });
});

// ─── GET /api/documents/templates/:id ────────────────────────────────────────

/**
 * Return the full field definitions for a specific template.
 */
router.get('/templates/:id', (req, res, next) => {
  try {
    const { id } = req.params;
    const template = getTemplateFields(id);

    return res.status(200).json({
      success: true,
      data: {
        template,
        fields: template.fields,
        ...template,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
