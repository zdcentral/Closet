const express = require('express');
const multer = require('multer');
const Database = require('better-sqlite3');
const helmet = require('helmet');
const compression = require('compression');
const sharp = require('sharp');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;

const app = express();
app.disable('x-powered-by');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'closet.db'));
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    image_path TEXT NOT NULL,
    thumb_path TEXT DEFAULT NULL,
    seasons TEXT DEFAULT '[]',
    color TEXT DEFAULT '',
    warmth INTEGER DEFAULT 3,
    location TEXT DEFAULT 'Main Closet',
    offset_x REAL DEFAULT 25,
    offset_y REAL DEFAULT 20,
    width REAL DEFAULT 50,
    height REAL DEFAULT NULL,
    rotation REAL DEFAULT 0,
    z_index INTEGER DEFAULT 20,
    warp_points TEXT DEFAULT NULL,
    crop_top REAL DEFAULT 0,
    crop_bottom REAL DEFAULT 0,
    avatar_mask TEXT DEFAULT NULL,
    layer_mask TEXT DEFAULT NULL,
    split_config TEXT DEFAULT NULL,
    extra_categories TEXT DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS outfits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    item_ids TEXT NOT NULL,
    slots TEXT DEFAULT NULL,
    seasons TEXT DEFAULT '[]',
    tags TEXT DEFAULT '[]',
    notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS outfit_photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    outfit_id INTEGER DEFAULT NULL REFERENCES outfits(id) ON DELETE SET NULL,
    note TEXT DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS photo_items (
    photo_id INTEGER NOT NULL REFERENCES outfit_photos(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    UNIQUE(photo_id, item_id)
  );

  CREATE TABLE IF NOT EXISTS item_variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    image_path TEXT DEFAULT NULL,
    thumb_path TEXT DEFAULT NULL,
    offset_x REAL DEFAULT 25,
    offset_y REAL DEFAULT 20,
    width REAL DEFAULT 50,
    height REAL DEFAULT NULL,
    rotation REAL DEFAULT 0,
    z_index INTEGER DEFAULT 20,
    warp_points TEXT DEFAULT NULL,
    avatar_mask TEXT DEFAULT NULL,
    layer_mask TEXT DEFAULT NULL,
    split_config TEXT DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_items_created_at ON items(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_outfits_created_at ON outfits(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_outfit_photos_created_at ON outfit_photos(created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_outfit_photos_outfit_id ON outfit_photos(outfit_id);
  CREATE INDEX IF NOT EXISTS idx_outfit_photos_outfit_created ON outfit_photos(outfit_id, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_photo_items_item_id ON photo_items(item_id);
  CREATE INDEX IF NOT EXISTS idx_item_variants_item_id ON item_variants(item_id);
`);

// Safe migrations for existing databases
const existingCols = new Set(db.prepare('PRAGMA table_info(items)').all().map(c => c.name));
const itemMigrations = [
  ['thumb_path', 'TEXT DEFAULT NULL'],
  ['height', 'REAL DEFAULT NULL'],
  ['rotation', 'REAL DEFAULT 0'],
  ['warp_points', 'TEXT DEFAULT NULL'],
  ['crop_top', 'REAL DEFAULT 0'],
  ['crop_bottom', 'REAL DEFAULT 0'],
  ['avatar_mask', 'TEXT DEFAULT NULL'],
  ['layer_mask', 'TEXT DEFAULT NULL'],
  ['split_config', 'TEXT DEFAULT NULL'],
  ['extra_categories', 'TEXT DEFAULT NULL']
];
for (const [col, def] of itemMigrations) {
  if (!existingCols.has(col)) {
    db.exec(`ALTER TABLE items ADD COLUMN ${col} ${def}`);
  }
}

// One-time non-destructive backfill for extra_categories (runs only on rows where extra_categories IS NULL)
db.exec(`
  UPDATE items SET extra_categories = '["top"]'
  WHERE category = 'overshirt' AND extra_categories IS NULL;
  UPDATE items SET extra_categories = '[]'
  WHERE extra_categories IS NULL;
`);

const outfitCols = new Set(db.prepare('PRAGMA table_info(outfits)').all().map(c => c.name));
if (!outfitCols.has('tags')) {
  db.exec("ALTER TABLE outfits ADD COLUMN tags TEXT DEFAULT '[]'");
}
if (!outfitCols.has('slots')) {
  db.exec('ALTER TABLE outfits ADD COLUMN slots TEXT DEFAULT NULL');
}
if (!outfitCols.has('variant_map')) {
  db.exec("ALTER TABLE outfits ADD COLUMN variant_map TEXT DEFAULT '{}'");
}

// Precompiled prepared statements for fast request handling
const stmts = {
  healthCheck: db.prepare('SELECT 1 AS ok'),
  getSetting: db.prepare('SELECT value FROM settings WHERE key = ?'),
  upsertSetting: db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ),
  deleteSetting: db.prepare('DELETE FROM settings WHERE key = ?'),
  listItems: db.prepare('SELECT * FROM items ORDER BY created_at DESC, id DESC'),
  listItemSummaries: db.prepare('SELECT id, name, category, extra_categories, thumb_path, image_path FROM items ORDER BY created_at DESC, id DESC'),
  getItemById: db.prepare('SELECT * FROM items WHERE id = ?'),
  insertItem: db.prepare(`
    INSERT INTO items (
      name, category, extra_categories, image_path, thumb_path, seasons, color, warmth, location,
      offset_x, offset_y, width, height, rotation, z_index,
      warp_points, crop_top, crop_bottom, avatar_mask, layer_mask, split_config
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, NULL, 0, 0, NULL, NULL, NULL)
  `),
  updateItem: db.prepare(`
    UPDATE items
    SET name = ?, category = ?, extra_categories = ?, seasons = ?, color = ?, warmth = ?, location = ?
    WHERE id = ?
  `),
  updateItemClearSplit: db.prepare(`
    UPDATE items
    SET name = ?, category = ?, extra_categories = ?, seasons = ?, color = ?, warmth = ?, location = ?, split_config = NULL
    WHERE id = ?
  `),
  updateItemTransform: db.prepare(`
    UPDATE items
    SET offset_x = ?, offset_y = ?, width = ?, height = ?, rotation = ?, z_index = ?,
        warp_points = ?, crop_top = ?, crop_bottom = ?, avatar_mask = ?, layer_mask = ?, split_config = ?
    WHERE id = ?
  `),
  updateItemImageAfterCrop: db.prepare(`
    UPDATE items
    SET image_path = ?, thumb_path = ?, height = NULL
    WHERE id = ?
  `),
  deleteItem: db.prepare('DELETE FROM items WHERE id = ?'),
  listAllVariants: db.prepare('SELECT * FROM item_variants ORDER BY id ASC'),
  listVariantsByItem: db.prepare('SELECT * FROM item_variants WHERE item_id = ? ORDER BY id ASC'),
  getVariantById: db.prepare('SELECT * FROM item_variants WHERE id = ? AND item_id = ?'),
  insertVariant: db.prepare(`
    INSERT INTO item_variants (
      item_id, label, image_path, thumb_path,
      offset_x, offset_y, width, height, rotation, z_index,
      warp_points, avatar_mask, layer_mask, split_config
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),
  updateVariantMeta: db.prepare(`
    UPDATE item_variants
    SET label = ?, image_path = ?, thumb_path = ?
    WHERE id = ? AND item_id = ?
  `),
  updateVariantTransform: db.prepare(`
    UPDATE item_variants
    SET offset_x = ?, offset_y = ?, width = ?, height = ?, rotation = ?, z_index = ?,
        warp_points = ?, avatar_mask = ?, layer_mask = ?, split_config = ?
    WHERE id = ? AND item_id = ?
  `),
  clearItemVariantsSplit: db.prepare('UPDATE item_variants SET split_config = NULL WHERE item_id = ?'),
  deleteVariant: db.prepare('DELETE FROM item_variants WHERE id = ? AND item_id = ?'),
  listOutfits: db.prepare('SELECT * FROM outfits ORDER BY created_at DESC, id DESC'),
  getOutfitById: db.prepare('SELECT * FROM outfits WHERE id = ?'),
  insertOutfit: db.prepare(`
    INSERT INTO outfits (name, item_ids, slots, seasons, tags, notes, variant_map)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `),
  updateOutfit: db.prepare(`
    UPDATE outfits
    SET name = ?, item_ids = ?, slots = ?, tags = ?, notes = ?, variant_map = ?
    WHERE id = ?
  `),
  updateOutfitTags: db.prepare('UPDATE outfits SET tags = ? WHERE id = ?'),
  deleteOutfit: db.prepare('DELETE FROM outfits WHERE id = ?'),
  listPhotos: db.prepare(`
    SELECT p.*, o.name AS outfit_name
    FROM outfit_photos p
    LEFT JOIN outfits o ON o.id = p.outfit_id
    ORDER BY p.created_at DESC, p.id DESC
  `),
  listPhotosByOutfit: db.prepare(`
    SELECT p.*, o.name AS outfit_name
    FROM outfit_photos p
    LEFT JOIN outfits o ON o.id = p.outfit_id
    WHERE p.outfit_id = ?
    ORDER BY p.created_at DESC, p.id DESC
  `),
  listPhotosByItem: db.prepare(`
    SELECT p.*, o.name AS outfit_name
    FROM outfit_photos p
    INNER JOIN photo_items pi ON pi.photo_id = p.id
    LEFT JOIN outfits o ON o.id = p.outfit_id
    WHERE pi.item_id = ?
    ORDER BY p.created_at DESC, p.id DESC
  `),
  listPhotosByOutfitAndItem: db.prepare(`
    SELECT p.*, o.name AS outfit_name
    FROM outfit_photos p
    INNER JOIN photo_items pi ON pi.photo_id = p.id
    LEFT JOIN outfits o ON o.id = p.outfit_id
    WHERE p.outfit_id = ? AND pi.item_id = ?
    ORDER BY p.created_at DESC, p.id DESC
  `),
  getPhotoById: db.prepare(`
    SELECT p.*, o.name AS outfit_name
    FROM outfit_photos p
    LEFT JOIN outfits o ON o.id = p.outfit_id
    WHERE p.id = ?
  `),
  insertPhoto: db.prepare(`
    INSERT INTO outfit_photos (filename, outfit_id, note)
    VALUES (?, ?, ?)
  `),
  updatePhoto: db.prepare(`
    UPDATE outfit_photos
    SET outfit_id = ?, note = ?
    WHERE id = ?
  `),
  updatePhotoFilename: db.prepare(`
    UPDATE outfit_photos
    SET filename = ?
    WHERE id = ?
  `),
  deletePhoto: db.prepare('DELETE FROM outfit_photos WHERE id = ?'),
  listPhotoItemsByPhoto: db.prepare('SELECT item_id FROM photo_items WHERE photo_id = ? ORDER BY rowid ASC'),
  insertPhotoItem: db.prepare('INSERT OR IGNORE INTO photo_items (photo_id, item_id) VALUES (?, ?)'),
  deletePhotoItemsByPhoto: db.prepare('DELETE FROM photo_items WHERE photo_id = ?'),
  countPhotosByItem: db.prepare('SELECT item_id, COUNT(*) AS cnt FROM photo_items GROUP BY item_id'),
  countPhotosForItem: db.prepare('SELECT COUNT(*) AS cnt FROM photo_items WHERE item_id = ?'),
  listOutfitPhotoSummaries: db.prepare(`
    SELECT id, filename, outfit_id
    FROM outfit_photos
    WHERE outfit_id IS NOT NULL
    ORDER BY created_at DESC, id DESC
  `),
  listOutfitPhotoSummariesByOutfit: db.prepare(`
    SELECT id, filename
    FROM outfit_photos
    WHERE outfit_id = ?
    ORDER BY created_at DESC, id DESC
  `)
};

const CATEGORY_DEFAULTS = {
  shoes:     { offset_x: 32, offset_y: 80, width: 36, z_index: 10 },
  bottom:    { offset_x: 26, offset_y: 46, width: 48, z_index: 20 },
  dress:     { offset_x: 24, offset_y: 20, width: 52, z_index: 25 },
  top:       { offset_x: 24, offset_y: 20, width: 52, z_index: 30 },
  overshirt: { offset_x: 22, offset_y: 19, width: 55, z_index: 35 },
  outerwear: { offset_x: 21, offset_y: 18, width: 58, z_index: 40 },
  accessory: { offset_x: 37, offset_y: 8,  width: 26, z_index: 50 }
};

const ALLOWED_CATEGORIES = new Set(Object.keys(CATEGORY_DEFAULTS));
const CLOTHING_EXTRA_CATEGORIES = new Set(['top', 'overshirt', 'outerwear', 'bottom', 'dress']);
const ALLOWED_SEASONS = new Set(['Spring', 'Summer', 'Fall', 'Winter']);
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']);
const ALLOWED_IMAGE_FORMATS = new Set(['png', 'jpeg', 'webp', 'gif', 'avif']);

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_INPUT_PIXELS = 40_000_000;       // Guard against decompression bombs

// Server-side WebP conversion settings (applies to new uploads only)
const WEBP_GARMENT_QUALITY = 65;
const WEBP_AVATAR_QUALITY = 65;
const WEBP_PHOTO_QUALITY = 60;
const WEBP_THUMB_QUALITY = 60;
const WEBP_ALPHA_QUALITY = 95;
const MAX_GARMENT_DIM = 1400;
const MAX_AVATAR_DIM = 1600;
const MAX_PHOTO_DIM = 1400;
const MAX_THUMB_DIM = 400;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
    fields: 20,
    fieldSize: 16 * 1024
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !ALLOWED_IMAGE_MIMES.has(file.mimetype.toLowerCase())) {
      const err = new Error('Only PNG, JPEG, WebP, GIF, and AVIF images are allowed');
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  }
});

// Compute content hashes for frontend assets and any inline pre-paint script for strict CSP
const PUBLIC_DIR = path.join(__dirname, 'public');
function fileHash8(filePath) {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 8);
  } catch {
    return Date.now().toString(36);
  }
}

