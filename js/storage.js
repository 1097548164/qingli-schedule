/* =========================================================
 * Storage - 本地持久化 (localStorage + IndexedDB 背景图存储)
 * ========================================================= */
(function (global) {
  'use strict';

  const STATE_KEY = 'shutcm_course_schedule_state_v1';
  const BG_FALLBACK_KEY = 'shutcm_course_schedule_bg_v1';
  const IDB_NAME = 'CourseScheduleAssetsDB';
  const IDB_STORE = 'assets';
  const IDB_BG_KEY = 'background_image_dataurl';

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STATE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      console.warn('读取本地课表数据失败:', err);
      return null;
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STATE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('保存课表数据失败:', err);
      return false;
    }
  }

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      try {
        const req = global.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = function (e) {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = function (e) {
          resolve(e.target.result);
        };
        req.onerror = function (e) {
          reject(e.target.error || new Error('IndexedDB open error'));
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  function saveBackgroundImage(dataUrl) {
    return openDB()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          if (dataUrl) {
            store.put(dataUrl, IDB_BG_KEY);
          } else {
            store.delete(IDB_BG_KEY);
          }
          tx.oncomplete = function () {
            db.close();
            try {
              global.localStorage.removeItem(BG_FALLBACK_KEY);
            } catch (e) {}
            resolve(true);
          };
          tx.onerror = function (e) {
            db.close();
            reject(e.target.error);
          };
        });
      })
      .catch(function () {
        // Fallback to localStorage
        try {
          if (dataUrl) {
            global.localStorage.setItem(BG_FALLBACK_KEY, dataUrl);
          } else {
            global.localStorage.removeItem(BG_FALLBACK_KEY);
          }
          return true;
        } catch (err) {
          console.warn('背景图片体积过大，fallback保存失败:', err);
          return false;
        }
      });
  }

  function loadBackgroundImage() {
    return openDB()
      .then(function (db) {
        return new Promise(function (resolve) {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const req = store.get(IDB_BG_KEY);
          req.onsuccess = function () {
            db.close();
            if (req.result) {
              resolve(req.result);
            } else {
              try {
                resolve(global.localStorage.getItem(BG_FALLBACK_KEY) || null);
              } catch (e) {
                resolve(null);
              }
            }
          };
          req.onerror = function () {
            db.close();
            try {
              resolve(global.localStorage.getItem(BG_FALLBACK_KEY) || null);
            } catch (e) {
              resolve(null);
            }
          };
        });
      })
      .catch(function () {
        try {
          return global.localStorage.getItem(BG_FALLBACK_KEY) || null;
        } catch (e) {
          return null;
        }
      });
  }

  /** 将本地选择的图片压缩到清晰且轻量的尺寸（最长边2400px）以保证流畅加载 */
  function readAndOptimizeImageFile(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function (ev) {
        const rawDataUrl = ev.target.result;
        const img = new Image();
        img.onload = function () {
          const maxDim = 2400;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w <= maxDim && h <= maxDim && file.size < 2.2 * 1024 * 1024) {
            resolve(rawDataUrl);
            return;
          }
          if (w > h && w > maxDim) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else if (h >= w && h > maxDim) {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
          try {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            const optimized = canvas.toDataURL('image/jpeg', 0.88);
            resolve(optimized);
          } catch (e) {
            resolve(rawDataUrl);
          }
        };
        img.onerror = function () {
          resolve(rawDataUrl);
        };
        img.src = rawDataUrl;
      };
      reader.onerror = function () {
        reject(new Error('读取图片失败'));
      };
      reader.readAsDataURL(file);
    });
  }

  global.ScheduleStorage = {
    loadState: loadState,
    saveState: saveState,
    saveBackgroundImage: saveBackgroundImage,
    loadBackgroundImage: loadBackgroundImage,
    readAndOptimizeImageFile: readAndOptimizeImageFile
  };
})(window);
