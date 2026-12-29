/* =========================================================
 * Renderer - 主课表网格、顶部状态栏、周次浮层与视觉样式渲染
 * ========================================================= */
(function (global) {
  'use strict';

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function esc(str) {
    return escapeHtml(str);
  }

  function hexToRgb(hex) {
    if (!hex || typeof hex !== 'string') return { r: 13, g: 148, b: 136 };
    let h = hex.replace('#', '').trim();
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    if (h.length !== 6) return { r: 13, g: 148, b: 136 };
    const n = parseInt(h, 16);
    if (isNaN(n)) return { r: 13, g: 148, b: 136 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function darkenRgb(rgb, factor) {
    const f = typeof factor === 'number' ? factor : 0.42;
    return (
      'rgb(' +
      Math.round(rgb.r * f) +
      ',' +
      Math.round(rgb.g * f) +
      ',' +
      Math.round(rgb.b * f) +
      ')'
    );
  }

  function buildCourseCardStyle(hexColor) {
    const rgb = hexToRgb(hexColor);
    const surface =
      'linear-gradient(155deg, rgba(' +
      rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.20), rgba(' +
      rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.09)), rgba(255, 255, 255, 0.96)';
    const border = 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.52)';
    const titleColor = darkenRgb(rgb, 0.44);
    return (
      '--card-accent:' + escapeHtml(hexColor) +
      ';--card-surface:' + surface +
      ';--card-border:' + border +
      ';--card-title:' + titleColor + ';'
    );
  }

  function buildExamCardStyle(hexColor) {
    const rgb = hexToRgb(hexColor || '#dc2626');
    const stripe = 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.11)';
    return (
      '--exam-accent-color:' + escapeHtml(hexColor || '#dc2626') +
      ';--exam-stripe:' + stripe + ';'
    );
  }

  function formatPeriodRange(startP, endP) {
    return startP === endP ? '第' + startP + '节' : '第' + startP + '-' + endP + '节';
  }

  function getSectionMeta(sectionKey) {
    if (sectionKey === 'morning') return { cls: 'morning', label: '上午' };
    if (sectionKey === 'afternoon') return { cls: 'afternoon', label: '下午' };
    return { cls: 'evening', label: '晚上' };
  }

  /** 应用背景图与透明度样式 */
  function applyAppearance() {
    const Store = global.ScheduleStore;
    const ap = Store.state.appearance;
    const root = document.documentElement;
    const bgLayer = document.getElementById('custom-bg-layer');

    root.style.setProperty('--card-opacity', String(ap.cardOpacity));
    root.style.setProperty('--bg-img-blur', (ap.bgBlur || 0) + 'px');

    if (ap.bgImageEnabled && Store.bgImageDataUrl) {
      bgLayer.style.backgroundImage = 'url("' + Store.bgImageDataUrl + '")';
      root.style.setProperty('--bg-img-opacity', String(ap.bgOpacity));
      document.body.classList.add('has-custom-bg');
    } else {
      bgLayer.style.backgroundImage = 'none';
      root.style.setProperty('--bg-img-opacity', '0');
      document.body.classList.remove('has-custom-bg');
    }
  }

  /** 渲染顶部栏与学期切换标签 */
  function renderTopbar(yearCal, semCal, weekObj) {
    const Store = global.ScheduleStore;

    // 学年名称（电脑顶栏 + 手机抽屉同步）
    document.getElementById('header-year-name').textContent = yearCal.academicYear.name;
    const drawerYearEl = document.getElementById('drawer-year-name');
    if (drawerYearEl) drawerYearEl.textContent = yearCal.academicYear.name;

    // 学期快速切换标签（电脑顶栏 + 手机快捷栏同步）
    const semTabsHtml = yearCal.semesters
      .map(function (s) {
        const active = s.semesterId === semCal.semesterId ? ' active' : '';
        const rangeHint = '第' + s.minWeekNumber + '-' + s.maxWeekNumber + '周';
        return (
          '<button class="semester-tab' + active + '" data-sem-id="' + escapeHtml(s.semesterId) +
          '" title="' + escapeHtml(s.name + ' (' + s.effectiveStartDate + ' ~ ' + s.effectiveEndDate + ', ' + rangeHint + ')') + '">' +
          escapeHtml(s.name) +
          '</button>'
        );
      })
      .join('');
    document.getElementById('semester-tabs').innerHTML = semTabsHtml;
    const mobileSemEl = document.getElementById('mobile-semester-tabs');
    if (mobileSemEl) mobileSemEl.innerHTML = semTabsHtml;

    // 当前周次主按钮
    const titleEl = document.getElementById('header-week-title');
    const statusEl = document.getElementById('header-week-status');
    const datesEl = document.getElementById('header-week-dates');
    const backTodayBtn = document.getElementById('btn-back-today');
    const mobileTodayBtn = document.getElementById('btn-mobile-today');

    if (weekObj) {
      if (weekObj.type === 'break') {
        titleEl.textContent = weekObj.breakName + ' · 第' + weekObj.breakWeekIndex + '周';
        statusEl.textContent = weekObj.isCurrentWeek ? '本周 · 假期' : '假期中';
        statusEl.className = 'week-status-pill is-break';
      } else {
        titleEl.textContent = '第' + weekObj.weekNumber + '周';
        if (weekObj.isCurrentWeek) {
          statusEl.textContent = '本周';
          statusEl.className = 'week-status-pill is-current';
        } else {
          statusEl.textContent = '非本周';
          statusEl.className = 'week-status-pill is-other';
        }
      }
      datesEl.textContent = weekObj.rangeLabel;
      backTodayBtn.classList.toggle('hidden', weekObj.isCurrentWeek);
      if (mobileTodayBtn) mobileTodayBtn.classList.toggle('hidden', weekObj.isCurrentWeek);
    }

    // 上一周 / 下一周按钮可用状态
    const prevBtn = document.getElementById('btn-prev-week');
    const nextBtn = document.getElementById('btn-next-week');
    prevBtn.disabled = Store.currentCalendarWeekIndex <= 0;
    nextBtn.disabled = !semCal || Store.currentCalendarWeekIndex >= semCal.calendarWeeks.length - 1;

    // 考试数量角标（电脑顶栏 + 手机抽屉同步）
    const semExams = Store.getSemesterExams(semCal.semesterId);
    const examBadge = document.getElementById('exam-count-badge');
    const drawerExamBadge = document.getElementById('drawer-exam-badge');
    const mobileMenuDot = document.getElementById('mobile-menu-dot');
    if (semExams.length > 0) {
      examBadge.textContent = String(semExams.length);
      examBadge.classList.remove('hidden');
      if (drawerExamBadge) {
        drawerExamBadge.textContent = String(semExams.length);
        drawerExamBadge.classList.remove('hidden');
      }
      if (mobileMenuDot) mobileMenuDot.classList.remove('hidden');
    } else {
      examBadge.classList.add('hidden');
      if (drawerExamBadge) drawerExamBadge.classList.add('hidden');
      if (mobileMenuDot) mobileMenuDot.classList.add('hidden');
    }
  }

  /** 渲染周次选择浮层 */
  function renderWeekPicker(semCal) {
    const Store = global.ScheduleStore;
    document.getElementById('popover-sem-title').textContent =
      semCal.name + ' · 全部周次（共' + semCal.totalWeeks + '个教学周）';
    document.getElementById('popover-sem-sub').textContent =
      semCal.effectiveStartDate + ' 至 ' + semCal.effectiveEndDate +
      (semCal.breakWeeksCount > 0 ? ' · 含' + semCal.breakWeeksCount + '周穿插假期' : '');

    const gridEl = document.getElementById('week-picker-grid');
    gridEl.innerHTML = semCal.calendarWeeks
      .map(function (wk) {
        const isSelected = wk.index === Store.currentCalendarWeekIndex;
        const cls =
          'week-chip' +
          (wk.type === 'break' ? ' is-break' : '') +
          (isSelected ? ' selected' : '');
        const label =
          wk.type === 'break'
            ? '❄ ' + wk.breakName + ' 第' + wk.breakWeekIndex + '周'
            : '第' + wk.weekNumber + '周';
        const dot = wk.isCurrentWeek ? '<span class="week-chip-dot" title="本周"></span>' : '';
        return (
          '<button class="' + cls + '" data-week-index="' + wk.index + '">' +
          dot +
          '<span class="week-chip-title">' + escapeHtml(label) + '</span>' +
          '<span class="week-chip-dates">' + escapeHtml(wk.shortRangeLabel) + '</span>' +
          '</button>'
        );
      })
      .join('');
  }

  /** 渲染副状态栏（学期总览、本周课程数、本周考试数、已停课快速恢复） */
  function renderSubbar(semCal, weekObj, resolved) {
    const summaryEl = document.getElementById('subbar-summary');
    const parts = [];

    parts.push(
      '<span class="summary-chip">' +
        escapeHtml(semCal.name) +
        ' · 第' + semCal.minWeekNumber + '-' + semCal.maxWeekNumber + '周' +
      '</span>'
    );

    if (weekObj && weekObj.type === 'teaching') {
      parts.push('<span class="summary-chip">本周课程 ' + resolved.courses.length + ' 次</span>');
      if (resolved.exams.length > 0) {
        parts.push('<span class="summary-chip exam">本周考试 ' + resolved.exams.length + ' 场</span>');
      }
      if (resolved.cancelledOverrides.length > 0) {
        parts.push(
          '<button class="summary-chip cancelled" id="btn-show-cancelled" title="点击查看或恢复本周临时停课">' +
            '本周已停课 ' + resolved.cancelledOverrides.length + ' 节（点击恢复）' +
          '</button>'
        );
      }
    } else if (weekObj && weekObj.type === 'break') {
      parts.push('<span class="summary-chip">当前为学期内穿插假期周（不计入教学周次）</span>');
    }

    summaryEl.innerHTML = parts.join('');
  }

  /** 渲染假期周横幅 */
  function renderBreakBanner(semCal, weekObj) {
    const bannerEl = document.getElementById('break-week-banner');
    if (!weekObj || weekObj.type !== 'break') {
      bannerEl.classList.add('hidden');
      bannerEl.innerHTML = '';
      return;
    }

    // 查找假期前后最近的教学周，方便一键跳转
    let prevTeaching = null;
    let nextTeaching = null;
    for (let i = weekObj.index - 1; i >= 0; i--) {
      if (semCal.calendarWeeks[i].type === 'teaching') {
        prevTeaching = semCal.calendarWeeks[i];
        break;
      }
    }
    for (let i = weekObj.index + 1; i < semCal.calendarWeeks.length; i++) {
      if (semCal.calendarWeeks[i].type === 'teaching') {
        nextTeaching = semCal.calendarWeeks[i];
        break;
      }
    }

    bannerEl.classList.remove('hidden');
    bannerEl.innerHTML =
      '<div class="break-banner-left">' +
        '<div class="break-banner-icon">❄</div>' +
        '<div>' +
          '<div class="break-banner-title">' +
            escapeHtml(semCal.name + ' · ' + weekObj.breakName + '（第 ' + weekObj.breakWeekIndex + ' 周）') +
          '</div>' +
          '<div class="break-banner-desc">' +
            '当前处于学期内穿插假期（' + escapeHtml(weekObj.rangeLabel) + '），教学周次自动暂停计数，返校后无缝衔接后续周次。' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        (prevTeaching
          ? '<button class="btn btn-secondary btn-sm" data-jump-week-idx="' + prevTeaching.index + '">假期前 · 第' + prevTeaching.weekNumber + '周</button>'
          : '') +
        (nextTeaching
          ? '<button class="btn btn-primary btn-sm" data-jump-week-idx="' + nextTeaching.index + '">返校后 · 第' + nextTeaching.weekNumber + '周</button>'
          : '') +
      '</div>';
  }

  /** 渲染星期与日期固定表头 */
  function renderScheduleHeader(weekObj, showWeekend) {
    const headerEl = document.getElementById('schedule-header');
    headerEl.classList.toggle('hide-weekend', !showWeekend);

    if (!weekObj) {
      headerEl.innerHTML = '';
      return;
    }

    const visibleDays = showWeekend ? weekObj.days : weekObj.days.slice(0, 5);
    const monthHtml =
      '<div class="header-month-cell">' +
        '<div class="header-month-num">' + escapeHtml(weekObj.monthLabel) + '</div>' +
        '<div class="header-month-label">节次/时间</div>' +
      '</div>';

    const daysHtml = visibleDays
      .map(function (d) {
        const cls =
          'header-day-cell' +
          (d.isToday ? ' is-today' : '') +
          (d.isWeekend ? ' is-weekend' : '');
        const dateText = d.day === 1 ? d.month + '月1日' : d.month + '/' + d.day;
        return (
          '<div class="' + cls + '">' +
            '<div class="header-day-name-row">' +
              '<span class="header-day-name">' + escapeHtml(d.label) + '</span>' +
              (d.isToday ? '<span class="today-badge">今天</span>' : '') +
              (!d.isToday && d.breakName ? '<span class="day-break-badge">' + escapeHtml(d.breakName) + '</span>' : '') +
            '</div>' +
            '<div class="header-day-date">' + escapeHtml(dateText) + '</div>' +
          '</div>'
        );
      })
      .join('');

    headerEl.innerHTML = monthHtml + daysHtml;
  }

  /** 将同一天中时间段重叠的课程/考试归组：
   *  - 起止节次完全一致的项合并为“满宽堆叠卡片”（考试置顶，底部带“重叠 +N”点击展开条，彻底杜绝挤成细竖条）
   *  - 仅部分重叠的项再分配并排列位，且受固定行高保护绝不撑变形
   */
  let lastOverlapSlotMap = {};

  function layoutDayEvents(items, dayOfWeek) {
    if (!items.length) return [];

    // 1. 先按完全相同的 (startPeriod, endPeriod) 合并堆叠组
    const exactGroups = {};
    const groupOrder = [];
    items.forEach(function (item) {
      const key = dayOfWeek + '_' + item.startPeriod + '_' + item.endPeriod;
      if (!exactGroups[key]) {
        exactGroups[key] = [];
        groupOrder.push(key);
      }
      exactGroups[key].push(item);
    });

    const stackedEntries = groupOrder.map(function (key) {
      const grp = exactGroups[key].slice().sort(function (a, b) {
        if (a.kind !== b.kind) return a.kind === 'exam' ? -1 : 1; // 考试优先置顶展示
        return 0;
      });
      if (grp.length > 1) {
        lastOverlapSlotMap[key] = grp;
      }
      return {
        slotKey: key,
        primary: grp[0],
        others: grp.slice(1),
        startPeriod: grp[0].startPeriod,
        endPeriod: grp[0].endPeriod
      };
    });

    // 2. 扫描部分重叠集群
    const sorted = stackedEntries.slice().sort(function (a, b) {
      if (a.startPeriod !== b.startPeriod) return a.startPeriod - b.startPeriod;
      return b.endPeriod - a.endPeriod;
    });

    const clusters = [];
    let currentCluster = [];
    let clusterMaxEnd = -1;

    sorted.forEach(function (entry) {
      if (currentCluster.length === 0 || entry.startPeriod <= clusterMaxEnd) {
        currentCluster.push(entry);
        clusterMaxEnd = Math.max(clusterMaxEnd, entry.endPeriod);
      } else {
        clusters.push(currentCluster);
        currentCluster = [entry];
        clusterMaxEnd = entry.endPeriod;
      }
    });
    if (currentCluster.length) clusters.push(currentCluster);

    const placements = [];
    clusters.forEach(function (cluster) {
      if (cluster.length === 1) {
        placements.push({ entry: cluster[0], col: 0, totalCols: 1 });
        return;
      }
      const colEnds = [];
      const assigned = cluster.map(function (entry) {
        let col = colEnds.findIndex(function (endP) { return endP < entry.startPeriod; });
        if (col === -1) {
          col = colEnds.length;
          colEnds.push(entry.endPeriod);
        } else {
          colEnds[col] = entry.endPeriod;
        }
        return { entry: entry, col: col };
      });
      const totalCols = colEnds.length;
      assigned.forEach(function (a) {
        placements.push({ entry: a.entry, col: a.col, totalCols: totalCols });
      });
    });

    return placements;
  }

  function getOverlapSlotItems(slotKey) {
    return lastOverlapSlotMap[slotKey] || [];
  }

  /** 渲染主课表网格（上午/下午/晚上分区 + 空白格 + 课程与考试卡片） */
  function renderScheduleGrid(semCal, weekObj, resolved) {
    const Store = global.ScheduleStore;
    const ap = Store.state.appearance;
    const showWeekend = ap.showWeekend !== false;
    const gridEl = document.getElementById('schedule-grid');
    gridEl.classList.toggle('hide-weekend', !showWeekend);

    const bell = Store.state.bellSchedule;
    const visibleDays = weekObj ? (showWeekend ? weekObj.days : weekObj.days.slice(0, 5)) : [];
    const dayCount = visibleDays.length;

    // 1. 构建每节次对应的 CSS Grid 行号，并在时段变化处插入“上午/下午/晚上”清晰分隔带
    const rowDefs = []; // { type: 'divider', section, label, periodRange } | { type: 'period', periodObj }
    const periodToGridRow = {};

    // 计算每个大时段包含的节次范围，用于清晰标注（如 “上午 · 第1-5节”）
    const sectionRanges = {};
    bell.forEach(function (p) {
      const sec = p.section || 'morning';
      if (!sectionRanges[sec]) sectionRanges[sec] = { min: p.period, max: p.period };
      sectionRanges[sec].min = Math.min(sectionRanges[sec].min, p.period);
      sectionRanges[sec].max = Math.max(sectionRanges[sec].max, p.period);
    });

    let lastSection = null;
    bell.forEach(function (p) {
      const sec = p.section || 'morning';
      if (sec !== lastSection) {
        const range = sectionRanges[sec];
        rowDefs.push({
          type: 'divider',
          section: sec,
          rangeText: '第' + range.min + (range.max > range.min ? '-' + range.max : '') + '节'
        });
        lastSection = sec;
      }
      rowDefs.push({ type: 'period', periodObj: p });
      periodToGridRow[p.period] = rowDefs.length; // CSS Grid 1-based row index
    });

    // 设置精确的固定行高模板，任何卡片内容都不会撑变形或拉伸节次行高
    gridEl.style.gridTemplateRows = rowDefs
      .map(function (r) {
        return r.type === 'divider' ? '26px' : 'var(--row-height)';
      })
      .join(' ');

    lastOverlapSlotMap = {};
    const htmlParts = [];

    // 2. 渲染时段分隔带、左侧时间轴与空白可点排课格
    rowDefs.forEach(function (row, idx) {
      const gridRow = idx + 1;
      if (row.type === 'divider') {
        const meta = getSectionMeta(row.section);
        htmlParts.push(
          '<div class="section-divider ' + meta.cls + '" style="grid-row:' + gridRow + ';">' +
            '<span class="section-divider-pill">' + meta.label + ' · ' + row.rangeText + '</span>' +
            '<span class="section-divider-line"></span>' +
          '</div>'
        );
        return;
      }

      const p = row.periodObj;
      const timeHtml = ap.showTimeInGrid !== false
        ? '<span class="period-time">' + escapeHtml(p.start) + '</span>' +
          '<span class="period-time">' + escapeHtml(p.end) + '</span>'
        : '';

      htmlParts.push(
        '<div class="time-axis-cell" style="grid-column:1;grid-row:' + gridRow + ';">' +
          '<span class="period-num">' + p.period + '</span>' +
          timeHtml +
        '</div>'
      );

      for (let dIdx = 0; dIdx < dayCount; dIdx++) {
        const dayObj = visibleDays[dIdx];
        const slotCls =
          'grid-slot-cell' +
          (dayObj.isToday ? ' is-today-col' : '') +
          (dayObj.isWeekend ? ' is-weekend-col' : '');
        htmlParts.push(
          '<div class="' + slotCls + '" style="grid-column:' + (dIdx + 2) + ';grid-row:' + gridRow + ';" ' +
            'data-empty-day="' + dayObj.dayOfWeek + '" data-empty-period="' + p.period + '" ' +
            'title="点击在 ' + escapeHtml(dayObj.label) + ' 第' + p.period + '节快速添加课程"></div>'
        );
      }
    });

    // 3. 渲染课程卡片与考试卡片（支持单日重叠并排展示，清晰边界）
    if (weekObj && weekObj.type === 'teaching') {
      for (let dIdx = 0; dIdx < dayCount; dIdx++) {
        const dow = visibleDays[dIdx].dayOfWeek;
        const dayItems = resolved.courses
          .filter(function (c) { return c.dayOfWeek === dow; })
          .concat(resolved.exams.filter(function (e) { return e.dayOfWeek === dow; }));

        const placements = layoutDayEvents(dayItems, dow);

        placements.forEach(function (pl) {
          const entry = pl.entry;
          const item = entry.primary;
          const others = entry.others;
          const hasStack = others.length > 0;
          const rStart = periodToGridRow[item.startPeriod];
          const rEnd = periodToGridRow[item.endPeriod];
          if (!rStart || !rEnd) return;

          const widthPct = 100 / pl.totalCols;
          const leftPct = pl.col * widthPct;
          const wrapStyle =
            'grid-column:' + (dIdx + 2) + ';' +
            'grid-row:' + rStart + ' / ' + (rEnd + 1) + ';' +
            (pl.totalCols > 1
              ? 'width:' + widthPct + '%;margin-left:' + leftPct + '%;'
              : '');

          const wrapCls = 'event-slot-wrapper' + (pl.totalCols > 1 ? ' is-split' : '');
          const stackPeekCls = hasStack ? ' has-stack-peek' : '';

          const otherNames = others
            .map(function (o) { return o.kind === 'exam' ? o.examType + '·' + o.title : o.name; })
            .join('、');
          const stackBarHtml = hasStack
            ? '<div class="overlap-stack-bar" data-overlap-slot="' + esc(entry.slotKey) +
                '" data-overlap-week="' + weekObj.weekNumber +
                '" title="同时段另有重叠日程：' + esc(otherNames) + '（点击查看全部）">' +
                '<span class="overlap-stack-bar-text">重叠+' + others.length + '：' + esc(otherNames) + '</span>' +
                '<span>▾</span>' +
              '</div>'
            : '';

          if (item.kind === 'exam') {
            const locSeat = [
              item.location ? '📍' + item.location : '',
              item.seat ? '🪑' + item.seat : ''
            ].filter(Boolean).join(' · ');

            htmlParts.push(
              '<div class="' + wrapCls + '" style="' + wrapStyle + '">' +
                '<div class="event-slot-inner">' +
                  '<div class="exam-card' + stackPeekCls + '" style="' + buildExamCardStyle(item.color) + '" data-exam-id="' + esc(item.examId) + '">' +
                    '<div class="course-card-top">' +
                      '<div class="course-card-badges">' +
                        '<span class="exam-type-pill">★ ' + esc(item.examType) + '</span>' +
                        '<span class="card-tag card-tag-period">' + formatPeriodRange(item.startPeriod, item.endPeriod) + '</span>' +
                      '</div>' +
                      '<div class="exam-card-title" title="' + esc(item.title) + '">' + esc(item.title) + '</div>' +
                    '</div>' +
                    '<div>' +
                      (locSeat ? '<div class="exam-card-meta"><div title="' + esc(locSeat) + '">' + esc(locSeat) + '</div></div>' : '') +
                      stackBarHtml +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>'
            );
          } else {
            const weekTypeTag =
              item.weekType === 'odd'
                ? '<span class="card-tag card-tag-weektype">单周</span>'
                : item.weekType === 'even'
                ? '<span class="card-tag card-tag-weektype">双周</span>'
                : '';
            const overrideTag = item.hasOverride
              ? '<span class="card-tag card-tag-override" title="本日此节课程已被单独修改">已单改</span>'
              : '';
            const noteTag = item.note
              ? '<span class="card-tag card-tag-note" title="' + esc(item.note) + '">备注</span>'
              : '';

            const metaLines = [];
            if (ap.showLocation !== false && item.location) {
              metaLines.push('<div class="course-meta-line" title="' + esc(item.location) + '">📍' + esc(item.location) + '</div>');
            }
            if (ap.showTeacher !== false && item.teacher) {
              metaLines.push('<div class="course-meta-line teacher" title="' + esc(item.teacher) + '">👤' + esc(item.teacher) + '</div>');
            }

            htmlParts.push(
              '<div class="' + wrapCls + '" style="' + wrapStyle + '">' +
                '<div class="event-slot-inner">' +
                  '<div class="course-card' + stackPeekCls + '" style="' + buildCourseCardStyle(item.color) + '" ' +
                    'data-course-id="' + esc(item.courseId) + '" ' +
                    'data-schedule-id="' + esc(item.scheduleId) + '" ' +
                    'data-week-number="' + item.weekNumber + '">' +
                    '<div class="course-card-top">' +
                      '<div class="course-card-badges">' +
                        '<span class="card-tag card-tag-period">' + formatPeriodRange(item.startPeriod, item.endPeriod) + '</span>' +
                        weekTypeTag +
                        overrideTag +
                        noteTag +
                      '</div>' +
                      '<div class="course-card-name" title="' + esc(item.name) + '">' + esc(item.name) + '</div>' +
                    '</div>' +
                    '<div>' +
                      (metaLines.length ? '<div class="course-card-meta">' + metaLines.join('') + '</div>' : '') +
                      stackBarHtml +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>'
            );
          }
        });
      }
    }

    gridEl.innerHTML = htmlParts.join('');
  }

  /** 主渲染入口 */
  function renderAll() {
    const Store = global.ScheduleStore;
    if (!Store.state) return;

    applyAppearance();

    const yearCal = Store.getActiveYearCalendar();
    const semCal = Store.getActiveSemesterCalendar();
    if (!semCal) return;

    const weekObj = Store.getCurrentWeekObj();
    const resolved =
      weekObj && weekObj.type === 'teaching'
        ? Store.getResolvedWeekItems(semCal.semesterId, weekObj.weekNumber)
        : { courses: [], exams: [], cancelledOverrides: [] };

    renderTopbar(yearCal, semCal, weekObj);
    renderWeekPicker(semCal);
    renderSubbar(semCal, weekObj, resolved);
    renderBreakBanner(semCal, weekObj);
    renderScheduleHeader(weekObj, Store.state.appearance.showWeekend !== false);
    renderScheduleGrid(semCal, weekObj, resolved);
  }

  global.ScheduleRenderer = {
    renderAll: renderAll,
    escapeHtml: escapeHtml,
    formatPeriodRange: formatPeriodRange,
    getOverlapSlotItems: getOverlapSlotItems
  };
})(window);