const STYLES_HASH = fileHash8(path.join(PUBLIC_DIR, 'styles.css'));
const APP_JS_HASH = fileHash8(path.join(PUBLIC_DIR, 'app.js'));
const LOGO_HASH = fileHash8(path.join(PUBLIC_DIR, 'logo.webp'));
const FAVICON_HASH = fileHash8(path.join(PUBLIC_DIR, 'favicon.png'));
const APPLE_TOUCH_HASH = fileHash8(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));
const INDEX_HTML = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8')
  .replace('/styles.css', `/styles.css?v=${STYLES_HASH}`)
  .replace('/app.js', `/app.js?v=${APP_JS_HASH}`)
  .replace('/logo.webp', `/logo.webp?v=${LOGO_HASH}`)
  .replace('/favicon.png', `/favicon.png?v=${FAVICON_HASH}`)
  .replace('/apple-touch-icon.png', `/apple-touch-icon.png?v=${APPLE_TOUCH_HASH}`);

const INLINE_SCRIPT_HASHES = [];
for (const match of INDEX_HTML.matchAll(/<script(?![^>]*\bsrc\b)[^>]*>([\s\S]*?)<\/script>/gi)) {
  const body = match[1];
  if (body) {
    const hash = crypto.createHash('sha256').update(body, 'utf8').digest('base64');
    INLINE_SCRIPT_HASHES.push(`'sha256-${hash}'`);
  }
}

// Security headers (strict CSP with SHA-256 hash only for pre-paint theme script; no unsafe-inline)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", ...INLINE_SCRIPT_HASHES],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: null
    }
  },
  hsts: false,
  crossOriginEmbedderPolicy: false
}));

// Gzip/deflate compression for HTML, CSS, JS, and API JSON
app.use(compression());

app.use(express.json({ limit: '512kb' }));

// Cross-site request (CSRF) guard for state-changing API calls + no-store for API GET reads
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    return next();
  }

  const secFetchSite = req.get('sec-fetch-site');
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return res.status(403).json({ error: 'Cross-site requests are not allowed' });
  }

  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim().toLowerCase();
  const origin = req.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (!expectedHost || originHost !== expectedHost) {
        return res.status(403).json({ error: 'Invalid request origin' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid request origin' });
    }
  } else {
    const referer = req.get('referer');
    if (referer) {
      try {
        const refererHost = new URL(referer).host.toLowerCase();
        if (!expectedHost || refererHost !== expectedHost) {
          return res.status(403).json({ error: 'Invalid request referer' });
        }
      } catch {
        return res.status(403).json({ error: 'Invalid request referer' });
      }
    }
  }

  next();
});

// Serve uploads with strict sandboxing + immutable caching (UUID filenames never mutate)
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    next();
  },
  express.static(UPLOADS_DIR, {
    maxAge: '1y',
    immutable: true,
    dotfiles: 'deny',
    index: false
  })
);

app.get(['/', '/index.html'], (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(INDEX_HTML);
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.sendFile(path.join(PUBLIC_DIR, 'sw.js'));
});

app.get('/manifest.webmanifest', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.sendFile(path.join(PUBLIC_DIR, 'manifest.webmanifest'));
});

// Serve static frontend assets with sensible cache headers
app.use(
  express.static(PUBLIC_DIR, {
    dotfiles: 'deny',
    etag: true,
    index: false,
    setHeaders(res, filePath) {
      const hasVersion = Boolean(res.req && res.req.query && typeof res.req.query.v === 'string' && res.req.query.v.length > 0);
      if (hasVersion && !filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (filePath.endsWith('.html') || filePath.endsWith('.css') || filePath.endsWith('.js')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
  })
);

// Helpers
function safeJsonParse(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function parsePositiveId(raw) {
  if (!/^\d+$/.test(String(raw))) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function isFiniteInRange(val, min, max) {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function sanitizeString(val, maxLen, fallback = '') {
  if (val === undefined || val === null) return fallback;
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function parseSeasons(raw) {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list)) return null;
  const unique = [];
  for (const entry of list) {
    if (typeof entry !== 'string' || !ALLOWED_SEASONS.has(entry)) continue;
    if (!unique.includes(entry)) unique.push(entry);
  }
  return unique;
}

function parseExtraCategories(raw, primaryCategory) {
  // Shoes and accessories stay strictly exclusive (no cross-category extra_categories)
  if (!CLOTHING_EXTRA_CATEGORIES.has(primaryCategory)) {
    return [];
  }
  if (raw === undefined || raw === null || raw === '') {
    return [];
  }
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list)) return null;
  const unique = [];
  for (const entry of list) {
    if (typeof entry !== 'string') continue;
    const clean = entry.trim();
    if (!CLOTHING_EXTRA_CATEGORIES.has(clean)) continue;
    if (clean === primaryCategory) continue;
    if (!unique.includes(clean)) unique.push(clean);
  }
  return unique;
}

function parseWarmth(raw) {
  if (raw === undefined || raw === null || raw === '') return 3;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.max(1, Math.min(5, Math.round(n)));
}

function parseTags(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 25) return null;
  const seen = new Set();
  const tags = [];
  for (const t of raw) {
    if (typeof t !== 'string') return null;
    const clean = t.trim().slice(0, 40);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(clean);
    }
  }
  return tags;
}

function parseItemIds(raw) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 100) return null;
  const ids = [];
  for (const entry of raw) {
    const id = parsePositiveId(entry);
    if (!id) return null;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids.length ? ids : null;
}

function parseOptionalSlotId(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const id = parsePositiveId(raw);
  return id || undefined;
}

function parseOutfitSlots(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return undefined;

  const shoes = parseOptionalSlotId(raw.shoes);
  const bottom = parseOptionalSlotId(raw.bottom);
  const top = parseOptionalSlotId(raw.top);
  const overshirt = parseOptionalSlotId(raw.overshirt);
  const outerwear = parseOptionalSlotId(raw.outerwear);

  if (
    shoes === undefined ||
    bottom === undefined ||
    top === undefined ||
    overshirt === undefined ||
    outerwear === undefined
  ) {
    return undefined;
  }

  let rawAccessories = raw.accessory_ids;
  if (rawAccessories === undefined && raw.accessory_id !== undefined) {
    rawAccessories = raw.accessory_id ? [raw.accessory_id] : [];
  }
  if (rawAccessories === undefined || rawAccessories === null) {
    rawAccessories = [];
  }
  if (!Array.isArray(rawAccessories) || rawAccessories.length > 50) {
    return undefined;
  }

  const accessory_ids = [];
  for (const entry of rawAccessories) {
    if (entry === null || entry === undefined || entry === '') continue;
    const id = parsePositiveId(entry);
    if (!id) return undefined;
    if (!accessory_ids.includes(id)) accessory_ids.push(id);
  }

  // Enforce mutually exclusive "OR" placement across all clothing slots
  const seenClothing = new Set();
  const claim = (id) => {
    if (!id || seenClothing.has(id)) return null;
    seenClothing.add(id);
    return id;
  };
  const cleanTop = claim(top);
  const cleanOuterwear = claim(outerwear);
  const cleanOvershirt = claim(overshirt);
  const cleanBottom = claim(bottom);
  const cleanShoes = claim(shoes);

  return {
    shoes: cleanShoes,
    bottom: cleanBottom,
    top: cleanTop,
    overshirt: cleanOvershirt,
    outerwear: cleanOuterwear,
    accessory_ids
  };
}

function flattenSlotsToItemIds(slots) {
  const ids = [];
  const pushUnique = (id) => {
    if (id && !ids.includes(id)) ids.push(id);
  };
  pushUnique(slots.shoes);
  pushUnique(slots.bottom);
  pushUnique(slots.top);
  pushUnique(slots.overshirt);
  pushUnique(slots.outerwear);
  for (const id of slots.accessory_ids || []) {
    pushUnique(id);
  }
  return ids;
}

