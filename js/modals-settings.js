/* =========================================================
 * Modals (Settings) - 上课时间编辑、多学制与寒暑假校历管理、外观背景与数据备份
 * ========================================================= */
(function (global) {
  'use strict';

  const CE = global.CalendarEngine;

  function esc(str) {
    return global.ScheduleRenderer.escapeHtml(str);
  }

  /* =========================================================
   * 1. 编辑上课时间表弹窗
   * ========================================================= */
  function openBellScheduleModal() {
    const Store = global.ScheduleStore;
    const Modals = global.ScheduleModals;
    let draft = JSON.parse(JSON.stringify(Store.state.bellSchedule));

    function render() {
      const rowsHtml = draft
        .map(function (p, idx) {
          return (
            '<div class="bell-row" data-bell-idx="' + idx + '">' +
              '<div style="font-weight:800;font-size:13px;color:var(--brand-dark);">第 ' + (idx + 1) + ' 节</div>' +
              '<input type="time" class="form-input" data-bell-field="start" value="' + esc(p.start) + '" />' +
              '<input type="time" class="form-input" data-bell-field="end" value="' + esc(p.end) + '" />' +
              '<select class="form-select" data-bell-field="section">' +
                '<option value="morning"' + (p.section === 'morning' ? ' selected' : '') + '>上午</option>' +
                '<option value="afternoon"' + (p.section === 'afternoon' ? ' selected' : '') + '>下午</option>' +
                '<option value="evening"' + (p.section === 'evening' ? ' selected' : '') + '>晚上</option>' +
              '</select>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del-bell="' + idx + '" title="删除此节"' +
                (draft.length <= 1 ? ' disabled' : '') + '>✕</button>' +
            '</div>'
          );
        })
        .join('');

      const html =
        '<div class="modal-header">' +
          '<div class="modal-title-wrap">' +
            '<h3 class="modal-title">编辑每日上课时间表</h3>' +
            '<div class="modal-subtitle">自由调整每节课起止时间、增删节次与上午/下午/晚上分区（默认预置上海中医药大学12节作息）</div>' +
          '</div>' +
          '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
        '</div>' +

        '<div class="modal-body">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
            '<span style="font-size:12.5px;color:var(--text-secondary);font-weight:600;">当前共 ' + draft.length + ' 节课</span>' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" id="btn-bell-reset-shutcm" class="btn btn-secondary btn-sm">恢复上中医12节标准作息</button>' +
              '<button type="button" id="btn-bell-add" class="btn btn-primary btn-sm">+ 新增一节课</button>' +
            '</div>' +
          '</div>' +

          '<div class="item-list" id="bell-rows-list">' +
            '<div style="display:grid;grid-template-columns:76px 1fr 1fr 105px 36px;gap:8px;padding:0 10px;font-size:11.5px;font-weight:700;color:var(--text-muted);">' +
              '<span>节次</span><span>上课时间</span><span>下课时间</span><span>所属时段</span><span></span>' +
            '</div>' +
            rowsHtml +
          '</div>' +
        '</div>' +

        '<div class="modal-footer">' +
          '<span style="font-size:12px;color:var(--text-muted);">修改后课表左侧时间轴与排课提示将实时同步</span>' +
          '<div class="modal-footer-right">' +
            '<button type="button" class="btn btn-secondary" data-cancel-modal>取消</button>' +
            '<button type="button" id="btn-bell-save" class="btn btn-primary">保存上课时间</button>' +
          '</div>' +
        '</div>';

      Modals.openModal(html, 'modal-lg');
      const container = document.getElementById('modal-container');

      function syncDraft() {
        container.querySelectorAll('.bell-row').forEach(function (row) {
          const idx = parseInt(row.getAttribute('data-bell-idx'), 10);
          draft[idx].start = row.querySelector('[data-bell-field="start"]').value || '08:00';
          draft[idx].end = row.querySelector('[data-bell-field="end"]').value || '08:40';
          draft[idx].section = row.querySelector('[data-bell-field="section"]').value || 'morning';
        });
      }

      container.querySelector('#btn-bell-add').addEventListener('click', function () {
        syncDraft();
        const last = draft[draft.length - 1];
        draft.push({
          period: draft.length + 1,
          start: last ? last.end : '20:30',
          end: '21:10',
          section: 'evening'
        });
        render();
      });

      container.querySelector('#btn-bell-reset-shutcm').addEventListener('click', function () {
        draft = global.SCHEDULE_PRESETS.createShutcmBellSchedule();
        render();
        Modals.showToast('已载入上海中医药大学 12 节标准作息表（点击保存生效）');
      });

      container.querySelectorAll('[data-del-bell]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (draft.length <= 1) return;
          syncDraft();
          const idx = parseInt(btn.getAttribute('data-del-bell'), 10);
          draft.splice(idx, 1);
          render();
        });
      });

      container.querySelector('#btn-bell-save').addEventListener('click', function () {
        syncDraft();
        Store.saveBellSchedule(draft);
        Modals.closeModal();
        Modals.showToast('已更新每日上课时间表');
      });
    }

    render();
  }

  /* =========================================================
   * 2. 学制与校历管理弹窗（支持任意学期数、无缝衔接与学期内寒暑假穿插）
   * ========================================================= */
  function openAcademicSystemModal() {
    const Store = global.ScheduleStore;
    const Modals = global.ScheduleModals;

    let selectedYearId = Store.getActiveYear().id;
    let yearDraft = JSON.parse(JSON.stringify(Store.getActiveYear()));

    function buildCalendarPreviewHtml(draft) {
      const cal = CE.generateAcademicYearCalendar(draft);
      return cal.semesters
        .map(function (semCal) {
          const pills = semCal.calendarWeeks
            .map(function (wk) {
              if (wk.type === 'break') {
                return (
                  '<span class="mini-week-pill is-break" title="' + esc(wk.startDate + ' ~ ' + wk.endDate) + '">' +
                    '❄ ' + esc(wk.breakName) + wk.breakWeekIndex + ' (' + esc(wk.shortRangeLabel) + ')' +
                  '</span>'
                );
              }
              return (
                '<span class="mini-week-pill" title="' + esc(wk.startDate + ' ~ ' + wk.endDate) + '">' +
                  '第' + wk.weekNumber + '周 (' + esc(wk.shortRangeLabel) + ')' +
                '</span>'
              );
            })
            .join('');

          return (
            '<div class="sem-preview-block">' +
              '<div class="sem-preview-head">' +
                '<span>' + esc(semCal.name) + '（第 ' + semCal.minWeekNumber + ' - ' + semCal.maxWeekNumber + ' 周，共 ' + semCal.totalWeeks + ' 教学周' +
                  (semCal.breakWeeksCount > 0 ? ' + ' + semCal.breakWeeksCount + ' 周假期' : '') + '）</span>' +
                '<span style="font-size:12px;color:var(--brand-dark);font-weight:700;">' +
                  esc(semCal.effectiveStartDate + ' ~ ' + semCal.effectiveEndDate) +
                '</span>' +
              '</div>' +
              '<div class="sem-preview-weeks">' + pills + '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    function render() {
      const allYears = Store.state.academicYears;
      const previewCal = CE.generateAcademicYearCalendar(yearDraft);

      const yearTabsHtml = allYears
        .map(function (y) {
          const active = y.id === selectedYearId ? ' active' : '';
          return '<button type="button" class="semester-tab' + active + '" data-select-year="' + esc(y.id) + '">' + esc(y.name) + '</button>';
        })
        .join('');

      const semestersHtml = yearDraft.semesters
        .map(function (sem, sIdx) {
          const semPreview = previewCal.semesters[sIdx];
          const computedStart = semPreview ? semPreview.effectiveStartDate : sem.startDate;
          const computedEnd = semPreview ? semPreview.effectiveEndDate : '';
          const breaks = sem.breaks || [];

          const breaksHtml = breaks.length
            ? breaks
                .map(function (b, bIdx) {
                  return (
                    '<div class="break-item-row" data-break-row="' + sIdx + '-' + bIdx + '">' +
                      '<div class="form-field">' +
                        '<label class="form-label">假期名称</label>' +
                        '<input type="text" class="form-input" data-brk-field="name" value="' + esc(b.name) + '" placeholder="如：寒假 / 暑假" />' +
                      '</div>' +
                      '<div class="form-field">' +
                        '<label class="form-label">放假开始日期</label>' +
                        '<input type="date" class="form-input" data-brk-field="startDate" value="' + esc(b.startDate) + '" />' +
                      '</div>' +
                      '<div class="form-field">' +
                        '<label class="form-label">放假结束日期</label>' +
                        '<input type="date" class="form-input" data-brk-field="endDate" value="' + esc(b.endDate) + '" />' +
                      '</div>' +
                      '<button type="button" class="btn btn-danger btn-sm" data-del-break="' + sIdx + '-' + bIdx + '" style="height:38px;">删除</button>' +
                    '</div>'
                  );
                })
                .join('')
            : '<div style="font-size:12px;color:var(--text-muted);padding:4px 2px;">本学期暂无穿插假期（如寒假穿插在学期中间，请点击右侧「+ 添加学期内假期」）</div>';

          return (
            '<div class="sem-editor-card" data-sem-idx="' + sIdx + '">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
                '<div style="display:flex;align-items:center;gap:8px;">' +
                  '<span class="slot-badge">第 ' + (sIdx + 1) + ' 个学期</span>' +
                  '<span style="font-size:12px;color:var(--text-muted);">推算日期：' + esc(computedStart + ' 至 ' + computedEnd) + '</span>' +
                '</div>' +
                (yearDraft.semesters.length > 1
                  ? '<button type="button" class="btn btn-danger btn-sm" data-del-sem="' + sIdx + '">移除此学期</button>'
                  : '') +
              '</div>' +

              '<div class="form-grid-3">' +
                '<div class="form-field">' +
                  '<label class="form-label">学期名称</label>' +
                  '<input type="text" class="form-input" data-sem-field="name" value="' + esc(sem.name) + '" placeholder="如：第一学期" />' +
                '</div>' +
                '<div class="form-field">' +
                  '<label class="form-label">教学周数（不含寒暑假）</label>' +
                  '<input type="number" min="1" max="52" class="form-input" data-sem-field="totalWeeks" value="' + sem.totalWeeks + '" />' +
                '</div>' +
                '<div class="form-field">' +
                  '<label class="form-label">开学日期（自动对齐所在周一）</label>' +
                  '<input type="date" class="form-input" data-sem-field="startDate" value="' + esc(sem.chainAfterPrev && sIdx > 0 ? computedStart : sem.startDate) + '"' +
                    (sem.chainAfterPrev && sIdx > 0 ? ' disabled title="已开启紧接上一学期自动开始"' : '') + ' />' +
                '</div>' +
              '</div>' +

              (sIdx > 0
                ? '<label class="toggle-row" style="padding:7px 10px;background:#f8fafc;">' +
                    '<span style="font-size:12.5px;">🔗 紧接上一学期结束立即开始（不间隔长假，自动衔接下一周一）</span>' +
                    '<input type="checkbox" data-sem-field="chainAfterPrev"' + (sem.chainAfterPrev ? ' checked' : '') + ' />' +
                  '</label>'
                : '') +

              '<div style="display:flex;flex-direction:column;gap:8px;padding-top:4px;border-top:1px dashed var(--border-light);">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;">' +
                  '<span style="font-size:12.5px;font-weight:700;color:#0369a1;">❄ 学期内穿插寒暑假 / 假期（放假期间自动暂停教学周次，返校后顺延衔接）</span>' +
                  '<button type="button" class="btn btn-secondary btn-sm" data-add-break="' + sIdx + '">+ 添加学期内假期</button>' +
                '</div>' +
                breaksHtml +
              '</div>' +
            '</div>'
          );
        })
        .join('');

      const html =
        '<div class="modal-header">' +
          '<div class="modal-title-wrap">' +
            '<h3 class="modal-title">学制与校历管理</h3>' +
            '<div class="modal-subtitle">自由适配两学期、三学期、四学期等任意学制，原生支持“学期内穿插寒暑假”与“跨学期连续周次”</div>' +
          '</div>' +
          '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
        '</div>' +

        '<div class="modal-body">' +
          '<!-- 学年切换与模板新建 -->' +
          '<div class="form-section">' +
            '<div class="form-section-head">' +
              '<div class="form-section-title">选择或新建学年</div>' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                '<button type="button" class="btn btn-secondary btn-sm" data-new-preset="shutcm_2026">+ 新建三学期制(含寒假)</button>' +
                '<button type="button" class="btn btn-secondary btn-sm" data-new-preset="two_semester">+ 新建两学期制</button>' +
                '<button type="button" class="btn btn-secondary btn-sm" data-new-preset="quarter">+ 新建四学期制</button>' +
              '</div>' +
            '</div>' +
            '<div class="semester-tabs" style="align-self:flex-start;">' + yearTabsHtml + '</div>' +
            '<div class="form-grid-2" style="margin-top:4px;">' +
              '<div class="form-field">' +
                '<label class="form-label" for="ay-name">学年名称</label>' +
                '<input id="ay-name" type="text" class="form-input" value="' + esc(yearDraft.name) + '" />' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="ay-numbering">周次编号方式</label>' +
                '<select id="ay-numbering" class="form-select">' +
                  '<option value="continuous"' + (yearDraft.weekNumbering !== 'reset' ? ' selected' : '') + '>学年连续编号（如 1-15、16-30、31-40周）</option>' +
                  '<option value="reset"' + (yearDraft.weekNumbering === 'reset' ? ' selected' : '') + '>每学期独立重置（均从第 1 周起计）</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<!-- 各学期配置 -->' +
          '<div class="form-section">' +
            '<div class="form-section-head">' +
              '<div class="form-section-title">学期设置（当前共 ' + yearDraft.semesters.length + ' 个学期）</div>' +
              '<button type="button" id="btn-add-semester" class="btn btn-primary btn-sm">+ 添加一个学期</button>' +
            '</div>' +
            semestersHtml +
          '</div>' +

          '<!-- 实时全年校历周次预览 -->' +
          '<div class="form-section">' +
            '<div class="form-section-title">📅 全年校历周次实时预览（自动核对每一周准确日期与寒暑假断点）</div>' +
            '<div id="calendar-live-preview" class="calendar-preview-strip">' +
              buildCalendarPreviewHtml(yearDraft) +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="modal-footer">' +
          (allYears.length > 1
            ? '<button type="button" id="btn-del-year" class="btn btn-danger btn-sm">删除此学年</button>'
            : '<span></span>') +
          '<div class="modal-footer-right">' +
            '<button type="button" class="btn btn-secondary" data-cancel-modal>取消</button>' +
            '<button type="button" id="btn-save-academic" class="btn btn-primary">保存并应用此学年</button>' +
          '</div>' +
        '</div>';

      Modals.openModal(html, 'modal-lg');
      const container = document.getElementById('modal-container');

      function syncDraftFromDom() {
        yearDraft.name = container.querySelector('#ay-name').value.trim() || '未命名学年';
        yearDraft.weekNumbering = container.querySelector('#ay-numbering').value;

        container.querySelectorAll('.sem-editor-card').forEach(function (card) {
          const sIdx = parseInt(card.getAttribute('data-sem-idx'), 10);
          const sem = yearDraft.semesters[sIdx];
          if (!sem) return;
          sem.name = card.querySelector('[data-sem-field="name"]').value.trim() || ('第' + (sIdx + 1) + '学期');
          sem.totalWeeks = Math.max(1, Math.min(52, parseInt(card.querySelector('[data-sem-field="totalWeeks"]').value, 10) || 15));
          const chainBox = card.querySelector('[data-sem-field="chainAfterPrev"]');
          sem.chainAfterPrev = chainBox ? chainBox.checked : false;
          const sdInput = card.querySelector('[data-sem-field="startDate"]');
          if (sdInput && !sdInput.disabled && sdInput.value) {
            sem.startDate = sdInput.value;
          }

          (sem.breaks || []).forEach(function (b, bIdx) {
            const bRow = card.querySelector('[data-break-row="' + sIdx + '-' + bIdx + '"]');
            if (!bRow) return;
            b.name = bRow.querySelector('[data-brk-field="name"]').value.trim() || '假期';
            b.startDate = bRow.querySelector('[data-brk-field="startDate"]').value || b.startDate;
            b.endDate = bRow.querySelector('[data-brk-field="endDate"]').value || b.endDate;
            b.pauseWeekNumber = true;
          });
        });
      }

      function refreshPreview() {
        syncDraftFromDom();
        const previewBox = container.querySelector('#calendar-live-preview');
        if (previewBox) previewBox.innerHTML = buildCalendarPreviewHtml(yearDraft);
      }

      // 切换已有学年
      container.querySelectorAll('[data-select-year]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const yId = btn.getAttribute('data-select-year');
          const found = Store.state.academicYears.find(function (y) { return y.id === yId; });
          if (found) {
            selectedYearId = found.id;
            yearDraft = JSON.parse(JSON.stringify(found));
            render();
          }
        });
      });

      // 新建模板学年
      container.querySelectorAll('[data-new-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const presetKey = btn.getAttribute('data-new-preset');
          const created = global.SCHEDULE_PRESETS.createAcademicYearPreset(presetKey);
          created.id = global.SCHEDULE_PRESETS.uid('ay');
          created.semesters.forEach(function (s) {
            s.id = global.SCHEDULE_PRESETS.uid('sem');
            (s.breaks || []).forEach(function (b) { b.id = global.SCHEDULE_PRESETS.uid('brk'); });
          });
          Store.saveAcademicYear(created);
          selectedYearId = created.id;
          yearDraft = JSON.parse(JSON.stringify(created));
          Modals.showToast('已创建新学年模板，可自由微调后保存');
          render();
        });
      });

      // 实时刷新预览
      container.querySelector('#ay-numbering').addEventListener('change', render);
      container.querySelectorAll('.sem-editor-card input').forEach(function (inp) {
        if (inp.type === 'checkbox') {
          inp.addEventListener('change', function () {
            syncDraftFromDom();
            render();
          });
        } else {
          inp.addEventListener('change', function () {
            syncDraftFromDom();
            render();
          });
          inp.addEventListener('input', refreshPreview);
        }
      });

      // 添加学期
      container.querySelector('#btn-add-semester').addEventListener('click', function () {
        syncDraftFromDom();
        const n = yearDraft.semesters.length + 1;
        yearDraft.semesters.push({
          id: global.SCHEDULE_PRESETS.uid('sem'),
          name: '第' + n + '学期',
          startDate: CE.formatYMD(CE.getTodayLocal()),
          totalWeeks: 12,
          chainAfterPrev: true,
          breaks: []
        });
        render();
      });

      // 删除学期
      container.querySelectorAll('[data-del-sem]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (yearDraft.semesters.length <= 1) return;
          syncDraftFromDom();
          const sIdx = parseInt(btn.getAttribute('data-del-sem'), 10);
          if (confirm('移除「' + yearDraft.semesters[sIdx].name + '」？')) {
            yearDraft.semesters.splice(sIdx, 1);
            render();
          }
        });
      });

      // 添加学期内穿插假期
      container.querySelectorAll('[data-add-break]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          syncDraftFromDom();
          const sIdx = parseInt(btn.getAttribute('data-add-break'), 10);
          const sem = yearDraft.semesters[sIdx];
          const semCal = CE.generateAcademicYearCalendar(yearDraft).semesters[sIdx];
          const midWeekIdx = Math.min(2, Math.max(0, semCal.calendarWeeks.length - 1));
          const refDate = semCal.calendarWeeks[midWeekIdx]
            ? CE.parseYMD(semCal.calendarWeeks[midWeekIdx].startDate)
            : CE.getTodayLocal();
          sem.breaks = sem.breaks || [];
          sem.breaks.push({
            id: global.SCHEDULE_PRESETS.uid('brk'),
            name: '寒假',
            startDate: CE.formatYMD(refDate),
            endDate: CE.formatYMD(CE.addDays(refDate, 27)), // 默认4周（周一至周日）
            pauseWeekNumber: true
          });
          render();
        });
      });

      // 删除假期
      container.querySelectorAll('[data-del-break]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          syncDraftFromDom();
          const parts = btn.getAttribute('data-del-break').split('-').map(Number);
          yearDraft.semesters[parts[0]].breaks.splice(parts[1], 1);
          render();
        });
      });

      // 删除学年
      const delYearBtn = container.querySelector('#btn-del-year');
      if (delYearBtn) {
        delYearBtn.addEventListener('click', function () {
          if (confirm('确定删除学年「' + yearDraft.name + '」及其包含的排课数据吗？')) {
            Store.deleteAcademicYear(yearDraft.id);
            Modals.closeModal();
            Modals.showToast('已删除学年');
          }
        });
      }

      // 保存并切换至该学年
      container.querySelector('#btn-save-academic').addEventListener('click', function () {
        syncDraftFromDom();
        // 校验假期起止
        for (let i = 0; i < yearDraft.semesters.length; i++) {
          const sem = yearDraft.semesters[i];
          for (let j = 0; j < (sem.breaks || []).length; j++) {
            const b = sem.breaks[j];
            if (b.startDate > b.endDate) {
              Modals.showToast('「' + sem.name + '」的假期「' + b.name + '」开始日期不能晚于结束日期');
              return;
            }
          }
        }
        Store.saveAcademicYear(yearDraft);
        const keepSem = yearDraft.semesters.some(function (s) { return s.id === Store.state.activeSemesterId; });
        Store.setActiveSemester(
          yearDraft.id,
          keepSem ? Store.state.activeSemesterId : yearDraft.semesters[0].id
        );
        Modals.closeModal();
        Modals.showToast('学制与校历配置已保存并应用');
      });
    }

    render();
  }

  /* =========================================================
   * 3. 界面外观优化、自定义本地背景图与数据备份弹窗
   * ========================================================= */
  function openAppearanceModal() {
    const Store = global.ScheduleStore;
    const Modals = global.ScheduleModals;

    function render() {
      const ap = Store.state.appearance;
      const hasImg = Boolean(Store.bgImageDataUrl);

      const html =
        '<div class="modal-header">' +
          '<div class="modal-title-wrap">' +
            '<h3 class="modal-title">界面外观、自定义背景与数据备份</h3>' +
            '<div class="modal-subtitle">导入本地图片作为课表背景，拖动滑块可实时预览通透毛玻璃效果</div>' +
          '</div>' +
          '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
        '</div>' +

        '<div class="modal-body">' +
          '<!-- 自定义本地背景图片 -->' +
          '<div class="form-section">' +
            '<div class="form-section-title">🖼️ 自定义课表背景图</div>' +
            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
              '<label class="btn btn-primary btn-sm" style="cursor:pointer;">' +
                '📂 选择本地图片' +
                '<input id="bg-file-input" type="file" accept="image/*" style="display:none;" />' +
              '</label>' +
              (hasImg
                ? '<button type="button" id="btn-bg-toggle" class="btn btn-secondary btn-sm">' +
                    (ap.bgImageEnabled ? '暂时隐藏背景' : '启用已选背景') +
                  '</button>' +
                  '<button type="button" id="btn-bg-clear" class="btn btn-danger btn-sm">移除背景图片</button>'
                : '<span style="font-size:12px;color:var(--text-muted);">支持 JPG / PNG / WebP，自动保存在本地浏览器，下次打开依然保留</span>') +
            '</div>' +

            '<div class="form-field">' +
              '<label class="form-label">背景图片透明度（越大越清晰，建议 20% - 45% 保证文字易读）</label>' +
              '<div class="range-row">' +
                '<input id="range-bg-opacity" type="range" min="0.05" max="1" step="0.01" value="' + ap.bgOpacity + '" />' +
                '<span id="val-bg-opacity" class="range-val">' + Math.round(ap.bgOpacity * 100) + '%</span>' +
              '</div>' +
            '</div>' +

            '<div class="form-field">' +
              '<label class="form-label">背景柔和模糊度（0px 为原图清晰显示）</label>' +
              '<div class="range-row">' +
                '<input id="range-bg-blur" type="range" min="0" max="20" step="1" value="' + (ap.bgBlur || 0) + '" />' +
                '<span id="val-bg-blur" class="range-val">' + (ap.bgBlur || 0) + 'px</span>' +
              '</div>' +
            '</div>' +

            '<div class="form-field">' +
              '<label class="form-label">课程卡片不透明度</label>' +
              '<div class="range-row">' +
                '<input id="range-card-opacity" type="range" min="0.55" max="1" step="0.01" value="' + ap.cardOpacity + '" />' +
                '<span id="val-card-opacity" class="range-val">' + Math.round(ap.cardOpacity * 100) + '%</span>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<!-- 显示与标注偏好 -->' +
          '<div class="form-section">' +
            '<div class="form-section-title">✨ 课表显示标注选项</div>' +
            '<div class="form-grid-2">' +
              '<label class="toggle-row"><span>显示周六 / 周日</span><input type="checkbox" id="opt-weekend"' + (ap.showWeekend !== false ? ' checked' : '') + ' /></label>' +
              '<label class="toggle-row"><span>时间轴显示起止钟点</span><input type="checkbox" id="opt-time"' + (ap.showTimeInGrid !== false ? ' checked' : '') + ' /></label>' +
              '<label class="toggle-row"><span>课程卡片显示上课地点</span><input type="checkbox" id="opt-loc"' + (ap.showLocation !== false ? ' checked' : '') + ' /></label>' +
              '<label class="toggle-row"><span>课程卡片显示授课老师</span><input type="checkbox" id="opt-tea"' + (ap.showTeacher !== false ? ' checked' : '') + ' /></label>' +
            '</div>' +
          '</div>' +

          '<!-- 本地数据备份与恢复 -->' +
          '<div class="form-section">' +
            '<div class="form-section-title">💾 课表数据备份与迁移</div>' +
            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
              '<button type="button" id="btn-export-json" class="btn btn-secondary btn-sm">⬇ 导出课表备份 (.json)</button>' +
              '<label class="btn btn-secondary btn-sm" style="cursor:pointer;">' +
                '⬆ 导入备份文件' +
                '<input id="import-json-input" type="file" accept=".json,application/json" style="display:none;" />' +
              '</label>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="modal-footer">' +
          '<span style="font-size:12px;color:var(--text-muted);">所有设置均即时自动保存</span>' +
          '<div class="modal-footer-right">' +
            '<button type="button" class="btn btn-primary" data-cancel-modal>完成</button>' +
          '</div>' +
        '</div>';

      Modals.openModal(html);
      const container = document.getElementById('modal-container');

      // 上传本地背景图片
      container.querySelector('#bg-file-input').addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        global.ScheduleStorage.readAndOptimizeImageFile(file)
          .then(function (dataUrl) {
            return Store.setBackgroundImage(dataUrl);
          })
          .then(function () {
            Modals.showToast('背景图片已应用并保存');
            render();
          })
          .catch(function (err) {
            Modals.showToast('图片加载失败：' + err.message);
          });
      });

      const toggleBgBtn = container.querySelector('#btn-bg-toggle');
      if (toggleBgBtn) {
        toggleBgBtn.addEventListener('click', function () {
          Store.updateAppearance({ bgImageEnabled: !Store.state.appearance.bgImageEnabled });
          render();
        });
      }

      const clearBgBtn = container.querySelector('#btn-bg-clear');
      if (clearBgBtn) {
        clearBgBtn.addEventListener('click', function () {
          Store.setBackgroundImage(null).then(function () {
            Modals.showToast('已恢复默认清爽背景');
            render();
          });
        });
      }

      // 实时滑块预览
      container.querySelector('#range-bg-opacity').addEventListener('input', function (e) {
        const v = parseFloat(e.target.value);
        container.querySelector('#val-bg-opacity').textContent = Math.round(v * 100) + '%';
        Store.updateAppearance({ bgOpacity: v });
      });

      container.querySelector('#range-bg-blur').addEventListener('input', function (e) {
        const v = parseInt(e.target.value, 10);
        container.querySelector('#val-bg-blur').textContent = v + 'px';
        Store.updateAppearance({ bgBlur: v });
      });

      container.querySelector('#range-card-opacity').addEventListener('input', function (e) {
        const v = parseFloat(e.target.value);
        container.querySelector('#val-card-opacity').textContent = Math.round(v * 100) + '%';
        Store.updateAppearance({ cardOpacity: v });
      });

      // 开关项
      container.querySelector('#opt-weekend').addEventListener('change', function (e) {
        Store.updateAppearance({ showWeekend: e.target.checked });
      });
      container.querySelector('#opt-time').addEventListener('change', function (e) {
        Store.updateAppearance({ showTimeInGrid: e.target.checked });
      });
      container.querySelector('#opt-loc').addEventListener('change', function (e) {
        Store.updateAppearance({ showLocation: e.target.checked });
      });
      container.querySelector('#opt-tea').addEventListener('change', function (e) {
        Store.updateAppearance({ showTeacher: e.target.checked });
      });

      // 导出 JSON
      container.querySelector('#btn-export-json').addEventListener('click', function () {
        const json = Store.exportJSON();
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '清历课表备份_' + CE.formatYMD(CE.getTodayLocal()) + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        Modals.showToast('已导出课表 JSON 备份文件');
      });

      // 导入 JSON
      container.querySelector('#import-json-input').addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (ev) {
          try {
            Store.importJSON(ev.target.result);
            Modals.closeModal();
            Modals.showToast('课表备份导入成功！');
          } catch (err) {
            Modals.showToast('导入失败：' + err.message);
          }
        };
        reader.readAsText(file, 'utf-8');
      });
    }

    render();
  }

  /* =========================================================
   * 4. PWA 安装到手机桌面指引 / 一键安装弹窗
   * ========================================================= */
  function openPwaInstallModal() {
    const Modals = global.ScheduleModals;
    const deferredPrompt = global.__pwaInstallPrompt || null;
    const isStandalone =
      (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
      global.navigator.standalone === true;

    const statusBanner = isStandalone
      ? '<div class="conflict-box" style="background:#ecfdf5;border-color:#10b981;color:#065f46;">✅ 当前已处于桌面独立 App 模式，断网也可离线正常查看与编辑课表！</div>'
      : deferredPrompt
      ? '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;background:#ecfdf5;border:1.5px solid #10b981;border-radius:12px;">' +
          '<div><div style="font-weight:800;color:#065f46;font-size:14px;">当前浏览器支持一键安装</div>' +
          '<div style="font-size:12px;color:#047857;margin-top:2px;">点击右侧按钮即可添加到手机主屏幕，像原生 App 一样离线使用</div></div>' +
          '<button type="button" id="btn-trigger-pwa-install" class="btn btn-primary btn-sm">立即安装</button>' +
        '</div>'
      : '';

    const html =
      '<div class="modal-header">' +
        '<div class="modal-title-wrap">' +
          '<h3 class="modal-title">📲 安装「清历课表」到手机桌面</h3>' +
          '<div class="modal-subtitle">支持 iPhone 与安卓手机，安装后全屏无地址栏、断网可秒开</div>' +
        '</div>' +
        '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
      '</div>' +
      '<div class="modal-body">' +
        statusBanner +
        '<div class="form-section">' +
          '<div class="form-section-title">🍎 iPhone（Safari 浏览器）</div>' +
          '<div style="font-size:13px;line-height:1.7;color:var(--text-secondary);">' +
            '1. 用手机自带 <strong>Safari</strong> 浏览器打开本课表网址<br/>' +
            '2. 点击屏幕底部中间的 <strong>「分享」</strong> 按钮（向上箭头图标）<br/>' +
            '3. 向上滑动菜单，选择 <strong>「添加到主屏幕」</strong> → 点右上角「添加」即可' +
          '</div>' +
        '</div>' +
        '<div class="form-section">' +
          '<div class="form-section-title">🤖 安卓手机（Chrome / Edge / 夸克 / 手机自带浏览器）</div>' +
          '<div style="font-size:13px;line-height:1.7;color:var(--text-secondary);">' +
            '1. 用手机浏览器打开本课表网址<br/>' +
            '2. 点击右上角或底部的 <strong>「菜单 ⋮ / ≡」</strong><br/>' +
            '3. 选择 <strong>「安装应用」</strong> 或 <strong>「添加到主屏幕」</strong> 即可生成桌面图标' +
          '</div>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);line-height:1.6;">' +
          '💡 <strong>电脑与手机同步课表</strong>：在电脑端「外观背景」导出 <code>.json</code> 备份文件，发到手机后在同一位置点「导入备份文件」即可一秒同步整学期排课与校历！' +
        '</div>' +
      '</div>' +
      '<div class="modal-footer">' +
        '<div class="modal-footer-right"><button type="button" class="btn btn-primary" data-cancel-modal>知道了</button></div>' +
      '</div>';

    Modals.openModal(html, 'modal-sm');
    const installBtn = document.getElementById('btn-trigger-pwa-install');
    if (installBtn && deferredPrompt) {
      installBtn.addEventListener('click', function () {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () {
          global.__pwaInstallPrompt = null;
          Modals.closeModal();
        });
      });
    }
  }

  global.ScheduleSettingsModals = {
    openBellScheduleModal: openBellScheduleModal,
    openAcademicSystemModal: openAcademicSystemModal,
    openAppearanceModal: openAppearanceModal,
    openPwaInstallModal: openPwaInstallModal
  };
})(window);
