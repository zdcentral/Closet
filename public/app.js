(() => {
  'use strict';

  const DEFAULT_OUTFIT_TAGS = ['Work', 'Casual', 'Comfy', 'Cute', 'Date Night'];

  const HEADER_AFFIRMATIONS = [
    'Hello Sunshine',
    'Looking good today',
    "You've got this",
    'Ready to shine',
    'Main character energy',
    'Effortlessly iconic',
    'Dressed to delight',
    'Good vibes only',
    'Today is yours',
    'Simply radiant',
    'Pure magic today',
    'Feeling fabulous',
    'Style icon alert',
    'Own the room',
    'Bright and bold',
    'You look amazing',
    'Confidence looks good',
    'Best dressed energy',
    'Shine on today',
    'Hello gorgeous',
    'Unstoppable today',
    'Chic as ever',
    'Golden hour vibes',
    'So effortlessly cool',
    'Bring the sparkle',
    'Dress for joy',
    'Feeling unstoppable',
    'Glow getter',
    'Head turner today',
    'Make it iconic',
    'Cute and cozy',
    'Radiant as always',
    'Stepping out strong',
    'Fresh fit energy',
    'You nailed it',
    'Sparkle a little',
    'Good day ahead',
    'Bold and brilliant',
    'Effortless charm',
    'Keep glowing',
    'Always in style',
    'Sweetest vibes',
    'Ready for anything',
    'Pure confidence',
    'Smiling looks great',
    'Totally thriving',
    'Hello lovely',
    'Dress the mood',
    'You do you',
    'Classic perfection',
    'Simply stunning',
    'Joy looks good',
    'Walk with pride',
    'Stay golden',
    'Star of today',
    'Born to stand out',
    'Cozy and confident',
    'Looking sharp',
    'Slay the day',
    'Warmth and grace',
    'So put together',
    'Magic in motion',
    'Light up today',
    'Happy looks good',
    'Trendsetter energy',
    'Feeling inspired',
    'Ready to roll',
    'Absolutely glowing',
    'Chic and cheerful',
    'Today feels lucky',
    'Kind and stylish',
    'Flawless vibes',
    'Sunshine state',
    'Dressed with love',
    'Dream big today',
    'Effortlessly you',
    'Top tier style',
    'Grace and grit',
    'Brighten the room',
    'So much charm',
    'Keep shining bright',
    'Lovely as ever',
    'Style on point',
    'Vibe check passed',
    'Ready to dazzle',
    'Joyful and bold',
    'Feeling brand new',
    'Timeless energy',
    'Hello superstar',
    'Good things coming',
    'Naturally radiant',
    'Peak cozy chic',
    'Make today count',
    'Simply the best',
    'Wearing it well',
    'Fearless and fun',
    'Glow all day',
    'Polished and proud',
    'Here comes trouble',
    'Best day yet'
  ];

  const WARP_GRID_PRESETS = [2, 3, 4, 5, 6, 8];
  const ALLOWED_WARP_LENGTHS = new Set([4, 9, 16, 25, 36, 64]);
  const DEFAULT_WARP_GRID_SIZE = 4;
  const STAGE_W = 720;
  const STAGE_H = 1280;
  const STAGE_RATIO = STAGE_W / STAGE_H;

  const scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = STAGE_W;
  scratchCanvas.height = STAGE_H;
  const scratchCtx = scratchCanvas.getContext('2d');

  // Offscreen ghost layer for fast incremental mask_under erasing
  const underGhostCanvas = document.createElement('canvas');
  underGhostCanvas.width = STAGE_W;
  underGhostCanvas.height = STAGE_H;
  const underGhostCtx = underGhostCanvas.getContext('2d');

  const CLOTHING_SLOTS = [
    { id: 'outerwear', label: 'Outerwear', cycleLabel: 'Jacket',     categories: ['outerwear'] },
    { id: 'overshirt', label: 'Overshirt', cycleLabel: 'Overshirt',  categories: ['overshirt'] },
    { id: 'top',       label: 'Top',       cycleLabel: 'Undershirt', categories: ['top'] },
    { id: 'bottom',    label: 'Bottom',    cycleLabel: 'Bottom',     categories: ['bottom'] },
    { id: 'shoes',     label: 'Shoes',     cycleLabel: 'Shoes',      categories: ['shoes'] }
  ];

  const EXTRA_CATEGORY_OPTIONS = [
    { id: 'top',       label: 'Undershirt' },
    { id: 'overshirt', label: 'Overshirt' },
    { id: 'outerwear', label: 'Jacket' },
    { id: 'bottom',    label: 'Bottom' },
    { id: 'dress',     label: 'Dress' }
  ];
  const CLOTHING_CATEGORY_SET = new Set(EXTRA_CATEGORY_OPTIONS.map(o => o.id));

  const SLOT_ORDER_WEIGHT = { shoes: 0, bottom: 1, top: 2, overshirt: 3, outerwear: 4 };

  function emptyEquipped() {
    return {
      outerwear: null,
      overshirt: null,
      top: null,
      bottom: null,
      shoes: null,
      accessories: [null]
    };
  }

  const AVATAR_VARIANTS = [
    { id: 'base',             label: 'Base (Undergarments)', desc: 'Default / Fallback', clearable: false },
    { id: 'top_mannequin',    label: 'Top Mannequin',        desc: 'Used when wearing a top or outerwear', clearable: true },
    { id: 'bottom_mannequin', label: 'Bottom Mannequin',     desc: 'Used when wearing bottoms', clearable: true },
    { id: 'full_mannequin',   label: 'Full Mannequin',       desc: 'Used when wearing top + bottom or a dress', clearable: true }
  ];

  function emptyAvatars() {
    return { base: null, top_mannequin: null, bottom_mannequin: null, full_mannequin: null };
  }

  const THEME_STORAGE_KEY = 'closet_theme';
  const THEME_PALETTES = [
    { id: 'rosewater', name: 'Rosewater',        mode: 'light', swatches: ['#FAF6F1', '#8E2942', '#F6E6EA'] },
    { id: 'matcha',    name: 'Matcha & Oat',     mode: 'light', swatches: ['#F6F7F2', '#3F624C', '#E6EFE7'] },
    { id: 'chambray',  name: 'Chambray & Linen', mode: 'light', swatches: ['#F5F7FB', '#3C5488', '#E8EEF9'] },
    { id: 'espresso',  name: 'Espresso Velvet',  mode: 'dark',  swatches: ['#181415', '#B85A73', '#38242A'] },
    { id: 'starlight', name: 'Starlight Slate',  mode: 'dark',  swatches: ['#131720', '#6E85C7', '#252E44'] }
  ];
  const VALID_THEME_IDS = new Set(THEME_PALETTES.map(p => p.id));
  let currentTheme = VALID_THEME_IDS.has(document.documentElement.dataset.theme)
    ? document.documentElement.dataset.theme
    : 'rosewater';

  const MOBILE_MQ = window.matchMedia('(max-width: 768px)');
  const isMobileViewport = () => MOBILE_MQ.matches;

  let state = { avatar: null, avatars: emptyAvatars(), theme: currentTheme, hidden_outfit_tags: [], items: [], outfits: [] };
  const itemsById = new Map();
  let equipped = emptyEquipped();
  const activeVariants = new Map(); // itemId -> variantId (absent/null = Default)
  let modalOutfitSlots = emptyEquipped();
  let modalOutfitVariantMap = {};
  let modalExtraCategories = new Set();
  let activeTab = 'outfits';     // 'outfits' | 'style' | 'closet'
  let activeOutfitTagFilter = '';
  let activeEquippedOutfitId = null;
  const shuffledHistoryByFilter = Object.create(null);
  let openActionMenuOutfit = null;
  let sheetDetent = 'split';     // 'collapsed' | 'fit' | 'split' | 'expanded'
  let sheetSnapTimer = 0;
  let modalSelectedTags = new Set();
  let sessionCustomTags = [];
  let isEditingOutfitTags = false;
  let stagedOutfitPhotoFile = null;
  let stagedOutfitPhotoUrl = null;
  let styleFiltersOpen = !isMobileViewport();
  let fitBodyOpen = true;
  let fitMode = false;
  let fitSubMode = 'box';        // 'box' | 'warp' | 'erase' | 'mask_under'
  let activePairSide = 'left';   // 'left' | 'right'
  let mirrorMode = true;
  let brushSize = 3.5;
  let selectedFitItemId = null;
  let isDraggingWarp = false;

  const imageCache = new Map();
  const failedImageUrls = new Set();
  const warpedCache = new Map(); // item.id -> { key, canvas }
  let activeDragCleanup = null;

  // Active overlay DOM references for zero-allocation in-place updates during drags
  let overlayRefs = null;
  let cachedOverlayRect = null;

  // rAF render scheduler
  let rafId = 0;
  const pendingRender = { avatar: false, clothing: false, overlay: false };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));
  }

  function safeUploadUrl(url) {
    if (typeof url !== 'string') return '';
    return url.startsWith('/uploads/') ? escapeHtml(url) : '';
  }

  function debounce(fn, delayMs) {
    let timer = 0;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delayMs);
    };
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, options);
    let data = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await res.json().catch(() => null);
    }
    if (!res.ok) {
      const msg = (data && data.error) ? data.error : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  function rebuildItemIndex() {
    itemsById.clear();
    for (let i = 0; i < state.items.length; i++) {
      itemsById.set(state.items[i].id, state.items[i]);
    }
  }

  function getItemById(id) {
    return id ? itemsById.get(id) || null : null;
  }

  function getItemVariants(item) {
    return (item && Array.isArray(item.variants)) ? item.variants : [];
  }

  function getActiveVariant(item) {
    if (!item) return null;
    const vId = activeVariants.get(item.id);
    if (!vId) return null;
    const found = getItemVariants(item).find(v => v.id === vId) || null;
    if (!found) activeVariants.delete(item.id);
    return found;
  }

  function getActiveFitTarget(item) {
    if (!item) return null;
    return getActiveVariant(item) || item;
  }

  function getEffectiveItem(item) {
    if (!item) return null;
    const v = getActiveVariant(item);
    if (!v) return item;
    return {
      ...item,
      image_path: v.image_path || item.image_path,
      thumb_path: v.thumb_path || v.image_path || item.thumb_path || item.image_path,
      offset_x: v.offset_x,
      offset_y: v.offset_y,
      width: v.width,
      height: v.height,
      rotation: v.rotation,
      z_index: v.z_index,
      warp_points: v.warp_points,
      avatar_mask: v.avatar_mask,
      layer_mask: v.layer_mask,
      split_config: v.split_config,
      active_variant_id: v.id,
      active_variant_label: v.label
    };
  }

  function getThumbUrl(item) {
    return safeUploadUrl(item.thumb_path || item.image_path);
  }

  function getVariantThumbUrl(item, variantId = null) {
    if (!item) return '';
    if (variantId) {
      const v = getItemVariants(item).find(vr => vr.id === Number(variantId));
      if (v && (v.thumb_path || v.image_path)) {
        return safeUploadUrl(v.thumb_path || v.image_path);
      }
    }
    return getThumbUrl(item);
  }

  function pruneActiveVariants() {
    for (const [itemId, variantId] of activeVariants.entries()) {
      const item = getItemById(itemId);
      if (!item || !getItemVariants(item).some(v => v.id === variantId)) {
        activeVariants.delete(itemId);
      }
    }
  }

  function getActiveVariantMapForItems(itemIds) {
    const map = {};
    for (const id of itemIds || []) {
      const item = getItemById(id);
      const v = item ? getActiveVariant(item) : null;
      if (v) map[String(item.id)] = v.id;
    }
    return map;
  }

  function filterVariantMapForItems(rawMap, itemIds) {
    const allowed = new Set((itemIds || []).map(Number));
    const out = {};
    if (!rawMap || typeof rawMap !== 'object') return out;
    for (const [k, v] of Object.entries(rawMap)) {
      const itemId = Number(k);
      const varId = Number(v);
      if (!allowed.has(itemId) || !Number.isInteger(varId) || varId <= 0) continue;
      const item = getItemById(itemId);
      if (item && getItemVariants(item).some(vr => vr.id === varId)) {
        out[String(itemId)] = varId;
      }
    }
    return out;
  }

  function applyOutfitVariantMap(variantMap) {
    activeVariants.clear();
    if (!variantMap || typeof variantMap !== 'object') return;
    for (const [k, v] of Object.entries(variantMap)) {
      const itemId = Number(k);
      const varId = Number(v);
      const item = getItemById(itemId);
      if (item && getItemVariants(item).some(vr => vr.id === varId)) {
        activeVariants.set(itemId, varId);
      }
    }
  }

  function evictItemCaches(item) {
    if (!item) return;
    warpedCache.delete(item.id);
    activeVariants.delete(item.id);
    if (item.image_path) {
      imageCache.delete(item.image_path);
      failedImageUrls.delete(item.image_path);
    }
    if (item.thumb_path) {
      imageCache.delete(item.thumb_path);
      failedImageUrls.delete(item.thumb_path);
    }
    for (const v of getItemVariants(item)) {
      if (v.image_path) {
        imageCache.delete(v.image_path);
        failedImageUrls.delete(v.image_path);
      }
      if (v.thumb_path) {
        imageCache.delete(v.thumb_path);
        failedImageUrls.delete(v.thumb_path);
      }
    }
  }

  function scheduleStageRender({ avatar = false, clothing = false, overlay = false } = {}) {
    if (avatar) pendingRender.avatar = true;
    if (clothing) pendingRender.clothing = true;
    if (overlay) pendingRender.overlay = true;
    if (rafId) return;
    rafId = requestAnimationFrame(flushStageRender);
  }

  function flushStageRender() {
    rafId = 0;
    const doAvatar = pendingRender.avatar;
    const doClothing = pendingRender.clothing;
    const doOverlay = pendingRender.overlay;
    pendingRender.avatar = false;
    pendingRender.clothing = false;
    pendingRender.overlay = false;

    if (!doAvatar && !doClothing && !doOverlay) return;
    const activeItems = getEquippedItemsSorted();
    if (doAvatar) renderAvatarCanvas(activeItems);
    if (doClothing) renderClothingCanvas(activeItems);
    if (doOverlay) renderFitOverlay(activeItems);
  }

  function syncStagePills(activeItems) {
    const fitBtn = $('quickToggleFitBtn');
    const clearBtn = $('clearStageBtn');
    const items = activeItems || getEquippedItemsSorted();
    if (fitBtn) {
      fitBtn.classList.toggle('is-active', fitMode);
      fitBtn.setAttribute('aria-pressed', String(fitMode));
    }
    if (clearBtn) {
      clearBtn.classList.toggle('is-empty', items.length === 0);
    }
  }

  function renderStage() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    pendingRender.avatar = false;
    pendingRender.clothing = false;
    pendingRender.overlay = false;

    const activeItems = getEquippedItemsSorted();
    renderAvatarCanvas(activeItems);
    renderClothingCanvas(activeItems);
    renderFitOverlay(activeItems);
    syncStagePills(activeItems);
  }

  function getAllOutfitTags() {
    const hidden = new Set(
      (Array.isArray(state.hidden_outfit_tags) ? state.hidden_outfit_tags : [])
        .map(t => String(t || '').trim().toLowerCase())
    );
    const tagMap = new Map();
    const addTag = (t) => {
      const clean = String(t || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!tagMap.has(key)) tagMap.set(key, clean);
    };
    DEFAULT_OUTFIT_TAGS.forEach(t => {
      if (!hidden.has(t.toLowerCase())) addTag(t);
    });
    state.outfits.forEach(o => (o.tags || []).forEach(addTag));
    sessionCustomTags.forEach(addTag);
    modalSelectedTags.forEach(addTag);
    return Array.from(tagMap.values());
  }

  function rotateStagePoint(px, py, cx, cy, deg) {
    if (!deg) return [px, py];
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = (px - cx) * STAGE_RATIO;
    const dy = py - cy;
    return [
      cx + (dx * cos - dy * sin) / STAGE_RATIO,
      cy + (dx * sin + dy * cos)
    ];
  }

  function getEquippedSlotForItem(id) {
    if (!id) return null;
    if (equipped.outerwear === id) return 'outerwear';
    if (equipped.overshirt === id) return 'overshirt';
    if (equipped.top === id) return 'top';
    if (equipped.bottom === id) return 'bottom';
    if (equipped.shoes === id) return 'shoes';
    if (equipped.accessories.includes(id)) return 'accessory';
    return null;
  }

  function isItemEquipped(id) {
    return getEquippedSlotForItem(id) !== null;
  }

  function getItemCategories(item) {
    if (!item || !item.category) return [];
    const cats = [item.category];
    if (Array.isArray(item.extra_categories)) {
      for (const c of item.extra_categories) {
        if (c && !cats.includes(c)) cats.push(c);
      }
    }
    return cats;
  }

  function canItemMaskUnder(item) {
    if (!item) return false;
    const slot = getEquippedSlotForItem(item.id);
    if (slot) return slot === 'outerwear' || slot === 'overshirt';
    return item.category === 'outerwear' || item.category === 'overshirt';
  }

  const DIRECT_EQUIP_SLOTS = new Set(['outerwear', 'overshirt', 'top', 'bottom', 'shoes']);

  function clearItemFromOtherClothingSlots(targetSlotId, itemId) {
    if (!itemId) return;
    for (const slot of CLOTHING_SLOTS) {
      if (slot.id !== targetSlotId && equipped[slot.id] === itemId) {
        equipped[slot.id] = null;
      }
    }
  }

  function equipItemForTryOn(item) {
    if (!item) return;
    if (item.category === 'accessory') {
      if (!equipped.accessories.includes(item.id)) {
        const emptyIdx = equipped.accessories.indexOf(null);
        if (emptyIdx >= 0) {
          equipped.accessories[emptyIdx] = item.id;
        } else {
          equipped.accessories.push(item.id);
        }
      }
      return;
    }
    let targetSlot = DIRECT_EQUIP_SLOTS.has(item.category) ? item.category : null;
    if (!targetSlot) {
      const cats = getItemCategories(item);
      targetSlot = cats.find(c => DIRECT_EQUIP_SLOTS.has(c)) || (item.category === 'dress' ? 'top' : null);
    }
    if (!targetSlot) return;
    clearItemFromOtherClothingSlots(targetSlot, item.id);
    equipped[targetSlot] = item.id;
  }

  function removeItemFromEquipped(id) {
    if (equipped.outerwear === id) equipped.outerwear = null;
    if (equipped.overshirt === id) equipped.overshirt = null;
    if (equipped.top === id) equipped.top = null;
    if (equipped.bottom === id) equipped.bottom = null;
    if (equipped.shoes === id) equipped.shoes = null;
    equipped.accessories = equipped.accessories.filter(accId => accId !== id);
    if (!equipped.accessories.length) equipped.accessories = [null];
  }

  function isItemCompatibleWithSlot(item, slotId) {
    if (!item) return false;
    if (slotId === 'accessory') return item.category === 'accessory';
    return getItemCategories(item).includes(slotId);
  }

  function reconcileEquippedCategory(item) {
    if (!item) return;
    const currentSlot = getEquippedSlotForItem(item.id);
    if (!currentSlot) return;
    if (!isItemCompatibleWithSlot(item, currentSlot)) {
      removeItemFromEquipped(item.id);
      equipItemForTryOn(item);
    }
    if (selectedFitItemId === item.id) {
      const eff = getEffectiveItem(item);
      if (fitSubMode === 'mask_under' && !canItemMaskUnder(item)) fitSubMode = 'box';
      if (fitSubMode === 'warp' && eff.split_config) fitSubMode = 'box';
    }
  }

  function pruneEquippedMissingItems() {
    const seenClothing = new Set();
    for (const slot of CLOTHING_SLOTS) {
      const id = equipped[slot.id];
      if (!id) continue;
      const item = getItemById(id);
      if (!item || !isItemCompatibleWithSlot(item, slot.id) || seenClothing.has(id)) {
        equipped[slot.id] = null;
      } else {
        seenClothing.add(id);
      }
    }
    const validAcc = [];
    for (const id of equipped.accessories || []) {
      if (!id) continue;
      const item = getItemById(id);
      if (item && item.category === 'accessory' && !validAcc.includes(id)) {
        validAcc.push(id);
      }
    }
    equipped.accessories = validAcc.length ? validAcc : [null];
    if (selectedFitItemId && !getItemById(selectedFitItemId)) {
      selectedFitItemId = null;
    }
  }

  function normalizeSlotsObject(rawSlots, fallbackItemIds = []) {
    if (rawSlots && typeof rawSlots === 'object') {
      const seenClothing = new Set();
      const validId = (id) => {
        if (!id || seenClothing.has(id) || !getItemById(id)) return null;
        seenClothing.add(id);
        return id;
      };
      const rawAcc = Array.isArray(rawSlots.accessory_ids)
        ? rawSlots.accessory_ids
        : (rawSlots.accessory_id ? [rawSlots.accessory_id] : []);
      const acc = [];
      for (const id of rawAcc) {
        if (id && getItemById(id) && !acc.includes(id)) acc.push(id);
      }
      const top = validId(rawSlots.top);
      const outerwear = validId(rawSlots.outerwear);
      const overshirt = validId(rawSlots.overshirt);
      const bottom = validId(rawSlots.bottom);
      const shoes = validId(rawSlots.shoes);
      return {
        outerwear,
        overshirt,
        top,
        bottom,
        shoes,
        accessories: acc.length ? acc : [null]
      };
    }

    const res = emptyEquipped();
    const acc = [];
    for (const id of fallbackItemIds || []) {
      const item = getItemById(id);
      if (!item) continue;
      if (item.category === 'shoes' && !res.shoes) res.shoes = id;
      else if (item.category === 'bottom' && !res.bottom) res.bottom = id;
      else if (item.category === 'overshirt') {
        if (!res.overshirt) res.overshirt = id;
        else if (!res.top && res.overshirt !== id) res.top = id;
      } else if (item.category === 'dress') {
        if (!res.top) res.top = id;
      } else if (item.category === 'top') {
        if (!res.top) res.top = id;
        else if (!res.overshirt && res.top !== id) res.overshirt = id;
      } else if (item.category === 'outerwear') {
        if (!res.outerwear) res.outerwear = id;
        else if (!res.overshirt && res.outerwear !== id) {
          res.overshirt = res.outerwear;
          res.outerwear = id;
        }
      } else if (item.category === 'accessory') {
        if (!acc.includes(id)) acc.push(id);
      }
    }
    res.accessories = acc.length ? acc : [null];
    return res;
  }

  function slotsToPayload(slotObj) {
    const accessories = [];
    for (const id of slotObj.accessories || []) {
      if (id && !accessories.includes(id)) accessories.push(id);
    }
    const seenClothing = new Set();
    const claim = (id) => {
      if (!id || seenClothing.has(id)) return null;
      seenClothing.add(id);
      return id;
    };
    const top = claim(slotObj.top);
    const outerwear = claim(slotObj.outerwear);
    const overshirt = claim(slotObj.overshirt);
    const bottom = claim(slotObj.bottom);
    const shoes = claim(slotObj.shoes);

    const slots = {
      shoes,
      bottom,
      top,
      overshirt,
      outerwear,
      accessory_ids: accessories
    };

    const item_ids = [];
    for (const id of [slots.shoes, slots.bottom, slots.top, slots.overshirt, slots.outerwear, ...slots.accessory_ids]) {
      if (id && !item_ids.includes(id)) item_ids.push(id);
    }
    return { slots, item_ids };
  }

  // =====================================================================
  // Fit Persistence Manager (debounced auto-save, flush-on-boundary, race guard)
  // =====================================================================
  const dirtyFitItemIds = new Set();
  const fitSaveTimers = new Map();
  const fitSaveSeq = new Map();
  const inFlightFitSaves = new Set();
  let loadStateSeq = 0;
  let isInteractingWithFit = false;
  let saveBtnResetTimer = 0;

  function isFiniteNumInRange(val, min, max) {
    return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
  }

  function buildValidatedTransformPayload(item, target = null) {
    const src = target || item;
    if (!item || !item.id || !src) return null;
    const offset_x = Number(src.offset_x);
    const offset_y = Number(src.offset_y);
    const width = Number(src.width);
    const height = (src.height !== null && src.height !== undefined) ? Number(src.height) : null;
    const rotation = Number(src.rotation || 0);
    const z_index = Number(src.z_index);

    if (
      !isFiniteNumInRange(offset_x, -200, 300) ||
      !isFiniteNumInRange(offset_y, -200, 300) ||
      !isFiniteNumInRange(width, 1, 300) ||
      (height !== null && !isFiniteNumInRange(height, 1, 300)) ||
      !isFiniteNumInRange(rotation, -360, 360) ||
      !isFiniteNumInRange(z_index, 0, 1000)
    ) {
      return null;
    }

    let warp_points = null;
    if (src.warp_points !== null && src.warp_points !== undefined) {
      if (!Array.isArray(src.warp_points) || !ALLOWED_WARP_LENGTHS.has(src.warp_points.length)) {
        return null;
      }
      for (const pt of src.warp_points) {
        if (!pt || !isFiniteNumInRange(Number(pt.x), -5, 5) || !isFiniteNumInRange(Number(pt.y), -5, 5)) {
          return null;
        }
      }
      warp_points = src.warp_points;
    }

    let split_config = null;
    if (supportsPairMode(item) && src.split_config) {
      const cfg = src.split_config;
      const validPiece = (p) => (
        p &&
        isFiniteNumInRange(Number(p.offset_x), -200, 300) &&
        isFiniteNumInRange(Number(p.offset_y), -200, 300) &&
        isFiniteNumInRange(Number(p.width), 1, 300) &&
        isFiniteNumInRange(Number(p.height), 1, 300) &&
        isFiniteNumInRange(Number(p.rotation || 0), -360, 360)
      );
      if (
        (cfg.mode !== 'split' && cfg.mode !== 'mirror') ||
        !isFiniteNumInRange(Number(cfg.splitX ?? 0.5), 0.1, 0.9) ||
        !validPiece(cfg.left) ||
        !validPiece(cfg.right)
      ) {
        return null;
      }
      split_config = cfg;
    }

    return {
      offset_x,
      offset_y,
      width,
      height,
      rotation,
      z_index,
      warp_points,
      avatar_mask: Array.isArray(src.avatar_mask) ? src.avatar_mask : [],
      layer_mask: Array.isArray(src.layer_mask) ? src.layer_mask : [],
      split_config
    };
  }

  function updateSaveFitButtonStatus(status) {
    const btn = $('saveFitBtn');
    if (!btn) return;
    clearTimeout(saveBtnResetTimer);
    if (status === 'saving') {
      btn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u21BB</span><span>Saving...</span>';
    } else if (status === 'saved') {
      btn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u2713</span><span>Saved</span>';
      saveBtnResetTimer = setTimeout(() => {
        if (!dirtyFitItemIds.size && !inFlightFitSaves.size) {
          btn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u2713</span><span>Save Item Position</span>';
        }
      }, 1400);
    } else if (status === 'error') {
      btn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u26A0\uFE0E</span><span>Save Failed — Retry</span>';
    } else {
      btn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u2713</span><span>Save Item Position</span>';
    }
  }

  async function persistItemTransform(itemId, { keepalive = false, showFeedback = true } = {}) {
    const timer = fitSaveTimers.get(itemId);
    if (timer) {
      clearTimeout(timer);
      fitSaveTimers.delete(itemId);
    }

    const item = getItemById(itemId);
    if (!item) {
      dirtyFitItemIds.delete(itemId);
      return true;
    }

    const activeVar = getActiveVariant(item);
    const targetVariantId = activeVar ? activeVar.id : null;
    const target = activeVar || item;

    const payload = buildValidatedTransformPayload(item, target);
    if (!payload) {
      console.warn('Refused to persist invalid transform payload for item', itemId);
      dirtyFitItemIds.delete(itemId);
      return false;
    }

    const seqKey = `${itemId}:${targetVariantId || 'default'}`;
    const seq = (fitSaveSeq.get(seqKey) || 0) + 1;
    fitSaveSeq.set(seqKey, seq);
    dirtyFitItemIds.delete(itemId);
    inFlightFitSaves.add(itemId);
    if (showFeedback && itemId === selectedFitItemId) {
      updateSaveFitButtonStatus('saving');
    }

    const url = targetVariantId
      ? `/api/items/${encodeURIComponent(itemId)}/variants/${encodeURIComponent(targetVariantId)}/transform`
      : `/api/items/${encodeURIComponent(itemId)}/transform`;
    const bodyStr = JSON.stringify(payload);

    if (keepalive) {
      const useKeepalive = bodyStr.length <= 60000;
      try {
        fetch(url, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: bodyStr,
          keepalive: useKeepalive
        })
          .then(res => {
            if (!res.ok) dirtyFitItemIds.add(itemId);
          })
          .catch(() => {
            dirtyFitItemIds.add(itemId);
          })
          .finally(() => {
            inFlightFitSaves.delete(itemId);
          });
      } catch {
        dirtyFitItemIds.add(itemId);
        inFlightFitSaves.delete(itemId);
      }
      return true;
    }

    try {
      const updated = await apiFetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: bodyStr
      });
      // Only merge server response if no newer local edits or active drag occurred while in flight
      const stillSameVariant = (activeVariants.get(itemId) || null) === targetVariantId;
      const canMerge = fitSaveSeq.get(seqKey) === seq && !(stillSameVariant && (dirtyFitItemIds.has(itemId) || isInteractingWithFit));
      if (canMerge) {
        const existing = getItemById(itemId);
        if (existing) {
          if (targetVariantId) {
            const existingVar = getItemVariants(existing).find(v => v.id === targetVariantId);
            if (existingVar) Object.assign(existingVar, updated);
          } else {
            const prevVariants = existing.variants;
            Object.assign(existing, updated);
            if (!Array.isArray(existing.variants)) existing.variants = prevVariants || [];
          }
        }
      }
      if (showFeedback && itemId === selectedFitItemId && !dirtyFitItemIds.has(itemId)) {
        updateSaveFitButtonStatus('saved');
      }
      return true;
    } catch (err) {
      console.error('Failed to save item fit:', err);
      dirtyFitItemIds.add(itemId);
      if (showFeedback && itemId === selectedFitItemId) {
        updateSaveFitButtonStatus('error');
      }
      return false;
    } finally {
      inFlightFitSaves.delete(itemId);
    }
  }

  function markFitDirty(itemId, { delayMs = 400 } = {}) {
    if (!itemId) return;
    dirtyFitItemIds.add(itemId);
    const existingTimer = fitSaveTimers.get(itemId);
    if (existingTimer) clearTimeout(existingTimer);

    const timer = setTimeout(() => {
      fitSaveTimers.delete(itemId);
      persistItemTransform(itemId);
    }, delayMs);
    fitSaveTimers.set(itemId, timer);
  }

  function flushDirtyFitSaves({ keepalive = false, onlyItemId = null, showFeedback = false } = {}) {
    const ids = onlyItemId !== null
      ? (dirtyFitItemIds.has(onlyItemId) ? [onlyItemId] : [])
      : Array.from(dirtyFitItemIds);
    if (!ids.length) return Promise.resolve([]);
    return Promise.all(ids.map(id => persistItemTransform(id, { keepalive, showFeedback })));
  }

  function setSelectedFitItem(id) {
    if (selectedFitItemId && selectedFitItemId !== id && dirtyFitItemIds.has(selectedFitItemId)) {
      flushDirtyFitSaves({ onlyItemId: selectedFitItemId });
    }
    selectedFitItemId = id;
    const item = getItemById(id);
    if (!item) return;
    const eff = getEffectiveItem(item);
    if (fitSubMode === 'mask_under' && !canItemMaskUnder(item)) fitSubMode = 'box';
    if (fitSubMode === 'warp' && eff.split_config) fitSubMode = 'box';
  }

  async function selectItemVariant(itemId, variantId) {
    const item = getItemById(itemId);
    if (!item) return;
    const nextId = variantId ? Number(variantId) : null;
    const currentId = activeVariants.get(itemId) || null;
    if (currentId === nextId) return;

    resetActiveDrag();
    if (dirtyFitItemIds.has(itemId)) {
      await flushDirtyFitSaves({ onlyItemId: itemId });
    }

    if (nextId && getItemVariants(item).some(v => v.id === nextId)) {
      activeVariants.set(itemId, nextId);
    } else {
      activeVariants.delete(itemId);
    }

    warpedCache.delete(itemId);
    if (selectedFitItemId === itemId) {
      const eff = getEffectiveItem(item);
      if (fitSubMode === 'warp' && eff.split_config) fitSubMode = 'box';
    }
    activeEquippedOutfitId = null;
    syncActiveOutfitHighlight();
    renderStage();
    if (activeTab === 'style') renderSlotControls();
    if (fitMode) renderFitPanel();
  }

  function closeWeatherPopover() {
    const pop = $('weatherPopover');
    if (pop) pop.classList.add('hidden');
  }

  function closeOutfitActionMenu() {
    const menu = $('outfitActionMenu');
    if (menu) menu.classList.add('hidden');
    openActionMenuOutfit = null;
  }

  let dockHeightProbe = null;

  function clearMobileSheetInlineStyles() {
    const root = document.documentElement;
    root.style.removeProperty('--sheet-y');
    root.style.removeProperty('--sheet-offset');
    root.style.removeProperty('--sheet-dock-base');
    root.style.removeProperty('--mobile-stage-height');
    const sheet = $('sheetContainer');
    if (sheet) {
      sheet.classList.remove('is-dragging', 'is-collapsed');
      sheet.style.removeProperty('--sheet-y');
    }
    const stageColumn = $('stageColumn');
    if (stageColumn) {
      stageColumn.style.height = '';
      stageColumn.style.maxHeight = '';
    }
    const avatarStage = $('avatarStage');
    if (avatarStage) {
      avatarStage.style.width = '';
      avatarStage.style.height = '';
    }
    document.body.classList.remove('sheet-dragging');
  }

  function ensureDockHeightProbe() {
    if (dockHeightProbe && dockHeightProbe.isConnected) return dockHeightProbe;
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;bottom:0;left:0;width:0;height:var(--sheet-dock-height);pointer-events:none;visibility:hidden;z-index:-1;';
    document.body.appendChild(probe);
    dockHeightProbe = probe;
    return probe;
  }

  function syncDockHeightVar() {
    const handleBtn = $('sheetHandleBtn');
    const nav = $('sheetNav');
    let basePx = 76;
    if (handleBtn && nav) {
      const h = handleBtn.getBoundingClientRect().height;
      const n = nav.getBoundingClientRect().height;
      const measured = Math.ceil(h + n + 16);
      if (measured >= 56 && measured <= 140) {
        basePx = measured;
        document.documentElement.style.setProperty('--sheet-dock-base', `${basePx}px`);
      }
    }
    const probe = ensureDockHeightProbe();
    const resolved = probe ? probe.getBoundingClientRect().height : NaN;
    return (Number.isFinite(resolved) && resolved >= 56) ? Math.ceil(resolved) : basePx;
  }

  function getMobileViewportHeight() {
    const docH = document.documentElement.clientHeight || 0;
    const winH = window.innerHeight || 0;
    const vvH = window.visualViewport ? window.visualViewport.height : 0;
    const candidates = [docH, winH, vvH].filter(v => Number.isFinite(v) && v > 0);
    return candidates.length ? Math.min(...candidates) : 700;
  }

  function updateMobileStageHeight({ detent = sheetDetent, liveSheetTopPx = null } = {}) {
    if (!isMobileViewport()) {
      clearMobileSheetInlineStyles();
      return;
    }

    const header = $('appHeader');
    const sheet = $('sheetContainer');
    const stageColumn = $('stageColumn');
    const avatarStage = $('avatarStage');

    const topBarBottomPx = header ? Math.ceil(header.getBoundingClientRect().bottom) : 46;
    const viewportH = getMobileViewportHeight();
    const dockPx = syncDockHeightVar();
    const sheetH = (sheet && sheet.offsetHeight) ? sheet.offsetHeight : (viewportH * 0.88);
    const splitVisiblePx = sheetH * (48 / 88);
    const fitVisiblePx = sheetH * (34 / 88);
    const splitTopPx = viewportH - splitVisiblePx;

    let targetSheetTopPx;
    if (Number.isFinite(liveSheetTopPx)) {
      targetSheetTopPx = Math.max(splitTopPx, liveSheetTopPx);
    } else {
      const targetVisiblePx = detent === 'collapsed'
        ? dockPx
        : (detent === 'fit' ? fitVisiblePx : splitVisiblePx);
      targetSheetTopPx = viewportH - targetVisiblePx;
    }

    const padTop = 10;
    const padBottom = 14;
    const padX = 12;
    const colH = Math.max(180, Math.floor(targetSheetTopPx - topBarBottomPx));
    const availH = Math.max(150, colH - padTop - padBottom);
    const availW = Math.max(120, Math.floor(window.innerWidth - padX * 2));

    let stageH = availH;
    let stageW = stageH * STAGE_RATIO;
    if (stageW > availW) {
      stageW = availW;
      stageH = stageW / STAGE_RATIO;
    }

    document.documentElement.style.setProperty('--mobile-stage-height', `${colH}px`);
    if (stageColumn) {
      stageColumn.style.height = `${colH}px`;
      stageColumn.style.maxHeight = `${colH}px`;
    }
    if (avatarStage) {
      avatarStage.style.width = `${Math.floor(stageW)}px`;
      avatarStage.style.height = `${Math.floor(stageH)}px`;
    }
  }

  function setSheetDetent(detent) {
    const valid = (detent === 'collapsed' || detent === 'fit' || detent === 'split' || detent === 'expanded')
      ? detent
      : 'split';
    sheetDetent = valid;
    closeOutfitActionMenu();
    closeWeatherPopover();

    if (!isMobileViewport()) {
      clearMobileSheetInlineStyles();
      return;
    }

    syncDockHeightVar();

    const yMap = {
      expanded: '0dvh',
      split: '40dvh',
      fit: '54dvh',
      collapsed: 'calc(88dvh - var(--sheet-dock-height))'
    };
    const root = document.documentElement;
    const sheet = $('sheetContainer');
    if (sheet) {
      sheet.style.removeProperty('--sheet-y');
      sheet.classList.toggle('is-collapsed', valid === 'collapsed');
    }
    root.style.setProperty('--sheet-y', yMap[valid]);
    root.style.setProperty('--sheet-offset', yMap[valid]);
    updateMobileStageHeight({ detent: valid });

    cachedOverlayRect = null;
    clearTimeout(sheetSnapTimer);
    sheetSnapTimer = setTimeout(() => {
      cachedOverlayRect = null;
      if (fitMode && !isInteractingWithFit) renderStage();
    }, 310);
  }

  function initMobileSheet() {
    const sheet = $('sheetContainer');
    const header = $('sheetHeader');
    const handleBtn = $('sheetHandleBtn');
    const scrollBody = $('sheetScrollBody');
    if (!sheet || !header) return;

    let suppressNextClick = false;
    header.addEventListener('click', (e) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    if (handleBtn) {
      handleBtn.addEventListener('click', () => {
        if (!isMobileViewport()) return;
        if (sheetDetent === 'collapsed') {
          setSheetDetent(fitMode ? 'fit' : (activeTab === 'closet' ? 'expanded' : 'split'));
        } else {
          setSheetDetent('collapsed');
        }
      });
    }

    if (scrollBody) {
      scrollBody.addEventListener('scroll', () => {
        if (openActionMenuOutfit) closeOutfitActionMenu();
      }, { passive: true });
    }

    sheet.addEventListener('transitionend', (ev) => {
      if (ev.target === sheet && ev.propertyName === 'transform' && isMobileViewport()) {
        cachedOverlayRect = null;
      }
    });

    header.addEventListener('pointerdown', (e) => {
      if (!isMobileViewport()) return;
      if (e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return;

      const pointerId = e.pointerId;
      const startY = e.clientY;
      const viewportH = getMobileViewportHeight();
      const dockPx = syncDockHeightVar();
      const sheetH = sheet.offsetHeight || sheet.getBoundingClientRect().height || (viewportH * 0.88);
      const splitY = sheetH * (40 / 88);
      const fitY = sheetH * (54 / 88);
      const collapsedY = Math.max(splitY + 24, sheetH - dockPx);
      const detentYMap = { expanded: 0, split: splitY, fit: fitY, collapsed: collapsedY };
      const startDetent = sheetDetent;
      const startOffset = detentYMap[startDetent] ?? splitY;

      let dragging = false;
      let currentY = startOffset;
      let prevY = startY;
      let prevT = performance.now();
      let velocity = 0;

      const onMove = (ev) => {
        if (ev.pointerId !== pointerId) return;
        const dy = ev.clientY - startY;
        if (!dragging) {
          if (Math.abs(dy) < 7) return;
          dragging = true;
          closeOutfitActionMenu();
          closeWeatherPopover();
          sheet.classList.remove('is-collapsed');
          sheet.classList.add('is-dragging');
          document.body.classList.add('sheet-dragging');
        }

        const now = performance.now();
        const dt = Math.max(now - prevT, 1);
        velocity = (ev.clientY - prevY) / dt;
        prevY = ev.clientY;
        prevT = now;

        currentY = Math.max(0, Math.min(collapsedY, startOffset + dy));
        sheet.style.setProperty('--sheet-y', `${currentY.toFixed(1)}px`);
        const liveVisiblePx = sheetH - currentY;
        updateMobileStageHeight({ detent: startDetent, liveSheetTopPx: viewportH - liveVisiblePx });
      };

      const finish = (ev) => {
        if (ev && ev.type !== 'blur' && ev.pointerId !== pointerId) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('blur', finish);

        if (!dragging) return;

        suppressNextClick = true;
        setTimeout(() => { suppressNextClick = false; }, 120);

        sheet.classList.remove('is-dragging');
        document.body.classList.remove('sheet-dragging');
        sheet.style.removeProperty('--sheet-y');

        const order = fitMode ? ['expanded', 'split', 'fit', 'collapsed'] : ['expanded', 'split', 'collapsed'];
        const startIdx = Math.max(0, order.indexOf(startDetent));
        let target;

        if (velocity < -0.45) {
          target = order[Math.max(0, startIdx - 1)];
        } else if (velocity > 0.45) {
          target = order[Math.min(order.length - 1, startIdx + 1)];
        } else {
          const candidates = order.map(name => ({ name, y: detentYMap[name] }));
          candidates.sort((a, b) => Math.abs(a.y - currentY) - Math.abs(b.y - currentY));
          target = candidates[0].name;
        }

        setSheetDetent(target);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('blur', finish);
    });

    const syncViewportMode = () => {
      cachedOverlayRect = null;
      if (isMobileViewport()) {
        setSheetDetent(fitMode ? 'fit' : (activeTab === 'closet' && sheetDetent !== 'collapsed' ? 'expanded' : sheetDetent));
      } else {
        clearMobileSheetInlineStyles();
        closeWeatherPopover();
        closeOutfitActionMenu();
      }
    };

    const handleViewportResize = () => {
      if (!isMobileViewport()) {
        clearMobileSheetInlineStyles();
        return;
      }
      cachedOverlayRect = null;
      updateMobileStageHeight({ detent: sheetDetent });
    };

    if (typeof MOBILE_MQ.addEventListener === 'function') {
      MOBILE_MQ.addEventListener('change', syncViewportMode);
    } else if (typeof MOBILE_MQ.addListener === 'function') {
      MOBILE_MQ.addListener(syncViewportMode);
    }

    window.addEventListener('resize', handleViewportResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewportResize);
    }

    syncViewportMode();
    requestAnimationFrame(() => {
      if (isMobileViewport()) {
        updateMobileStageHeight({ detent: sheetDetent });
      }
    });
  }

  function updateTabVisibility(tab) {
    activeTab = tab;
    document.querySelectorAll('.tab-btn').forEach(btn => {
      const isCurrent = btn.dataset.tab === tab;
      btn.className = isCurrent
        ? 'tab-btn px-4 py-1.5 rounded-full text-sm font-medium bg-berry text-onAccent shadow-sm transition'
        : 'tab-btn px-4 py-1.5 rounded-full text-sm font-medium text-taupe hover:text-espresso transition';
    });

    const isCloset = tab === 'closet';
    const stageCol = $('stageColumn');
    const sheetCont = $('sheetContainer');
    if (stageCol) stageCol.classList.toggle('hidden', isCloset);
    if (sheetCont) {
      sheetCont.classList.toggle('lg:col-span-7', !isCloset);
      sheetCont.classList.toggle('lg:col-span-12', isCloset);
    }
    $('fitPanel').classList.toggle('hidden', !fitMode || isCloset);
    $('tabPanelCloset').classList.toggle('hidden', !isCloset);
    $('tabPanelOutfits').classList.toggle('hidden', tab !== 'outfits');
    $('tabPanelStyle').classList.toggle('hidden', tab !== 'style');
  }

  function setActiveTab(tab) {
    if (dirtyFitItemIds.size) flushDirtyFitSaves();
    closeWeatherPopover();
    closeOutfitActionMenu();

    const mobile = isMobileViewport();
    const wasSameTab = tab === activeTab;
    const wasFitMode = fitMode;

    // Tapping the already-active tab while open collapses the sheet back to the dock
    if (mobile && !wasFitMode && wasSameTab && sheetDetent !== 'collapsed') {
      setSheetDetent('collapsed');
      return;
    }

    if (mobile && fitMode) {
      fitMode = false;
      document.body.classList.remove('mobile-fit-active');
      syncStagePills();
    }

    updateTabVisibility(tab);

    if (mobile) {
      const scrollBody = $('sheetScrollBody');
      if (scrollBody) scrollBody.scrollTop = 0;
      setSheetDetent(tab === 'closet' ? 'expanded' : 'split');
    }

    if (tab === 'closet') {
      renderClosetGrid();
      if (mobile) renderStage();
    } else {
      renderStage();
      if (tab === 'outfits') renderOutfits();
      if (tab === 'style') renderSlotControls();
      if (fitMode) renderFitPanel();
    }
  }

  function getWarpGridSize(warpPoints) {
    if (!Array.isArray(warpPoints) || !ALLOWED_WARP_LENGTHS.has(warpPoints.length)) {
      return DEFAULT_WARP_GRID_SIZE;
    }
    return Math.round(Math.sqrt(warpPoints.length));
  }

  function createDefaultWarpPoints(gridSize = DEFAULT_WARP_GRID_SIZE) {
    const n = WARP_GRID_PRESETS.includes(gridSize) ? gridSize : DEFAULT_WARP_GRID_SIZE;
    const pts = [];
    const denom = n - 1;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        pts.push({
          x: Number((c / denom).toFixed(4)),
          y: Number((r / denom).toFixed(4))
        });
      }
    }
    return pts;
  }

  function isIdentityWarp(item) {
    const pts = item.warp_points;
    if (!pts || !pts.length) return true;
    const n = Math.round(Math.sqrt(pts.length));
    if (n * n !== pts.length || n < 2) return true;
    const denom = n - 1;
    for (let r = 0; r < n; r++) {
      const expY = r / denom;
      for (let c = 0; c < n; c++) {
        const pt = pts[r * n + c];
        if (!pt || Math.abs(pt.x - c / denom) > 1e-4 || Math.abs(pt.y - expY) > 1e-4) {
          return false;
        }
      }
    }
    return true;
  }

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
      (2 * p1) +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
  }

  function sampleGrid(pts, size, r, c) {
    const rcExtrap = r < 0 ? -1 : (r >= size ? 1 : 0);
    const ccExtrap = c < 0 ? -1 : (c >= size ? 1 : 0);
    if (rcExtrap === 0 && ccExtrap === 0) return pts[r * size + c];

    const ri = r < 0 ? 0 : (r >= size ? size - 1 : r);
    const ci = c < 0 ? 0 : (c >= size ? size - 1 : c);
    const base = pts[ri * size + ci];
    let x = base.x;
    let y = base.y;
    if (rcExtrap !== 0) {
      const innerR = rcExtrap < 0 ? 1 : size - 2;
      const neighbor = pts[innerR * size + ci];
      x += base.x - neighbor.x;
      y += base.y - neighbor.y;
    }
    if (ccExtrap !== 0) {
      const innerC = ccExtrap < 0 ? 1 : size - 2;
      const neighbor = pts[ri * size + innerC];
      x += base.x - neighbor.x;
      y += base.y - neighbor.y;
    }
    return { x, y };
  }

  function evalWarpSurface(ctrlPts, gridSize, u, v) {
    const cu = Math.max(0, Math.min(1, u));
    const cv = Math.max(0, Math.min(1, v));

    // Clean bilinear interpolation for 2x2 perspective grids (zero overshoot)
    if (gridSize === 2) {
      const p00 = ctrlPts[0];
      const p01 = ctrlPts[1];
      const p10 = ctrlPts[2];
      const p11 = ctrlPts[3];
      const topX = p00.x + (p01.x - p00.x) * cu;
      const topY = p00.y + (p01.y - p00.y) * cu;
      const botX = p10.x + (p11.x - p10.x) * cu;
      const botY = p10.y + (p11.y - p10.y) * cu;
      return {
        x: topX + (botX - topX) * cv,
        y: topY + (botY - topY) * cv
      };
    }

    const gu = cu * (gridSize - 1);
    const gv = cv * (gridSize - 1);
    const c0 = Math.min(gridSize - 2, Math.floor(gu));
    const r0 = Math.min(gridSize - 2, Math.floor(gv));
    const tu = gu - c0;
    const tv = gv - r0;

    const p00 = sampleGrid(ctrlPts, gridSize, r0 - 1, c0 - 1);
    const p01 = sampleGrid(ctrlPts, gridSize, r0 - 1, c0);
    const p02 = sampleGrid(ctrlPts, gridSize, r0 - 1, c0 + 1);
    const p03 = sampleGrid(ctrlPts, gridSize, r0 - 1, c0 + 2);
    const rx0 = catmullRom(p00.x, p01.x, p02.x, p03.x, tu);
    const ry0 = catmullRom(p00.y, p01.y, p02.y, p03.y, tu);

    const p10 = sampleGrid(ctrlPts, gridSize, r0, c0 - 1);
    const p11 = sampleGrid(ctrlPts, gridSize, r0, c0);
    const p12 = sampleGrid(ctrlPts, gridSize, r0, c0 + 1);
    const p13 = sampleGrid(ctrlPts, gridSize, r0, c0 + 2);
    const rx1 = catmullRom(p10.x, p11.x, p12.x, p13.x, tu);
    const ry1 = catmullRom(p10.y, p11.y, p12.y, p13.y, tu);

    const p20 = sampleGrid(ctrlPts, gridSize, r0 + 1, c0 - 1);
    const p21 = sampleGrid(ctrlPts, gridSize, r0 + 1, c0);
    const p22 = sampleGrid(ctrlPts, gridSize, r0 + 1, c0 + 1);
    const p23 = sampleGrid(ctrlPts, gridSize, r0 + 1, c0 + 2);
    const rx2 = catmullRom(p20.x, p21.x, p22.x, p23.x, tu);
    const ry2 = catmullRom(p20.y, p21.y, p22.y, p23.y, tu);

    const p30 = sampleGrid(ctrlPts, gridSize, r0 + 2, c0 - 1);
    const p31 = sampleGrid(ctrlPts, gridSize, r0 + 2, c0);
    const p32 = sampleGrid(ctrlPts, gridSize, r0 + 2, c0 + 1);
    const p33 = sampleGrid(ctrlPts, gridSize, r0 + 2, c0 + 2);
    const rx3 = catmullRom(p30.x, p31.x, p32.x, p33.x, tu);
    const ry3 = catmullRom(p30.y, p31.y, p32.y, p33.y, tu);

    return {
      x: catmullRom(rx0, rx1, rx2, rx3, tv),
      y: catmullRom(ry0, ry1, ry2, ry3, tv)
    };
  }

  function resampleWarpPoints(currentPts, oldN, newN) {
    const nextPts = [];
    for (let row = 0; row < newN; row++) {
      const v = row / (newN - 1);
      for (let col = 0; col < newN; col++) {
        const u = col / (newN - 1);
        const pt = evalWarpSurface(currentPts, oldN, u, v);
        nextPts.push({
          x: Number(pt.x.toFixed(4)),
          y: Number(pt.y.toFixed(4))
        });
      }
    }
    return nextPts;
  }

  function ensureWarpGrid(item) {
    if (!item.warp_points || !item.warp_points.length) {
      return createDefaultWarpPoints(DEFAULT_WARP_GRID_SIZE);
    }
    if (ALLOWED_WARP_LENGTHS.has(item.warp_points.length)) {
      return item.warp_points;
    }

    const oldSize = Math.round(Math.sqrt(item.warp_points.length));
    if (oldSize * oldSize !== item.warp_points.length || oldSize < 2) {
      return createDefaultWarpPoints(DEFAULT_WARP_GRID_SIZE);
    }
    const resampled = resampleWarpPoints(item.warp_points, oldSize, DEFAULT_WARP_GRID_SIZE);
    item.warp_points = resampled;
    return resampled;
  }

  function normalizeAvatarsState(data) {
    const raw = (data && data.avatars && typeof data.avatars === 'object') ? data.avatars : {};
    const base = raw.base || (data && data.avatar) || null;
    return {
      base,
      top_mannequin: raw.top_mannequin || null,
      bottom_mannequin: raw.bottom_mannequin || null,
      full_mannequin: raw.full_mannequin || null
    };
  }

  function isAvatarSrc(src) {
    if (!src) return false;
    const av = state.avatars || {};
    return src === av.base || src === av.top_mannequin || src === av.bottom_mannequin || src === av.full_mannequin || src === state.avatar;
  }

  function preloadAvatarImages() {
    const av = state.avatars || {};
    Object.values(av).forEach(url => {
      if (url) getImage(url);
    });
  }

  function getTargetAvatarVariant() {
    const isDressItem = (id) => {
      const item = getItemById(id);
      if (!item) return false;
      const cat = String(item.category || '').toLowerCase();
      return cat === 'dress' || cat === 'one_piece' || cat === 'one-piece';
    };

    const hasDress = Boolean(
      isDressItem(equipped.top) ||
      isDressItem(equipped.overshirt) ||
      isDressItem(equipped.outerwear) ||
      isDressItem(equipped.bottom)
    );

    const hasTop = Boolean(
      getItemById(equipped.top) ||
      getItemById(equipped.overshirt) ||
      getItemById(equipped.outerwear) ||
      hasDress
    );
    const hasBottom = Boolean(getItemById(equipped.bottom) || hasDress);

    if (hasTop && hasBottom) return 'full_mannequin';
    if (hasTop) return 'top_mannequin';
    if (hasBottom) return 'bottom_mannequin';
    return 'base';
  }

  function getActiveAvatarSrc() {
    const av = state.avatars || {};
    const target = getTargetAvatarVariant();
    const candidate = av[target] || null;
    if (candidate && !failedImageUrls.has(candidate)) {
      return candidate;
    }
    const base = av.base || state.avatar || null;
    return base && !failedImageUrls.has(base) ? base : base;
  }

  function getImage(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      failedImageUrls.delete(src);
      scheduleStageRender({ avatar: isAvatarSrc(src), clothing: true, overlay: fitMode });
    };
    img.onerror = () => {
      failedImageUrls.add(src);
      if (isAvatarSrc(src)) {
        scheduleStageRender({ avatar: true });
      }
    };
    img.src = src;
    imageCache.set(src, img);
    return img;
  }

  function getItemHeight(item, img) {
    if (item.height !== null && item.height !== undefined) return item.height;
    if (img && img.complete && img.naturalWidth > 0) {
      return Number((item.width * STAGE_RATIO * (img.naturalHeight / img.naturalWidth)).toFixed(2));
    }
    return item.width * STAGE_RATIO;
  }

  function createSplitConfig(item, mode) {
    const img = getImage(item.image_path);
    const hasImg = img && img.complete && img.naturalWidth > 0;

    if (mode === 'split') {
      const splitX = 0.5;
      const halfW = Number(Math.max(10, item.width * 0.46).toFixed(2));
      const halfH = hasImg
        ? Number((halfW * STAGE_RATIO * (img.naturalHeight / (img.naturalWidth * splitX))).toFixed(2))
        : getItemHeight(item, img);
      return {
        mode: 'split',
        splitX,
        left:  { offset_x: Number((50 - halfW - 1.5).toFixed(2)), offset_y: item.offset_y, width: halfW, height: halfH, rotation: 0 },
        right: { offset_x: Number((50 + 1.5).toFixed(2)),         offset_y: item.offset_y, width: halfW, height: halfH, rotation: 0 }
      };
    }

    const shoeW = Number(Math.min(18, Math.max(10, item.width * 0.5)).toFixed(2));
    const shoeH = hasImg
      ? Number((shoeW * STAGE_RATIO * (img.naturalHeight / img.naturalWidth)).toFixed(2))
      : Number((shoeW * STAGE_RATIO).toFixed(2));
    return {
      mode: 'mirror',
      splitX: 0.5,
      left:  { offset_x: Number((50 - shoeW - 1.5).toFixed(2)), offset_y: item.offset_y, width: shoeW, height: shoeH, rotation: 0 },
      right: { offset_x: Number((50 + 1.5).toFixed(2)),         offset_y: item.offset_y, width: shoeW, height: shoeH, rotation: 0 }
    };
  }

  function syncMirroredPiece(splitCfg, sourceSide) {
    if (!mirrorMode) return;
    const otherSide = sourceSide === 'left' ? 'right' : 'left';
    const src = splitCfg[sourceSide];
    splitCfg[otherSide] = {
      offset_x: Number((100 - src.offset_x - src.width).toFixed(2)),
      offset_y: src.offset_y,
      width: src.width,
      height: src.height,
      rotation: Number((-(src.rotation || 0)).toFixed(1))
    };
  }

  function stampMaskSegment(ctx, ptA, ptB, radiusPct, mirrored, canvasW, canvasH) {
    const radiusPx = ((radiusPct || 3.5) / 100) * canvasW;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const paint = (m) => {
      const ax = ((m ? (100 - ptA.x) : ptA.x) / 100) * canvasW;
      const ay = (ptA.y / 100) * canvasH;
      if (!ptB) {
        ctx.beginPath();
        ctx.arc(ax, ay, radiusPx, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const bx = ((m ? (100 - ptB.x) : ptB.x) / 100) * canvasW;
        const by = (ptB.y / 100) * canvasH;
        ctx.lineWidth = radiusPx * 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    };

    paint(false);
    if (mirrored) paint(true);
    ctx.restore();
  }

  function applyMaskStrokes(ctx, strokes, canvasW, canvasH) {
    if (!strokes || !strokes.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawStroke = (pts, radiusPx, mirrored) => {
      if (!pts || !pts.length) return;
      const mapX = (x) => ((mirrored ? (100 - x) : x) / 100) * canvasW;
      const mapY = (y) => (y / 100) * canvasH;

      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(mapX(pts[0].x), mapY(pts[0].y), radiusPx, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.lineWidth = radiusPx * 2;
        ctx.beginPath();
        ctx.moveTo(mapX(pts[0].x), mapY(pts[0].y));
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(mapX(pts[i].x), mapY(pts[i].y));
        }
        ctx.stroke();
      }
    };

    for (let i = 0; i < strokes.length; i++) {
      const stroke = strokes[i];
      const radiusPx = ((stroke.r || 3.5) / 100) * canvasW;
      drawStroke(stroke.pts, radiusPx, false);
      if (stroke.mirror) drawStroke(stroke.pts, radiusPx, true);
    }

    ctx.restore();
  }

  function pruneUnusedCaches() {
    for (const id of warpedCache.keys()) {
      if (!itemsById.has(id)) warpedCache.delete(id);
    }
    const activeUrls = new Set();
    const av = state.avatars || {};
    Object.values(av).forEach(url => { if (url) activeUrls.add(url); });
    for (let i = 0; i < state.items.length; i++) {
      const it = state.items[i];
      if (it.image_path) activeUrls.add(it.image_path);
      if (it.thumb_path) activeUrls.add(it.thumb_path);
      for (const v of getItemVariants(it)) {
        if (v.image_path) activeUrls.add(v.image_path);
        if (v.thumb_path) activeUrls.add(v.thumb_path);
      }
    }
    for (const url of imageCache.keys()) {
      if (!activeUrls.has(url)) imageCache.delete(url);
    }
    for (const url of failedImageUrls) {
      if (!activeUrls.has(url)) failedImageUrls.delete(url);
    }
  }

  async function loadState({ silent = false } = {}) {
    if (silent && (fitMode || dirtyFitItemIds.size > 0 || inFlightFitSaves.size > 0 || isInteractingWithFit)) {
      return;
    }
    if (!silent && dirtyFitItemIds.size > 0) {
      await flushDirtyFitSaves();
    }
    const seq = ++loadStateSeq;
    try {
      const data = await apiFetch('/api/state', { cache: 'no-store' });
      if (seq !== loadStateSeq) return; // Discard stale out-of-order response

      // Preserve any item currently dirty or mid-save so we never clobber an active edit
      const protectedItems = new Map();
      for (const id of [...dirtyFitItemIds, ...inFlightFitSaves]) {
        const local = getItemById(id);
        if (local) protectedItems.set(id, local);
      }
      if (protectedItems.size && Array.isArray(data.items)) {
        data.items = data.items.map(srvItem => protectedItems.get(srvItem.id) || srvItem);
      }

      state = data;
      state.hidden_outfit_tags = Array.isArray(data.hidden_outfit_tags) ? data.hidden_outfit_tags : [];
      state.avatars = normalizeAvatarsState(data);
      state.avatar = state.avatars.base;
      if (activeOutfitTagFilter && !getAllOutfitTags().some(t => t.toLowerCase() === activeOutfitTagFilter.toLowerCase())) {
        activeOutfitTagFilter = '';
      }
      if (data.theme) {
        const settingsOpen = !$('settingsModal').classList.contains('hidden');
        applyTheme(data.theme, { renderPalette: settingsOpen });
      }
      preloadAvatarImages();
      rebuildItemIndex();
      pruneActiveVariants();
      pruneEquippedMissingItems();
      pruneUnusedCaches();
      updateTabVisibility(activeTab);
      renderAll();
    } catch (err) {
      console.error('Failed to load state:', err);
    }
  }

  function getFilteredItemsByCategories(categories, excludeIds = null) {
    const season = $('filterSeason').value;
    const warmth = $('filterWarmth').value;

    const hasAny = Boolean(season || warmth);
    $('styleFilterActiveDot').classList.toggle('hidden', !hasAny);

    return state.items.filter(item => {
      const itemCats = getItemCategories(item);
      if (!categories.some(c => itemCats.includes(c))) return false;
      if (excludeIds && excludeIds.has(item.id)) return false;
      if (season && !item.seasons.includes(season)) return false;
      if (warmth && String(item.warmth) !== warmth) return false;
      return true;
    });
  }

  function getAccessoryExcludeIds(slotIdx) {
    const exclude = new Set();
    for (let i = 0; i < equipped.accessories.length; i++) {
      if (i !== slotIdx && equipped.accessories[i]) {
        exclude.add(equipped.accessories[i]);
      }
    }
    return exclude;
  }

  function cycleSlot(slotId, dir) {
    const slotDef = CLOTHING_SLOTS.find(s => s.id === slotId);
    if (!slotDef) return;
    const pool = getFilteredItemsByCategories([slotDef.id]);
    if (!pool.length) return;
    const currentId = equipped[slotId];
    const idx = pool.findIndex(i => i.id === currentId);
    const nextItemId = idx === -1
      ? (dir > 0 ? pool[0].id : pool[pool.length - 1].id)
      : pool[(idx + dir + pool.length) % pool.length].id;
    clearItemFromOtherClothingSlots(slotId, nextItemId);
    equipped[slotId] = nextItemId;
    activeEquippedOutfitId = null;
    syncActiveOutfitHighlight();
    if (fitMode) setSelectedFitItem(equipped[slotId]);
    renderStage();
    renderSlotControls();
    if (fitMode) renderFitPanel();
  }

  function cycleAccessorySlot(slotIdx, dir) {
    if (slotIdx < 0 || slotIdx >= equipped.accessories.length) return;
    const pool = getFilteredItemsByCategories(['accessory'], getAccessoryExcludeIds(slotIdx));
    if (!pool.length) return;
    const currentId = equipped.accessories[slotIdx];
    const idx = pool.findIndex(i => i.id === currentId);
    if (idx === -1) {
      equipped.accessories[slotIdx] = dir > 0 ? pool[0].id : pool[pool.length - 1].id;
    } else {
      const nextIdx = (idx + dir + pool.length) % pool.length;
      equipped.accessories[slotIdx] = pool[nextIdx].id;
    }
    activeEquippedOutfitId = null;
    syncActiveOutfitHighlight();
    if (fitMode) setSelectedFitItem(equipped.accessories[slotIdx]);
    renderStage();
    renderSlotControls();
    if (fitMode) renderFitPanel();
  }

  function renderAvatarCanvas(activeItems) {
    const canvas = $('avatarCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let avatarSrc = getActiveAvatarSrc();
    if (!avatarSrc) {
      canvas.classList.add('hidden');
      $('avatarGhostImg').classList.add('hidden');
      $('avatarPlaceholder').classList.remove('hidden');
      return;
    }

    let img = getImage(avatarSrc);
    if (img.complete && img.naturalWidth === 0) {
      failedImageUrls.add(avatarSrc);
      const baseSrc = (state.avatars && state.avatars.base) || state.avatar || null;
      if (baseSrc && baseSrc !== avatarSrc) {
        avatarSrc = baseSrc;
        img = getImage(avatarSrc);
      }
    }

    canvas.classList.remove('hidden');
    $('avatarPlaceholder').classList.add('hidden');

    const ghostImg = $('avatarGhostImg');
    if (ghostImg.getAttribute('src') !== avatarSrc) {
      ghostImg.setAttribute('src', avatarSrc);
    }
    ghostImg.classList.toggle('hidden', !(fitMode && fitSubMode === 'erase'));

    if (!img.complete || img.naturalWidth === 0) return;

    const scale = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (canvas.width - dw) / 2;
    const dy = (canvas.height - dh) / 2;

    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(img, dx, dy, dw, dh);

    for (let i = 0; i < activeItems.length; i++) {
      const item = activeItems[i];
      if (item.avatar_mask && item.avatar_mask.length) {
        applyMaskStrokes(ctx, item.avatar_mask, canvas.width, canvas.height);
      }
    }
  }

  function buildStylePillStrip(item) {
    const strip = document.createElement('div');
    strip.className = 'style-pill-strip flex items-center gap-1 overflow-x-auto';
    const activeVar = getActiveVariant(item);
    const activeVarId = activeVar ? activeVar.id : null;

    const options = [{ id: null, label: 'Default' }, ...getItemVariants(item).map(v => ({ id: v.id, label: v.label }))];
    options.forEach(opt => {
      const isActive = opt.id === activeVarId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.styleVariantId = opt.id === null ? 'default' : String(opt.id);
      btn.className = `style-variant-pill shrink-0 text-[11px] font-medium px-2.5 py-0.5 rounded-full border transition ${
        isActive
          ? 'bg-berry text-onAccent border-berry shadow-sm'
          : 'bg-ivory text-espresso border-sand hover:border-berryEdge'
      }`;
      btn.textContent = opt.label;
      btn.onclick = (e) => {
        e.stopPropagation();
        selectItemVariant(item.id, opt.id);
      };
      strip.appendChild(btn);
    });
    return strip;
  }

  function renderSlotControls() {
    const container = $('slotControls');
    const frag = document.createDocumentFragment();

    // 1. Core clothing slots (including Overshirt mid-layer between Jacket and Undershirt)
    CLOTHING_SLOTS.forEach(slot => {
      const displayLabel = slot.cycleLabel || slot.label;
      const pool = getFilteredItemsByCategories([slot.id]);
      const currentItem = getItemById(equipped[slot.id]);
      const hasVariants = Boolean(currentItem && getItemVariants(currentItem).length > 0);
      const effItem = currentItem ? getEffectiveItem(currentItem) : null;
      const row = document.createElement('div');
      row.className = `rounded-xl px-3.5 py-2.5 border transition ${
        currentItem ? 'bg-berrySoft/35 border-berryEdge' : 'bg-cream border-sand'
      } ${hasVariants ? 'space-y-2' : 'flex items-center justify-between gap-3'}`;
      const thumbSrc = effItem ? getThumbUrl(effItem) : '';
      const mainRowHtml = `
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <div class="w-10 h-10 rounded-lg ${currentItem && thumbSrc ? 'bg-avatarBg border border-sand' : 'bg-avatarBg/60 border border-dashed border-sand/80'} flex items-center justify-center shrink-0 overflow-hidden p-1">
            ${currentItem && thumbSrc
              ? `<img src="${thumbSrc}" loading="lazy" decoding="async" alt="" class="max-h-full max-w-full object-contain" />`
              : ''}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-[11px] font-medium uppercase tracking-wider text-taupe leading-tight">${escapeHtml(displayLabel)} <span class="opacity-70">(${pool.length})</span></div>
            <div class="text-sm font-semibold text-espresso truncate mt-0.5">${currentItem ? escapeHtml(currentItem.name) : '<span class="text-taupe/60 font-normal">None</span>'}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-slot="${escapeHtml(slot.id)}" data-dir="-1" aria-label="Previous ${escapeHtml(displayLabel)}" class="cycle-btn slot-step-btn bg-ivory hover:bg-berry hover:text-onAccent text-espresso border border-sand hover:border-berry w-8 h-8 rounded-full transition ${!pool.length ? 'opacity-40 cursor-not-allowed' : ''}" ${!pool.length ? 'disabled' : ''}><span class="ui-icon ui-icon--chevron" aria-hidden="true">\u2039</span></button>
          <button type="button" data-slot="${escapeHtml(slot.id)}" data-dir="1" aria-label="Next ${escapeHtml(displayLabel)}" class="cycle-btn slot-step-btn bg-ivory hover:bg-berry hover:text-onAccent text-espresso border border-sand hover:border-berry w-8 h-8 rounded-full transition ${!pool.length ? 'opacity-40 cursor-not-allowed' : ''}" ${!pool.length ? 'disabled' : ''}><span class="ui-icon ui-icon--chevron" aria-hidden="true">\u203A</span></button>
          <button type="button" data-slot="${escapeHtml(slot.id)}" aria-label="Remove ${escapeHtml(displayLabel)}" class="clear-slot-btn slot-step-btn bg-transparent hover:bg-berrySoft text-taupe hover:text-berry w-8 h-8 rounded-full text-sm transition" title="Remove"><span class="ui-icon" aria-hidden="true">\u00D7</span></button>
        </div>
      `;
      if (hasVariants) {
        row.innerHTML = `<div class="flex items-center justify-between gap-3">${mainRowHtml}</div>`;
        const styleWrap = document.createElement('div');
        styleWrap.className = 'pt-1.5 border-t border-sand/60';
        styleWrap.appendChild(buildStylePillStrip(currentItem));
        row.appendChild(styleWrap);
      } else {
        row.innerHTML = mainRowHtml;
      }
      frag.appendChild(row);
    });

    // 2. Dynamic accessory slots (1 by default, unlimited via "+ Add Accessory")
    if (!equipped.accessories.length) equipped.accessories = [null];
    const accCount = equipped.accessories.length;

    equipped.accessories.forEach((accId, idx) => {
      const pool = getFilteredItemsByCategories(['accessory'], getAccessoryExcludeIds(idx));
      const currentItem = getItemById(accId);
      const hasVariants = Boolean(currentItem && getItemVariants(currentItem).length > 0);
      const effItem = currentItem ? getEffectiveItem(currentItem) : null;
      const label = accCount > 1 ? `Accessory ${idx + 1}` : 'Accessory';
      const thumbSrc = effItem ? getThumbUrl(effItem) : '';
      const row = document.createElement('div');
      row.className = `rounded-xl px-3.5 py-2.5 border transition ${
        currentItem ? 'bg-berrySoft/35 border-berryEdge' : 'bg-cream border-sand'
      } ${hasVariants ? 'space-y-2' : 'flex items-center justify-between gap-2'}`;
      const reorderBtns = accCount > 1 ? `
        <div class="flex flex-col gap-0.5 mr-0.5">
          <button type="button" data-acc-idx="${idx}" data-move="-1" class="move-acc-btn slot-step-btn text-[10px] text-taupe hover:text-berry px-1 py-0.5 rounded ${idx === 0 ? 'opacity-30 cursor-not-allowed' : ''}" ${idx === 0 ? 'disabled' : ''} title="Move behind"><span class="ui-icon" aria-hidden="true">\u2191</span></button>
          <button type="button" data-acc-idx="${idx}" data-move="1" class="move-acc-btn slot-step-btn text-[10px] text-taupe hover:text-berry px-1 py-0.5 rounded ${idx === accCount - 1 ? 'opacity-30 cursor-not-allowed' : ''}" ${idx === accCount - 1 ? 'disabled' : ''} title="Move in front"><span class="ui-icon" aria-hidden="true">\u2193</span></button>
        </div>
      ` : '';
      const mainRowHtml = `
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <div class="w-10 h-10 rounded-lg ${currentItem && thumbSrc ? 'bg-avatarBg border border-sand' : 'bg-avatarBg/60 border border-dashed border-sand/80'} flex items-center justify-center shrink-0 overflow-hidden p-1">
            ${currentItem && thumbSrc
              ? `<img src="${thumbSrc}" loading="lazy" decoding="async" alt="" class="max-h-full max-w-full object-contain" />`
              : ''}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-[11px] font-medium uppercase tracking-wider text-taupe leading-tight">${escapeHtml(label)} <span class="opacity-70">(${pool.length})</span></div>
            <div class="text-sm font-semibold text-espresso truncate mt-0.5">${currentItem ? escapeHtml(currentItem.name) : '<span class="text-taupe/60 font-normal">None</span>'}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${reorderBtns}
          <button type="button" data-acc-idx="${idx}" data-dir="-1" aria-label="Previous ${escapeHtml(label)}" class="cycle-acc-btn slot-step-btn bg-ivory hover:bg-berry hover:text-onAccent text-espresso border border-sand hover:border-berry w-8 h-8 rounded-full transition ${!pool.length ? 'opacity-40 cursor-not-allowed' : ''}" ${!pool.length ? 'disabled' : ''}><span class="ui-icon ui-icon--chevron" aria-hidden="true">\u2039</span></button>
          <button type="button" data-acc-idx="${idx}" data-dir="1" aria-label="Next ${escapeHtml(label)}" class="cycle-acc-btn slot-step-btn bg-ivory hover:bg-berry hover:text-onAccent text-espresso border border-sand hover:border-berry w-8 h-8 rounded-full transition ${!pool.length ? 'opacity-40 cursor-not-allowed' : ''}" ${!pool.length ? 'disabled' : ''}><span class="ui-icon ui-icon--chevron" aria-hidden="true">\u203A</span></button>
          <button type="button" data-acc-idx="${idx}" aria-label="${accCount > 1 ? 'Remove slot' : 'Clear'}" class="remove-acc-btn slot-step-btn bg-transparent hover:bg-berrySoft text-taupe hover:text-berry w-8 h-8 rounded-full text-sm transition" title="${accCount > 1 ? 'Remove slot' : 'Clear'}"><span class="ui-icon" aria-hidden="true">\u00D7</span></button>
        </div>
      `;
      if (hasVariants) {
        row.innerHTML = `<div class="flex items-center justify-between gap-2">${mainRowHtml}</div>`;
        const styleWrap = document.createElement('div');
        styleWrap.className = 'pt-1.5 border-t border-sand/60';
        styleWrap.appendChild(buildStylePillStrip(currentItem));
        row.appendChild(styleWrap);
      } else {
        row.innerHTML = mainRowHtml;
      }
      frag.appendChild(row);
    });

    // Subtle "+ Add Accessory" button
    const addAccBtn = document.createElement('button');
    addAccBtn.type = 'button';
    addAccBtn.id = 'addAccessorySlotBtn';
    addAccBtn.className = 'w-full text-xs font-medium text-taupe hover:text-berry bg-cream/60 hover:bg-berrySoft/40 border border-dashed border-sand hover:border-berryEdge py-1.5 rounded-xl transition';
    addAccBtn.textContent = '+ Add Accessory';
    addAccBtn.onclick = () => {
      equipped.accessories.push(null);
      renderSlotControls();
    };
    frag.appendChild(addAccBtn);

    container.replaceChildren(frag);

    container.querySelectorAll('.cycle-btn').forEach(btn => {
      btn.onclick = () => cycleSlot(btn.dataset.slot, Number(btn.dataset.dir));
    });
    container.querySelectorAll('.clear-slot-btn').forEach(btn => {
      btn.onclick = () => {
        const slotId = btn.dataset.slot;
        if (selectedFitItemId === equipped[slotId]) setSelectedFitItem(null);
        equipped[slotId] = null;
        activeEquippedOutfitId = null;
        syncActiveOutfitHighlight();
        renderStage();
        renderSlotControls();
        if (fitMode) renderFitPanel();
      };
    });
    container.querySelectorAll('.cycle-acc-btn').forEach(btn => {
      btn.onclick = () => cycleAccessorySlot(Number(btn.dataset.accIdx), Number(btn.dataset.dir));
    });
    container.querySelectorAll('.move-acc-btn').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.accIdx);
        const target = idx + Number(btn.dataset.move);
        if (target < 0 || target >= equipped.accessories.length) return;
        const tmp = equipped.accessories[idx];
        equipped.accessories[idx] = equipped.accessories[target];
        equipped.accessories[target] = tmp;
        renderStage();
        renderSlotControls();
        if (fitMode) renderFitPanel();
      };
    });
    container.querySelectorAll('.remove-acc-btn').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.accIdx);
        const removedId = equipped.accessories[idx];
        if (selectedFitItemId && selectedFitItemId === removedId) setSelectedFitItem(null);
        if (equipped.accessories.length > 1) {
          equipped.accessories.splice(idx, 1);
        } else {
          equipped.accessories[0] = null;
        }
        activeEquippedOutfitId = null;
        syncActiveOutfitHighlight();
        renderStage();
        renderSlotControls();
        if (fitMode) renderFitPanel();
      };
    });
  }

  function drawTexturedTriangle(ctx, img, x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
    const cx = (x0 + x1 + x2) / 3;
    const cy = (y0 + y1 + y2) / 3;

    const dx0 = x0 - cx, dy0 = y0 - cy;
    const len0 = Math.hypot(dx0, dy0) || 1;
    const ex0 = x0 + (dx0 / len0) * 0.55;
    const ey0 = y0 + (dy0 / len0) * 0.55;

    const dx1 = x1 - cx, dy1 = y1 - cy;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const ex1 = x1 + (dx1 / len1) * 0.55;
    const ey1 = y1 + (dy1 / len1) * 0.55;

    const dx2 = x2 - cx, dy2 = y2 - cy;
    const len2 = Math.hypot(dx2, dy2) || 1;
    const ex2 = x2 + (dx2 / len2) * 0.55;
    const ey2 = y2 + (dy2 / len2) * 0.55;

    const det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (Math.abs(det) < 1e-6) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex0, ey0);
    ctx.lineTo(ex1, ey1);
    ctx.lineTo(ex2, ey2);
    ctx.closePath();
    ctx.clip();

    const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / det;
    const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / det;
    const c = ((u1 - u0) * (x2 - x0) - (u2 - u0) * (x1 - x0)) / det;
    const d = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / det;
    const e = x0 - a * u0 - c * v0;
    const f = y0 - b * u0 - d * v0;

    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function supportsPairMode(item) {
    return Boolean(item && (item.category === 'shoes' || item.category === 'accessory'));
  }

  function drawSplitItem(ctx, item, img, canvasW, canvasH) {
    const cfg = item.split_config;
    const splitX = Math.max(0.15, Math.min(0.85, cfg.splitX || 0.5));

    const drawPiece = (piece, sx, sw, flipX) => {
      const x = (piece.offset_x / 100) * canvasW;
      const y = (piece.offset_y / 100) * canvasH;
      const w = (piece.width / 100) * canvasW;
      const h = (piece.height / 100) * canvasH;
      const cx = x + w / 2;
      const cy = y + h / 2;

      ctx.save();
      ctx.translate(cx, cy);
      if (piece.rotation) ctx.rotate((piece.rotation * Math.PI) / 180);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(img, sx, 0, sw, img.naturalHeight, -w / 2, -h / 2, w, h);
      ctx.restore();
    };

    if (cfg.mode === 'split') {
      const leftSw = img.naturalWidth * splitX;
      const rightSw = img.naturalWidth * (1 - splitX);
      drawPiece(cfg.left, 0, leftSw, false);
      drawPiece(cfg.right, leftSw, rightSw, false);
    } else {
      drawPiece(cfg.left, 0, img.naturalWidth, false);
      drawPiece(cfg.right, 0, img.naturalWidth, true);
    }
  }

  function buildWarpCacheKey(item, img, h, gridSize, divs, canvasW, canvasH, ctrlPts) {
    let ptsHash = '';
    for (let i = 0; i < ctrlPts.length; i++) {
      ptsHash += `${ctrlPts[i].x},${ctrlPts[i].y};`;
    }
    const splitFlag = (supportsPairMode(item) && item.split_config) ? 1 : 0;
    const varKey = item.active_variant_id || 'default';
    return `${varKey}|${item.image_path}|${img.naturalWidth}x${img.naturalHeight}|${canvasW}x${canvasH}|${item.offset_x}|${item.offset_y}|${item.width}|${h}|${item.rotation || 0}|g${gridSize}|d${divs}|${splitFlag}|${ptsHash}`;
  }

  function drawWarpedItem(ctx, item, img, canvasW, canvasH) {
    if (supportsPairMode(item) && item.split_config) {
      drawSplitItem(ctx, item, img, canvasW, canvasH);
      return;
    }

    const h = getItemHeight(item, img);

    // Fast path: unwarped items render with a single drawImage instead of triangulating
    if (isIdentityWarp(item)) {
      const dx = (item.offset_x / 100) * canvasW;
      const dy = (item.offset_y / 100) * canvasH;
      const dw = (item.width / 100) * canvasW;
      const dh = (h / 100) * canvasH;

      if (item.rotation) {
        const cx = ((item.offset_x + item.width / 2) / 100) * canvasW;
        const cy = ((item.offset_y + h / 2) / 100) * canvasH;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((item.rotation * Math.PI) / 180);
        ctx.translate(-cx, -cy);
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(img, dx, dy, dw, dh);
      }
      return;
    }

    const ctrlPts = ensureWarpGrid(item);
    const gridSize = getWarpGridSize(ctrlPts);
    const renderDivs = Math.max(16, (gridSize - 1) * 4);
    const dragDivs = Math.min(10, Math.max(8, gridSize + 2));
    const divs = (isDraggingWarp && item.id === selectedFitItemId) ? dragDivs : renderDivs;
    const cacheKey = buildWarpCacheKey(item, img, h, gridSize, divs, canvasW, canvasH, ctrlPts);
    let cached = warpedCache.get(item.id);

    if (cached && cached.key === cacheKey) {
      ctx.drawImage(cached.canvas, 0, 0);
      return;
    }

    if (!cached) {
      const c = document.createElement('canvas');
      c.width = canvasW;
      c.height = canvasH;
      cached = { key: '', canvas: c };
      warpedCache.set(item.id, cached);
    } else if (cached.canvas.width !== canvasW || cached.canvas.height !== canvasH) {
      cached.canvas.width = canvasW;
      cached.canvas.height = canvasH;
    }

    const cctx = cached.canvas.getContext('2d');
    cctx.clearRect(0, 0, canvasW, canvasH);

    const cols = divs + 1;
    const verts = new Array(cols * cols);

    for (let r = 0; r <= divs; r++) {
      const v = r / divs;
      const texV = v * img.naturalHeight;
      for (let c = 0; c <= divs; c++) {
        const u = c / divs;
        const pt = evalWarpSurface(ctrlPts, gridSize, u, v);
        verts[r * cols + c] = {
          x: ((item.offset_x + pt.x * item.width) / 100) * canvasW,
          y: ((item.offset_y + pt.y * h) / 100) * canvasH,
          u: u * img.naturalWidth,
          v: texV
        };
      }
    }

    cctx.save();
    if (item.rotation) {
      const cx = ((item.offset_x + item.width / 2) / 100) * canvasW;
      const cy = ((item.offset_y + h / 2) / 100) * canvasH;
      cctx.translate(cx, cy);
      cctx.rotate((item.rotation * Math.PI) / 180);
      cctx.translate(-cx, -cy);
    }

    for (let r = 0; r < divs; r++) {
      for (let c = 0; c < divs; c++) {
        const tl = verts[r * cols + c];
        const tr = verts[r * cols + c + 1];
        const bl = verts[(r + 1) * cols + c];
        const br = verts[(r + 1) * cols + c + 1];

        drawTexturedTriangle(cctx, img, tl.x, tl.y, tr.x, tr.y, br.x, br.y, tl.u, tl.v, tr.u, tr.v, br.u, br.v);
        drawTexturedTriangle(cctx, img, tl.x, tl.y, br.x, br.y, bl.x, bl.y, tl.u, tl.v, br.u, br.v, bl.u, bl.v);
      }
    }
    cctx.restore();

    cached.key = cacheKey;
    ctx.drawImage(cached.canvas, 0, 0);
  }

  const DEFAULT_CATEGORY_Z = {
    shoes: 10,
    bottom: 20,
    dress: 25,
    top: 30,
    overshirt: 35,
    outerwear: 40,
    accessory: 50
  };

  function resolveItemZ(item, fallbackZ = null, equippedSlot = null) {
    const primaryDefaultZ = DEFAULT_CATEGORY_Z[item?.category] ?? 20;
    const slotDefaultZ = (equippedSlot && DEFAULT_CATEGORY_Z[equippedSlot] !== undefined)
      ? DEFAULT_CATEGORY_Z[equippedSlot]
      : null;
    const raw = item && item.z_index;
    const hasValidRaw = raw !== null && raw !== undefined && Number.isFinite(Number(raw)) && Number(raw) > 0;
    const rawNum = hasValidRaw ? Number(raw) : null;

    // When worn in a secondary slot with default/uncustomized Z-index, adopt the equipped slot's default Z
    if (equippedSlot && equippedSlot !== item?.category && slotDefaultZ !== null) {
      if (rawNum === null || rawNum === primaryDefaultZ) {
        return slotDefaultZ;
      }
    }
    if (rawNum !== null) return rawNum;
    return fallbackZ ?? slotDefaultZ ?? primaryDefaultZ;
  }

  function getEquippedItemsSorted() {
    const seen = new Set();
    const entries = [];

    const addClothing = (slot) => {
      const id = equipped[slot];
      if (!id || seen.has(id)) return;
      const rawItem = getItemById(id);
      if (!rawItem) return;
      const item = getEffectiveItem(rawItem);
      seen.add(id);
      entries.push({
        slot,
        item,
        effZ: resolveItemZ(item, null, slot),
        weight: SLOT_ORDER_WEIGHT[slot] ?? 0
      });
    };

    addClothing('shoes');
    addClothing('bottom');
    addClothing('top');
    addClothing('overshirt');
    addClothing('outerwear');

    // Enforce strict inner-to-outer torso z-order: top < overshirt < outerwear
    const topEntry = entries.find(e => e.slot === 'top');
    const overshirtEntry = entries.find(e => e.slot === 'overshirt');
    const outerwearEntry = entries.find(e => e.slot === 'outerwear');

    if (overshirtEntry && topEntry && overshirtEntry.effZ <= topEntry.effZ) {
      overshirtEntry.effZ = topEntry.effZ + 0.1;
    }
    if (outerwearEntry) {
      const minBelow = Math.max(
        topEntry ? topEntry.effZ + 0.2 : -Infinity,
        overshirtEntry ? overshirtEntry.effZ + 0.1 : -Infinity
      );
      if (outerwearEntry.effZ <= minBelow) {
        outerwearEntry.effZ = minBelow;
      }
    }

    // Accessories default to z_index 50 (above outerwear 40) with slot-order tiebreaker,
    // while still honoring custom Z-Index adjustments (e.g., tucking a scarf behind a jacket).
    for (let i = 0; i < equipped.accessories.length; i++) {
      const id = equipped.accessories[i];
      if (!id || seen.has(id)) continue;
      const rawItem = getItemById(id);
      if (!rawItem) continue;
      const item = getEffectiveItem(rawItem);
      seen.add(id);
      entries.push({
        slot: 'accessory',
        item,
        effZ: resolveItemZ(item, 50),
        weight: 5 + i
      });
    }

    entries.sort((a, b) => (a.effZ - b.effZ) || (a.weight - b.weight));
    return entries.map(e => e.item);
  }

  function renderClothingCanvas(activeItems) {
    const canvas = $('clothingCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const selectedIdx = activeItems.findIndex(i => i.id === selectedFitItemId);
    const selected = selectedIdx >= 0 ? activeItems[selectedIdx] : null;
    const showUnderGhost = fitMode && fitSubMode === 'mask_under' && selected && canItemMaskUnder(selected);

    if (showUnderGhost) {
      const below = activeItems.slice(0, selectedIdx);
      const above = activeItems.slice(selectedIdx + 1);

      underGhostCtx.clearRect(0, 0, STAGE_W, STAGE_H);
      underGhostCtx.save();
      underGhostCtx.globalAlpha = 0.22;
      below.forEach(item => {
        const img = getImage(item.image_path);
        if (!img.complete || img.naturalWidth === 0) return;
        drawWarpedItem(underGhostCtx, item, img, STAGE_W, STAGE_H);
      });
      underGhostCtx.restore();

      scratchCtx.clearRect(0, 0, STAGE_W, STAGE_H);
      below.forEach(item => {
        if (canItemMaskUnder(item) && item.layer_mask && item.layer_mask.length) {
          applyMaskStrokes(scratchCtx, item.layer_mask, STAGE_W, STAGE_H);
        }
        const img = getImage(item.image_path);
        if (!img.complete || img.naturalWidth === 0) return;
        drawWarpedItem(scratchCtx, item, img, STAGE_W, STAGE_H);
      });
      if (selected.layer_mask && selected.layer_mask.length) {
        applyMaskStrokes(scratchCtx, selected.layer_mask, STAGE_W, STAGE_H);
      }

      compositeMaskUnderLayers(ctx, selected, above);
      return;
    }

    activeItems.forEach(item => {
      if (canItemMaskUnder(item) && item.layer_mask && item.layer_mask.length) {
        applyMaskStrokes(ctx, item.layer_mask, canvas.width, canvas.height);
      }
      const img = getImage(item.image_path);
      if (!img.complete || img.naturalWidth === 0) return;
      drawWarpedItem(ctx, item, img, canvas.width, canvas.height);
    });
  }

  function compositeMaskUnderLayers(ctx, selected, above) {
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    ctx.drawImage(underGhostCanvas, 0, 0);
    ctx.drawImage(scratchCanvas, 0, 0);

    const selImg = getImage(selected.image_path);
    if (selImg.complete && selImg.naturalWidth > 0) {
      drawWarpedItem(ctx, selected, selImg, STAGE_W, STAGE_H);
    }
    above.forEach(item => {
      if (canItemMaskUnder(item) && item.layer_mask && item.layer_mask.length) {
        applyMaskStrokes(ctx, item.layer_mask, STAGE_W, STAGE_H);
      }
      const img = getImage(item.image_path);
      if (!img.complete || img.naturalWidth === 0) return;
      drawWarpedItem(ctx, item, img, STAGE_W, STAGE_H);
    });
  }

  function resolveBoxHeight(target, fallbackImagePath = null) {
    if (target.height !== null && target.height !== undefined && Number.isFinite(Number(target.height))) {
      return Number(target.height);
    }
    const imgPath = target.image_path || fallbackImagePath;
    return getItemHeight(target, imgPath ? getImage(imgPath) : null);
  }

  function updateBoxElementStyle(el, target, fallbackImagePath = null) {
    const h = resolveBoxHeight(target, fallbackImagePath);
    el.style.left = `${target.offset_x}%`;
    el.style.top = `${target.offset_y}%`;
    el.style.width = `${target.width}%`;
    el.style.height = `${h}%`;
    el.style.transform = target.rotation ? `rotate(${target.rotation}deg)` : '';
  }

  function updateWarpOverlayInPlace(item, fallbackImagePath = null) {
    if (!overlayRefs || overlayRefs.type !== 'warp') return;
    const pts = item.warp_points;
    const h = resolveBoxHeight(item, fallbackImagePath);
    const cx = item.offset_x + item.width * 0.5;
    const cy = item.offset_y + h * 0.5;
    const rot = item.rotation || 0;

    const stagePt = (pt) => rotateStagePoint(
      item.offset_x + pt.x * item.width,
      item.offset_y + pt.y * h,
      cx, cy, rot
    );

    const coords = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      coords[i] = stagePt(pts[i]);
      const pin = overlayRefs.pins[i];
      if (pin) {
        pin.style.left = `${coords[i][0]}%`;
        pin.style.top = `${coords[i][1]}%`;
      }
    }

    for (let i = 0; i < overlayRefs.edges.length; i++) {
      const edge = overlayRefs.edges[i];
      const [x1, y1] = coords[edge.a];
      const [x2, y2] = coords[edge.b];
      edge.line.setAttribute('x1', x1);
      edge.line.setAttribute('y1', y1);
      edge.line.setAttribute('x2', x2);
      edge.line.setAttribute('y2', y2);
    }
  }

  function renderFitOverlay(activeItems) {
    const overlay = $('fitOverlay');
    overlay.innerHTML = '';
    overlay.classList.remove('warp-pin-dense');
    overlay.style.cursor = 'default';
    overlay.style.touchAction = '';
    overlay.onpointerdown = null;
    overlay.onpointermove = null;
    overlay.onpointerenter = null;
    overlay.onpointerleave = null;
    overlayRefs = null;
    cachedOverlayRect = null;

    if (!fitMode) {
      overlay.classList.add('hidden');
      return;
    }
    overlay.classList.remove('hidden');

    const selected = activeItems.find(i => i.id === selectedFitItemId);
    if (!selected) return;
    const selectedId = selected.id;

    if (fitSubMode === 'erase' || fitSubMode === 'mask_under') {
      overlay.style.cursor = 'none';
      overlay.style.touchAction = 'none';

      if (mirrorMode) {
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'absolute inset-0 w-full h-full pointer-events-none');
        svg.setAttribute('viewBox', '0 0 100 100');
        svg.setAttribute('preserveAspectRatio', 'none');
        const axis = document.createElementNS(svgNS, 'line');
        axis.setAttribute('x1', 50); axis.setAttribute('y1', 0);
        axis.setAttribute('x2', 50); axis.setAttribute('y2', 100);
        axis.setAttribute('stroke', 'rgb(var(--rgb-accent) / 0.45)');
        axis.setAttribute('stroke-width', '0.35');
        axis.setAttribute('stroke-dasharray', '1.2 1.2');
        svg.appendChild(axis);
        overlay.appendChild(svg);
      }

      const cursorRing = document.createElement('div');
      cursorRing.className = 'eraser-cursor hidden';
      overlay.appendChild(cursorRing);

      const mirrorRing = document.createElement('div');
      mirrorRing.className = 'eraser-cursor hidden opacity-60';
      overlay.appendChild(mirrorRing);

      const getRect = () => {
        if (!cachedOverlayRect) cachedOverlayRect = overlay.getBoundingClientRect();
        return cachedOverlayRect;
      };

      const updateCursor = (e) => {
        const rect = getRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const dPx = (brushSize * 2 / 100) * rect.width;

        cursorRing.style.width = `${dPx}px`;
        cursorRing.style.height = `${dPx}px`;
        cursorRing.style.left = `${x}px`;
        cursorRing.style.top = `${y}px`;
        cursorRing.classList.remove('hidden');

        if (mirrorMode) {
          mirrorRing.style.width = `${dPx}px`;
          mirrorRing.style.height = `${dPx}px`;
          mirrorRing.style.left = `${rect.width - x}px`;
          mirrorRing.style.top = `${y}px`;
          mirrorRing.classList.remove('hidden');
        } else {
          mirrorRing.classList.add('hidden');
        }
      };

      overlay.onpointerenter = () => { cachedOverlayRect = overlay.getBoundingClientRect(); };
      overlay.onpointermove = updateCursor;
      overlay.onpointerleave = () => {
        cursorRing.classList.add('hidden');
        mirrorRing.classList.add('hidden');
      };
      overlay.onpointerdown = (e) => {
        const liveItem = getItemById(selectedId);
        const liveTarget = getActiveFitTarget(liveItem);
        if (!liveItem || !liveTarget) return;
        cachedOverlayRect = overlay.getBoundingClientRect();
        updateCursor(e);
        startEraseStroke(e, liveItem, liveTarget, updateCursor);
      };
      return;
    }

    activeItems.forEach(item => {
      if (item.id === selectedFitItemId) return;
      const boxes = (supportsPairMode(item) && item.split_config)
        ? [item.split_config.left, item.split_config.right]
        : [{ offset_x: item.offset_x, offset_y: item.offset_y, width: item.width, height: getItemHeight(item, getImage(item.image_path)), rotation: item.rotation || 0 }];

      boxes.forEach(b => {
        const box = document.createElement('div');
        box.className = 'absolute border border-dashed border-taupe/40 hover:border-berry cursor-pointer';
        updateBoxElementStyle(box, b);
        box.onclick = (e) => {
          e.stopPropagation();
          setSelectedFitItem(item.id);
          renderFitPanel();
          renderStage();
        };
        overlay.appendChild(box);
      });
    });

    const img = getImage(selected.image_path);
    const h = getItemHeight(selected, img);
    if ((selected.height === null || selected.height === undefined) && img && img.complete && img.naturalWidth > 0) {
      const liveTarget = getActiveFitTarget(getItemById(selectedId));
      if (liveTarget) liveTarget.height = h;
      selected.height = h;
    }

    const HANDLES = [
      { id: 'nw', left: '0%',   top: '0%',   cursor: 'nwse-resize' },
      { id: 'n',  left: '50%',  top: '0%',   cursor: 'ns-resize' },
      { id: 'ne', left: '100%', top: '0%',   cursor: 'nesw-resize' },
      { id: 'e',  left: '100%', top: '50%',  cursor: 'ew-resize' },
      { id: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
      { id: 's',  left: '50%',  top: '100%', cursor: 'ns-resize' },
      { id: 'sw', left: '0%',   top: '100%', cursor: 'nesw-resize' },
      { id: 'w',  left: '0%',   top: '50%',  cursor: 'ew-resize' }
    ];

    const selectedIsSplit = Boolean(supportsPairMode(selected) && selected.split_config);
    if (fitSubMode === 'box' || selectedIsSplit) {
      if (selectedIsSplit) {
        if (mirrorMode) {
          const svgNS = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(svgNS, 'svg');
          svg.setAttribute('class', 'absolute inset-0 w-full h-full pointer-events-none');
          svg.setAttribute('viewBox', '0 0 100 100');
          svg.setAttribute('preserveAspectRatio', 'none');
          const axis = document.createElementNS(svgNS, 'line');
          axis.setAttribute('x1', 50); axis.setAttribute('y1', 0);
          axis.setAttribute('x2', 50); axis.setAttribute('y2', 100);
          axis.setAttribute('stroke', 'rgb(var(--rgb-accent) / 0.45)');
          axis.setAttribute('stroke-width', '0.3');
          axis.setAttribute('stroke-dasharray', '1.2 1.2');
          svg.appendChild(axis);
          overlay.appendChild(svg);
        }

        const sideBoxes = {};
        overlayRefs = { type: 'split', boxes: sideBoxes };

        ['left', 'right'].forEach(side => {
          const piece = selected.split_config[side];
          const isActive = activePairSide === side;
          const box = document.createElement('div');
          box.className = isActive
            ? 'absolute border-2 border-berry bg-berry/5 cursor-move z-30 touch-none'
            : 'absolute border border-dashed border-berry/50 bg-berry/5 cursor-pointer z-20 touch-none';
          updateBoxElementStyle(box, piece);
          sideBoxes[side] = box;

          const badge = document.createElement('div');
          badge.className = `absolute -top-5 left-0 text-[10px] font-bold px-1.5 py-0.5 rounded pointer-events-none ${
            isActive ? 'bg-berry text-onAccent' : 'bg-ivory text-berry border border-berryEdge'
          }`;
          badge.textContent = side === 'left' ? 'L' : 'R';
          box.appendChild(badge);

          const syncDom = () => {
            const liveTarget = getActiveFitTarget(getItemById(selectedId));
            if (!liveTarget || !liveTarget.split_config) return;
            syncMirroredPiece(liveTarget.split_config, side);
            if (sideBoxes.left) updateBoxElementStyle(sideBoxes.left, liveTarget.split_config.left);
            if (sideBoxes.right) updateBoxElementStyle(sideBoxes.right, liveTarget.split_config.right);
          };

          box.addEventListener('pointerdown', (e) => {
            if (e.target.dataset.handle) return;
            const liveTarget = getActiveFitTarget(getItemById(selectedId));
            const livePiece = liveTarget && liveTarget.split_config ? liveTarget.split_config[side] : null;
            if (!livePiece) return;
            const switched = activePairSide !== side;
            activePairSide = side;
            if (switched) renderFitPanel();
            startBoxMove(e, livePiece, syncDom, switched);
          });

          if (isActive) {
            HANDLES.forEach(hd => {
              const el = document.createElement('div');
              el.className = 'resize-handle';
              el.dataset.handle = hd.id;
              el.style.left = hd.left;
              el.style.top = hd.top;
              el.style.cursor = hd.cursor;
              el.addEventListener('pointerdown', (e) => {
                const liveTarget = getActiveFitTarget(getItemById(selectedId));
                const livePiece = liveTarget && liveTarget.split_config ? liveTarget.split_config[side] : null;
                if (!livePiece) return;
                startBoxResize(e, livePiece, hd.id, syncDom);
              });
              box.appendChild(el);
            });
          }

          overlay.appendChild(box);
        });
        return;
      }

      const box = document.createElement('div');
      box.className = 'absolute border-2 border-berry bg-berry/5 cursor-move touch-none';
      updateBoxElementStyle(box, selected);
      overlayRefs = { type: 'box', box };

      const syncBoxDom = () => {
        const liveItem = getItemById(selectedId);
        const liveTarget = getActiveFitTarget(liveItem);
        if (liveItem && liveTarget) updateBoxElementStyle(box, liveTarget, liveItem.image_path);
      };

      box.addEventListener('pointerdown', (e) => {
        if (e.target.dataset.handle) return;
        const liveItem = getItemById(selectedId);
        const liveTarget = getActiveFitTarget(liveItem);
        if (!liveItem || !liveTarget) return;
        startBoxMove(e, liveTarget, syncBoxDom, false);
      });

      HANDLES.forEach(hd => {
        const el = document.createElement('div');
        el.className = 'resize-handle';
        el.dataset.handle = hd.id;
        el.style.left = hd.left;
        el.style.top = hd.top;
        el.style.cursor = hd.cursor;
        el.addEventListener('pointerdown', (e) => {
          const liveItem = getItemById(selectedId);
          const liveTarget = getActiveFitTarget(liveItem);
          if (!liveItem || !liveTarget) return;
          startBoxResize(e, liveTarget, hd.id, syncBoxDom, liveItem.image_path);
        });
        box.appendChild(el);
      });

      overlay.appendChild(box);
    } else {
      const liveTarget = getActiveFitTarget(getItemById(selectedId));
      const pts = ensureWarpGrid(liveTarget || selected);
      if (liveTarget) liveTarget.warp_points = pts;
      selected.warp_points = pts;
      const gridSize = getWarpGridSize(pts);
      overlay.classList.toggle('warp-pin-dense', gridSize >= 6);
      const warpH = resolveBoxHeight(selected);

      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'absolute inset-0 w-full h-full pointer-events-none');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('preserveAspectRatio', 'none');

      const cx = selected.offset_x + selected.width * 0.5;
      const cy = selected.offset_y + warpH * 0.5;
      const rot = selected.rotation || 0;

      const stagePt = (pt) => rotateStagePoint(
        selected.offset_x + pt.x * selected.width,
        selected.offset_y + pt.y * warpH,
        cx, cy, rot
      );

      if (mirrorMode) {
        const [ax1, ay1] = rotateStagePoint(cx, selected.offset_y, cx, cy, rot);
        const [ax2, ay2] = rotateStagePoint(cx, selected.offset_y + warpH, cx, cy, rot);
        const axis = document.createElementNS(svgNS, 'line');
        axis.setAttribute('x1', ax1); axis.setAttribute('y1', ay1);
        axis.setAttribute('x2', ax2); axis.setAttribute('y2', ay2);
        axis.setAttribute('stroke', 'rgb(var(--rgb-accent) / 0.55)');
        axis.setAttribute('stroke-width', '0.35');
        axis.setAttribute('stroke-dasharray', '1.2 1.2');
        svg.appendChild(axis);
      }

      const edges = [];
      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          const idxA = r * gridSize + c;
          const [x1, y1] = stagePt(pts[idxA]);
          if (c < gridSize - 1) {
            const idxB = idxA + 1;
            const [x2, y2] = stagePt(pts[idxB]);
            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', x1); line.setAttribute('y1', y1);
            line.setAttribute('x2', x2); line.setAttribute('y2', y2);
            line.setAttribute('stroke', 'rgb(var(--rgb-accent) / 0.4)');
            line.setAttribute('stroke-width', '0.28');
            svg.appendChild(line);
            edges.push({ a: idxA, b: idxB, line });
          }
          if (r < gridSize - 1) {
            const idxB = (r + 1) * gridSize + c;
            const [x2, y2] = stagePt(pts[idxB]);
            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', x1); line.setAttribute('y1', y1);
            line.setAttribute('x2', x2); line.setAttribute('y2', y2);
            line.setAttribute('stroke', 'rgb(var(--rgb-accent) / 0.4)');
            line.setAttribute('stroke-width', '0.28');
            svg.appendChild(line);
            edges.push({ a: idxA, b: idxB, line });
          }
        }
      }
      overlay.appendChild(svg);

      const pins = new Array(pts.length);
      pts.forEach((pt, idx) => {
        const [sx, sy] = stagePt(pt);
        const pin = document.createElement('div');
        pin.className = 'warp-pin';
        pin.style.left = `${sx}%`;
        pin.style.top = `${sy}%`;
        pin.addEventListener('pointerdown', (e) => {
          const liveItem = getItemById(selectedId);
          const curTarget = getActiveFitTarget(liveItem);
          if (!liveItem || !curTarget) return;
          curTarget.warp_points = ensureWarpGrid(curTarget);
          startPinDrag(e, liveItem, curTarget, idx);
        });
        overlay.appendChild(pin);
        pins[idx] = pin;
      });

      overlayRefs = { type: 'warp', pins, edges };
    }
  }

  function resetActiveDrag() {
    if (!activeDragCleanup) return;
    const prev = activeDragCleanup;
    activeDragCleanup = null;
    try {
      prev();
    } finally {
      isDraggingWarp = false;
      isInteractingWithFit = false;
    }
  }

  function startEraseStroke(e, item, target, updateCursor) {
    if (e.isPrimary === false) return;
    resetActiveDrag();
    e.preventDefault();
    e.stopPropagation();
    const rect = $('avatarStage').getBoundingClientRect();
    if (!rect || rect.width < 2 || rect.height < 2) return;

    const fitTarget = target || item;
    const maskKey = (fitSubMode === 'mask_under' && canItemMaskUnder(item)) ? 'layer_mask' : 'avatar_mask';
    if (!Array.isArray(fitTarget[maskKey])) fitTarget[maskKey] = [];

    const getPct = (ev) => ({
      x: Number((((ev.clientX - rect.left) / rect.width) * 100).toFixed(2)),
      y: Number((((ev.clientY - rect.top) / rect.height) * 100).toFixed(2))
    });

    const firstPt = getPct(e);
    if (!Number.isFinite(firstPt.x) || !Number.isFinite(firstPt.y)) return;
    const pointerId = e.pointerId;
    const stroke = { r: brushSize, mirror: mirrorMode, pts: [firstPt] };
    fitTarget[maskKey].push(stroke);
    isInteractingWithFit = true;

    const activeItems = getEquippedItemsSorted();
    const selectedIdx = activeItems.findIndex(i => i.id === item.id);
    const above = selectedIdx >= 0 ? activeItems.slice(selectedIdx + 1) : [];
    const clothingCtx = $('clothingCanvas').getContext('2d');
    const avatarCtx = $('avatarCanvas').getContext('2d');
    let compositeRafId = 0;

    if (maskKey === 'layer_mask') {
      // Initial composite prepares underGhostCanvas and scratchCanvas once for the stroke
      renderClothingCanvas(activeItems);
    } else {
      stampMaskSegment(avatarCtx, firstPt, null, stroke.r, stroke.mirror, STAGE_W, STAGE_H);
    }

    const scheduleComposite = () => {
      if (compositeRafId) return;
      compositeRafId = requestAnimationFrame(() => {
        compositeRafId = 0;
        compositeMaskUnderLayers(clothingCtx, getEffectiveItem(item), above);
      });
    };

    const onMove = (ev) => {
      if (pointerId !== undefined && ev.pointerId !== pointerId) return;
      updateCursor(ev);
      const pt = getPct(ev);
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
      const last = stroke.pts[stroke.pts.length - 1];
      if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 0.4) {
        stroke.pts.push(pt);
        if (maskKey === 'layer_mask') {
          stampMaskSegment(scratchCtx, last, pt, stroke.r, stroke.mirror, STAGE_W, STAGE_H);
          scheduleComposite();
        } else {
          stampMaskSegment(avatarCtx, last, pt, stroke.r, stroke.mirror, STAGE_W, STAGE_H);
        }
      }
    };

    let cleaned = false;
    const cleanup = (ev) => {
      if (ev && ev.type !== 'blur' && pointerId !== undefined && ev.pointerId !== undefined && ev.pointerId !== pointerId) return;
      if (cleaned) return;
      cleaned = true;
      try {
        if (compositeRafId) {
          cancelAnimationFrame(compositeRafId);
          compositeRafId = 0;
          compositeMaskUnderLayers(clothingCtx, getEffectiveItem(item), above);
        }
        markFitDirty(item.id, { delayMs: 300 });
      } finally {
        if (activeDragCleanup === cleanup) activeDragCleanup = null;
        isInteractingWithFit = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
        window.removeEventListener('pointercancel', cleanup);
        window.removeEventListener('blur', cleanup);
      }
    };

    activeDragCleanup = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
    window.addEventListener('blur', cleanup);
  }

  function startBoxMove(e, target, onAfterUpdate, rebuildOverlayOnEnd) {
    if (e.isPrimary === false) return;
    resetActiveDrag();
    e.preventDefault();
    e.stopPropagation();
    const rect = $('avatarStage').getBoundingClientRect();
    if (!rect || rect.width < 2 || rect.height < 2) return;
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = Number(target.offset_x);
    const origY = Number(target.offset_y);
    if (!Number.isFinite(origX) || !Number.isFinite(origY)) return;

    const itemId = selectedFitItemId;
    let moved = false;
    isInteractingWithFit = true;

    const onMove = (ev) => {
      if (pointerId !== undefined && ev.pointerId !== pointerId) return;
      const nx = Number((origX + ((ev.clientX - startX) / rect.width) * 100).toFixed(2));
      const ny = Number((origY + ((ev.clientY - startY) / rect.height) * 100).toFixed(2));
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      target.offset_x = nx;
      target.offset_y = ny;
      moved = true;
      if (onAfterUpdate) onAfterUpdate();
      scheduleStageRender({ clothing: true });
    };
    let cleaned = false;
    const cleanup = (ev) => {
      if (ev && ev.type !== 'blur' && pointerId !== undefined && ev.pointerId !== undefined && ev.pointerId !== pointerId) return;
      if (cleaned) return;
      cleaned = true;
      try {
        if (rebuildOverlayOnEnd) scheduleStageRender({ overlay: true });
        if (moved && itemId) markFitDirty(itemId, { delayMs: 250 });
      } finally {
        if (activeDragCleanup === cleanup) activeDragCleanup = null;
        isInteractingWithFit = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
        window.removeEventListener('pointercancel', cleanup);
        window.removeEventListener('blur', cleanup);
      }
    };
    activeDragCleanup = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
    window.addEventListener('blur', cleanup);
  }

  function startBoxResize(e, target, handle, onAfterUpdate, fallbackImagePath = null) {
    if (e.isPrimary === false) return;
    resetActiveDrag();
    e.preventDefault();
    e.stopPropagation();
    const rect = $('avatarStage').getBoundingClientRect();
    if (!rect || rect.width < 2 || rect.height < 2) return;
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const oX = Number(target.offset_x);
    const oY = Number(target.offset_y);
    const oW = Number(target.width);
    const oH = resolveBoxHeight(target, fallbackImagePath);
    if (!Number.isFinite(oX) || !Number.isFinite(oY) || !Number.isFinite(oW) || !Number.isFinite(oH) || oW <= 0 || oH <= 0) {
      return;
    }
    const aspect = oH / oW;

    const itemId = selectedFitItemId;
    let moved = false;
    isInteractingWithFit = true;

    const onMove = (ev) => {
      if (pointerId !== undefined && ev.pointerId !== pointerId) return;
      const dx = ((ev.clientX - startX) / rect.width) * 100;
      const dy = ((ev.clientY - startY) / rect.height) * 100;

      let nx = oX, ny = oY, nw = oW, nh = oH;
      const isCorner = handle.length === 2;

      if (isCorner) {
        if (handle.includes('e')) nw = Math.max(5, oW + dx);
        if (handle.includes('w')) { nw = Math.max(5, oW - dx); nx = oX + (oW - nw); }
        nh = nw * aspect;
        if (handle.includes('n')) ny = oY + (oH - nh);
      } else {
        if (handle === 'e') nw = Math.max(5, oW + dx);
        if (handle === 'w') { nw = Math.max(5, oW - dx); nx = oX + (oW - nw); }
        if (handle === 's') nh = Math.max(4, oH + dy);
        if (handle === 'n') { nh = Math.max(4, oH - dy); ny = oY + (oH - nh); }
      }

      if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nw) || !Number.isFinite(nh)) return;
      target.offset_x = Number(nx.toFixed(2));
      target.offset_y = Number(ny.toFixed(2));
      target.width = Number(nw.toFixed(2));
      target.height = Number(nh.toFixed(2));
      moved = true;
      if (onAfterUpdate) onAfterUpdate();
      scheduleStageRender({ clothing: true });
    };
    let cleaned = false;
    const cleanup = (ev) => {
      if (ev && ev.type !== 'blur' && pointerId !== undefined && ev.pointerId !== undefined && ev.pointerId !== pointerId) return;
      if (cleaned) return;
      cleaned = true;
      try {
        if (moved && itemId) markFitDirty(itemId, { delayMs: 250 });
      } finally {
        if (activeDragCleanup === cleanup) activeDragCleanup = null;
        isInteractingWithFit = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
        window.removeEventListener('pointercancel', cleanup);
        window.removeEventListener('blur', cleanup);
      }
    };
    activeDragCleanup = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
    window.addEventListener('blur', cleanup);
  }

  function startPinDrag(e, item, target, pinIdx) {
    if (e.isPrimary === false) return;
    resetActiveDrag();
    e.preventDefault();
    e.stopPropagation();
    const rect = $('avatarStage').getBoundingClientRect();
    if (!rect || rect.width < 2 || rect.height < 2) return;
    const fitTarget = target || item;
    if (!Array.isArray(fitTarget.warp_points) || !fitTarget.warp_points[pinIdx]) return;
    const itemW = Number(fitTarget.width);
    const itemH = resolveBoxHeight(fitTarget, item.image_path);
    if (!Number.isFinite(itemW) || !Number.isFinite(itemH) || itemW <= 0 || itemH <= 0) return;

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const origPt = { ...fitTarget.warp_points[pinIdx] };

    const gridSize = getWarpGridSize(fitTarget.warp_points);
    const r = Math.floor(pinIdx / gridSize);
    const c = pinIdx % gridSize;
    const mirrorC = (gridSize - 1) - c;
    const mirrorIdx = r * gridSize + mirrorC;
    const origMirrorPt = (mirrorIdx !== pinIdx && fitTarget.warp_points[mirrorIdx]) ? { ...fitTarget.warp_points[mirrorIdx] } : null;

    const rot = fitTarget.rotation || 0;
    let moved = false;
    isDraggingWarp = true;
    isInteractingWithFit = true;

    const onMove = (ev) => {
      if (pointerId !== undefined && ev.pointerId !== pointerId) return;
      const dxStage = ((ev.clientX - startX) / rect.width) * 100;
      const dyStage = ((ev.clientY - startY) / rect.height) * 100;
      const [dxUnrot, dyUnrot] = rotateStagePoint(dxStage, dyStage, 0, 0, -rot);

      const dxLocal = dxUnrot / itemW;
      const dyLocal = dyUnrot / itemH;
      if (!Number.isFinite(dxLocal) || !Number.isFinite(dyLocal)) return;

      fitTarget.warp_points[pinIdx] = {
        x: Number((origPt.x + dxLocal).toFixed(4)),
        y: Number((origPt.y + dyLocal).toFixed(4))
      };

      if (mirrorMode && origMirrorPt) {
        fitTarget.warp_points[mirrorIdx] = {
          x: Number((origMirrorPt.x - dxLocal).toFixed(4)),
          y: Number((origMirrorPt.y + dyLocal).toFixed(4))
        };
      }

      moved = true;
      updateWarpOverlayInPlace(fitTarget, item.image_path);
      scheduleStageRender({ clothing: true });
    };
    let cleaned = false;
    const cleanup = (ev) => {
      if (ev && ev.type !== 'blur' && pointerId !== undefined && ev.pointerId !== undefined && ev.pointerId !== pointerId) return;
      if (cleaned) return;
      cleaned = true;
      try {
        // Re-render once at full mesh resolution when drag completes
        isDraggingWarp = false;
        scheduleStageRender({ clothing: true });
        if (moved) markFitDirty(item.id, { delayMs: 250 });
      } finally {
        if (activeDragCleanup === cleanup) activeDragCleanup = null;
        isDraggingWarp = false;
        isInteractingWithFit = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
        window.removeEventListener('pointercancel', cleanup);
        window.removeEventListener('blur', cleanup);
      }
    };
    activeDragCleanup = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
    window.addEventListener('blur', cleanup);
  }

  function renderFitPanel() {
    const chips = $('fitLayerChips');
    const activeItems = getEquippedItemsSorted();

    if (!activeItems.some(i => i.id === selectedFitItemId)) {
      setSelectedFitItem(activeItems.length ? activeItems[activeItems.length - 1].id : null);
    }

    const frag = document.createDocumentFragment();
    activeItems.forEach(item => {
      const btn = document.createElement('button');
      const active = item.id === selectedFitItemId;
      btn.className = `text-xs font-medium px-3 py-1 rounded-full border transition ${
        active ? 'bg-berry border-berry text-onAccent shadow-sm' : 'bg-cream border-sand text-espresso hover:border-berryEdge'
      }`;
      btn.textContent = item.name;
      btn.onclick = () => {
        setSelectedFitItem(item.id);
        renderFitPanel();
        renderStage();
      };
      frag.appendChild(btn);
    });
    chips.replaceChildren(frag);

    const selected = activeItems.find(i => i.id === selectedFitItemId);
    const variantRow = $('fitVariantRow');
    const variantChips = $('fitVariantChips');
    if (!selected) {
      $('selectedFitName').textContent = 'No item';
      $('fitTools').classList.add('hidden');
      if (variantRow) variantRow.classList.add('hidden');
      if (variantChips) variantChips.replaceChildren();
      return;
    }

    const baseItem = getItemById(selected.id);
    const hasVariants = Boolean(baseItem && getItemVariants(baseItem).length > 0);
    if (variantRow && variantChips) {
      if (hasVariants) {
        variantChips.replaceChildren(buildStylePillStrip(baseItem));
        variantRow.classList.remove('hidden');
      } else {
        variantRow.classList.add('hidden');
        variantChips.replaceChildren();
      }
    }

    const canMaskUnder = canItemMaskUnder(selected);
    const activeSlot = getEquippedSlotForItem(selected.id);
    const canPair = supportsPairMode(selected);
    const isShoes = selected.category === 'shoes';
    const isSplit = Boolean(canPair && selected.split_config);

    if (!canMaskUnder && fitSubMode === 'mask_under') fitSubMode = 'box';
    if (isSplit && fitSubMode === 'warp') fitSubMode = 'box';

    $('selectedFitName').textContent = selected.active_variant_label
      ? `${selected.name} (${selected.active_variant_label})`
      : selected.name;
    $('fitTools').classList.remove('hidden');
    $('fitZSlider').value = selected.z_index;
    $('fitZVal').textContent = selected.z_index;

    const isBox = fitSubMode === 'box';
    const isWarp = fitSubMode === 'warp';
    const isErase = fitSubMode === 'erase';
    const isMaskUnder = fitSubMode === 'mask_under';
    const isAnyErase = isErase || isMaskUnder;

    $('fitSubModeBar').className = `grid gap-1 bg-linen p-1 rounded-xl border border-sand ${canMaskUnder ? 'grid-cols-4' : 'grid-cols-3'}`;
    $('modeMaskUnderBtn').classList.toggle('hidden', !canMaskUnder);
    $('modeMaskUnderBtn').innerHTML = `<span class="ui-icon" aria-hidden="true">\u25EB</span><span>${activeSlot === 'overshirt' ? 'Mask Top' : 'Mask Under'}</span>`;

    $('modeBoxBtn').className = `icon-btn text-xs font-medium py-1.5 rounded-lg transition ${isBox ? 'bg-berry text-onAccent shadow-sm' : 'text-taupe hover:text-espresso'}`;
    $('modeWarpBtn').className = `icon-btn text-xs font-medium py-1.5 rounded-lg transition ${
      isSplit ? 'opacity-40 cursor-not-allowed text-taupe' : (isWarp ? 'bg-berry text-onAccent shadow-sm' : 'text-taupe hover:text-espresso')
    }`;
    $('modeWarpBtn').disabled = isSplit;
    $('modeEraseBtn').className = `icon-btn text-xs font-medium py-1.5 rounded-lg transition ${isErase ? 'bg-berry text-onAccent shadow-sm' : 'text-taupe hover:text-espresso'}`;
    $('modeMaskUnderBtn').className = `${canMaskUnder ? '' : 'hidden '}icon-btn text-xs font-medium py-1.5 rounded-lg transition ${isMaskUnder ? 'bg-berry text-onAccent shadow-sm' : 'text-taupe hover:text-espresso'}`;

    $('itemRotationRow').classList.toggle('hidden', !(isBox && !isSplit));
    $('itemRotSlider').value = selected.rotation || 0;
    $('itemRotVal').textContent = `${selected.rotation || 0}°`;

    $('pairModeSection').classList.toggle('hidden', !(isBox && canPair));
    if (canPair) {
      $('pairModeTitle').innerHTML = `<span class="ui-icon" aria-hidden="true">\u29C9</span><span>${isShoes ? 'Shoe Pair Mode' : 'Pair / Mirror Mode'}</span>`;
      const pMode = selected.split_config ? selected.split_config.mode : 'single';
      $('pairSingleBtn').className = `icon-btn text-xs font-medium py-1.5 rounded-lg border transition ${pMode === 'single' ? 'bg-berry text-onAccent border-berry' : 'bg-ivory text-espresso border-sand hover:border-berryEdge'}`;
      $('pairSplitBtn').className = `icon-btn text-xs font-medium py-1.5 rounded-lg border transition ${pMode === 'split' ? 'bg-berry text-onAccent border-berry' : 'bg-ivory text-espresso border-sand hover:border-berryEdge'}`;
      $('pairMirrorBtn').className = `icon-btn text-xs font-medium py-1.5 rounded-lg border transition ${pMode === 'mirror' ? 'bg-berry text-onAccent border-berry' : 'bg-ivory text-espresso border-sand hover:border-berryEdge'}`;

      $('pairActiveControls').classList.toggle('hidden', !isSplit);
      if (isSplit) {
        $('selectLeftPieceBtn').textContent = isShoes ? 'Left Shoe' : 'Left';
        $('selectRightPieceBtn').textContent = isShoes ? 'Right Shoe' : 'Right';
        $('selectLeftPieceBtn').className = `text-xs font-medium py-1.5 rounded-lg border transition ${activePairSide === 'left' ? 'bg-berry text-onAccent border-berry' : 'bg-ivory text-espresso border-sand hover:border-berryEdge'}`;
        $('selectRightPieceBtn').className = `text-xs font-medium py-1.5 rounded-lg border transition ${activePairSide === 'right' ? 'bg-berry text-onAccent border-berry' : 'bg-ivory text-espresso border-sand hover:border-berryEdge'}`;
        $('splitLineRow').classList.toggle('hidden', pMode !== 'split');
        const spPct = Math.round((selected.split_config.splitX || 0.5) * 100);
        $('splitLineSlider').value = spPct;
        $('splitLineVal').textContent = `${spPct}%`;

        const activePiece = selected.split_config[activePairSide];
        $('rotSideLabel').textContent = activePairSide === 'left' ? 'Left' : 'Right';
        $('pieceRotSlider').value = activePiece.rotation || 0;
        $('pieceRotVal').textContent = `${activePiece.rotation || 0}°`;
      }
    }

    const warpGridRow = $('warpGridRow');
    const warpGridPresets = $('warpGridPresets');
    const showWarpGrid = isWarp && !isSplit;
    if (warpGridRow) {
      warpGridRow.classList.toggle('hidden', !showWarpGrid);
      if (showWarpGrid && warpGridPresets) {
        const activeGridSize = getWarpGridSize(selected.warp_points);
        const countText = $('warpGridCountText');
        if (countText) {
          countText.textContent = `${activeGridSize}×${activeGridSize} (${activeGridSize * activeGridSize} pts)`;
        }
        const pFrag = document.createDocumentFragment();
        WARP_GRID_PRESETS.forEach(n => {
          const active = n === activeGridSize;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.warpGrid = String(n);
          btn.className = `warp-grid-btn text-[11px] font-medium py-1 rounded-lg border transition ${
            active
              ? 'bg-berry text-onAccent border-berry shadow-sm'
              : 'bg-ivory text-espresso border-sand hover:border-berryEdge'
          }`;
          btn.textContent = `${n}×${n}`;
          btn.onclick = () => changeWarpGridSize(n);
          pFrag.appendChild(btn);
        });
        warpGridPresets.replaceChildren(pFrag);
      }
    }

    $('clearEraseBtn').innerHTML = `<span class="ui-icon" aria-hidden="true">\u00D7</span><span>${
      isMaskUnder
        ? (activeSlot === 'overshirt' ? 'Clear Top Mask' : 'Clear Under Mask')
        : 'Clear Avatar Mask'
    }</span>`;

    $('mirrorControlRow').classList.toggle('hidden', isBox && !isSplit);
    $('eraserControls').classList.toggle('hidden', !isAnyErase);
    $('resetRow').classList.toggle('hidden', isAnyErase || isSplit);

    $('toggleMirrorBtn').textContent = mirrorMode ? 'ON' : 'OFF';
    $('toggleMirrorBtn').className = `text-xs font-semibold px-3 py-1 rounded-full transition ${
      mirrorMode ? 'bg-berry text-onAccent' : 'bg-linen text-taupe border border-sand'
    }`;
  }

  function changeWarpGridSize(newN) {
    if (!WARP_GRID_PRESETS.includes(newN)) return;
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target || (supportsPairMode(item) && target.split_config)) return;

    resetActiveDrag();
    const currentPts = ensureWarpGrid(target);
    const oldN = getWarpGridSize(currentPts);
    if (oldN === newN && Array.isArray(target.warp_points) && target.warp_points.length === newN * newN) {
      return;
    }

    target.warp_points = isIdentityWarp(target)
      ? createDefaultWarpPoints(newN)
      : resampleWarpPoints(currentPts, oldN, newN);
    warpedCache.delete(item.id);
    renderFitPanel();
    renderStage();
    persistItemTransform(item.id, { showFeedback: false });
  }

  function renderOutfitTagFilterBar() {
    const bar = $('outfitTagFilterBar');
    const frag = document.createDocumentFragment();
    const allTags = getAllOutfitTags();

    const makePill = (label, value) => {
      const active = activeOutfitTagFilter.toLowerCase() === value.toLowerCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `text-xs font-medium px-3 py-1 rounded-full border transition ${
        active
          ? 'bg-berry text-onAccent border-berry shadow-sm'
          : 'bg-cream text-taupe border-sand hover:border-berryEdge hover:text-espresso'
      }`;
      btn.textContent = label;
      btn.onclick = () => {
        activeOutfitTagFilter = value;
        renderOutfits();
      };
      return btn;
    };

    frag.appendChild(makePill('All', ''));
    allTags.forEach(tag => frag.appendChild(makePill(tag, tag)));
    bar.replaceChildren(frag);
  }

  function syncActiveOutfitHighlight() {
    const list = $('outfitsList');
    if (!list) return;
    list.querySelectorAll('.outfit-card').forEach(card => {
      const isMatch = activeEquippedOutfitId !== null && card.dataset.outfitId === String(activeEquippedOutfitId);
      card.classList.toggle('is-active-look', isMatch);
    });
  }

  function wearOutfit(outfit) {
    if (!outfit) return;
    if (dirtyFitItemIds.size) flushDirtyFitSaves();
    equipped = normalizeSlotsObject(outfit.slots, outfit.item_ids);
    applyOutfitVariantMap(outfit.variant_map);
    activeEquippedOutfitId = outfit.id;
    syncActiveOutfitHighlight();
    renderStage();
    if (activeTab === 'style') renderSlotControls();
    if (fitMode) renderFitPanel();
  }

  function getFilteredOutfits() {
    return activeOutfitTagFilter
      ? state.outfits.filter(o => (o.tags || []).some(t => t.toLowerCase() === activeOutfitTagFilter.toLowerCase()))
      : state.outfits;
  }

  function updateShuffleButtons(filteredOutfits) {
    const filtered = Array.isArray(filteredOutfits) ? filteredOutfits : getFilteredOutfits();
    const isEmpty = filtered.length === 0;
    const tooltip = isEmpty
      ? 'No outfits in this category'
      : (activeOutfitTagFilter ? `Pick a random ${activeOutfitTagFilter} outfit` : 'Pick a random outfit');

    ['shuffleOutfitBtn', 'shuffleOutfitMobileBtn'].forEach(id => {
      const btn = $(id);
      if (!btn) return;
      btn.disabled = isEmpty;
      btn.title = tooltip;
      btn.setAttribute('aria-label', tooltip);
    });
  }

  function pickNextShuffleOutfit(filtered, filterKey, currentOutfitId, historyMap, rng = Math.random) {
    if (!Array.isArray(filtered) || filtered.length === 0) return null;
    const key = String(filterKey || '__all__').toLowerCase();
    if (!historyMap[key]) historyMap[key] = new Set();
    const history = historyMap[key];

    const excludeCurrent = (o) => filtered.length <= 1 || currentOutfitId === null || String(o.id) !== String(currentOutfitId);
    let pool = filtered.filter(o => !history.has(o.id) && excludeCurrent(o));

    if (!pool.length) {
      history.clear();
      pool = filtered.filter(excludeCurrent);
      if (!pool.length) pool = filtered;
    }

    const rand = typeof rng === 'function' ? rng() : Math.random();
    const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(rand * pool.length)));
    const picked = pool[idx];
    history.add(picked.id);
    return picked;
  }

  function shuffleOutfit() {
    const filtered = getFilteredOutfits();
    const picked = pickNextShuffleOutfit(
      filtered,
      activeOutfitTagFilter,
      activeEquippedOutfitId,
      shuffledHistoryByFilter
    );
    if (!picked) return;

    closeOutfitActionMenu();
    wearOutfit(picked);

    const list = $('outfitsList');
    if (list) {
      const card = Array.from(list.querySelectorAll('.outfit-card'))
        .find(el => el.dataset.outfitId === String(picked.id));
      if (card) {
        if (typeof card.scrollIntoView === 'function') {
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        card.classList.remove('shuffle-picked');
        void card.offsetWidth;
        card.classList.add('shuffle-picked');
        card.addEventListener('animationend', () => {
          card.classList.remove('shuffle-picked');
        }, { once: true });
      }
    }
  }

  async function deleteOutfit(outfit) {
    if (!outfit) return;
    if (!confirm(`Delete outfit "${outfit.name}"?`)) return;
    try {
      await apiFetch(`/api/outfits/${outfit.id}`, { method: 'DELETE' });
      state.outfits = state.outfits.filter(o => o.id !== outfit.id);
      if (activeEquippedOutfitId === outfit.id) activeEquippedOutfitId = null;
      renderOutfits();
    } catch (err) {
      alert(err.message);
    }
  }

  function openOutfitActionMenu(outfit, anchorBtn) {
    const menu = $('outfitActionMenu');
    if (!menu || !anchorBtn) return;

    if (openActionMenuOutfit && openActionMenuOutfit.id === outfit.id && !menu.classList.contains('hidden')) {
      closeOutfitActionMenu();
      return;
    }

    closeWeatherPopover();
    openActionMenuOutfit = outfit;

    const photoCount = Number(outfit.photo_count || 0);
    const photosBtn = $('outfitActionPhotosBtn');
    const photosLabel = $('outfitActionPhotosLabel');
    if (photosBtn) {
      photosBtn.classList.toggle('hidden', photoCount === 0);
      if (photosLabel) {
        photosLabel.textContent = photoCount === 1 ? 'View Photo' : `View Photos (${photoCount})`;
      }
    }

    menu.classList.remove('hidden');
    const btnRect = anchorBtn.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const pad = 8;
    let left = btnRect.right - menuRect.width;
    let top = btnRect.bottom + 6;
    if (left < pad) left = pad;
    if (left + menuRect.width > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - menuRect.width - pad);
    }
    if (top + menuRect.height > window.innerHeight - pad) {
      top = Math.max(pad, btnRect.top - menuRect.height - 6);
    }
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
  }

  function renderOutfits() {
    renderOutfitTagFilterBar();
    closeOutfitActionMenu();
    const list = $('outfitsList');
    const prevScrollTop = list.scrollTop;

    const filtered = getFilteredOutfits();
    updateShuffleButtons(filtered);

    if (!filtered.length) {
      list.innerHTML = `<div class="col-span-full text-center py-10 px-4 bg-cream border border-dashed border-sand rounded-2xl text-sm text-taupe">${
        activeOutfitTagFilter ? `No outfits in "${escapeHtml(activeOutfitTagFilter)}".` : 'No saved outfits yet.'
      }</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.forEach(outfit => {
      const normalized = normalizeSlotsObject(outfit.slots, outfit.item_ids);
      const displayIds = slotsToPayload(normalized).item_ids;
      const thumbs = displayIds
        .map(id => getItemById(id))
        .filter(Boolean)
        .map(i => {
          const vId = outfit.variant_map ? outfit.variant_map[String(i.id)] : null;
          const src = getVariantThumbUrl(i, vId);
          return src
            ? `<img src="${src}" loading="lazy" decoding="async" alt="" title="${escapeHtml(i.name)}" class="w-11 h-11 object-contain bg-avatarBg rounded-lg border border-sand p-1" />`
            : '';
        })
        .join('');

      const tagPills = (outfit.tags || []).length
        ? `<div class="outfit-card-desktop-only flex flex-wrap gap-1">${outfit.tags.map(t => `<span class="text-[10px] font-medium bg-berrySoft text-softText px-2 py-0.5 rounded-full">${escapeHtml(t)}</span>`).join('')}</div>`
        : '';

      const photoCount = Number(outfit.photo_count || 0);
      const photoThumbSrc = outfit.photo_thumb ? safeUploadUrl(outfit.photo_thumb) : '';
      const photoBadgeHtml = photoCount > 0
        ? `<button type="button" class="view-outfit-photos-btn icon-pill bg-ivory hover:bg-berrySoft text-espresso hover:text-softText border border-sand hover:border-berryEdge pl-1 pr-2 py-0.5 rounded-full text-[11px] font-medium transition shrink-0" title="View ${photoCount} real-life ${photoCount === 1 ? 'photo' : 'photos'}">
            ${photoThumbSrc ? `<img src="${photoThumbSrc}" loading="lazy" decoding="async" alt="" class="outfit-card-desktop-only w-5 h-5 rounded-full object-cover border border-sand/80" />` : '<span class="ui-icon outfit-card-desktop-only" aria-hidden="true">\u25EB</span>'}
            <span class="ui-icon text-[10px] opacity-75" aria-hidden="true">\u25EB</span><span>${photoCount}</span>
          </button>`
        : '';

      const isActiveLook = activeEquippedOutfitId !== null && String(activeEquippedOutfitId) === String(outfit.id);
      const card = document.createElement('div');
      card.dataset.outfitId = String(outfit.id);
      card.className = `outfit-card bg-cream hover:border-berryEdge border border-sand rounded-2xl p-3.5 space-y-2.5 transition flex flex-col justify-between${isActiveLook ? ' is-active-look' : ''}`;
      card.innerHTML = `
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-1.5">
            <div class="min-w-0 flex-1">
              <div class="outfit-card-title font-serif font-semibold text-base text-espresso truncate">${escapeHtml(outfit.name)}</div>
              ${outfit.notes ? `<div class="outfit-card-desktop-only text-xs text-taupe line-clamp-2 mt-0.5">${escapeHtml(outfit.notes)}</div>` : ''}
            </div>
            <div class="flex items-center gap-1 shrink-0">
              ${photoBadgeHtml}
              <button type="button" class="outfit-card-more-btn" aria-label="More options for ${escapeHtml(outfit.name)}" title="More options"><span class="ui-icon" aria-hidden="true">\u22EF</span></button>
              <button class="del-outfit-btn outfit-card-desktop-only text-sm text-taupe hover:text-berry px-1.5 py-0.5 rounded-full hover:bg-berrySoft transition" title="Delete Outfit"><span class="ui-icon" aria-hidden="true">\u00D7</span></button>
            </div>
          </div>
          ${tagPills}
          <div class="outfit-card-thumbs flex flex-wrap gap-1.5">${thumbs}</div>
        </div>
        <div class="outfit-card-desktop-only flex gap-1.5 pt-1">
          <button class="load-outfit-btn flex-1 text-xs font-medium bg-ivory hover:bg-berry hover:text-onAccent text-berry border border-berryEdge py-1.5 rounded-xl transition">
            Wear
          </button>
          <button class="edit-outfit-btn icon-btn text-xs font-medium bg-linen hover:bg-sand text-espresso px-3 py-1.5 rounded-xl transition">
            <span class="ui-icon" aria-hidden="true">\u270E</span><span>Edit</span>
          </button>
        </div>
      `;
      const viewPhotosBtn = card.querySelector('.view-outfit-photos-btn');
      if (viewPhotosBtn) {
        viewPhotosBtn.onclick = (e) => {
          e.stopPropagation();
          openOutfitPhotosLightbox(outfit);
        };
      }
      const moreBtn = card.querySelector('.outfit-card-more-btn');
      if (moreBtn) {
        moreBtn.onclick = (e) => {
          e.stopPropagation();
          openOutfitActionMenu(outfit, moreBtn);
        };
      }
      card.onclick = (e) => {
        if (!isMobileViewport()) return;
        if (e.target.closest('button')) return;
        wearOutfit(outfit);
      };
      card.querySelector('.load-outfit-btn').onclick = () => wearOutfit(outfit);
      card.querySelector('.edit-outfit-btn').onclick = () => openEditOutfitModal(outfit);
      card.querySelector('.del-outfit-btn').onclick = () => deleteOutfit(outfit);
      frag.appendChild(card);
    });

    list.replaceChildren(frag);
    list.scrollTop = prevScrollTop;
  }

  function updateEditOutfitTagsButton() {
    const btn = $('editOutfitTagsBtn');
    if (!btn) return;
    if (isEditingOutfitTags) {
      btn.className = 'icon-btn bg-berry hover:bg-berryDark text-onAccent border border-berry text-xs font-medium px-2.5 py-1.5 rounded-xl transition shrink-0';
      btn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u2713</span><span>Done</span>';
    } else {
      btn.className = 'icon-btn bg-linen hover:bg-berrySoft text-espresso hover:text-berry border border-sand hover:border-berryEdge text-xs font-medium px-2.5 py-1.5 rounded-xl transition shrink-0';
      btn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u270E</span><span>Edit Categories</span>';
    }
  }

  async function deleteOutfitCategory(tagName) {
    if (!confirm(`Delete category "${tagName}"? Saved outfits will keep all their items and just lose this tag.`)) {
      return;
    }
    const targetKey = String(tagName || '').trim().toLowerCase();
    try {
      const data = await apiFetch(`/api/outfit-categories/${encodeURIComponent(tagName)}`, {
        method: 'DELETE'
      });
      state.hidden_outfit_tags = Array.isArray(data.hidden_outfit_tags)
        ? data.hidden_outfit_tags
        : state.hidden_outfit_tags;
      state.outfits = state.outfits.map(o => ({
        ...o,
        tags: (o.tags || []).filter(t => String(t || '').trim().toLowerCase() !== targetKey)
      }));
      sessionCustomTags = sessionCustomTags.filter(t => String(t || '').trim().toLowerCase() !== targetKey);
      for (const t of Array.from(modalSelectedTags)) {
        if (String(t || '').trim().toLowerCase() === targetKey) {
          modalSelectedTags.delete(t);
        }
      }
      if (activeOutfitTagFilter && activeOutfitTagFilter.toLowerCase() === targetKey) {
        activeOutfitTagFilter = '';
      }
      if (getAllOutfitTags().length === 0) {
        isEditingOutfitTags = false;
      }
      renderOutfitModalTags();
      renderOutfits();
    } catch (err) {
      alert(err.message);
    }
  }

  function renderOutfitModalTags() {
    updateEditOutfitTagsButton();
    const container = $('outfitModalTagChips');
    const frag = document.createDocumentFragment();
    const allTags = getAllOutfitTags();

    if (!allTags.length) {
      const empty = document.createElement('span');
      empty.className = 'text-xs text-taupe/80';
      empty.textContent = 'No categories yet — add one below.';
      frag.appendChild(empty);
      container.replaceChildren(frag);
      return;
    }

    allTags.forEach(tag => {
      const isSelected = Array.from(modalSelectedTags).some(t => t.toLowerCase() === tag.toLowerCase());
      if (isEditingOutfitTags) {
        const chip = document.createElement('span');
        chip.className = 'inline-flex items-center gap-1 text-xs font-medium pl-3 pr-1.5 py-1 rounded-full border bg-cream text-espresso border-berryEdge';
        const labelSpan = document.createElement('span');
        labelSpan.textContent = tag;
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'slot-step-btn w-5 h-5 rounded-full text-taupe hover:text-onAccent hover:bg-berry transition';
        delBtn.title = `Delete category "${tag}"`;
        delBtn.setAttribute('aria-label', `Delete category ${tag}`);
        delBtn.innerHTML = '<span class="ui-icon text-xs" aria-hidden="true">\u00D7</span>';
        delBtn.onclick = () => deleteOutfitCategory(tag);
        chip.appendChild(labelSpan);
        chip.appendChild(delBtn);
        frag.appendChild(chip);
        return;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `text-xs font-medium px-3 py-1 rounded-full border transition ${
        isSelected
          ? 'bg-berry text-onAccent border-berry shadow-sm'
          : 'bg-cream text-espresso border-sand hover:border-berryEdge'
      }`;
      btn.textContent = tag;
      btn.onclick = () => {
        const existing = Array.from(modalSelectedTags).find(t => t.toLowerCase() === tag.toLowerCase());
        if (existing) {
          modalSelectedTags.delete(existing);
        } else {
          modalSelectedTags.add(tag);
        }
        renderOutfitModalTags();
      };
      frag.appendChild(btn);
    });

    container.replaceChildren(frag);
  }

  function renderOutfitSlotSelects(slotState) {
    if (slotState) {
      modalOutfitSlots = {
        outerwear: slotState.outerwear || null,
        overshirt: slotState.overshirt || null,
        top: slotState.top || null,
        bottom: slotState.bottom || null,
        shoes: slotState.shoes || null,
        accessories: Array.isArray(slotState.accessories) && slotState.accessories.length
          ? [...slotState.accessories]
          : [null]
      };
    }

    const container = $('outfitSlotSelects');
    const frag = document.createDocumentFragment();

    // 1. Clothing slot selects (including Overshirt mid-layer)
    CLOTHING_SLOTS.forEach(slot => {
      const selectedId = modalOutfitSlots[slot.id] || '';
      const pool = state.items.filter(i => getItemCategories(i).includes(slot.id) || i.id === selectedId);
      const row = document.createElement('div');
      row.className = 'flex items-center gap-2';
      row.innerHTML = `
        <label class="text-xs text-taupe w-24 shrink-0">${escapeHtml(slot.label)}</label>
        <select data-modal-slot="${escapeHtml(slot.id)}" class="modal-slot-select flex-1 min-w-0 bg-ivory border border-sand rounded-lg px-2.5 py-1.5 text-xs text-espresso focus:outline-none focus:border-berry">
          <option value="">None</option>
          ${pool.map(i => `<option value="${escapeHtml(i.id)}" ${String(i.id) === String(selectedId) ? 'selected' : ''}>${escapeHtml(i.name)}</option>`).join('')}
        </select>
      `;
      row.querySelector('select').onchange = (e) => {
        const picked = Number(e.target.value) || null;
        if (picked) {
          for (const other of CLOTHING_SLOTS) {
            if (other.id !== slot.id && modalOutfitSlots[other.id] === picked) {
              modalOutfitSlots[other.id] = null;
            }
          }
        }
        modalOutfitSlots[slot.id] = picked;
        renderOutfitSlotSelects();
      };
      frag.appendChild(row);
    });

    // 2. Dynamic accessory slot selects
    if (!modalOutfitSlots.accessories.length) modalOutfitSlots.accessories = [null];
    const accItems = state.items.filter(i => i.category === 'accessory');
    const accCount = modalOutfitSlots.accessories.length;

    modalOutfitSlots.accessories.forEach((selectedId, idx) => {
      const otherIds = new Set(
        modalOutfitSlots.accessories.filter((id, i) => i !== idx && id)
      );
      const label = accCount > 1 ? `Accessory ${idx + 1}` : 'Accessory';
      const row = document.createElement('div');
      row.className = 'flex items-center gap-1.5';
      const reorderBtns = accCount > 1 ? `
        <button type="button" data-m-acc-idx="${idx}" data-move="-1" class="modal-acc-move slot-step-btn text-[10px] text-taupe hover:text-berry px-1 py-1 rounded ${idx === 0 ? 'opacity-30 cursor-not-allowed' : ''}" ${idx === 0 ? 'disabled' : ''} title="Move behind"><span class="ui-icon" aria-hidden="true">\u2191</span></button>
        <button type="button" data-m-acc-idx="${idx}" data-move="1" class="modal-acc-move slot-step-btn text-[10px] text-taupe hover:text-berry px-1 py-1 rounded ${idx === accCount - 1 ? 'opacity-30 cursor-not-allowed' : ''}" ${idx === accCount - 1 ? 'disabled' : ''} title="Move in front"><span class="ui-icon" aria-hidden="true">\u2193</span></button>
      ` : '';
      row.innerHTML = `
        <label class="text-xs text-taupe w-24 shrink-0">${escapeHtml(label)}</label>
        <select data-m-acc-idx="${idx}" class="modal-acc-select flex-1 min-w-0 bg-ivory border border-sand rounded-lg px-2.5 py-1.5 text-xs text-espresso focus:outline-none focus:border-berry">
          <option value="">None</option>
          ${accItems.map(i => `<option value="${escapeHtml(i.id)}" ${String(i.id) === String(selectedId) ? 'selected' : ''} ${otherIds.has(i.id) ? 'disabled' : ''}>${escapeHtml(i.name)}</option>`).join('')}
        </select>
        ${reorderBtns}
        <button type="button" data-m-acc-idx="${idx}" class="modal-acc-remove text-sm text-taupe hover:text-berry px-1.5 py-1 rounded-lg hover:bg-berrySoft transition" title="${accCount > 1 ? 'Remove' : 'Clear'}"><span class="ui-icon" aria-hidden="true">\u00D7</span></button>
      `;
      row.querySelector('select').onchange = (e) => {
        modalOutfitSlots.accessories[idx] = Number(e.target.value) || null;
        renderOutfitSlotSelects();
      };
      row.querySelectorAll('.modal-acc-move').forEach(btn => {
        btn.onclick = () => {
          const target = idx + Number(btn.dataset.move);
          if (target < 0 || target >= modalOutfitSlots.accessories.length) return;
          const tmp = modalOutfitSlots.accessories[idx];
          modalOutfitSlots.accessories[idx] = modalOutfitSlots.accessories[target];
          modalOutfitSlots.accessories[target] = tmp;
          renderOutfitSlotSelects();
        };
      });
      row.querySelector('.modal-acc-remove').onclick = () => {
        if (modalOutfitSlots.accessories.length > 1) {
          modalOutfitSlots.accessories.splice(idx, 1);
        } else {
          modalOutfitSlots.accessories[0] = null;
        }
        renderOutfitSlotSelects();
      };
      frag.appendChild(row);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'w-full text-[11px] font-medium text-taupe hover:text-berry bg-ivory hover:bg-berrySoft/40 border border-dashed border-sand hover:border-berryEdge py-1 rounded-lg transition';
    addBtn.textContent = '+ Add Accessory';
    addBtn.onclick = () => {
      modalOutfitSlots.accessories.push(null);
      renderOutfitSlotSelects();
    };
    frag.appendChild(addBtn);

    container.replaceChildren(frag);
  }

  function addCustomOutfitTag() {
    const input = $('customOutfitTagInput');
    const val = input.value.trim();
    if (!val) return;
    const lower = val.toLowerCase();
    if (Array.isArray(state.hidden_outfit_tags)) {
      state.hidden_outfit_tags = state.hidden_outfit_tags.filter(t => String(t).toLowerCase() !== lower);
    }
    const existing = getAllOutfitTags().find(t => t.toLowerCase() === lower);
    const tagToUse = existing || val;
    if (!existing) sessionCustomTags.push(tagToUse);
    modalSelectedTags.add(tagToUse);
    input.value = '';
    renderOutfitModalTags();
  }

  function clearStagedOutfitPhoto() {
    if (stagedOutfitPhotoUrl) {
      URL.revokeObjectURL(stagedOutfitPhotoUrl);
      stagedOutfitPhotoUrl = null;
    }
    stagedOutfitPhotoFile = null;
    const input = $('stagedOutfitPhotoInput');
    if (input) input.value = '';
  }

  function renderStagedOutfitPhotoRow() {
    const thumbWrap = $('outfitModalPhotoThumbWrap');
    const thumbImg = $('outfitModalPhotoThumb');
    const countEl = $('outfitModalPhotosCount');
    const viewBtn = $('outfitModalViewPhotosBtn');
    const clearBtn = $('outfitModalClearStagedPhotoBtn');
    const addBtn = $('outfitModalAddPhotoBtn');

    viewBtn.classList.add('hidden');
    if (stagedOutfitPhotoFile && stagedOutfitPhotoUrl) {
      thumbImg.src = stagedOutfitPhotoUrl;
      thumbWrap.classList.remove('hidden');
      countEl.textContent = stagedOutfitPhotoFile.name || 'Photo ready to upload';
      clearBtn.classList.remove('hidden');
      addBtn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u25EB</span><span>Change</span>';
    } else {
      thumbImg.src = '';
      thumbWrap.classList.add('hidden');
      countEl.textContent = 'Optional — attach a photo';
      clearBtn.classList.add('hidden');
      addBtn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u25EB</span><span>+ Photo</span>';
    }
  }

  function renderEditOutfitPhotosRow(outfit) {
    const thumbWrap = $('outfitModalPhotoThumbWrap');
    const thumbImg = $('outfitModalPhotoThumb');
    const countEl = $('outfitModalPhotosCount');
    const viewBtn = $('outfitModalViewPhotosBtn');
    const clearBtn = $('outfitModalClearStagedPhotoBtn');
    const addBtn = $('outfitModalAddPhotoBtn');

    const photoCount = Number(outfit.photo_count || 0);
    const thumbSrc = outfit.photo_thumb ? safeUploadUrl(outfit.photo_thumb) : '';

    clearBtn.classList.add('hidden');
    addBtn.innerHTML = '<span class="ui-icon" aria-hidden="true">\u25EB</span><span>+ Photo</span>';
    countEl.textContent = photoCount > 0
      ? `${photoCount} linked ${photoCount === 1 ? 'photo' : 'photos'}`
      : 'No photos linked yet';
    viewBtn.classList.toggle('hidden', photoCount === 0);

    if (photoCount > 0 && thumbSrc) {
      thumbImg.src = thumbSrc;
      thumbWrap.classList.remove('hidden');
    } else {
      thumbImg.src = '';
      thumbWrap.classList.add('hidden');
    }
  }

  function closeOutfitModal() {
    isEditingOutfitTags = false;
    clearStagedOutfitPhoto();
    $('outfitModal').classList.add('hidden');
  }

  function openSaveOutfitModal() {
    const { item_ids } = slotsToPayload(equipped);
    if (!item_ids.length) return alert('Equip at least one item on your avatar first.');
    isEditingOutfitTags = false;
    clearStagedOutfitPhoto();
    $('outfitForm').reset();
    $('editOutfitId').value = '';
    $('outfitModalTitle').textContent = 'Save Outfit';
    $('saveOutfitSubmitBtn').textContent = 'Save Outfit';
    $('saveOutfitSubmitBtn').disabled = false;
    modalSelectedTags = new Set();
    modalOutfitVariantMap = getActiveVariantMapForItems(item_ids);

    renderStagedOutfitPhotoRow();
    $('outfitModalViewPhotosBtn').onclick = null;
    $('outfitModalClearStagedPhotoBtn').onclick = () => {
      clearStagedOutfitPhoto();
      renderStagedOutfitPhotoRow();
    };
    $('outfitModalAddPhotoBtn').onclick = () => {
      $('stagedOutfitPhotoInput').click();
    };

    renderOutfitModalTags();
    renderOutfitSlotSelects(equipped);
    $('outfitModal').classList.remove('hidden');
  }

  function openEditOutfitModal(outfit) {
    isEditingOutfitTags = false;
    clearStagedOutfitPhoto();
    $('outfitForm').reset();
    $('editOutfitId').value = outfit.id;
    $('outfitModalTitle').textContent = 'Edit Outfit';
    $('saveOutfitSubmitBtn').textContent = 'Save Outfit';
    $('saveOutfitSubmitBtn').disabled = false;
    $('outfitName').value = outfit.name;
    $('outfitNotes').value = outfit.notes || '';
    modalSelectedTags = new Set(outfit.tags || []);
    modalOutfitVariantMap = filterVariantMapForItems(outfit.variant_map, outfit.item_ids);

    const refreshRow = () => {
      const fresh = state.outfits.find(o => o.id === outfit.id) || outfit;
      renderEditOutfitPhotosRow(fresh);
    };
    renderEditOutfitPhotosRow(outfit);
    $('outfitModalClearStagedPhotoBtn').onclick = null;
    $('outfitModalViewPhotosBtn').onclick = () => {
      const fresh = state.outfits.find(o => o.id === outfit.id) || outfit;
      openOutfitPhotosLightbox(fresh, { onMutated: refreshRow });
    };
    $('outfitModalAddPhotoBtn').onclick = () => {
      const currentModalItemIds = slotsToPayload(modalOutfitSlots).item_ids;
      openPhotoModal({
        outfitId: outfit.id,
        precheckItemIds: currentModalItemIds,
        onSaved: refreshRow
      });
    };

    const slotState = normalizeSlotsObject(outfit.slots, outfit.item_ids);
    renderOutfitModalTags();
    renderOutfitSlotSelects(slotState);
    $('outfitModal').classList.remove('hidden');
  }

  function renderClosetGrid() {
    const grid = $('closetGrid');
    const q = $('closetSearch').value.trim().toLowerCase();
    const cat = $('closetFilterCategory').value;
    const season = $('closetFilterSeason').value;
    const warmth = $('closetFilterWarmth').value;
    const color = $('closetFilterColor').value.trim().toLowerCase();
    const loc = $('closetFilterLocation').value.trim().toLowerCase();

    const filtered = state.items.filter(item => {
      if (q && !item.name.toLowerCase().includes(q)) return false;
      if (cat && !getItemCategories(item).includes(cat)) return false;
      if (season && !item.seasons.includes(season)) return false;
      if (warmth && String(item.warmth) !== warmth) return false;
      if (color && !item.color.toLowerCase().includes(color)) return false;
      if (loc && !item.location.toLowerCase().includes(loc)) return false;
      return true;
    });

    $('closetMatchCount').textContent = `${filtered.length} of ${state.items.length} items`;

    if (!filtered.length) {
      grid.innerHTML = '<div class="col-span-full text-center py-12 bg-ivory border border-dashed border-sand rounded-2xl text-sm text-taupe">No matching items.</div>';
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.forEach(item => {
      const isEquipped = isItemEquipped(item.id);
      const seasonTags = item.seasons.length
        ? item.seasons.map(s => `<span class="text-[10px] bg-linen text-taupe px-2 py-0.5 rounded-full">${escapeHtml(s)}</span>`).join('')
        : '';
      const thumbSrc = getThumbUrl(item);
      const photoCount = Number(item.photo_count || 0);

      const card = document.createElement('div');
      card.className = `bg-ivory border rounded-2xl p-3 shadow-sm flex flex-col gap-2.5 transition ${
        isEquipped ? 'border-berry ring-1 ring-berry/20' : 'border-sand hover:border-berryEdge'
      }`;
      card.innerHTML = `
        <div class="h-36 stage-bg rounded-xl flex items-center justify-center p-2.5 border border-sand/60 relative">
          ${thumbSrc ? `<img src="${thumbSrc}" loading="lazy" decoding="async" alt="" class="max-h-full max-w-full object-contain" />` : ''}
          ${photoCount > 0 ? `<button type="button" class="item-photos-badge icon-pill absolute top-2 left-2 text-[10px] font-semibold bg-ivory/90 hover:bg-berry text-espresso hover:text-onAccent border border-sand hover:border-berry px-2 py-0.5 rounded-full shadow-sm transition" title="Worn in ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}"><span class="ui-icon" aria-hidden="true">\u25EB</span><span>${photoCount}</span></button>` : ''}
          ${isEquipped ? '<span class="absolute top-2 right-2 text-[10px] font-semibold bg-berry text-onAccent px-2 py-0.5 rounded-full">Wearing</span>' : ''}
        </div>
        <div class="min-w-0 space-y-1">
          <div class="font-semibold text-sm text-espresso truncate">${escapeHtml(item.name)}</div>
          <div class="text-[11px] text-taupe capitalize truncate">${escapeHtml(item.category)} • Warmth ${escapeHtml(item.warmth)}/5</div>
          <div class="text-[11px] text-taupe/80 truncate">${escapeHtml(item.color || 'No color')} • ${escapeHtml(item.location)}</div>
          ${seasonTags ? `<div class="flex flex-wrap gap-1 pt-0.5">${seasonTags}</div>` : ''}
        </div>
        <div class="flex gap-1.5 mt-auto pt-1">
          <button class="try-item-btn flex-1 text-xs font-medium bg-berrySoft hover:bg-berry text-softText hover:text-onAccent py-1.5 rounded-lg transition">Try On</button>
          <button class="edit-item-btn icon-btn text-xs font-medium bg-linen hover:bg-sand text-espresso px-2.5 py-1.5 rounded-lg transition"><span class="ui-icon" aria-hidden="true">\u270E</span><span>Edit</span></button>
          <button class="del-item-btn slot-step-btn text-sm font-medium bg-cream hover:bg-berrySoft text-taupe hover:text-berry px-2 py-1.5 rounded-lg border border-sand transition" title="Delete"><span class="ui-icon" aria-hidden="true">\u00D7</span></button>
        </div>
      `;
      const photosBadge = card.querySelector('.item-photos-badge');
      if (photosBadge) {
        photosBadge.onclick = () => openItemPhotosGallery(item.id);
      }
      card.querySelector('.try-item-btn').onclick = () => {
        equipItemForTryOn(item);
        setSelectedFitItem(item.id);
        setActiveTab('style');
      };
      card.querySelector('.edit-item-btn').onclick = () => openEditModal(item);
      card.querySelector('.del-item-btn').onclick = async () => {
        if (!confirm(`Delete "${item.name}"?`)) return;
        try {
          await apiFetch(`/api/items/${item.id}`, { method: 'DELETE' });
          const pendingTimer = fitSaveTimers.get(item.id);
          if (pendingTimer) {
            clearTimeout(pendingTimer);
            fitSaveTimers.delete(item.id);
          }
          dirtyFitItemIds.delete(item.id);
          evictItemCaches(item);
          state.items = state.items.filter(i => i.id !== item.id);
          rebuildItemIndex();
          state.outfits = state.outfits.map(o => {
            const norm = normalizeSlotsObject(o.slots, o.item_ids);
            const { slots, item_ids } = slotsToPayload(norm);
            return { ...o, slots, item_ids, accessory_ids: slots.accessory_ids, variant_map: filterVariantMapForItems(o.variant_map, item_ids) };
          });
          removeItemFromEquipped(item.id);
          if (selectedFitItemId === item.id) setSelectedFitItem(null);
          renderAll();
        } catch (err) {
          alert(err.message);
        }
      };
      frag.appendChild(card);
    });

    grid.replaceChildren(frag);
  }

  function renderAll() {
    const countNum = $('itemCountNum');
    const countWord = document.querySelector('#itemCountBadge .item-count-word');
    if (countNum) {
      countNum.textContent = String(state.items.length);
      if (countWord) countWord.textContent = state.items.length === 1 ? ' item' : ' items';
    } else {
      $('itemCountBadge').textContent = `${state.items.length} ${state.items.length === 1 ? 'item' : 'items'}`;
    }
    if (activeTab === 'closet') {
      renderClosetGrid();
      if (isMobileViewport()) renderStage();
    } else {
      if (fitMode) renderFitPanel();
      renderStage();
      if (activeTab === 'outfits') renderOutfits();
      if (activeTab === 'style') renderSlotControls();
    }
  }

  function toggleFitMode() {
    const turningOff = fitMode;
    fitMode = !fitMode;
    if (turningOff) {
      resetActiveDrag();
      if (dirtyFitItemIds.size) flushDirtyFitSaves();
    }
    if (fitMode) {
      fitBodyOpen = true;
      $('fitPanelBody').classList.remove('hidden');
      $('fitBodyChevron').textContent = '▾';
      if (activeTab === 'closet') updateTabVisibility('style');
    }
    document.body.classList.toggle('mobile-fit-active', fitMode);
    syncStagePills();
    $('fitPanel').classList.toggle('hidden', !fitMode);
    if (isMobileViewport()) {
      const scrollBody = $('sheetScrollBody');
      if (scrollBody) scrollBody.scrollTop = 0;
      setSheetDetent(fitMode ? 'fit' : 'collapsed');
    }
    if (fitMode) renderFitPanel();
    if (activeTab === 'style') renderSlotControls();
    renderStage();
  }

  function setStyleFormError(msg) {
    const el = $('styleFormError');
    if (!el) return;
    if (!msg) {
      el.textContent = '';
      el.classList.add('hidden');
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function resetAddStyleForm({ hide = true } = {}) {
    if ($('newStyleLabel')) $('newStyleLabel').value = '';
    if ($('newStyleImage')) $('newStyleImage').value = '';
    setStyleFormError('');
    if (hide && $('addStyleFormBox')) $('addStyleFormBox').classList.add('hidden');
  }

  function renderItemModalStyles(item) {
    const section = $('itemModalStylesSection');
    const listEl = $('itemModalStylesList');
    const hintEl = $('itemModalStylesHint');
    if (!section || !listEl || !hintEl || !item) return;

    const variants = getItemVariants(item);
    hintEl.textContent = variants.length
      ? `${variants.length} extra ${variants.length === 1 ? 'style' : 'styles'}`
      : 'Default only';

    if (!variants.length) {
      listEl.classList.add('hidden');
      listEl.replaceChildren();
      return;
    }

    const frag = document.createDocumentFragment();
    variants.forEach(v => {
      const customThumb = (v.thumb_path || v.image_path) ? safeUploadUrl(v.thumb_path || v.image_path) : '';
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-2 bg-ivory border border-sand rounded-lg px-2.5 py-1.5';
      row.innerHTML = `
        <div class="flex items-center gap-2 min-w-0 flex-1">
          ${customThumb ? `<div class="w-7 h-7 rounded bg-avatarBg border border-sand/80 flex items-center justify-center shrink-0 overflow-hidden p-0.5"><img src="${customThumb}" loading="lazy" decoding="async" alt="" class="max-h-full max-w-full object-contain" /></div>` : ''}
          <div class="min-w-0">
            <div class="text-xs font-medium text-espresso truncate">${escapeHtml(v.label)}</div>
            ${!customThumb ? '<div class="text-[10px] text-taupe leading-tight">Uses main image</div>' : ''}
          </div>
        </div>
        <button type="button" class="del-style-variant-btn slot-step-btn w-6 h-6 rounded-full text-taupe hover:text-berry hover:bg-berrySoft transition shrink-0" title="Delete style" aria-label="Delete style ${escapeHtml(v.label)}">
          <span class="ui-icon text-xs" aria-hidden="true">\u00D7</span>
        </button>
      `;
      row.querySelector('.del-style-variant-btn').onclick = () => deleteItemVariant(item.id, v);
      frag.appendChild(row);
    });

    listEl.replaceChildren(frag);
    listEl.classList.remove('hidden');
  }

  async function deleteItemVariant(itemId, variant) {
    if (!variant) return;
    if (!confirm(`Delete style "${variant.label}"? Saved outfits using it will fall back to Default.`)) {
      return;
    }
    try {
      await apiFetch(`/api/items/${encodeURIComponent(itemId)}/variants/${encodeURIComponent(variant.id)}`, {
        method: 'DELETE'
      });
      const item = getItemById(itemId);
      if (item) {
        item.variants = getItemVariants(item).filter(v => v.id !== variant.id);
      }
      if (activeVariants.get(itemId) === variant.id) {
        activeVariants.delete(itemId);
      }
      warpedCache.delete(itemId);
      if (variant.image_path) {
        imageCache.delete(variant.image_path);
        failedImageUrls.delete(variant.image_path);
      }
      if (variant.thumb_path) {
        imageCache.delete(variant.thumb_path);
        failedImageUrls.delete(variant.thumb_path);
      }
      state.outfits = state.outfits.map(o => {
        if (!o.variant_map || o.variant_map[String(itemId)] !== variant.id) return o;
        const nextMap = { ...o.variant_map };
        delete nextMap[String(itemId)];
        return { ...o, variant_map: nextMap };
      });
      if (item) renderItemModalStyles(item);
      renderAll();
    } catch (err) {
      alert(err.message);
    }
  }

  function renderExtraCategoryPills() {
    const row = $('extraCategoriesRow');
    const container = $('extraCategoriesPills');
    if (!row || !container) return;

    const primary = $('itemCategory').value;
    if (!CLOTHING_CATEGORY_SET.has(primary)) {
      modalExtraCategories.clear();
      row.classList.add('hidden');
      container.replaceChildren();
      return;
    }

    modalExtraCategories.delete(primary);
    row.classList.remove('hidden');

    const frag = document.createDocumentFragment();
    EXTRA_CATEGORY_OPTIONS.forEach(opt => {
      if (opt.id === primary) return;
      const checked = modalExtraCategories.has(opt.id);
      const pill = document.createElement('label');
      pill.className = `extra-cat-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border cursor-pointer transition select-none ${
        checked
          ? 'bg-berrySoft/70 border-berry text-espresso font-medium'
          : 'bg-cream border-sand text-espresso hover:border-berryEdge'
      }`;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.name = 'extra_category';
      cb.value = opt.id;
      cb.checked = checked;
      cb.className = 'accent-berry';
      cb.onchange = () => {
        if (cb.checked) {
          modalExtraCategories.add(opt.id);
        } else {
          modalExtraCategories.delete(opt.id);
        }
        pill.className = `extra-cat-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border cursor-pointer transition select-none ${
          cb.checked
            ? 'bg-berrySoft/70 border-berry text-espresso font-medium'
            : 'bg-cream border-sand text-espresso hover:border-berryEdge'
        }`;
      };
      const text = document.createElement('span');
      text.textContent = opt.label;
      pill.appendChild(cb);
      pill.appendChild(text);
      frag.appendChild(pill);
    });

    container.replaceChildren(frag);
  }

  // =====================================================================
  // Reusable Vanilla-JS Garment Cropper & Item Image Preview
  // =====================================================================
  const MIN_CROP_SIZE = 0.1;
  let cropState = { x: 0, y: 0, w: 1, h: 1 };
  let cropOnApply = null;
  let cropActiveDragCleanup = null;
  let stagedItemImageUrl = null;
  let stagedItemCrop = null;
  let itemPreviewLoadSeq = 0;

  function isFullFrameCrop(c) {
    return !c || (c.x < 0.0005 && c.y < 0.0005 && c.w > 0.9995 && c.h > 0.9995);
  }

  function normalizeCropRect(raw) {
    if (!raw || typeof raw !== 'object') return { x: 0, y: 0, w: 1, h: 1 };
    let x = Number(raw.x);
    let y = Number(raw.y);
    let w = Number(raw.w);
    let h = Number(raw.h);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) {
      return { x: 0, y: 0, w: 1, h: 1 };
    }
    x = Math.max(0, Math.min(1 - MIN_CROP_SIZE, x));
    y = Math.max(0, Math.min(1 - MIN_CROP_SIZE, y));
    w = Math.max(MIN_CROP_SIZE, Math.min(1 - x, w));
    h = Math.max(MIN_CROP_SIZE, Math.min(1 - y, h));
    return {
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      w: Number(w.toFixed(4)),
      h: Number(h.toFixed(4))
    };
  }

  function resetCropDrag() {
    if (!cropActiveDragCleanup) return;
    const prev = cropActiveDragCleanup;
    cropActiveDragCleanup = null;
    prev();
  }

  function renderCropBox() {
    const box = $('cropBox');
    const hole = $('cropMaskHole');
    const leftPct = `${(cropState.x * 100).toFixed(3)}%`;
    const topPct = `${(cropState.y * 100).toFixed(3)}%`;
    const widthPct = `${(cropState.w * 100).toFixed(3)}%`;
    const heightPct = `${(cropState.h * 100).toFixed(3)}%`;
    for (const el of [box, hole]) {
      if (!el) continue;
      el.style.left = leftPct;
      el.style.top = topPct;
      el.style.width = widthPct;
      el.style.height = heightPct;
    }
    const dimsEl = $('cropDimsText');
    if (dimsEl) {
      dimsEl.textContent = `${Math.round(cropState.w * 100)}% × ${Math.round(cropState.h * 100)}%`;
    }
  }

  function setCropError(msg) {
    const el = $('cropErrorMsg');
    if (!el) return;
    if (!msg) {
      el.textContent = '';
      el.classList.add('hidden');
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function closeCropperModal() {
    resetCropDrag();
    cropOnApply = null;
    setCropError('');
    $('cropApplyBtn').disabled = false;
    $('cropModal').classList.add('hidden');
  }

  function openCropperModal({ src, title = 'Crop Garment', confirmLabel = 'Apply Crop', initialCrop = null, onApply = null } = {}) {
    if (!src) return;
    resetCropDrag();
    setCropError('');
    cropOnApply = onApply;
    cropState = normalizeCropRect(initialCrop);
    $('cropModalTitle').textContent = title;
    $('cropApplyLabel').textContent = confirmLabel;
    $('cropApplyBtn').disabled = false;
    $('cropSourceImg').src = src;
    renderCropBox();
    $('cropModal').classList.remove('hidden');
  }

  function startCropDrag(e, handle) {
    if (e.isPrimary === false) return;
    resetCropDrag();
    e.preventDefault();
    e.stopPropagation();

    const stage = $('cropStage');
    const rect = stage ? stage.getBoundingClientRect() : null;
    if (!rect || rect.width < 10 || rect.height < 10) return;

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...cropState };

    const onMove = (ev) => {
      if (pointerId !== undefined && ev.pointerId !== pointerId) return;
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;

      if (!handle) {
        // Drag inside crop box to move
        const nx = Math.max(0, Math.min(1 - orig.w, orig.x + dx));
        const ny = Math.max(0, Math.min(1 - orig.h, orig.y + dy));
        cropState = normalizeCropRect({ x: nx, y: ny, w: orig.w, h: orig.h });
      } else {
        let left = orig.x;
        let top = orig.y;
        let right = orig.x + orig.w;
        let bottom = orig.y + orig.h;

        if (handle.includes('w')) {
          left = Math.max(0, Math.min(right - MIN_CROP_SIZE, orig.x + dx));
        }
        if (handle.includes('e')) {
          right = Math.min(1, Math.max(left + MIN_CROP_SIZE, orig.x + orig.w + dx));
        }
        if (handle.includes('n')) {
          top = Math.max(0, Math.min(bottom - MIN_CROP_SIZE, orig.y + dy));
        }
        if (handle.includes('s')) {
          bottom = Math.min(1, Math.max(top + MIN_CROP_SIZE, orig.y + orig.h + dy));
        }
        cropState = normalizeCropRect({ x: left, y: top, w: right - left, h: bottom - top });
      }
      renderCropBox();
    };

    let cleaned = false;
    const cleanup = (ev) => {
      if (ev && ev.type !== 'blur' && pointerId !== undefined && ev.pointerId !== undefined && ev.pointerId !== pointerId) return;
      if (cleaned) return;
      cleaned = true;
      try {
        if (cropActiveDragCleanup === cleanup) cropActiveDragCleanup = null;
      } finally {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
        window.removeEventListener('pointercancel', cleanup);
        window.removeEventListener('blur', cleanup);
      }
    };

    cropActiveDragCleanup = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
    window.addEventListener('blur', cleanup);
  }

  function revokeStagedItemImageUrl() {
    if (stagedItemImageUrl) {
      URL.revokeObjectURL(stagedItemImageUrl);
      stagedItemImageUrl = null;
    }
    stagedItemCrop = null;
  }

  function renderItemModalPreview(src, crop = null, isEditMode = false) {
    const row = $('itemImagePreviewRow');
    const canvas = $('itemPreviewCanvas');
    const meta = $('itemImagePreviewMeta');
    const resetBtn = $('resetStagedCropBtn');
    if (!row || !canvas) return;

    if (!src) {
      row.classList.add('hidden');
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const activeCrop = crop && !isFullFrameCrop(crop) ? crop : null;
    if (meta) {
      meta.textContent = activeCrop
        ? `Cropped (${Math.round(activeCrop.w * 100)}% × ${Math.round(activeCrop.h * 100)}%)`
        : (isEditMode ? 'Current cutout' : 'Full image');
    }
    if (resetBtn) {
      resetBtn.classList.toggle('hidden', isEditMode || !activeCrop);
    }
    row.classList.remove('hidden');

    const seq = ++itemPreviewLoadSeq;
    const img = new Image();
    img.onload = () => {
      if (seq !== itemPreviewLoadSeq) return;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const nw = img.naturalWidth || 1;
      const nh = img.naturalHeight || 1;
      const sx = activeCrop ? activeCrop.x * nw : 0;
      const sy = activeCrop ? activeCrop.y * nh : 0;
      const sw = activeCrop ? Math.max(1, activeCrop.w * nw) : nw;
      const sh = activeCrop ? Math.max(1, activeCrop.h * nh) : nh;
      const scale = Math.min(canvas.width / sw, canvas.height / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (canvas.width - dw) / 2;
      const dy = (canvas.height - dh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    };
    img.src = src;
  }

  function clearLegacyCategoryOptions() {
    const sel = $('itemCategory');
    if (!sel) return;
    sel.querySelectorAll('option[data-legacy-cat="1"]').forEach(o => o.remove());
  }

  function closeItemModal() {
    revokeStagedItemImageUrl();
    resetAddStyleForm({ hide: true });
    $('itemModal').classList.add('hidden');
  }

  function openAddItemModal() {
    clearLegacyCategoryOptions();
    revokeStagedItemImageUrl();
    $('itemForm').reset();
    $('editItemId').value = '';
    $('itemModalTitle').textContent = 'Add Clothing Item';
    $('imageUploadRow').classList.remove('hidden');
    $('itemImage').required = true;
    renderItemModalPreview(null, null, false);
    modalExtraCategories = new Set();
    renderExtraCategoryPills();
    resetAddStyleForm({ hide: true });
    $('itemModalStylesSection').classList.add('hidden');
    $('itemModalPhotosRow').classList.add('hidden');
    $('itemModal').classList.remove('hidden');
  }

  function openEditModal(item) {
    clearLegacyCategoryOptions();
    revokeStagedItemImageUrl();
    const freshItem = getItemById(item.id) || item;
    $('editItemId').value = freshItem.id;
    $('itemModalTitle').textContent = 'Edit Clothing Item';
    $('imageUploadRow').classList.add('hidden');
    $('itemImage').required = false;
    renderItemModalPreview(safeUploadUrl(freshItem.image_path), null, true);
    $('itemName').value = freshItem.name;
    const catSel = $('itemCategory');
    if (catSel && freshItem.category && !Array.from(catSel.options).some(o => o.value === freshItem.category)) {
      const legacyOpt = document.createElement('option');
      legacyOpt.value = freshItem.category;
      legacyOpt.dataset.legacyCat = '1';
      legacyOpt.textContent = freshItem.category.charAt(0).toUpperCase() + freshItem.category.slice(1);
      catSel.appendChild(legacyOpt);
    }
    $('itemCategory').value = freshItem.category;
    $('itemColor').value = freshItem.color;
    $('itemLocation').value = freshItem.location;
    $('itemWarmth').value = freshItem.warmth;
    document.querySelectorAll('input[name="season"]').forEach(cb => {
      cb.checked = freshItem.seasons.includes(cb.value);
    });
    modalExtraCategories = new Set(Array.isArray(freshItem.extra_categories) ? freshItem.extra_categories : []);
    renderExtraCategoryPills();
    resetAddStyleForm({ hide: true });
    $('itemModalStylesSection').classList.remove('hidden');
    renderItemModalStyles(freshItem);

    const photoCount = Number(freshItem.photo_count || 0);
    $('itemModalPhotosRow').classList.remove('hidden');
    $('itemModalPhotosCount').textContent = photoCount > 0
      ? `Worn in ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}`
      : 'No photos tagged yet';
    $('itemModalViewPhotosBtn').onclick = () => {
      closeItemModal();
      openItemPhotosGallery(freshItem.id);
    };
    $('itemModalAddPhotoBtn').onclick = () => {
      closeItemModal();
      openPhotoModal({ precheckItemIds: [freshItem.id] });
    };
    $('itemModal').classList.remove('hidden');
  }

  // Keep cached overlay rect fresh on resize
  window.addEventListener('resize', () => {
    cachedOverlayRect = null;
  });

  // Tab listeners
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => setActiveTab(btn.dataset.tab);
  });

  // Weather state & helpers
  const WEATHER_REFRESH_MS = 30 * 60 * 1000;
  let weatherState = null;
  let selectedWeatherUnit = 'fahrenheit';

  function getWmoWeatherIcon(code) {
    const c = Number(code);
    if (c === 0) return '\u2600\uFE0E';
    if (c === 1 || c === 2 || c === 3) return '\u2601\uFE0E';
    if (c === 45 || c === 48) return '\u224B';
    if ((c >= 51 && c <= 57) || (c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return '\u2602\uFE0E';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return '\u2744\uFE0E';
    if (c === 95 || c === 96 || c === 99) return '\u26A1\uFE0E';
    return '\u2601\uFE0E';
  }

  function renderWeatherUnitButtons() {
    const isF = selectedWeatherUnit !== 'celsius';
    $('weatherUnitFBtn').className = `px-2 py-0.5 rounded-md transition ${
      isF ? 'bg-berry text-onAccent shadow-sm' : 'text-taupe hover:text-espresso'
    }`;
    $('weatherUnitCBtn').className = `px-2 py-0.5 rounded-md transition ${
      !isF ? 'bg-berry text-onAccent shadow-sm' : 'text-taupe hover:text-espresso'
    }`;
  }

  function setWeatherStatus(message, isError = false) {
    const el = $('weatherStatus');
    if (!message) {
      el.textContent = '';
      el.classList.add('hidden');
      return;
    }
    el.textContent = message;
    el.className = `text-xs leading-snug ${isError ? 'text-berry font-medium' : 'text-taupe'}`;
  }

  function syncWeatherSettingsForm() {
    const loc = weatherState && weatherState.configured ? weatherState.location : null;
    selectedWeatherUnit = (loc && loc.unit === 'celsius') ? 'celsius' : 'fahrenheit';
    renderWeatherUnitButtons();
    $('clearWeatherBtn').classList.toggle('hidden', !loc);
    const summary = $('weatherSummaryText');
    if (loc && loc.display_name) {
      if (weatherState && weatherState.available === false) {
        summary.textContent = `\u26A0\uFE0E Saved: ${loc.display_name} (forecast unavailable)`;
        summary.title = weatherState.error || 'Weather service temporarily unavailable';
        summary.className = 'text-[11px] text-berry truncate';
      } else {
        summary.textContent = `Saved: ${loc.display_name}`;
        summary.title = loc.display_name;
        summary.className = 'text-[11px] text-taupe truncate';
      }
    } else {
      summary.textContent = 'No location set';
      summary.title = '';
      summary.className = 'text-[11px] text-taupe/70 truncate';
    }
  }

  function openWeatherLocationModal() {
    const loc = weatherState && weatherState.configured ? weatherState.location : null;
    $('weatherLocationInput').value = loc ? (loc.query || loc.display_name || '') : '';
    setWeatherStatus(loc && loc.display_name ? `Current: ${loc.display_name}` : '', false);
    $('weatherLocationModal').classList.remove('hidden');
    requestAnimationFrame(() => $('weatherLocationInput').focus());
  }

  function closeWeatherLocationModal() {
    $('weatherLocationModal').classList.add('hidden');
  }

  function renderWeatherBar(data) {
    const pill = $('weatherPill');
    if (!data || !data.configured || !data.available || !data.current || !data.daily) {
      pill.classList.add('hidden');
      pill.classList.remove('inline-flex');
      closeWeatherPopover();
      return;
    }

    const highLowText = `H ${Math.round(data.daily.high)}° / L ${Math.round(data.daily.low)}°`;
    $('weatherIcon').textContent = getWmoWeatherIcon(data.current.weather_code);
    $('weatherCurrentTemp').textContent = `${Math.round(data.current.temperature)}°`;
    $('weatherHighLow').textContent = highLowText;

    const precip = Number(data.daily.precipitation_probability_max || 0);
    const precipWrap = $('weatherPrecipWrap');
    if (precip >= 20) {
      $('weatherPrecip').innerHTML = `<span class="ui-icon ui-icon--weather" aria-hidden="true">\u2602\uFE0E</span><span>${Math.round(precip)}%</span>`;
      precipWrap.classList.remove('hidden');
      precipWrap.classList.add('inline-flex');
    } else {
      precipWrap.classList.add('hidden');
      precipWrap.classList.remove('inline-flex');
    }

    const popLoc = $('weatherPopoverLoc');
    const popForecast = $('weatherPopoverForecast');
    if (popLoc) {
      popLoc.textContent = (data.location && data.location.display_name) ? data.location.display_name : 'Weather';
    }
    if (popForecast) {
      popForecast.innerHTML = precip >= 20
        ? `<span>${escapeHtml(highLowText)}</span><span class="opacity-45" aria-hidden="true">·</span><span class="icon-pill"><span class="ui-icon ui-icon--weather" aria-hidden="true">\u2602\uFE0E</span><span>${Math.round(precip)}%</span></span>`
        : `<span>${escapeHtml(highLowText)}</span>`;
    }

    const label = data.location && data.location.display_name
      ? `${data.location.display_name} — Click to update weather`
      : 'Weather settings';
    pill.title = label;
    pill.classList.remove('hidden');
    pill.classList.add('inline-flex');
  }

  async function loadWeather() {
    try {
      weatherState = await apiFetch('/api/weather');
      renderWeatherBar(weatherState);
      syncWeatherSettingsForm();
    } catch {
      renderWeatherBar(null);
    }
  }

  function renderAvatarSettingsGrid() {
    const grid = $('avatarVariantGrid');
    if (!grid) return;
    const frag = document.createDocumentFragment();
    const av = state.avatars || emptyAvatars();

    AVATAR_VARIANTS.forEach(v => {
      const currentUrl = av[v.id] || null;
      const safeUrl = currentUrl ? safeUploadUrl(currentUrl) : '';
      const card = document.createElement('div');
      card.className = 'bg-ivory border border-sand rounded-xl p-2.5 flex items-center gap-2.5';
      card.innerHTML = `
        <div class="w-11 h-14 rounded-lg stage-bg border border-sand/80 flex items-center justify-center shrink-0 overflow-hidden p-1 text-center">
          ${safeUrl
            ? `<img src="${safeUrl}" loading="lazy" decoding="async" alt="" class="max-h-full max-w-full object-contain" />`
            : `<span class="text-[9px] leading-tight text-taupe/75 font-medium px-0.5">${v.id === 'base' ? 'Not set' : 'Uses Base'}</span>`}
        </div>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="text-xs font-semibold text-espresso truncate">${escapeHtml(v.label)}</div>
          <div class="text-[10px] text-taupe leading-tight">${escapeHtml(v.desc)}</div>
          <div class="flex items-center gap-1.5 pt-0.5">
            <label class="icon-btn cursor-pointer bg-cream hover:bg-berrySoft text-berry border border-berryEdge text-[11px] font-medium px-2.5 py-0.5 rounded-lg transition">
              <span class="ui-icon" aria-hidden="true">\u21E7</span><span>${currentUrl ? 'Replace' : 'Upload'}</span>
              <input type="file" data-avatar-variant="${escapeHtml(v.id)}" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="avatar-variant-input hidden" />
            </label>
            ${v.clearable && currentUrl
              ? `<button type="button" data-clear-variant="${escapeHtml(v.id)}" class="clear-avatar-variant-btn text-[11px] font-medium text-taupe hover:text-berry px-1.5 py-0.5 rounded-lg hover:bg-berrySoft/60 transition">Clear</button>`
              : ''}
          </div>
        </div>
      `;
      frag.appendChild(card);
    });

    grid.replaceChildren(frag);

    grid.querySelectorAll('.avatar-variant-input').forEach(input => {
      input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const variant = e.target.dataset.avatarVariant;
        const fd = new FormData();
        fd.append('image', file);
        try {
          const oldUrl = state.avatars[variant];
          const data = await apiFetch(`/api/avatar/${encodeURIComponent(variant)}`, { method: 'POST', body: fd });
          if (oldUrl && oldUrl !== data.url) {
            imageCache.delete(oldUrl);
            failedImageUrls.delete(oldUrl);
          }
          if (data.url) failedImageUrls.delete(data.url);
          state.avatars = normalizeAvatarsState(data);
          state.avatar = state.avatars.base;
          preloadAvatarImages();
          renderAvatarSettingsGrid();
          renderStage();
        } catch (err) {
          alert(err.message);
        } finally {
          e.target.value = '';
        }
      };
    });

    grid.querySelectorAll('.clear-avatar-variant-btn').forEach(btn => {
      btn.onclick = async () => {
        const variant = btn.dataset.clearVariant;
        btn.disabled = true;
        try {
          const oldUrl = state.avatars[variant];
          const data = await apiFetch(`/api/avatar/${encodeURIComponent(variant)}`, { method: 'DELETE' });
          if (oldUrl) {
            imageCache.delete(oldUrl);
            failedImageUrls.delete(oldUrl);
          }
          state.avatars = normalizeAvatarsState(data);
          state.avatar = state.avatars.base;
          renderAvatarSettingsGrid();
          renderStage();
        } catch (err) {
          alert(err.message);
        } finally {
          btn.disabled = false;
        }
      };
    });
  }

  const THEME_META_COLORS = {
    rosewater: '#FAF6F4',
    matcha:    '#F6F7F2',
    chambray:  '#F5F7FB',
    espresso:  '#181415',
    starlight: '#131720'
  };

  function applyTheme(themeId, { persistLocal = true, renderPalette = true } = {}) {
    const valid = VALID_THEME_IDS.has(themeId) ? themeId : 'rosewater';
    currentTheme = valid;
    state.theme = valid;
    document.documentElement.dataset.theme = valid;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta && THEME_META_COLORS[valid]) {
      themeMeta.setAttribute('content', THEME_META_COLORS[valid]);
    }
    if (persistLocal) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, valid);
      } catch {
        // Ignore storage errors (e.g. private mode)
      }
    }
    if (renderPalette) renderThemePaletteGrid();
  }

  async function selectTheme(themeId) {
    if (!VALID_THEME_IDS.has(themeId)) return;
    applyTheme(themeId);
    try {
      await apiFetch('/api/settings/theme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: themeId })
      });
    } catch (err) {
      console.error('Failed to persist theme:', err);
    }
  }

  function renderThemePaletteGrid() {
    const grid = $('themePaletteGrid');
    if (!grid) return;
    const frag = document.createDocumentFragment();

    THEME_PALETTES.forEach(palette => {
      const isActive = currentTheme === palette.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(isActive));
      btn.dataset.themeId = palette.id;
      btn.className = `flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
        isActive
          ? 'bg-berrySoft/70 border-berry ring-1 ring-berry/25 text-espresso'
          : 'bg-ivory border-sand hover:border-berryEdge text-espresso'
      }`;

      const left = document.createElement('div');
      left.className = 'flex items-center gap-2 min-w-0';

      const swatchGroup = document.createElement('span');
      swatchGroup.className = 'inline-flex items-center -space-x-1 shrink-0';
      swatchGroup.setAttribute('aria-hidden', 'true');
      palette.swatches.forEach(hex => {
        const dot = document.createElement('span');
        dot.className = 'w-3.5 h-3.5 rounded-full border border-sand shrink-0';
        dot.style.backgroundColor = hex;
        swatchGroup.appendChild(dot);
      });

      const nameWrap = document.createElement('span');
      nameWrap.className = 'text-xs font-medium truncate';
      nameWrap.textContent = palette.name;

      const modeIcon = document.createElement('span');
      modeIcon.className = 'ui-icon text-[11px] text-taupe shrink-0';
      modeIcon.setAttribute('aria-hidden', 'true');
      modeIcon.textContent = palette.mode === 'dark' ? '\u263E' : '\u2600\uFE0E';

      left.appendChild(swatchGroup);
      left.appendChild(nameWrap);
      left.appendChild(modeIcon);

      const check = document.createElement('span');
      check.className = `ui-icon text-xs font-semibold shrink-0 ${isActive ? 'text-berry' : 'opacity-0'}`;
      check.setAttribute('aria-hidden', 'true');
      check.textContent = '\u2713';

      btn.appendChild(left);
      btn.appendChild(check);
      btn.onclick = () => selectTheme(palette.id);
      frag.appendChild(btn);
    });

    grid.replaceChildren(frag);
  }

  function openSettingsModal() {
    renderAvatarSettingsGrid();
    syncWeatherSettingsForm();
    renderThemePaletteGrid();
    $('settingsModal').classList.remove('hidden');
  }

  async function setWeatherUnit(unit) {
    if (selectedWeatherUnit === unit) return;
    selectedWeatherUnit = unit;
    renderWeatherUnitButtons();
    if (weatherState && weatherState.configured) {
      try {
        const data = await apiFetch('/api/weather/location', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ unit })
        });
        weatherState = data;
        renderWeatherBar(data);
        syncWeatherSettingsForm();
      } catch {
        // Keep UI responsive; next refresh will reconcile
      }
    }
  }

  // Settings modal & weather listeners
  $('openSettingsBtn').onclick = () => {
    closeWeatherPopover();
    closeOutfitActionMenu();
    openSettingsModal();
  };
  $('weatherPill').onclick = (e) => {
    if (isMobileViewport()) {
      e.stopPropagation();
      closeOutfitActionMenu();
      const pop = $('weatherPopover');
      if (pop) pop.classList.toggle('hidden');
      return;
    }
    openSettingsModal();
  };
  if ($('weatherPopoverSettingsBtn')) {
    $('weatherPopoverSettingsBtn').onclick = (e) => {
      e.stopPropagation();
      closeWeatherPopover();
      openSettingsModal();
    };
  }
  if ($('weatherPopover')) {
    $('weatherPopover').addEventListener('click', (e) => e.stopPropagation());
  }
  $('closeSettingsModalBtn').onclick = () => $('settingsModal').classList.add('hidden');
  $('settingsModal').onclick = (e) => {
    if (e.target === $('settingsModal')) $('settingsModal').classList.add('hidden');
  };

  $('openWeatherLocationBtn').onclick = openWeatherLocationModal;
  $('closeWeatherLocationModalBtn').onclick = closeWeatherLocationModal;
  $('cancelWeatherLocationBtn').onclick = closeWeatherLocationModal;
  $('weatherLocationModal').onclick = (e) => {
    if (e.target === $('weatherLocationModal')) closeWeatherLocationModal();
  };

  $('weatherUnitFBtn').onclick = () => setWeatherUnit('fahrenheit');
  $('weatherUnitCBtn').onclick = () => setWeatherUnit('celsius');

  $('weatherForm').onsubmit = async (e) => {
    e.preventDefault();
    const query = $('weatherLocationInput').value.trim();
    if (!query) {
      setWeatherStatus('Enter an address, city, or ZIP code.', true);
      return;
    }

    const saveBtn = $('saveWeatherBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    setWeatherStatus('Looking up location...', false);

    try {
      const data = await apiFetch('/api/weather/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, unit: selectedWeatherUnit })
      });
      weatherState = data;
      renderWeatherBar(data);
      syncWeatherSettingsForm();
      closeWeatherLocationModal();
    } catch (err) {
      setWeatherStatus(err.message || 'Could not find that location.', true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Location';
    }
  };

  $('clearWeatherBtn').onclick = async () => {
    const clearBtn = $('clearWeatherBtn');
    clearBtn.disabled = true;
    try {
      await apiFetch('/api/weather/location', { method: 'DELETE' });
      weatherState = { configured: false };
      renderWeatherBar(weatherState);
      syncWeatherSettingsForm();
    } catch (err) {
      alert(err.message || 'Failed to clear location.');
    } finally {
      clearBtn.disabled = false;
    }
  };

  // Collapsible drawer listeners
  $('styleFiltersBody').classList.toggle('hidden', !styleFiltersOpen);
  $('styleFiltersChevron').textContent = styleFiltersOpen ? '▾' : '▸';
  $('toggleStyleFiltersBtn').onclick = () => {
    styleFiltersOpen = !styleFiltersOpen;
    $('styleFiltersBody').classList.toggle('hidden', !styleFiltersOpen);
    $('styleFiltersChevron').textContent = styleFiltersOpen ? '▾' : '▸';
  };

  $('collapseFitHeaderBtn').onclick = () => {
    fitBodyOpen = !fitBodyOpen;
    $('fitPanelBody').classList.toggle('hidden', !fitBodyOpen);
    $('fitBodyChevron').textContent = fitBodyOpen ? '▾' : '▸';
  };

  ['filterSeason', 'filterWarmth'].forEach(id => {
    $(id).addEventListener('change', renderSlotControls);
  });

  $('clearFiltersBtn').onclick = () => {
    $('filterSeason').value = '';
    $('filterWarmth').value = '';
    renderSlotControls();
  };

  const debouncedRenderClosetGrid = debounce(renderClosetGrid, 120);
  ['closetSearch', 'closetFilterColor', 'closetFilterLocation'].forEach(id => {
    $(id).addEventListener('input', debouncedRenderClosetGrid);
  });
  ['closetFilterCategory', 'closetFilterSeason', 'closetFilterWarmth'].forEach(id => {
    $(id).addEventListener('change', renderClosetGrid);
  });

  $('clearClosetFiltersBtn').onclick = () => {
    $('closetSearch').value = '';
    $('closetFilterCategory').value = '';
    $('closetFilterSeason').value = '';
    $('closetFilterWarmth').value = '';
    $('closetFilterColor').value = '';
    $('closetFilterLocation').value = '';
    renderClosetGrid();
  };

  function clearAvatarStage() {
    if (dirtyFitItemIds.size) flushDirtyFitSaves();
    equipped = emptyEquipped();
    activeVariants.clear();
    activeEquippedOutfitId = null;
    syncActiveOutfitHighlight();
    setSelectedFitItem(null);
    renderStage();
    if (activeTab === 'style') renderSlotControls();
    if (fitMode) renderFitPanel();
  }

  // Unified frosted overlay pills inside the avatar stage (prevent leakage to fit drag/erase handlers)
  ['quickToggleFitBtn', 'clearStageBtn', 'mobileAddPhotoBtn'].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('pointerdown', (e) => e.stopPropagation());
  });
  $('quickToggleFitBtn').onclick = (e) => {
    e.stopPropagation();
    toggleFitMode();
  };
  $('clearStageBtn').onclick = (e) => {
    e.stopPropagation();
    clearAvatarStage();
  };
  if ($('mobileAddPhotoBtn')) {
    $('mobileAddPhotoBtn').onclick = (e) => {
      e.stopPropagation();
      const precheckItemIds = slotsToPayload(equipped).item_ids;
      const linkedOutfitId = (activeEquippedOutfitId !== null && state.outfits.some(o => o.id === activeEquippedOutfitId))
        ? activeEquippedOutfitId
        : null;
      openPhotoModal({ outfitId: linkedOutfitId, precheckItemIds });
    };
  }

  // Filter-aware random outfit shuffle (desktop header & mobile filter strip)
  ['shuffleOutfitBtn', 'shuffleOutfitMobileBtn'].forEach(id => {
    const btn = $(id);
    if (btn) btn.onclick = () => shuffleOutfit();
  });

  // Mobile outfit card action menu popover listeners
  if ($('outfitActionMenu')) {
    $('outfitActionMenu').addEventListener('click', (e) => e.stopPropagation());
  }
  if ($('outfitActionEditBtn')) {
    $('outfitActionEditBtn').onclick = () => {
      const target = openActionMenuOutfit;
      closeOutfitActionMenu();
      if (target) openEditOutfitModal(target);
    };
  }
  if ($('outfitActionPhotosBtn')) {
    $('outfitActionPhotosBtn').onclick = () => {
      const target = openActionMenuOutfit;
      closeOutfitActionMenu();
      if (target) openOutfitPhotosLightbox(target);
    };
  }
  if ($('outfitActionDeleteBtn')) {
    $('outfitActionDeleteBtn').onclick = () => {
      const target = openActionMenuOutfit;
      closeOutfitActionMenu();
      if (target) deleteOutfit(target);
    };
  }

  document.addEventListener('click', () => {
    closeWeatherPopover();
    closeOutfitActionMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeWeatherPopover();
      closeOutfitActionMenu();
    }
  });

  $('modeBoxBtn').onclick = () => { fitSubMode = 'box'; renderFitPanel(); renderStage(); };
  $('modeWarpBtn').onclick = () => { fitSubMode = 'warp'; renderFitPanel(); renderStage(); };
  $('modeEraseBtn').onclick = () => { fitSubMode = 'erase'; renderFitPanel(); renderStage(); };
  $('modeMaskUnderBtn').onclick = () => { fitSubMode = 'mask_under'; renderFitPanel(); renderStage(); };
  $('toggleMirrorBtn').onclick = () => { mirrorMode = !mirrorMode; renderFitPanel(); renderStage(); };

  // Single-item rotation listeners
  $('itemRotSlider').oninput = (e) => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target) return;
    target.rotation = Number(e.target.value);
    $('itemRotVal').textContent = `${target.rotation}°`;
    if (overlayRefs && overlayRefs.type === 'box') {
      updateBoxElementStyle(overlayRefs.box, target, item.image_path);
      scheduleStageRender({ clothing: true });
    } else {
      scheduleStageRender({ clothing: true, overlay: true });
    }
    markFitDirty(item.id, { delayMs: 450 });
  };

  $('resetItemRotBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target) return;
    target.rotation = 0;
    $('itemRotSlider').value = 0;
    $('itemRotVal').textContent = '0°';
    scheduleStageRender({ clothing: true, overlay: true });
    markFitDirty(item.id, { delayMs: 200 });
  };

  // Pair / Mirror mode listeners (shoes & accessories only)
  $('pairSingleBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target || !supportsPairMode(item)) return;
    target.split_config = null;
    renderFitPanel();
    renderStage();
    markFitDirty(item.id, { delayMs: 200 });
  };

  $('pairSplitBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target || !supportsPairMode(item)) return;
    target.split_config = createSplitConfig(getEffectiveItem(item), 'split');
    activePairSide = 'left';
    renderFitPanel();
    renderStage();
    markFitDirty(item.id, { delayMs: 200 });
  };

  $('pairMirrorBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target || !supportsPairMode(item)) return;
    target.split_config = createSplitConfig(getEffectiveItem(item), 'mirror');
    activePairSide = 'left';
    renderFitPanel();
    renderStage();
    markFitDirty(item.id, { delayMs: 200 });
  };

  $('selectLeftPieceBtn').onclick = () => { activePairSide = 'left'; renderFitPanel(); renderStage(); };
  $('selectRightPieceBtn').onclick = () => { activePairSide = 'right'; renderFitPanel(); renderStage(); };

  $('splitLineSlider').oninput = (e) => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target || !target.split_config) return;
    target.split_config.splitX = Number(e.target.value) / 100;
    $('splitLineVal').textContent = `${e.target.value}%`;
    scheduleStageRender({ clothing: true });
    markFitDirty(item.id, { delayMs: 450 });
  };

  $('pieceRotSlider').oninput = (e) => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target || !target.split_config) return;
    target.split_config[activePairSide].rotation = Number(e.target.value);
    syncMirroredPiece(target.split_config, activePairSide);
    $('pieceRotVal').textContent = `${e.target.value}°`;
    if (overlayRefs && overlayRefs.type === 'split') {
      if (overlayRefs.boxes.left) updateBoxElementStyle(overlayRefs.boxes.left, target.split_config.left);
      if (overlayRefs.boxes.right) updateBoxElementStyle(overlayRefs.boxes.right, target.split_config.right);
      scheduleStageRender({ clothing: true });
    } else {
      scheduleStageRender({ clothing: true, overlay: true });
    }
    markFitDirty(item.id, { delayMs: 450 });
  };

  $('brushSizeSlider').oninput = (e) => {
    brushSize = Number(e.target.value);
    $('brushSizeVal').textContent = `${brushSize}%`;
  };

  $('undoEraseBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target) return;
    const maskKey = (fitSubMode === 'mask_under' && canItemMaskUnder(item)) ? 'layer_mask' : 'avatar_mask';
    if (!target[maskKey] || !target[maskKey].length) return;
    target[maskKey].pop();
    scheduleStageRender({ avatar: maskKey === 'avatar_mask', clothing: maskKey === 'layer_mask' });
    markFitDirty(item.id, { delayMs: 250 });
  };

  $('clearEraseBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target) return;
    const maskKey = (fitSubMode === 'mask_under' && canItemMaskUnder(item)) ? 'layer_mask' : 'avatar_mask';
    target[maskKey] = [];
    scheduleStageRender({ avatar: maskKey === 'avatar_mask', clothing: maskKey === 'layer_mask' });
    markFitDirty(item.id, { delayMs: 250 });
  };

  $('fitZSlider').oninput = (e) => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target) return;
    target.z_index = Number(e.target.value);
    $('fitZVal').textContent = target.z_index;
    scheduleStageRender({ clothing: true });
    markFitDirty(item.id, { delayMs: 450 });
  };

  $('resetWarpBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target) return;
    const currentGridSize = getWarpGridSize(target.warp_points);
    target.warp_points = createDefaultWarpPoints(currentGridSize);
    warpedCache.delete(item.id);
    renderFitPanel();
    renderStage();
    markFitDirty(item.id, { delayMs: 200 });
  };

  $('resetAspectBtn').onclick = () => {
    const item = getItemById(selectedFitItemId);
    const target = getActiveFitTarget(item);
    if (!item || !target) return;
    target.height = null;
    warpedCache.delete(item.id);
    renderStage();
    markFitDirty(item.id, { delayMs: 200 });
  };

  $('saveFitBtn').onclick = async () => {
    const item = getItemById(selectedFitItemId);
    if (!item) return;
    const ok = await persistItemTransform(item.id, { showFeedback: true });
    if (!ok) {
      alert('Could not save item position. Please check your connection and try again.');
    }
  };

  // Modal triggers
  $('closetAddItemBtn').onclick = openAddItemModal;
  $('cycleSaveOutfitBtn').onclick = openSaveOutfitModal;

  $('addCustomOutfitTagBtn').onclick = addCustomOutfitTag;
  $('editOutfitTagsBtn').onclick = () => {
    isEditingOutfitTags = !isEditingOutfitTags;
    renderOutfitModalTags();
  };
  $('customOutfitTagInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCustomOutfitTag();
    }
  });

  $('stagedOutfitPhotoInput').onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (stagedOutfitPhotoUrl) {
      URL.revokeObjectURL(stagedOutfitPhotoUrl);
      stagedOutfitPhotoUrl = null;
    }
    stagedOutfitPhotoFile = file;
    stagedOutfitPhotoUrl = URL.createObjectURL(file);
    renderStagedOutfitPhotoRow();
  };

  $('syncOutfitFromAvatarBtn').onclick = () => {
    const { item_ids } = slotsToPayload(equipped);
    modalOutfitVariantMap = getActiveVariantMapForItems(item_ids);
    renderOutfitSlotSelects(equipped);
  };

  $('closeItemModalBtn').onclick = closeItemModal;

  // Cropper modal controls & pointer bindings
  $('closeCropModalBtn').onclick = closeCropperModal;
  $('cropCancelBtn').onclick = closeCropperModal;
  $('cropModal').addEventListener('click', (e) => {
    if (e.target === $('cropModal')) closeCropperModal();
  });
  $('cropResetBtn').onclick = () => {
    cropState = { x: 0, y: 0, w: 1, h: 1 };
    renderCropBox();
  };
  $('cropBox').addEventListener('pointerdown', (e) => {
    const handleEl = e.target.closest('[data-crop-handle]');
    startCropDrag(e, handleEl ? handleEl.dataset.cropHandle : null);
  });
  $('cropApplyBtn').onclick = async () => {
    const cb = cropOnApply;
    if (typeof cb !== 'function') {
      closeCropperModal();
      return;
    }
    const applyBtn = $('cropApplyBtn');
    applyBtn.disabled = true;
    setCropError('');
    try {
      await cb({ ...cropState });
      closeCropperModal();
    } catch (err) {
      setCropError(err.message || 'Could not apply crop.');
      applyBtn.disabled = false;
    }
  };

  $('itemImage').onchange = (e) => {
    const file = e.target.files[0];
    revokeStagedItemImageUrl();
    if (!file) {
      renderItemModalPreview(null, null, false);
      return;
    }
    stagedItemImageUrl = URL.createObjectURL(file);
    renderItemModalPreview(stagedItemImageUrl, null, false);
  };

  $('resetStagedCropBtn').onclick = () => {
    stagedItemCrop = null;
    if (stagedItemImageUrl) {
      renderItemModalPreview(stagedItemImageUrl, null, false);
    }
  };

  $('cropItemImageBtn').onclick = () => {
    const editId = $('editItemId').value;
    if (editId) {
      const numericId = Number(editId);
      const freshItem = getItemById(numericId);
      if (!freshItem || !freshItem.image_path) return;
      openCropperModal({
        src: safeUploadUrl(freshItem.image_path),
        title: `Crop ${freshItem.name}`,
        confirmLabel: 'Apply Crop',
        initialCrop: null,
        onApply: async (crop) => {
          if (dirtyFitItemIds.has(numericId)) {
            await flushDirtyFitSaves({ onlyItemId: numericId });
          }
          const oldImagePath = freshItem.image_path;
          const oldThumbPath = freshItem.thumb_path;
          const updated = await apiFetch(`/api/items/${encodeURIComponent(numericId)}/crop`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ crop })
          });
          if (oldImagePath && oldImagePath !== updated.image_path) {
            imageCache.delete(oldImagePath);
            failedImageUrls.delete(oldImagePath);
          }
          if (oldThumbPath && oldThumbPath !== updated.thumb_path) {
            imageCache.delete(oldThumbPath);
            failedImageUrls.delete(oldThumbPath);
          }
          warpedCache.delete(updated.id);
          const existing = getItemById(updated.id);
          if (existing) {
            Object.assign(existing, updated);
          } else {
            state.items = state.items.map(i => i.id === updated.id ? updated : i);
            rebuildItemIndex();
          }
          renderItemModalPreview(safeUploadUrl(updated.image_path), null, true);
          renderAll();
        }
      });
    } else if (stagedItemImageUrl) {
      openCropperModal({
        src: stagedItemImageUrl,
        title: 'Crop Garment',
        confirmLabel: 'Use Crop',
        initialCrop: stagedItemCrop,
        onApply: (crop) => {
          stagedItemCrop = isFullFrameCrop(crop) ? null : crop;
          renderItemModalPreview(stagedItemImageUrl, stagedItemCrop, false);
        }
      });
    }
  };

  $('toggleAddStyleFormBtn').onclick = () => {
    const box = $('addStyleFormBox');
    const willOpen = box.classList.contains('hidden');
    if (willOpen) {
      resetAddStyleForm({ hide: false });
      box.classList.remove('hidden');
      requestAnimationFrame(() => $('newStyleLabel').focus());
    } else {
      resetAddStyleForm({ hide: true });
    }
  };

  $('cancelNewStyleBtn').onclick = () => {
    resetAddStyleForm({ hide: true });
  };

  async function submitNewStyleVariant() {
    const editId = Number($('editItemId').value);
    if (!editId) return;
    const label = $('newStyleLabel').value.trim();
    if (!label) {
      setStyleFormError('Enter a style name (e.g., Tucked, Tied).');
      $('newStyleLabel').focus();
      return;
    }

    const saveBtn = $('saveNewStyleBtn');
    saveBtn.disabled = true;
    setStyleFormError('');
    try {
      if (dirtyFitItemIds.has(editId)) {
        await flushDirtyFitSaves({ onlyItemId: editId });
      }
      const fd = new FormData();
      fd.append('label', label);
      const imgFile = $('newStyleImage').files[0];
      if (imgFile) fd.append('image', imgFile);

      const created = await apiFetch(`/api/items/${encodeURIComponent(editId)}/variants`, {
        method: 'POST',
        body: fd
      });
      const item = getItemById(editId);
      if (item) {
        if (!Array.isArray(item.variants)) item.variants = [];
        item.variants.push(created);
        renderItemModalStyles(item);
      }
      resetAddStyleForm({ hide: true });
      if (activeTab === 'style') renderSlotControls();
      if (fitMode) renderFitPanel();
    } catch (err) {
      setStyleFormError(err.message || 'Could not add style.');
    } finally {
      saveBtn.disabled = false;
    }
  }

  $('saveNewStyleBtn').onclick = submitNewStyleVariant;
  $('newStyleLabel').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitNewStyleVariant();
    }
  });

  $('itemCategory').addEventListener('change', renderExtraCategoryPills);

  $('itemForm').onsubmit = async (e) => {
    e.preventDefault();
    const editId = $('editItemId').value;
    const primaryCat = $('itemCategory').value;
    const seasons = [...document.querySelectorAll('input[name="season"]:checked')].map(cb => cb.value);
    const extraCategories = CLOTHING_CATEGORY_SET.has(primaryCat)
      ? Array.from(modalExtraCategories).filter(c => CLOTHING_CATEGORY_SET.has(c) && c !== primaryCat)
      : [];

    try {
      if (editId) {
        const numericId = Number(editId);
        if (dirtyFitItemIds.has(numericId)) {
          await flushDirtyFitSaves({ onlyItemId: numericId });
        }
        const updated = await apiFetch(`/api/items/${editId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: $('itemName').value,
            category: primaryCat,
            extra_categories: extraCategories,
            color: $('itemColor').value,
            location: $('itemLocation').value,
            warmth: $('itemWarmth').value,
            seasons
          })
        });
        state.items = state.items.map(i => i.id === updated.id ? updated : i);
        rebuildItemIndex();
        reconcileEquippedCategory(updated);
      } else {
        const fd = new FormData();
        fd.append('image', $('itemImage').files[0]);
        fd.append('name', $('itemName').value);
        fd.append('category', primaryCat);
        fd.append('extra_categories', JSON.stringify(extraCategories));
        if (stagedItemCrop && !isFullFrameCrop(stagedItemCrop)) {
          fd.append('crop', JSON.stringify(stagedItemCrop));
        }
        fd.append('color', $('itemColor').value);
        fd.append('location', $('itemLocation').value);
        fd.append('warmth', $('itemWarmth').value);
        fd.append('seasons', JSON.stringify(seasons));

        const created = await apiFetch('/api/items', { method: 'POST', body: fd });
        state.items.unshift(created);
        rebuildItemIndex();
        equipItemForTryOn(created);
        setSelectedFitItem(created.id);
      }

      closeItemModal();
      renderAll();
    } catch (err) {
      alert(err.message);
    }
  };

  $('closeOutfitModalBtn').onclick = closeOutfitModal;
  $('outfitModal').addEventListener('click', (e) => {
    if (e.target === $('outfitModal')) closeOutfitModal();
  });

  $('outfitForm').onsubmit = async (e) => {
    e.preventDefault();
    const editId = $('editOutfitId').value;
    const { slots, item_ids } = slotsToPayload(modalOutfitSlots);

    if (!item_ids.length) return alert('Select at least one piece for this outfit.');

    const payload = {
      name: $('outfitName').value,
      notes: $('outfitNotes').value,
      tags: Array.from(modalSelectedTags),
      slots,
      item_ids,
      variant_map: filterVariantMapForItems(modalOutfitVariantMap, item_ids)
    };

    const submitBtn = $('saveOutfitSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
      if (editId) {
        const updated = await apiFetch(`/api/outfits/${editId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        state.outfits = state.outfits.map(o => o.id === updated.id ? updated : o);
        closeOutfitModal();
        renderOutfits();
      } else {
        const photoToUpload = stagedOutfitPhotoFile;
        const created = await apiFetch('/api/outfits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        state.outfits.unshift(created);

        if (photoToUpload) {
          submitBtn.textContent = 'Uploading photo...';
          try {
            const resized = await resizePhotoForUpload(photoToUpload, 1400, 0.82);
            const fd = new FormData();
            fd.append('image', resized, resized.name || 'outfit-photo.jpg');
            fd.append('outfit_id', String(created.id));
            await apiFetch('/api/photos', { method: 'POST', body: fd });
            closeOutfitModal();
            await loadState();
          } catch (photoErr) {
            closeOutfitModal();
            renderOutfits();
            alert(`Outfit saved, but photo upload failed: ${photoErr.message}`);
          }
        } else {
          closeOutfitModal();
          renderOutfits();
        }
      }
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save Outfit';
    }
  };

  // =====================================================================
  // Real-Life Outfit Photo Gallery & Bidirectional Item/Outfit Tagging
  // =====================================================================
  const PHOTO_CATEGORY_ORDER = [
    { id: 'outerwear', label: 'Outerwear' },
    { id: 'top',       label: 'Tops' },
    { id: 'bottom',    label: 'Bottoms' },
    { id: 'shoes',     label: 'Shoes' },
    { id: 'accessory', label: 'Accessories' }
  ];

  let photoModalSelectedIds = new Set();
  let photoModalCatFilter = '';
  let photoModalPreviewObjectUrl = null;
  let photoModalOriginalUrl = null;
  let photoModalReplacementFile = null;
  let photoModalReplaceSeq = 0;
  let photoModalOnSaved = null;
  let itemPhotosCurrentItemId = null;
  let itemPhotosLoadSeq = 0;

  let lightboxPhotos = [];
  let lightboxIndex = 0;
  let lightboxTitleText = 'Outfit Photo';
  let lightboxOnMutated = null;

  function setPhotoFormStatus(msg) {
    const el = $('photoFormStatus');
    if (!msg) {
      el.textContent = '';
      el.classList.add('hidden');
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function revokePhotoPreviewUrl() {
    if (photoModalPreviewObjectUrl) {
      URL.revokeObjectURL(photoModalPreviewObjectUrl);
      photoModalPreviewObjectUrl = null;
    }
  }

  async function resizePhotoForUpload(file, maxEdge = 1400, quality = 0.82) {
    const loadDrawable = async () => {
      if (typeof createImageBitmap === 'function') {
        try {
          const bmp = await createImageBitmap(file);
          return { source: bmp, width: bmp.width, height: bmp.height, cleanup: () => bmp.close() };
        } catch {
          // Fall through to HTMLImageElement
        }
      }
      const objUrl = URL.createObjectURL(file);
      return await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({
          source: img,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          cleanup: () => URL.revokeObjectURL(objUrl)
        });
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          reject(new Error('Could not decode selected image'));
        };
        img.src = objUrl;
      });
    };

    const drawable = await loadDrawable();
    try {
      const { source, width, height } = drawable;
      const longest = Math.max(width, height);
      if (!longest) return file;

      // Keep small already-compressed JPEG/WebP as-is; otherwise resize & compress on canvas
      if (longest <= maxEdge && file.size <= 1.2 * 1024 * 1024 && (file.type === 'image/jpeg' || file.type === 'image/webp')) {
        return file;
      }

      const scale = longest > maxEdge ? maxEdge / longest : 1;
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(source, 0, 0, targetW, targetH);

      const blob = await new Promise((resolve) => {
        canvas.toBlob(b => resolve(b), 'image/jpeg', quality);
      });
      if (!blob) return file;
      return new File([blob], 'outfit-photo.jpg', { type: 'image/jpeg' });
    } finally {
      drawable.cleanup();
    }
  }

  function populatePhotoOutfitSelect(selectedOutfitId = null) {
    const sel = $('photoOutfitSelect');
    const frag = document.createDocumentFragment();
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'None — standalone photo';
    frag.appendChild(noneOpt);

    state.outfits.forEach(o => {
      const opt = document.createElement('option');
      opt.value = String(o.id);
      opt.textContent = o.name;
      if (selectedOutfitId !== null && String(o.id) === String(selectedOutfitId)) {
        opt.selected = true;
      }
      frag.appendChild(opt);
    });
    sel.replaceChildren(frag);
    $('photoFillOutfitItemsBtn').classList.toggle('hidden', !sel.value);
  }

  function renderPhotoItemCatFilter() {
    const bar = $('photoItemCatFilter');
    const frag = document.createDocumentFragment();
    const tabs = [{ id: '', label: 'All' }, ...PHOTO_CATEGORY_ORDER];
    tabs.forEach(t => {
      const active = photoModalCatFilter === t.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `text-[11px] font-medium px-2.5 py-0.5 rounded-full border transition ${
        active
          ? 'bg-berry text-onAccent border-berry'
          : 'bg-ivory text-taupe border-sand hover:border-berryEdge hover:text-espresso'
      }`;
      btn.textContent = t.label;
      btn.onclick = () => {
        photoModalCatFilter = t.id;
        renderPhotoItemCatFilter();
        renderPhotoItemPickerList();
      };
      frag.appendChild(btn);
    });
    bar.replaceChildren(frag);
  }

  function renderPhotoItemPickerList() {
    const list = $('photoItemPickerList');
    const q = $('photoItemSearch').value.trim().toLowerCase();
    $('photoTaggedCount').textContent = `${photoModalSelectedIds.size} selected`;

    const matching = state.items.filter(item => {
      if (photoModalCatFilter && item.category !== photoModalCatFilter) return false;
      if (q && !item.name.toLowerCase().includes(q) && !(item.color || '').toLowerCase().includes(q)) return false;
      return true;
    });

    if (!matching.length) {
      list.innerHTML = '<div class="text-center py-5 text-xs text-taupe">No matching items.</div>';
      return;
    }

    const applyBtnStyle = (btn, checkEl, isSelected) => {
      btn.className = `flex items-center gap-2 p-1.5 rounded-xl border text-left transition ${
        isSelected
          ? 'bg-berrySoft/70 border-berry text-espresso'
          : 'bg-ivory border-sand hover:border-berryEdge text-espresso'
      }`;
      if (checkEl) {
        checkEl.className = `photo-pick-check ui-icon text-xs font-semibold shrink-0 ${isSelected ? 'text-berry' : 'opacity-0'}`;
      }
    };

    const frag = document.createDocumentFragment();
    PHOTO_CATEGORY_ORDER.forEach(cat => {
      const catItems = matching.filter(i => i.category === cat.id);
      if (!catItems.length) return;

      const group = document.createElement('div');
      group.className = 'space-y-1.5';

      const heading = document.createElement('div');
      heading.className = 'text-[10px] font-semibold uppercase tracking-wider text-taupe px-0.5';
      heading.textContent = `${cat.label} (${catItems.length})`;
      group.appendChild(heading);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-1.5';

      catItems.forEach(item => {
        const selected = photoModalSelectedIds.has(item.id);
        const thumbSrc = getThumbUrl(item);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.innerHTML = `
          <div class="w-8 h-8 rounded-lg bg-avatarBg border border-sand/80 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
            ${thumbSrc ? `<img src="${thumbSrc}" loading="lazy" decoding="async" alt="" class="max-h-full max-w-full object-contain" />` : ''}
          </div>
          <span class="text-xs font-medium truncate flex-1">${escapeHtml(item.name)}</span>
          <span class="photo-pick-check ui-icon text-xs font-semibold shrink-0" aria-hidden="true">\u2713</span>
        `;
        const checkEl = btn.querySelector('.photo-pick-check');
        applyBtnStyle(btn, checkEl, selected);
        btn.onclick = () => {
          const nextSelected = !photoModalSelectedIds.has(item.id);
          if (nextSelected) {
            photoModalSelectedIds.add(item.id);
          } else {
            photoModalSelectedIds.delete(item.id);
          }
          applyBtnStyle(btn, checkEl, nextSelected);
          $('photoTaggedCount').textContent = `${photoModalSelectedIds.size} selected`;
        };
        grid.appendChild(btn);
      });

      group.appendChild(grid);
      frag.appendChild(group);
    });

    list.replaceChildren(frag);
  }

  function applyOutfitItemsToPhotoPicker(outfitId) {
    const outfit = state.outfits.find(o => String(o.id) === String(outfitId));
    if (!outfit) return;
    const normalized = normalizeSlotsObject(outfit.slots, outfit.item_ids);
    const ids = slotsToPayload(normalized).item_ids;
    ids.forEach(id => {
      if (getItemById(id)) photoModalSelectedIds.add(id);
    });
    renderPhotoItemPickerList();
  }

  function openPhotoModal({ photo = null, outfitId = null, precheckItemIds = [], onSaved = null } = {}) {
    revokePhotoPreviewUrl();
    photoModalReplaceSeq += 1;
    photoModalReplacementFile = null;
    $('photoForm').reset();
    setPhotoFormStatus('');
    photoModalOnSaved = onSaved;
    photoModalCatFilter = '';
    $('photoItemSearch').value = '';

    const isEdit = Boolean(photo);
    photoModalOriginalUrl = isEdit ? safeUploadUrl(photo.url) : null;
    $('editPhotoId').value = isEdit ? String(photo.id) : '';
    $('photoModalTitle').textContent = isEdit ? 'Edit Outfit Photo' : 'Add Outfit Photo';
    $('savePhotoBtn').innerHTML = `<span class="ui-icon" aria-hidden="true">\u2713</span><span>${isEdit ? 'Save Changes' : 'Save Photo'}</span>`;
    $('photoFileRow').classList.remove('hidden');
    $('photoFileLabel').textContent = isEdit ? 'Replace Photo' : 'Choose Photo (Camera Roll / File)';
    $('photoRevertReplaceBtn').classList.add('hidden');

    $('photoPreviewImg').src = '';
    $('photoPreviewImg').classList.add('hidden');
    $('photoPreviewPlaceholder').classList.remove('hidden');

    if (isEdit) {
      if (photoModalOriginalUrl) {
        $('photoPreviewImg').src = photoModalOriginalUrl;
        $('photoPreviewImg').classList.remove('hidden');
        $('photoPreviewPlaceholder').classList.add('hidden');
      }
      photoModalSelectedIds = new Set((photo.item_ids || []).filter(id => Boolean(getItemById(id))));
      populatePhotoOutfitSelect(photo.outfit_id);
      $('photoNoteInput').value = photo.note || '';
    } else {
      photoModalSelectedIds = new Set((precheckItemIds || []).filter(id => Boolean(getItemById(id))));
      populatePhotoOutfitSelect(outfitId);
      if (outfitId && photoModalSelectedIds.size === 0) {
        applyOutfitItemsToPhotoPicker(outfitId);
      }
      $('photoNoteInput').value = '';
    }

    renderPhotoItemCatFilter();
    renderPhotoItemPickerList();
    $('photoModal').classList.remove('hidden');
  }

  function closePhotoModal() {
    photoModalReplaceSeq += 1;
    photoModalReplacementFile = null;
    photoModalOriginalUrl = null;
    revokePhotoPreviewUrl();
    $('photoRevertReplaceBtn').classList.add('hidden');
    $('photoModal').classList.add('hidden');
  }

  function formatPhotoDate(raw) {
    if (!raw) return '';
    const d = new Date(raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  async function openItemPhotosGallery(itemId) {
    const item = getItemById(itemId);
    if (!item) return;
    const seq = ++itemPhotosLoadSeq;
    itemPhotosCurrentItemId = item.id;

    const thumbSrc = getThumbUrl(item);
    $('itemPhotosThumb').src = thumbSrc || '';
    $('itemPhotosThumbWrap').classList.toggle('hidden', !thumbSrc);
    $('itemPhotosTitle').textContent = item.name;
    $('itemPhotosSubtitle').textContent = 'Worn In Photos';

    const grid = $('itemPhotosGrid');
    grid.innerHTML = '<div class="col-span-full text-center py-8 text-xs text-taupe">Loading photos...</div>';
    $('itemPhotosModal').classList.remove('hidden');

    try {
      const photos = await apiFetch(`/api/photos?item_id=${encodeURIComponent(item.id)}`);
      if (seq !== itemPhotosLoadSeq || itemPhotosCurrentItemId !== item.id) return;
      $('itemPhotosSubtitle').textContent = `Worn in ${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`;

      if (!photos.length) {
        grid.innerHTML = '<div class="col-span-full text-center py-8 px-4 bg-cream border border-dashed border-sand rounded-2xl text-xs text-taupe">No real-life photos tagged with this item yet.</div>';
        return;
      }

      const frag = document.createDocumentFragment();
      photos.forEach((photo, idx) => {
        const safeUrl = safeUploadUrl(photo.url);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'group relative aspect-[3/4] rounded-xl overflow-hidden bg-avatarBg border border-sand hover:border-berry transition text-left';
        btn.innerHTML = `
          ${safeUrl ? `<img src="${safeUrl}" loading="lazy" decoding="async" alt="" class="w-full h-full object-cover group-hover:scale-[1.02] transition" />` : ''}
          ${photo.outfit_name ? `<span class="absolute bottom-1.5 left-1.5 right-1.5 truncate text-[10px] font-medium bg-ivory/90 text-espresso border border-sand/80 px-2 py-0.5 rounded-full">${escapeHtml(photo.outfit_name)}</span>` : ''}
        `;
        btn.onclick = () => {
          openPhotoLightbox(photos, idx, {
            title: item.name,
            onMutated: () => openItemPhotosGallery(item.id)
          });
        };
        frag.appendChild(btn);
      });
      grid.replaceChildren(frag);
    } catch (err) {
      if (seq !== itemPhotosLoadSeq || itemPhotosCurrentItemId !== item.id) return;
      grid.innerHTML = `<div class="col-span-full text-center py-8 text-xs text-berry">${escapeHtml(err.message)}</div>`;
    }
  }

  async function openOutfitPhotosLightbox(outfit, { onMutated = null } = {}) {
    try {
      const photos = await apiFetch(`/api/photos?outfit_id=${encodeURIComponent(outfit.id)}`);
      if (!photos.length) {
        openPhotoModal({ outfitId: outfit.id, onSaved: onMutated });
        return;
      }
      openPhotoLightbox(photos, 0, {
        title: outfit.name,
        onMutated
      });
    } catch (err) {
      alert(err.message);
    }
  }

  function renderLightboxCurrent() {
    if (!lightboxPhotos.length) {
      $('photoLightboxModal').classList.add('hidden');
      return;
    }
    lightboxIndex = ((lightboxIndex % lightboxPhotos.length) + lightboxPhotos.length) % lightboxPhotos.length;
    const photo = lightboxPhotos[lightboxIndex];
    const safeUrl = safeUploadUrl(photo.url);

    $('lightboxTitle').textContent = photo.outfit_name || lightboxTitleText || 'Outfit Photo';
    $('lightboxPhotoImg').src = safeUrl || '';

    const multi = lightboxPhotos.length > 1;
    $('lightboxCounter').textContent = `${lightboxIndex + 1} / ${lightboxPhotos.length}`;
    $('lightboxCounter').classList.toggle('hidden', !multi);
    $('lightboxPrevBtn').classList.toggle('hidden', !multi);
    $('lightboxNextBtn').classList.toggle('hidden', !multi);

    const badge = $('lightboxOutfitBadge');
    if (photo.outfit_name) {
      badge.innerHTML = `<span class="ui-icon" aria-hidden="true">\u2726</span><span>${escapeHtml(photo.outfit_name)}</span>`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }

    $('lightboxDate').textContent = formatPhotoDate(photo.created_at);

    const noteEl = $('lightboxNote');
    if (photo.note) {
      noteEl.textContent = photo.note;
      noteEl.classList.remove('hidden');
    } else {
      noteEl.classList.add('hidden');
    }

    const itemsContainer = $('lightboxItemsList');
    const frag = document.createDocumentFragment();
    const taggedItems = photo.items || [];
    if (!taggedItems.length) {
      const empty = document.createElement('span');
      empty.className = 'text-xs text-taupe';
      empty.textContent = 'No items tagged yet.';
      frag.appendChild(empty);
    } else {
      taggedItems.forEach(tItem => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'inline-flex items-center gap-1.5 bg-cream hover:bg-berrySoft text-espresso hover:text-softText border border-sand hover:border-berryEdge pl-1 pr-2.5 py-1 rounded-full text-xs font-medium transition';
        chip.title = `View all photos with ${tItem.name}`;
        const tSrc = safeUploadUrl(tItem.thumb_path || tItem.image_path);
        chip.innerHTML = `
          <span class="w-6 h-6 rounded-full bg-avatarBg border border-sand/80 inline-flex items-center justify-center overflow-hidden p-0.5 shrink-0">
            ${tSrc ? `<img src="${tSrc}" loading="lazy" decoding="async" alt="" class="max-h-full max-w-full object-contain" />` : ''}
          </span>
          <span class="truncate max-w-[150px]">${escapeHtml(tItem.name)}</span>
        `;
        chip.onclick = () => {
          $('photoLightboxModal').classList.add('hidden');
          openItemPhotosGallery(tItem.id);
        };
        frag.appendChild(chip);
      });
    }
    itemsContainer.replaceChildren(frag);

    const canLoad = Boolean(photo.outfit_id || taggedItems.length);
    $('lightboxLoadAvatarBtn').disabled = !canLoad;
    $('lightboxLoadAvatarBtn').classList.toggle('opacity-40', !canLoad);
    $('lightboxLoadAvatarBtn').classList.toggle('cursor-not-allowed', !canLoad);
  }

  function openPhotoLightbox(photos, startIndex = 0, { title = 'Outfit Photo', onMutated = null } = {}) {
    lightboxPhotos = Array.isArray(photos) ? [...photos] : [];
    lightboxIndex = startIndex || 0;
    lightboxTitleText = title;
    lightboxOnMutated = onMutated;
    renderLightboxCurrent();
    $('photoLightboxModal').classList.remove('hidden');
  }

  // Photo modal & lightbox event listeners
  $('closetAddPhotoBtn').onclick = () => openPhotoModal();
  $('closePhotoModalBtn').onclick = closePhotoModal;
  $('photoModal').addEventListener('click', (e) => {
    if (e.target === $('photoModal')) closePhotoModal();
  });

  function revertPhotoReplacement() {
    photoModalReplaceSeq += 1;
    photoModalReplacementFile = null;
    $('photoFileInput').value = '';
    revokePhotoPreviewUrl();
    $('photoRevertReplaceBtn').classList.add('hidden');
    $('photoFileLabel').textContent = 'Replace Photo';
    setPhotoFormStatus('');
    if (photoModalOriginalUrl) {
      $('photoPreviewImg').src = photoModalOriginalUrl;
      $('photoPreviewImg').classList.remove('hidden');
      $('photoPreviewPlaceholder').classList.add('hidden');
    } else {
      $('photoPreviewImg').src = '';
      $('photoPreviewImg').classList.add('hidden');
      $('photoPreviewPlaceholder').classList.remove('hidden');
    }
  }

  $('photoRevertReplaceBtn').onclick = revertPhotoReplacement;

  $('photoFileInput').onchange = async (e) => {
    const file = e.target.files[0];
    const isEdit = Boolean($('editPhotoId').value);
    if (!file) {
      if (isEdit) {
        revertPhotoReplacement();
      } else {
        revokePhotoPreviewUrl();
        $('photoPreviewImg').src = '';
        $('photoPreviewImg').classList.add('hidden');
        $('photoPreviewPlaceholder').classList.remove('hidden');
        $('photoFileLabel').textContent = 'Choose Photo (Camera Roll / File)';
      }
      return;
    }

    if (isEdit) {
      const seq = ++photoModalReplaceSeq;
      setPhotoFormStatus('Preparing replacement photo...');
      try {
        const resized = await resizePhotoForUpload(file, 1400, 0.82);
        if (seq !== photoModalReplaceSeq) return;
        photoModalReplacementFile = resized;
        revokePhotoPreviewUrl();
        photoModalPreviewObjectUrl = URL.createObjectURL(resized);
        $('photoPreviewImg').src = photoModalPreviewObjectUrl;
        $('photoPreviewImg').classList.remove('hidden');
        $('photoPreviewPlaceholder').classList.add('hidden');
        $('photoFileLabel').textContent = file.name || 'New photo selected';
        $('photoRevertReplaceBtn').classList.remove('hidden');
        setPhotoFormStatus('');
      } catch (err) {
        if (seq !== photoModalReplaceSeq) return;
        setPhotoFormStatus(err.message || 'Could not process selected photo.');
        $('photoFileInput').value = '';
      }
      return;
    }

    revokePhotoPreviewUrl();
    photoModalPreviewObjectUrl = URL.createObjectURL(file);
    $('photoPreviewImg').src = photoModalPreviewObjectUrl;
    $('photoPreviewImg').classList.remove('hidden');
    $('photoPreviewPlaceholder').classList.add('hidden');
    $('photoFileLabel').textContent = file.name || 'Change Photo';
    setPhotoFormStatus('');
  };

  $('photoOutfitSelect').onchange = (e) => {
    const val = e.target.value;
    $('photoFillOutfitItemsBtn').classList.toggle('hidden', !val);
    if (val && !$('editPhotoId').value && photoModalSelectedIds.size === 0) {
      applyOutfitItemsToPhotoPicker(val);
    }
  };

  $('photoFillOutfitItemsBtn').onclick = () => {
    const val = $('photoOutfitSelect').value;
    if (val) applyOutfitItemsToPhotoPicker(val);
  };

  $('photoItemSearch').addEventListener('input', renderPhotoItemPickerList);

  $('photoForm').onsubmit = async (e) => {
    e.preventDefault();
    const editId = $('editPhotoId').value;
    const outfitId = $('photoOutfitSelect').value ? Number($('photoOutfitSelect').value) : null;
    const itemIds = Array.from(photoModalSelectedIds);
    const note = $('photoNoteInput').value.trim();
    const saveBtn = $('savePhotoBtn');

    saveBtn.disabled = true;
    setPhotoFormStatus('');
    try {
      let saved;
      if (editId) {
        if (photoModalReplacementFile) {
          const oldUrl = photoModalOriginalUrl;
          const fd = new FormData();
          fd.append('image', photoModalReplacementFile, photoModalReplacementFile.name || 'outfit-photo.jpg');
          await apiFetch(`/api/photos/${encodeURIComponent(editId)}/image`, {
            method: 'POST',
            body: fd
          });
          if (oldUrl) {
            imageCache.delete(oldUrl);
            failedImageUrls.delete(oldUrl);
          }
        }
        saved = await apiFetch(`/api/photos/${encodeURIComponent(editId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ outfit_id: outfitId, item_ids: itemIds, note })
        });
      } else {
        const rawFile = $('photoFileInput').files[0];
        if (!rawFile) {
          setPhotoFormStatus('Please select a photo to upload.');
          saveBtn.disabled = false;
          return;
        }
        const resized = await resizePhotoForUpload(rawFile, 1400, 0.82);
        const fd = new FormData();
        fd.append('image', resized, resized.name || 'outfit-photo.jpg');
        if (outfitId) fd.append('outfit_id', String(outfitId));
        if (itemIds.length) fd.append('item_ids', JSON.stringify(itemIds));
        if (note) fd.append('note', note);
        saved = await apiFetch('/api/photos', { method: 'POST', body: fd });
      }

      const cb = photoModalOnSaved;
      closePhotoModal();
      await loadState();
      if (typeof cb === 'function') cb(saved);
    } catch (err) {
      setPhotoFormStatus(err.message);
    } finally {
      saveBtn.disabled = false;
    }
  };

  $('closeItemPhotosModalBtn').onclick = () => $('itemPhotosModal').classList.add('hidden');
  $('itemPhotosModal').addEventListener('click', (e) => {
    if (e.target === $('itemPhotosModal')) $('itemPhotosModal').classList.add('hidden');
  });
  $('itemPhotosAddBtn').onclick = () => {
    const id = itemPhotosCurrentItemId;
    if (!id) return;
    openPhotoModal({
      precheckItemIds: [id],
      onSaved: () => openItemPhotosGallery(id)
    });
  };

  $('closeLightboxBtn').onclick = () => $('photoLightboxModal').classList.add('hidden');
  $('photoLightboxModal').addEventListener('click', (e) => {
    if (e.target === $('photoLightboxModal')) $('photoLightboxModal').classList.add('hidden');
  });
  $('lightboxPrevBtn').onclick = () => {
    if (lightboxPhotos.length > 1) {
      lightboxIndex -= 1;
      renderLightboxCurrent();
    }
  };
  $('lightboxNextBtn').onclick = () => {
    if (lightboxPhotos.length > 1) {
      lightboxIndex += 1;
      renderLightboxCurrent();
    }
  };

  $('lightboxLoadAvatarBtn').onclick = () => {
    const photo = lightboxPhotos[lightboxIndex];
    if (!photo) return;
    if (dirtyFitItemIds.size) flushDirtyFitSaves();
    const linkedOutfit = photo.outfit_id
      ? state.outfits.find(o => String(o.id) === String(photo.outfit_id))
      : null;

    if (linkedOutfit) {
      equipped = normalizeSlotsObject(linkedOutfit.slots, linkedOutfit.item_ids);
      applyOutfitVariantMap(linkedOutfit.variant_map);
      activeEquippedOutfitId = linkedOutfit.id;
    } else if (photo.item_ids && photo.item_ids.length) {
      equipped = normalizeSlotsObject(null, photo.item_ids);
      activeVariants.clear();
      activeEquippedOutfitId = null;
    } else {
      return;
    }
    syncActiveOutfitHighlight();

    $('photoLightboxModal').classList.add('hidden');
    $('itemPhotosModal').classList.add('hidden');
    if (activeTab === 'closet') {
      setActiveTab('outfits');
    } else {
      renderStage();
      if (activeTab === 'style') renderSlotControls();
      if (fitMode) renderFitPanel();
    }
  };

  $('lightboxEditBtn').onclick = () => {
    const photo = lightboxPhotos[lightboxIndex];
    if (!photo) return;
    openPhotoModal({
      photo,
      onSaved: (updated) => {
        if (updated) {
          lightboxPhotos[lightboxIndex] = updated;
          renderLightboxCurrent();
        }
        if (typeof lightboxOnMutated === 'function') lightboxOnMutated();
      }
    });
  };

  $('lightboxDeleteBtn').onclick = async () => {
    const photo = lightboxPhotos[lightboxIndex];
    if (!photo) return;
    if (!confirm('Delete this outfit photo?')) return;
    try {
      await apiFetch(`/api/photos/${encodeURIComponent(photo.id)}`, { method: 'DELETE' });
      lightboxPhotos.splice(lightboxIndex, 1);
      if (!lightboxPhotos.length) {
        $('photoLightboxModal').classList.add('hidden');
      } else {
        if (lightboxIndex >= lightboxPhotos.length) lightboxIndex = lightboxPhotos.length - 1;
        renderLightboxCurrent();
      }
      await loadState();
      if (typeof lightboxOnMutated === 'function') lightboxOnMutated();
    } catch (err) {
      alert(err.message);
    }
  };

  document.addEventListener('keydown', (e) => {
    if ($('photoLightboxModal').classList.contains('hidden')) return;
    if (!$('photoModal').classList.contains('hidden')) return;
    if (e.key === 'Escape') {
      $('photoLightboxModal').classList.add('hidden');
    } else if (e.key === 'ArrowLeft' && lightboxPhotos.length > 1) {
      lightboxIndex -= 1;
      renderLightboxCurrent();
    } else if (e.key === 'ArrowRight' && lightboxPhotos.length > 1) {
      lightboxIndex += 1;
      renderLightboxCurrent();
    }
  });

  function initHeaderGreeting() {
    const el = $('headerGreeting');
    if (!el || !HEADER_AFFIRMATIONS.length) return;

    const STORAGE_KEY = 'closet_affirmation_deck_v1';
    const shuffleIndices = (len, avoidFirst) => {
      const arr = Array.from({ length: len }, (_, i) => i);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      if (len > 1 && arr[0] === avoidFirst) {
        arr[0] = arr[len - 1];
        arr[len - 1] = avoidFirst;
      }
      return arr;
    };

    let chosenIdx = Math.floor(Math.random() * HEADER_AFFIRMATIONS.length);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      let deck = raw ? JSON.parse(raw) : null;
      const valid = deck
        && Array.isArray(deck.order)
        && deck.order.length === HEADER_AFFIRMATIONS.length
        && Number.isInteger(deck.pos)
        && deck.pos >= 0;

      if (!valid || deck.pos >= deck.order.length) {
        const lastIdx = valid ? deck.order[deck.order.length - 1] : -1;
        deck = { order: shuffleIndices(HEADER_AFFIRMATIONS.length, lastIdx), pos: 0 };
      }

      chosenIdx = deck.order[deck.pos];
      deck.pos += 1;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(deck));
    } catch {
      // Fallback to random pick if localStorage is unavailable
    }

    el.textContent = HEADER_AFFIRMATIONS[chosenIdx] || HEADER_AFFIRMATIONS[0];
  }

  // Flush any pending fit saves on background/refresh (iOS Safari safe) & re-sync across devices on focus
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (dirtyFitItemIds.size) flushDirtyFitSaves({ keepalive: true });
    } else if (document.visibilityState === 'visible') {
      loadState({ silent: true });
    }
  });

  window.addEventListener('pagehide', () => {
    if (dirtyFitItemIds.size) flushDirtyFitSaves({ keepalive: true });
  });

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      loadState({ silent: true });
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  initHeaderGreeting();
  initMobileSheet();
  loadState();
  loadWeather();
  setInterval(loadWeather, WEATHER_REFRESH_MS);
})();
