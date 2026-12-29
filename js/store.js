/* =========================================================
 * Store - 应用状态管理、默认校历预设与核心业务 CRUD
 * ========================================================= */
(function (global) {
  'use strict';

  const COURSE_COLORS = [
    '#2EC4B6', // 清新青绿
    '#4A90E2', // 晴空蓝
    '#FF6B6B', // 珊瑚红
    '#A27BE5', // 淡紫罗兰
    '#F59E0B', // 琥珀橙
    '#10B981', // 翡翠绿
    '#EC4899', // 樱花粉
    '#6366F1', // 靛蓝
    '#F97316', // 活力橘
    '#14B8A6', // 蓝绿
    '#8B5CF6', // 紫晶
    '#06B6D4', // 湖水青
    '#84CC16', // 青柠绿
    '#E11D48', // 玫瑰红
    '#0EA5E9', // 天蔚蓝
    '#D97706', // 焦糖黄
    '#7C3AED', // 深紫
    '#059669', // 松石绿
    '#DB2777', // 梅红
    '#64748B'  // 莫兰迪灰蓝
  ];

  const EXAM_COLORS = [
    '#DC2626',
    '#EA580C',
    '#B91C1C',
    '#9333EA',
    '#0284C7',
    '#BE123C'
  ];

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  /** 上海中医药大学 2026-2027学年 12节上课时间表（完全还原校历图片） */
  function createShutcmBellSchedule() {
    return [
      { period: 1, start: '08:00', end: '08:40', section: 'morning' },
      { period: 2, start: '08:50', end: '09:30', section: 'morning' },
      { period: 3, start: '09:40', end: '10:20', section: 'morning' },
      { period: 4, start: '10:30', end: '11:10', section: 'morning' },
      { period: 5, start: '11:20', end: '12:00', section: 'morning' },
      { period: 6, start: '13:30', end: '14:10', section: 'afternoon' },
      { period: 7, start: '14:20', end: '15:00', section: 'afternoon' },
      { period: 8, start: '15:10', end: '15:50', section: 'afternoon' },
      { period: 9, start: '16:00', end: '16:40', section: 'afternoon' },
      { period: 10, start: '18:00', end: '18:40', section: 'evening' },
      { period: 11, start: '18:50', end: '19:30', section: 'evening' },
      { period: 12, start: '19:40', end: '20:20', section: 'evening' }
    ];
  }

  /** 学制预设模板 */
  function createAcademicYearPreset(presetKey) {
    if (presetKey === 'two_semester') {
      const yId = uid('ay');
      return {
        id: yId,
        name: '2026-2027学年（标准两学期制）',
        weekNumbering: 'reset',
        semesters: [
          {
            id: uid('sem'),
            name: '第一学期（秋）',
            startDate: '2026-09-07',
            totalWeeks: 18,
            chainAfterPrev: false,
            breaks: []
          },
          {
            id: uid('sem'),
            name: '第二学期（春）',
            startDate: '2027-03-01',
            totalWeeks: 18,
            chainAfterPrev: false,
            breaks: []
          }
        ]
      };
    }

    if (presetKey === 'quarter') {
      return {
        id: uid('ay'),
        name: '2026-2027学年（四学期制）',
        weekNumbering: 'reset',
        semesters: [
          { id: uid('sem'), name: '秋季学期', startDate: '2026-09-14', totalWeeks: 10, chainAfterPrev: false, breaks: [] },
          { id: uid('sem'), name: '冬季学期', startDate: '2027-01-04', totalWeeks: 10, chainAfterPrev: false, breaks: [] },
          { id: uid('sem'), name: '春季学期', startDate: '2027-03-29', totalWeeks: 10, chainAfterPrev: false, breaks: [] },
          { id: uid('sem'), name: '夏季学期', startDate: '2027-06-21', totalWeeks: 8, chainAfterPrev: false, breaks: [] }
        ]
      };
    }

    if (presetKey === 'three_summer') {
      return {
        id: uid('ay'),
        name: '2026-2027学年（两长一短三学期制）',
        weekNumbering: 'reset',
        semesters: [
          { id: uid('sem'), name: '秋季学期', startDate: '2026-09-07', totalWeeks: 16, chainAfterPrev: false, breaks: [] },
          { id: uid('sem'), name: '春季学期', startDate: '2027-02-22', totalWeeks: 16, chainAfterPrev: false, breaks: [] },
          { id: uid('sem'), name: '夏季小学期', startDate: '2027-06-21', totalWeeks: 4, chainAfterPrev: true, breaks: [] }
        ]
      };
    }

    // 默认：上海中医药大学 2026-2027学年（本科三学期制，第二学期内穿插寒假）
    return {
      id: 'ay_shutcm_2026',
      name: '2026-2027学年（三学期制）',
      weekNumbering: 'continuous',
      semesters: [
        {
          id: 'sem_shutcm_1',
          name: '第一学期',
          startDate: '2026-09-14',
          totalWeeks: 15,
          chainAfterPrev: false,
          breaks: []
        },
        {
          id: 'sem_shutcm_2',
          name: '第二学期',
          startDate: '2026-12-28',
          totalWeeks: 15,
          chainAfterPrev: true,
          breaks: [
            {
              id: 'brk_winter_2027',
              name: '寒假',
              startDate: '2027-01-18',
              endDate: '2027-02-21',
              pauseWeekNumber: true
            }
          ]
        },
        {
          id: 'sem_shutcm_3',
          name: '第三学期',
          startDate: '2027-05-17',
          totalWeeks: 10,
          chainAfterPrev: true,
          breaks: []
        }
      ]
    };
  }

  /** 首次打开的友好示例数据（展示相邻课程边界、单双周、考试卡片等，用户可一键清空） */
  function createDefaultState() {
    const defaultYear = createAcademicYearPreset('shutcm_2026');
    const sem1Id = defaultYear.semesters[0].id;
    const sem2Id = defaultYear.semesters[1].id;

    return {
      version: 1,
      activeYearId: defaultYear.id,
      activeSemesterId: sem1Id,
      academicYears: [defaultYear],
      bellSchedule: createShutcmBellSchedule(),
      courses: [
        {
          id: 'c_demo_1',
          semesterId: sem1Id,
          name: '中医基础理论',
          teacher: '王明远',
          location: '教学楼A201',
          note: '每周三小测，请带教材与笔记本',
          color: '#2EC4B6',
          schedules: [
            {
              id: 's_demo_1a',
              dayOfWeek: 1,
              startPeriod: 1,
              endPeriod: 2,
              startWeek: 1,
              endWeek: 14,
              weekType: 'all',
              teacher: '',
              location: '',
              note: ''
            },
            {
              id: 's_demo_1b',
              dayOfWeek: 3,
              startPeriod: 3,
              endPeriod: 4,
              startWeek: 1,
              endWeek: 14,
              weekType: 'all',
              teacher: '',
              location: '教学楼A201',
              note: ''
            }
          ]
        },
        {
          id: 'c_demo_2',
          semesterId: sem1Id,
          name: '正常人体解剖学',
          teacher: '李静怡',
          location: '实验楼B304',
          note: '实验课请自备白大褂',
          color: '#4A90E2',
          schedules: [
            {
              id: 's_demo_2a',
              dayOfWeek: 1,
              startPeriod: 3,
              endPeriod: 4,
              startWeek: 1,
              endWeek: 14,
              weekType: 'all',
              teacher: '',
              location: '',
              note: ''
            },
            {
              id: 's_demo_2b',
              dayOfWeek: 4,
              startPeriod: 6,
              endPeriod: 8,
              startWeek: 1,
              endWeek: 14,
              weekType: 'odd',
              teacher: '',
              location: '解剖实验室202',
              note: '单周实验课'
            }
          ]
        },
        {
          id: 'c_demo_3',
          semesterId: sem1Id,
          name: '中药学',
          teacher: '陈思源',
          location: '教学楼C105',
          note: '重点记忆各味药性味归经',
          color: '#F59E0B',
          schedules: [
            {
              id: 's_demo_3a',
              dayOfWeek: 2,
              startPeriod: 1,
              endPeriod: 2,
              startWeek: 1,
              endWeek: 14,
              weekType: 'all',
              teacher: '',
              location: '',
              note: ''
            },
            {
              id: 's_demo_3b',
              dayOfWeek: 5,
              startPeriod: 6,
              endPeriod: 7,
              startWeek: 2,
              endWeek: 14,
              weekType: 'even',
              teacher: '',
              location: '标本馆101',
              note: '双周认药实训'
            }
          ]
        },
        {
          id: 'c_demo_4',
          semesterId: sem2Id,
          name: '方剂学',
          teacher: '周清扬',
          location: '教学楼A305',
          note: '跨寒假连续排课（第16-29周）',
          color: '#A27BE5',
          schedules: [
            {
              id: 's_demo_4a',
              dayOfWeek: 2,
              startPeriod: 3,
              endPeriod: 4,
              startWeek: 16,
              endWeek: 29,
              weekType: 'all',
              teacher: '',
              location: '',
              note: ''
            }
          ]
        }
      ],
      overrides: [],
      exams: [
        {
          id: 'ex_demo_1',
          semesterId: sem1Id,
          title: '中医基础理论',
          examType: '期末考试',
          weekNumber: 15,
          dayOfWeek: 2,
          startPeriod: 1,
          endPeriod: 2,
          location: '教学楼A101',
          seat: '18号',
          note: '闭卷考试，请携带学生证与校园卡',
          color: '#DC2626'
        }
      ],
      appearance: {
        bgImageEnabled: false,
        bgOpacity: 0.32,
        bgBlur: 2,
        cardOpacity: 0.94,
        showTimeInGrid: true,
        showTeacher: true,
        showLocation: true,
        showWeekend: true
      }
    };
  }

  /** 应用状态管理器 */
  const Store = {
    state: null,
    bgImageDataUrl: null,
    currentCalendarWeekIndex: 0,
    listeners: [],

    init: function () {
      const saved = global.ScheduleStorage.loadState();
      if (saved && Array.isArray(saved.academicYears) && saved.academicYears.length > 0) {
        this.state = this._migrate(saved);
      } else {
        this.state = createDefaultState();
        this.persist();
      }
      // 自动定位到“今天”所在学年/学期/周次（如果落在校历内）
      this.jumpToToday(true);
      return global.ScheduleStorage.loadBackgroundImage().then((dataUrl) => {
        this.bgImageDataUrl = dataUrl;
        this.notify();
      });
    },

    _migrate: function (s) {
      const def = createDefaultState();
      return {
        version: 1,
        activeYearId: s.activeYearId || s.academicYears[0].id,
        activeSemesterId: s.activeSemesterId || (s.academicYears[0].semesters[0] && s.academicYears[0].semesters[0].id),
        academicYears: s.academicYears,
        bellSchedule: Array.isArray(s.bellSchedule) && s.bellSchedule.length ? s.bellSchedule : def.bellSchedule,
        courses: Array.isArray(s.courses) ? s.courses : [],
        overrides: Array.isArray(s.overrides) ? s.overrides : [],
        exams: Array.isArray(s.exams) ? s.exams : [],
        appearance: Object.assign({}, def.appearance, s.appearance || {})
      };
    },

    subscribe: function (fn) {
      this.listeners.push(fn);
    },

    notify: function () {
      this.listeners.forEach(function (fn) {
        try { fn(); } catch (e) { console.error(e); }
      });
    },

    persist: function () {
      global.ScheduleStorage.saveState(this.state);
    },

    getActiveYear: function () {
      const list = this.state.academicYears;
      return list.find((y) => y.id === this.state.activeYearId) || list[0];
    },

    getActiveYearCalendar: function () {
      return global.CalendarEngine.generateAcademicYearCalendar(this.getActiveYear());
    },

    getActiveSemesterCalendar: function () {
      const yCal = this.getActiveYearCalendar();
      return yCal.semesters.find((s) => s.semesterId === this.state.activeSemesterId) || yCal.semesters[0];
    },

    getCurrentWeekObj: function () {
      const semCal = this.getActiveSemesterCalendar();
      if (!semCal || !semCal.calendarWeeks.length) return null;
      const idx = Math.max(0, Math.min(this.currentCalendarWeekIndex, semCal.calendarWeeks.length - 1));
      this.currentCalendarWeekIndex = idx;
      return semCal.calendarWeeks[idx];
    },

    setActiveSemester: function (yearId, semesterId, weekIndex) {
      this.state.activeYearId = yearId;
      this.state.activeSemesterId = semesterId;
      const semCal = this.getActiveSemesterCalendar();
      if (typeof weekIndex === 'number' && semCal) {
        this.currentCalendarWeekIndex = Math.max(0, Math.min(weekIndex, semCal.calendarWeeks.length - 1));
      } else if (semCal) {
        // 优先跳到本周，否则跳到该学期第1个教学周
        const todayIdx = semCal.calendarWeeks.findIndex((w) => w.isCurrentWeek);
        this.currentCalendarWeekIndex = todayIdx >= 0 ? todayIdx : 0;
      } else {
        this.currentCalendarWeekIndex = 0;
      }
      this.persist();
      this.notify();
    },

    setCalendarWeekIndex: function (idx) {
      const semCal = this.getActiveSemesterCalendar();
      if (!semCal) return;
      this.currentCalendarWeekIndex = Math.max(0, Math.min(idx, semCal.calendarWeeks.length - 1));
      this.notify();
    },

    jumpToTeachingWeek: function (semesterId, weekNumber) {
      for (let y = 0; y < this.state.academicYears.length; y++) {
        const ay = this.state.academicYears[y];
        const cal = global.CalendarEngine.generateAcademicYearCalendar(ay);
        const semCal = cal.semesters.find((s) => s.semesterId === semesterId);
        if (semCal) {
          const idx = semCal.calendarWeeks.findIndex((w) => w.type === 'teaching' && w.weekNumber === weekNumber);
          if (idx >= 0) {
            this.state.activeYearId = ay.id;
            this.state.activeSemesterId = semesterId;
            this.currentCalendarWeekIndex = idx;
            this.persist();
            this.notify();
            return true;
          }
        }
      }
      return false;
    },

    jumpToToday: function (silent) {
      const loc = global.CalendarEngine.locateDate(this.state.academicYears);
      if (loc) {
        this.state.activeYearId = loc.yearId;
        this.state.activeSemesterId = loc.semesterId;
        this.currentCalendarWeekIndex = loc.calendarWeekIndex;
        if (!silent) {
          this.persist();
          this.notify();
        }
        return true;
      }
      this.currentCalendarWeekIndex = 0;
      if (!silent) this.notify();
      return false;
    },

    /* ---------------- 课程 CRUD ---------------- */
    getSemesterCourses: function (semesterId) {
      return this.state.courses.filter((c) => c.semesterId === semesterId);
    },

    getCourseById: function (courseId) {
      return this.state.courses.find((c) => c.id === courseId) || null;
    },

    saveCourse: function (courseData) {
      const idx = this.state.courses.findIndex((c) => c.id === courseData.id);
      if (idx >= 0) {
        this.state.courses[idx] = courseData;
      } else {
        courseData.id = courseData.id || uid('c');
        this.state.courses.push(courseData);
      }
      this.persist();
      this.notify();
      return courseData;
    },

    deleteCourse: function (courseId) {
      this.state.courses = this.state.courses.filter((c) => c.id !== courseId);
      this.state.overrides = this.state.overrides.filter((o) => o.courseId !== courseId);
      this.persist();
      this.notify();
    },

    clearSemesterData: function (semesterId) {
      this.state.courses = this.state.courses.filter((c) => c.semesterId !== semesterId);
      this.state.overrides = this.state.overrides.filter((o) => o.semesterId !== semesterId);
      this.state.exams = this.state.exams.filter((e) => e.semesterId !== semesterId);
      this.persist();
      this.notify();
    },

    /* ---------------- 单次课独立编辑（补充项） ---------------- */
    findOverride: function (semesterId, courseId, scheduleId, weekNumber) {
      return (
        this.state.overrides.find(
          (o) =>
            o.semesterId === semesterId &&
            o.courseId === courseId &&
            o.scheduleId === scheduleId &&
            o.weekNumber === weekNumber
        ) || null
      );
    },

    saveOverride: function (ov) {
      const idx = this.state.overrides.findIndex(
        (o) =>
          o.semesterId === ov.semesterId &&
          o.courseId === ov.courseId &&
          o.scheduleId === ov.scheduleId &&
          o.weekNumber === ov.weekNumber
      );
      if (idx >= 0) {
        this.state.overrides[idx] = Object.assign({}, this.state.overrides[idx], ov);
      } else {
        ov.id = ov.id || uid('ov');
        this.state.overrides.push(ov);
      }
      this.persist();
      this.notify();
    },

    removeOverride: function (semesterId, courseId, scheduleId, weekNumber) {
      this.state.overrides = this.state.overrides.filter(
        (o) =>
          !(
            o.semesterId === semesterId &&
            o.courseId === courseId &&
            o.scheduleId === scheduleId &&
            o.weekNumber === weekNumber
          )
      );
      this.persist();
      this.notify();
    },

    /* ---------------- 考试 CRUD ---------------- */
    getSemesterExams: function (semesterId) {
      return this.state.exams
        .filter((e) => e.semesterId === semesterId)
        .slice()
        .sort(function (a, b) {
          if (a.weekNumber !== b.weekNumber) return a.weekNumber - b.weekNumber;
          if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
          return a.startPeriod - b.startPeriod;
        });
    },

    getExamById: function (examId) {
      return this.state.exams.find((e) => e.id === examId) || null;
    },

    saveExam: function (examData) {
      const idx = this.state.exams.findIndex((e) => e.id === examData.id);
      if (idx >= 0) {
        this.state.exams[idx] = examData;
      } else {
        examData.id = examData.id || uid('ex');
        this.state.exams.push(examData);
      }
      this.persist();
      this.notify();
      return examData;
    },

    deleteExam: function (examId) {
      this.state.exams = this.state.exams.filter((e) => e.id !== examId);
      this.persist();
      this.notify();
    },

    /* ---------------- 上课时间表 ---------------- */
    saveBellSchedule: function (periods) {
      this.state.bellSchedule = periods.map(function (p, i) {
        return {
          period: i + 1,
          start: p.start,
          end: p.end,
          section: p.section || (i < 5 ? 'morning' : i < 9 ? 'afternoon' : 'evening')
        };
      });
      this.persist();
      this.notify();
    },

    /* ---------------- 学制与校历管理 ---------------- */
    saveAcademicYear: function (yearObj) {
      const idx = this.state.academicYears.findIndex((y) => y.id === yearObj.id);
      if (idx >= 0) {
        this.state.academicYears[idx] = yearObj;
      } else {
        yearObj.id = yearObj.id || uid('ay');
        this.state.academicYears.push(yearObj);
      }
      // 确保 activeSemesterId 仍然有效
      if (this.state.activeYearId === yearObj.id) {
        const exists = yearObj.semesters.some((s) => s.id === this.state.activeSemesterId);
        if (!exists && yearObj.semesters.length) {
          this.state.activeSemesterId = yearObj.semesters[0].id;
          this.currentCalendarWeekIndex = 0;
        }
      }
      this.persist();
      this.notify();
    },

    deleteAcademicYear: function (yearId) {
      if (this.state.academicYears.length <= 1) return false;
      const target = this.state.academicYears.find((y) => y.id === yearId);
      if (!target) return false;
      const removedSemIds = target.semesters.map((s) => s.id);
      this.state.academicYears = this.state.academicYears.filter((y) => y.id !== yearId);
      this.state.courses = this.state.courses.filter((c) => !removedSemIds.includes(c.semesterId));
      this.state.overrides = this.state.overrides.filter((o) => !removedSemIds.includes(o.semesterId));
      this.state.exams = this.state.exams.filter((e) => !removedSemIds.includes(e.semesterId));
      if (this.state.activeYearId === yearId) {
        this.state.activeYearId = this.state.academicYears[0].id;
        this.state.activeSemesterId = this.state.academicYears[0].semesters[0].id;
        this.currentCalendarWeekIndex = 0;
      }
      this.persist();
      this.notify();
      return true;
    },

    /* ---------------- 外观与背景图 ---------------- */
    updateAppearance: function (patch) {
      this.state.appearance = Object.assign({}, this.state.appearance, patch);
      this.persist();
      this.notify();
    },

    setBackgroundImage: function (dataUrl) {
      this.bgImageDataUrl = dataUrl;
      this.state.appearance.bgImageEnabled = Boolean(dataUrl);
      this.persist();
      return global.ScheduleStorage.saveBackgroundImage(dataUrl).then(() => {
        this.notify();
      });
    },

    /* ---------------- 冲突检测 ---------------- */
    findConflictsForCourse: function (semesterId, candidateSchedules, excludeCourseId) {
      const conflicts = [];
      const existing = this.getSemesterCourses(semesterId).filter((c) => c.id !== excludeCourseId);
      candidateSchedules.forEach(function (cand) {
        const candWeeks = global.CalendarEngine.getActiveWeekNumbers(cand.startWeek, cand.endWeek, cand.weekType);
        existing.forEach(function (course) {
          (course.schedules || []).forEach(function (sch) {
            if (sch.dayOfWeek !== cand.dayOfWeek) return;
            const periodOverlap = !(cand.endPeriod < sch.startPeriod || cand.startPeriod > sch.endPeriod);
            if (!periodOverlap) return;
            const schWeeks = global.CalendarEngine.getActiveWeekNumbers(sch.startWeek, sch.endWeek, sch.weekType);
            const commonWeeks = candWeeks.filter((w) => schWeeks.includes(w));
            if (commonWeeks.length > 0) {
              conflicts.push({
                courseName: course.name,
                dayOfWeek: cand.dayOfWeek,
                startPeriod: Math.max(cand.startPeriod, sch.startPeriod),
                endPeriod: Math.min(cand.endPeriod, sch.endPeriod),
                weeks: commonWeeks
              });
            }
          });
        });
      });
      return conflicts;
    },

    /* ---------------- 计算某周所有展示项（课程 + 单次覆写 + 考试） ---------------- */
    getResolvedWeekItems: function (semesterId, weekNumber) {
      if (weekNumber === null || weekNumber === undefined) {
        return { courses: [], exams: [], cancelledOverrides: [] };
      }

      const maxPeriod = this.state.bellSchedule.length || 12;
      const courses = this.getSemesterCourses(semesterId);
      const resolvedCourses = [];
      const cancelledOverrides = [];

      courses.forEach((course) => {
        (course.schedules || []).forEach((sch) => {
          if (!global.CalendarEngine.isScheduleActiveInWeek(sch, weekNumber)) return;
          const ov = this.findOverride(semesterId, course.id, sch.id, weekNumber);
          if (ov && ov.cancelled) {
            cancelledOverrides.push({
              course: course,
              schedule: sch,
              override: ov
            });
            return;
          }

          const startP = Math.max(1, Math.min(maxPeriod, (ov && ov.startPeriod) || sch.startPeriod));
          const endP = Math.max(startP, Math.min(maxPeriod, (ov && ov.endPeriod) || sch.endPeriod));
          const dayOfWeek = (ov && ov.dayOfWeek) || sch.dayOfWeek;

          resolvedCourses.push({
            kind: 'course',
            courseId: course.id,
            scheduleId: sch.id,
            weekNumber: weekNumber,
            name: ov && ov.name !== null && ov.name !== undefined && ov.name !== '' ? ov.name : course.name,
            teacher:
              ov && ov.teacher !== null && ov.teacher !== undefined
                ? ov.teacher
                : sch.teacher || course.teacher || '',
            location:
              ov && ov.location !== null && ov.location !== undefined
                ? ov.location
                : sch.location || course.location || '',
            note:
              ov && ov.note !== null && ov.note !== undefined
                ? ov.note
                : sch.note || course.note || '',
            color: (ov && ov.color) || course.color || COURSE_COLORS[0],
            dayOfWeek: dayOfWeek,
            startPeriod: startP,
            endPeriod: endP,
            startWeek: sch.startWeek,
            endWeek: sch.endWeek,
            weekType: sch.weekType || 'all',
            hasOverride: Boolean(ov),
            override: ov || null
          });
        });
      });

      const exams = this.getSemesterExams(semesterId)
        .filter((ex) => ex.weekNumber === weekNumber)
        .map((ex) => ({
          kind: 'exam',
          examId: ex.id,
          title: ex.title,
          examType: ex.examType || '期末考试',
          weekNumber: ex.weekNumber,
          dayOfWeek: ex.dayOfWeek,
          startPeriod: Math.max(1, Math.min(maxPeriod, ex.startPeriod)),
          endPeriod: Math.max(ex.startPeriod, Math.min(maxPeriod, ex.endPeriod)),
          location: ex.location || '',
          seat: ex.seat || '',
          note: ex.note || '',
          color: ex.color || EXAM_COLORS[0]
        }));

      return {
        courses: resolvedCourses,
        exams: exams,
        cancelledOverrides: cancelledOverrides
      };
    },

    /* ---------------- 导出/导入备份 ---------------- */
    exportJSON: function () {
      return JSON.stringify(this.state, null, 2);
    },

    importJSON: function (jsonText) {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !Array.isArray(parsed.academicYears) || !parsed.academicYears.length) {
        throw new Error('无效的课表备份文件格式');
      }
      this.state = this._migrate(parsed);
      this.persist();
      this.jumpToToday(true);
      this.notify();
    }
  };

  global.ScheduleStore = Store;
  global.SCHEDULE_PRESETS = {
    COURSE_COLORS: COURSE_COLORS,
    EXAM_COLORS: EXAM_COLORS,
    uid: uid,
    createShutcmBellSchedule: createShutcmBellSchedule,
    createAcademicYearPreset: createAcademicYearPreset
  };
})(window);
