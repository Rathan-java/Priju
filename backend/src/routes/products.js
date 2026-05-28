const express = require('express');
const crypto = require('crypto');
const { pool } = require('../db');
const { requireAdmin } = require('../auth');
const { createUploadPar, deleteObject } = require('../oci');

const router = express.Router();

const MAX_PRODUCTS = Number(process.env.MAX_PRODUCTS || 50);
const PUBLIC_BASE = process.env.PUBLIC_IMAGE_BASE_URL || '';

function safeExtension(filename) {
  const m = String(filename || '').match(/\.([a-zA-Z0-9]{1,8})$/);
  if (!m) return 'bin';
  return m[1].toLowerCase();
}

// GET /api/products — public, latest first
router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, description, image_url, created_at
         FROM products
        ORDER BY created_at DESC
        LIMIT $1`,
      [MAX_PRODUCTS],
    );
    res.json({ products: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/upload-url — admin, returns a PAR for direct browser upload
router.post('/upload-url', requireAdmin, async (req, res, next) => {
  try {
    const { filename } = req.body || {};
    if (!filename || typeof filename !== 'string') {
      return res.status(400).json({ error: 'filename required' });
    }
    const ext = safeExtension(filename);
    const objectKey = `${Date.now()}-${crypto.randomUUID()}.${ext}`;

    const { uploadUrl, expiresAt } = await createUploadPar(objectKey);
    const publicUrl = `${PUBLIC_BASE}${encodeURIComponent(objectKey)}`;

    res.json({
      uploadUrl,
      publicUrl,
      objectKey,
      expiresAt,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/products — admin, inserts then enforces rolling-queue cap
router.post('/', requireAdmin, async (req, res, next) => {
  const { name, description, image_url, image_key } = req.body || {};
  if (!name || !image_url || !image_key) {
    return res.status(400).json({ error: 'name, image_url, image_key required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insert = await client.query(
      `INSERT INTO products (name, description, image_url, image_key)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, description, image_url, created_at`,
      [name, description || '', image_url, image_key],
    );

    // Find any rows past the cap (oldest first).
    const overflow = await client.query(
      `SELECT id, image_key
         FROM products
        ORDER BY created_at DESC
        OFFSET $1`,
      [MAX_PRODUCTS],
    );

    if (overflow.rows.length > 0) {
      const ids = overflow.rows.map((r) => r.id);
      await client.query(`DELETE FROM products WHERE id = ANY($1::uuid[])`, [ids]);
    }

    await client.query('COMMIT');

    // Delete overflowed objects AFTER commit. If this fails we orphan a file
    // but the DB stays consistent; we log and move on.
    for (const row of overflow.rows) {
      try {
        await deleteObject(row.image_key);
      } catch (err) {
        console.error('[cleanup] failed to delete object', row.image_key, err.message);
      }
    }

    res.status(201).json({ product: insert.rows[0], evicted: overflow.rows.length });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// DELETE /api/products/:id — admin
router.delete('/:id', requireAdmin, async (req, res, next) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      `DELETE FROM products WHERE id = $1 RETURNING image_key`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'not found' });
    }
    try {
      await deleteObject(rows[0].image_key);
    } catch (err) {
      console.error('[delete] failed to delete object', rows[0].image_key, err.message);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
