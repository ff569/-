/* main.js — инициализация сайта: прелоадер, меню, smooth scroll (Lenis) */
/* Зависимости: utils.js, gsap, ScrollTrigger, lenis */

(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

  // ---------- ЛЕНИС SMOOTH SCROLL ----------
  var lenis = new Lenis({
    duration: 1.2,
    easing: function (t) {
      return Math.min(1, 1 - Math.pow(1 - t, 3));
    },
    direction: 'vertical',
    gestureDirection: 'vertical',
    smooth: true,
    mouseMultiplier: 1,
    smoothTouch: false,
    touchMultiplier: 2
  });

  // Синхронизация Lenis с GSAP ScrollTrigger
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(function (time) {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  // ---------- ПРЕЛОАДЕЕР ----------
  var preloader = document.getElementById('preloader');
  var preloaderProgress = document.getElementById('preloader-progress');
  var preloaderText = document.getElementById('preloader-text');

  function finishPreloader() {
    if (!preloader) return;
    if (preloader.dataset.done === '1') return;
    preloader.dataset.done = '1';

    gsap.to(preloader, {
      opacity: 0,
      duration: 0.5,
      ease: 'power2.inOut',
      onComplete: function () {
        preloader.style.display = 'none';
        document.body.style.overflow = '';
        window.dispatchEvent(new Event('site:ready'));
      }
    });
  }

  function initPreloader() {
    if (!preloader) return;

    var tl = gsap.timeline();

    tl.to(preloaderProgress, {
      width: '100%',
      duration: 1.2,
      ease: 'power2.inOut'
    });

    tl.to(preloaderText, {
      opacity: 1,
      duration: 0.5
    }, '-=0.8');

    // Жёсткий таймаут — прелоадер исчезнет даже если load не наступил (мобилка, медленный CDN)
    setTimeout(function () {
      finishPreloader();
    }, 2500);

    // Если ресурсы загрузились раньше — закрываем чуть позже, чтобы успел прогресс дойти
    if (document.readyState === 'complete') {
      setTimeout(finishPreloader, 400);
    } else {
      window.addEventListener('load', function () {
        setTimeout(finishPreloader, 400);
      });
    }
  }

  initPreloader();

  // ---------- МОБИЛЬНОЕ МЕНЮ ----------
  var burger = document.querySelector('.burger');
  var nav = document.querySelector('.nav-links');
  var navLinks = document.querySelectorAll('.nav-links a');
  var body = document.body;

  if (burger && nav) {
    burger.addEventListener('click', function () {
      var isOpen = burger.classList.contains('active');
      burger.classList.toggle('active');
      nav.classList.toggle('active');
      body.style.overflow = isOpen ? '' : 'hidden';
      burger.setAttribute('aria-expanded', String(!isOpen));
    });

    navLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        burger.classList.remove('active');
        nav.classList.remove('active');
        body.style.overflow = '';
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // ---------- ПЛАВНЫЕ ЯКОРЯ ----------
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      var targetId = this.getAttribute('href');
      if (targetId === '#') return;
      var target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        lenis.scrollTo(target, { offset: -80, duration: 1.2 });
      }
    });
  });

  // ---------- СКРЫТИЕ/ПОКАЗ ХЭДЕРА ПРИ СКРОЛЛЕ ----------
  var header = document.querySelector('header');
  var lastScrollY = 0;
  var ticking = false;

  function updateHeader() {
    var currentScrollY = window.scrollY || window.pageYOffset;
    if (currentScrollY > 100) {
      if (currentScrollY > lastScrollY) {
        header.classList.add('hidden');
      } else {
        header.classList.remove('hidden');
      }
    } else {
      header.classList.remove('hidden');
    }
    lastScrollY = currentScrollY;
    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      window.requestAnimationFrame(updateHeader);
      ticking = true;
    }
  }, { passive: true });

  // Экспорт lenis для других модулей
  window.lenis = lenis;
})();
