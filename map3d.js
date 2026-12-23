// แผนที่เส้นทาง 3D แบบภาพประกอบ (ไม่ตามสเกล) วาดเองบน canvas ไม่ต้องโหลดแผนที่จากภายนอก
(() => {
  const root = document.getElementById('map');
  const cv = root?.querySelector('canvas');
  const ctx = cv?.getContext('2d');
  if (!ctx) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buttons = [...root.querySelectorAll('[data-stop]')];
  const note = root.querySelector('.map-note');

  // x = ตะวันออก, z = เหนือ
  const stops = [
    { x: -300, z: 140, icon: '📍', name: 'สี่แยกหนองชาก', text: '09:00 ออกเดินทาง' },
    { x: -150, z: 80, icon: '🍚', name: 'ข้าวเช้า', text: '09:30 แวะกินข้าวเช้า แล้วไปต่อ' },
    { x: 40, z: -5, icon: '⚓', name: 'ท่าเรือ', text: '13:30 ขึ้นเรือที่ท่าเรือ' },
    { x: 250, z: -130, icon: '🏡', name: 'บ้านด้ง', text: '14:00 ถึงบ้านด้ง · 2 ม.ค. กลับฝั่ง 10:30' },
  ];
  const coast = [[-520, 330], [430, 330], [300, 150], [170, 130], [90, 20], [40, -10], [-30, -80], [-160, -90], [-260, -190], [-520, -230]];
  const islands = [[[250, -40], [340, -60], [370, -10], [290, 30]], [[120, -190], [190, -210], [210, -170], [140, -150]], [[330, -190], [430, -170], [400, -110], [350, -130]]];

  // ต้นไม้ป่าชายเลน สุ่มแบบได้ผลเดิมทุกครั้ง
  let seed = 7;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const inside = (poly, x, z) => poly.reduce((c, [ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length];
    return (az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax ? !c : c;
  }, false);
  const nearRoad = (x, z) => stops.slice(0, 3).some((s, i) => i < 2 && [0, .2, .4, .6, .8, 1].some(k => Math.hypot(x - (s.x + (stops[i + 1].x - s.x) * k), z - (s.z + (stops[i + 1].z - s.z) * k)) < 34));
  const trees = [];
  for (const poly of [coast, ...islands]) {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    for (let n = 0, want = poly === coast ? 190 : 22; n < want;) {
      const x = Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rand() * (Math.max(...zs) - Math.min(...zs));
      if (!inside(poly, x, z)) continue;
      n++;
      if (!nearRoad(x, z)) trees.push({ x, z, h: 12 + rand() * 16 });
    }
  }

  const home = { x: -25, z: 0, dist: 900, yaw: -.18, pitch: .78 };
  const cam = { ...home }, goal = { ...home };
  let W = 0, H = 0, time = 0, running = false;

  function project(x, y, z) {
    const dx = x - cam.x, dz = z - cam.z, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
    const rx = dx * c - dz * s, rz = dx * s + dz * c;
    const depth = Math.max(80, rz * Math.cos(cam.pitch) - y * Math.sin(cam.pitch) + cam.dist);
    const f = (W < H ? Math.min(W / 420, H / 660) : Math.min(W / 660, H / 500)) * 900; // ให้เห็นครบทุกจุด
    return { x: W / 2 + f * rx / depth, y: H / 2 - f * (rz * Math.sin(cam.pitch) + y * Math.cos(cam.pitch)) / depth, k: f / depth, depth };
  }
  function shape(points, y, fill) {
    ctx.beginPath();
    points.forEach(([x, z], i) => { const p = project(x, y, z); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function land(poly) { // ซ้อนชั้นให้ดูมีความหนา
    for (let y = 0; y < 12; y += 2) shape(poly, y, '#0c2f2a');
    shape(poly, 12, '#1d5446');
  }
  function line(a, b, y, color, dash) {
    const p = project(a.x, y, a.z), q = project(b.x, y, b.z);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.setLineDash(dash); ctx.lineDashOffset = -time * 18; ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
  }
  function emoji(x, y, z, char, size) {
    const p = project(x, y, z);
    ctx.font = `${size * p.k}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = '#fff'; ctx.fillText(char, p.x, p.y);
  }
  function hut(x, z) { // บ้านยกเสาบนน้ำ
    const box = (y0, y1, w, color) => {
      const c = [[x - w, z - w], [x + w, z - w], [x + w, z + w], [x - w, z + w]];
      c.map((a, i) => [a, c[(i + 1) % 4]]).sort(([a, b], [d, e]) => project((d[0] + e[0]) / 2, y0, (d[1] + e[1]) / 2).depth - project((a[0] + b[0]) / 2, y0, (a[1] + b[1]) / 2).depth)
        .forEach(([a, b], i) => {
          ctx.beginPath();
          [[a, y0], [b, y0], [b, y1], [a, y1]].forEach(([[px, pz], py], n) => { const p = project(px, py, pz); n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
          ctx.fillStyle = color[i % 2]; ctx.fill();
        });
    };
    for (const [ox, oz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) line({ x: x + ox, z: z + oz }, { x: x + ox, z: z + oz }, 0, '#6b4a32', []);
    box(6, 22, 12, ['#8a5a3a', '#a56f47']);
    const tip = project(x, 36, z), r = [[-15, -15], [15, -15], [15, 15], [-15, 15]].map(([a, b]) => project(x + a, 22, z + b));
    r.map((a, i) => [a, r[(i + 1) % 4]]).sort((a, b) => b[0].depth + b[1].depth - a[0].depth - a[1].depth).forEach(([a, b], i) => {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(tip.x, tip.y); ctx.fillStyle = i % 2 ? '#dfe9ea' : '#b9cbd0'; ctx.fill();
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    shape([[-620, -340], [520, -340], [520, 340], [-620, 340]], -8, '#0e4257');
    ctx.strokeStyle = 'rgba(150,220,235,.22)'; ctx.lineWidth = 1.5;
    for (let z = -300; z <= 300; z += 46) for (let x = -560; x <= 480; x += 80) { // ระลอกน้ำ
      const ox = x + (z % 92 ? 40 : 0) + Math.sin(time + z) * 6, a = project(ox, -8, z), b = project(ox + 22, -8, z);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, a.y - 4 - Math.sin(time * 2 + x) * 2, b.x, b.y); ctx.stroke();
    }
    [coast, ...islands].forEach(land);
    line(stops[0], stops[1], 13, '#ffe0a7', [10, 9]);
    line(stops[1], stops[2], 13, '#ffe0a7', [10, 9]);
    line(stops[2], stops[3], 0, '#b9f2d8', [3, 10]);

    const things = trees.map(t => ({ d: project(t.x, 12, t.z).depth, go: () => {
      const a = project(t.x, 12, t.z), b = project(t.x, 12 + t.h, t.z);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = '#3c2d22'; ctx.lineWidth = 2 * a.k; ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x, b.y, t.h * .42 * b.k, 0, 7); ctx.fillStyle = t.h > 20 ? '#2f7a5c' : '#3f9470'; ctx.fill();
    } }));
    for (const [x, z] of [[250, -130], [214, -112], [284, -154]]) things.push({ d: project(x, 10, z).depth, go: () => hut(x, z) });
    const k = calm ? .5 : (time * .12) % 1, bx = stops[2].x + (stops[3].x - 40 - stops[2].x) * k, bz = stops[2].z + (stops[3].z + 22 - stops[2].z) * k;
    things.push({ d: project(bx, 0, bz).depth, go: () => emoji(bx, Math.sin(time * 4) * 2 - 4, bz, '🛶', 34) });
    things.sort((a, b) => b.d - a.d).forEach(t => t.go());

    stops.forEach((s, i) => { // ป้ายจุดแวะ
      const base = project(s.x, 12, s.z), top = project(s.x, 70 + (i % 2) * 22, s.z);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(base.x, base.y, 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.font = "600 13px 'Prompt', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const label = s.icon + ' ' + s.name, w = ctx.measureText(label).width + 20, x = Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, top.x));
      ctx.beginPath(); ctx.roundRect?.(x - w / 2, top.y - 15, w, 30, 15);
      ctx.fillStyle = buttons[i]?.getAttribute('aria-pressed') === 'true' ? '#b9f2d8' : 'rgba(5,27,35,.88)'; ctx.fill();
      ctx.fillStyle = buttons[i]?.getAttribute('aria-pressed') === 'true' ? '#07252c' : '#fff'; ctx.fillText(label, x, top.y + 1);
    });
  }

  function step() { // กล้องเลื่อนเข้าหาเป้าหมายอย่างนุ่มนวล
    for (const key in cam) cam[key] += (goal[key] - cam[key]) * (calm ? 1 : .09);
  }
  function loop(ms) {
    if (!running) return;
    time = ms / 1000; step(); draw(); requestAnimationFrame(loop);
  }
  const redraw = () => { if (calm) { step(); draw(); } };
  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    const yaw = W < H ? -.95 : -.18; // จอแนวตั้ง: หันให้เส้นทางวิ่งจากบนลงล่าง
    if (home.yaw !== yaw) { Object.assign(home, { yaw, x: W < H ? 35 : -25, z: W < H ? -35 : 0 }); Object.assign(cam, home); Object.assign(goal, home); }
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }).observe(cv);
  if (!calm) new IntersectionObserver(([e]) => {
    const was = running; running = e.isIntersecting;
    if (running && !was) requestAnimationFrame(loop);
  }).observe(cv);

  // ลากเพื่อหมุน
  let last = null;
  cv.addEventListener('pointerdown', (e) => { last = e; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!last) return;
    goal.yaw += (e.clientX - last.clientX) * .008;
    if (e.pointerType === 'mouse') goal.pitch = Math.min(1.35, Math.max(.4, goal.pitch + (e.clientY - last.clientY) * .005));
    last = e; redraw();
  });
  for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, () => { last = null; });

  const zoom = (f) => { goal.dist = Math.min(1500, Math.max(380, goal.dist * f)); redraw(); };
  root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'in') zoom(.78);
    else if (a === 'out') zoom(1.28);
    else if (a === 'left' || a === 'right') { goal.yaw += a === 'left' ? -.5 : .5; redraw(); }
    else { Object.assign(goal, home); buttons.forEach(x => x.setAttribute('aria-pressed', 'false')); note.textContent = 'แตะจุดแวะด้านล่างเพื่อซูมเข้าไปดู'; redraw(); }
  }));
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    Object.assign(goal, { x: stops[i].x, z: stops[i].z, dist: 520, pitch: .66 });
    note.textContent = stops[i].name + ' · ' + stops[i].text;
    redraw();
  }));
  document.fonts?.ready.then(() => draw());
})();
