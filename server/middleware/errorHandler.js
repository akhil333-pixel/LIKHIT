/**
 * @fileoverview Global Express error-handling middleware.
 * Normalises various error types (Multer, Zod, Gemini API, generic)
 * into a consistent JSON response shape.
 */

import multer from 'multer';
import { ZodError } from 'zod';

/**
 * Global error handler — must be registered AFTER all routes.
 * @param {Error} err
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 */
export default function errorHandler(err, _req, res, _next) {
  // ── Multer errors (file upload) ──────────────────────────────────────────
  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: 'File is too large. Please upload a smaller file.',
      LIMIT_FILE_COUNT: 'Too many files. Maximum 10 files allowed per upload.',
      LIMIT_UNEXPECTED_FILE: 'Unexpected file field name.',
      LIMIT_PART_COUNT: 'Too many parts in the request.',
      LIMIT_FIELD_KEY: 'Field name is too long.',
      LIMIT_FIELD_VALUE: 'Field value is too long.',
      LIMIT_FIELD_COUNT: 'Too many fields in the request.',
    };

    return res.status(400).json({
      success: false,
      error: messages[err.code] || `Upload error: ${err.message}`,
      code: err.code,
    });
  }

  // ── Custom file-filter rejection (thrown by our multer config) ──────────
  if (err.message && err.message.startsWith('INVALID_FILE_TYPE')) {
    return res.status(400).json({
      success: false,
      error: 'Invalid file type. Only JPG, JPEG, PNG, and PDF files are allowed.',
      code: 'INVALID_FILE_TYPE',
    });
  }

  // ── Zod validation errors ───────────────────────────────────────────────
  if (err instanceof ZodError) {
    const fieldErrors = err.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));

    return res.status(422).json({
      success: false,
      error: 'Validation failed.',
      code: 'VALIDATION_ERROR',
      details: fieldErrors,
    });
  }

  // ── Gemini API errors ──────────────────────────────────────────────────
  if (err.message && (err.message.includes('[GoogleGenerativeAI') || err.name === 'GoogleGenerativeAIError')) {
    let status = 502;
    let userMessage = 'AI service error. Please try again later.';

    if (err.message.includes('503') || err.message.toLowerCase().includes('high demand') || err.message.toLowerCase().includes('unavailable')) {
      status = 503;
      userMessage = 'AI model is experiencing temporary high demand (503). Please wait a few seconds and try again.';
    } else if (err.message.includes('429') || err.message.toLowerCase().includes('rate limit') || err.message.toLowerCase().includes('quota')) {
      status = 429;
      userMessage = 'AI service rate limit exceeded (429). Please wait a moment and try again.';
    } else if (err.message.includes('401') || err.message.includes('403')) {
      status = 500;
      userMessage = 'AI service authentication failed. Please verify your GEMINI_API_KEY in server/.env.';
    } else if (err.message.includes('SAFETY')) {
      status = 400;
      userMessage = 'The uploaded document was blocked by the AI safety filter. Please try a different document.';
    } else if (err.message.includes('404') || err.message.toLowerCase().includes('not found')) {
      status = 502;
      userMessage = 'Selected AI model is currently unavailable. Falling back to alternative models.';
    }

    console.error('[gemini]', err.message);

    return res.status(status).json({
      success: false,
      error: userMessage,
      code: 'GEMINI_API_ERROR',
      details: err.message,
    });
  }

  // ── Generic / unexpected errors ─────────────────────────────────────────
  const statusCode = err.statusCode || err.status || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  console.error('[error]', err.stack || err.message);

  return res.status(statusCode).json({
    success: false,
    error: isProduction ? 'Internal server error.' : err.message || 'Internal server error.',
    ...(isProduction ? {} : { stack: err.stack }),
  });
}
