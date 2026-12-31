// A sphere of grey shards that slowly drift apart and back together, lit by a moving light.
// Plain canvas, no libraries. Greys only. Static single frame when reduced motion is on.
(() => {
  const canvas = document.querySelector(".orb");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Seeded random, so the sphere looks the same on every visit.
  let seed = 11;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---- geometry: icosphere, then every triangle becomes an independent shard ----
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function icosphere(levels) {
    const t = (1 + Math.sqrt(5)) / 2;
    let verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
    let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let l = 0; l < levels; l++) {
      const cache = new Map();
      const mid = (a, b) => {
        const k = a < b ? a + "_" + b : b + "_" + a;
        if (!cache.has(k)) { verts.push(norm(mul(add(verts[a], verts[b]), 0.5))); cache.set(k, verts.length - 1); }
        return cache.get(k);
      };
      const next = [];
      for (const [a, b, c] of faces) {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }
      faces = next;
    }
    return { verts, faces };
  }

  const { verts, faces } = icosphere(2);          // 320 triangles
  const shards = [];
  for (const f of faces) {
    if (rnd() < 0.09) continue;                    // a few holes, so it reads as broken
    const p = f.map((i) => verts[i]);
    const c = mul(add(add(p[0], p[1]), p[2]), 1 / 3);
    const shrink = 0.84 + rnd() * 0.12;            // gaps between shards
    shards.push({
      c,
      rel: p.map((v) => mul(sub(v, c), shrink)),
      axis: norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]),
      tilt: 0.05 + rnd() * 0.22,                    // radians
      drift: 0.03 + rnd() * 0.12,                   // how far it floats out
      speed: 0.12 + rnd() * 0.22,
      phase: rnd() * 6.283,
      bias: (rnd() - 0.5) * 14,                    // per-shard brightness
    });
  }

  function rotate(v, axis, a) {                    // Rodrigues' rotation
    const cs = Math.cos(a), sn = Math.sin(a);
    return add(add(mul(v, cs), mul(cross(axis, v), sn)), mul(axis, dot(axis, v) * (1 - cs)));
  }

  // ---- drawing ----
  let size = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * dpr);
  }

  let tiltX = 0, tiltY = 0, goalX = 0, goalY = 0;  // pointer parallax
  addEventListener("pointermove", (e) => {
    goalY = (e.clientX / innerWidth - 0.5) * 0.5;
    goalX = (e.clientY / innerHeight - 0.5) * 0.35;
  }, { passive: true });

  function draw(t) {
    tiltX += (goalX - tiltX) * 0.04;
    tiltY += (goalY - tiltY) * 0.04;
    const rotY = t * 0.06 + tiltY, rotX = 0.35 + tiltX;
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    const spin = (v) => {                           // Y then X
      const x = v[0] * cy + v[2] * sy, z = -v[0] * sy + v[2] * cy;
      return [x, v[1] * cx - z * sx, v[1] * sx + z * cx];
    };
    const light = norm([Math.cos(t * 0.13) * 0.8, -0.55, 0.75 + Math.sin(t * 0.09) * 0.2]);
    const half = norm(add(light, [0, 0, 1]));
    const open = reduce ? 1 : Math.min(1, t / 8);   // starts whole, then slowly comes apart
    const k = open * open * (3 - 2 * open);
    const R = size * 0.5, camZ = 3.6, S = R * 0.58;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.lineJoin = "round";

    const out = [];
    for (const s of shards) {
      const breathe = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      const centre = mul(s.c, 1 + s.drift * breathe * k);
      const ang = s.tilt * Math.sin(t * s.speed * 0.8 + s.phase * 1.7) * k;
      const w = s.rel.map((r) => spin(add(centre, rotate(r, s.axis, ang))));
      const n = norm(cross(sub(w[1], w[0]), sub(w[2], w[0])));
      const z = (w[0][2] + w[1][2] + w[2][2]) / 3;
      out.push({ w, n, z, bias: s.bias });
    }
    out.sort((a, b) => a.z - b.z);                  // far shards first

    for (const o of out) {
      const facing = o.n[2] > 0;                    // toward the viewer
      const diffuse = Math.abs(dot(o.n, light));
      const spec = Math.pow(Math.abs(dot(o.n, half)), 60);
      const lum = Math.min(255, 10 + o.bias + diffuse * 38 + spec * 95) * (facing ? 1 : 0.55);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const sc = camZ / (camZ - o.w[i][2]);
        const X = size / 2 + o.w[i][0] * S * sc, Y = size / 2 + o.w[i][1] * S * sc;
        i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(${lum},${lum},${lum},${facing ? 0.9 : 0.5})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.07 + spec * 0.5 + (facing ? 0.05 : 0)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  resize();
  addEventListener("resize", () => { resize(); if (reduce) draw(8); });
  if (reduce) { draw(8); return; }
  const start = performance.now();
  (function frame(now) {
    draw((now - start) / 1000);
    requestAnimationFrame(frame);
  })(start);
})();
