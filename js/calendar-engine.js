/* =========================================================
 * CalendarEngine - 多学制 & 学期内穿插假期 校历日期计算引擎
 * 零外部依赖，纯本地计算，无时区偏移问题
 * ========================================================= */
(function (global) {
  'use strict';

  const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /** 将 YYYY-MM-DD 解析为本地中午12点 Date，避免夏令时与UTC偏移 */
  function parseYMD(str) {
    if (!str || typeof str !== 'string') return null;
    const parts = str.trim().split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function formatYMD(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return '';
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function formatMD(date) {
    return (date.getMonth() + 1) + '月' + date.getDate() + '日';
  }

  function formatShortMD(date) {
    return (date.getMonth() + 1) + '/' + date.getDate();
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12, 0, 0, 0);
    return d;
  }

  function diffDays(a, b) {
    const msPerDay = 86400000;
    const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcB - utcA) / msPerDay);
  }

  /** 返回日期所在周的周一 (周一=1 .. 周日=7) */
  function getMondayOfWeek(date) {
    const jsDay = date.getDay(); // 0=Sun, 1=Mon..6=Sat
    const offset = jsDay === 0 ? -6 : 1 - jsDay;
    return addDays(date, offset);
  }

  function getTodayLocal() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  }

  function isSameYMD(a, b) {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  /** 计算某天落在哪个假期内（如有） */
  function findBreakForDate(date, breaks) {
    if (!breaks || !breaks.length) return null;
    const t = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    for (let i = 0; i < breaks.length; i++) {
      const b = breaks[i];
      const s = parseYMD(b.startDate);
      const e = parseYMD(b.endDate);
      if (!s || !e) continue;
      const ts = Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
      const te = Date.UTC(e.getFullYear(), e.getMonth(), e.getDate());
      if (t >= ts && t <= te) {
        return b;
      }
    }
    return null;
  }

  /**
   * 检测某自然周是否属于“暂停教学周次”的假期周
   * 规则：周一到周五（5个工作日）中有 >= 4 天落在该假期内，则整周视为假期周
   */
  function detectPausedBreakWeek(weekMonday, breaks) {
    if (!breaks || !breaks.length) return null;
    for (let i = 0; i < breaks.length; i++) {
      const b = breaks[i];
      if (b.pauseWeekNumber === false) continue;
      const s = parseYMD(b.startDate);
      const e = parseYMD(b.endDate);
      if (!s || !e) continue;
      let overlap = 0;
      for (let d = 0; d < 5; d++) {
        const day = addDays(weekMonday, d);
        if (diffDays(s, day) >= 0 && diffDays(day, e) >= 0) {
          overlap++;
        }
      }
      if (overlap >= 4) {
        return b;
      }
    }
    return null;
  }

  /** 生成一周7天的日期信息 */
  function buildWeekDays(weekMonday, breaks, today) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekMonday, i);
      const brk = findBreakForDate(d, breaks);
      days.push({
        dayOfWeek: i + 1, // 1=周一 .. 7=周日
        label: WEEKDAY_LABELS[i],
        shortLabel: WEEKDAY_SHORT[i],
        date: d,
        ymd: formatYMD(d),
        month: d.getMonth() + 1,
        day: d.getDate(),
        isToday: isSameYMD(d, today),
        isWeekend: i >= 5,
        breakName: brk ? brk.name : null
      });
    }
    return days;
  }

  /**
   * 为整个学年生成完整的学期与周次表
   * 支持：
   * - 任意数量学期（两学期、三学期、四学期、自定义）
   * - 连续周次（如1-15, 16-30, 31-40）或每学期重置从第1周开始
   * - 自动衔接上一学期（chainAfterPrev）或手动指定开始日期
   * - 学期内穿插一个或多个寒暑假/假期（自动暂停并顺延后续教学周次）
   */
  function generateAcademicYearCalendar(academicYear, todayDate) {
    const today = todayDate || getTodayLocal();
    const continuous = academicYear.weekNumbering !== 'reset';
    let globalWeekCounter = 1;
    let prevSemesterSunday = null;

    const semesterResults = (academicYear.semesters || []).map(function (sem, idx) {
      const totalWeeks = Math.max(1, Math.min(60, parseInt(sem.totalWeeks, 10) || 15));
      let startMonday;
      if (idx > 0 && sem.chainAfterPrev && prevSemesterSunday) {
        startMonday = addDays(prevSemesterSunday, 1);
      } else {
        const parsed = parseYMD(sem.startDate) || today;
        startMonday = getMondayOfWeek(parsed);
      }

      const breaks = Array.isArray(sem.breaks) ? sem.breaks : [];
      const calendarWeeks = [];
      const teachingWeeks = [];
      const breakWeekCounters = {};

      let cursorMonday = startMonday;
      let teachingCount = 0;
      let guard = 0;
      const maxCalendarWeeks = totalWeeks + 60;

      while (teachingCount < totalWeeks && guard < maxCalendarWeeks) {
        guard++;
        const weekSunday = addDays(cursorMonday, 6);
        const days = buildWeekDays(cursorMonday, breaks, today);
        const pausedBreak = detectPausedBreakWeek(cursorMonday, breaks);

        const firstMonth = days[0].month;
        const lastMonth = days[6].month;
        const monthLabel = firstMonth === lastMonth ? firstMonth + '月' : firstMonth + '/' + lastMonth + '月';
        const isCurrentWeek = days.some(function (d) { return d.isToday; });

        if (pausedBreak) {
          breakWeekCounters[pausedBreak.id] = (breakWeekCounters[pausedBreak.id] || 0) + 1;
          calendarWeeks.push({
            index: calendarWeeks.length,
            type: 'break',
            semesterId: sem.id,
            semesterName: sem.name,
            breakId: pausedBreak.id,
            breakName: pausedBreak.name || '假期',
            breakWeekIndex: breakWeekCounters[pausedBreak.id],
            weekNumber: null,
            localWeekIndex: null,
            startDate: formatYMD(cursorMonday),
            endDate: formatYMD(weekSunday),
            rangeLabel: formatMD(cursorMonday) + ' - ' + formatMD(weekSunday),
            shortRangeLabel: formatShortMD(cursorMonday) + '-' + formatShortMD(weekSunday),
            monthLabel: monthLabel,
            isCurrentWeek: isCurrentWeek,
            days: days
          });
        } else {
          teachingCount++;
          const weekNum = continuous ? globalWeekCounter++ : teachingCount;
          const weekObj = {
            index: calendarWeeks.length,
            type: 'teaching',
            semesterId: sem.id,
            semesterName: sem.name,
            breakId: null,
            breakName: null,
            breakWeekIndex: null,
            weekNumber: weekNum,
            localWeekIndex: teachingCount,
            startDate: formatYMD(cursorMonday),
            endDate: formatYMD(weekSunday),
            rangeLabel: formatMD(cursorMonday) + ' - ' + formatMD(weekSunday),
            shortRangeLabel: formatShortMD(cursorMonday) + '-' + formatShortMD(weekSunday),
            monthLabel: monthLabel,
            isCurrentWeek: isCurrentWeek,
            days: days
          };
          calendarWeeks.push(weekObj);
          teachingWeeks.push(weekObj);
        }

        prevSemesterSunday = weekSunday;
        cursorMonday = addDays(cursorMonday, 7);
      }

      const effectiveStart = calendarWeeks.length ? calendarWeeks[0].startDate : formatYMD(startMonday);
      const effectiveEnd = calendarWeeks.length ? calendarWeeks[calendarWeeks.length - 1].endDate : effectiveStart;
      const minWeek = teachingWeeks.length ? teachingWeeks[0].weekNumber : 1;
      const maxWeek = teachingWeeks.length ? teachingWeeks[teachingWeeks.length - 1].weekNumber : totalWeeks;

      return {
        semester: sem,
        semesterId: sem.id,
        name: sem.name,
        totalWeeks: totalWeeks,
        effectiveStartDate: effectiveStart,
        effectiveEndDate: effectiveEnd,
        minWeekNumber: minWeek,
        maxWeekNumber: maxWeek,
        calendarWeeks: calendarWeeks,
        teachingWeeks: teachingWeeks,
        breakWeeksCount: calendarWeeks.length - teachingWeeks.length
      };
    });

    return {
      academicYear: academicYear,
      semesters: semesterResults
    };
  }

  /** 查找指定日期落在哪个学年、学期、周次 */
  function locateDate(academicYears, targetDate) {
    const target = targetDate || getTodayLocal();
    const targetYMD = formatYMD(target);
    for (let y = 0; y < academicYears.length; y++) {
      const cal = generateAcademicYearCalendar(academicYears[y], target);
      for (let s = 0; s < cal.semesters.length; s++) {
        const semCal = cal.semesters[s];
        for (let w = 0; w < semCal.calendarWeeks.length; w++) {
          const wk = semCal.calendarWeeks[w];
          if (targetYMD >= wk.startDate && targetYMD <= wk.endDate) {
            return {
              yearId: academicYears[y].id,
              semesterId: semCal.semesterId,
              calendarWeekIndex: w,
              week: wk
            };
          }
        }
      }
    }
    return null;
  }

  /** 判断某课程排课时间段是否在指定教学周次生效 */
  function isScheduleActiveInWeek(schedule, weekNumber) {
    if (weekNumber === null || weekNumber === undefined) return false;
    const startW = parseInt(schedule.startWeek, 10);
    const endW = parseInt(schedule.endWeek, 10);
    if (isNaN(startW) || isNaN(endW)) return false;
    if (weekNumber < startW || weekNumber > endW) return false;
    const type = schedule.weekType || 'all';
    if (type === 'odd') return Math.abs(weekNumber) % 2 === 1;
    if (type === 'even') return Math.abs(weekNumber) % 2 === 0;
    return true;
  }

  /** 返回该时间段生效的所有周次列表（用于表单预览与冲突检测） */
  function getActiveWeekNumbers(startWeek, endWeek, weekType) {
    const s = parseInt(startWeek, 10);
    const e = parseInt(endWeek, 10);
    if (isNaN(s) || isNaN(e) || s > e) return [];
    const list = [];
    for (let w = s; w <= e; w++) {
      if (weekType === 'odd' && Math.abs(w) % 2 !== 1) continue;
      if (weekType === 'even' && Math.abs(w) % 2 !== 0) continue;
      list.push(w);
    }
    return list;
  }

  global.CalendarEngine = {
    WEEKDAY_LABELS: WEEKDAY_LABELS,
    WEEKDAY_SHORT: WEEKDAY_SHORT,
    parseYMD: parseYMD,
    formatYMD: formatYMD,
    formatMD: formatMD,
    formatShortMD: formatShortMD,
    addDays: addDays,
    diffDays: diffDays,
    getMondayOfWeek: getMondayOfWeek,
    getTodayLocal: getTodayLocal,
    generateAcademicYearCalendar: generateAcademicYearCalendar,
    locateDate: locateDate,
    isScheduleActiveInWeek: isScheduleActiveInWeek,
    getActiveWeekNumbers: getActiveWeekNumbers
  };
})(window);
