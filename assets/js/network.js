/* VENISO — the connecting-dots field.
   (c) 2026 Veniso. Drawn entirely in code: no images, no dependencies, no network requests.

   This is not random noise. It is a TOPOLOGY of the business: a few HUBS (operators) with spokes running out
   to the subscribers and services around them, a handful of bridges between clusters, and packets travelling
   hub <-> spoke. Hubs are biased right and low, so the field is dense where there is no copy and sparse under
   the headline: intentional in the empty areas, quiet where the words are.

   It stays subtle: hairlines 5-14% alpha, dots 12-46%, hubs brighter than spokes, node drift of a few pixels
   per MINUTE, packets that take 26-50 s to cross a route.

   Behaviour that keeps it from being a nuisance:
   - prefers-reduced-motion: ONE static frame, then nothing (no canvas animation at all);
   - off-screen (IntersectionObserver): paused, so a long page costs nothing below the fold;
   - tab hidden: paused;
   - capped at 30fps and ~72 nodes per field, O(n^2) over 2.5k pairs at most.

   Attach with data-network on a positioned container:  <section class="hero" data-network="hero">
   Optional data-network-zone="x0,x1,y0,y1" (0-1 fractions) sets where the hubs may sit.
   Gate hook: window.__venisoNet.stats() */
