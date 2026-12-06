(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  const PREFS_KEY = 're_local_prefs_v1';
  const QUEUE_KEY = 're_offline_queue_v1';
  const MEDIA_QUEUE_KEY = 're_offline_media_queue_v1';
  const BACKUP_KEY = 're_pre_cloud_backup_v1';
  const MIGRATED_KEY = 're_cloud_migrated_v1';
  const BUCKET_NAME = 'property-media';

  // Public Supabase project URL & publishable key fallback only (never secret keys)
  const FALLBACK_CONFIG = {
    supabaseUrl: 'https://qhmpmhsuatlxdsctjgph.supabase.co',
    supabasePublishableKey: 'sb_publishable_jcprK5sNb0xeE0lqHvDMQw_tFSVlGz1'
  };

  let client = null;
  let config = null;
  let ready = false;
  let realtimeChannel = null;
  let applyingRemote = false;
  let flushing = false;
  let flushTimer = null;
  let activeProfile = null;
  let conflicts = [];
  let lastSyncedAt = null;
  let syncMode = 'local'; // local | synced | syncing | offline | conflict

  const remoteMediaUrls = new Map();
  let syncedSnapshots = new Map(); // table -> Map<id, serializedRowJson>

  const SYNC_ORDER = [
    'app_settings',
    'property_types',
    'site_position_options',
    'partners',
    'external_brokers',
    'owners',
    'properties',
    'customer_requests',
    'viewings',
    'accounting_transactions',
    'contracts',
    'accounting_transactions',
    'share_links',
    'code_counters',
    'notifications'
  ];

  const DELETE_ORDER = [
    'notifications',
    'viewings',
    'contracts',
    'share_links',
    'customer_requests',
    'properties',
    'owners',
    'external_brokers',
    'partners',
    'site_position_options',
    'property_types'
  ];

  const SEED_DEFAULT_IDS = new Set([
    'prop_1', 'prop_2', 'prop_3', 'prop_4', 'prop_5', 'prop_6', 'prop_7',
    'req_1', 'req_2', 'req_3',
    'prt_1', 'prt_2',
    'eb_1', 'eb_2',
    'cnt_1',
    'shr_1',
    'med_h1_1', 'med_h1_2', 'med_l1_1', 'med_b1_1', 'med_m1_1', 'med_ap1_1', 'med_sh1_1', 'med_o1_1'
  ]);

  function getLocalPrefs() {
    try {
      const raw = global.localStorage.getItem(PREFS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function setLocalPrefs(patch) {
    try {
      const next = { ...getLocalPrefs(), ...patch };
      global.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    } catch (_) {
      return {};
    }
  }

  function readQueue() {
    try {
      const raw = global.localStorage.getItem(QUEUE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeQueue(items) {
    try {
      global.localStorage.setItem(QUEUE_KEY, JSON.stringify(items || []));
    } catch (_) {}
  }

  function readMediaQueue() {
    try {
      const raw = global.localStorage.getItem(MEDIA_QUEUE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeMediaQueue(items) {
    try {
      global.localStorage.setItem(MEDIA_QUEUE_KEY, JSON.stringify(items || []));
    } catch (_) {}
  }

  function stripSyncMeta(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    const copy = Array.isArray(obj) ? [...obj] : { ...obj };
    if (!Array.isArray(copy)) {
      delete copy._version;
      delete copy._updatedAt;
    }
    return copy;
  }

  function isNetworkFailure(err) {
    if (!global.navigator || global.navigator.onLine === false) return true;
    const msg = String(err?.message || err || '').toLowerCase();
    return msg.includes('failed to fetch')
      || msg.includes('load failed')
      || msg.includes('fetch error')
      || msg.includes('networkerror')
      || msg.includes('network request failed')
      || msg.includes('timeout')
      || msg.includes('aborted');
  }

  function emitSyncStatus(overrideMode = null) {
    const queue = readQueue();
    const mediaQueue = readMediaQueue();
    if (overrideMode) {
      syncMode = overrideMode;
    } else if (!ready) {
      syncMode = 'local';
    } else if (conflicts.length > 0) {
      syncMode = 'conflict';
    } else if (global.navigator && global.navigator.onLine === false) {
      syncMode = 'offline';
    } else if (flushing || queue.length > 0 || mediaQueue.length > 0) {
      syncMode = global.navigator?.onLine === false ? 'offline' : 'syncing';
    } else {
      syncMode = 'synced';
    }

    RE.bus.emit('sync:status', {
      mode: syncMode,
      pendingCount: queue.length,
      mediaPendingCount: mediaQueue.length,
      conflictsCount: conflicts.length,
      lastSyncedAt,
      user: activeProfile
    });
  }

  function idSetFor(collection) {
    return new Set((collection || []).map((x) => x && x.id).filter(Boolean));
  }

  function sanitizeFk(val, allowedSet) {
    const clean = String(val || '').trim();
    if (!clean) return null;
    if (allowedSet && !allowedSet.has(clean)) return null;
    return clean;
  }

  function serializeRecord(table, item, stateRef) {
    const state = stateRef || RE.storage.getState();
    const clean = stripSyncMeta(item);

    if (table === 'app_settings') {
      const s = { ...(clean || {}) };
      delete s.theme; // local UI preference only
      return {
        id: 'default',
        company_name: String(s.companyName || 'شركة فيلا لأعمال السمسرة العقارية'),
        data: s
      };
    }
    if (table === 'property_types') {
      return {
        id: clean.id,
        label: String(clean.label || ''),
        prefix: String(clean.prefix || '').toUpperCase(),
        active: clean.active !== false,
        is_custom: Boolean(clean.isCustom || String(clean.id || '').startsWith('custom_')),
        data: clean
      };
    }
    if (table === 'site_position_options') {
      return {
        id: clean.id,
        label: String(clean.label || ''),
        active: clean.active !== false,
        sort_order: Number(clean.order) || 0,
        data: clean
      };
    }
    if (table === 'code_counters') {
      return {
        prefix: String(clean.prefix || '').toUpperCase(),
        counter: Number(clean.counter) || 0
      };
    }
    if (table === 'partners') {
      return {
        id: clean.id,
        office_name: String(clean.officeName || ''),
        manager_name: String(clean.managerName || ''),
        phone: String(clean.phone || ''),
        active: clean.active !== false,
        data: clean
      };
    }
    if (table === 'external_brokers') {
      return {
        id: clean.id,
        name: String(clean.name || ''),
        phone: String(clean.phone || ''),
        data: clean
      };
    }
    if (table === 'owners') {
      return {
        id: clean.id,
        name: String(clean.name || ''),
        phone: String(clean.phone || ''),
        whatsapp: String(clean.whatsapp || ''),
        email: String(clean.email || ''),
        civil_id: String(clean.civilId || ''),
        notes: String(clean.notes || ''),
        data: clean
      };
    }
    if (table === 'viewings') {
      const propIds = idSetFor(state.properties);
      const reqIds = idSetFor(state.requests);
      const userIds = idSetFor(state.users);
      return {
        id: clean.id,
        property_id: sanitizeFk(clean.propertyId, propIds),
        request_id: sanitizeFk(clean.requestId, reqIds),
        marketer_id: sanitizeFk(clean.marketerId, userIds),
        client_name: String(clean.clientName || ''),
        client_phone: String(clean.clientPhone || ''),
        viewing_date: String(clean.viewingDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
        viewing_time: String(clean.viewingTime || ''),
        status: String(clean.status || 'scheduled'),
        data: clean
      };
    }
    if (table === 'properties') {
      const typeIds = idSetFor(state.propertyTypes);
      const userIds = idSetFor(state.users);
      const partnerIds = idSetFor(state.partners);
      const brokerIds = idSetFor(state.externalBrokers);
      const src = clean.source || {};
      return {
        id: clean.id,
        code: String(clean.code || ''),
        type_id: sanitizeFk(clean.typeId, typeIds),
        purpose: String(clean.purpose || 'sale'),
        status: String(clean.status || 'available'),
        is_draft: Boolean(clean.isDraft),
        governorate: String(clean.governorate || ''),
        area: String(clean.area || ''),
        house_number: String(clean.houseNumber || ''),
        plot_number: String(clean.plotNumber || ''),
        civil_number: String(clean.civilNumber || ''),
        price: Number(clean.price) || 0,
        size: Number(clean.size) || 0,
        source_type: String(src.type || 'direct'),
        marketer_id: sanitizeFk(src.marketerId, userIds),
        partner_id: sanitizeFk(src.partnerId, partnerIds),
        external_broker_id: sanitizeFk(src.externalBrokerId, brokerIds),
        data: clean
      };
    }
    if (table === 'customer_requests') {
      const typeIds = idSetFor(state.propertyTypes);
      return {
        id: clean.id,
        client_name: String(clean.clientName || ''),
        phone: String(clean.phone || ''),
        type_id: sanitizeFk(clean.typeId, typeIds),
        governorate: String(clean.governorate || ''),
        area: String(clean.area || ''),
        status: String(clean.status || 'active'),
        min_price: Number(clean.minPrice) || 0,
        max_price: Number(clean.maxPrice) || 0,
        data: clean
      };
    }
    if (table === 'contracts') {
      const propIds = idSetFor(state.properties);
      const reqIds = idSetFor(state.requests);
      const userIds = idSetFor(state.users);
      const partnerIds = idSetFor(state.partners);
      const brokerIds = idSetFor(state.externalBrokers);
      return {
        id: clean.id,
        code: String(clean.code || ''),
        deal_type: String(clean.dealType || 'sale'),
        status: String(clean.status || 'active'),
        collection_status: String(clean.collectionStatus || 'pending'),
        contract_date: String(clean.contractDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
        start_date: clean.startDate ? String(clean.startDate).slice(0, 10) : null,
        end_date: clean.endDate ? String(clean.endDate).slice(0, 10) : null,
        approved_by_name: String(clean.approvedByName || ''),
        approved_at: clean.approvedAt || null,
        property_id: sanitizeFk(clean.propertyId, propIds),
        request_id: sanitizeFk(clean.requestId, reqIds),
        marketer_id: sanitizeFk(clean.marketerId, userIds),
        partner_id: sanitizeFk(clean.partnerId, partnerIds),
        external_broker_id: sanitizeFk(clean.externalBrokerId, brokerIds),
        deal_amount: Number(clean.dealAmount) || 0,
        gross_commission: Number(clean.grossCommission) || 0,
        office_net_share: Number(clean.officeNetShare) || 0,
        marketer_share: Number(clean.marketerShare) || 0,
        partner_share: Number(clean.partnerShare) || 0,
        collected_amount: Number(clean.collectedAmount) || 0,
        data: clean
      };
    }
    if (table === 'accounting_transactions') {
      const cntIds = idSetFor(state.contracts);
      const propIds = idSetFor(state.properties);
      const reqIds = idSetFor(state.requests);
      const userIds = idSetFor(state.users);
      return {
        id: clean.id,
        code: String(clean.code || ''),
        contract_id: sanitizeFk(clean.contractId, cntIds),
        property_id: sanitizeFk(clean.propertyId, propIds),
        request_id: sanitizeFk(clean.requestId, reqIds),
        staff_id: sanitizeFk(clean.staffId, userIds),
        kind: String(clean.kind || 'income'),
        category: String(clean.category || ''),
        amount: Math.max(0, Number(clean.amount) || 0),
        tx_date: String(clean.txDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
        due_date: clean.dueDate ? String(clean.dueDate).slice(0, 10) : null,
        status: String(clean.status || 'due'),
        payment_method: String(clean.paymentMethod || ''),
        reference_no: String(clean.referenceNo || ''),
        notes: String(clean.notes || ''),
        data: clean
      };
    }
    if (table === 'accounting_transactions') {
      return {
        ...baseData,
        id: row.id,
        code: row.code || baseData.code || '',
        contractId: row.contract_id || baseData.contractId || '',
        propertyId: row.property_id || baseData.propertyId || '',
        requestId: row.request_id || baseData.requestId || '',
        staffId: row.staff_id || baseData.staffId || '',
        kind: row.kind || baseData.kind || 'income',
        category: row.category || baseData.category || '',
        amount: Number(row.amount ?? baseData.amount) || 0,
        txDate: row.tx_date || baseData.txDate || '',
        dueDate: row.due_date || baseData.dueDate || '',
        status: row.status || baseData.status || 'due',
        paymentMethod: row.payment_method || baseData.paymentMethod || '',
        referenceNo: row.reference_no || baseData.referenceNo || '',
        notes: row.notes || baseData.notes || '',
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'share_links') {
      const partnerIds = idSetFor(state.partners);
      return {
        id: clean.id,
        token: String(clean.token || ''),
        partner_id: sanitizeFk(clean.partnerId, partnerIds),
        title: String(clean.title || ''),
        data: clean
      };
    }
    if (table === 'notifications') {
      return {
        id: clean.id,
        dedupe_key: clean.dedupeKey ? String(clean.dedupeKey) : null,
        read: Boolean(clean.read),
        data: clean
      };
    }
    return clean;
  }

  function deserializeRow(table, row) {
    if (!row) return null;
    const baseData = (row.data && typeof row.data === 'object') ? { ...row.data } : {};

    if (table === 'app_settings') {
      const localTheme = getLocalPrefs().theme || baseData.theme || 'light';
      return {
        ...RE.DEFAULT_SETTINGS,
        ...baseData,
        companyName: row.company_name || baseData.companyName || RE.DEFAULT_SETTINGS.companyName,
        theme: localTheme,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'staff_profiles') {
      return {
        id: row.id,
        authUserId: row.auth_user_id || '',
        username: row.username,
        email: row.email,
        name: row.name,
        phone: row.phone || '',
        role: row.role,
        roleLabel: row.role_label || '',
        permissions: Array.isArray(row.permissions) ? row.permissions : [],
        active: row.active !== false,
        createdAt: row.created_at,
        _version: row.version || 1
      };
    }
    if (table === 'property_types') {
      return {
        ...baseData,
        id: row.id,
        label: row.label,
        prefix: row.prefix,
        active: row.active !== false,
        isCustom: Boolean(row.is_custom),
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'site_position_options') {
      return {
        ...baseData,
        id: row.id,
        label: row.label,
        active: row.active !== false,
        order: Number(row.sort_order) || 0,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'partners') {
      return {
        ...baseData,
        id: row.id,
        officeName: row.office_name,
        managerName: row.manager_name || '',
        phone: row.phone || '',
        active: row.active !== false,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'external_brokers') {
      return {
        ...baseData,
        id: row.id,
        name: row.name,
        phone: row.phone || '',
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'owners') {
      return {
        ...baseData,
        id: row.id,
        name: row.name || baseData.name || '',
        phone: row.phone || baseData.phone || '',
        whatsapp: row.whatsapp || baseData.whatsapp || '',
        email: row.email || baseData.email || '',
        civilId: row.civil_id || baseData.civilId || '',
        notes: row.notes || baseData.notes || '',
        createdAt: baseData.createdAt || row.created_at,
        updatedAt: row.updated_at || baseData.updatedAt || row.created_at,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'viewings') {
      return {
        ...baseData,
        id: row.id,
        propertyId: row.property_id || baseData.propertyId || '',
        requestId: row.request_id || baseData.requestId || '',
        marketerId: row.marketer_id || baseData.marketerId || '',
        clientName: row.client_name || baseData.clientName || '',
        clientPhone: row.client_phone || baseData.clientPhone || '',
        viewingDate: row.viewing_date || baseData.viewingDate || '',
        viewingTime: row.viewing_time || baseData.viewingTime || '',
        status: row.status || baseData.status || 'scheduled',
        createdAt: baseData.createdAt || row.created_at,
        updatedAt: row.updated_at || baseData.updatedAt || row.created_at,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'properties') {
      return {
        ...baseData,
        id: row.id,
        code: row.code,
        typeId: row.type_id || baseData.typeId || '',
        purpose: row.purpose || baseData.purpose || 'sale',
        status: row.status || baseData.status || 'available',
        isDraft: Boolean(row.is_draft),
        governorate: row.governorate || baseData.governorate || '',
        area: row.area || baseData.area || '',
        civilNumber: row.civil_number || baseData.civilNumber || '',
        price: Number(row.price ?? baseData.price) || 0,
        size: Number(row.size ?? baseData.size) || 0,
        createdAt: baseData.createdAt || row.created_at,
        updatedAt: row.updated_at || baseData.updatedAt || row.created_at,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'customer_requests') {
      return {
        ...baseData,
        id: row.id,
        clientName: row.client_name,
        phone: row.phone || '',
        typeId: row.type_id || baseData.typeId || '',
        governorate: row.governorate || '',
        area: row.area || '',
        houseNumber: row.house_number || baseData.houseNumber || '',
        plotNumber: row.plot_number || baseData.plotNumber || '',
        status: row.status || 'active',
        minPrice: Number(row.min_price) || 0,
        maxPrice: Number(row.max_price) || 0,
        createdAt: baseData.createdAt || row.created_at,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'contracts') {
      return {
        ...baseData,
        id: row.id,
        code: row.code,
        dealType: row.deal_type || baseData.dealType || 'sale',
        status: row.status || baseData.status || 'active',
        collectionStatus: row.collection_status || baseData.collectionStatus || 'pending',
        contractDate: row.contract_date || baseData.contractDate || '',
        startDate: row.start_date || baseData.startDate || '',
        endDate: row.end_date || baseData.endDate || '',
        approvedByName: row.approved_by_name || baseData.approvedByName || '',
        approvedAt: row.approved_at || baseData.approvedAt || '',
        propertyId: row.property_id || baseData.propertyId || '',
        requestId: row.request_id || baseData.requestId || '',
        marketerId: row.marketer_id || baseData.marketerId || '',
        partnerId: row.partner_id || baseData.partnerId || '',
        externalBrokerId: row.external_broker_id || baseData.externalBrokerId || '',
        dealAmount: Number(row.deal_amount ?? baseData.dealAmount) || 0,
        grossCommission: Number(row.gross_commission ?? baseData.grossCommission) || 0,
        officeNetShare: Number(row.office_net_share ?? baseData.officeNetShare) || 0,
        marketerShare: Number(row.marketer_share ?? baseData.marketerShare) || 0,
        partnerShare: Number(row.partner_share ?? baseData.partnerShare) || 0,
        collectedAmount: Number(row.collected_amount ?? baseData.collectedAmount) || 0,
        createdAt: baseData.createdAt || row.created_at,
        updatedAt: row.updated_at || baseData.updatedAt || row.created_at,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'share_links') {
      return {
        ...baseData,
        id: row.id,
        token: row.token,
        partnerId: row.partner_id || baseData.partnerId || '',
        title: row.title || baseData.title || '',
        createdAt: baseData.createdAt || row.created_at,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    if (table === 'notifications') {
      return {
        ...baseData,
        id: row.id,
        dedupeKey: row.dedupe_key || '',
        read: Boolean(row.read),
        createdAt: baseData.createdAt || row.created_at,
        _version: row.version || 1,
        _updatedAt: row.updated_at || null
      };
    }
    return row;
  }

  function buildCollectionRows(table, stateRef) {
    const state = stateRef || RE.storage.getState();
    const map = new Map();
    if (table === 'app_settings') {
      const payload = serializeRecord(table, state.settings || RE.DEFAULT_SETTINGS, state);
      map.set('default', { row: payload, version: state.settings?._version || null, item: state.settings });
      return map;
    }
    if (table === 'code_counters') {
      Object.entries(state.codeCounters || {}).forEach(([prefix, counter]) => {
        const up = String(prefix).toUpperCase();
        map.set(up, { row: { prefix: up, counter: Number(counter) || 0 }, version: null, item: { prefix: up, counter } });
      });
      return map;
    }
    const propMap = {
      property_types: 'propertyTypes',
      site_position_options: 'sitePositionOptions',
      partners: 'partners',
      external_brokers: 'externalBrokers',
      owners: 'owners',
      properties: 'properties',
      customer_requests: 'requests',
      viewings: 'viewings',
      contracts: 'contracts',
      accounting_transactions: 'accountingTransactions',
      share_links: 'shareLinks',
      notifications: 'notifications'
    };
    const arr = state[propMap[table]] || [];
    arr.forEach((item) => {
      if (!item || !item.id) return;
      map.set(item.id, {
        row: serializeRecord(table, item, state),
        version: item._version || null,
        item
      });
    });
    return map;
  }

  function rebuildSnapshots(stateRef) {
    const next = new Map();
    SYNC_ORDER.forEach((table) => {
      const rows = buildCollectionRows(table, stateRef);
      const snap = new Map();
      rows.forEach((entry, id) => {
        snap.set(id, {
          json: JSON.stringify(entry.row),
          version: entry.version
        });
      });
      next.set(table, snap);
    });
    syncedSnapshots = next;
  }

  function canWriteTable(table) {
    if (!RE.auth || !activeProfile) return false;
    if (activeProfile.role === 'admin') return true;
    const perms = new Set(activeProfile.permissions || []);
    if (table === 'app_settings') return perms.has('settings.manage');
    if (table === 'property_types' || table === 'site_position_options') {
      return perms.has('property_types.manage') || perms.has('settings.manage');
    }
    if (table === 'code_counters') return perms.has('properties.create') || perms.has('property_types.manage') || perms.has('contracts.manage') || perms.has('accounting.manage');
    if (table === 'owners') return perms.has('owners.manage');
    if (table === 'properties') return perms.has('properties.create');
    if (table === 'customer_requests') return perms.has('requests.create');
    if (table === 'viewings') return perms.has('requests.create') || perms.has('properties.create') || perms.has('contracts.manage');
    if (table === 'contracts') return perms.has('contracts.manage') || perms.has('contracts.approve') || perms.has('properties.create');
    if (table === 'accounting_transactions') return perms.has('accounting.manage') || perms.has('accounting.approve') || perms.has('contracts.manage');
    if (table === 'partners') return perms.has('partners.manage') || perms.has('properties.create');
    if (table === 'external_brokers' || table === 'share_links') {
      return perms.has('partners.manage') || perms.has('properties.create');
    }
    if (table === 'notifications') return true;
    return false;
  }

  function canDeleteFromTable(table) {
    if (!RE.auth || !activeProfile) return false;
    if (activeProfile.role === 'admin') return true;
    const perms = new Set(activeProfile.permissions || []);
    if (table === 'owners') return perms.has('owners.manage');
    if (table === 'properties') return perms.has('properties.delete');
    if (table === 'customer_requests') return perms.has('requests.create');
    if (table === 'viewings') return perms.has('requests.create') || perms.has('properties.delete') || perms.has('contracts.delete');
    if (table === 'contracts') return perms.has('contracts.delete') || perms.has('properties.delete');
    if (table === 'accounting_transactions') return perms.has('accounting.manage') || perms.has('contracts.delete');
    if (table === 'partners' || table === 'external_brokers' || table === 'share_links') {
      return perms.has('partners.manage');
    }
    if (table === 'property_types' || table === 'site_position_options') {
      return perms.has('property_types.manage') || perms.has('settings.manage');
    }
    if (table === 'notifications') return perms.has('notifications.view') || perms.has('settings.manage');
    return false;
  }

  function enqueueOps(newOps) {
    if (!newOps.length) return;
    const queue = readQueue();
    newOps.forEach((op) => {
      const idx = queue.findIndex((q) => q.table === op.table && q.id === op.id && !q.inConflict);
      if (idx >= 0) {
        const prev = queue[idx];
        if (prev.op === 'insert' && op.op === 'update') {
          queue[idx] = { ...op, op: 'insert', expectedVersion: null };
        } else if (op.op === 'delete' && prev.op === 'insert') {
          queue.splice(idx, 1);
        } else {
          queue[idx] = {
            ...op,
            expectedVersion: prev.expectedVersion !== undefined && prev.expectedVersion !== null
              ? prev.expectedVersion
              : op.expectedVersion
          };
        }
      } else {
        queue.push(op);
      }
    });
    writeQueue(queue);
    emitSyncStatus();
  }

  async function logAudit(action, entityTable, entityId, summary, afterData = null) {
    if (!client || !activeProfile || entityTable === 'notifications' || entityTable === 'code_counters') return;
    try {
      await client.from('audit_logs').insert({
        actor_auth_id: activeProfile.authUserId || null,
        actor_profile_id: activeProfile.id || '',
        actor_name: activeProfile.name || activeProfile.username || '',
        action,
        entity_table: entityTable,
        entity_id: String(entityId || ''),
        summary: String(summary || ''),
        after_data: afterData
      });
    } catch (_) {}
  }

  function findLocalItem(table, id) {
    const state = RE.storage.getState();
    if (table === 'app_settings') return state.settings;
    const propMap = {
      property_types: 'propertyTypes',
      site_position_options: 'sitePositionOptions',
      partners: 'partners',
      external_brokers: 'externalBrokers',
      owners: 'owners',
      properties: 'properties',
      customer_requests: 'requests',
      viewings: 'viewings',
      contracts: 'contracts',
      share_links: 'shareLinks',
      notifications: 'notifications'
    };
    const arr = state[propMap[table]];
    return Array.isArray(arr) ? arr.find((x) => x && x.id === id) || null : null;
  }

  function applyRemoteRowToState(table, rawRow, isDelete = false) {
    const state = RE.storage.getState();
    applyingRemote = true;
    try {
      if (table === 'app_settings' && rawRow && !isDelete) {
        const nextSettings = deserializeRow(table, rawRow);
        state.settings = nextSettings;
        RE.storage.commit({ skipCloud: true });
        RE.bus.emit('settings:updated', nextSettings);
        return;
      }
      if (table === 'code_counters' && rawRow) {
        state.codeCounters = state.codeCounters || {};
        if (isDelete) delete state.codeCounters[rawRow.prefix];
        else state.codeCounters[rawRow.prefix] = Number(rawRow.counter) || 0;
        RE.storage.commit({ skipCloud: true });
        return;
      }
      if (table === 'media_assets' && rawRow) {
        if (isDelete) remoteMediaUrls.delete(rawRow.id);
        else if (rawRow.public_url) remoteMediaUrls.set(rawRow.id, rawRow.public_url);
        return;
      }
      if (table === 'staff_profiles' && rawRow) {
        state.users = state.users || [];
        if (isDelete) {
          state.users = state.users.filter((u) => u.id !== rawRow.id);
        } else {
          const item = deserializeRow('staff_profiles', rawRow);
          const idx = state.users.findIndex((u) => u.id === item.id);
          if (idx >= 0) state.users[idx] = item;
          else state.users.push(item);
          if (activeProfile && item.id === activeProfile.id) {
            activeProfile = item;
            if (item.active === false) {
              RE.auth.logout();
            }
          }
        }
        RE.storage.commit({ skipCloud: true });
        RE.bus.emit('auth:changed', RE.auth.getActiveUser());
        return;
      }

      const propMap = {
        property_types: 'propertyTypes',
        site_position_options: 'sitePositionOptions',
        partners: 'partners',
        external_brokers: 'externalBrokers',
        owners: 'owners',
        properties: 'properties',
        customer_requests: 'requests',
        viewings: 'viewings',
        contracts: 'contracts',
        accounting_transactions: 'accountingTransactions',
        share_links: 'shareLinks',
        notifications: 'notifications'
      };
      const key = propMap[table];
      if (!key || !rawRow) return;

      state[key] = state[key] || [];
      if (isDelete) {
        state[key] = state[key].filter((x) => x.id !== rawRow.id);
      } else {
        const item = deserializeRow(table, rawRow);
        const idx = state[key].findIndex((x) => x.id === item.id);
        if (idx >= 0) {
          const existingVer = state[key][idx]._version || 0;
          if ((item._version || 1) >= existingVer) {
            state[key][idx] = item;
          }
        } else {
          if (table === 'properties' || table === 'customer_requests' || table === 'viewings' || table === 'owners' || table === 'contracts' || table === 'accounting_transactions' || table === 'partners' || table === 'notifications') {
            state[key].unshift(item);
          } else {
            state[key].push(item);
          }
        }
      }

      if (table === 'notifications') {
        RE.bus.emit('notifications:changed', state.notifications);
      }
      RE.storage.commit({ skipCloud: true });
      rebuildSnapshots(state);
    } finally {
      applyingRemote = false;
    }
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl || '').split(',');
    if (parts.length < 2) return null;
    const header = parts[0];
    const mimeMatch = header.match(/data:([^;]+)/i);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    let bytes;
    if (/;base64/i.test(header)) {
      const bin = global.atob(parts[1]);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    } else {
      const text = decodeURIComponent(parts.slice(1).join(','));
      bytes = new TextEncoder().encode(text);
    }
    return new Blob([bytes], { type: mime });
  }

  function mimeToExt(mime, name) {
    const n = String(name || '');
    const m = n.match(/\.([a-zA-Z0-9]{2,6})$/);
    if (m) return m[1].toLowerCase();
    const map = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/svg+xml': 'svg',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mov',
      'application/pdf': 'pdf'
    };
    return map[String(mime || '').toLowerCase()] || 'bin';
  }

  async function uploadMediaRecord(rec, propertyId = '') {
    if (!rec || !rec.id) return null;
    if (!ready || !client || !activeProfile || (global.navigator && global.navigator.onLine === false)) {
      const mq = readMediaQueue();
      if (!mq.some((x) => x.id === rec.id)) {
        mq.push({ id: rec.id, propertyId: propertyId || rec.propertyId || '' });
        writeMediaQueue(mq);
      }
      emitSyncStatus();
      return null;
    }

    const blob = rec.blob || (rec.dataUrl ? dataUrlToBlob(rec.dataUrl) : null);
    if (!blob) return rec.remoteUrl || remoteMediaUrls.get(rec.id) || null;

    const ext = mimeToExt(rec.mime || blob.type, rec.name);
    const storagePath = `media/${rec.id}.${ext}`;
    const mime = rec.mime || blob.type || 'application/octet-stream';

    try {
      const up = await client.storage.from(BUCKET_NAME).upload(storagePath, blob, {
        contentType: mime,
        upsert: true
      });
      if (up.error) {
        if (isNetworkFailure(up.error)) {
          const mq = readMediaQueue();
          if (!mq.some((x) => x.id === rec.id)) {
            mq.push({ id: rec.id, propertyId: propertyId || '' });
            writeMediaQueue(mq);
          }
          emitSyncStatus('offline');
        } else {
          console.warn('[Cloud Media] Storage upload error:', up.error.message);
        }
        return null;
      }

      const pub = client.storage.from(BUCKET_NAME).getPublicUrl(storagePath);
      const publicUrl = pub?.data?.publicUrl || '';
      if (!publicUrl) return null;

      await client.from('media_assets').upsert({
        id: rec.id,
        property_id: propertyId || rec.propertyId || '',
        storage_bucket: BUCKET_NAME,
        storage_path: storagePath,
        public_url: publicUrl,
        name: rec.name || `${rec.id}.${ext}`,
        mime,
        size: Number(rec.size || blob.size || 0),
        uploaded_by: activeProfile.authUserId || null
      }, { onConflict: 'id' });

      remoteMediaUrls.set(rec.id, publicUrl);
      rec.remoteUrl = publicUrl;
      rec.storagePath = storagePath;
      // Remove from pending media queue
      writeMediaQueue(readMediaQueue().filter((x) => x.id !== rec.id));
      emitSyncStatus();
      return publicUrl;
    } catch (err) {
      if (isNetworkFailure(err)) {
        const mq = readMediaQueue();
        if (!mq.some((x) => x.id === rec.id)) {
          mq.push({ id: rec.id, propertyId: propertyId || '' });
          writeMediaQueue(mq);
        }
        emitSyncStatus('offline');
      }
      return null;
    }
  }

  async function processSingleQueueOp(op) {
    const state = RE.storage.getState();

    if (op.op === 'delete') {
      if (!canDeleteFromTable(op.table)) {
        return { status: 'denied', message: 'ليس لديك صلاحية الحذف' };
      }
      const { error } = await client.from(op.table).delete().eq('id', op.id);
      if (error) {
        if (isNetworkFailure(error)) return { status: 'network' };
        if (error.code === '42501') return { status: 'denied', message: 'رفض الخادم عملية الحذف حسب الصلاحيات' };
        return { status: 'error', message: error.message };
      }
      await logAudit('delete', op.table, op.id, `حذف سجل من ${op.table}`);
      return { status: 'ok' };
    }

    // Re-serialize using latest state references when possible so FKs match committed IDs
    const liveItem = findLocalItem(op.table, op.id);
    const payload = liveItem ? serializeRecord(op.table, liveItem, state) : op.payload;

    if (op.table === 'code_counters') {
      const { error } = await client.from('code_counters').upsert(payload, { onConflict: 'prefix' });
      if (error) return isNetworkFailure(error) ? { status: 'network' } : { status: 'error', message: error.message };
      return { status: 'ok' };
    }

    if (op.op === 'update' && op.expectedVersion) {
      const { data, error } = await client
        .from(op.table)
        .update(payload)
        .eq('id', op.id)
        .eq('version', op.expectedVersion)
        .select('*');

      if (error) {
        if (isNetworkFailure(error)) return { status: 'network' };
        if (error.code === '42501') return { status: 'denied', message: 'لا تملك صلاحية تعديل هذا السجل على الخادم' };
        if (error.code === '23505' && op.table === 'properties' && !payload.is_draft) {
          const typeCfg = (state.propertyTypes || []).find((t) => t.id === payload.type_id);
          const nextCode = await allocateServerCode(payload.type_id, typeCfg?.prefix);
          if (nextCode) {
            payload.code = nextCode;
            if (payload.data) payload.data.code = nextCode;
            if (liveItem) liveItem.code = nextCode;
            const retry = await client.from(op.table).update(payload).eq('id', op.id).eq('version', op.expectedVersion).select('*');
            if (!retry.error && Array.isArray(retry.data) && retry.data[0]) {
              applyRemoteRowToState(op.table, retry.data[0]);
              return { status: 'ok' };
            }
          }
        }
        if (error.code === '23505' && op.table === 'contracts' && payload.status !== 'draft') {
          const nextCode = await allocateServerContractCode('CN');
          if (nextCode) {
            payload.code = nextCode;
            if (payload.data) payload.data.code = nextCode;
            if (liveItem) liveItem.code = nextCode;
            const retry = await client.from(op.table).update(payload).eq('id', op.id).eq('version', op.expectedVersion).select('*');
            if (!retry.error && Array.isArray(retry.data) && retry.data[0]) {
              applyRemoteRowToState(op.table, retry.data[0]);
              return { status: 'ok' };
            }
          }
        }
        return { status: 'error', message: error.message };
      }

      if (!Array.isArray(data) || data.length === 0) {
        // Optimistic version mismatch or remote delete: fetch current remote row
        const remoteRes = await client.from(op.table).select('*').eq('id', op.id).maybeSingle();
        if (!remoteRes.data) {
          // Row does not exist remotely — insert as new if it's app_settings/notifications/etc.
          const ins = await client.from(op.table).upsert(payload, { onConflict: 'id' }).select('*').single();
          if (!ins.error && ins.data) {
            applyRemoteRowToState(op.table, ins.data);
            return { status: 'ok' };
          }
          return { status: 'conflict', remoteRow: null };
        }
        return { status: 'conflict', remoteRow: remoteRes.data };
      }

      const savedRow = data[0];
      applyRemoteRowToState(op.table, savedRow);
      await logAudit('update', op.table, op.id, op.summary || `تحديث ${op.table}`, payload.data || payload);
      return { status: 'ok' };
    }

    // Insert or forced upsert
    if (op.table === 'properties' && liveItem && liveItem.code && !liveItem.isDraft) {
      // Attach uploaded media URLs/rows to property_id
      await linkMediaToProperty(liveItem);
    }

    const res = op.forceUpsert
      ? await client.from(op.table).upsert(payload, { onConflict: 'id' }).select('*').single()
      : await client.from(op.table).insert(payload).select('*').single();

    if (res.error) {
      if (isNetworkFailure(res.error)) return { status: 'network' };
      if (res.error.code === '42501') return { status: 'denied', message: 'ليس لديك صلاحية إضافة هذا السجل' };
      if (res.error.code === '23505') {
        if (op.table === 'notifications') return { status: 'ok' }; // deduped alert already exists on server
        if (op.table === 'properties' && !payload.is_draft) {
          const typeCfg = (state.propertyTypes || []).find((t) => t.id === payload.type_id);
          const freshCode = await allocateServerCode(payload.type_id, typeCfg?.prefix);
          if (freshCode) {
            payload.code = freshCode;
            if (payload.data) payload.data.code = freshCode;
            if (liveItem) liveItem.code = freshCode;
            const retryIns = await client.from(op.table).insert(payload).select('*').single();
            if (!retryIns.error && retryIns.data) {
              applyRemoteRowToState(op.table, retryIns.data);
              RE.ui?.toast?.(`تم منع تكرار الكود وتعيين الكود الفريد ${freshCode}`, 'info');
              await logAudit('create', op.table, op.id, `إضافة عقار ${freshCode}`, payload.data);
              return { status: 'ok' };
            }
          }
        }
        if (op.table === 'contracts' && payload.status !== 'draft') {
          const freshCode = await allocateServerContractCode('CN');
          if (freshCode) {
            payload.code = freshCode;
            if (payload.data) payload.data.code = freshCode;
            if (liveItem) liveItem.code = freshCode;
            const retryIns = await client.from(op.table).insert(payload).select('*').single();
            if (!retryIns.error && retryIns.data) {
              applyRemoteRowToState(op.table, retryIns.data);
              RE.ui?.toast?.(`تم منع تكرار رقم العقد وتعيين الرقم الفريد ${freshCode}`, 'info');
              await logAudit('create', op.table, op.id, `إضافة عقد ${freshCode}`, payload.data);
              return { status: 'ok' };
            }
          }
        }
        // If ID already exists remotely, promote to conflict or update check
        const existingRes = await client.from(op.table).select('*').eq('id', op.id).maybeSingle();
        if (existingRes.data) {
          return { status: 'conflict', remoteRow: existingRes.data };
        }
      }
      return { status: 'error', message: res.error.message };
    }

    if (res.data) {
      applyRemoteRowToState(op.table, res.data);
      if (op.table === 'properties') {
        await linkMediaToProperty(liveItem);
      }
      await logAudit('create', op.table, op.id, op.summary || `إضافة سجل في ${op.table}`, payload.data || payload);
    }
    return { status: 'ok' };
  }

  async function linkMediaToProperty(prop) {
    if (!prop || !client || !ready) return;
    const ids = [...(prop.photos || []), ...(prop.videos || [])].filter(Boolean);
    for (const mid of ids) {
      const rec = RE.storage.getMediaCached(mid);
      if (rec && !rec.remoteUrl) {
        await uploadMediaRecord(rec, prop.id);
      } else if (remoteMediaUrls.has(mid)) {
        try {
          await client.from('media_assets').update({ property_id: prop.id }).eq('id', mid);
        } catch (_) {}
      }
    }
  }

  async function allocateServerCode(typeId, explicitPrefix = null) {
    const state = RE.storage.getState();
    const types = state.propertyTypes || RE.DEFAULT_PROPERTY_TYPES;
    const cfg = types.find((t) => t.id === typeId) || RE.DEFAULT_PROPERTY_TYPES.find((t) => t.id === typeId);
    const prefix = String(explicitPrefix || cfg?.prefix || 'P').trim().toUpperCase();
    if (!ready || !client || !activeProfile || global.navigator?.onLine === false) {
      return RE.numbering ? RE.numbering.allocateNextCode(typeId) : `${prefix}-${Date.now().toString().slice(-4)}`;
    }
    try {
      const { data, error } = await client.rpc('allocate_property_code', { p_prefix: prefix });
      if (!error && typeof data === 'string' && data) {
        state.codeCounters = state.codeCounters || {};
        const m = data.match(/-(\d+)$/);
        if (m) state.codeCounters[prefix] = Math.max(Number(state.codeCounters[prefix] || 0), parseInt(m[1], 10));
        return data;
      }
    } catch (_) {}
    return RE.numbering ? RE.numbering.allocateNextCode(typeId) : `${prefix}-0001`;
  }

  async function allocateServerContractCode(explicitPrefix = 'CN') {
    const state = RE.storage.getState();
    const prefix = String(explicitPrefix || 'CN').trim().toUpperCase() || 'CN';
    if (!ready || !client || !activeProfile || global.navigator?.onLine === false) {
      return RE.numbering ? RE.numbering.allocateNextContractCode(prefix) : `${prefix}-${Date.now().toString().slice(-4)}`;
    }
    try {
      const { data, error } = await client.rpc('allocate_contract_code', { p_prefix: prefix });
      if (!error && typeof data === 'string' && data) {
        state.codeCounters = state.codeCounters || {};
        const m = data.match(/-(\d+)$/);
        if (m) state.codeCounters[prefix] = Math.max(Number(state.codeCounters[prefix] || 0), parseInt(m[1], 10));
        return data;
      }
    } catch (_) {}
    return RE.numbering ? RE.numbering.allocateNextContractCode(prefix) : `${prefix}-0001`;
  }

  async function allocateServerTxCode(explicitPrefix = 'TX') {
    const prefix = String(explicitPrefix || 'TX').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TX';
    if (!isReady() || !isAuthenticated()) {
      return RE.numbering ? RE.numbering.allocateNextTxCode(prefix) : `${prefix}-${Date.now().toString().slice(-4)}`;
    }
    const { data, error } = await client.rpc('allocate_transaction_code', {
      p_prefix: prefix
    });
    if (!error && data) {
      return String(data);
    }
    return RE.numbering ? RE.numbering.allocateNextTxCode(prefix) : `${prefix}-0001`;
  }

  async function pullFullState() {
    if (!client || !ready) return false;
    const state = RE.storage.getState();
    const [
      settingsRes,
      typesRes,
      posRes,
      countersRes,
      profilesRes,
      partnersRes,
      brokersRes,
      ownersRes,
      propsRes,
      reqsRes,
      viewingsRes,
      contractsRes,
      sharesRes,
      notifsRes,
      mediaRes
    ] = await Promise.all([
      client.from('app_settings').select('*').limit(1),
      client.from('property_types').select('*'),
      client.from('site_position_options').select('*').order('sort_order', { ascending: true }),
      client.from('code_counters').select('*'),
      client.from('staff_profiles').select('*').order('created_at', { ascending: true }),
      client.from('partners').select('*').order('created_at', { ascending: false }),
      client.from('external_brokers').select('*').order('created_at', { ascending: false }),
      client.from('owners').select('*').order('created_at', { ascending: false }),
      client.from('properties').select('*').order('created_at', { ascending: false }),
      client.from('customer_requests').select('*').order('created_at', { ascending: false }),
      client.from('viewings').select('*').order('viewing_date', { ascending: false }).order('created_at', { ascending: false }),
      client.from('contracts').select('*').order('contract_date', { ascending: false }).order('created_at', { ascending: false }),
      client.from('accounting_transactions').select('*').order('tx_date', { ascending: false }).order('created_at', { ascending: false }),
      client.from('share_links').select('*').order('created_at', { ascending: false }),
      client.from('notifications').select('*').order('created_at', { ascending: false }).limit(200),
      client.from('media_assets').select('*')
    ]);

    const firstErr = [settingsRes, typesRes, propsRes, profilesRes].find((r) => r.error)?.error;
    if (firstErr) {
      throw firstErr;
    }

    applyingRemote = true;
    try {
      if (settingsRes.data && settingsRes.data[0]) {
        state.settings = deserializeRow('app_settings', settingsRes.data[0]);
      }
      if (Array.isArray(typesRes.data) && typesRes.data.length > 0) {
        state.propertyTypes = typesRes.data.map((r) => deserializeRow('property_types', r));
      }
      if (Array.isArray(posRes.data) && posRes.data.length > 0) {
        state.sitePositionOptions = posRes.data.map((r) => deserializeRow('site_position_options', r));
      }
      if (Array.isArray(countersRes.data)) {
        const nextCounters = {};
        countersRes.data.forEach((c) => {
          if (c && c.prefix) nextCounters[c.prefix] = Number(c.counter) || 0;
        });
        state.codeCounters = nextCounters;
      }
      if (Array.isArray(profilesRes.data) && profilesRes.data.length > 0) {
        state.users = profilesRes.data.map((r) => deserializeRow('staff_profiles', r));
        if (activeProfile) {
          const freshMe = state.users.find((u) => u.id === activeProfile.id || u.authUserId === activeProfile.authUserId);
          if (freshMe) {
            activeProfile = freshMe;
            state.activeUserId = freshMe.id;
          }
        }
      }
      if (Array.isArray(partnersRes.data)) {
        state.partners = partnersRes.data.map((r) => deserializeRow('partners', r));
      }
      if (Array.isArray(brokersRes.data)) {
        state.externalBrokers = brokersRes.data.map((r) => deserializeRow('external_brokers', r));
      }
      if (Array.isArray(ownersRes.data)) {
        state.owners = ownersRes.data.map((r) => deserializeRow('owners', r));
      }
      if (Array.isArray(propsRes.data)) {
        state.properties = propsRes.data.map((r) => deserializeRow('properties', r));
      }
      if (Array.isArray(reqsRes.data)) {
        state.requests = reqsRes.data.map((r) => deserializeRow('customer_requests', r));
      }
      if (Array.isArray(viewingsRes.data)) {
        state.viewings = viewingsRes.data.map((r) => deserializeRow('viewings', r));
      }
      if (Array.isArray(contractsRes.data)) {
        state.contracts = contractsRes.data.map((r) => deserializeRow('contracts', r));
      }
      if (accountingTxRes && Array.isArray(accountingTxRes.data)) {
        state.accountingTransactions = accountingTxRes.data.map((r) => deserializeRow('accounting_transactions', r));
      }
      if (Array.isArray(sharesRes.data)) {
        state.shareLinks = sharesRes.data.map((r) => deserializeRow('share_links', r));
      }
      if (Array.isArray(notifsRes.data)) {
        state.notifications = notifsRes.data.map((r) => deserializeRow('notifications', r));
      }
      remoteMediaUrls.clear();
      if (Array.isArray(mediaRes.data)) {
        mediaRes.data.forEach((m) => {
          if (m && m.id && m.public_url) remoteMediaUrls.set(m.id, m.public_url);
        });
      }

      state.initialized = true;
      RE.storage.commit({ skipCloud: true });
      rebuildSnapshots(state);
      lastSyncedAt = new Date().toISOString();
    } finally {
      applyingRemote = false;
    }

    emitSyncStatus();
    return true;
  }

  async function reconcileAndMigrateLocalData() {
    if (!client || !ready || !activeProfile) return;

    // 1. Preserve an untouched copy of pre-cloud local data before reconciliation
    let localRaw = null;
    try {
      const existingRaw = global.localStorage.getItem('re_platform_state_v1');
      if (existingRaw && !global.localStorage.getItem(BACKUP_KEY)) {
        global.localStorage.setItem(BACKUP_KEY, existingRaw);
      }
      const backupRaw = global.localStorage.getItem(BACKUP_KEY) || existingRaw;
      if (backupRaw) localRaw = JSON.parse(backupRaw);
    } catch (_) {}

    const migTag = `${config.supabaseUrl}::${activeProfile.id}`;
    const alreadyMigrated = global.localStorage.getItem(MIGRATED_KEY) === migTag;

    // 2. Pull cloud truth first & capture server IDs/codes BEFORE any seed mutation
    await pullFullState();
    const cloudState = RE.storage.getState();
    const cloudIsEmpty = cloudState.properties.length === 0
      && cloudState.requests.length === 0
      && cloudState.partners.length === 0;

    if (alreadyMigrated && !cloudIsEmpty) return;

    const serverIdsByKey = {};
    ['propertyTypes', 'sitePositionOptions', 'partners', 'externalBrokers', 'properties', 'requests', 'contracts', 'accountingTransactions', 'shareLinks'].forEach((k) => {
      serverIdsByKey[k] = new Set((cloudState[k] || []).map((x) => x && x.id).filter(Boolean));
    });
    const serverPropCodes = new Set(
      (cloudState.properties || []).filter((x) => x && x.code && !x.isDraft).map((x) => String(x.code).toUpperCase())
    );
    const serverContractCodes = new Set(
      (cloudState.contracts || []).filter((x) => x && x.code && x.status !== 'draft').map((x) => String(x.code).toUpperCase())
    );
    const serverCountersSnapshot = { ...(cloudState.codeCounters || {}) };

    // 3. Determine source dataset to migrate (existing local user data OR initial seed if admin & cloud empty)
    let sourceData = localRaw && localRaw.initialized ? localRaw : null;

    if (!sourceData && cloudIsEmpty && activeProfile.role === 'admin' && RE.seed) {
      cloudState.initialized = false;
      const savedUsers = [...(cloudState.users || [])];
      const savedActive = activeProfile.id;
      await RE.seed.ensureSeedData();
      cloudState.users = savedUsers;
      cloudState.activeUserId = savedActive;
      cloudState.initialized = true;
      sourceData = JSON.parse(JSON.stringify(cloudState));
    }

    if (!sourceData) {
      if (!cloudIsEmpty) global.localStorage.setItem(MIGRATED_KEY, migTag);
      return;
    }

    const existingMediaMap = await RE.storage.preloadAllMedia();

    const mergeList = async (table, items, keyName) => {
      if (!Array.isArray(items) || !items.length) return 0;
      const cloudIds = serverIdsByKey[keyName] || new Set();
      let count = 0;
      for (const item of items) {
        if (!item || !item.id || cloudIds.has(item.id)) continue;
        if (!cloudIsEmpty && SEED_DEFAULT_IDS.has(item.id)) continue;
        if (table === 'properties' && !item.isDraft && item.code && serverPropCodes.has(String(item.code).toUpperCase())) {
          item.code = await allocateServerCode(item.typeId);
        }
        if (table === 'contracts' && item.status !== 'draft' && item.code && serverContractCodes.has(String(item.code).toUpperCase())) {
          item.code = await allocateServerContractCode('CN');
        }
        const row = serializeRecord(table, item, sourceData);
        const { error } = await client.from(table).upsert(row, { onConflict: 'id' });
        if (!error) {
          count += 1;
          cloudIds.add(item.id);
          if (table === 'properties' && item.code) serverPropCodes.add(String(item.code).toUpperCase());
          if (table === 'contracts' && item.code) serverContractCodes.add(String(item.code).toUpperCase());
        }
      }
      return count;
    };

    let migratedCount = 0;
    try {
      if (cloudIsEmpty && canWriteTable('app_settings') && sourceData.settings) {
        const sRow = serializeRecord('app_settings', sourceData.settings, sourceData);
        await client.from('app_settings').upsert(sRow, { onConflict: 'id' });
      }
      if (canWriteTable('property_types')) {
        migratedCount += await mergeList('property_types', sourceData.propertyTypes, 'propertyTypes');
      }
      if (canWriteTable('site_position_options')) {
        migratedCount += await mergeList('site_position_options', sourceData.sitePositionOptions, 'sitePositionOptions');
      }
      if (canWriteTable('partners')) {
        migratedCount += await mergeList('partners', sourceData.partners, 'partners');
      }
      if (canWriteTable('external_brokers')) {
        migratedCount += await mergeList('external_brokers', sourceData.externalBrokers, 'externalBrokers');
      }
      if (canWriteTable('properties')) {
        // Upload media attached to properties being migrated
        for (const p of (sourceData.properties || [])) {
          const mids = [...(p.photos || []), ...(p.videos || [])];
          for (const mid of mids) {
            if (!remoteMediaUrls.has(mid) && existingMediaMap[mid]) {
              await uploadMediaRecord(existingMediaMap[mid], p.id);
            }
          }
        }
        migratedCount += await mergeList('properties', sourceData.properties, 'properties');
      }
      if (canWriteTable('owners')) {
        migratedCount += await mergeList('owners', sourceData.owners, 'owners');
      }
      if (canWriteTable('customer_requests')) {
        migratedCount += await mergeList('customer_requests', sourceData.requests, 'requests');
      }
      if (canWriteTable('viewings')) {
        migratedCount += await mergeList('viewings', sourceData.viewings, 'viewings');
      }
      if (canWriteTable('contracts')) {
        migratedCount += await mergeList('contracts', sourceData.contracts, 'contracts');
      }
      if (canWriteTable('accounting_transactions')) {
        migratedCount += await mergeList('accounting_transactions', sourceData.accountingTransactions, 'accountingTransactions');
      }
      if (canWriteTable('share_links')) {
        migratedCount += await mergeList('share_links', sourceData.shareLinks, 'shareLinks');
      }
      if (sourceData.codeCounters && canWriteTable('code_counters')) {
        for (const [prefix, counter] of Object.entries(sourceData.codeCounters)) {
          const up = String(prefix).toUpperCase();
          if ((Number(serverCountersSnapshot[up]) || 0) < (Number(counter) || 0)) {
            await client.from('code_counters').upsert({ prefix: up, counter: Number(counter) || 0 }, { onConflict: 'prefix' });
          }
        }
      }

      if (migratedCount > 0) {
        await logAudit('local_reconcile', 'system', activeProfile.id, `ترحيل ومطابقة ${migratedCount} سجل محلي بأمان إلى السحابة`);
      }
      global.localStorage.setItem(MIGRATED_KEY, migTag);
      await pullFullState();
    } catch (err) {
      console.warn('[Cloud Migration] Safe reconciliation warning:', err.message);
    }
  }

  function subscribeRealtime() {
    if (!client || !ready || !activeProfile) return;
    if (realtimeChannel) {
      try { client.removeChannel(realtimeChannel); } catch (_) {}
      realtimeChannel = null;
    }

    const watchedTables = [
      'app_settings',
      'property_types',
      'site_position_options',
      'code_counters',
      'partners',
      'external_brokers',
      'owners',
      'properties',
      'customer_requests',
      'viewings',
      'contracts',
      'accounting_transactions',
      'share_links',
      'notifications',
      'media_assets',
      'staff_profiles'
    ];

    const chan = client.channel('villa-live-sync');
    watchedTables.forEach((table) => {
      chan.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
        const evt = payload.eventType;
        if (evt === 'DELETE') {
          applyRemoteRowToState(table, payload.old, true);
          RE.bus.emit('cloud:remote_change', { table, eventType: evt, id: payload.old?.id });
        } else if (payload.new) {
          applyRemoteRowToState(table, payload.new, false);
          RE.bus.emit('cloud:remote_change', { table, eventType: evt, id: payload.new.id });
        }
      });
    });

    chan.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        emitSyncStatus();
      }
    });
    realtimeChannel = chan;
  }

  function unsubscribeRealtime() {
    if (client && realtimeChannel) {
      try { client.removeChannel(realtimeChannel); } catch (_) {}
    }
    realtimeChannel = null;
  }

  async function flushQueueNow() {
    if (!ready || !client || !activeProfile || flushing) return;
    if (global.navigator && global.navigator.onLine === false) {
      emitSyncStatus('offline');
      return;
    }

    const rawQueue = readQueue();
    const pendingMedia = readMediaQueue();
    if (!rawQueue.length && !pendingMedia.length) {
      emitSyncStatus();
      return;
    }

    flushing = true;
    emitSyncStatus('syncing');

    try {
      // 1. Drain pending media uploads first
      for (const item of pendingMedia) {
        const rec = await RE.storage.getMedia(item.id);
        if (rec) {
          await uploadMediaRecord(rec, item.propertyId || '');
        } else {
          writeMediaQueue(readMediaQueue().filter((x) => x.id !== item.id));
        }
      }

      // 2. Process queued row mutations
      let queue = readQueue().filter((op) => !op.inConflict);
      const remaining = [];
      let deniedCount = 0;

      for (let i = 0; i < queue.length; i += 1) {
        const op = queue[i];
        const result = await processSingleQueueOp(op);

        if (result.status === 'ok') {
          lastSyncedAt = new Date().toISOString();
          continue;
        }
        if (result.status === 'network') {
          remaining.push(...queue.slice(i));
          break;
        }
        if (result.status === 'denied') {
          deniedCount += 1;
          RE.ui?.toast?.(result.message || 'غير مصرح بهذه العملية', 'danger');
          continue;
        }
        if (result.status === 'conflict') {
          const conflictItem = { ...op, inConflict: true, remoteRow: result.remoteRow };
          conflicts.push(conflictItem);
          remaining.push(conflictItem);
          RE.ui?.toast?.('تم اكتشاف تعارض تعديل مع مستخدم آخر — يرجى المراجعة من مؤشر المزامنة', 'warning');
          continue;
        }
        // Unrecoverable error: log and drop or notify
        console.warn('[Cloud Sync] Operation error:', op.table, op.id, result.message);
        RE.ui?.toast?.(`تعذر مزامنة (${op.table}): ${result.message || 'خطأ خادم'}`, 'warning');
      }

      const existingConflicts = readQueue().filter((x) => x.inConflict);
      const mergedQueue = [
        ...existingConflicts,
        ...remaining.filter((r) => !existingConflicts.some((e) => e.table === r.table && e.id === r.id))
      ];
      writeQueue(mergedQueue);

      if (deniedCount > 0) {
        await pullFullState();
      }
      if (conflicts.length > 0 && RE.ui?.openModal && !RE.router?.hasLeaveGuard?.()) {
        openConflictModal();
      }
    } finally {
      flushing = false;
      emitSyncStatus();
    }
  }

  function queueAndSyncCommit(opts = {}) {
    if (!ready || !activeProfile || applyingRemote || opts.skipCloud) return;
    const state = RE.storage.getState();
    const ops = [];

    // Upserts & Inserts
    SYNC_ORDER.forEach((table) => {
      if (!canWriteTable(table)) return;
      const prevSnap = syncedSnapshots.get(table) || new Map();
      const currRows = buildCollectionRows(table, state);
      currRows.forEach((entry, id) => {
        const currJson = JSON.stringify(entry.row);
        const prev = prevSnap.get(id);
        if (!prev) {
          ops.push({
            opId: `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            table,
            op: 'insert',
            id,
            payload: entry.row,
            expectedVersion: entry.version || null,
            forceUpsert: table === 'app_settings' || table === 'code_counters',
            summary: `إضافة في ${table}`
          });
        } else if (prev.json !== currJson) {
          ops.push({
            opId: `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            table,
            op: 'update',
            id,
            payload: entry.row,
            expectedVersion: entry.version || prev.version || 1,
            summary: `تحديث ${id}`
          });
        }
      });
    });

    // Deletes
    DELETE_ORDER.forEach((table) => {
      if (!canDeleteFromTable(table)) return;
      const prevSnap = syncedSnapshots.get(table) || new Map();
      const currRows = buildCollectionRows(table, state);
      prevSnap.forEach((_prevEntry, id) => {
        if (!currRows.has(id)) {
          ops.push({
            opId: `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            table,
            op: 'delete',
            id,
            expectedVersion: null,
            summary: `حذف ${id}`
          });
        }
      });
    });

    if (!ops.length) return;
    enqueueOps(ops);
    flushQueueNow();
  }

  function openConflictModal() {
    if (!conflicts.length || !RE.ui?.openModal) return;
    const { esc, toast, closeModal } = RE.ui;
    const c = conflicts[0];
    const remoteDeserialized = c.remoteRow ? deserializeRow(c.table, c.remoteRow) : null;
    const localItem = findLocalItem(c.table, c.id);

    const summarize = (obj) => {
      if (!obj) return 'محذوف';
      const parts = [];
      if (obj.code) parts.push(`الكود: ${obj.code}`);
      if (obj.status) parts.push(`الحالة: ${obj.status}`);
      if (obj.price !== undefined) parts.push(`السعر: ${Number(obj.price || 0).toLocaleString()} د.ك`);
      if (obj.dealAmount !== undefined) parts.push(`الصفقة: ${Number(obj.dealAmount || 0).toLocaleString()} د.ك`);
      if (obj.firstPartyName || obj.secondPartyName) parts.push(`الأطراف: ${obj.firstPartyName || '—'} ↔ ${obj.secondPartyName || '—'}`);
      if (obj.clientName) parts.push(`العميل: ${obj.clientName}`);
      if (obj.officeName) parts.push(`المكتب: ${obj.officeName}`);
      if (obj._updatedAt) parts.push(`التحديث: ${new Date(obj._updatedAt).toLocaleString('ar-KW')}`);
      return parts.join(' • ') || c.id;
    };

    const modal = RE.ui.openModal({
      title: '⚠️ تعارض في التعديل مع مستخدم آخر',
      size: 'modal-md',
      bodyHtml: `
        <p style="margin:0 0 12px;font-size:13.5px;color:var(--text-secondary);">
          قام مستخدم آخر بتحديث هذا السجل على الخادم قبل إتمام حفظ تعديلك. اختر النسخة المطلوب اعتمادها:
        </p>
        <div class="conflict-compare-grid">
          <div class="conflict-card server">
            <div class="conflict-card-title">النسخة المحفوظة على الخادم (النسخة ${c.remoteRow?.version || '—'})</div>
            <div class="conflict-card-meta">${esc(summarize(remoteDeserialized))}</div>
          </div>
          <div class="conflict-card local">
            <div class="conflict-card-title">تعديلك المحلي المعلق</div>
            <div class="conflict-card-meta">${esc(summarize(localItem || c.payload?.data))}</div>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="cf-use-server" class="btn btn-primary">اعتماد نسخة الخادم (موصى به)</button>
        <button type="button" id="cf-force-local" class="btn btn-outline">حفظ تعديلي فوق نسخة الخادم</button>
      `
    });

    modal.querySelector('#cf-use-server').onclick = () => {
      if (c.remoteRow) applyRemoteRowToState(c.table, c.remoteRow, false);
      conflicts.shift();
      writeQueue(readQueue().filter((q) => !(q.table === c.table && q.id === c.id)));
      closeModal();
      emitSyncStatus();
      RE.bus.emit('cloud:remote_change', { table: c.table, eventType: 'UPDATE', id: c.id });
      toast('تم اعتماد أحدث نسخة من الخادم', 'success');
      if (conflicts.length) setTimeout(openConflictModal, 150);
    };

    modal.querySelector('#cf-force-local').onclick = async () => {
      const freshVer = c.remoteRow?.version || null;
      const queue = readQueue().map((q) => {
        if (q.table === c.table && q.id === c.id) {
          return { ...q, inConflict: false, expectedVersion: freshVer, forceUpsert: !freshVer };
        }
        return q;
      });
      conflicts.shift();
      writeQueue(queue);
      closeModal();
      await flushQueueNow();
      toast('تم فرض حفظ التعديل المحلي ومزامنته مع الخادم', 'success');
      if (conflicts.length) setTimeout(openConflictModal, 150);
    };
  }

  async function openSyncStatusModal() {
    if (!RE.ui?.openModal) return;
    const { esc, toast, closeModal } = RE.ui;
    const q = readQueue();
    const mq = readMediaQueue();

    let logsHtml = '<div style="font-size:12.5px;color:var(--text-muted);">جاري تحميل سجل التدقيق...</div>';
    if (ready && client && activeProfile) {
      try {
        const { data } = await client
          .from('audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(12);
        if (Array.isArray(data) && data.length) {
          logsHtml = data.map((l) => `
            <div class="pf-changelog-item" style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
              <div>
                <strong>${esc(l.actor_name || 'النظام')}</strong>
                <span style="color:var(--text-secondary);"> — ${esc(l.summary || l.action)}</span>
              </div>
              <span style="font-size:11px;color:var(--text-muted);white-space:nowrap;">${new Date(l.created_at).toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          `).join('');
        } else {
          logsHtml = '<div style="font-size:12.5px;color:var(--text-muted);">لا توجد سجلات تدقيق بعد</div>';
        }
      } catch (_) {
        logsHtml = '<div style="font-size:12.5px;color:var(--text-muted);">تعذر جلب سجلات التدقيق حالياً</div>';
      }
    }

    const statusText = syncMode === 'synced' ? 'متزامن ومؤكد من الخادم ✓'
      : syncMode === 'syncing' ? 'جاري المزامنة...'
      : syncMode === 'offline' ? 'غير متصل (العمل محفوظ في طابور الإرسال)'
      : syncMode === 'conflict' ? `يوجد تعارض تعديل (${conflicts.length})`
      : 'وضع محلي فقط';

    const modal = RE.ui.openModal({
      title: 'حالة المزامنة السحابية وسجل التدقيق',
      size: 'modal-md',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div class="card" style="background:var(--bg-surface-2);">
            <div class="card-body" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <div>
                <div style="font-weight:800;font-size:14.5px;">${esc(statusText)}</div>
                <div style="font-size:12.5px;color:var(--text-secondary);margin-top:3px;">
                  العمليات المعلقة: <strong>${q.length}</strong> • وسائط بانتظار الرفع: <strong>${mq.length}</strong>
                  ${lastSyncedAt ? ` • آخر تأكيد: <strong>${new Date(lastSyncedAt).toLocaleTimeString('ar-KW')}</strong>` : ''}
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${conflicts.length ? '<button type="button" id="sync-resolve-conflict-btn" class="btn btn-danger btn-sm">حل التعارض</button>' : ''}
                <button type="button" id="sync-now-btn" class="btn btn-primary btn-sm">مزامنة الآن</button>
              </div>
            </div>
          </div>

          <div>
            <h4 style="margin:0 0 8px;font-size:14px;font-weight:800;">آخر عمليات المزامنة والتدقيق (Audit Log)</h4>
            <div class="pf-changelog-list" style="max-height:260px;overflow-y:auto;">${logsHtml}</div>
          </div>
        </div>
      `,
      footerHtml: `<button type="button" id="sync-modal-close" class="btn btn-outline">إغلاق</button>`
    });

    modal.querySelector('#sync-modal-close').onclick = closeModal;
    const conflictBtn = modal.querySelector('#sync-resolve-conflict-btn');
    if (conflictBtn) {
      conflictBtn.onclick = () => {
        closeModal();
        openConflictModal();
      };
    }
    modal.querySelector('#sync-now-btn').onclick = async () => {
      await flushQueueNow();
      await pullFullState();
      RE.bus.emit('cloud:remote_change', { table: 'manual_refresh', eventType: 'SYNC' });
      toast('تمت المزامنة وتحديث البيانات من الخادم', 'success');
      closeModal();
    };
  }

  RE.cloud = {
    isReady() {
      return ready;
    },

    isAuthenticated() {
      return Boolean(ready && activeProfile);
    },

    getActiveProfile() {
      return activeProfile;
    },

    getStatus() {
      return {
        ready,
        mode: syncMode,
        pendingCount: readQueue().length,
        mediaPendingCount: readMediaQueue().length,
        conflictsCount: conflicts.length,
        lastSyncedAt
      };
    },

    getLocalPrefs,
    setLocalPrefs,

    getRemoteMediaUrl(id) {
      return remoteMediaUrls.get(id) || '';
    },

    registerRemoteMediaMap(mediaMap) {
      if (!mediaMap || typeof mediaMap !== 'object') return;
      Object.entries(mediaMap).forEach(([id, url]) => {
        if (id && url) remoteMediaUrls.set(id, url);
      });
    },

    async init() {
      if (!global.supabase || typeof global.supabase.createClient !== 'function') {
        console.warn('[RE.cloud] Supabase JS library unavailable; continuing in local mode');
        emitSyncStatus('local');
        return false;
      }

      try {
        const res = await fetch('/api/config', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.configured && data.supabaseUrl && data.supabasePublishableKey) {
            config = data;
          }
        }
      } catch (_) {}

      if (!config && (global.location.hostname === 'localhost' || global.location.hostname === '127.0.0.1' || global.location.protocol === 'file:')) {
        config = FALLBACK_CONFIG;
      }

      if (!config || !config.supabaseUrl || !config.supabasePublishableKey) {
        emitSyncStatus('local');
        return false;
      }

      client = global.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 're_sb_auth_v1'
        }
      });
      ready = true;

      if (!flushTimer) {
        global.addEventListener('online', () => {
          emitSyncStatus();
          flushQueueNow();
        });
        global.addEventListener('offline', () => emitSyncStatus('offline'));
        flushTimer = global.setInterval(() => {
          if (ready && activeProfile && global.navigator?.onLine !== false && (readQueue().length || readMediaQueue().length)) {
            flushQueueNow();
          }
        }, 20000);
      }

      try {
        const { data } = await client.auth.getSession();
        const session = data?.session || null;
        if (session && session.user) {
          const ok = await this.hydrateAuthenticatedSession(session.user);
          if (!ok) {
            await client.auth.signOut();
            activeProfile = null;
          }
        }
      } catch (err) {
        console.warn('[RE.cloud] Session restore warning:', err.message);
      }

      emitSyncStatus();
      return true;
    },

    async hydrateAuthenticatedSession(authUser) {
      if (!client || !authUser?.id) return false;
      const { data: prof, error } = await client
        .from('staff_profiles')
        .select('*')
        .eq('auth_user_id', authUser.id)
        .maybeSingle();

      if (error || !prof || prof.active === false) {
        return false;
      }

      activeProfile = deserializeRow('staff_profiles', prof);
      const state = RE.storage.getState();
      state.activeUserId = activeProfile.id;

      try {
        await reconcileAndMigrateLocalData();
      } catch (err) {
        console.warn('[RE.cloud] Pull warning (may be offline):', err.message);
        rebuildSnapshots(state);
      }

      subscribeRealtime();
      await flushQueueNow();
      emitSyncStatus();
      return true;
    },

    async signInWithPassword(identifier, password, rememberMe = true) {
      if (!ready || !client) {
        return { ok: false, error: 'الخدمة السحابية غير مهيأة على هذا الرابط' };
      }

      const id = String(identifier || '').trim().toLowerCase();
      let email = id.includes('@') ? id : '';

      try {
        const resolveRes = await fetch('/api/auth-resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: id })
        });
        if (resolveRes.ok) {
          const resolved = await resolveRes.json();
          if (resolved.found && resolved.active === false) {
            return { ok: false, error: 'هذا الحساب موقوف حالياً، يرجى مراجعة مدير النظام' };
          }
          if (resolved.found && resolved.email) {
            email = resolved.email;
          } else if (!id.includes('@')) {
            return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
          }
        }
      } catch (err) {
        if (!email) {
          return { ok: false, error: 'تعذر التحقق من الخادم، يرجى استخدام البريد الإلكتروني أو المحاولة عند عودة الاتصال' };
        }
      }

      if (!email) {
        return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
      }

      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data?.user) {
        return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
      }

      const ok = await this.hydrateAuthenticatedSession(data.user);
      if (!ok) {
        await client.auth.signOut();
        return { ok: false, error: 'حسابك موقوف أو غير مسجل في قائمة الموظفين' };
      }

      setLocalPrefs({ rememberMe: Boolean(rememberMe) });
      RE.bus.emit('auth:changed', activeProfile);
      return { ok: true, user: activeProfile };
    },

    async signOut() {
      unsubscribeRealtime();
      activeProfile = null;
      if (client) {
        try { await client.auth.signOut(); } catch (_) {}
      }
      emitSyncStatus('local');
    },

    async adminUserAction(payload) {
      if (!ready || !client) {
        return { ok: false, error: 'الربط السحابي غير متصل' };
      }
      const { data } = await client.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        return { ok: false, error: 'انتهت جلسة الدخول، يرجى إعادة تسجيل الدخول' };
      }
      const res = await fetch('/api/admin-users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: out.error || 'تعذر تنفيذ العملية على الخادم' };
      }
      await pullFullState();
      return { ok: true, ...out };
    },

    async integrationsAction(payload) {
      if (!ready || !client) {
        return { ok: false, reason: 'offline', error: 'الربط السحابي غير متصل' };
      }
      try {
        const { data } = await client.auth.getSession();
        const token = data?.session?.access_token;
        if (!token) {
          return { ok: false, reason: 'unauthenticated', error: 'انتهت جلسة الدخول، يرجى إعادة تسجيل الدخول' };
        }
        const res = await fetch('/api/integrations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload || {})
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            httpStatus: res.status,
            error: out.error || out.message || `تعذر تنفيذ العملية (${res.status})`,
            ...out
          };
        }
        return out;
      } catch (err) {
        return {
          ok: false,
          reason: 'network_error',
          error: err?.message || 'تعذر الاتصال بخادم التكاملات'
        };
      }
    },

    async fetchPartnerPortal(token) {
      try {
        const res = await fetch(`/api/partner-portal?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          return { ok: false, status: res.status, error: err.error || 'الرابط غير صالح' };
        }
        const data = await res.json();
        return { ok: true, data };
      } catch (_) {
        return { ok: false, status: 0, error: 'تعذر الاتصال بالخادم' };
      }
    },

    async submitPartnerPortalResponse(payload) {
      const res = await fetch('/api/partner-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: out.error || 'تعذر حفظ الرد' };
      }
      return { ok: true, ...out };
    },

    uploadMediaToCloud: uploadMediaRecord,

    async deleteMediaFromCloud(id) {
      if (!ready || !client || !activeProfile || !id) return;
      remoteMediaUrls.delete(id);
      writeMediaQueue(readMediaQueue().filter((x) => x.id !== id));
      try {
        const { data: row } = await client.from('media_assets').select('storage_path').eq('id', id).maybeSingle();
        if (row?.storage_path) {
          await client.storage.from(BUCKET_NAME).remove([row.storage_path]);
        }
        await client.from('media_assets').delete().eq('id', id);
      } catch (_) {}
    },

    allocateServerCode,
    allocateServerContractCode,
    allocateServerTxCode,
    queueAndSyncCommit,
    flushQueueNow,
    pullFullState,
    openSyncStatusModal,
    openConflictModal
  };
})(window);
