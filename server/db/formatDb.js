/**
 * @fileoverview Persistent database store for user-uploaded custom document formats/templates.
 * Stores templates in server/data/custom_templates.json with atomic writes.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'custom_templates.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

class FormatDatabase {
  constructor() {
    this.cache = null;
    this.init();
  }

  /**
   * Initialise the DB file with default or empty array if missing.
   */
  init() {
    try {
      if (!fs.existsSync(DB_FILE)) {
        fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf-8');
        this.cache = [];
      } else {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.cache = JSON.parse(raw);
      }
    } catch (err) {
      console.error('[FormatDatabase] Failed to initialise database:', err.message);
      this.cache = [];
    }
  }

  /**
   * Persist cache to disk atomically using a temporary file.
   */
  persist() {
    const tempFile = `${DB_FILE}.${Date.now()}.tmp`;
    try {
      fs.writeFileSync(tempFile, JSON.stringify(this.cache, null, 2), 'utf-8');
      fs.renameSync(tempFile, DB_FILE);
    } catch (err) {
      if (fs.existsSync(tempFile)) {
        try { fs.unlinkSync(tempFile); } catch {}
      }
      console.error('[FormatDatabase] Failed to persist database:', err.message);
      throw new Error(`Failed to save format database: ${err.message}`);
    }
  }

  /**
   * Get all custom templates.
   * @returns {Array}
   */
  getAll() {
    return [...this.cache].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  }

  /**
   * Find template by ID.
   * @param {string} id
   * @returns {Object|null}
   */
  getById(id) {
    if (!id) return null;
    return this.cache.find((t) => t.id === id) || null;
  }

  /**
   * Create and save a new custom format template.
   * @param {Object} data
   * @returns {Object}
   */
  create(data) {
    const slug = (data.name || 'custom-template')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);

    const id = `${slug || 'format'}-${uuidv4().slice(0, 8)}`;
    const now = new Date().toISOString();

    const newTemplate = {
      id,
      name: data.name || 'Custom Format Template',
      jurisdiction: data.jurisdiction || 'India (General)',
      category: data.category || 'Custom Format',
      description: data.description || 'Custom user-uploaded document format.',
      version: '1.0',
      isCustom: true,
      fields: Array.isArray(data.fields) ? data.fields : [],
      template: data.template || '',
      expectedDocuments: Array.isArray(data.expectedDocuments) ? data.expectedDocuments : [],
      styling: data.styling || {
        fontFamily: 'times',
        fontSize: 11,
        lineHeight: 1.35,
        alignment: 'justify',
        hasStampPaperSpacing: false,
      },
      createdAt: now,
      updatedAt: now,
    };

    this.cache.push(newTemplate);
    this.persist();
    return newTemplate;
  }

  /**
   * Update an existing custom format template.
   * @param {string} id
   * @param {Object} updates
   * @returns {Object|null}
   */
  update(id, updates) {
    const index = this.cache.findIndex((t) => t.id === id);
    if (index === -1) return null;

    const existing = this.cache[index];
    const updated = {
      ...existing,
      ...updates,
      id: existing.id, // prevent id change
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };

    this.cache[index] = updated;
    this.persist();
    return updated;
  }

  /**
   * Delete a custom format template by ID.
   * @param {string} id
   * @returns {boolean}
   */
  delete(id) {
    const index = this.cache.findIndex((t) => t.id === id);
    if (index === -1) return false;

    this.cache.splice(index, 1);
    this.persist();
    return true;
  }
}

export const formatDb = new FormatDatabase();
export default formatDb;
