(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  RE.numbering = {
    getTypeConfig(typeId) {
      const types = RE.storage.getState().propertyTypes || RE.DEFAULT_PROPERTY_TYPES;
      return types.find((t) => t.id === typeId) || RE.DEFAULT_PROPERTY_TYPES.find((t) => t.id === typeId) || types[0];
    },

    formatCode(prefix, num) {
      return `${String(prefix).toUpperCase()}-${String(num).padStart(4, '0')}`;
    },

    isPrefixTaken(prefix, excludeTypeId = null) {
      const clean = String(prefix || '').trim().toUpperCase();
      if (!clean || clean === 'DRAFT' || clean === 'CN') return true;
      const state = RE.storage.getState();
      const types = state.propertyTypes || [];
      if (types.some((t) => t.id !== excludeTypeId && String(t.prefix || '').trim().toUpperCase() === clean)) {
        return true;
      }
      if (state.codeCounters && Object.prototype.hasOwnProperty.call(state.codeCounters, clean)) {
        return !types.some((t) => t.id === excludeTypeId && String(t.prefix || '').trim().toUpperCase() === clean);
      }
      if ((state.properties || []).some((p) => p.typeId !== excludeTypeId && !p.isDraft && String(p.code || '').toUpperCase().startsWith(`${clean}-`))) {
        return true;
      }
      return false;
    },

    isCodeTaken(code, excludePropertyId = null) {
      const normalized = String(code || '').trim().toUpperCase();
      if (!normalized || normalized.startsWith('DRAFT-')) return false;
      const props = RE.storage.getState().properties || [];
      return props.some((p) => p.id !== excludePropertyId && !p.isDraft && String(p.code || '').trim().toUpperCase() === normalized);
    },

    previewNextCode(typeId) {
      const state = RE.storage.getState();
      const typeCfg = this.getTypeConfig(typeId);
      const prefix = (typeCfg && typeCfg.prefix ? typeCfg.prefix : 'P').toUpperCase();
      let counter = (state.codeCounters && state.codeCounters[prefix]) || 0;

      // Scan existing non-draft properties with same prefix to ensure never colliding
      (state.properties || []).forEach((p) => {
        if (p.isDraft) return;
        const m = String(p.code || '').toUpperCase().match(new RegExp(`^${prefix}-(\\d+)$`));
        if (m) {
          const val = parseInt(m[1], 10);
          if (val > counter) counter = val;
        }
      });

      let nextNum = counter + 1;
      let candidate = this.formatCode(prefix, nextNum);
      while (this.isCodeTaken(candidate)) {
        nextNum += 1;
        candidate = this.formatCode(prefix, nextNum);
      }
      return { code: candidate, prefix, number: nextNum };
    },

    allocateNextCode(typeId) {
      const state = RE.storage.getState();
      const { code, prefix, number } = this.previewNextCode(typeId);
      state.codeCounters = state.codeCounters || {};
      state.codeCounters[prefix] = number;
      RE.storage.commit();
      return code;
    },

    isContractCodeTaken(code, excludeContractId = null) {
      const normalized = String(code || '').trim().toUpperCase();
      if (!normalized || normalized.startsWith('DRAFT-')) return false;
      const contracts = RE.storage.getState().contracts || [];
      return contracts.some((c) => c.id !== excludeContractId && c.status !== 'draft' && String(c.code || '').trim().toUpperCase() === normalized);
    },

    previewNextContractCode(prefix = 'CN') {
      const state = RE.storage.getState();
      const cleanPrefix = String(prefix || 'CN').trim().toUpperCase() || 'CN';
      let counter = (state.codeCounters && state.codeCounters[cleanPrefix]) || 0;

      (state.contracts || []).forEach((c) => {
        if (!c || c.status === 'draft') return;
        const m = String(c.code || '').toUpperCase().match(new RegExp(`^${cleanPrefix}-(\\d+)$`));
        if (m) {
          const val = parseInt(m[1], 10);
          if (val > counter) counter = val;
        }
      });

      let nextNum = counter + 1;
      let candidate = this.formatCode(cleanPrefix, nextNum);
      while (this.isContractCodeTaken(candidate)) {
        nextNum += 1;
        candidate = this.formatCode(cleanPrefix, nextNum);
      }
      return { code: candidate, prefix: cleanPrefix, number: nextNum };
    },

    allocateNextContractCode(prefix = 'CN') {
      const state = RE.storage.getState();
      const { code, prefix: cleanPrefix, number } = this.previewNextContractCode(prefix);
      state.codeCounters = state.codeCounters || {};
      state.codeCounters[cleanPrefix] = number;
      RE.storage.commit();
      return code;
    },

    allocateNextTxCode(prefix = 'TX') {
      const state = RE.storage.getState();
      const cleanPrefix = String(prefix || 'TX').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TX';
      let counter = Number(state.codeCounters?.[cleanPrefix]) || 0;
      (state.accountingTransactions || []).forEach((tx) => {
        const m = String(tx.code || '').match(new RegExp(`^${cleanPrefix}-(\\d+)$`, 'i'));
        if (m) counter = Math.max(counter, parseInt(m[1], 10));
      });
      const nextNum = counter + 1;
      state.codeCounters = state.codeCounters || {};
      state.codeCounters[cleanPrefix] = nextNum;
      RE.storage.commit();
      return this.formatCode(cleanPrefix, nextNum);
    }
  };
})(window);
