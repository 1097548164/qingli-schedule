/* =========================================================
 * Modals (Core) - 课程添加/编辑、单次课详情与独立覆写、考试管理、课程一览
 * ========================================================= */
(function (global) {
  'use strict';

  const CE = global.CalendarEngine;

  function esc(str) {
    return global.ScheduleRenderer.escapeHtml(str);
  }

  function showToast(msg) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(function () { el.remove(); }, 220);
    }, 2400);
  }

  function openModal(html, sizeClass) {
    const root = document.getElementById('modal-root');
    const container = document.getElementById('modal-container');
    container.className = 'modal-container' + (sizeClass ? ' ' + sizeClass : '');
    container.innerHTML = html;
    root.classList.remove('hidden');

    const closeBtn = container.querySelector('[data-close-modal]');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeModal);
    }
    container.querySelectorAll('[data-cancel-modal]').forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    const container = document.getElementById('modal-container');
    root.classList.add('hidden');
    container.innerHTML = '';
  }

  function getPeriodTimeRange(startP, endP) {
    const bell = global.ScheduleStore.state.bellSchedule;
    const p1 = bell[startP - 1];
    const p2 = bell[endP - 1];
    if (!p1 || !p2) return '';
    return p1.start + ' - ' + p2.end;
  }

  function buildPeriodOptions(selectedVal) {
    const bell = global.ScheduleStore.state.bellSchedule;
    return bell
      .map(function (p) {
        const sel = p.period === selectedVal ? ' selected' : '';
        return '<option value="' + p.period + '"' + sel + '>第 ' + p.period + ' 节（' + p.start + '-' + p.end + '）</option>';
      })
      .join('');
  }

  function buildWeekdayOptions(selectedDow) {
    return CE.WEEKDAY_LABELS.map(function (label, idx) {
      const dow = idx + 1;
      return '<option value="' + dow + '"' + (dow === selectedDow ? ' selected' : '') + '>' + label + '</option>';
    }).join('');
  }

  function buildWeekNumberOptions(semCal, selectedWeek) {
    return semCal.teachingWeeks
      .map(function (wk) {
        const sel = wk.weekNumber === selectedWeek ? ' selected' : '';
        return '<option value="' + wk.weekNumber + '"' + sel + '>第 ' + wk.weekNumber + ' 周（' + wk.shortRangeLabel + '）</option>';
      })
      .join('');
  }

  function buildColorPaletteHtml(colors, selectedColor, inputId) {
    const swatches = colors
      .map(function (c) {
        const sel = c.toLowerCase() === (selectedColor || '').toLowerCase() ? ' selected' : '';
        return '<button type="button" class="color-swatch' + sel + '" data-color="' + c + '" style="background:' + c + ';" title="' + c + '"></button>';
      })
      .join('');
    return (
      '<div class="color-palette" data-color-group="' + inputId + '">' +
        swatches +
        '<label class="custom-color-label" title="自定义任意颜色">' +
          '<input type="color" id="' + inputId + '" value="' + esc(selectedColor || colors[0]) + '" />' +
          '<span>自定义色</span>' +
        '</label>' +
      '</div>'
    );
  }

  function bindColorPalette(container, inputId) {
    const group = container.querySelector('[data-color-group="' + inputId + '"]');
    const colorInput = container.querySelector('#' + inputId);
    if (!group || !colorInput) return;

    group.querySelectorAll('.color-swatch').forEach(function (sw) {
      sw.addEventListener('click', function () {
        const val = sw.getAttribute('data-color');
        colorInput.value = val;
        group.querySelectorAll('.color-swatch').forEach(function (s) { s.classList.remove('selected'); });
        sw.classList.add('selected');
      });
    });

    colorInput.addEventListener('input', function () {
      const val = colorInput.value.toLowerCase();
      group.querySelectorAll('.color-swatch').forEach(function (s) {
        s.classList.toggle('selected', s.getAttribute('data-color').toLowerCase() === val);
      });
    });
  }

  /* =========================================================
   * 1. 添加 / 编辑课程弹窗
   * 严格布局：上半为课程信息（四个框：课程名称、授课老师、上课地点、备注栏 + 颜色）；
   *          下半为课程起止节次、持续周数与单双周选择（支持多时段）
   * ========================================================= */
  function openCourseModal(opts) {
    const options = opts || {};
    const Store = global.ScheduleStore;
    const semCal = Store.getActiveSemesterCalendar();
    const isEdit = Boolean(options.courseId);
    const existing = isEdit ? Store.getCourseById(options.courseId) : null;

    const maxPeriod = Store.state.bellSchedule.length || 12;
    const defaultStartP = Math.min(maxPeriod, options.startPeriod || 1);
    const defaultEndP = Math.min(maxPeriod, options.endPeriod || Math.min(maxPeriod, defaultStartP + 1));

    const courseDraft = existing
      ? JSON.parse(JSON.stringify(existing))
      : {
          id: null,
          semesterId: semCal.semesterId,
          name: '',
          teacher: '',
          location: '',
          note: '',
          color: global.SCHEDULE_PRESETS.COURSE_COLORS[Store.getSemesterCourses(semCal.semesterId).length % global.SCHEDULE_PRESETS.COURSE_COLORS.length],
          schedules: [
            {
              id: global.SCHEDULE_PRESETS.uid('s'),
              dayOfWeek: options.dayOfWeek || 1,
              startPeriod: defaultStartP,
              endPeriod: defaultEndP,
              startWeek: semCal.minWeekNumber,
              endWeek: semCal.maxWeekNumber,
              weekType: 'all',
              teacher: '',
              location: '',
              note: ''
            }
          ]
        };

    let forceSaveAfterConflict = false;

    function renderSlotCard(sch, idx, total) {
      const activeWeeks = CE.getActiveWeekNumbers(sch.startWeek, sch.endWeek, sch.weekType);
      const timeRange = getPeriodTimeRange(sch.startPeriod, sch.endPeriod);
      const previewText = activeWeeks.length
        ? '实际生效：共 ' + activeWeeks.length + ' 周（第 ' + activeWeeks.join('、') + ' 周） · 时间：' + timeRange
        : '⚠️ 起始周不能大于结束周，或所选范围内无对应单/双周';

      return (
        '<div class="schedule-slot-card" data-slot-idx="' + idx + '">' +
          '<div class="schedule-slot-head">' +
            '<span class="slot-badge">上课时间段 ' + (idx + 1) + '</span>' +
            (total > 1
              ? '<button type="button" class="btn btn-danger btn-sm" data-remove-slot="' + idx + '">移除此段</button>'
              : '') +
          '</div>' +

          '<div class="form-grid-3">' +
            '<div class="form-field">' +
              '<label class="form-label">上课星期</label>' +
              '<select class="form-select" data-slot-field="dayOfWeek">' + buildWeekdayOptions(sch.dayOfWeek) + '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label">开始节次（第几节）</label>' +
              '<select class="form-select" data-slot-field="startPeriod">' + buildPeriodOptions(sch.startPeriod) + '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label">结束节次（到第几节）</label>' +
              '<select class="form-select" data-slot-field="endPeriod">' + buildPeriodOptions(sch.endPeriod) + '</select>' +
            '</div>' +
          '</div>' +

          '<div class="form-grid-3">' +
            '<div class="form-field">' +
              '<label class="form-label">持续周数 · 起始周</label>' +
              '<select class="form-select" data-slot-field="startWeek">' + buildWeekNumberOptions(semCal, sch.startWeek) + '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label">持续周数 · 结束周</label>' +
              '<select class="form-select" data-slot-field="endWeek">' + buildWeekNumberOptions(semCal, sch.endWeek) + '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label">单双周设置</label>' +
              '<div class="segmented-control" data-slot-weektype="' + idx + '">' +
                '<button type="button" class="seg-btn' + (sch.weekType === 'all' ? ' active' : '') + '" data-wt="all">全部周</button>' +
                '<button type="button" class="seg-btn' + (sch.weekType === 'odd' ? ' active' : '') + '" data-wt="odd">单周</button>' +
                '<button type="button" class="seg-btn' + (sch.weekType === 'even' ? ' active' : '') + '" data-wt="even">双周</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          (total > 1
            ? '<div class="form-grid-2">' +
                '<div class="form-field">' +
                  '<label class="form-label">该时段单独地点（留空则沿用上方地点）</label>' +
                  '<input type="text" class="form-input" data-slot-field="location" value="' + esc(sch.location || '') + '" placeholder="例如：实验楼B302" />' +
                '</div>' +
                '<div class="form-field">' +
                  '<label class="form-label">该时段单独老师（留空则沿用上方老师）</label>' +
                  '<input type="text" class="form-input" data-slot-field="teacher" value="' + esc(sch.teacher || '') + '" placeholder="选填" />' +
                '</div>' +
              '</div>'
            : '') +

          '<div class="slot-preview-text" data-slot-preview="' + idx + '">' + esc(previewText) + '</div>' +
        '</div>'
      );
    }

    function renderModal() {
      const html =
        '<div class="modal-header">' +
          '<div class="modal-title-wrap">' +
            '<h3 class="modal-title">' + (isEdit ? '编辑课程信息' : '添加新课程') + '</h3>' +
            '<div class="modal-subtitle">当前所属学期：' + esc(semCal.name) + '（第 ' + semCal.minWeekNumber + ' - ' + semCal.maxWeekNumber + ' 周）</div>' +
          '</div>' +
          '<button type="button" class="modal-close-btn" data-close-modal aria-label="关闭">✕</button>' +
        '</div>' +

        '<div class="modal-body">' +
          '<!-- 上半部分：课程信息（四个清晰输入框 + 课程颜色） -->' +
          '<div class="form-section">' +
            '<div class="form-section-head">' +
              '<div class="form-section-title"><span class="section-step-num">1</span> 课程基本信息</div>' +
            '</div>' +
            '<div class="form-grid-2">' +
              '<div class="form-field">' +
                '<label class="form-label" for="course-name">课程名称 <span class="required-star">*</span></label>' +
                '<input id="course-name" type="text" class="form-input" value="' + esc(courseDraft.name) + '" placeholder="请输入课程名称，如：中医基础理论" />' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="course-teacher">授课老师</label>' +
                '<input id="course-teacher" type="text" class="form-input" value="' + esc(courseDraft.teacher) + '" placeholder="请输入授课教师姓名" />' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="course-location">上课地点</label>' +
                '<input id="course-location" type="text" class="form-input" value="' + esc(courseDraft.location) + '" placeholder="请输入教学楼与教室号，如：A201" />' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="course-note">备注栏（补充信息）</label>' +
                '<input id="course-note" type="text" class="form-input" value="' + esc(courseDraft.note) + '" placeholder="如：实验服要求、考核方式、教材信息等" />' +
              '</div>' +
            '</div>' +
            '<div class="form-field" style="margin-top:4px;">' +
              '<label class="form-label">课程卡片颜色（相邻课程自动带清晰白边与色条分隔）</label>' +
              buildColorPaletteHtml(global.SCHEDULE_PRESETS.COURSE_COLORS, courseDraft.color, 'course-color') +
            '</div>' +
          '</div>' +

          '<!-- 下半部分：课程起止时间与持续周数 -->' +
          '<div class="form-section">' +
            '<div class="form-section-head">' +
              '<div class="form-section-title"><span class="section-step-num">2</span> 上课节次与持续周数</div>' +
              '<span style="font-size:12px;color:var(--text-muted);">支持单周/双周及多时段排课</span>' +
            '</div>' +
            '<div id="course-slots-list" style="display:flex;flex-direction:column;gap:10px;">' +
              courseDraft.schedules.map(function (s, i) { return renderSlotCard(s, i, courseDraft.schedules.length); }).join('') +
            '</div>' +
            '<button type="button" id="btn-add-course-slot" class="btn-dashed">+ 添加另一个上课时间段（适用于一周上多次的课程）</button>' +
          '</div>' +

          '<div id="course-conflict-area" class="conflict-box hidden"></div>' +
        '</div>' +

        '<div class="modal-footer">' +
          (isEdit ? '<button type="button" id="btn-delete-course" class="btn btn-danger">删除课程</button>' : '<span></span>') +
          '<div class="modal-footer-right">' +
            '<button type="button" class="btn btn-secondary" data-cancel-modal>取消</button>' +
            '<button type="button" id="btn-save-course" class="btn btn-primary">' + (isEdit ? '保存修改' : '确认添加到课表') + '</button>' +
          '</div>' +
        '</div>';

      openModal(html, 'modal-lg');
      const container = document.getElementById('modal-container');
      bindColorPalette(container, 'course-color');

      function syncDraftFromDom() {
        courseDraft.name = container.querySelector('#course-name').value.trim();
        courseDraft.teacher = container.querySelector('#course-teacher').value.trim();
        courseDraft.location = container.querySelector('#course-location').value.trim();
        courseDraft.note = container.querySelector('#course-note').value.trim();
        courseDraft.color = container.querySelector('#course-color').value;

        container.querySelectorAll('.schedule-slot-card').forEach(function (card) {
          const idx = parseInt(card.getAttribute('data-slot-idx'), 10);
          const sch = courseDraft.schedules[idx];
          if (!sch) return;
          sch.dayOfWeek = parseInt(card.querySelector('[data-slot-field="dayOfWeek"]').value, 10);
          sch.startPeriod = parseInt(card.querySelector('[data-slot-field="startPeriod"]').value, 10);
          sch.endPeriod = parseInt(card.querySelector('[data-slot-field="endPeriod"]').value, 10);
          sch.startWeek = parseInt(card.querySelector('[data-slot-field="startWeek"]').value, 10);
          sch.endWeek = parseInt(card.querySelector('[data-slot-field="endWeek"]').value, 10);
          const locInput = card.querySelector('[data-slot-field="location"]');
          const teaInput = card.querySelector('[data-slot-field="teacher"]');
          if (locInput) sch.location = locInput.value.trim();
          if (teaInput) sch.teacher = teaInput.value.trim();
        });
      }

      function refreshSlotPreview(idx) {
        const sch = courseDraft.schedules[idx];
        const previewEl = container.querySelector('[data-slot-preview="' + idx + '"]');
        if (!sch || !previewEl) return;
        if (sch.endPeriod < sch.startPeriod) {
          sch.endPeriod = sch.startPeriod;
          const endSel = container.querySelector('[data-slot-idx="' + idx + '"] [data-slot-field="endPeriod"]');
          if (endSel) endSel.value = String(sch.endPeriod);
        }
        const activeWeeks = CE.getActiveWeekNumbers(sch.startWeek, sch.endWeek, sch.weekType);
        const timeRange = getPeriodTimeRange(sch.startPeriod, sch.endPeriod);
        previewEl.textContent = activeWeeks.length
          ? '实际生效：共 ' + activeWeeks.length + ' 周（第 ' + activeWeeks.join('、') + ' 周） · 时间：' + timeRange
          : '⚠️ 起始周不能大于结束周，或所选范围内无对应单/双周';
      }

      container.querySelectorAll('.schedule-slot-card').forEach(function (card) {
        const idx = parseInt(card.getAttribute('data-slot-idx'), 10);
        card.querySelectorAll('select, input').forEach(function (inp) {
          inp.addEventListener('change', function () {
            forceSaveAfterConflict = false;
            syncDraftFromDom();
            refreshSlotPreview(idx);
          });
        });

        card.querySelectorAll('.seg-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            forceSaveAfterConflict = false;
            const wt = btn.getAttribute('data-wt');
            courseDraft.schedules[idx].weekType = wt;
            card.querySelectorAll('.seg-btn').forEach(function (b) { b.classList.remove('active'); });
            btn.classList.add('active');
            syncDraftFromDom();
            refreshSlotPreview(idx);
          });
        });

        const rmBtn = card.querySelector('[data-remove-slot]');
        if (rmBtn) {
          rmBtn.addEventListener('click', function () {
            syncDraftFromDom();
            courseDraft.schedules.splice(idx, 1);
            renderModal();
          });
        }
      });

      container.querySelector('#btn-add-course-slot').addEventListener('click', function () {
        syncDraftFromDom();
        const last = courseDraft.schedules[courseDraft.schedules.length - 1];
        courseDraft.schedules.push({
          id: global.SCHEDULE_PRESETS.uid('s'),
          dayOfWeek: last ? ((last.dayOfWeek % 7) + 1) : 1,
          startPeriod: last ? last.startPeriod : 1,
          endPeriod: last ? last.endPeriod : 2,
          startWeek: last ? last.startWeek : semCal.minWeekNumber,
          endWeek: last ? last.endWeek : semCal.maxWeekNumber,
          weekType: last ? last.weekType : 'all',
          teacher: '',
          location: '',
          note: ''
        });
        renderModal();
      });

      const delBtn = container.querySelector('#btn-delete-course');
      if (delBtn) {
        delBtn.addEventListener('click', function () {
          if (confirm('确定要删除整门课程「' + existing.name + '」及其所有周次排课吗？')) {
            Store.deleteCourse(existing.id);
            closeModal();
            showToast('已删除课程「' + existing.name + '」');
          }
        });
      }

      container.querySelector('#btn-save-course').addEventListener('click', function () {
        syncDraftFromDom();
        if (!courseDraft.name) {
          showToast('请先输入课程名称');
          container.querySelector('#course-name').focus();
          return;
        }
        for (let i = 0; i < courseDraft.schedules.length; i++) {
          const s = courseDraft.schedules[i];
          if (s.startPeriod > s.endPeriod) {
            showToast('时间段 ' + (i + 1) + ' 的开始节次不能晚于结束节次');
            return;
          }
          const activeWeeks = CE.getActiveWeekNumbers(s.startWeek, s.endWeek, s.weekType);
          if (!activeWeeks.length) {
            showToast('时间段 ' + (i + 1) + ' 的持续周数设置无效，请检查起止周与单双周');
            return;
          }
        }

        // 冲突检测
        const conflicts = Store.findConflictsForCourse(semCal.semesterId, courseDraft.schedules, courseDraft.id);
        const conflictEl = container.querySelector('#course-conflict-area');
        if (conflicts.length > 0 && !forceSaveAfterConflict) {
          const lines = conflicts.slice(0, 4).map(function (c) {
            return '• 与「' + esc(c.courseName) + '」在 ' + CE.WEEKDAY_LABELS[c.dayOfWeek - 1] +
              ' 第' + c.startPeriod + '-' + c.endPeriod + '节 重叠（第 ' + c.weeks.slice(0, 6).join('、') +
              (c.weeks.length > 6 ? '...' : '') + ' 周）';
          });
          conflictEl.innerHTML =
            '<strong>⚠️ 检测到排课时间冲突：</strong><br/>' + lines.join('<br/>') +
            '<br/><span style="font-size:12px;">如需保留重叠（系统支持同格并排显示），请再次点击「确认保存」。</span>';
          conflictEl.classList.remove('hidden');
          forceSaveAfterConflict = true;
          container.querySelector('#btn-save-course').textContent = '忽略冲突并强制保存';
          return;
        }

        Store.saveCourse(courseDraft);
        closeModal();
        showToast(isEdit ? '已保存课程「' + courseDraft.name + '」' : '已添加课程「' + courseDraft.name + '」');
      });

      if (!isEdit) {
        setTimeout(function () {
          const inp = container.querySelector('#course-name');
          if (inp) inp.focus();
        }, 60);
      }
    }

    renderModal();
  }

  /* =========================================================
   * 2. 单节课程点击详情卡（区分“仅编辑本日此节”与“编辑整门课程”）
   * ========================================================= */
  function openSessionDetailModal(courseId, scheduleId, weekNumber) {
    const Store = global.ScheduleStore;
    const semCal = Store.getActiveSemesterCalendar();
    const course = Store.getCourseById(courseId);
    if (!course) return;
    const sch = (course.schedules || []).find(function (s) { return s.id === scheduleId; });
    if (!sch) return;

    const ov = Store.findOverride(semCal.semesterId, courseId, scheduleId, weekNumber);
    const displayName = (ov && ov.name) || course.name;
    const displayTeacher = ov && ov.teacher !== null && ov.teacher !== undefined ? ov.teacher : (sch.teacher || course.teacher || '未填写');
    const displayLocation = ov && ov.location !== null && ov.location !== undefined ? ov.location : (sch.location || course.location || '未填写');
    const displayNote = ov && ov.note !== null && ov.note !== undefined ? ov.note : (sch.note || course.note || '无备注');
    const displayColor = (ov && ov.color) || course.color;
    const displayDow = (ov && ov.dayOfWeek) || sch.dayOfWeek;
    const displayStartP = (ov && ov.startPeriod) || sch.startPeriod;
    const displayEndP = (ov && ov.endPeriod) || sch.endPeriod;

    const weekObj = semCal.calendarWeeks.find(function (w) { return w.type === 'teaching' && w.weekNumber === weekNumber; });
    const dayObj = weekObj ? weekObj.days[displayDow - 1] : null;
    const dateStr = dayObj ? dayObj.ymd + '（' + dayObj.label + '）' : CE.WEEKDAY_LABELS[displayDow - 1];
    const weekTypeStr = sch.weekType === 'odd' ? '仅单周' : sch.weekType === 'even' ? '仅双周' : '全部周';

    const html =
      '<div class="modal-header">' +
        '<div class="modal-title-wrap">' +
          '<h3 class="modal-title">课程详情</h3>' +
          '<div class="modal-subtitle">第 ' + weekNumber + ' 周 · ' + esc(dateStr) + '</div>' +
        '</div>' +
        '<button type="button" class="modal-close-btn" data-close-modal aria-label="关闭">✕</button>' +
      '</div>' +

      '<div class="modal-body">' +
        '<div class="detail-hero" style="--hero-accent:' + esc(displayColor) + ';background:linear-gradient(135deg, rgba(248,250,252,1), #ffffff);">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<span style="font-size:18px;font-weight:800;color:var(--text-primary);">' + esc(displayName) + '</span>' +
            (ov ? '<span class="card-tag card-tag-override">本日已单独修改</span>' : '') +
          '</div>' +
          '<div style="font-size:13px;color:var(--text-secondary);font-weight:600;">' +
            '第 ' + displayStartP + (displayEndP > displayStartP ? '-' + displayEndP : '') + ' 节（' + getPeriodTimeRange(displayStartP, displayEndP) + '）' +
          '</div>' +
        '</div>' +

        '<div class="detail-kv-list">' +
          '<div class="detail-kv">' +
            '<div class="detail-k">授课老师</div>' +
            '<div class="detail-v">' + esc(displayTeacher || '未填写') + '</div>' +
          '</div>' +
          '<div class="detail-kv">' +
            '<div class="detail-k">上课地点</div>' +
            '<div class="detail-v">' + esc(displayLocation || '未填写') + '</div>' +
          '</div>' +
          '<div class="detail-kv">' +
            '<div class="detail-k">课程持续周数</div>' +
            '<div class="detail-v">第 ' + sch.startWeek + ' - ' + sch.endWeek + ' 周（' + weekTypeStr + '）</div>' +
          '</div>' +
          '<div class="detail-kv">' +
            '<div class="detail-k">所属学期</div>' +
            '<div class="detail-v">' + esc(semCal.name) + '</div>' +
          '</div>' +
          '<div class="detail-kv full">' +
            '<div class="detail-k">备注信息</div>' +
            '<div class="detail-v" style="font-weight:500;">' + esc(displayNote || '无备注') + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="action-choice-grid">' +
          '<button type="button" id="btn-edit-single-session" class="choice-card">' +
            '<div class="choice-card-title">✏️ 仅编辑本日此节课程</div>' +
            '<div class="choice-card-desc">只修改第 ' + weekNumber + ' 周 ' + CE.WEEKDAY_LABELS[displayDow - 1] + ' 这一次课的教室、老师、备注、时间或设为停课，不影响其他周</div>' +
          '</button>' +
          '<button type="button" id="btn-edit-whole-course" class="choice-card">' +
            '<div class="choice-card-title">📚 编辑整门课程（全部周次）</div>' +
            '<div class="choice-card-desc">修改课程名称、默认老师、地点、颜色、起止周数或增删上课时间段</div>' +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="modal-footer">' +
        '<div style="display:flex;gap:8px;">' +
          (ov ? '<button type="button" id="btn-reset-override" class="btn btn-warning btn-sm">恢复本日默认</button>' : '') +
          '<button type="button" id="btn-detail-delete" class="btn btn-danger btn-sm">删除整门课程</button>' +
        '</div>' +
        '<button type="button" class="btn btn-secondary" data-cancel-modal>关闭</button>' +
      '</div>';

    openModal(html);
    const container = document.getElementById('modal-container');

    container.querySelector('#btn-edit-single-session').addEventListener('click', function () {
      openSingleOverrideModal(courseId, scheduleId, weekNumber);
    });

    container.querySelector('#btn-edit-whole-course').addEventListener('click', function () {
      openCourseModal({ courseId: courseId });
    });

    const resetBtn = container.querySelector('#btn-reset-override');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        Store.removeOverride(semCal.semesterId, courseId, scheduleId, weekNumber);
        closeModal();
        showToast('已恢复第 ' + weekNumber + ' 周该课程为默认安排');
      });
    }

    container.querySelector('#btn-detail-delete').addEventListener('click', function () {
      if (confirm('确定要删除整门课程「' + course.name + '」吗？此操作将移除该课程在所有周次的排课。')) {
        Store.deleteCourse(courseId);
        closeModal();
        showToast('已删除课程「' + course.name + '」');
      }
    });
  }

  /* =========================================================
   * 3. 单独编辑某天单节课程弹窗（补充项）
   * ========================================================= */
  function openSingleOverrideModal(courseId, scheduleId, weekNumber) {
    const Store = global.ScheduleStore;
    const semCal = Store.getActiveSemesterCalendar();
    const course = Store.getCourseById(courseId);
    if (!course) return;
    const sch = (course.schedules || []).find(function (s) { return s.id === scheduleId; });
    if (!sch) return;

    const ov = Store.findOverride(semCal.semesterId, courseId, scheduleId, weekNumber) || {};
    const initName = ov.name !== undefined && ov.name !== null ? ov.name : course.name;
    const initTeacher = ov.teacher !== undefined && ov.teacher !== null ? ov.teacher : (sch.teacher || course.teacher || '');
    const initLocation = ov.location !== undefined && ov.location !== null ? ov.location : (sch.location || course.location || '');
    const initNote = ov.note !== undefined && ov.note !== null ? ov.note : (sch.note || course.note || '');
    const initDow = ov.dayOfWeek || sch.dayOfWeek;
    const initStartP = ov.startPeriod || sch.startPeriod;
    const initEndP = ov.endPeriod || sch.endPeriod;
    const initColor = ov.color || course.color;
    const initCancelled = Boolean(ov.cancelled);

    const html =
      '<div class="modal-header">' +
        '<div class="modal-title-wrap">' +
          '<h3 class="modal-title">单独编辑本日课程（仅第 ' + weekNumber + ' 周）</h3>' +
          '<div class="modal-subtitle">此处修改仅作用于第 ' + weekNumber + ' 周这一次课，其他周次保持原样</div>' +
        '</div>' +
        '<button type="button" class="modal-close-btn" data-close-modal aria-label="关闭">✕</button>' +
      '</div>' +

      '<div class="modal-body">' +
        '<label class="toggle-row" style="border-color:rgba(217,119,6,0.35);background:#fffbeb;">' +
          '<span>🚫 标记本次课程为「临时停课 / 取消」（仅本周隐藏，可随时恢复）</span>' +
          '<input type="checkbox" id="ov-cancelled"' + (initCancelled ? ' checked' : '') + ' />' +
        '</label>' +

        '<div class="form-section">' +
          '<div class="form-section-title">本日课程内容微调</div>' +
          '<div class="form-grid-2">' +
            '<div class="form-field">' +
              '<label class="form-label" for="ov-name">本次课程名称</label>' +
              '<input id="ov-name" type="text" class="form-input" value="' + esc(initName) + '" />' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="ov-teacher">本次授课老师（如代课老师）</label>' +
              '<input id="ov-teacher" type="text" class="form-input" value="' + esc(initTeacher) + '" placeholder="选填" />' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="ov-location">本次上课地点（如临时换教室）</label>' +
              '<input id="ov-location" type="text" class="form-input" value="' + esc(initLocation) + '" placeholder="选填" />' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="ov-note">本次备注（如随堂小测、带实验报告）</label>' +
              '<input id="ov-note" type="text" class="form-input" value="' + esc(initNote) + '" placeholder="选填" />' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="form-section">' +
          '<div class="form-section-title">本次临时调课时间与颜色</div>' +
          '<div class="form-grid-3">' +
            '<div class="form-field">' +
              '<label class="form-label" for="ov-dow" style="white-space:nowrap;">调至星期</label>' +
              '<select id="ov-dow" class="form-select">' + buildWeekdayOptions(initDow) + '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="ov-start-p" style="white-space:nowrap;">开始节次</label>' +
              '<select id="ov-start-p" class="form-select">' + buildPeriodOptions(initStartP) + '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="ov-end-p" style="white-space:nowrap;">结束节次</label>' +
              '<select id="ov-end-p" class="form-select">' + buildPeriodOptions(initEndP) + '</select>' +
            '</div>' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="form-label">本次专属颜色（方便高亮特殊课次）</label>' +
            buildColorPaletteHtml(global.SCHEDULE_PRESETS.COURSE_COLORS, initColor, 'ov-color') +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="modal-footer">' +
        '<button type="button" id="btn-ov-reset" class="btn btn-warning btn-sm">恢复默认安排</button>' +
        '<div class="modal-footer-right">' +
          '<button type="button" class="btn btn-secondary" data-cancel-modal>取消</button>' +
          '<button type="button" id="btn-ov-save" class="btn btn-primary">保存本日修改</button>' +
        '</div>' +
      '</div>';

    openModal(html);
    const container = document.getElementById('modal-container');
    bindColorPalette(container, 'ov-color');

    container.querySelector('#btn-ov-reset').addEventListener('click', function () {
      Store.removeOverride(semCal.semesterId, courseId, scheduleId, weekNumber);
      closeModal();
      showToast('已恢复第 ' + weekNumber + ' 周该课程为默认安排');
    });

    container.querySelector('#btn-ov-save').addEventListener('click', function () {
      const startP = parseInt(container.querySelector('#ov-start-p').value, 10);
      const endP = parseInt(container.querySelector('#ov-end-p').value, 10);
      if (startP > endP) {
        showToast('开始节次不能晚于结束节次');
        return;
      }
      Store.saveOverride({
        semesterId: semCal.semesterId,
        courseId: courseId,
        scheduleId: scheduleId,
        weekNumber: weekNumber,
        cancelled: container.querySelector('#ov-cancelled').checked,
        name: container.querySelector('#ov-name').value.trim() || course.name,
        teacher: container.querySelector('#ov-teacher').value.trim(),
        location: container.querySelector('#ov-location').value.trim(),
        note: container.querySelector('#ov-note').value.trim(),
        dayOfWeek: parseInt(container.querySelector('#ov-dow').value, 10),
        startPeriod: startP,
        endPeriod: endP,
        color: container.querySelector('#ov-color').value
      });
      closeModal();
      showToast('已保存第 ' + weekNumber + ' 周单次课程修改');
    });
  }

  /* =========================================================
   * 4. 本周已停课恢复列表
   * ========================================================= */
  function openCancelledListModal(weekNumber) {
    const Store = global.ScheduleStore;
    const semCal = Store.getActiveSemesterCalendar();
    const resolved = Store.getResolvedWeekItems(semCal.semesterId, weekNumber);

    const listHtml = resolved.cancelledOverrides.length
      ? resolved.cancelledOverrides
          .map(function (item) {
            return (
              '<div class="list-card">' +
                '<div class="list-card-left">' +
                  '<div class="list-color-bar" style="background:' + esc(item.course.color) + ';"></div>' +
                  '<div>' +
                    '<div class="list-card-title">' + esc(item.course.name) + '</div>' +
                    '<div class="list-card-sub">' + CE.WEEKDAY_LABELS[item.schedule.dayOfWeek - 1] +
                      ' 第' + item.schedule.startPeriod + '-' + item.schedule.endPeriod + '节 · 已标记本周停课</div>' +
                  '</div>' +
                '</div>' +
                '<button type="button" class="btn btn-primary btn-sm" data-restore-ov="' +
                  esc(item.course.id) + '|' + esc(item.schedule.id) + '">恢复上课</button>' +
              '</div>'
            );
          })
          .join('')
      : '<div style="text-align:center;color:var(--text-muted);padding:20px;">本周暂无已停课课程</div>';

    openModal(
      '<div class="modal-header">' +
        '<div class="modal-title-wrap"><h3 class="modal-title">第 ' + weekNumber + ' 周已停课列表</h3></div>' +
        '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
      '</div>' +
      '<div class="modal-body"><div class="item-list">' + listHtml + '</div></div>' +
      '<div class="modal-footer"><div class="modal-footer-right"><button type="button" class="btn btn-secondary" data-cancel-modal>关闭</button></div></div>',
      'modal-sm'
    );

    document.getElementById('modal-container').querySelectorAll('[data-restore-ov]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parts = btn.getAttribute('data-restore-ov').split('|');
        Store.removeOverride(semCal.semesterId, parts[0], parts[1], weekNumber);
        showToast('已恢复该节课程');
        openCancelledListModal(weekNumber);
      });
    });
  }

  /* =========================================================
   * 5. 单独插入 & 管理考试信息弹窗
   * ========================================================= */
  function openExamModal(editingExamId) {
    const Store = global.ScheduleStore;
    const semCal = Store.getActiveSemesterCalendar();
    const curWeekObj = Store.getCurrentWeekObj();
    const defaultWeek =
      curWeekObj && curWeekObj.type === 'teaching'
        ? curWeekObj.weekNumber
        : semCal.maxWeekNumber;

    let currentEditId = editingExamId || null;

    function render() {
      const exams = Store.getSemesterExams(semCal.semesterId);
      const courses = Store.getSemesterCourses(semCal.semesterId);
      const editing = currentEditId ? Store.getExamById(currentEditId) : null;

      const draft = editing || {
        id: null,
        semesterId: semCal.semesterId,
        title: '',
        examType: '期末考试',
        weekNumber: defaultWeek,
        dayOfWeek: 1,
        startPeriod: 1,
        endPeriod: 2,
        location: '',
        seat: '',
        note: '',
        color: global.SCHEDULE_PRESETS.EXAM_COLORS[0]
      };

      const examListHtml = exams.length
        ? exams
            .map(function (ex) {
              const wkObj = semCal.teachingWeeks.find(function (w) { return w.weekNumber === ex.weekNumber; });
              const exactDate = wkObj && wkObj.days[ex.dayOfWeek - 1] ? ' (' + wkObj.days[ex.dayOfWeek - 1].ymd + ')' : '';
              return (
                '<div class="list-card">' +
                  '<div class="list-card-left">' +
                    '<div class="list-color-bar" style="background:' + esc(ex.color) + ';"></div>' +
                    '<div>' +
                      '<div class="list-card-title"><span class="exam-type-pill" style="background:' + esc(ex.color) + ';margin-right:6px;">' + esc(ex.examType) + '</span>' + esc(ex.title) + '</div>' +
                      '<div class="list-card-sub">第 ' + ex.weekNumber + ' 周 · ' + CE.WEEKDAY_LABELS[ex.dayOfWeek - 1] + exactDate +
                        ' · 第 ' + ex.startPeriod + '-' + ex.endPeriod + ' 节（' + getPeriodTimeRange(ex.startPeriod, ex.endPeriod) + '）' +
                        (ex.location ? ' · 考场：' + esc(ex.location) : '') +
                        (ex.seat ? ' · 座位：' + esc(ex.seat) : '') +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div class="list-card-actions">' +
                    '<button type="button" class="btn btn-secondary btn-sm" data-jump-exam-week="' + ex.weekNumber + '">看课表</button>' +
                    '<button type="button" class="btn btn-secondary btn-sm" data-edit-exam="' + esc(ex.id) + '">编辑</button>' +
                    '<button type="button" class="btn btn-danger btn-sm" data-del-exam="' + esc(ex.id) + '">删除</button>' +
                  '</div>' +
                '</div>'
              );
            })
            .join('')
        : '<div style="text-align:center;color:var(--text-muted);padding:14px;background:#fff;border-radius:10px;border:1px dashed var(--border-light);">本学期尚未添加考试信息，可在下方添加</div>';

      const courseQuickDatalist = courses
        .map(function (c) { return '<option value="' + esc(c.name) + '"></option>'; })
        .join('');

      const html =
        '<div class="modal-header">' +
          '<div class="modal-title-wrap">' +
            '<h3 class="modal-title">考试安排管理（' + esc(semCal.name) + '）</h3>' +
            '<div class="modal-subtitle">添加后将在对应「第几周 · 周几 · 第几节」的课表上以醒目斜纹考试卡片显示</div>' +
          '</div>' +
          '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
        '</div>' +

        '<div class="modal-body">' +
          '<div class="form-section">' +
            '<div class="form-section-head">' +
              '<div class="form-section-title"><span class="section-step-num" style="background:#dc2626;">★</span> ' + (editing ? '编辑考试信息' : '插入新考试信息') + '</div>' +
              (editing ? '<button type="button" id="btn-exam-new-mode" class="btn btn-secondary btn-sm">+ 切换为新增考试</button>' : '') +
            '</div>' +

            '<div class="form-grid-2">' +
              '<div class="form-field">' +
                '<label class="form-label" for="ex-title">考试科目名称 <span class="required-star">*</span></label>' +
                '<input id="ex-title" list="ex-course-suggestions" type="text" class="form-input" value="' + esc(draft.title) + '" placeholder="输入科目名，或下拉选择已有课程" />' +
                '<datalist id="ex-course-suggestions">' + courseQuickDatalist + '</datalist>' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="ex-type">考试类型</label>' +
                '<select id="ex-type" class="form-select">' +
                  ['期末考试', '期中考试', '随堂测验', '实验考核', '资格考试', '补考'].map(function (t) {
                    return '<option value="' + t + '"' + (draft.examType === t ? ' selected' : '') + '>' + t + '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
            '</div>' +

            '<div class="form-grid-3">' +
              '<div class="form-field">' +
                '<label class="form-label" for="ex-week">考试周次（第几周）</label>' +
                '<select id="ex-week" class="form-select">' + buildWeekNumberOptions(semCal, draft.weekNumber) + '</select>' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="ex-dow">考试星期（周几）</label>' +
                '<select id="ex-dow" class="form-select">' + buildWeekdayOptions(draft.dayOfWeek) + '</select>' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label">考试节次（起止节）</label>' +
                '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
                  '<select id="ex-start-p" class="form-select">' +
                    Store.state.bellSchedule.map(function (p) {
                      return '<option value="' + p.period + '"' + (p.period === draft.startPeriod ? ' selected' : '') + '>第' + p.period + '节</option>';
                    }).join('') +
                  '</select>' +
                  '<select id="ex-end-p" class="form-select">' +
                    Store.state.bellSchedule.map(function (p) {
                      return '<option value="' + p.period + '"' + (p.period === draft.endPeriod ? ' selected' : '') + '>至第' + p.period + '节</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="form-grid-3">' +
              '<div class="form-field">' +
                '<label class="form-label" for="ex-location">考场地点</label>' +
                '<input id="ex-location" type="text" class="form-input" value="' + esc(draft.location) + '" placeholder="如：教学楼A101" />' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="ex-seat">座位号</label>' +
                '<input id="ex-seat" type="text" class="form-input" value="' + esc(draft.seat) + '" placeholder="如：18号" />' +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="ex-note">考试备注</label>' +
                '<input id="ex-note" type="text" class="form-input" value="' + esc(draft.note) + '" placeholder="如：闭卷、带学生证" />' +
              '</div>' +
            '</div>' +

            '<div class="form-field">' +
              '<label class="form-label">考试卡片醒目颜色</label>' +
              buildColorPaletteHtml(global.SCHEDULE_PRESETS.EXAM_COLORS, draft.color, 'ex-color') +
            '</div>' +

            '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
              '<button type="button" id="btn-save-exam" class="btn btn-primary" style="background:linear-gradient(135deg,#dc2626,#b91c1c);">' +
                (editing ? '保存考试修改' : '+ 插入考试到课表') +
              '</button>' +
            '</div>' +
          '</div>' +

          '<div class="form-section">' +
            '<div class="form-section-title">本学期已安排考试（共 ' + exams.length + ' 场）</div>' +
            '<div class="item-list">' + examListHtml + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="modal-footer">' +
          '<div class="modal-footer-right"><button type="button" class="btn btn-secondary" data-cancel-modal>完成关闭</button></div>' +
        '</div>';

      openModal(html, 'modal-lg');
      const container = document.getElementById('modal-container');
      bindColorPalette(container, 'ex-color');

      const newModeBtn = container.querySelector('#btn-exam-new-mode');
      if (newModeBtn) {
        newModeBtn.addEventListener('click', function () {
          currentEditId = null;
          render();
        });
      }

      container.querySelector('#btn-save-exam').addEventListener('click', function () {
        const title = container.querySelector('#ex-title').value.trim();
        if (!title) {
          showToast('请输入考试科目名称');
          container.querySelector('#ex-title').focus();
          return;
        }
        const startP = parseInt(container.querySelector('#ex-start-p').value, 10);
        const endP = parseInt(container.querySelector('#ex-end-p').value, 10);
        if (startP > endP) {
          showToast('考试开始节次不能晚于结束节次');
          return;
        }
        const weekNum = parseInt(container.querySelector('#ex-week').value, 10);
        Store.saveExam({
          id: editing ? editing.id : null,
          semesterId: semCal.semesterId,
          title: title,
          examType: container.querySelector('#ex-type').value,
          weekNumber: weekNum,
          dayOfWeek: parseInt(container.querySelector('#ex-dow').value, 10),
          startPeriod: startP,
          endPeriod: endP,
          location: container.querySelector('#ex-location').value.trim(),
          seat: container.querySelector('#ex-seat').value.trim(),
          note: container.querySelector('#ex-note').value.trim(),
          color: container.querySelector('#ex-color').value
        });
        showToast(editing ? '已更新考试信息' : '已插入「' + title + '」考试至第 ' + weekNum + ' 周');
        currentEditId = null;
        render();
      });

      container.querySelectorAll('[data-jump-exam-week]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const wk = parseInt(btn.getAttribute('data-jump-exam-week'), 10);
          Store.jumpToTeachingWeek(semCal.semesterId, wk);
          closeModal();
          showToast('已跳转至第 ' + wk + ' 周查看考试安排');
        });
      });

      container.querySelectorAll('[data-edit-exam]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          currentEditId = btn.getAttribute('data-edit-exam');
          render();
        });
      });

      container.querySelectorAll('[data-del-exam]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-del-exam');
          if (confirm('确定删除这条考试安排吗？')) {
            Store.deleteExam(id);
            if (currentEditId === id) currentEditId = null;
            showToast('已删除考试安排');
            render();
          }
        });
      });
    }

    render();
  }

  /* =========================================================
   * 6. 本学期全部课程一览（便于跨周统一编辑或删除）
   * ========================================================= */
  function openCourseListModal() {
    const Store = global.ScheduleStore;
    const semCal = Store.getActiveSemesterCalendar();

    function render() {
      const courses = Store.getSemesterCourses(semCal.semesterId);
      const listHtml = courses.length
        ? courses
            .map(function (c) {
              const slotsSummary = (c.schedules || [])
                .map(function (s) {
                  const wt = s.weekType === 'odd' ? '单周' : s.weekType === 'even' ? '双周' : '全周';
                  return CE.WEEKDAY_LABELS[s.dayOfWeek - 1] + ' 第' + s.startPeriod + '-' + s.endPeriod + '节（第' + s.startWeek + '-' + s.endWeek + '周 ' + wt + '）';
                })
                .join(' ｜ ');
              return (
                '<div class="list-card">' +
                  '<div class="list-card-left">' +
                    '<div class="list-color-bar" style="background:' + esc(c.color) + ';"></div>' +
                    '<div>' +
                      '<div class="list-card-title">' + esc(c.name) +
                        (c.teacher ? ' <span style="font-weight:500;font-size:12px;color:var(--text-muted);">· ' + esc(c.teacher) + '</span>' : '') +
                      '</div>' +
                      '<div class="list-card-sub">' + esc(slotsSummary) + (c.location ? ' · 📍' + esc(c.location) : '') + '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div class="list-card-actions">' +
                    '<button type="button" class="btn btn-secondary btn-sm" data-edit-cid="' + esc(c.id) + '">编辑</button>' +
                    '<button type="button" class="btn btn-danger btn-sm" data-del-cid="' + esc(c.id) + '">删除</button>' +
                  '</div>' +
                '</div>'
              );
            })
            .join('')
        : '<div style="text-align:center;color:var(--text-muted);padding:26px;">当前学期还没有排课，点击下方按钮立即添加</div>';

      openModal(
        '<div class="modal-header">' +
          '<div class="modal-title-wrap">' +
            '<h3 class="modal-title">' + esc(semCal.name) + ' · 全部课程一览（共 ' + courses.length + ' 门）</h3>' +
            '<div class="modal-subtitle">可一次性查看和管理本学期所有课程（含非本周生效的课程）</div>' +
          '</div>' +
          '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
        '</div>' +
        '<div class="modal-body"><div class="item-list">' + listHtml + '</div></div>' +
        '<div class="modal-footer">' +
          '<button type="button" id="btn-list-add-course" class="btn btn-primary">+ 添加新课程</button>' +
          '<div class="modal-footer-right">' +
            (courses.length ? '<button type="button" id="btn-list-clear-sem" class="btn btn-danger btn-sm">清空本学期排课</button>' : '') +
            '<button type="button" class="btn btn-secondary" data-cancel-modal>关闭</button>' +
          '</div>' +
        '</div>',
        'modal-lg'
      );

      const container = document.getElementById('modal-container');
      container.querySelector('#btn-list-add-course').addEventListener('click', function () {
        openCourseModal();
      });

      const clearBtn = container.querySelector('#btn-list-clear-sem');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          if (confirm('确定清空「' + semCal.name + '」的全部课程与考试数据吗？此操作不可撤销。')) {
            Store.clearSemesterData(semCal.semesterId);
            showToast('已清空「' + semCal.name + '」的排课数据');
            render();
          }
        });
      }

      container.querySelectorAll('[data-edit-cid]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          openCourseModal({ courseId: btn.getAttribute('data-edit-cid') });
        });
      });

      container.querySelectorAll('[data-del-cid]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const cid = btn.getAttribute('data-del-cid');
          const c = Store.getCourseById(cid);
          if (c && confirm('确定删除课程「' + c.name + '」吗？')) {
            Store.deleteCourse(cid);
            showToast('已删除课程「' + c.name + '」');
            render();
          }
        });
      });
    }

    render();
  }

  /* =========================================================
   * 7. 同时段重叠日程管理弹窗（点击卡片底部“重叠+N”条展开）
   * ========================================================= */
  function openOverlapSlotModal(slotKey, weekNumber) {
    const Store = global.ScheduleStore;
    const semCal = Store.getActiveSemesterCalendar();
    const items = global.ScheduleRenderer.getOverlapSlotItems(slotKey);
    if (!items.length) return;

    const first = items[0];
    const hasExam = items.some(function (i) { return i.kind === 'exam'; });
    const headerSub =
      '第 ' + weekNumber + ' 周 · ' + CE.WEEKDAY_LABELS[first.dayOfWeek - 1] +
      ' · 第 ' + first.startPeriod + (first.endPeriod > first.startPeriod ? '-' + first.endPeriod : '') +
      ' 节（共 ' + items.length + ' 项重叠）';

    const listHtml = items
      .map(function (it) {
        if (it.kind === 'exam') {
          return (
            '<div class="list-card" style="border-color:rgba(220,38,38,0.35);background:#fef2f2;">' +
              '<div class="list-card-left">' +
                '<div class="list-color-bar" style="background:' + esc(it.color) + ';"></div>' +
                '<div>' +
                  '<div class="list-card-title"><span class="exam-type-pill" style="background:' + esc(it.color) + ';margin-right:6px;">★ ' + esc(it.examType) + '</span>' + esc(it.title) + '</div>' +
                  '<div class="list-card-sub">' +
                    (it.location ? '考场：' + esc(it.location) : '未填考场') +
                    (it.seat ? ' · 座位：' + esc(it.seat) : '') +
                    (it.note ? ' · ' + esc(it.note) : '') +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="list-card-actions">' +
                '<button type="button" class="btn btn-secondary btn-sm" data-ov-open-exam="' + esc(it.examId) + '">编辑考试</button>' +
              '</div>' +
            '</div>'
          );
        }
        return (
          '<div class="list-card">' +
            '<div class="list-card-left">' +
              '<div class="list-color-bar" style="background:' + esc(it.color) + ';"></div>' +
              '<div>' +
                '<div class="list-card-title">' + esc(it.name) + '</div>' +
                '<div class="list-card-sub">' +
                  (it.location ? '📍' + esc(it.location) : '未填地点') +
                  (it.teacher ? ' · 👤' + esc(it.teacher) : '') +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="list-card-actions">' +
              (hasExam
                ? '<button type="button" class="btn btn-warning btn-sm" data-ov-cancel-course="' + esc(it.courseId) + '|' + esc(it.scheduleId) + '" title="仅将本周此节课设为停课，不影响其他周">本日停课</button>'
                : '') +
              '<button type="button" class="btn btn-primary btn-sm" data-ov-open-course="' + esc(it.courseId) + '|' + esc(it.scheduleId) + '">查看/编辑</button>' +
            '</div>' +
          '</div>'
        );
      })
      .join('');

    openModal(
      '<div class="modal-header">' +
        '<div class="modal-title-wrap">' +
          '<h3 class="modal-title">同时段重叠日程</h3>' +
          '<div class="modal-subtitle">' + esc(headerSub) + '</div>' +
        '</div>' +
        '<button type="button" class="modal-close-btn" data-close-modal>✕</button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div style="font-size:12.5px;color:var(--text-secondary);">为保证课表清晰美观不挤压，同时段多项安排默认将优先级最高的一项（如考试）满宽展示；您可在此查看或单独处理每一项：</div>' +
        '<div class="item-list">' + listHtml + '</div>' +
      '</div>' +
      '<div class="modal-footer">' +
        '<div class="modal-footer-right"><button type="button" class="btn btn-secondary" data-cancel-modal>关闭</button></div>' +
      '</div>'
    );

    const container = document.getElementById('modal-container');
    container.querySelectorAll('[data-ov-open-exam]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openExamModal(btn.getAttribute('data-ov-open-exam'));
      });
    });

    container.querySelectorAll('[data-ov-open-course]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parts = btn.getAttribute('data-ov-open-course').split('|');
        openSessionDetailModal(parts[0], parts[1], weekNumber);
      });
    });

    container.querySelectorAll('[data-ov-cancel-course]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parts = btn.getAttribute('data-ov-cancel-course').split('|');
        Store.saveOverride({
          semesterId: semCal.semesterId,
          courseId: parts[0],
          scheduleId: parts[1],
          weekNumber: weekNumber,
          cancelled: true
        });
        closeModal();
        showToast('已将该课程在第 ' + weekNumber + ' 周设为临时停课（可随时恢复）');
      });
    });
  }

  global.ScheduleModals = {
    openModal: openModal,
    closeModal: closeModal,
    showToast: showToast,
    openCourseModal: openCourseModal,
    openSessionDetailModal: openSessionDetailModal,
    openSingleOverrideModal: openSingleOverrideModal,
    openCancelledListModal: openCancelledListModal,
    openExamModal: openExamModal,
    openCourseListModal: openCourseListModal,
    openOverlapSlotModal: openOverlapSlotModal
  };
})(window);