function deriveSlotsFromItemIds(itemIds, itemsMap) {
  const slots = {
    shoes: null,
    bottom: null,
    top: null,
    overshirt: null,
    outerwear: null,
    accessory_ids: []
  };

  for (const id of itemIds || []) {
    const item = itemsMap ? itemsMap.get(id) : null;
    if (!item) continue;
    if (item.category === 'shoes' && !slots.shoes) {
      slots.shoes = id;
    } else if (item.category === 'bottom' && !slots.bottom) {
      slots.bottom = id;
    } else if (item.category === 'overshirt') {
      if (!slots.overshirt) slots.overshirt = id;
      else if (!slots.top && slots.overshirt !== id) slots.top = id;
    } else if (item.category === 'dress') {
      if (!slots.top) slots.top = id;
    } else if (item.category === 'top') {
      if (!slots.top) slots.top = id;
      else if (!slots.overshirt && slots.top !== id) slots.overshirt = id;
    } else if (item.category === 'outerwear') {
      if (!slots.outerwear) {
        slots.outerwear = id;
      } else if (!slots.overshirt && slots.outerwear !== id) {
        slots.overshirt = slots.outerwear;
        slots.outerwear = id;
      }
    } else if (item.category === 'accessory') {
      if (!slots.accessory_ids.includes(id)) slots.accessory_ids.push(id);
    }
  }
  return slots;
}

function validateWarpPoints(raw) {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw) || raw.length < 4 || raw.length > 100) return undefined;
  const side = Math.round(Math.sqrt(raw.length));
  if (side * side !== raw.length || side < 2) return undefined;
  const clean = [];
  for (const pt of raw) {
    if (!pt || typeof pt !== 'object') return undefined;
    const x = Number(pt.x);
    const y = Number(pt.y);
    if (!isFiniteInRange(x, -5, 5) || !isFiniteInRange(y, -5, 5)) return undefined;
    clean.push({ x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) });
  }
  return clean;
}

function validateMaskStrokes(raw) {
  if (raw === null || raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 300) return undefined;
  const clean = [];
  for (const stroke of raw) {
    if (!stroke || typeof stroke !== 'object' || !Array.isArray(stroke.pts)) return undefined;
    if (stroke.pts.length === 0 || stroke.pts.length > 2000) return undefined;
    const r = Number(stroke.r ?? 3.5);
    if (!isFiniteInRange(r, 0.5, 30)) return undefined;
    const pts = [];
    for (const pt of stroke.pts) {
      if (!pt || typeof pt !== 'object') return undefined;
      const x = Number(pt.x);
      const y = Number(pt.y);
      if (!isFiniteInRange(x, -50, 150) || !isFiniteInRange(y, -50, 150)) return undefined;
      pts.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
    }
    clean.push({ r: Number(r.toFixed(2)), mirror: Boolean(stroke.mirror), pts });
  }
  return clean;
}

function validateSplitPiece(piece) {
  if (!piece || typeof piece !== 'object') return null;
  const offset_x = Number(piece.offset_x);
  const offset_y = Number(piece.offset_y);
  const width = Number(piece.width);
  const height = Number(piece.height);
  const rotation = Number(piece.rotation ?? 0);
  if (
    !isFiniteInRange(offset_x, -200, 300) ||
    !isFiniteInRange(offset_y, -200, 300) ||
    !isFiniteInRange(width, 1, 300) ||
    !isFiniteInRange(height, 1, 300) ||
    !isFiniteInRange(rotation, -360, 360)
  ) {
    return null;
  }
  return {
    offset_x: Number(offset_x.toFixed(2)),
    offset_y: Number(offset_y.toFixed(2)),
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
    rotation: Number(rotation.toFixed(1))
  };
}

function validateSplitConfig(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object') return undefined;
  if (raw.mode !== 'split' && raw.mode !== 'mirror') return undefined;
  const splitX = Number(raw.splitX ?? 0.5);
  if (!isFiniteInRange(splitX, 0.1, 0.9)) return undefined;
  const left = validateSplitPiece(raw.left);
  const right = validateSplitPiece(raw.right);
  if (!left || !right) return undefined;
  return {
    mode: raw.mode,
    splitX: Number(splitX.toFixed(3)),
    left,
    right
  };
}

function parseCropInput(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return undefined;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
  const x = Number(obj.x);
  const y = Number(obj.y);
  const w = Number(obj.w);
  const h = Number(obj.h);
  if (
    !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) ||
    x < 0 || x >= 1 || y < 0 || y >= 1 || w <= 0 || h <= 0 ||
    x + w > 1.005 || y + h > 1.005
  ) {
    return undefined;
  }
  const clampedW = Math.min(w, 1 - x);
  const clampedH = Math.min(h, 1 - y);
  if (clampedW <= 0 || clampedH <= 0) return undefined;
  if (x < 0.0005 && y < 0.0005 && clampedW > 0.9995 && clampedH > 0.9995) {
    return null;
  }
  return { x, y, w: clampedW, h: clampedH };
}

async function processAndSaveImage(
  buffer,
  prefix,
  {
    maxDim = MAX_GARMENT_DIM,
    quality = WEBP_GARMENT_QUALITY,
    alphaQuality = WEBP_ALPHA_QUALITY,
    preserveAlpha = true,
    makeThumb = false,
    thumbMaxDim = MAX_THUMB_DIM,
    thumbQuality = WEBP_THUMB_QUALITY,
    crop = null
  } = {}
) {
  let metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    const err = new Error('Invalid or unsupported image file');
    err.status = 400;
    throw err;
  }

  if (!metadata.format || !ALLOWED_IMAGE_FORMATS.has(metadata.format.toLowerCase())) {
    const err = new Error('Unsupported image format. Please upload PNG, JPEG, WebP, GIF, or AVIF.');
    err.status = 400;
    throw err;
  }

  const id = crypto.randomUUID();
  const fullFilename = `${prefix}-${id}.webp`;
  const fullDest = path.join(UPLOADS_DIR, fullFilename);

  let pipeline;
  if (crop) {
    try {
      // Materialize EXIF rotation first when orientation metadata is present so extract() operates on visual axes
      let sourceInput = buffer;
      let orientedW = metadata.width || 0;
      let orientedH = metadata.height || 0;
      if (metadata.orientation && metadata.orientation > 1) {
        const rotated = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS })
          .rotate()
          .toBuffer({ resolveWithObject: true });
        sourceInput = rotated.data;
        orientedW = rotated.info.width;
        orientedH = rotated.info.height;
      }
      if (!orientedW || !orientedH) {
        const badImg = new Error('Invalid image dimensions for cropping');
        badImg.status = 400;
        throw badImg;
      }
      const left = Math.max(0, Math.min(orientedW - 1, Math.round(crop.x * orientedW)));
      const top = Math.max(0, Math.min(orientedH - 1, Math.round(crop.y * orientedH)));
      const width = Math.max(1, Math.min(orientedW - left, Math.round(crop.w * orientedW)));
      const height = Math.max(1, Math.min(orientedH - top, Math.round(crop.h * orientedH)));
      pipeline = sharp(sourceInput, { limitInputPixels: MAX_INPUT_PIXELS })
        .rotate()
        .extract({ left, top, width, height });
    } catch (err) {
      if (!err.status) {
        const badCrop = new Error('Failed to crop image');
        badCrop.status = 400;
        throw badCrop;
      }
      throw err;
    }
  } else {
    pipeline = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();
  }

  const fullWebpOptions = preserveAlpha
    ? { quality, alphaQuality, effort: 4 }
    : { quality, effort: 4 };

  try {
    await pipeline
      .clone()
      .resize({
        width: maxDim,
        height: maxDim,
        fit: 'inside',
        withoutEnlargement: true
      })
      .webp(fullWebpOptions)
      .toFile(fullDest);
  } catch (err) {
    await safeUnlinkUpload(`/uploads/${fullFilename}`);
    if (!err.code) {
      const badImg = new Error('Invalid or corrupted image file');
      badImg.status = 400;
      throw badImg;
    }
    throw err;
  }

  let thumbPath = null;
  if (makeThumb) {
    const thumbFilename = `thumb-${id}.webp`;
    const thumbDest = path.join(UPLOADS_DIR, thumbFilename);
    const thumbWebpOptions = preserveAlpha
      ? { quality: thumbQuality, alphaQuality, effort: 4 }
      : { quality: thumbQuality, effort: 4 };
    try {
      await pipeline
        .clone()
        .resize({
          width: thumbMaxDim,
          height: thumbMaxDim,
          fit: 'inside',
          withoutEnlargement: true
        })
        .webp(thumbWebpOptions)
        .toFile(thumbDest);
      thumbPath = `/uploads/${thumbFilename}`;
    } catch (err) {
      await safeUnlinkUpload(`/uploads/${fullFilename}`);
      await safeUnlinkUpload(`/uploads/${thumbFilename}`);
      if (!err.code) {
        const badImg = new Error('Invalid or corrupted image file');
        badImg.status = 400;
        throw badImg;
      }
      throw err;
    }
  }

  return {
    imagePath: `/uploads/${fullFilename}`,
    thumbPath
  };
}

async function safeUnlinkUpload(urlPath) {
  if (!urlPath || typeof urlPath !== 'string') return;
  const base = path.basename(urlPath);
  if (!base || base === '.' || base === '..') return;
  const resolved = path.resolve(UPLOADS_DIR, base);
  const uploadsRoot = path.resolve(UPLOADS_DIR) + path.sep;
  if (!resolved.startsWith(uploadsRoot)) return;
  try {
    await fsp.unlink(resolved);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Failed to unlink upload:', resolved, err.message);
    }
  }
}

const PAIR_MODE_CATEGORIES = new Set(['shoes', 'accessory']);

const parseVariant = (row, category) => {
  const defaultZ = CATEGORY_DEFAULTS[category]?.z_index ?? 20;
  const rawZ = row.z_index;
  const zIndex = (rawZ !== null && rawZ !== undefined && Number.isFinite(Number(rawZ)) && Number(rawZ) > 0)
    ? Number(rawZ)
    : defaultZ;
  return {
    id: row.id,
    item_id: row.item_id,
    label: row.label,
    image_path: row.image_path || null,
    thumb_path: row.thumb_path || null,
    offset_x: Number(row.offset_x),
    offset_y: Number(row.offset_y),
    width: Number(row.width),
    height: (row.height !== null && row.height !== undefined && Number.isFinite(Number(row.height)))
      ? Number(row.height)
      : null,
    rotation: Number(row.rotation) || 0,
    z_index: zIndex,
    warp_points: row.warp_points ? safeJsonParse(row.warp_points, null) : null,
    avatar_mask: row.avatar_mask ? safeJsonParse(row.avatar_mask, []) : [],
    layer_mask: row.layer_mask ? safeJsonParse(row.layer_mask, []) : [],
    split_config: PAIR_MODE_CATEGORIES.has(category) && row.split_config
      ? safeJsonParse(row.split_config, null)
      : null,
    created_at: row.created_at
  };
};

