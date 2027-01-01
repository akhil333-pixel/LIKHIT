/**
 * @fileoverview File cleanup utilities for removing temporary uploaded files.
 * Provides both targeted file deletion and a scheduled sweep for stale files.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Delete a single file from disk.
 * Swallows ENOENT errors (file already gone).
 * @param {string} filePath - Absolute path to the file to delete.
 * @returns {Promise<boolean>} true if deleted, false otherwise.
 */
export async function deleteFile(filePath) {
  try {
    await fs.unlink(filePath);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return false; // already deleted
    }
    console.error(`[cleanup] Failed to delete file ${filePath}:`, err.message);
    return false;
  }
}

/**
 * Delete multiple files from disk.
 * @param {string[]} filePaths - Absolute paths to files.
 * @returns {Promise<{ deleted: string[], failed: string[] }>}
 */
export async function deleteFiles(filePaths) {
  const deleted = [];
  const failed = [];

  await Promise.allSettled(
    filePaths.map(async (fp) => {
      const ok = await deleteFile(fp);
      if (ok) {
        deleted.push(fp);
      } else {
        failed.push(fp);
      }
    }),
  );

  return { deleted, failed };
}

/**
 * Remove all files in the given directory that are older than `maxAgeMs`.
 * Does NOT recurse into subdirectories.
 * @param {string} dirPath - Directory to scan.
 * @param {number} maxAgeMs - Maximum file age in milliseconds.
 * @returns {Promise<number>} Number of files deleted.
 */
export async function cleanupStaleFiles(dirPath, maxAgeMs) {
  let deletedCount = 0;

  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const now = Date.now();

    await Promise.allSettled(
      entries
        .filter((entry) => entry.isFile())
        .map(async (entry) => {
          const filePath = path.join(dirPath, entry.name);
          try {
            const stat = await fs.stat(filePath);
            if (now - stat.mtimeMs > maxAgeMs) {
              await fs.unlink(filePath);
              deletedCount++;
            }
          } catch (err) {
            if (err.code !== 'ENOENT') {
              console.error(`[cleanup] Error processing ${filePath}:`, err.message);
            }
          }
        }),
    );
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`[cleanup] Error reading directory ${dirPath}:`, err.message);
    }
  }

  return deletedCount;
}

/** One hour in milliseconds. */
const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * Start a periodic cleanup timer that removes stale uploads.
 * Runs every hour by default.
 * @param {string} uploadDir - Uploads directory path.
 * @param {number} [maxAgeMs=ONE_HOUR_MS] - Max age before a file is considered stale.
 * @param {number} [intervalMs=ONE_HOUR_MS] - Interval between sweeps.
 * @returns {NodeJS.Timeout} Timer handle (can be used with clearInterval to stop).
 */
export function startScheduledCleanup(uploadDir, maxAgeMs = ONE_HOUR_MS, intervalMs = ONE_HOUR_MS) {
  console.log(
    `[cleanup] Scheduled cleanup started — sweeping "${uploadDir}" every ${intervalMs / 1000}s (max age: ${maxAgeMs / 1000}s)`,
  );

  const handle = setInterval(async () => {
    const count = await cleanupStaleFiles(uploadDir, maxAgeMs);
    if (count > 0) {
      console.log(`[cleanup] Removed ${count} stale file(s) from "${uploadDir}".`);
    }
  }, intervalMs);

  // Allow the Node process to exit even if the timer is still active.
  handle.unref();

  return handle;
}
