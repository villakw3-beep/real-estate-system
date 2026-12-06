(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  let selectedPropId = '';
  let lastCopy = { text: '', mode: '' };

  function xmlEsc(v) {
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function portalRecord(p, settings) {
    return {
      reference: p.code,
      purpose: p.purpose === 'rent' ? 'rent' : 'sale',
      type: p.typeLabel,
      governorate: p.governorate || '',
      area: p.area || '',
      block: p.block || '',
      size_m2: Number(p.size || p.specs?.unitArea || 0) || null,
      price_kwd: RE.getValidOfferPrice(p) || null,
      price_text: RE.formatOfferPrice(p),
      status: p.status,
      position: p.sitePosition || '',
      latitude: p.lat || null,
      longitude: p.lng || null,
      description: p.marketingCopy || p.notes || '',
      contact_phone: settings.phone || '',
      company: settings.companyName || '',
      updated_at: p.updatedAt || p.createdAt || ''
    };
  }

  function buildPortalXml(records) {
    const items = records.map((r) => `  <listing>\n${Object.entries(r).map(([k, v]) => `    <${k}>${xmlEsc(v ?? '')}</${k}>`).join('\n')}\n  </listing>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<listings generated="${new Date().toISOString()}" count="${records.length}">\n${items}\n</listings>\n`;
  }

  function download(content, fileName, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function buildSocialCaption(p, baseText, settings) {
    const tags = ['#عقارات_الكويت', `#${String(p.area || 'الكويت').replace(/\s+/g, '_')}`, `#${String(p.typeLabel || 'عقار').replace(/\s+/g, '_')}`, p.purpose === 'rent' ? '#للإيجار' : '#للبيع', '#Kuwait_RealEstate'];
    return `${baseText.trim()}\n\n📞 ${settings.phone || ''}\n🔖 كود العقار: ${p.code}\n\n${tags.join(' ')}`;
  }

  RE.pages.campaigns = {
    title: 'البث والتسويق',
    subtitle: 'حملات واتساب الجماعية للعملاء المطابقين والمكاتب المتعاونة، ونصوص التواصل الاجتماعي، وتصدير البوابات العقارية',
    render(container) {
      const { esc, icon, toast, formatPrice } = RE.ui;
      if (!RE.auth.can('partners.manage')) {
        container.innerHTML = `<div class="card empty-state">${icon('shield')}<h3>صلاحية مقيدة</h3><p>حملات البث متاحة لمن يملك صلاحية إدارة الشركاء والتسويق.</p></div>`;
        return;
      }
      const state = RE.storage.getState();
      const settings = state.settings || {};
      const available = (state.properties || []).filter((p) => RE.isPropertyAvailable(p));
      if (!selectedPropId || !available.some((p) => p.id === selectedPropId)) selectedPropId = available[0]?.id || '';
      let audienceChecked = new Set();
      let sending = false;
      let cancelSend = false;

      function getAudience(prop) {
        if (!prop) return [];
        const list = [];
        (RE.matching.findMatchesForProperty(prop) || []).forEach((m) => {
          const r = m.request;
          const phone = r.whatsapp || r.phone;
          if (phone) list.push({ key: `req:${r.id}`, kind: 'client', name: r.clientName, phone, score: m.score });
        });
        (state.partners || []).forEach((pt) => {
          const phone = pt.whatsapp || pt.phone;
          if (phone) list.push({ key: `prt:${pt.id}`, kind: 'partner', name: `${pt.officeName}${pt.managerName ? ` (${pt.managerName})` : ''}`, phone });
        });
        return list;
      }

      function personalize(text, aud) {
        const greet = aud.kind === 'client' ? `السلام عليكم أستاذ/ة ${aud.name}،` : `السلام عليكم ${aud.name}، عرض تعاون من ${settings.companyName || ''}:`;
        return `${greet}\n${text}`;
      }

      function paint() {
        const prop = available.find((p) => p.id === selectedPropId);
        const audience = getAudience(prop);
        if (!audienceChecked.size) audience.forEach((a) => audienceChecked.add(a.key));
        const cloud = RE.adapters.isWhatsAppCloudActive?.();
        const msgText = lastCopy.text && lastCopy.propId === selectedPropId ? lastCopy.text : '';

        container.innerHTML = `
          ${!available.length ? `<div class="card empty-state">${icon('megaphone')}<h3>لا توجد عقارات متاحة للتسويق</h3><p>أضف عقارات بحالة «متاح» أو «قيد التفاوض» أولاً.</p></div>` : `
          <div class="grid grid-2" style="align-items:start;">
            <div class="card">
              <div class="card-header"><h3 class="card-title">${icon('sparkles')} 1. العقار ونص الحملة</h3></div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:10px;">
                <select id="cmp-prop" class="select">
                  ${available.map((p) => `<option value="${esc(p.id)}" ${p.id === selectedPropId ? 'selected' : ''}>[${esc(p.code)}] ${esc(p.typeLabel)} — ${esc(p.area || '')} • ${esc(RE.formatOfferPrice(p))}</option>`).join('')}
                </select>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" id="cmp-gen" class="btn btn-primary btn-sm">✨ توليد نص تسويقي (Gemini / ذكي)</button>
                  ${lastCopy.mode && lastCopy.propId === selectedPropId ? `<span class="badge ${lastCopy.mode === 'gemini_live' ? 'badge-success' : 'badge-info'}">${lastCopy.mode === 'gemini_live' ? 'Gemini AI' : 'قالب ذكي محلي'}</span>` : ''}
                </div>
                <textarea id="cmp-text" class="textarea" style="min-height:170px;" placeholder="اضغط «توليد» أو اكتب نص العرض...">${esc(msgText)}</textarea>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" id="cmp-copy-social" class="btn btn-outline btn-sm">📋 نسخ منشور إنستغرام / X مع الهاشتاقات</button>
                  <button type="button" id="cmp-copy-plain" class="btn btn-outline btn-sm">نسخ النص فقط</button>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <h3 class="card-title">${icon('users')} 2. الجمهور (${audience.length})</h3>
                <span class="badge ${cloud ? 'badge-success' : 'badge-warning'}">${cloud ? 'WhatsApp Cloud API مفعّل' : 'وضع wa.me (روابط متتالية)'}</span>
              </div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:8px;">
                ${audience.length ? `
                  <label style="font-size:12.5px;font-weight:700;display:inline-flex;gap:6px;align-items:center;"><input type="checkbox" id="cmp-all" ${audience.every((a) => audienceChecked.has(a.key)) ? 'checked' : ''} /> تحديد الكل</label>
                  <div style="max-height:300px;overflow:auto;display:flex;flex-direction:column;gap:5px;">
                    ${audience.map((a) => `
                      <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border:1px solid var(--border-color);border-radius:9px;font-size:13px;cursor:pointer;">
                        <span style="display:flex;gap:8px;align-items:center;"><input type="checkbox" class="cmp-aud" data-key="${esc(a.key)}" ${audienceChecked.has(a.key) ? 'checked' : ''} />
                          <span class="badge ${a.kind === 'client' ? 'badge-primary' : 'badge-neutral'}" style="font-size:10.5px;">${a.kind === 'client' ? `عميل ${a.score}%` : 'مكتب'}</span>
                          ${esc(a.name)}</span>
                        <span dir="ltr" style="color:var(--text-muted);font-size:12px;">${esc(a.phone)}</span>
                      </label>`).join('')}
                  </div>
                  <button type="button" id="cmp-send" class="btn btn-whatsapp">📣 إرسال الحملة إلى (${audience.filter((a) => audienceChecked.has(a.key)).length})</button>
                  <div id="cmp-progress"></div>
                ` : '<div style="font-size:13px;color:var(--text-muted);">لا يوجد عملاء مطابقون (≥65%) ولا مكاتب متعاونة لديها أرقام واتساب لهذا العقار.</div>'}
              </div>
            </div>
          </div>

          <div class="card" style="margin-top:16px;">
            <div class="card-header"><h3 class="card-title">${icon('upload')} 3. تصدير للبوابات العقارية</h3></div>
            <div class="card-body" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-outline btn-sm" data-export="json-one">JSON — العقار المحدد</button>
              <button type="button" class="btn btn-outline btn-sm" data-export="xml-one">XML — العقار المحدد</button>
              <button type="button" class="btn btn-primary btn-sm" data-export="json-all">JSON — كل المتاح (${available.length})</button>
              <button type="button" class="btn btn-primary btn-sm" data-export="xml-all">XML — كل المتاح (${available.length})</button>
              <span style="font-size:12px;color:var(--text-muted);">يتضمن: الكود، النوع، الموقع، المساحة، السعر، الإحداثيات والوصف التسويقي — بدون بيانات الملاك أو المصادر الداخلية.</span>
            </div>
          </div>
          ${prop && (prop.shareHistory || []).filter((h) => h.channel === 'campaign').length ? `
            <div class="card" style="margin-top:16px;"><div class="card-body" style="font-size:12.5px;">
              <strong>سجل حملات هذا العقار:</strong>
              ${(prop.shareHistory || []).filter((h) => h.channel === 'campaign').slice(0, 5).map((h) => `<div style="color:var(--text-secondary);">• ${esc(RE.ui.formatDate(h.at))} — ${esc(h.by)}: ${esc(h.targetSummary)}</div>`).join('')}
            </div></div>` : ''}
          `}
        `;
        if (!available.length) return;

        container.querySelector('#cmp-prop').onchange = (e) => {
          selectedPropId = e.target.value;
          audienceChecked = new Set();
          paint();
        };
        const textEl = container.querySelector('#cmp-text');
        textEl.oninput = () => { lastCopy = { ...lastCopy, text: textEl.value, propId: selectedPropId }; };

        container.querySelector('#cmp-gen').onclick = async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true; btn.textContent = '⏳ جاري التوليد...';
          try {
            const res = await RE.adapters.generatePropertyMarketingCopy(prop);
            const mapLink = RE.adapters.buildGoogleMapsUrl(prop);
            lastCopy = { text: `${res.text}\n\n🔖 كود: ${prop.code}${mapLink ? `\n📍 ${mapLink}` : ''}`, mode: res.mode, propId: selectedPropId };
            prop.marketingCopy = res.text;
            RE.storage.commit();
          } catch (err) {
            toast(`تعذر التوليد: ${err?.message || err}`, 'danger');
          }
          paint();
        };

        const copy = async (txt, okMsg) => {
          if (!txt.trim()) return toast('لا يوجد نص للنسخ', 'warning');
          try { await navigator.clipboard.writeText(txt); toast(okMsg, 'success'); } catch (_) { toast('تعذر النسخ التلقائي', 'warning'); }
        };
        container.querySelector('#cmp-copy-social').onclick = () => copy(buildSocialCaption(prop, textEl.value, settings), 'تم نسخ المنشور مع الهاشتاقات');
        container.querySelector('#cmp-copy-plain').onclick = () => copy(textEl.value, 'تم نسخ النص');

        const allCb = container.querySelector('#cmp-all');
        if (allCb) {
          allCb.onchange = () => {
            audienceChecked = new Set(allCb.checked ? audience.map((a) => a.key) : ['__none__']);
            paint();
          };
        }
        container.querySelectorAll('.cmp-aud').forEach((cb) => {
          cb.onchange = () => {
            audienceChecked.delete('__none__');
            if (cb.checked) audienceChecked.add(cb.dataset.key); else audienceChecked.delete(cb.dataset.key);
            if (!audienceChecked.size) audienceChecked.add('__none__');
            paint();
          };
        });

        const sendBtn = container.querySelector('#cmp-send');
        if (sendBtn) {
          sendBtn.onclick = async () => {
            if (sending) { cancelSend = true; return; }
            const text = textEl.value.trim();
            if (!text) return toast('اكتب نص الحملة أو ولّده أولاً', 'warning');
            const targets = audience.filter((a) => audienceChecked.has(a.key));
            if (!targets.length) return toast('اختر جهة واحدة على الأقل', 'warning');
            const prog = container.querySelector('#cmp-progress');

            if (cloud) {
              if (!global.confirm(`سيتم إرسال ${targets.length} رسالة عبر WhatsApp Cloud API. متابعة؟`)) return;
              sending = true; cancelSend = false;
              sendBtn.textContent = '⏹ إيقاف الإرسال';
              let ok = 0; let fail = 0;
              const rows = [];
              for (let i = 0; i < targets.length; i += 1) {
                if (cancelSend) break;
                const t = targets[i];
                let res;
                try {
                  res = await RE.adapters.sendWhatsAppMessage(t.phone, personalize(text, t), { silent: true, noFallbackOpen: true, forceCloudApi: true });
                } catch (err) { res = { ok: false, error: err?.message }; }
                if (res && res.ok) ok += 1; else fail += 1;
                rows.push(`<div style="font-size:12px;">${res && res.ok ? '✅' : '❌'} ${esc(t.name)} <span dir="ltr">${esc(t.phone)}</span>${res && !res.ok && res.error ? ` — ${esc(res.error)}` : ''}</div>`);
                prog.innerHTML = `<div class="bar-track" style="height:8px;margin:6px 0;"><div class="bar-fill" style="width:${Math.round(((i + 1) / targets.length) * 100)}%;"></div></div><div style="font-size:12.5px;font-weight:700;">تم: ${ok} • فشل: ${fail} • المتبقي: ${targets.length - i - 1}</div><div style="max-height:140px;overflow:auto;">${rows.join('')}</div>`;
                await new Promise((r) => setTimeout(r, 900));
              }
              sending = false;
              sendBtn.textContent = `📣 إرسال الحملة إلى (${targets.length})`;
              logCampaign(prop, `Cloud API: ${ok} ناجحة / ${fail} فاشلة من ${targets.length}`);
              toast(`انتهت الحملة: ${ok} رسالة ناجحة${fail ? `، ${fail} فاشلة` : ''}`, fail ? 'warning' : 'success');
            } else {
              // wa.me mode: browsers block multiple popups, so open one link per click
              let idx = 0;
              const renderStep = () => {
                const t = targets[idx];
                prog.innerHTML = t ? `
                  <div style="padding:10px;border:1px dashed var(--border-color);border-radius:10px;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span>${idx + 1}/${targets.length}: <strong>${esc(t.name)}</strong></span>
                    <span style="display:flex;gap:6px;"><button type="button" id="cmp-next" class="btn btn-whatsapp btn-sm">فتح واتساب ←</button><button type="button" id="cmp-skip" class="btn btn-ghost btn-sm">تخطي</button></span>
                  </div>` : '<div style="font-size:13px;font-weight:700;color:var(--status-success);">✓ تم المرور على جميع جهات الحملة</div>';
                if (!t) { logCampaign(prop, `wa.me: ${targets.length} جهة`); return; }
                prog.querySelector('#cmp-next').onclick = () => {
                  RE.adapters.sendWhatsAppMessage(t.phone, personalize(text, t), { forceWaMe: true });
                  idx += 1; renderStep();
                };
                prog.querySelector('#cmp-skip').onclick = () => { idx += 1; renderStep(); };
              };
              renderStep();
            }
          };
        }

        container.querySelectorAll('[data-export]').forEach((b) => {
          b.onclick = () => {
            const [fmt, scope] = b.dataset.export.split('-');
            const list = scope === 'one' ? [prop] : available;
            const records = list.map((p) => portalRecord(p, settings));
            const stamp = new Date().toISOString().slice(0, 10);
            const base = scope === 'one' ? `listing-${prop.code}` : `listings-${stamp}`;
            if (fmt === 'json') download(JSON.stringify({ generated: new Date().toISOString(), count: records.length, listings: records }, null, 2), `${base}.json`, 'application/json');
            else download(buildPortalXml(records), `${base}.xml`, 'application/xml');
            toast(`تم تصدير ${records.length} عقار بصيغة ${fmt.toUpperCase()}`, 'success');
          };
        });
      }

      function logCampaign(prop, summary) {
        prop.shareHistory = Array.isArray(prop.shareHistory) ? prop.shareHistory : [];
        prop.shareHistory.unshift({ id: RE.storage.uid('shlog'), at: new Date().toISOString(), by: RE.auth.getActiveUser()?.name || 'موظف', channel: 'campaign', targetSummary: summary });
        RE.storage.commit();
      }

      void formatPrice;
      paint();
    }
  };

  RE.campaignsExport = { portalRecord, buildPortalXml };
})(window);
