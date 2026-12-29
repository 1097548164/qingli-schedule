/* =========================================================
 * App - 事件绑定、交互协调与启动入口
 * ========================================================= */
(function (global) {
  'use strict';

  function initApp() {
    const Store = global.ScheduleStore;
    const Renderer = global.ScheduleRenderer;
    const Modals = global.ScheduleModals;
    const SettingsModals = global.ScheduleSettingsModals;

    Store.subscribe(function () {
      Renderer.renderAll();
    });

    // 初始化本地状态与背景图片
    Store.init().then(function () {
      Renderer.renderAll();
    });

    const weekPickerBtn = document.getElementById('btn-week-picker');
    const weekPopover = document.getElementById('week-picker-popover');

    function closeWeekPopover() {
      weekPopover.classList.add('hidden');
      weekPickerBtn.classList.remove('open');
    }

    function toggleWeekPopover() {
      const opening = weekPopover.classList.contains('hidden');
      weekPopover.classList.toggle('hidden', !opening);
      weekPickerBtn.classList.toggle('open', opening);
    }

    // 顶部栏按钮绑定
    document.getElementById('btn-year-label').addEventListener('click', function () {
      closeWeekPopover();
      SettingsModals.openAcademicSystemModal();
    });

    function handleSemesterTabClick(e) {
      const tab = e.target.closest('[data-sem-id]');
      if (!tab) return;
      closeWeekPopover();
      const semId = tab.getAttribute('data-sem-id');
      Store.setActiveSemester(Store.getActiveYear().id, semId);
    }

    document.getElementById('semester-tabs').addEventListener('click', handleSemesterTabClick);
    const mobileSemTabs = document.getElementById('mobile-semester-tabs');
    if (mobileSemTabs) mobileSemTabs.addEventListener('click', handleSemesterTabClick);

    // 手机端侧滑菜单抽屉
    const drawerRoot = document.getElementById('mobile-drawer-root');
    function openMobileDrawer() {
      closeWeekPopover();
      if (drawerRoot) drawerRoot.classList.remove('hidden');
    }
    function closeMobileDrawer() {
      if (drawerRoot) drawerRoot.classList.add('hidden');
    }

    const mobileMenuBtn = document.getElementById('btn-mobile-menu');
    if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', openMobileDrawer);
    const closeDrawerBtn = document.getElementById('btn-close-drawer');
    if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeMobileDrawer);
    const drawerBackdrop = document.getElementById('mobile-drawer-backdrop');
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeMobileDrawer);

    if (drawerRoot) {
      drawerRoot.addEventListener('click', function (e) {
        const item = e.target.closest('[data-drawer-action]');
        if (!item) return;
        const action = item.getAttribute('data-drawer-action');
        closeMobileDrawer();
        if (action === 'add-course') Modals.openCourseModal();
        else if (action === 'exams') Modals.openExamModal();
        else if (action === 'courses') Modals.openCourseListModal();
        else if (action === 'bell') SettingsModals.openBellScheduleModal();
        else if (action === 'academic') SettingsModals.openAcademicSystemModal();
        else if (action === 'appearance') SettingsModals.openAppearanceModal();
        else if (action === 'pwa-install') SettingsModals.openPwaInstallModal();
      });
    }

    // 手机端左右滑动课表快速切换上一周 / 下一周
    const boardEl = document.getElementById('schedule-board');
    let touchStartX = 0;
    let touchStartY = 0;
    let touchActive = false;

    function triggerSwipeAnimation(dirClass) {
      boardEl.classList.remove('swipe-left', 'swipe-right');
      void boardEl.offsetWidth;
      boardEl.classList.add(dirClass);
    }

    boardEl.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchActive = true;
    }, { passive: true });

    boardEl.addEventListener('touchend', function (e) {
      if (!touchActive || !e.changedTouches || !e.changedTouches.length) return;
      touchActive = false;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      // 仅当水平滑动超过 58px 且明显偏向水平方向时切换周次，避免干扰上下滚动
      if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const semCal = Store.getActiveSemesterCalendar();
        if (!semCal) return;
        if (dx < 0 && Store.currentCalendarWeekIndex < semCal.calendarWeeks.length - 1) {
          Store.setCalendarWeekIndex(Store.currentCalendarWeekIndex + 1);
          triggerSwipeAnimation('swipe-left');
        } else if (dx > 0 && Store.currentCalendarWeekIndex > 0) {
          Store.setCalendarWeekIndex(Store.currentCalendarWeekIndex - 1);
          triggerSwipeAnimation('swipe-right');
        }
      }
    }, { passive: true });

    document.getElementById('btn-prev-week').addEventListener('click', function () {
      closeWeekPopover();
      Store.setCalendarWeekIndex(Store.currentCalendarWeekIndex - 1);
    });

    document.getElementById('btn-next-week').addEventListener('click', function () {
      closeWeekPopover();
      Store.setCalendarWeekIndex(Store.currentCalendarWeekIndex + 1);
    });

    weekPickerBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleWeekPopover();
    });

    document.getElementById('week-picker-grid').addEventListener('click', function (e) {
      const chip = e.target.closest('[data-week-index]');
      if (!chip) return;
      const idx = parseInt(chip.getAttribute('data-week-index'), 10);
      Store.setCalendarWeekIndex(idx);
      closeWeekPopover();
    });

    function handleJumpToday() {
      closeWeekPopover();
      const found = Store.jumpToToday(false);
      if (found) {
        Modals.showToast('已跳转至今天所在周');
      } else {
        Modals.showToast('当前日期不在已设校历范围内，已显示本学期第 1 周');
      }
    }

    document.getElementById('btn-popover-today').addEventListener('click', handleJumpToday);
    document.getElementById('btn-back-today').addEventListener('click', handleJumpToday);
    const mobileTodayBtn = document.getElementById('btn-mobile-today');
    if (mobileTodayBtn) mobileTodayBtn.addEventListener('click', handleJumpToday);

    // 右侧主要功能按钮
    document.getElementById('btn-add-course').addEventListener('click', function () {
      closeWeekPopover();
      Modals.openCourseModal();
    });

    document.getElementById('btn-open-exams').addEventListener('click', function () {
      closeWeekPopover();
      Modals.openExamModal();
    });

    document.getElementById('btn-open-courses').addEventListener('click', function () {
      closeWeekPopover();
      Modals.openCourseListModal();
    });

    document.getElementById('btn-open-bell').addEventListener('click', function () {
      closeWeekPopover();
      SettingsModals.openBellScheduleModal();
    });

    document.getElementById('btn-open-academic').addEventListener('click', function () {
      closeWeekPopover();
      SettingsModals.openAcademicSystemModal();
    });

    document.getElementById('btn-open-appearance').addEventListener('click', function () {
      closeWeekPopover();
      SettingsModals.openAppearanceModal();
    });

    // 副状态栏：恢复本周停课按钮
    document.getElementById('subbar-summary').addEventListener('click', function (e) {
      const btn = e.target.closest('#btn-show-cancelled');
      if (!btn) return;
      const wk = Store.getCurrentWeekObj();
      if (wk && wk.type === 'teaching') {
        Modals.openCancelledListModal(wk.weekNumber);
      }
    });

    // 假期周横幅内的快捷跳周按钮
    document.getElementById('break-week-banner').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-jump-week-idx]');
      if (!btn) return;
      const idx = parseInt(btn.getAttribute('data-jump-week-idx'), 10);
      Store.setCalendarWeekIndex(idx);
    });

    // 课表网格交互：点击重叠展开条 / 考试卡片 / 课程卡片 / 空白格快速添加课程
    document.getElementById('schedule-grid').addEventListener('click', function (e) {
      closeWeekPopover();

      const overlapBar = e.target.closest('[data-overlap-slot]');
      if (overlapBar) {
        e.stopPropagation();
        const slotKey = overlapBar.getAttribute('data-overlap-slot');
        const wkNum = parseInt(overlapBar.getAttribute('data-overlap-week'), 10);
        Modals.openOverlapSlotModal(slotKey, wkNum);
        return;
      }

      const examCard = e.target.closest('[data-exam-id]');
      if (examCard) {
        Modals.openExamModal(examCard.getAttribute('data-exam-id'));
        return;
      }

      const courseCard = e.target.closest('[data-course-id]');
      if (courseCard) {
        const cid = courseCard.getAttribute('data-course-id');
        const sid = courseCard.getAttribute('data-schedule-id');
        const wkNum = parseInt(courseCard.getAttribute('data-week-number'), 10);
        Modals.openSessionDetailModal(cid, sid, wkNum);
        return;
      }

      const emptyCell = e.target.closest('[data-empty-day]');
      if (emptyCell) {
        const dow = parseInt(emptyCell.getAttribute('data-empty-day'), 10);
        const period = parseInt(emptyCell.getAttribute('data-empty-period'), 10);
        Modals.openCourseModal({ dayOfWeek: dow, startPeriod: period });
      }
    });

    // 点击弹窗遮罩关闭弹窗
    document.getElementById('modal-backdrop').addEventListener('click', function () {
      Modals.closeModal();
    });

    // 点击外部关闭周次浮层
    document.addEventListener('click', function (e) {
      if (!weekPopover.classList.contains('hidden')) {
        if (!e.target.closest('.week-picker-anchor')) {
          closeWeekPopover();
        }
      }
    });

    // 键盘快捷键：ESC 关闭弹窗/浮层，左右方向键切换周次
    document.addEventListener('keydown', function (e) {
      const modalOpen = !document.getElementById('modal-root').classList.contains('hidden');
      if (e.key === 'Escape') {
        if (modalOpen) {
          Modals.closeModal();
        } else {
          closeWeekPopover();
        }
        return;
      }
      if (modalOpen) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowLeft') {
        Store.setCalendarWeekIndex(Store.currentCalendarWeekIndex - 1);
      } else if (e.key === 'ArrowRight') {
        Store.setCalendarWeekIndex(Store.currentCalendarWeekIndex + 1);
      }
    });
    // 注册 PWA Service Worker（仅在网页 http/https 环境下注册；Capacitor 原生 APK 内与 file:// 跳过）
    if (
      !global.Capacitor &&
      'serviceWorker' in global.navigator &&
      /^https?:$/i.test(global.location.protocol)
    ) {
      global.navigator.serviceWorker.register('./sw.js').catch(function (err) {
        console.warn('Service Worker 注册跳过:', err);
      });
    }

    global.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      global.__pwaInstallPrompt = e;
    });
  }

  document.addEventListener('DOMContentLoaded', initApp);
})(window);
