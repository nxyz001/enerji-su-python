/* Whisper-soft cursor-reactive ambient lines (design-v2 softness + empty-space awareness) */
(function () {
  'use strict';

  const canvas = document.getElementById('antigravity-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.45, tx: window.innerWidth * 0.5, ty: window.innerHeight * 0.45 };
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  const points = [];
  let contentZone = { left: 160, right: 1120, top: 140, bottom: 760 };

  function updateContentZone() {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      const r = mainEl.getBoundingClientRect();
      contentZone = { left: r.left + 20, right: r.right - 20, top: Math.max(120, r.top), bottom: r.bottom };
    } else {
      contentZone = { left: width * 0.16, right: width * 0.84, top: 140, bottom: height - 80 };
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    points.length = 0;
    const step = width < 700 ? 42 : 46;
    for (let y = -step; y < height + step; y += step) {
      for (let x = -step; x < width + step; x += step) {
        points.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          phase: Math.random() * Math.PI * 2,
          tint: Math.random(),
        });
      }
    }
    updateContentZone();
    if (reduceMotion) draw(0);
  }

  // Smoothly attenuates lines inside the central reading zone so they shine in empty margins!
  function emptySpaceFactor(px, py) {
    const insideX = px > contentZone.left && px < contentZone.right;
    const insideY = py > contentZone.top && py < contentZone.bottom;
    if (!insideX || !insideY) return 1.0;
    const distEdgeX = Math.min(px - contentZone.left, contentZone.right - px);
    const distEdgeY = Math.min(py - contentZone.top, contentZone.bottom - py);
    const edgeDist = Math.min(distEdgeX, distEdgeY);
    if (edgeDist < 48) {
      return 0.12 + (1 - edgeDist / 48) * 0.88;
    }
    return 0.10;
  }

  function draw(time = 0) {
    if (document.hidden) {
      rafId = 0;
      return;
    }
    ctx.clearRect(0, 0, width, height);
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const zoneMult = emptySpaceFactor(p.x, p.y);
      if (zoneMult < 0.08) continue;

      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const dist = Math.hypot(dx, dy);
      const influence = Math.max(0, 1 - dist / 260);
      const drift = reduceMotion ? 0 : Math.sin(time * 0.00038 + p.phase) * 2.1;

      const bendX = p.x + dx * influence * 0.06;
      const bendY = p.y + dy * influence * 0.06 + drift;
      const alpha = (0.11 + influence * 0.30) * zoneMult;

      ctx.strokeStyle = p.tint > 0.68
        ? `rgba(133, 125, 224, ${alpha.toFixed(3)})`
        : p.tint > 0.34
          ? `rgba(77, 171, 164, ${alpha.toFixed(3)})`
          : `rgba(236, 152, 92, ${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 0.72 + influence * 0.48;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + dx * influence * 0.02, p.y + dy * influence * 0.02, bendX, bendY);
      ctx.stroke();

      ctx.fillStyle = `rgba(112, 156, 183, ${((0.18 + influence * 0.32) * zoneMult).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(bendX, bendY, 1.05 + influence * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!reduceMotion) {
      rafId = requestAnimationFrame(draw);
    }
  }

  window.addEventListener('pointermove', (e) => {
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    if (reduceMotion) draw(0);
  }, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', updateContentZone, { passive: true });
  window.addEventListener('pagehide', () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (!reduceMotion && !rafId) {
      rafId = requestAnimationFrame(draw);
    }
  });

  resize();
  if (!reduceMotion) draw(0);
})();
