/**
 * @fileoverview Custom format management and analysis routes.
 * POST   /api/formats/analyze  — upload & analyze format document (PDF, JPG, PNG) with Gemini
 * POST   /api/formats          — save a format to the database
 * GET    /api/formats          — list all saved custom formats
 * GET    /api/formats/:id      — get a specific saved format
 * PUT    /api/formats/:id      — update a saved format
 * DELETE /api/formats/:id      — delete a saved format
 */

import { Router } from 'express';
import upload from '../middleware/upload.js';
import { analyzeFormatDocument } from '../services/formatAnalyzer.js';
import formatDb from '../db/formatDb.js';
import { validateFormatTemplate } from '../schemas/format.js';

const router = Router();

/**
 * POST /api/formats/analyze
 * Uploads one or more format documents (pages/files) and analyzes spaces, blank lines, highlighted portions, and variables.
 */
router.post('/analyze', upload.any(), async (req, res, next) => {
  try {
    const rawFiles = req.files || (req.file ? [req.file] : []);
    if (!rawFiles || rawFiles.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Please upload at least one format document file (PDF, JPG, or PNG).',
      });
    }

    const fileInfos = rawFiles.map((file) => ({
      filePath: file.path,
      originalName: file.originalname,
      mimeType: file.mimetype,
    }));

    const analysisResult = await analyzeFormatDocument(fileInfos);

    return res.status(200).json({
      success: true,
      data: analysisResult,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/formats
 * List all saved custom formats.
 */
router.get('/', (_req, res) => {
  const formats = formatDb.getAll();
  return res.status(200).json({
    success: true,
    data: {
      formats,
      count: formats.length,
    },
  });
});

/**
 * GET /api/formats/:id
 * Get a single custom format by ID.
 */
router.get('/:id', (req, res) => {
  const format = formatDb.getById(req.params.id);
  if (!format) {
    return res.status(404).json({
      success: false,
      error: `Format with ID "${req.params.id}" not found.`,
    });
  }

  return res.status(200).json({
    success: true,
    data: format,
  });
});

/**
 * POST /api/formats
 * Save a newly analyzed or custom format into the database.
 */
router.post('/', (req, res, next) => {
  try {
    const validation = validateFormatTemplate(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed.',
        details: validation.error.format(),
      });
    }

    const saved = formatDb.create(validation.data);

    return res.status(201).json({
      success: true,
      data: saved,
      message: 'Format saved to database successfully.',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/formats/:id
 * Update an existing custom format in the database.
 */
router.put('/:id', (req, res, next) => {
  try {
    const existing = formatDb.getById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: `Format with ID "${req.params.id}" not found.`,
      });
    }

    const validation = validateFormatTemplate({
      ...existing,
      ...req.body,
    });

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed.',
        details: validation.error.format(),
      });
    }

    const updated = formatDb.update(req.params.id, validation.data);

    return res.status(200).json({
      success: true,
      data: updated,
      message: 'Format updated successfully.',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/formats/:id
 * Delete a custom format from the database.
 */
router.delete('/:id', (req, res) => {
  const deleted = formatDb.delete(req.params.id);
  if (!deleted) {
    return res.status(404).json({
      success: false,
      error: `Format with ID "${req.params.id}" not found.`,
    });
  }

  return res.status(200).json({
    success: true,
    data: { id: req.params.id },
    message: 'Format deleted successfully from database.',
  });
});

export default router;
