/**
 * @fileoverview AI extraction routes.
 * POST /api/extract — extract structured data from uploaded documents using Gemini AI.
 */

import { Router } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { extractFromDocuments } from '../services/extraction.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const uploadDir = path.resolve(serverRoot, process.env.UPLOAD_DIR || './uploads');

const router = Router();

/** Request body schema for the extraction endpoint. */
const extractRequestSchema = z.object({
  files: z
    .array(
      z.object({
        id: z.string().min(1),
        path: z.string().min(1),
        originalName: z.string().optional(),
        type: z.string().optional().default('unknown'),
        slotId: z.string().nullable().optional(),
        assignedRole: z.string().nullable().optional(),
      }),
    )
    .min(1, 'At least one file is required.'),
  templateId: z.string().min(1, 'Template ID is required.'),
});

/**
 * POST /api/extract
 * Accepts file references and a templateId, runs Gemini extraction,
 * and returns structured results.
 */
router.post('/', async (req, res, next) => {
  try {
    // Validate request body
    const parsed = extractRequestSchema.parse(req.body);

    // Validate that every file path resides strictly inside the uploads directory
    const filesToExtract = parsed.files.map((f) => {
      const resolved = path.resolve(f.path);
      const rel = path.relative(uploadDir, resolved);
      if (rel.startsWith('..') || path.isAbsolute(rel)) {
        throw Object.assign(
          new Error('Invalid file path. Files must come from the uploads directory.'),
          { statusCode: 400 },
        );
      }
      return {
        filePath: resolved,
        originalName: f.originalName || f.id,
        slotId: f.slotId || null,
        assignedRole: f.assignedRole || null,
      };
    });

    const results = await extractFromDocuments(filesToExtract);

    return res.status(200).json({
      success: true,
      data: {
        templateId: parsed.templateId,
        extraction: results,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