(function () {
  'use strict';
  if (window.__venisoNet) return;

  var RED = [196, 30, 58];
  var WHITE = [246, 246, 248];
  var INK = [40, 40, 48];          // light theme: the "white" dots turn dark so they still read on a pale hero
  function isLight() { return document.documentElement.getAttribute('data-theme') === 'light'; }
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var FIELDS = [];

  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }
  // box-muller: spokes scatter around their hub like a cluster, not like a square blob
  function gauss(rand) {
    var u = Math.max(1e-6, rand()), v = Math.max(1e-6, rand());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function Field(el, key) {
    var self = this;
    this.el = el;
    this.key = key;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'net-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    el.insertBefore(this.canvas, el.firstChild);
    this.ctx = this.canvas.getContext('2d');
    this.visible = true;
    this.paused = false;
    this.frames = 0;
    this.hubs = [];
    this.nodes = [];
    this.packets = [];
    this.linkCount = 0;
    this.last = 0;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

    this.resize();          // resize builds the topology, because its size depends on the box

    if (typeof IntersectionObserver === 'function') {
      this.io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) self.visible = entries[i].isIntersecting;
        self.kick();
      }, { rootMargin: '120px' });
      this.io.observe(el);
    }
    document.addEventListener('visibilitychange', function () { self.kick(); });
    window.addEventListener('resize', function () { self.resize(); });
    if (reduce.addEventListener) reduce.addEventListener('change', function () { self.resize(); });
    document.addEventListener('veniso:theme', function () { self.draw(0, true); self.kick(); });
    this.kick();
  }

  /** Build the topology: hubs first (right and low), then the spokes that belong to each one. */
  Field.prototype.build = function () {
    var rand = rng(hash(this.key + '|veniso|topology'));
    var w = this.w, h = this.h;
    var hubCount = w < 620 ? 2 : 3;
    // density follows the LINEAR size of the box, not its width and not its area: width alone starved the
    // phone hero (20 dots on a 390x640 canvas) while area alone starved the short desktop bands.
    var total = clamp(Math.round(Math.sqrt(Math.max(1, w * h)) / 12), 24, 72);

    // data-network-zone="x0,x1,y0,y1" (fractions of the box) moves the hubs to wherever a layout has room
    var zone = [0.42, 0.96, 0.12, 0.88];
    var zattr = (this.el.getAttribute('data-network-zone') || '').split(',').map(parseFloat);
    if (zattr.length === 4 && zattr.every(function (v) { return v >= 0 && v <= 1; })) zone = zattr;

    this.hubs = [];
    this.nodes = [];

    for (var i = 0; i < hubCount; i++) {
      var hx, hy, ok, tries = 0;
      do {
        hx = zone[0] + rand() * (zone[1] - zone[0]);   // default: never in the left third, where the headline sits
        hy = zone[2] + rand() * (zone[3] - zone[2]);
        ok = true;
        for (var k = 0; k < this.hubs.length; k++) {
          if (Math.abs(this.hubs[k].x - hx) < 0.22 && Math.abs(this.hubs[k].y - hy) < 0.22) ok = false;
        }
        tries++;
      } while (!ok && tries < 24);
      this.hubs.push({
        x: hx, y: hy, hub: -1, isHub: true,
        vx: (rand() - 0.5) * 0.016,                    // hubs barely move: they are the anchors
        vy: (rand() - 0.5) * 0.016,
        r: 2.1 + rand() * 1.1,
        depth: 0.85 + rand() * 0.15,
        white: rand() > 0.6,
        phase: rand() * Math.PI * 2,
      });
    }

    var spokes = Math.max(8, total - hubCount);
    for (var s = 0; s < spokes; s++) {
      var free = rand() < 0.14;                        // a few unattached points stop it looking purely radial
      var hi = Math.floor(rand() * this.hubs.length);
      var hub = this.hubs[hi];
      var depth = rand();
      var spread = 0.10 + depth * 0.15;
      // re-draw a spoke that lands outside the box instead of clamping it: clamped spokes pile up on the
      // edge and their links draw a hard straight line down the side of the field
      var nx = 0.05 + rand() * 0.92, ny = 0.05 + rand() * 0.90;
      if (!free) {
        for (var tr = 0; tr < 8; tr++) {
          nx = hub.x + gauss(rand) * spread;
          ny = hub.y + gauss(rand) * spread * (h / w) * 1.6;
          if (nx > 0.03 && nx < 0.97 && ny > 0.03 && ny < 0.97) break;
        }
        nx = clamp(nx, 0.03, 0.97); ny = clamp(ny, 0.03, 0.97);
      }
      this.nodes.push({
        x: nx,
        y: ny,
        hub: free ? -1 : hi, isHub: false,
        vx: (rand() - 0.5) * (0.015 + depth * 0.035),
        vy: (rand() - 0.5) * (0.015 + depth * 0.035),
        r: 0.7 + depth * 1.35,
        depth: depth,
        white: rand() > 0.80,
        phase: rand() * Math.PI * 2,
      });
    }
  };

  Field.prototype.resize = function () {
    var w = this.el.offsetWidth || 1, h = this.el.offsetHeight || 1;
    var changed = this.w !== w || this.h !== h;
    this.w = w; this.h = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.linkDist = Math.min(w, h) * 0.26 + Math.max(w, h) * 0.06;
    if (changed || !this.nodes.length) this.build();   // the topology is sized to the box, so rebuild on resize
    this.kick();
  };

  Field.prototype.kick = function () {
    var self = this;
    var shouldRun = this.visible && !document.hidden && !reduce.matches;
    this.paused = !shouldRun;
    if (!shouldRun) { this.draw(0, true); return; }
    if (this.raf) return;
    this.last = 0;
    this.raf = window.requestAnimationFrame(function tick(ts) {
      self.raf = 0;
      if (!self.visible || document.hidden || reduce.matches) { self.paused = true; self.draw(0, true); return; }
      // capped at ~30fps: the motion is slow enough that more frames buy nothing but battery
      if (!self.last || ts - self.last >= 33) {
        var dt = self.last ? Math.min(0.25, (ts - self.last) / 1000) : 0.016;
        self.last = ts;
        self.step(dt);
        self.draw(ts / 1000, false);
        self.frames++;
      }
      self.raf = window.requestAnimationFrame(tick);
    });
  };

  Field.prototype.step = function (dt) {
    var i, all = this.hubs.concat(this.nodes);
    for (i = 0; i < all.length; i++) {
      var q = all[i];
      q.x += (q.vx * dt) / this.w;
      q.y += (q.vy * dt) / this.h;
      if (q.x < -0.02) q.x = 1.02; else if (q.x > 1.02) q.x = -0.02;
      if (q.y < -0.02) q.y = 1.02; else if (q.y > 1.02) q.y = -0.02;
    }
    for (i = this.packets.length - 1; i >= 0; i--) {
      var p = this.packets[i];
      p.t += dt / p.dur;
      if (p.t >= 1) this.packets.splice(i, 1);
    }
    if (this.packets.length < 2 && Math.random() < dt / 20) {
      // traffic in this picture has a direction: a packet always runs hub <-> one of ITS OWN spokes
      var hi = Math.floor(Math.random() * this.hubs.length);
      var mine = [];
      for (i = 0; i < this.nodes.length; i++) if (this.nodes[i].hub === hi) mine.push(this.nodes[i]);
      if (!mine.length) mine = this.nodes;
      var spoke = mine[Math.floor(Math.random() * mine.length)];
      if (spoke) this.packets.push({ a: this.hubs[hi], b: spoke, t: 0, dur: 26 + Math.random() * 24 });
    }
  };

  Field.prototype.draw = function (t, still) {
    var ctx = this.ctx, w = this.w, h = this.h, dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var i, j, a, b, dx, dy, d, alpha, sameHub;
    // light theme: same picture, but faint red on white washes out, so lines and dots get more ink
    var light = isLight();
    var LINE = light ? 1.8 : 1, DOT = light ? 1.4 : 1, ALT = light ? INK : WHITE;

    var pts = [];
    for (i = 0; i < this.hubs.length; i++) pts.push({ x: this.hubs[i].x * w, y: this.hubs[i].y * h, n: this.hubs[i], hi: i });
    for (i = 0; i < this.nodes.length; i++) pts.push({ x: this.nodes[i].x * w, y: this.nodes[i].y * h, n: this.nodes[i], hi: this.nodes[i].hub });

    // routes first, so the dots sit on top of them
    this.linkCount = 0;
    ctx.lineWidth = 1;
    for (i = 0; i < pts.length; i++) {
      for (j = i + 1; j < pts.length; j++) {
        a = pts[i]; b = pts[j];
        if (a.n.isHub && b.n.isHub) continue;          // hubs are not wired to each other directly
        dx = a.x - b.x; dy = a.y - b.y;
        d = Math.sqrt(dx * dx + dy * dy);
        if (d > this.linkDist) continue;
        sameHub = a.hi >= 0 && a.hi === b.hi;
        if (sameHub) {
          this.linkCount++;
          alpha = (1 - d / this.linkDist) * 0.14;
        } else {
          // the bridges: faint, and the thing that makes it read as ONE network rather than three islands
          if (d > this.linkDist * 0.62) continue;
          this.linkCount++;
          alpha = (1 - d / (this.linkDist * 0.62)) * 0.055;
        }
        ctx.strokeStyle = rgba(RED, Math.min(1, alpha * LINE));
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }

    for (i = 0; i < pts.length; i++) {
      a = pts[i];
      var breathe = still ? 1 : 0.9 + 0.1 * Math.sin(t * 0.3 + a.n.phase);
      var col = a.n.white ? ALT : RED;
      var base = Math.min(1, (a.n.isHub ? 0.46 : (a.n.white ? 0.28 : 0.19)) * (0.5 + 0.5 * a.n.depth) * breathe * DOT);
      ctx.fillStyle = rgba(col, base);
      ctx.beginPath(); ctx.arc(a.x, a.y, a.n.r, 0, Math.PI * 2); ctx.fill();
      if (a.n.isHub) {
        // a ring is what makes a hub read as "a node that matters" rather than a speck of dust
        ctx.strokeStyle = rgba(col, 0.16 * breathe * DOT);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.n.r * 4.2, 0, Math.PI * 2); ctx.stroke();
      } else if (a.n.depth > 0.66) {
        ctx.fillStyle = rgba(col, base * 0.3);
        ctx.beginPath(); ctx.arc(a.x, a.y, a.n.r * 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }

    // packets crossing a route: the "connecting" part of connecting dots
    for (i = 0; i < this.packets.length; i++) {
      var p = this.packets[i];
      var ax = p.a.x * w, ay = p.a.y * h, bx = p.b.x * w, by = p.b.y * h;
      dx = ax - bx; dy = ay - by;
      if (Math.sqrt(dx * dx + dy * dy) > this.linkDist) continue;
      var k = clamp(p.t, 0, 1);
      var px = ax + (bx - ax) * k, py = ay + (by - ay) * k;
      var fade = Math.sin(k * Math.PI);
      ctx.fillStyle = rgba(RED, (light ? 0.42 : 0.34) * fade);
      ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(WHITE, 0.5 * fade);
      ctx.beginPath(); ctx.arc(px, py, 1.7, 0, Math.PI * 2); ctx.fill();
    }
  };

  Field.prototype.stats = function () {
    return {
      key: this.key, nodes: this.nodes.length, hubs: this.hubs.length, links: this.linkCount,
      frames: this.frames, paused: this.paused, reduced: !!reduce.matches, visible: this.visible,
      w: this.w, h: this.h, packets: this.packets.length,
    };
  };

  function boot() {
    var els = document.querySelectorAll('[data-network]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.querySelector(':scope > .net-canvas')) continue;
      FIELDS.push(new Field(el, (el.getAttribute('data-network') || 'net') + '|' + (el.className || '') + '|' + i));
    }
  }

  window.__venisoNet = { fields: FIELDS, stats: function () { return FIELDS.map(function (f) { return f.stats(); }); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
