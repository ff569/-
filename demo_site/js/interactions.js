/* interactions.js — кастомный курсор, магнитные кнопки, ховер, свайп */
/* Зависимости: utils.js */

(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

  // ---------- КАСТОМНЫЙ КУРСОР (только десктоп) ----------
  var cursor = document.getElementById('cursor');
  var cursorFollower = document.getElementById('cursor-follower');

  if (cursor && cursorFollower && !isMobile && !prefersReduced) {
    var mouseX = 0,
      mouseY = 0;
    var followerX = 0,
      followerY = 0;
    var speed = 0.15;

    document.addEventListener(
      'mousemove',
      function (e) {
        mouseX = e.clientX;
        mouseY = e.clientY;
        cursor.style.left = mouseX + 'px';
        cursor.style.top = mouseY + 'px';
      },
      { passive: true }
    );

    function animateFollower() {
      followerX = utils.lerp(followerX, mouseX, speed);
      followerY = utils.lerp(followerY, mouseY, speed);
      cursorFollower.style.left = followerX + 'px';
      cursorFollower.style.top = followerY + 'px';
      requestAnimationFrame(animateFollower);
    }
    animateFollower();

    // Состояния курсора
    var hoverables = document.querySelectorAll('a, button, [data-cursor="hover"]');
    hoverables.forEach(function (el) {
      el.addEventListener('mouseenter', function () {
        cursor.classList.add('active');
        cursorFollower.classList.add('active');
      });
      el.addEventListener('mouseleave', function () {
        cursor.classList.remove('active');
        cursorFollower.classList.remove('active');
      });
    });
  } else {
    if (cursor) cursor.style.display = 'none';
    if (cursorFollower) cursorFollower.style.display = 'none';
  }

  // ---------- МАГНИТНЫЕ КНОПКИ ----------
  var magneticBtns = document.querySelectorAll('.magnetic');
  magneticBtns.forEach(function (btn) {
    btn.addEventListener('mousemove', function (e) {
      var rect = btn.getBoundingClientRect();
      var x = e.clientX - rect.left - rect.width / 2;
      var y = e.clientY - rect.top - rect.height / 2;
      btn.style.transform = 'translate(' + x * 0.3 + 'px, ' + y * 0.3 + 'px)';
    });
    btn.addEventListener('mouseleave', function () {
      btn.style.transform = 'translate(0, 0)';
    });
  });

  // ---------- ХОВЕР КАРТОЧЕК (tilt effect) ----------
  var cards = document.querySelectorAll('.work-card');
  cards.forEach(function (card) {
    card.addEventListener('mousemove', function (e) {
      var rect = card.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      var centerX = rect.width / 2;
      var centerY = rect.height / 2;
      var rotateX = ((y - centerY) / centerY) * -5;
      var rotateY = ((x - centerX) / centerX) * 5;
      card.style.transform =
        'perspective(1000px) rotateX(' + rotateX + 'deg) rotateY(' + rotateY + 'deg)';
    });
    card.addEventListener('mouseleave', function () {
      card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
    });
  });

  // ---------- СВАЙП ПО ГАЛЕРЕЕ (touch) ----------
  var gallery = document.querySelector('.works-grid');
  if (gallery) {
    var startX = 0,
      isDown = false;
    gallery.addEventListener(
      'touchstart',
      function (e) {
        isDown = true;
        startX = e.touches[0].clientX;
      },
      { passive: true }
    );
    gallery.addEventListener(
      'touchend',
      function (e) {
        if (!isDown) return;
        var endX = e.changedTouches[0].clientX;
        var diff = startX - endX;
        if (Math.abs(diff) > 50) {
          gallery.classList.add('swiped');
          setTimeout(function () {
            gallery.classList.remove('swiped');
          }, 300);
        }
        isDown = false;
      },
      { passive: true }
    );
  }

  // ---------- ПАРАЛЛАКС КУРСОРА ДЛЯ ФОНА ----------
  if (cursor && !isMobile && !prefersReduced) {
    document.addEventListener(
      'mousemove',
      function (e) {
        var x = (e.clientX / window.innerWidth - 0.5) * 20;
        var y = (e.clientY / window.innerHeight - 0.5) * 20;
        var canvasBg = document.getElementById('bg-canvas');
        if (canvasBg) {
          canvasBg.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
        }
      },
      { passive: true }
    );
  }
})();