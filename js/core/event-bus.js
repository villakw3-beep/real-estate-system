(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  const listeners = new Map();

  RE.bus = {
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(handler);
      return () => this.off(event, handler);
    },
    off(event, handler) {
      if (listeners.has(event)) listeners.get(event).delete(handler);
    },
    emit(event, payload) {
      if (listeners.has(event)) {
        listeners.get(event).forEach((fn) => {
          try {
            fn(payload);
          } catch (err) {
            console.error('[EventBus Error]', event, err);
          }
        });
      }
      if (listeners.has('*')) {
        listeners.get('*').forEach((fn) => {
          try {
            fn({ event, payload });
          } catch (err) {
            console.error('[EventBus Wildcard Error]', event, err);
          }
        });
      }
    }
  };
})(window);
