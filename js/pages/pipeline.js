(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});
  RE.pages = RE.pages || {};

  RE.pages.pipeline = {
    title: 'مسار الصفقات التفاعلي (Pipeline)',
    subtitle: 'تتبع طلبات العملاء عبر مراحل البيع من الطلب وحتى إبرام العقد بالسحب والإفلات',
    render(container) {
      const state = RE.storage.getState();
      const { esc, formatPrice, icon, toast } = RE.ui;
      const stages = RE.PIPELINE_STAGES || [];
      const canEdit = RE.auth.can('requests.create');
      let searchQ = '';

      function moveRequestStage(reqId, nextStage) {
        const req = (state.requests || []).find((r) => r.id === reqId);
        if (!req || req.pipelineStage === nextStage) return;
        req.pipelineStage = nextStage;
        req.updatedAt = new Date().toISOString();
        RE.storage.commit();
        const stLabel = stages.find((s) => s.id === nextStage)?.label || nextStage;
        toast(`تم نقل طلب «${req.clientName}» إلى مرحلة: ${stLabel}`, 'success');
        paint();
      }

      function paint() {
        const q = searchQ.trim().toLowerCase();
        const requests = (state.requests || []).filter((r) => {
          if (!q) return true;
          return `${r.clientName} ${r.phone} ${r.area} ${r.typeLabel} ${r.notes || ''}`.toLowerCase().includes(q);
        });
        const viewings = state.viewings || [];
        const contracts = state.contracts || [];

        container.innerHTML = `
          <div class="toolbar">
            <div class="toolbar-filters">
              <input id="pipe-search" class="input" type="search" placeholder="بحث في مسار الصفقات بالعميل أو المنطقة..." value="${esc(searchQ)}" style="min-width:250px;" />
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" id="pipe-go-viewings" class="btn btn-outline btn-sm">${icon('calendar')} جدول المعاينات</button>
              ${canEdit ? `<button type="button" id="pipe-add-req" class="btn btn-primary btn-sm">+ طلب عميل جديد</button>` : ''}
            </div>
          </div>

          <div class="kanban-board" style="display:grid;grid-template-columns:repeat(${stages.length}, minmax(245px, 1fr));gap:14px;overflow-x:auto;padding-bottom:10px;align-items:start;">
            ${stages.map((st, stageIdx) => {
              const items = requests.filter((r) => {
                const eff = r.pipelineStage || (contracts.some((c) => c.requestId === r.id && c.status !== 'cancelled') ? 'contracted' : 'new');
                return eff === st.id;
              });
              return `
                <div class="kanban-col card" data-drop-stage="${esc(st.id)}" style="min-height:420px;display:flex;flex-direction:column;">
                  <div class="card-header" style="border-top:3.5px solid ${st.color};padding:12px 14px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;">
                      <strong style="font-size:13.5px;">${esc(st.label)}</strong>
                      <span class="badge badge-neutral">${items.length}</span>
                    </div>
                  </div>
                  <div class="card-body" style="padding:10px;display:flex;flex-direction:column;gap:10px;flex:1;">
                    ${!items.length ? `
                      <div style="text-align:center;color:var(--text-muted);font-size:12px;padding:24px 10px;border:1.5px dashed var(--border-color);border-radius:10px;">
                        اسحب بطاقة عميل إلى هنا
                      </div>
                    ` : items.map((r) => {
                      const matches = RE.matching.findMatchesForRequest(r);
                      const matchCnt = matches.exactMatches.length + matches.nearMatches.length;
                      const vwCnt = viewings.filter((v) => v.requestId === r.id).length;
                      const prevStage = stageIdx > 0 ? stages[stageIdx - 1].id : '';
                      const nextStage = stageIdx < stages.length - 1 ? stages[stageIdx + 1].id : '';
                      return `
                        <div class="kanban-card" draggable="${canEdit ? 'true' : 'false'}" data-req-id="${esc(r.id)}" style="background:var(--bg-surface-2);border:1px solid var(--border-color);border-radius:10px;padding:11px;display:flex;flex-direction:column;gap:7px;cursor:${canEdit ? 'grab' : 'default'};">
                          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                            <strong style="font-size:13.5px;">${esc(r.clientName)}</strong>
                            <span class="badge badge-info" style="font-size:10.5px;">${esc(r.typeLabel || 'أي نوع')}</span>
                          </div>
                          <div style="font-size:12px;color:var(--text-secondary);">
                            📍 ${esc(r.area || r.governorate || 'مرن')}
                            ${r.maxPrice ? ` • حتى <strong>${formatPrice(r.maxPrice)}</strong>` : ''}
                          </div>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:11px;">
                            <span class="badge ${matchCnt ? 'badge-success' : 'badge-neutral'}">🎯 ${matchCnt} مطابق</span>
                            ${vwCnt ? `<span class="badge badge-warning">📅 ${vwCnt} معاينة</span>` : ''}
                          </div>
                          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
                            <button type="button" class="btn btn-outline btn-sm" style="padding:3px 7px;font-size:11px;" data-pipe-match="${esc(r.id)}">المطابقة</button>
                            <button type="button" class="btn btn-outline btn-sm" style="padding:3px 7px;font-size:11px;" data-pipe-vw="${esc(r.id)}">+ معاينة</button>
                            ${RE.auth.can('contracts.manage') ? `<button type="button" class="btn btn-accent btn-sm" style="padding:3px 7px;font-size:11px;" data-pipe-cnt="${esc(r.id)}">عقد</button>` : ''}
                          </div>
                          ${canEdit ? `
                            <div style="display:flex;justify-content:space-between;gap:6px;border-top:1px solid var(--border-color);padding-top:6px;margin-top:2px;">
                              ${prevStage ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:11px;" data-move-req="${esc(r.id)}" data-target-stage="${esc(prevStage)}">→ السابق</button>` : '<span></span>'}
                              ${nextStage ? `<button type="button" class="btn btn-primary btn-sm" style="padding:2px 8px;font-size:11px;" data-move-req="${esc(r.id)}" data-target-stage="${esc(nextStage)}">التالي ←</button>` : '<span></span>'}
                            </div>
                          ` : ''}
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;

        const sIn = container.querySelector('#pipe-search');
        sIn.oninput = (e) => {
          searchQ = e.target.value;
          paint();
          const f = container.querySelector('#pipe-search');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
        container.querySelector('#pipe-go-viewings').onclick = () => RE.router.go('viewings');
        const addBtn = container.querySelector('#pipe-add-req');
        if (addBtn) addBtn.onclick = () => RE.router.go('request-form');

        container.querySelectorAll('[data-pipe-match]').forEach((b) => {
          b.onclick = () => RE.router.go('matching', { requestId: b.dataset.pipeMatch });
        });
        container.querySelectorAll('[data-pipe-vw]').forEach((b) => {
          b.onclick = () => {
            const r = state.requests.find((x) => x.id === b.dataset.pipeVw);
            RE.router.go('viewings', {
              newViewing: true,
              prefill: r ? { requestId: r.id, clientName: r.clientName, clientPhone: r.whatsapp || r.phone } : {}
            });
          };
        });
        container.querySelectorAll('[data-pipe-cnt]').forEach((b) => {
          b.onclick = () => RE.router.go('contracts', { requestId: b.dataset.pipeCnt });
        });
        container.querySelectorAll('[data-move-req]').forEach((b) => {
          b.onclick = () => moveRequestStage(b.dataset.moveReq, b.dataset.targetStage);
        });

        // HTML5 Drag & Drop support
        if (canEdit) {
          let draggedId = '';
          container.querySelectorAll('.kanban-card').forEach((card) => {
            card.addEventListener('dragstart', () => {
              draggedId = card.dataset.reqId;
              card.style.opacity = '0.55';
            });
            card.addEventListener('dragend', () => {
              card.style.opacity = '1';
              draggedId = '';
            });
          });
          container.querySelectorAll('[data-drop-stage]').forEach((col) => {
            col.addEventListener('dragover', (e) => {
              e.preventDefault();
              col.style.outline = '2px dashed var(--brand-primary)';
            });
            col.addEventListener('dragleave', () => {
              col.style.outline = 'none';
            });
            col.addEventListener('drop', (e) => {
              e.preventDefault();
              col.style.outline = 'none';
              if (draggedId) moveRequestStage(draggedId, col.dataset.dropStage);
            });
          });
        }
      }

      paint();
    }
  };
})(window);
