(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  const DB_KEY = 're_platform_state_v1';
  const IDB_NAME = 'RealEstateMediaDB';
  const IDB_STORE = 'media';
  const IDB_VERSION = 1;

  const memoryMediaCache = new Map();
  const objectUrlCache = new Map();
  let idbPromise = null;

  function openMediaDB() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      try {
        const req = global.indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function createEmptyState() {
    return {
      schemaVersion: RE.SCHEMA_VERSION,
      initialized: false,
      settings: JSON.parse(JSON.stringify(RE.DEFAULT_SETTINGS)),
      propertyTypes: JSON.parse(JSON.stringify(RE.DEFAULT_PROPERTY_TYPES)),
      sitePositionOptions: JSON.parse(JSON.stringify(RE.DEFAULT_SITE_POSITIONS)),
      codeCounters: {},
      properties: [],
      requests: [],
      partners: [],
      externalBrokers: [],
      shareLinks: [],
      notifications: [],
      users: [],
      activeUserId: null,
      // Extensible future tables (ready without rebuilding DB)
      extensionsData: {
        contracts: [],
        brokers: [],
        transactions: [],
        campaigns: []
      }
    };
  }

  let state = createEmptyState();

  function loadState() {
    try {
      const raw = global.localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = createEmptyState();
        state = {
          ...base,
          ...parsed,
          settings: {
            ...base.settings,
            ...(parsed.settings || {}),
            social: { ...base.settings.social, ...((parsed.settings || {}).social || {}) },
            integrations: { ...base.settings.integrations, ...((parsed.settings || {}).integrations || {}) }
          },
          extensionsData: { ...base.extensionsData, ...(parsed.extensionsData || {}) }
        };

        let identityUpdated = false;
        if (state.settings && (state.settings.companyName === 'دار النخبة العقارية' || state.settings.companyName === 'شركة فيلا العقارية')) {
          state.settings.companyName = 'شركة فيلا لأعمال السمسرة العقارية';
          identityUpdated = true;
        }
        if (state.settings && state.settings.primaryColor === '#0f4c3a' && state.settings.sidebarColor === '#0e1f1a') {
          state.settings.primaryColor = '#162d4c';
          state.settings.accentColor = '#c59b43';
          state.settings.sidebarColor = '#102138';
          identityUpdated = true;
        }
        if (identityUpdated) saveState();
        // Non-destructive v1 -> v2 schema migration
        if (!parsed.schemaVersion || Number(parsed.schemaVersion) < RE.SCHEMA_VERSION) {
          const customTypes = (state.propertyTypes || []).filter((t) => t && String(t.id || '').startsWith('custom_'));
          state.propertyTypes = [
            ...JSON.parse(JSON.stringify(RE.DEFAULT_PROPERTY_TYPES)),
            ...customTypes
          ];
          if (!Array.isArray(state.sitePositionOptions) || !state.sitePositionOptions.length) {
            state.sitePositionOptions = JSON.parse(JSON.stringify(RE.DEFAULT_SITE_POSITIONS));
          }
          if (!Array.isArray(state.externalBrokers) || !state.externalBrokers.length) {
            state.externalBrokers = [
              { id: 'eb_1', name: 'بدر العنزي', phone: '99123456', whatsapp: '96599123456', notes: 'مسوق عقاري - العاصمة وحولي', createdAt: new Date().toISOString() },
              { id: 'eb_2', name: 'فيصل السبيعي', phone: '66778899', whatsapp: '96566778899', notes: 'مسوق عقاري - العقارات الاستثمارية والتجارية', createdAt: new Date().toISOString() }
            ];
          }
          (state.partners || []).forEach((prt) => {
            if (!Array.isArray(prt.contacts) || !prt.contacts.length) {
              prt.contacts = [{
                id: prt.id + '_c1',
                name: prt.managerName || 'المسؤول',
                phone: prt.phone || prt.whatsapp || '',
                jobTitle: prt.jobTitle || ''
              }];
            }
          });
          (state.users || []).forEach((u) => {
            if (u.role === 'admin' && Array.isArray(u.permissions) && !u.permissions.includes('property_types.manage')) {
              u.permissions.push('property_types.manage');
            }
          });
          state.schemaVersion = RE.SCHEMA_VERSION;
          saveState();
        } else {
          if (!Array.isArray(state.sitePositionOptions) || !state.sitePositionOptions.length) {
            state.sitePositionOptions = JSON.parse(JSON.stringify(RE.DEFAULT_SITE_POSITIONS));
          }
          if (!Array.isArray(state.externalBrokers)) {
            state.externalBrokers = [];
          }
        }
      }
    } catch (err) {
      console.error('[Storage] Failed to load state:', err);
    }
    return state;
  }

  function saveState() {
    try {
      global.localStorage.setItem(DB_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('[Storage] Failed to save state:', err);
    }
  }

  async function saveMediaItem(item) {
    // item: { id, dataUrl, blob, name, mime, size, createdAt }
    const record = {
      id: item.id || uid('med'),
      dataUrl: item.dataUrl || '',
      blob: item.blob || null,
      name: item.name || 'file',
      mime: item.mime || 'image/jpeg',
      size: item.size || 0,
      createdAt: item.createdAt || new Date().toISOString()
    };
    memoryMediaCache.set(record.id, record);
    if (objectUrlCache.has(record.id)) {
      URL.revokeObjectURL(objectUrlCache.get(record.id));
      objectUrlCache.delete(record.id);
    }
    const db = await openMediaDB();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (_) {
          resolve();
        }
      });
    }
    return record;
  }

  async function getMediaItem(id) {
    if (!id) return null;
    if (memoryMediaCache.has(id)) return memoryMediaCache.get(id);
    const db = await openMediaDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(id);
        req.onsuccess = () => {
          if (req.result) memoryMediaCache.set(id, req.result);
          resolve(req.result || null);
        };
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function deleteMediaItem(id) {
    if (!id) return;
    memoryMediaCache.delete(id);
    if (objectUrlCache.has(id)) {
      URL.revokeObjectURL(objectUrlCache.get(id));
      objectUrlCache.delete(id);
    }
    const db = await openMediaDB();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async function getAllMediaMap() {
    const db = await openMediaDB();
    if (!db) return Object.fromEntries(memoryMediaCache.entries());
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => {
          const map = {};
          (req.result || []).forEach((rec) => {
            memoryMediaCache.set(rec.id, rec);
            map[rec.id] = rec;
          });
          resolve(map);
        };
        req.onerror = () => resolve({});
      } catch (_) {
        resolve({});
      }
    });
  }

  async function clearAllMedia() {
    memoryMediaCache.clear();
    objectUrlCache.forEach((url) => URL.revokeObjectURL(url));
    objectUrlCache.clear();
    const db = await openMediaDB();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  RE.storage = {
    uid,
    init() {
      loadState();
      return getAllMediaMap();
    },
    getState() {
      return state;
    },
    commit() {
      saveState();
    },
    resetAll(keepSettings = false) {
      const prevSettings = state.settings;
      state = createEmptyState();
      if (keepSettings) state.settings = prevSettings;
      saveState();
      return clearAllMedia();
    },
    // Media API
    saveMedia: saveMediaItem,
    getMedia: getMediaItem,
    getMediaCached(id) {
      return memoryMediaCache.get(id) || null;
    },
    getMediaUrl(id) {
      const rec = memoryMediaCache.get(id);
      if (!rec) return '';
      if (rec.dataUrl) return rec.dataUrl;
      if (rec.blob) {
        if (!objectUrlCache.has(id)) {
          objectUrlCache.set(id, URL.createObjectURL(rec.blob));
        }
        return objectUrlCache.get(id);
      }
      return '';
    },
    deleteMedia: deleteMediaItem,
    preloadAllMedia: getAllMediaMap,
    // Backup / Restore
    async exportBackup() {
      const media = await getAllMediaMap();
      return JSON.stringify({
        exportedAt: new Date().toISOString(),
        schemaVersion: RE.SCHEMA_VERSION,
        state,
        media
      }, null, 2);
    },
    async importBackup(jsonText) {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !parsed.state) throw new Error('ملف النسخ الاحتياطي غير صالح');
      const base = createEmptyState();
      state = { ...base, ...parsed.state };
      saveState();
      if (parsed.media && typeof parsed.media === 'object') {
        await clearAllMedia();
        for (const item of Object.values(parsed.media)) {
          await saveMediaItem(item);
        }
      }
      RE.bus.emit('system:restored', state);
      return state;
    }
  };
})(window);