const parseItem = (row, variants = null) => {
  const { crop_top: _legacyCropTop, crop_bottom: _legacyCropBottom, ...rest } = row;
  const defaultZ = CATEGORY_DEFAULTS[row.category]?.z_index ?? 20;
  const rawZ = row.z_index;
  const zIndex = (rawZ !== null && rawZ !== undefined && Number.isFinite(Number(rawZ)) && Number(rawZ) > 0)
    ? Number(rawZ)
    : defaultZ;
  const rawExtra = safeJsonParse(row.extra_categories, []);
  const extra_categories = Array.isArray(rawExtra)
    ? (parseExtraCategories(rawExtra, row.category) || [])
    : [];
  return {
    ...rest,
    extra_categories,
    z_index: zIndex,
    thumb_path: row.thumb_path || row.image_path,
    seasons: safeJsonParse(row.seasons, []),
    rotation: Number(row.rotation) || 0,
    warp_points: row.warp_points ? safeJsonParse(row.warp_points, null) : null,
    avatar_mask: row.avatar_mask ? safeJsonParse(row.avatar_mask, []) : [],
    layer_mask: row.layer_mask ? safeJsonParse(row.layer_mask, []) : [],
    split_config: PAIR_MODE_CATEGORIES.has(row.category) && row.split_config
      ? safeJsonParse(row.split_config, null)
      : null,
    variants: Array.isArray(variants) ? variants : []
  };
};

function getItemVariantsParsed(itemRow) {
  return stmts.listVariantsByItem.all(itemRow.id).map(v => parseVariant(v, itemRow.category));
}

function getAllVariantIdsByItemMap() {
  const map = new Map();
  for (const row of stmts.listAllVariants.all()) {
    let set = map.get(row.item_id);
    if (!set) {
      set = new Set();
      map.set(row.item_id, set);
    }
    set.add(row.id);
  }
  return map;
}

function getItemSummariesMap() {
  const map = new Map();
  for (const row of stmts.listItemSummaries.all()) {
    const rawExtra = safeJsonParse(row.extra_categories, []);
    map.set(row.id, {
      ...row,
      extra_categories: Array.isArray(rawExtra) ? (parseExtraCategories(rawExtra, row.category) || []) : []
    });
  }
  return map;
}

function pruneSlotsByItemsMap(slots, itemsMap) {
  if (!itemsMap) return slots;
  const keep = (id) => (id && itemsMap.has(id) ? id : null);
  return {
    shoes: keep(slots.shoes),
    bottom: keep(slots.bottom),
    top: keep(slots.top),
    overshirt: keep(slots.overshirt),
    outerwear: keep(slots.outerwear),
    accessory_ids: (slots.accessory_ids || []).filter(id => itemsMap.has(id))
  };
}

function pruneVariantMap(rawMap, validItemIds, variantIdsByItem) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
  const allowedItems = new Set(validItemIds);
  const out = {};
  for (const [k, v] of Object.entries(rawMap)) {
    const itemId = parsePositiveId(k);
    const variantId = parsePositiveId(v);
    if (!itemId || !variantId || !allowedItems.has(itemId)) continue;
    const validVariants = variantIdsByItem ? variantIdsByItem.get(itemId) : null;
    if (validVariants && !validVariants.has(variantId)) continue;
    out[String(itemId)] = variantId;
  }
  return out;
}

function parseVariantMapInput(raw, validItemIds, variantIdsByItem) {
  if (raw === undefined || raw === null) return {};
  let obj = raw;
  if (typeof raw === 'string') {
    const parsed = safeJsonParse(raw, null);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    obj = parsed;
  }
  if (typeof obj !== 'object' || Array.isArray(obj)) return null;
  return pruneVariantMap(obj, validItemIds, variantIdsByItem);
}

const parseOutfit = (row, itemsMap = null, variantIdsByItem = null) => {
  const rawItemIds = safeJsonParse(row.item_ids, []);
  const itemIds = Array.isArray(rawItemIds) ? rawItemIds : [];
  const parsedSlots = row.slots ? parseOutfitSlots(safeJsonParse(row.slots, null)) : null;
  const resolvedMap = itemsMap || getItemSummariesMap();
  const rawSlots = parsedSlots || deriveSlotsFromItemIds(itemIds, resolvedMap);
  const slots = pruneSlotsByItemsMap(rawSlots, resolvedMap);
  const normalizedItemIds = parsedSlots
    ? flattenSlotsToItemIds(slots)
    : itemIds.filter(id => resolvedMap.has(id));
  const resolvedVariantMap = variantIdsByItem || getAllVariantIdsByItemMap();
  const rawVariantMap = row.variant_map ? safeJsonParse(row.variant_map, {}) : {};
  const variant_map = pruneVariantMap(rawVariantMap, normalizedItemIds, resolvedVariantMap);

  return {
    ...row,
    item_ids: normalizedItemIds,
    slots,
    accessory_ids: slots.accessory_ids,
    seasons: safeJsonParse(row.seasons, []),
    tags: safeJsonParse(row.tags, []),
    variant_map
  };
};

// Lightweight healthcheck endpoint (avoids scanning & parsing the full database)
app.get('/healthz', (req, res) => {
  stmts.healthCheck.get();
  res.status(204).end();
});

const AVATAR_VARIANT_KEYS = {
  base: 'avatar_path',
  top_mannequin: 'avatar_top_mannequin',
  bottom_mannequin: 'avatar_bottom_mannequin',
  full_mannequin: 'avatar_full_mannequin'
};

function getAvatarsState() {
  const getVal = (key) => {
    const row = stmts.getSetting.get(key);
    return row && row.value ? row.value : null;
  };
  return {
    base: getVal(AVATAR_VARIANT_KEYS.base),
    top_mannequin: getVal(AVATAR_VARIANT_KEYS.top_mannequin),
    bottom_mannequin: getVal(AVATAR_VARIANT_KEYS.bottom_mannequin),
    full_mannequin: getVal(AVATAR_VARIANT_KEYS.full_mannequin)
  };
}

const ALLOWED_THEMES = new Set(['rosewater', 'matcha', 'chambray', 'espresso', 'starlight']);
const DEFAULT_THEME = 'rosewater';
const THEME_SETTING_KEY = 'ui_theme';

const DEFAULT_OUTFIT_TAGS = ['Work', 'Casual', 'Comfy', 'Cute', 'Date Night'];
const DEFAULT_OUTFIT_TAG_KEYS = new Set(DEFAULT_OUTFIT_TAGS.map(t => t.toLowerCase()));
const HIDDEN_OUTFIT_TAGS_KEY = 'hidden_outfit_tags';

function getSavedTheme() {
  const row = stmts.getSetting.get(THEME_SETTING_KEY);
  const val = row && typeof row.value === 'string' ? row.value.trim() : '';
  return ALLOWED_THEMES.has(val) ? val : DEFAULT_THEME;
}

function getHiddenOutfitTags() {
  const row = stmts.getSetting.get(HIDDEN_OUTFIT_TAGS_KEY);
  if (!row || !row.value) return [];
  const parsed = safeJsonParse(row.value, []);
  if (!Array.isArray(parsed)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of parsed) {
    if (typeof entry !== 'string') continue;
    const key = entry.trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

function saveHiddenOutfitTags(keys) {
  if (!keys.length) {
    stmts.deleteSetting.run(HIDDEN_OUTFIT_TAGS_KEY);
  } else {
    stmts.upsertSetting.run(HIDDEN_OUTFIT_TAGS_KEY, JSON.stringify(keys));
  }
}

function unhideOutfitTags(tags) {
  if (!Array.isArray(tags) || !tags.length) return;
  const hidden = getHiddenOutfitTags();
  if (!hidden.length) return;
  const tagKeys = new Set(tags.map(t => String(t).trim().toLowerCase()));
  const next = hidden.filter(k => !tagKeys.has(k));
  if (next.length !== hidden.length) {
    saveHiddenOutfitTags(next);
  }
}

app.get('/api/state', (req, res) => {
  const avatars = getAvatarsState();
  const itemPhotoCounts = new Map();
  for (const row of stmts.countPhotosByItem.all()) {
    itemPhotoCounts.set(row.item_id, row.cnt);
  }
  const outfitPhotoMeta = new Map();
  for (const row of stmts.listOutfitPhotoSummaries.all()) {
    const existing = outfitPhotoMeta.get(row.outfit_id);
    if (!existing) {
      outfitPhotoMeta.set(row.outfit_id, {
        count: 1,
        thumb: `/uploads/${path.basename(row.filename)}`
      });
    } else {
      existing.count += 1;
    }
  }

  const rawItems = stmts.listItems.all();
  const itemCategoryById = new Map(rawItems.map(r => [r.id, r.category]));
  const variantsByItem = new Map();
  const variantIdsByItem = new Map();
  for (const vRow of stmts.listAllVariants.all()) {
    const cat = itemCategoryById.get(vRow.item_id);
    if (!cat) continue;
    let list = variantsByItem.get(vRow.item_id);
    if (!list) {
      list = [];
      variantsByItem.set(vRow.item_id, list);
    }
    list.push(parseVariant(vRow, cat));

    let idSet = variantIdsByItem.get(vRow.item_id);
    if (!idSet) {
      idSet = new Set();
      variantIdsByItem.set(vRow.item_id, idSet);
    }
    idSet.add(vRow.id);
  }

  const items = rawItems.map(row => ({
    ...parseItem(row, variantsByItem.get(row.id) || []),
    photo_count: itemPhotoCounts.get(row.id) || 0
  }));
  const itemsMap = new Map(items.map(i => [i.id, i]));
  const outfits = stmts.listOutfits.all().map(row => {
    const meta = outfitPhotoMeta.get(row.id);
    return {
      ...parseOutfit(row, itemsMap, variantIdsByItem),
      photo_count: meta ? meta.count : 0,
      photo_thumb: meta ? meta.thumb : null
    };
  });
  res.json({
    avatar: avatars.base,
    avatars,
    theme: getSavedTheme(),
    hidden_outfit_tags: getHiddenOutfitTags(),
    items,
    outfits
  });
});

app.post('/api/settings/theme', (req, res) => {
  const raw = typeof req.body?.theme === 'string' ? req.body.theme.trim() : '';
  if (!ALLOWED_THEMES.has(raw)) {
    return res.status(400).json({ error: 'Invalid theme' });
  }
  stmts.upsertSetting.run(THEME_SETTING_KEY, raw);
  res.json({ theme: raw });
});

async function handleAvatarUpload(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

    const rawVariant = req.params.variant || req.body?.variant || req.query?.variant || 'base';
    const variant = String(rawVariant).trim();
    const settingKey = AVATAR_VARIANT_KEYS[variant];
    if (!settingKey) {
      return res.status(400).json({ error: 'Invalid avatar variant' });
    }

    const old = stmts.getSetting.get(settingKey);
    const { imagePath } = await processAndSaveImage(req.file.buffer, `avatar-${variant}`, {
      maxDim: MAX_AVATAR_DIM,
      quality: WEBP_AVATAR_QUALITY,
      alphaQuality: WEBP_ALPHA_QUALITY,
      preserveAlpha: true,
      makeThumb: false
    });

    try {
      stmts.upsertSetting.run(settingKey, imagePath);
    } catch (dbErr) {
      await safeUnlinkUpload(imagePath);
      throw dbErr;
    }

    if (old && old.value && old.value !== imagePath) {
      await safeUnlinkUpload(old.value);
    }

    const avatars = getAvatarsState();
    res.json({ variant, url: imagePath, avatar: avatars.base, avatars });
  } catch (err) {
    next(err);
  }
}

app.post('/api/avatar', upload.single('image'), handleAvatarUpload);
app.post('/api/avatar/:variant', upload.single('image'), handleAvatarUpload);

app.delete('/api/avatar/:variant', async (req, res, next) => {
  try {
    const variant = String(req.params.variant || '').trim();
    if (variant === 'base') {
      return res.status(400).json({ error: 'Base avatar cannot be cleared; upload a replacement instead' });
    }
    const settingKey = AVATAR_VARIANT_KEYS[variant];
    if (!settingKey) {
      return res.status(400).json({ error: 'Invalid avatar variant' });
    }

    const old = stmts.getSetting.get(settingKey);
    stmts.deleteSetting.run(settingKey);

    if (old && old.value) {
      await safeUnlinkUpload(old.value);
    }

    const avatars = getAvatarsState();
    res.json({ variant, deleted: true, avatar: avatars.base, avatars });
  } catch (err) {
    next(err);
  }
});

app.post('/api/items', upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

    const body = req.body || {};
    const name = sanitizeString(body.name, 100);
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const color = sanitizeString(body.color, 60, '');
    const location = sanitizeString(body.location, 80, 'Main Closet') || 'Main Closet';
    const warmth = parseWarmth(body.warmth);
    const seasons = parseSeasons(body.seasons ?? '[]');

    if (!name) return res.status(400).json({ error: 'Valid item name is required' });
    if (!ALLOWED_CATEGORIES.has(category)) {
      return res.status(400).json({ error: 'Invalid category' });
    }
    const extraCategories = parseExtraCategories(body.extra_categories, category);
    const crop = parseCropInput(body.crop);
    if (crop === undefined) {
      return res.status(400).json({ error: 'Invalid crop coordinates' });
    }
    if (color === null || location === null || warmth === null || seasons === null || extraCategories === null) {
      return res.status(400).json({ error: 'Invalid item fields' });
    }

    const defaults = CATEGORY_DEFAULTS[category];
    const { imagePath, thumbPath } = await processAndSaveImage(req.file.buffer, 'item', {
      maxDim: MAX_GARMENT_DIM,
      quality: WEBP_GARMENT_QUALITY,
      alphaQuality: WEBP_ALPHA_QUALITY,
      preserveAlpha: true,
      makeThumb: true,
      thumbMaxDim: MAX_THUMB_DIM,
      thumbQuality: WEBP_THUMB_QUALITY,
      crop
    });

    let info;
    try {
      info = stmts.insertItem.run(
        name,
        category,
        JSON.stringify(extraCategories),
        imagePath,
        thumbPath,
        JSON.stringify(seasons),
        color,
        warmth,
        location,
        defaults.offset_x,
        defaults.offset_y,
        defaults.width,
        defaults.z_index
      );
    } catch (dbErr) {
      await safeUnlinkUpload(imagePath);
      await safeUnlinkUpload(thumbPath);
      throw dbErr;
    }

    const created = stmts.getItemById.get(info.lastInsertRowid);
    res.status(201).json({ ...parseItem(created, []), photo_count: 0 });
  } catch (err) {
    next(err);
  }
});

