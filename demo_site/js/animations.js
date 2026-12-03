/* animations.js — GSAP ScrollTrigger, reveal, stagger, split-text, parallax */
/* Зависимости: utils.js, main.js (lenis), gsap, ScrollTrigger */

(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

  gsap.registerPlugin(ScrollTrigger);

  // ---------- SPLIT TEXT (легковесный аналог без платного плагина) ----------
  function splitText(element) {
    if (!element || prefersReduced) return;
    var text = element.textContent.trim();
    element.innerHTML = '';
    text.split('').forEach(function (char) {
      var span = document.createElement('span');
      span.className = 'split-char';
      span.textContent = char === ' ' ? '\u00A0' : char;
      span.style.display = 'inline-block';
      element.appendChild(span);
    });
    return element.querySelectorAll('.split-char');
  }

  // ---------- HERO SPLIT TEXT ----------
  function initHeroSplit() {
    var h1 = document.querySelector('.hero-title');
    if (!h1) return;
    var chars = splitText(h1);
    if (!chars || chars.length === 0) return;

    gsap.from(chars, {
      y: 100,
      opacity: 0,
      duration: 0.8,
      stagger: 0.03,
      ease: 'power3.out',
      delay: 0.5
    });
  }

  // ---------- SCROLL-REVEAL СО STAGGER ----------
  function initReveals() {
    var revealBlocks = document.querySelectorAll('[data-reveal]');
    revealBlocks.forEach(function (block) {
      var delay = parseFloat(block.getAttribute('data-delay')) || 0;
      var stagger = parseFloat(block.getAttribute('data-stagger')) || 0;
      var children = block.querySelectorAll('[data-reveal-child]');

      gsap.from(block, {
        opacity: 0,
        y: 40,
        duration: 1,
        delay: delay,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: block,
          start: 'top 85%',
          toggleActions: 'play none none reverse'
        }
      });

      if (children.length && stagger > 0) {
        gsap.from(children, {
          opacity: 0,
          y: 30,
          duration: 0.8,
          stagger: stagger,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: block,
            start: 'top 85%',
            toggleActions: 'play none none reverse'
          }
        });
      }
    });
  }

  // ---------- ПАРАЛЛАКС ----------
  function initParallax() {
    var parallaxEls = document.querySelectorAll('[data-parallax]');
    parallaxEls.forEach(function (el) {
      var speed = parseFloat(el.getAttribute('data-parallax-speed')) || 0.3;
      gsap.to(el, {
        y: function () {
          return -(window.innerHeight * speed);
        },
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true
        }
      });
    });
  }

  // ---------- СЧЁТЧИК STATS ----------
  function initStats() {
    var stats = document.querySelectorAll('[data-stat]');
    stats.forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-stat'));
      var suffix = el.getAttribute('data-stat-suffix') || '';
      var prefix = el.getAttribute('data-stat-prefix') || '';
      var duration = parseFloat(el.getAttribute('data-stat-duration')) || 2;

      el.textContent = prefix + '0' + suffix;

      ScrollTrigger.create({
        trigger: el,
        start: 'top 85%',
        toggleActions: 'play none none reverse',
        onEnter: function () {
          gsap.to({ value: 0 }, {
            value: target,
            duration: duration,
            ease: 'power2.out',
            snap: { value: 1 },
            onUpdate: function () {
              el.textContent = prefix + Math.floor(this.targets()[0].value) + suffix;
            }
          });
        }
      });
    });
  }

  // ---------- ИНИЦИАЛИЗАЦИЯ ----------
  window.addEventListener('site:ready', function () {
    if (!prefersReduced) {
      initHeroSplit();
      initParallax();
    }
    initReveals();
    initStats();
  });

  // Экспорт для взаимодействий
  window.splitText = splitText;
})();