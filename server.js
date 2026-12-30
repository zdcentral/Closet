const express = require('express');
const multer = require('multer');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'closet.db'));
db.pragma('journal_mode = WAL');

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
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS outfits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    item_ids TEXT NOT NULL,
    seasons TEXT DEFAULT '[]',
    tags TEXT DEFAULT '[]',
    notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Safe migrations for existing databases
const existingCols = db.prepare('PRAGMA table_info(items)').all().map(c => c.name);
if (!existingCols.includes('height')) {
  db.exec('ALTER TABLE items ADD COLUMN height REAL DEFAULT NULL');
}
if (!existingCols.includes('rotation')) {
  db.exec('ALTER TABLE items ADD COLUMN rotation REAL DEFAULT 0');
}
if (!existingCols.includes('warp_points')) {
  db.exec('ALTER TABLE items ADD COLUMN warp_points TEXT DEFAULT NULL');
}
if (!existingCols.includes('crop_top')) {
  db.exec('ALTER TABLE items ADD COLUMN crop_top REAL DEFAULT 0');
}
if (!existingCols.includes('crop_bottom')) {
  db.exec('ALTER TABLE items ADD COLUMN crop_bottom REAL DEFAULT 0');
}
if (!existingCols.includes('avatar_mask')) {
  db.exec('ALTER TABLE items ADD COLUMN avatar_mask TEXT DEFAULT NULL');
}
if (!existingCols.includes('layer_mask')) {
  db.exec('ALTER TABLE items ADD COLUMN layer_mask TEXT DEFAULT NULL');
}
if (!existingCols.includes('split_config')) {
  db.exec('ALTER TABLE items ADD COLUMN split_config TEXT DEFAULT NULL');
}

const outfitCols = db.prepare('PRAGMA table_info(outfits)').all().map(c => c.name);
if (!outfitCols.includes('tags')) {
  db.exec("ALTER TABLE outfits ADD COLUMN tags TEXT DEFAULT '[]'");
}

