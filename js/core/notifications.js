(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  function pushNotification({ type, title, message, linkRoute, linkParam, severity = 'info', dedupeKey = null }) {
    const state = RE.storage.getState();
    state.notifications = state.notifications || [];

    if (dedupeKey && state.notifications.some((n) => n.dedupeKey === dedupeKey)) {
      return null;
    }

    const item = {
      id: RE.storage.uid('notif'),
      type,
      title,
      message,
      severity,
      linkRoute: linkRoute || 'notifications',
      linkParam: linkParam || null,
      dedupeKey,
      read: false,
      createdAt: new Date().toISOString()
    };

    state.notifications.unshift(item);
    if (state.notifications.length > 200) {
      state.notifications = state.notifications.slice(0, 200);
    }
    RE.storage.commit();
    RE.bus.emit('notifications:changed', item);
    return item;
  }

  function checkExpiringListings() {
    const state = RE.storage.getState();
    const daysWarn = Number(state.settings?.expiryWarningDays || 14);
    const now = Date.now();

    (state.properties || []).forEach((prop) => {
      if (!prop.expiryDate || prop.status === 'sold' || prop.status === 'rented' || prop.status === 'expired') return;
      const exp = new Date(prop.expiryDate).getTime();
      if (Number.isNaN(exp)) return;
      const diffDays = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
      if (diffDays <= daysWarn && diffDays >= -2) {
        const label = diffDays <= 0 ? 'اليوم/انتهى' : `خلال ${diffDays} يوم`;
        pushNotification({
          type: 'property_expiring',
          title: `اقتراب انتهاء عرض عقار (${prop.code})`,
          message: `عرض العقار [${prop.code}] ${prop.typeLabel} في ${prop.area} ينتهي ${label}.`,
          severity: 'warning',
          linkRoute: 'properties',
          linkParam: prop.id,
          dedupeKey: `exp_${prop.id}_${prop.expiryDate}`
        });
      }
    });
  }

  function checkUpcomingViewings() {
    const state = RE.storage.getState();
    const todayIso = new Date().toISOString().slice(0, 10);
    (state.viewings || []).forEach((v) => {
      if (!v || v.status !== 'scheduled' || !v.viewingDate) return;
      if (String(v.viewingDate).slice(0, 10) === todayIso) {
        const prop = (state.properties || []).find((p) => p.id === v.propertyId);
        pushNotification({
          type: 'viewing_today',
          title: `موعد معاينة اليوم (${v.viewingTime || 'غير محدد'})`,
          message: `معاينة للعميل ${v.clientName || 'عميل'}${prop ? ` — العقار [${prop.code}] ${prop.area}` : ''}.`,
          severity: 'info',
          linkRoute: 'viewings',
          linkParam: v.id,
          dedupeKey: `vw_${v.id}_${todayIso}`
        });
      }
    });
  }

  RE.notifications = {
    push: pushNotification,
    checkExpiringListings,
    checkUpcomingViewings,
    markRead(id) {
      const state = RE.storage.getState();
      const target = (state.notifications || []).find((n) => n.id === id);
      if (target && !target.read) {
        target.read = true;
        RE.storage.commit();
        RE.bus.emit('notifications:changed');
      }
    },
    markAllRead() {
      const state = RE.storage.getState();
      (state.notifications || []).forEach((n) => { n.read = true; });
      RE.storage.commit();
      RE.bus.emit('notifications:changed');
    },
    getUnreadCount() {
      return (RE.storage.getState().notifications || []).filter((n) => !n.read).length;
    },
    initListeners() {
      RE.bus.on('property:created', (prop) => {
        if (prop.isDraft) return;
        pushNotification({
          type: 'property_created',
          title: `تم إضافة عقار جديد (${prop.code})`,
          message: `${prop.typeLabel} في ${prop.area} - ${prop.governorate} (${RE.formatOfferPrice(prop)})`,
          severity: 'success',
          linkRoute: 'properties',
          linkParam: prop.id
        });
        // Check reverse matches with active client requests
        if (RE.isPropertyAvailable(prop)) {
          const matches = RE.matching.findMatchesForProperty(prop);
          if (matches.length > 0) {
            const top = matches[0];
            pushNotification({
              type: 'match_found',
              title: `تطابق جديد بنسبة ${top.score}%`,
              message: `العقار الجديد [${prop.code}] يطابق طلب العميل (${top.request.clientName}) بنسبة ${top.score}%.`,
              severity: 'info',
              linkRoute: 'matching',
              linkParam: top.request.id
            });
          }
        }
        checkExpiringListings();
      });

      RE.bus.on('property:updated', (prop) => {
        if (prop.isDraft) return;
        pushNotification({
          type: 'property_updated',
          title: `تعديل بيانات عقار (${prop.code})`,
          message: `تم تحديث بيانات العقار [${prop.code}] (${prop.typeLabel} - ${prop.area}).`,
          severity: 'info',
          linkRoute: 'properties',
          linkParam: prop.id
        });
        checkExpiringListings();
      });

      RE.bus.on('request:created', (req) => {
        pushNotification({
          type: 'request_created',
          title: `طلب عميل جديد: ${req.clientName}`,
          message: `مطلوب ${req.typeLabel || 'عقار'} في ${req.area || req.governorate || 'مناطق متعددة'}.`,
          severity: 'success',
          linkRoute: 'requests',
          linkParam: req.id
        });
        const res = RE.matching.findMatchesForRequest(req);
        if (res.exactMatches.length > 0 || res.nearMatches.length > 0) {
          pushNotification({
            type: 'match_found',
            title: `تم إيجاد ${res.exactMatches.length + res.nearMatches.length} تطابق لطلب ${req.clientName}`,
            message: `${res.exactMatches.length} تطابق مباشر و ${res.nearMatches.length} قريب من المواصفات.`,
            severity: 'info',
            linkRoute: 'matching',
            linkParam: req.id
          });
        }
      });

      RE.bus.on('partner:responded', ({ shareLink, partner, property, statusLabel }) => {
        pushNotification({
          type: 'partner_response',
          title: `رد مكتب متعاون: ${partner ? partner.officeName : 'مكتب شريك'}`,
          message: `سجّل المكتب حالة "${statusLabel}" على العقار [${property ? property.code : ''}].`,
          severity: 'warning',
          linkRoute: 'partners',
          linkParam: shareLink.id
        });
      });

      RE.bus.on('contract:created', (contract) => {
        if (!contract || contract.status === 'draft') return;
        const cur = RE.storage.getState().settings?.currency || 'د.ك';
        const dealLabel = contract.dealType === 'rent' ? 'إيجار' : 'بيع';
        pushNotification({
          type: 'contract_created',
          title: `تم إبرام عقد ${dealLabel} (${contract.code})`,
          message: `${contract.propertyTitle || 'صفقة عقارية'} — قيمة الصفقة ${Number(contract.dealAmount || 0).toLocaleString()} ${cur} (عمولة: ${Number(contract.grossCommission || 0).toLocaleString()} ${cur}).`,
          severity: 'success',
          linkRoute: 'contracts',
          linkParam: contract.id
        });
      });
    }
  };
})(window);
