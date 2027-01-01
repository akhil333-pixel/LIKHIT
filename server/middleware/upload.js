/**
 * @fileoverview Multer middleware configuration for file uploads.
 * Supports JPG, JPEG, PNG, and PDF files with configurable size limits.
 */

import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const resolvedUploadDir = path.resolve(serverRoot, process.env.UPLOAD_DIR || './uploads');

/** Allowed MIME types for upload. */
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

/** Allowed file extensions (lowercase, with dot). */
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.pdf']);

/**
 * Disk storage engine — stores files in the uploads directory
 * with unique filenames to prevent collisions.
 */
const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, resolvedUploadDir);
  },

  filename(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${uuidv4()}${ext}`;
    cb(null, uniqueName);
  },
});

/**
 * File filter — rejects files whose MIME type or extension is not
 * in the allow-list.
 * @param {import('express').Request} _req
 * @param {Express.Multer.File} file
 * @param {multer.FileFilterCallback} cb
 */
function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(new Error('INVALID_FILE_TYPE: Only JPG, JPEG, PNG, and PDF files are allowed.'));
  }
}

/** Maximum file size in bytes (read from env, default 10 MB). */
const maxFileSizeBytes =
  (parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 10) * 1024 * 1024;

/**
 * Configured multer instance.
 * Usage in routes:  upload.array('documents', 10)
 */
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxFileSizeBytes,
    files: 10,
  },
});

export default upload;