const CATEGORY_DEFAULTS = {
  shoes:     { offset_x: 32, offset_y: 80, width: 36, z_index: 10 },
  bottom:    { offset_x: 26, offset_y: 46, width: 48, z_index: 20 },
  top:       { offset_x: 24, offset_y: 20, width: 52, z_index: 30 },
  outerwear: { offset_x: 21, offset_y: 18, width: 58, z_index: 40 },
  accessory: { offset_x: 37, offset_y: 8,  width: 26, z_index: 50 }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const prefix = req.path.includes('avatar') ? 'avatar' : 'item';
    cb(null, `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, 'public')));

const parseItem = (row) => ({
  ...row,
  seasons: JSON.parse(row.seasons || '[]'),
  rotation: Number(row.rotation) || 0,
  warp_points: row.warp_points ? JSON.parse(row.warp_points) : null,
  crop_top: Number(row.crop_top) || 0,
  crop_bottom: Number(row.crop_bottom) || 0,
  avatar_mask: row.avatar_mask ? JSON.parse(row.avatar_mask) : [],
  layer_mask: row.layer_mask ? JSON.parse(row.layer_mask) : [],
  split_config: row.split_config ? JSON.parse(row.split_config) : null
});

const parseOutfit = (row) => ({
  ...row,
  item_ids: JSON.parse(row.item_ids || '[]'),
  seasons: JSON.parse(row.seasons || '[]'),
  tags: JSON.parse(row.tags || '[]')
});

app.get('/api/state', (req, res) => {
  const avatarRow = db.prepare("SELECT value FROM settings WHERE key = 'avatar_path'").get();
  const items = db.prepare('SELECT * FROM items ORDER BY created_at DESC').all().map(parseItem);
  const outfits = db.prepare('SELECT * FROM outfits ORDER BY created_at DESC').all().map(parseOutfit);
  res.json({
    avatar: avatarRow ? avatarRow.value : null,
    items,
    outfits
  });
});

app.post('/api/avatar', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

  const old = db.prepare("SELECT value FROM settings WHERE key = 'avatar_path'").get();
  if (old && old.value) {
    const oldFile = path.join(UPLOADS_DIR, path.basename(old.value));
    if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
  }

  const newPath = `/uploads/${req.file.filename}`;
  db.prepare("INSERT INTO settings (key, value) VALUES ('avatar_path', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(newPath);
  res.json({ avatar: newPath });
});

app.post('/api/items', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

  const { name, category, color = '', warmth = 3, location = 'Main Closet', seasons = '[]' } = req.body;
  if (!name || !category) return res.status(400).json({ error: 'Name and category are required' });

  const defaults = CATEGORY_DEFAULTS[category] || CATEGORY_DEFAULTS.top;
  const imagePath = `/uploads/${req.file.filename}`;

  const stmt = db.prepare(`
    INSERT INTO items (name, category, image_path, seasons, color, warmth, location, offset_x, offset_y, width, height, rotation, z_index, warp_points, crop_top, crop_bottom, avatar_mask, layer_mask, split_config)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, NULL, 0, 0, NULL, NULL, NULL)
  `);
  const info = stmt.run(
    name.trim(),
    category,
    imagePath,
    seasons,
    color.trim(),
    Number(warmth) || 3,
    location.trim() || 'Main Closet',
    defaults.offset_x,
    defaults.offset_y,
    defaults.width,
    defaults.z_index
  );

  const created = db.prepare('SELECT * FROM items WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(parseItem(created));
});

app.put('/api/items/:id', (req, res) => {
  const { name, category, seasons, color, warmth, location } = req.body;
  db.prepare(`
    UPDATE items
    SET name = ?, category = ?, seasons = ?, color = ?, warmth = ?, location = ?
    WHERE id = ?
  `).run(
    name.trim(),
    category,
    JSON.stringify(seasons || []),
    (color || '').trim(),
    Number(warmth) || 3,
    (location || '').trim(),
    req.params.id
  );
  const updated = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Item not found' });
  res.json(parseItem(updated));
});

app.patch('/api/items/:id/transform', (req, res) => {
  const {
    offset_x,
    offset_y,
    width,
    height,
    rotation = 0,
    z_index,
    warp_points,
    crop_top = 0,
    crop_bottom = 0,
    avatar_mask = [],
    layer_mask = [],
    split_config = null
  } = req.body;

  db.prepare(`
    UPDATE items
    SET offset_x = ?, offset_y = ?, width = ?, height = ?, rotation = ?, z_index = ?, warp_points = ?, crop_top = ?, crop_bottom = ?, avatar_mask = ?, layer_mask = ?, split_config = ?
    WHERE id = ?
  `).run(
    Number(offset_x),
    Number(offset_y),
    Number(width),
    height !== null && height !== undefined ? Number(height) : null,
    Number(rotation) || 0,
    Number(z_index),
    warp_points ? JSON.stringify(warp_points) : null,
    Number(crop_top) || 0,
    Number(crop_bottom) || 0,
    Array.isArray(avatar_mask) && avatar_mask.length ? JSON.stringify(avatar_mask) : null,
    Array.isArray(layer_mask) && layer_mask.length ? JSON.stringify(layer_mask) : null,
    split_config ? JSON.stringify(split_config) : null,
    req.params.id
  );

  const updated = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Item not found' });
  res.json(parseItem(updated));
});

app.delete('/api/items/:id', (req, res) => {
  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  const filePath = path.join(UPLOADS_DIR, path.basename(item.image_path));
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  db.prepare('DELETE FROM items WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

app.post('/api/outfits', (req, res) => {
  const { name, item_ids = [], seasons = [], tags = [], notes = '' } = req.body;
  if (!name || !item_ids.length) return res.status(400).json({ error: 'Outfit name and at least one item required' });

  const info = db.prepare(`
    INSERT INTO outfits (name, item_ids, seasons, tags, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(name.trim(), JSON.stringify(item_ids), JSON.stringify(seasons), JSON.stringify(tags), notes.trim());

  const created = db.prepare('SELECT * FROM outfits WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(parseOutfit(created));
});

app.put('/api/outfits/:id', (req, res) => {
  const { name, item_ids = [], tags = [], notes = '' } = req.body;
  if (!name || !item_ids.length) return res.status(400).json({ error: 'Outfit name and at least one item required' });

  db.prepare(`
    UPDATE outfits
    SET name = ?, item_ids = ?, tags = ?, notes = ?
    WHERE id = ?
  `).run(name.trim(), JSON.stringify(item_ids), JSON.stringify(tags), notes.trim(), req.params.id);

  const updated = db.prepare('SELECT * FROM outfits WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Outfit not found' });
  res.json(parseOutfit(updated));
});

app.delete('/api/outfits/:id', (req, res) => {
  db.prepare('DELETE FROM outfits WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

app.listen(PORT, () => console.log(`My Closet running on port ${PORT}`));