app.put('/api/items/:id', (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid item ID' });

  const existing = stmts.getItemById.get(id);
  if (!existing) return res.status(404).json({ error: 'Item not found' });

  const body = req.body || {};
  const name = sanitizeString(body.name, 100);
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const color = sanitizeString(body.color, 60, '');
  const location = sanitizeString(body.location, 80, '');
  const warmth = parseWarmth(body.warmth);
  const seasons = parseSeasons(body.seasons ?? []);

  if (!name) return res.status(400).json({ error: 'Valid item name is required' });
  if (!ALLOWED_CATEGORIES.has(category)) {
    return res.status(400).json({ error: 'Invalid category' });
  }
  const hasExtra = Object.prototype.hasOwnProperty.call(body, 'extra_categories') && body.extra_categories !== undefined;
  const extraCategories = hasExtra
    ? parseExtraCategories(body.extra_categories, category)
    : (parseExtraCategories(safeJsonParse(existing.extra_categories, []), category) || []);
  if (color === null || location === null || warmth === null || seasons === null || extraCategories === null) {
    return res.status(400).json({ error: 'Invalid item fields' });
  }

  const allowsPair = PAIR_MODE_CATEGORIES.has(category);
  const updateStmt = allowsPair
    ? stmts.updateItem
    : stmts.updateItemClearSplit;
  const result = updateStmt.run(
    name,
    category,
    JSON.stringify(extraCategories),
    JSON.stringify(seasons),
    color,
    warmth,
    location,
    id
  );
  if (result.changes === 0) return res.status(404).json({ error: 'Item not found' });
  if (!allowsPair) {
    stmts.clearItemVariantsSplit.run(id);
  }

  const updated = stmts.getItemById.get(id);
  const photoCountRow = stmts.countPhotosForItem.get(id);
  res.json({
    ...parseItem(updated, getItemVariantsParsed(updated)),
    photo_count: photoCountRow ? photoCountRow.cnt : 0
  });
});

app.post('/api/items/:id/crop', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid item ID' });

    const existing = stmts.getItemById.get(id);
    if (!existing) return res.status(404).json({ error: 'Item not found' });

    const rawCrop = req.body && Object.prototype.hasOwnProperty.call(req.body, 'crop')
      ? req.body.crop
      : req.body;
    if (rawCrop === undefined || rawCrop === null) {
      return res.status(400).json({ error: 'Crop coordinates are required' });
    }
    const crop = parseCropInput(rawCrop);
    if (crop === undefined) {
      return res.status(400).json({ error: 'Invalid crop coordinates' });
    }
    if (crop === null) {
      const photoCountRow = stmts.countPhotosForItem.get(id);
      return res.json({
        ...parseItem(existing, getItemVariantsParsed(existing)),
        photo_count: photoCountRow ? photoCountRow.cnt : 0
      });
    }

    const base = path.basename(existing.image_path || '');
    const srcPath = path.resolve(UPLOADS_DIR, base);
    const uploadsRoot = path.resolve(UPLOADS_DIR) + path.sep;
    if (!base || !srcPath.startsWith(uploadsRoot)) {
      return res.status(400).json({ error: 'Invalid item image path' });
    }

    let srcBuffer;
    try {
      srcBuffer = await fsp.readFile(srcPath);
    } catch (readErr) {
      if (readErr.code === 'ENOENT') {
        return res.status(404).json({ error: 'Item image file not found on disk' });
      }
      throw readErr;
    }

    const { imagePath, thumbPath } = await processAndSaveImage(srcBuffer, 'item', {
      maxDim: MAX_GARMENT_DIM,
      quality: WEBP_GARMENT_QUALITY,
      alphaQuality: WEBP_ALPHA_QUALITY,
      preserveAlpha: true,
      makeThumb: true,
      thumbMaxDim: MAX_THUMB_DIM,
      thumbQuality: WEBP_THUMB_QUALITY,
      crop
    });

    try {
      const result = stmts.updateItemImageAfterCrop.run(imagePath, thumbPath, id);
      if (result.changes === 0) {
        await safeUnlinkUpload(imagePath);
        await safeUnlinkUpload(thumbPath);
        return res.status(404).json({ error: 'Item not found' });
      }
    } catch (dbErr) {
      await safeUnlinkUpload(imagePath);
      await safeUnlinkUpload(thumbPath);
      throw dbErr;
    }

    if (existing.image_path && existing.image_path !== imagePath) {
      await safeUnlinkUpload(existing.image_path);
    }
    if (existing.thumb_path && existing.thumb_path !== existing.image_path && existing.thumb_path !== thumbPath) {
      await safeUnlinkUpload(existing.thumb_path);
    }

    const updated = stmts.getItemById.get(id);
    const photoCountRow = stmts.countPhotosForItem.get(id);
    res.json({
      ...parseItem(updated, getItemVariantsParsed(updated)),
      photo_count: photoCountRow ? photoCountRow.cnt : 0
    });
  } catch (err) {
    next(err);
  }
});

