/* utils.js — набор хелперов для анимаций и производительности */
(function () {
  'use strict';

  window.utils = {
    // Проверка reduzед motion (доступность)
    prefersReducedMotion: function () {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    },

    // Определение мобильного устройства по типу указателя
    isMobile: function () {
      return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    },

    // Троттлинг для событий скролла/ресайза
    throttle: function (func, limit) {
      var inThrottle;
      return function () {
        var args = arguments;
        var context = this;
        if (!inThrottle) {
          func.apply(context, args);
          inThrottle = true;
          setTimeout(function () {
            inThrottle = false;
          }, limit);
        }
      };
    },

    // rAF цикл
    rAF: function (fn) {
      var id;
      var loop = function () {
        id = requestAnimationFrame(loop);
        fn();
      };
      loop();
      return function () {
        cancelAnimationFrame(id);
      };
    },

    // Линейная интерполяция
    lerp: function (start, end, amt) {
      return (1 - amt) * start + amt * end;
    },

    // Ограничение значения
    clamp: function (val, min, max) {
      return Math.min(Math.max(val, min), max);
    },

    // Случайное число в диапазоне
    random: function (min, max) {
      return Math.random() * (max - min) + min;
    },

    // Форматирование числа с разделителями тысяч
    formatNumber: function (num) {
      return num.toLocaleString('ru-RU');
    }
  };
})();