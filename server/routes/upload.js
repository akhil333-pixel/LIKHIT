/**
 * @fileoverview File upload routes.
 * POST /api/upload   — upload one or more documents
 * DELETE /api/upload/:fileId — delete a single uploaded file
 */

import { Router } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deleteFile } from '../utils/cleanup.js';
import upload from '../middleware/upload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');

const router = Router();

/**
 * POST /api/upload
 * Accept up to 10 files under the "documents" field name.
 * Returns metadata for each successfully uploaded file.
 */
router.post('/', upload.array('documents', 10), (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'No files were uploaded. Please select at least one file.',
    });
  }

  const uploaded = req.files.map((file) => ({
    id: path.parse(file.filename).name, // uuid without extension
    originalName: file.originalname,
    filename: file.filename,
    path: path.resolve(file.path),
    mimeType: file.mimetype,
    size: file.size,
  }));

  return res.status(200).json({
    success: true,
    data: {
      files: uploaded,
      count: uploaded.length,
    },
  });
});

/**
 * DELETE /api/upload/:fileId
 * Remove an uploaded file from disk.
 */
router.delete('/:fileId', async (req, res, next) => {
  try {
    const { fileId } = req.params;

    if (!fileId || fileId.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'File ID is required.',
      });
    }

    // Sanitise — only allow uuid-like filenames to prevent path traversal.
    if (!/^[\w-]+$/.test(fileId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid file ID format.',
      });
    }

    const uploadDir = path.resolve(serverRoot, process.env.UPLOAD_DIR || './uploads');

    // Try common extensions
    const extensions = ['.jpg', '.jpeg', '.png', '.pdf'];
    let deleted = false;

    for (const ext of extensions) {
      const filePath = path.join(uploadDir, `${fileId}${ext}`);
      const result = await deleteFile(filePath);
      if (result) {
        deleted = true;
        break;
      }
    }

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'File not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { fileId, message: 'File deleted successfully.' },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