function validateTransformPatch(existing, category, rawBody) {
  const body = rawBody || {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined;

  const offset_x = has('offset_x') ? Number(body.offset_x) : Number(existing.offset_x);
  const offset_y = has('offset_y') ? Number(body.offset_y) : Number(existing.offset_y);
  const width = has('width') ? Number(body.width) : Number(existing.width);
  const height = has('height')
    ? (body.height === null ? null : Number(body.height))
    : (existing.height !== null && existing.height !== undefined ? Number(existing.height) : null);
  const rotation = has('rotation') ? Number(body.rotation) : Number(existing.rotation || 0);
  const defaultZ = CATEGORY_DEFAULTS[category]?.z_index ?? 20;
  const existingZ = (existing.z_index !== null && existing.z_index !== undefined && Number(existing.z_index) > 0)
    ? Number(existing.z_index)
    : defaultZ;
  const z_index = has('z_index') ? Number(body.z_index) : existingZ;

  if (
    !isFiniteInRange(offset_x, -200, 300) ||
    !isFiniteInRange(offset_y, -200, 300) ||
    !isFiniteInRange(width, 1, 300) ||
    (height !== null && !isFiniteInRange(height, 1, 300)) ||
    !isFiniteInRange(rotation, -360, 360) ||
    !isFiniteInRange(z_index, 0, 1000)
  ) {
    return { error: 'Invalid transform parameters' };
  }

  const warp_points = has('warp_points')
    ? validateWarpPoints(body.warp_points)
    : (existing.warp_points ? safeJsonParse(existing.warp_points, null) : null);
  const avatar_mask = has('avatar_mask')
    ? validateMaskStrokes(body.avatar_mask)
    : (existing.avatar_mask ? safeJsonParse(existing.avatar_mask, []) : []);
  const layer_mask = has('layer_mask')
    ? validateMaskStrokes(body.layer_mask)
    : (existing.layer_mask ? safeJsonParse(existing.layer_mask, []) : []);
  const split_config = has('split_config')
    ? validateSplitConfig(body.split_config)
    : (PAIR_MODE_CATEGORIES.has(category) && existing.split_config
      ? safeJsonParse(existing.split_config, null)
      : null);

  if (
    warp_points === undefined ||
    avatar_mask === undefined ||
    layer_mask === undefined ||
    split_config === undefined
  ) {
    return { error: 'Invalid warp, mask, or split configuration' };
  }

  if (split_config && !PAIR_MODE_CATEGORIES.has(category)) {
    return { error: 'Split/mirror mode is only supported for shoes and accessories' };
  }

  return {
    offset_x: Number(offset_x.toFixed(2)),
    offset_y: Number(offset_y.toFixed(2)),
    width: Number(width.toFixed(2)),
    height: height !== null ? Number(height.toFixed(2)) : null,
    rotation: Number(rotation.toFixed(1)),
    z_index: Math.round(z_index),
    warp_points: warp_points ? JSON.stringify(warp_points) : null,
    avatar_mask: avatar_mask.length ? JSON.stringify(avatar_mask) : null,
    layer_mask: layer_mask.length ? JSON.stringify(layer_mask) : null,
    split_config: split_config ? JSON.stringify(split_config) : null
  };
}

app.patch('/api/items/:id/transform', (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid item ID' });

  const existing = stmts.getItemById.get(id);
  if (!existing) return res.status(404).json({ error: 'Item not found' });

  const t = validateTransformPatch(existing, existing.category, req.body);
  if (t.error) return res.status(400).json({ error: t.error });

  stmts.updateItemTransform.run(
    t.offset_x,
    t.offset_y,
    t.width,
    t.height,
    t.rotation,
    t.z_index,
    t.warp_points,
    0,
    0,
    t.avatar_mask,
    t.layer_mask,
    t.split_config,
    id
  );

  const updated = stmts.getItemById.get(id);
  const photoCountRow = stmts.countPhotosForItem.get(id);
  res.json({
    ...parseItem(updated, getItemVariantsParsed(updated)),
    photo_count: photoCountRow ? photoCountRow.cnt : 0
  });
});

// Style Variants CRUD & independent transform routes
app.post('/api/items/:id/variants', upload.single('image'), async (req, res, next) => {
  try {
    const itemId = parsePositiveId(req.params.id);
    if (!itemId) return res.status(400).json({ error: 'Invalid item ID' });

    const parent = stmts.getItemById.get(itemId);
    if (!parent) return res.status(404).json({ error: 'Item not found' });

    const label = sanitizeString(req.body?.label, 30);
    if (!label) return res.status(400).json({ error: 'Style name is required' });

    let imagePath = null;
    let thumbPath = null;
    if (req.file) {
      const saved = await processAndSaveImage(req.file.buffer, 'variant', {
        maxDim: MAX_GARMENT_DIM,
        quality: WEBP_GARMENT_QUALITY,
        alphaQuality: WEBP_ALPHA_QUALITY,
        preserveAlpha: true,
        makeThumb: true,
        thumbMaxDim: MAX_THUMB_DIM,
        thumbQuality: WEBP_THUMB_QUALITY
      });
      imagePath = saved.imagePath;
      thumbPath = saved.thumbPath;
    }

    // Smart initialization: inherit parent item's current fit settings
    const defaultZ = CATEGORY_DEFAULTS[parent.category]?.z_index ?? 20;
    const initZ = (parent.z_index !== null && parent.z_index !== undefined && Number(parent.z_index) > 0)
      ? Number(parent.z_index)
      : defaultZ;
    const initSplit = PAIR_MODE_CATEGORIES.has(parent.category) ? (parent.split_config || null) : null;

    let info;
    try {
      info = stmts.insertVariant.run(
        itemId,
        label,
        imagePath,
        thumbPath,
        Number(parent.offset_x),
        Number(parent.offset_y),
        Number(parent.width),
        parent.height !== null && parent.height !== undefined ? Number(parent.height) : null,
        Number(parent.rotation) || 0,
        Math.round(initZ),
        parent.warp_points || null,
        parent.avatar_mask || null,
        parent.layer_mask || null,
        initSplit
      );
    } catch (dbErr) {
      await safeUnlinkUpload(imagePath);
      await safeUnlinkUpload(thumbPath);
      throw dbErr;
    }

    const created = stmts.getVariantById.get(info.lastInsertRowid, itemId);
    res.status(201).json(parseVariant(created, parent.category));
  } catch (err) {
    next(err);
  }
});

app.patch('/api/items/:id/variants/:variantId', upload.single('image'), async (req, res, next) => {
  try {
    const itemId = parsePositiveId(req.params.id);
    const variantId = parsePositiveId(req.params.variantId);
    if (!itemId || !variantId) return res.status(400).json({ error: 'Invalid item or style ID' });

    const parent = stmts.getItemById.get(itemId);
    if (!parent) return res.status(404).json({ error: 'Item not found' });

    const existing = stmts.getVariantById.get(variantId, itemId);
    if (!existing) return res.status(404).json({ error: 'Style variant not found' });

    const body = req.body || {};
    const hasLabel = Object.prototype.hasOwnProperty.call(body, 'label') && body.label !== undefined;
    const nextLabel = hasLabel ? sanitizeString(body.label, 30) : existing.label;
    if (!nextLabel) return res.status(400).json({ error: 'Style name is required' });

    const clearImage = body.clear_image === true || body.clear_image === 'true' || body.image_path === null;
    let nextImagePath = existing.image_path || null;
    let nextThumbPath = existing.thumb_path || null;
    let newlyWritten = false;

    if (req.file) {
      const saved = await processAndSaveImage(req.file.buffer, 'variant', {
        maxDim: MAX_GARMENT_DIM,
        quality: WEBP_GARMENT_QUALITY,
        alphaQuality: WEBP_ALPHA_QUALITY,
        preserveAlpha: true,
        makeThumb: true,
        thumbMaxDim: MAX_THUMB_DIM,
        thumbQuality: WEBP_THUMB_QUALITY
      });
      nextImagePath = saved.imagePath;
      nextThumbPath = saved.thumbPath;
      newlyWritten = true;
    } else if (clearImage) {
      nextImagePath = null;
      nextThumbPath = null;
    }

    try {
      stmts.updateVariantMeta.run(nextLabel, nextImagePath, nextThumbPath, variantId, itemId);
    } catch (dbErr) {
      if (newlyWritten) {
        await safeUnlinkUpload(nextImagePath);
        await safeUnlinkUpload(nextThumbPath);
      }
      throw dbErr;
    }

    if (existing.image_path && existing.image_path !== nextImagePath) {
      await safeUnlinkUpload(existing.image_path);
    }
    if (existing.thumb_path && existing.thumb_path !== nextThumbPath && existing.thumb_path !== existing.image_path) {
      await safeUnlinkUpload(existing.thumb_path);
    }

    const updated = stmts.getVariantById.get(variantId, itemId);
    res.json(parseVariant(updated, parent.category));
  } catch (err) {
    next(err);
  }
});

app.patch('/api/items/:id/variants/:variantId/transform', (req, res) => {
  const itemId = parsePositiveId(req.params.id);
  const variantId = parsePositiveId(req.params.variantId);
  if (!itemId || !variantId) return res.status(400).json({ error: 'Invalid item or style ID' });

  const parent = stmts.getItemById.get(itemId);
  if (!parent) return res.status(404).json({ error: 'Item not found' });

  const existing = stmts.getVariantById.get(variantId, itemId);
  if (!existing) return res.status(404).json({ error: 'Style variant not found' });

  const t = validateTransformPatch(existing, parent.category, req.body);
  if (t.error) return res.status(400).json({ error: t.error });

  stmts.updateVariantTransform.run(
    t.offset_x,
    t.offset_y,
    t.width,
    t.height,
    t.rotation,
    t.z_index,
    t.warp_points,
    t.avatar_mask,
    t.layer_mask,
    t.split_config,
    variantId,
    itemId
  );

  const updated = stmts.getVariantById.get(variantId, itemId);
  res.json(parseVariant(updated, parent.category));
});

app.delete('/api/items/:id/variants/:variantId', async (req, res, next) => {
  try {
    const itemId = parsePositiveId(req.params.id);
    const variantId = parsePositiveId(req.params.variantId);
    if (!itemId || !variantId) return res.status(400).json({ error: 'Invalid item or style ID' });

    const existing = stmts.getVariantById.get(variantId, itemId);
    if (!existing) return res.status(404).json({ error: 'Style variant not found' });

    stmts.deleteVariant.run(variantId, itemId);

    if (existing.image_path) {
      await safeUnlinkUpload(existing.image_path);
    }
    if (existing.thumb_path && existing.thumb_path !== existing.image_path) {
      await safeUnlinkUpload(existing.thumb_path);
    }

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/items/:id', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid item ID' });

    const item = stmts.getItemById.get(id);
    if (!item) return res.status(404).json({ error: 'Item not found' });

    const childVariants = stmts.listVariantsByItem.all(id);
    stmts.deleteItem.run(id);

    await safeUnlinkUpload(item.image_path);
    if (item.thumb_path && item.thumb_path !== item.image_path) {
      await safeUnlinkUpload(item.thumb_path);
    }
    for (const v of childVariants) {
      if (v.image_path) await safeUnlinkUpload(v.image_path);
      if (v.thumb_path && v.thumb_path !== v.image_path) {
        await safeUnlinkUpload(v.thumb_path);
      }
    }

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

function resolveOutfitItemsAndSlots(body, itemsMap = null) {
  const rawSlots = body.slots;
  if (rawSlots !== undefined && rawSlots !== null) {
    const slots = parseOutfitSlots(rawSlots);
    if (!slots) return null;
    const item_ids = flattenSlotsToItemIds(slots);
    if (!item_ids.length) return null;
    return { slots, item_ids };
  }

  const item_ids = parseItemIds(body.item_ids);
  if (!item_ids) return null;
  const slots = deriveSlotsFromItemIds(item_ids, itemsMap || getItemSummariesMap());
  return { slots, item_ids };
}

app.post('/api/outfits', (req, res) => {
  const body = req.body || {};
  const itemsMap = getItemSummariesMap();
  const name = sanitizeString(body.name, 100);
  const resolved = resolveOutfitItemsAndSlots(body, itemsMap);
  const seasons = parseSeasons(body.seasons ?? []);
  const tags = parseTags(body.tags);
  const notes = sanitizeString(body.notes, 300, '');

  if (!name || !resolved) {
    return res.status(400).json({ error: 'Outfit name and at least one valid item are required' });
  }
  const variantIdsByItem = getAllVariantIdsByItemMap();
  const variant_map = parseVariantMapInput(body.variant_map, resolved.item_ids, variantIdsByItem);
  if (seasons === null || tags === null || notes === null || variant_map === null) {
    return res.status(400).json({ error: 'Invalid outfit fields' });
  }

  const info = stmts.insertOutfit.run(
    name,
    JSON.stringify(resolved.item_ids),
    JSON.stringify(resolved.slots),
    JSON.stringify(seasons),
    JSON.stringify(tags),
    notes,
    JSON.stringify(variant_map)
  );
  unhideOutfitTags(tags);

  const created = stmts.getOutfitById.get(info.lastInsertRowid);
  res.status(201).json({
    ...parseOutfit(created, itemsMap, variantIdsByItem),
    photo_count: 0,
    photo_thumb: null
  });
});

app.put('/api/outfits/:id', (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid outfit ID' });

  const body = req.body || {};
  const itemsMap = getItemSummariesMap();
  const name = sanitizeString(body.name, 100);
  const resolved = resolveOutfitItemsAndSlots(body, itemsMap);
  const tags = parseTags(body.tags);
  const notes = sanitizeString(body.notes, 300, '');

  if (!name || !resolved) {
    return res.status(400).json({ error: 'Outfit name and at least one valid item are required' });
  }
  const variantIdsByItem = getAllVariantIdsByItemMap();
  const variant_map = parseVariantMapInput(body.variant_map, resolved.item_ids, variantIdsByItem);
  if (tags === null || notes === null || variant_map === null) {
    return res.status(400).json({ error: 'Invalid outfit fields' });
  }

  const result = stmts.updateOutfit.run(
    name,
    JSON.stringify(resolved.item_ids),
    JSON.stringify(resolved.slots),
    JSON.stringify(tags),
    notes,
    JSON.stringify(variant_map),
    id
  );
  if (result.changes === 0) return res.status(404).json({ error: 'Outfit not found' });
  unhideOutfitTags(tags);

  const updated = stmts.getOutfitById.get(id);
  const photoRows = stmts.listOutfitPhotoSummariesByOutfit.all(id);
  res.json({
    ...parseOutfit(updated, itemsMap, variantIdsByItem),
    photo_count: photoRows.length,
    photo_thumb: photoRows.length ? `/uploads/${path.basename(photoRows[0].filename)}` : null
  });
});

app.delete('/api/outfits/:id', (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid outfit ID' });

  const result = stmts.deleteOutfit.run(id);
  if (result.changes === 0) return res.status(404).json({ error: 'Outfit not found' });
  res.json({ deleted: true });
});

const deleteOutfitCategoryTx = db.transaction((targetKey) => {
  let updatedOutfits = 0;
  for (const row of stmts.listOutfits.all()) {
    const tags = safeJsonParse(row.tags, []);
    if (!Array.isArray(tags) || !tags.length) continue;
    const filtered = tags.filter(t => String(t || '').trim().toLowerCase() !== targetKey);
    if (filtered.length !== tags.length) {
      stmts.updateOutfitTags.run(JSON.stringify(filtered), row.id);
      updatedOutfits += 1;
    }
  }

  const hidden = getHiddenOutfitTags();
  if (DEFAULT_OUTFIT_TAG_KEYS.has(targetKey) && !hidden.includes(targetKey)) {
    hidden.push(targetKey);
    saveHiddenOutfitTags(hidden);
  }

  return { updatedOutfits, hidden };
});

app.delete('/api/outfit-categories/:name', (req, res) => {
  const cleanName = sanitizeString(req.params.name, 40);
  if (!cleanName) {
    return res.status(400).json({ error: 'Valid category name is required' });
  }
  const targetKey = cleanName.toLowerCase();
  const { updatedOutfits, hidden } = deleteOutfitCategoryTx(targetKey);
  res.json({
    deleted: true,
    name: cleanName,
    updated_outfits: updatedOutfits,
    hidden_outfit_tags: hidden
  });
});

// Real-life outfit photo gallery & bidirectional item/outfit tagging
function parsePhotoItemIdsInput(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { provided: false, ids: [] };
  }
  let list = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return { provided: false, ids: [] };
    if (trimmed.startsWith('[')) {
      try {
        list = JSON.parse(trimmed);
      } catch {
        return null;
      }
    } else {
      list = trimmed.split(',').map(s => s.trim()).filter(Boolean);
    }
  }
  if (!Array.isArray(list) || list.length > 100) return null;
  const ids = [];
  for (const entry of list) {
    const id = parsePositiveId(entry);
    if (!id) return null;
    if (!ids.includes(id)) ids.push(id);
  }
  return { provided: true, ids };
}

