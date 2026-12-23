(function () {
  "use strict";
  if (window.__munetiosChristmasSnow) return;
  window.__munetiosChristmasSnow = true;

  const START = new Date(2026, 10, 28);
  const END = new Date(2027, 0, 1);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.id = "munetios-christmas-snow";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed", inset: "0", width: "100%", height: "100%",
    pointerEvents: "none", zIndex: "2147483000"
  });
  const ctx = canvas.getContext("2d", {alpha: true});
  if (!ctx) return;

  const flakes = [];
  const settled = [];
  const balls = [];
  const MAX_FLAKES = 125;
  const MAX_SETTLED = 420;
  let width = 0, height = 0, ratio = 1, last = 0, spawn = 0;
  let running = false, frame = 0, refreshTimer = 0;
  let pointer = {x: -999, y: -999, lastX: -999, lastY: -999, time: 0};
  let drag = null;
  let boundaries = [];
  let lastLayout = 0;

  const random = (a, b) => a + Math.random() * (b - a);
  const between = (n, a, b) => Math.max(a, Math.min(b, n));
  const winter = () => Date.now() >= START.getTime() && Date.now() < END.getTime();
  const enabled = () => winter() && !reduceMotion.matches && !document.hidden;

  function resize() {
    width = innerWidth;
    height = innerHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    boundaries = [];
  }

  function surfaces(time) {
    if (time - lastLayout < 650 && boundaries.length) return boundaries;
    lastLayout = time;
    boundaries = [];
    const selectors = "header,nav,main,footer,aside,button,input,textarea,select,[role='button'],.topbar-container,.search-container,.search-box,.liquid-glass,article,.card";
    for (const element of document.querySelectorAll(selectors)) {
      if (boundaries.length >= 135) break;
      if (element.closest("#munetios-christmas-snow")) continue;
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 24 || rect.width > width * .96 || rect.height < 12 || rect.top < 0 || rect.top > height - 10) continue;
      boundaries.push({left: rect.left, right: rect.right, top: rect.top, element});
    }
    boundaries.sort((a, b) => a.top - b.top);
    return boundaries;
  }

  function makeFlake() {
    return {
      x: random(0, width), y: random(-28, -4), size: random(1, 3.6),
      vy: random(24, 76), vx: random(-9, 9), phase: random(0, Math.PI * 2)
    };
  }

  function addSnow(x, y, size, element) {
    if (settled.length >= MAX_SETTLED) settled.splice(0, 1);
    settled.push({x, y, size: between(size, 1.2, 4.6), element, born: performance.now()});
  }

  function newBall(x, y, radius, vx = 0, vy = 0) {
    if (balls.length >= 15) balls.shift();
    const ball = {x, y, r: between(radius, 6, 23), vx, vy, resting: false};
    balls.push(ball);
    return ball;
  }

  function render(time) {
    if (!enabled()) { stop(); return; }
    const dt = between((time - (last || time)) / 1000, 0, .035);
    last = time;
    ctx.clearRect(0, 0, width, height);
    const objects = surfaces(time);

    spawn += dt * Math.min(24, width / 44);
    while (spawn >= 1 && flakes.length < MAX_FLAKES) { flakes.push(makeFlake()); spawn -= 1; }
    spawn = Math.min(spawn, 2);

    ctx.fillStyle = "rgba(255,255,255,.9)";
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      const previousY = f.y;
      f.x += (f.vx + Math.sin(time * .00065 + f.phase) * 13) * dt;
      f.y += f.vy * dt;
      if (pointer.x > -100 && Math.abs(f.x - pointer.x) < 45 && Math.abs(f.y - pointer.y) < 40) {
        f.x += (f.x - pointer.x) * dt * 2.4;
      }
      let hit = null;
      for (const surface of objects) {
        if (previousY <= surface.top && f.y >= surface.top && f.x >= surface.left && f.x <= surface.right) {
          hit = surface;
          break;
        }
      }
      if (hit || f.y >= height - 3) {
        addSnow(between(f.x, 0, width), hit ? hit.top : height - 3, f.size, hit ? hit.element : null);
        flakes.splice(i, 1);
        continue;
      }
      if (f.x < -20 || f.x > width + 20) { flakes.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
    }

    const now = performance.now();
    ctx.fillStyle = "rgba(255,255,255,.93)";
    for (let i = settled.length - 1; i >= 0; i--) {
      const s = settled[i];
      if (now - s.born > 80000) { settled.splice(i, 1); continue; }
      if (s.element) {
        if (!s.element.isConnected) { settled.splice(i, 1); continue; }
        const r = s.element.getBoundingClientRect();
        if (r.bottom < 0 || r.top > height || s.x < r.left - 8 || s.x > r.right + 8) {
          settled.splice(i, 1); continue;
        }
        // Settled snow follows moving or resizing elements vertically.
        s.y = r.top;
      }
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - s.size * .35, s.size * 1.65, s.size * .8, 0, Math.PI, 2 * Math.PI);
      ctx.fill();
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (drag !== b && !b.resting) {
        b.vy += 700 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= Math.pow(.985, dt * 60);
        let floor = height - b.r;
        for (const surface of objects) {
          if (b.x > surface.left && b.x < surface.right && b.y + b.r <= surface.top + Math.max(12, b.vy * dt + b.r)) {
            if (surface.top - b.r >= b.y - b.vy * dt - 3) floor = Math.min(floor, surface.top - b.r);
          }
        }
        if (b.y >= floor) {
          b.y = floor;
          if (Math.abs(b.vy) > 85) b.vy *= -.3;
          else { b.vy = 0; b.vx *= .76; if (Math.abs(b.vx) < 10) b.resting = true; }
        }
      }
      if (b.x < -80 || b.x > width + 80 || b.y > height + 80) { balls.splice(i, 1); continue; }
      const shade = ctx.createRadialGradient(b.x - b.r * .35, b.y - b.r * .4, 1, b.x, b.y, b.r);
      shade.addColorStop(0, "#ffffff"); shade.addColorStop(.75, "#f0f6ff"); shade.addColorStop(1, "#a9c7e5");
      ctx.fillStyle = shade;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
    frame = requestAnimationFrame(render);
  }

  function move(e) {
    if (!running || e.pointerType === "touch") return;
    const now = performance.now();
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    const speed = Math.hypot(dx, dy);
    pointer = {x: e.clientX, y: e.clientY, lastX: dx, lastY: dy, time: now};
    if (drag) {
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.resting = false;
      drag.vx = between(dx * 35, -1100, 1100);
      drag.vy = between(dy * 35, -1100, 1100);
      return;
    }
    // A quick cursor swipe digs a little of the accumulated snow away.
    if (speed > 3) {
      let scooped = 0, sx = 0, sy = 0;
      for (let i = settled.length - 1; i >= 0; i--) {
        const s = settled[i];
        if (Math.hypot(s.x - e.clientX, s.y - e.clientY) < 25) {
          sx += s.x; sy += s.y; scooped++;
          settled.splice(i, 1);
          if (scooped >= 35) break;
        }
      }
      if (scooped >= 7 && speed > 14 && balls.length < 15) {
        newBall(sx / scooped, sy / scooped - 10, 5 + Math.sqrt(scooped) * 1.2, dx * 16, dy * 16 - 90);
      }
    }
  }

  function pointerDown(e) {
    if (!running || e.button !== 0 || e.pointerType === "touch") return;
    // Never hijack normal UI clicking or typing; snowballs can be grabbed anywhere.
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (Math.hypot(b.x - e.clientX, b.y - e.clientY) < b.r + 8) {
        drag = b; b.vx = b.vy = 0; b.resting = false;
        return;
      }
    }
    // Click near accumulated snow to pack it into a snowball.
    let count = 0;
    for (let i = settled.length - 1; i >= 0; i--) {
      if (Math.hypot(settled[i].x - e.clientX, settled[i].y - e.clientY) <= 31) {
        settled.splice(i, 1); count++;
        if (count >= 45) break;
      }
    }
    if (count >= 4) drag = newBall(e.clientX, e.clientY, 5 + Math.sqrt(count) * 1.6);
  }

  function pointerUp() { drag = null; }
  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
    canvas.remove();
    flakes.length = settled.length = balls.length = 0;
    drag = null; last = 0;
  }
  function refresh() {
    if (enabled()) {
      if (!running) {
        running = true; resize();
        document.body.append(canvas);
        frame = requestAnimationFrame(render);
      }
    } else stop();
    clearTimeout(refreshTimer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    refreshTimer = setTimeout(refresh, Math.max(100, midnight - now + 120));
  }
  addEventListener("resize", resize, {passive: true});
  addEventListener("pointermove", move, {passive: true});
  addEventListener("pointerdown", pointerDown, {passive: true});
  addEventListener("pointerup", pointerUp, {passive: true});
  addEventListener("pointercancel", pointerUp, {passive: true});
  document.addEventListener("visibilitychange", refresh);
  reduceMotion.addEventListener("change", refresh);
  addEventListener("focus", refresh);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh, {once: true});
  else refresh();
})();
