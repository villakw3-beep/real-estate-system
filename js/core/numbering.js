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
      if (!clean || clean === 'DRAFT') return true;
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
    }
  };
})(window);