function hydratePhotos(rows) {
  if (!rows.length) return [];
  const itemsMap = getItemSummariesMap();
  const tagsByPhoto = new Map();
  if (rows.length === 1) {
    const singleId = rows[0].id;
    tagsByPhoto.set(singleId, stmts.listPhotoItemsByPhoto.all(singleId).map(r => r.item_id));
  } else {
    const photoIds = rows.map(r => r.id);
    const CHUNK = 400;
    for (let i = 0; i < photoIds.length; i += CHUNK) {
      const slice = photoIds.slice(i, i + CHUNK);
      const placeholders = slice.map(() => '?').join(',');
      const tagRows = db
        .prepare(`SELECT photo_id, item_id FROM photo_items WHERE photo_id IN (${placeholders}) ORDER BY rowid ASC`)
        .all(...slice);
      for (const row of tagRows) {
        let arr = tagsByPhoto.get(row.photo_id);
        if (!arr) {
          arr = [];
          tagsByPhoto.set(row.photo_id, arr);
        }
        arr.push(row.item_id);
      }
    }
  }

  return rows.map(row => {
    const rawIds = tagsByPhoto.get(row.id) || [];
    const validIds = [];
    const items = [];
    for (const itemId of rawIds) {
      const it = itemsMap.get(itemId);
      if (!it) continue;
      validIds.push(itemId);
      items.push({
        id: it.id,
        name: it.name,
        category: it.category,
        thumb_path: it.thumb_path || it.image_path,
        image_path: it.image_path
      });
    }
    return {
      id: row.id,
      filename: row.filename,
      url: `/uploads/${path.basename(row.filename)}`,
      outfit_id: row.outfit_id ?? null,
      outfit_name: row.outfit_name || null,
      note: row.note || '',
      created_at: row.created_at,
      item_ids: validIds,
      items
    };
  });
}

const insertPhotoWithTagsTx = db.transaction((filename, outfitId, note, itemIds) => {
  const info = stmts.insertPhoto.run(filename, outfitId, note);
  const photoId = Number(info.lastInsertRowid);
  for (const itemId of itemIds) {
    stmts.insertPhotoItem.run(photoId, itemId);
  }
  return photoId;
});

const updatePhotoWithTagsTx = db.transaction((photoId, outfitId, note, itemIdsOrNull) => {
  stmts.updatePhoto.run(outfitId, note, photoId);
  if (itemIdsOrNull !== null) {
    stmts.deletePhotoItemsByPhoto.run(photoId);
    for (const itemId of itemIdsOrNull) {
      stmts.insertPhotoItem.run(photoId, itemId);
    }
  }
});

app.get('/api/photos', (req, res) => {
  const hasItem = req.query.item_id !== undefined && req.query.item_id !== '';
  const hasOutfit = req.query.outfit_id !== undefined && req.query.outfit_id !== '';
  const itemId = hasItem ? parsePositiveId(req.query.item_id) : null;
  const outfitId = hasOutfit ? parsePositiveId(req.query.outfit_id) : null;

  if ((hasItem && !itemId) || (hasOutfit && !outfitId)) {
    return res.status(400).json({ error: 'Invalid photo filter parameter' });
  }

  let rows;
  if (outfitId && itemId) {
    rows = stmts.listPhotosByOutfitAndItem.all(outfitId, itemId);
  } else if (itemId) {
    rows = stmts.listPhotosByItem.all(itemId);
  } else if (outfitId) {
    rows = stmts.listPhotosByOutfit.all(outfitId);
  } else {
    rows = stmts.listPhotos.all();
  }

  res.json(hydratePhotos(rows));
});

app.post('/api/photos', upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No photo uploaded' });

    const body = req.body || {};
    const rawOutfitId = body.outfit_id;
    let outfitId = null;
    let outfitRow = null;
    if (rawOutfitId !== undefined && rawOutfitId !== null && String(rawOutfitId).trim() !== '') {
      outfitId = parsePositiveId(rawOutfitId);
      if (!outfitId) return res.status(400).json({ error: 'Invalid outfit_id' });
      outfitRow = stmts.getOutfitById.get(outfitId);
      if (!outfitRow) return res.status(404).json({ error: 'Linked outfit not found' });
    }

    const parsedItems = parsePhotoItemIdsInput(body.item_ids);
    if (!parsedItems) {
      return res.status(400).json({ error: 'Invalid item_ids' });
    }

    const noteRaw = sanitizeString(body.note, 300, '');
    if (noteRaw === null) {
      return res.status(400).json({ error: 'Invalid note' });
    }
    const note = noteRaw || null;

    // Auto-tag rule: if outfit_id is provided and item_ids is empty/omitted, populate from outfit items
    const itemsMap = getItemSummariesMap();
    let candidateItemIds = parsedItems.ids;
    if (outfitRow && candidateItemIds.length === 0) {
      candidateItemIds = parseOutfit(outfitRow, itemsMap).item_ids;
    }
    const validItemIds = [];
    for (const id of candidateItemIds) {
      if (itemsMap.has(id) && !validItemIds.includes(id)) {
        validItemIds.push(id);
      }
    }

    const { imagePath } = await processAndSaveImage(req.file.buffer, 'photo', {
      maxDim: MAX_PHOTO_DIM,
      quality: WEBP_PHOTO_QUALITY,
      preserveAlpha: false,
      makeThumb: false
    });
    const filename = path.basename(imagePath);

    let photoId;
    try {
      photoId = insertPhotoWithTagsTx(filename, outfitId, note, validItemIds);
    } catch (dbErr) {
      await safeUnlinkUpload(imagePath);
      throw dbErr;
    }

    const created = stmts.getPhotoById.get(photoId);
    res.status(201).json(hydratePhotos([created])[0]);
  } catch (err) {
    next(err);
  }
});

app.patch('/api/photos/:id', (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid photo ID' });

  const existing = stmts.getPhotoById.get(id);
  if (!existing) return res.status(404).json({ error: 'Photo not found' });

  const body = req.body || {};

  let nextOutfitId = existing.outfit_id ?? null;
  if (Object.prototype.hasOwnProperty.call(body, 'outfit_id')) {
    if (body.outfit_id === null || body.outfit_id === '') {
      nextOutfitId = null;
    } else {
      const parsedOutfitId = parsePositiveId(body.outfit_id);
      if (!parsedOutfitId) return res.status(400).json({ error: 'Invalid outfit_id' });
      const outfitRow = stmts.getOutfitById.get(parsedOutfitId);
      if (!outfitRow) return res.status(404).json({ error: 'Linked outfit not found' });
      nextOutfitId = parsedOutfitId;
    }
  }

  let nextNote = existing.note ?? null;
  if (Object.prototype.hasOwnProperty.call(body, 'note')) {
    const sanitized = sanitizeString(body.note, 300, '');
    if (sanitized === null) return res.status(400).json({ error: 'Invalid note' });
    nextNote = sanitized || null;
  }

  let nextItemIds = null;
  if (Object.prototype.hasOwnProperty.call(body, 'item_ids')) {
    const parsedItems = parsePhotoItemIdsInput(body.item_ids);
    if (!parsedItems) return res.status(400).json({ error: 'Invalid item_ids' });
    const itemsMap = getItemSummariesMap();
    nextItemIds = [];
    for (const itemId of parsedItems.ids) {
      if (itemsMap.has(itemId) && !nextItemIds.includes(itemId)) {
        nextItemIds.push(itemId);
      }
    }
  }

  updatePhotoWithTagsTx(id, nextOutfitId, nextNote, nextItemIds);
  const updated = stmts.getPhotoById.get(id);
  res.json(hydratePhotos([updated])[0]);
});

app.post('/api/photos/:id/image', upload.single('image'), async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid photo ID' });
    if (!req.file) return res.status(400).json({ error: 'No photo uploaded' });

    const existing = stmts.getPhotoById.get(id);
    if (!existing) return res.status(404).json({ error: 'Photo not found' });

    const { imagePath } = await processAndSaveImage(req.file.buffer, 'photo', {
      maxDim: MAX_PHOTO_DIM,
      quality: WEBP_PHOTO_QUALITY,
      preserveAlpha: false,
      makeThumb: false
    });
    const newFilename = path.basename(imagePath);

    try {
      const result = stmts.updatePhotoFilename.run(newFilename, id);
      if (result.changes === 0) {
        await safeUnlinkUpload(imagePath);
        return res.status(404).json({ error: 'Photo not found' });
      }
    } catch (dbErr) {
      await safeUnlinkUpload(imagePath);
      throw dbErr;
    }

    if (existing.filename && existing.filename !== newFilename) {
      await safeUnlinkUpload(`/uploads/${path.basename(existing.filename)}`);
    }

    const updated = stmts.getPhotoById.get(id);
    res.json(hydratePhotos([updated])[0]);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/photos/:id', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid photo ID' });

    const existing = stmts.getPhotoById.get(id);
    if (!existing) return res.status(404).json({ error: 'Photo not found' });

    stmts.deletePhoto.run(id);
    await safeUnlinkUpload(`/uploads/${path.basename(existing.filename)}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Weather configuration, geocoding, and 30-minute cached Open-Meteo forecast
const WEATHER_SETTING_KEY = 'weather_location';
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const WEATHER_FETCH_TIMEOUT_MS = 12000;
const ALLOWED_TEMP_UNITS = new Set(['fahrenheit', 'celsius']);

const US_STATE_ABBR = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA',
  Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA',
  Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA',
  Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO',
  Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ',
  'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH',
  Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC',
  'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT',
  Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'District of Columbia': 'DC'
};

let weatherCache = { key: null, data: null, fetchedAt: 0 };

function clearWeatherCache() {
  weatherCache = { key: null, data: null, fetchedAt: 0 };
}

function getWeatherCacheKey(config) {
  return `${config.latitude},${config.longitude},${config.unit}`;
}

function getSavedWeatherConfig() {
  const row = stmts.getSetting.get(WEATHER_SETTING_KEY);
  if (!row || !row.value) return null;
  const parsed = safeJsonParse(row.value, null);
  if (!parsed || typeof parsed !== 'object') return null;
  const lat = Number(parsed.latitude);
  const lon = Number(parsed.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    query: typeof parsed.query === 'string' ? parsed.query : '',
    display_name: typeof parsed.display_name === 'string' ? parsed.display_name : '',
    latitude: lat,
    longitude: lon,
    unit: ALLOWED_TEMP_UNITS.has(parsed.unit) ? parsed.unit : 'fahrenheit'
  };
}

function formatRegionLabel(admin1, countryCode) {
  if (!admin1) return countryCode || '';
  if (countryCode === 'US' && US_STATE_ABBR[admin1]) return US_STATE_ABBR[admin1];
  return admin1;
}

function formatOpenMeteoDisplayName(hit) {
  const name = (hit.name || '').trim();
  const countryCode = (hit.country_code || '').toUpperCase();
  const region = formatRegionLabel((hit.admin1 || '').trim(), countryCode);
  if (name && region && region.toLowerCase() !== name.toLowerCase()) {
    return `${name}, ${region}`;
  }
  if (name && countryCode) return `${name}, ${countryCode}`;
  return name || region || countryCode;
}

function formatNominatimDisplayName(hit, fallbackQuery) {
  const addr = hit.address || {};
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.hamlet || addr.county || '';
  const countryCode = (addr.country_code || '').toUpperCase();
  const state = addr.state || addr.region || '';
  const region = formatRegionLabel(state, countryCode);

  if (city && region && region.toLowerCase() !== city.toLowerCase()) {
    return `${city}, ${region}`;
  }
  if (city && countryCode) return `${city}, ${countryCode}`;
  if (typeof hit.display_name === 'string' && hit.display_name.trim()) {
    const parts = hit.display_name.split(',').map(p => p.trim()).filter(Boolean);
    return parts.slice(0, 2).join(', ');
  }
  return fallbackQuery;
}

async function geocodeLocation(query) {
  // 1. Try Open-Meteo Geocoding API first
  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
    const omRes = await fetch(omUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(WEATHER_FETCH_TIMEOUT_MS)
    });
    if (omRes.ok) {
      const omData = await omRes.json();
      if (omData && Array.isArray(omData.results) && omData.results.length > 0) {
        const hit = omData.results[0];
        const lat = Number(hit.latitude);
        const lon = Number(hit.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          return {
            display_name: formatOpenMeteoDisplayName(hit),
            latitude: Number(lat.toFixed(4)),
            longitude: Number(lon.toFixed(4))
          };
        }
      }
    }
  } catch (err) {
    console.warn('Open-Meteo geocoding lookup failed, falling back to Nominatim:', err.message);
  }

  // 2. Fall back to OpenStreetMap Nominatim (handles street addresses, ZIP+city, etc.)
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(query)}`;
  const nomRes = await fetch(nomUrl, {
    headers: {
      Accept: 'application/json',
      'Accept-Language': 'en',
      'User-Agent': 'Dressform/1.0 (self-hosted personal wardrobe app)'
    },
    signal: AbortSignal.timeout(WEATHER_FETCH_TIMEOUT_MS)
  });

  if (!nomRes.ok) {
    const err = new Error('Location lookup service is temporarily unavailable');
    err.status = 502;
    throw err;
  }

  const nomData = await nomRes.json();
  if (!Array.isArray(nomData) || nomData.length === 0) {
    return null;
  }

  const hit = nomData[0];
  const lat = Number(hit.lat);
  const lon = Number(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  return {
    display_name: formatNominatimDisplayName(hit, query),
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4))
  };
}

async function fetchForecastForConfig(config) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(config.latitude)}` +
    `&longitude=${encodeURIComponent(config.longitude)}` +
    `&current=temperature_2m,weather_code` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
    `&temperature_unit=${encodeURIComponent(config.unit)}` +
    `&timezone=auto&forecast_days=1`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(WEATHER_FETCH_TIMEOUT_MS)
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.error)) {
    const reason = data && data.reason ? data.reason : `Open-Meteo returned HTTP ${res.status}`;
    throw new Error(reason);
  }

  const currentTemp = Number(data?.current?.temperature_2m);
  const currentCode = Number(data?.current?.weather_code);
  const highTemp = Number(data?.daily?.temperature_2m_max?.[0]);
  const lowTemp = Number(data?.daily?.temperature_2m_min?.[0]);
  const precipProb = Number(data?.daily?.precipitation_probability_max?.[0] ?? 0);
  const dailyCode = Number(data?.daily?.weather_code?.[0] ?? currentCode);

  if (
    !Number.isFinite(currentTemp) ||
    !Number.isFinite(highTemp) ||
    !Number.isFinite(lowTemp)
  ) {
    throw new Error('Incomplete forecast payload from Open-Meteo');
  }

  const payload = {
    configured: true,
    available: true,
    stale: false,
    location: config,
    current: {
      temperature: Math.round(currentTemp),
      weather_code: Number.isFinite(currentCode) ? currentCode : 0
    },
    daily: {
      high: Math.round(highTemp),
      low: Math.round(lowTemp),
      precipitation_probability_max: Number.isFinite(precipProb) ? Math.round(precipProb) : 0,
      weather_code: Number.isFinite(dailyCode) ? dailyCode : 0
    },
    updated_at: new Date().toISOString()
  };

  weatherCache = {
    key: getWeatherCacheKey(config),
    data: payload,
    fetchedAt: Date.now()
  };

  return payload;
}

app.get('/api/weather', async (req, res, next) => {
  try {
    const config = getSavedWeatherConfig();
    if (!config) {
      return res.json({ configured: false });
    }

    const cacheKey = getWeatherCacheKey(config);
    if (
      weatherCache.data &&
      weatherCache.key === cacheKey &&
      Date.now() - weatherCache.fetchedAt < WEATHER_CACHE_TTL_MS
    ) {
      return res.json(weatherCache.data);
    }

    try {
      const fresh = await fetchForecastForConfig(config);
      return res.json(fresh);
    } catch (err) {
      console.warn('Weather fetch failed:', err.message);
      if (weatherCache.data && weatherCache.key === cacheKey) {
        return res.json({ ...weatherCache.data, stale: true });
      }
      return res.json({
        configured: true,
        available: false,
        location: config,
        error: err.message
      });
    }
  } catch (err) {
    next(err);
  }
});

app.post('/api/weather/location', async (req, res, next) => {
  try {
    const body = req.body || {};
    const existing = getSavedWeatherConfig();
    const rawUnit = body.unit !== undefined ? String(body.unit).toLowerCase() : (existing?.unit || 'fahrenheit');
    if (!ALLOWED_TEMP_UNITS.has(rawUnit)) {
      return res.status(400).json({ error: 'Unit must be fahrenheit or celsius' });
    }

    const query = body.query === undefined && existing
      ? existing.query
      : sanitizeString(body.query, 200);
    if (!query) {
      return res.status(400).json({ error: 'Please enter an address, city, or ZIP code' });
    }

    let resolved;
    if (
      existing &&
      existing.query.toLowerCase() === query.toLowerCase() &&
      Number.isFinite(existing.latitude) &&
      Number.isFinite(existing.longitude)
    ) {
      resolved = {
        display_name: existing.display_name,
        latitude: existing.latitude,
        longitude: existing.longitude
      };
    } else {
      resolved = await geocodeLocation(query);
      if (!resolved) {
        return res.status(404).json({ error: 'Location not found. Try a city, ZIP code, or address.' });
      }
    }

    const config = {
      query,
      display_name: resolved.display_name,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
      unit: rawUnit
    };

    stmts.upsertSetting.run(WEATHER_SETTING_KEY, JSON.stringify(config));
    clearWeatherCache();

    try {
      const fresh = await fetchForecastForConfig(config);
      return res.json(fresh);
    } catch (err) {
      console.warn('Initial weather fetch after saving location failed:', err.message);
      return res.json({
        configured: true,
        available: false,
        location: config,
        error: err.message
      });
    }
  } catch (err) {
    next(err);
  }
});

app.delete('/api/weather/location', (req, res) => {
  stmts.deleteSetting.run(WEATHER_SETTING_KEY);
  clearWeatherCache();
  res.json({ configured: false });
});

// Centralized error handler (prevents leaking stack traces and handles Multer/JSON errors cleanly)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Image exceeds 15 MB limit' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload too large' });
  }
  const status = err && Number.isInteger(err.status) ? err.status : 500;
  if (status >= 500) {
    console.error('Unhandled server error:', err);
  }
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
});

const server = app.listen(PORT, () => console.log(`Dressform running on port ${PORT}`));

let isShuttingDown = false;
function closeDbAndExit(code = 0) {
  try {
    db.close();
  } catch {
    // ignore close errors during exit
  }
  process.exit(code);
}

function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  const forceTimer = setTimeout(() => {
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    closeDbAndExit(0);
  }, 5000);
  if (typeof forceTimer.unref === 'function') forceTimer.unref();

  server.close(() => {
    clearTimeout(forceTimer);
    closeDbAndExit(0);
  });
  if (typeof server.closeIdleConnections === 'function') {
    server.closeIdleConnections();
  }
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
