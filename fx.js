(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $$ = (s) => [...document.querySelectorAll(s)];
  const clamp = (v) => Math.min(1, Math.max(0, v));

  // แถบความคืบหน้า + เมนูกระจกลอย
  const bar = Object.assign(document.createElement('div'), { className: 'progress' });
  const dock = document.querySelector('.desktop-nav').cloneNode(true);
  dock.className = 'dock'; dock.setAttribute('aria-label', 'เมนูลอย');
  document.body.append(bar, dock);

  // scrollytelling
  const chapters = $$('.chapter'), shots = $$('.stage img'), story = document.querySelector('.story-grid');
  let current = -1;
  function chapter(i) {
    if (i === current) return;
    current = i;
    chapters.forEach((c, n) => c.classList.toggle('on', n === i));
    shots.forEach((s, n) => s.classList.toggle('on', n === i));
  }

  // parallax + marquee ผูกกับการเลื่อน
  const hero = document.querySelector('.hero'), marquee = document.querySelector('.marquee div');
  let queued = false;
  function frame() {
    queued = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max ? y / max : 0})`;
    dock.classList.toggle('show', y > hero.offsetHeight * .7);
    const mid = innerHeight * (innerWidth > 820 ? .5 : .75);
    let at = 0;
    chapters.forEach((c, n) => { if (c.getBoundingClientRect().top < mid) at = n; });
    chapter(at);
    const r = story.getBoundingClientRect();
    story.querySelector('.route').style.setProperty('--p', clamp((innerHeight * .5 - r.top) / (r.height - innerHeight * .5)).toFixed(3));
    if (calm) return;
    if (y < hero.offsetHeight) hero.style.setProperty('--py', y * .25 + 'px');
    const m = marquee.parentElement.getBoundingClientRect();
    marquee.style.transform = `translateX(${(m.top - innerHeight) * .35}px)`;
  }
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  frame();
  if (calm) return;

  // kinetic typography: ตัดเป็นคำ (ไม่ตัดเป็นตัวอักษร สระและวรรณยุกต์ไทยจะได้ไม่หลุด)
  const seg = Intl.Segmenter && new Intl.Segmenter('th', { granularity: 'word' });
  for (const h of $$('h2, .hero-subtitle')) {
    let i = 0;
    for (const node of [...h.childNodes]) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      const parts = seg ? [...seg.segment(node.textContent)].map(s => s.segment) : node.textContent.split(/(\s+)/);
      const out = [];
      for (const p of parts) {
        const last = out[out.length - 1];
        if (/^\s+$/.test(p)) out.push(document.createTextNode(p));
        else if (/^[^\p{L}\p{N}]+$/u.test(p) && last?.nodeType === 1) last.textContent += p;
        else { const w = document.createElement('span'); w.className = 'word'; w.style.setProperty('--i', i++); w.textContent = p; out.push(w); }
      }
      node.replaceWith(...out);
    }
    h.classList.add('split');
  }

  // เผยเนื้อหาเมื่อเลื่อนถึง
  const risers = $$('.info-cell, .photo-gallery figure, .day');
  risers.forEach((el, i) => { el.classList.add('rise'); el.style.transitionDelay = (i % 4) * 80 + 'ms'; });
  document.documentElement.classList.add('fx');
  const seen = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) {
      const el = e.target;
      el.classList.add('in'); seen.unobserve(el);
      setTimeout(() => { el.style.transitionDelay = ''; }, 1200);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  [...risers, ...$$('.split')].forEach(el => seen.observe(el));

  // micro-interactions
  for (const b of $$('.primary-button, .ghost-button')) {
    b.addEventListener('pointerdown', (e) => {
      const r = b.getBoundingClientRect(), dot = document.createElement('i');
      dot.className = 'ripple'; dot.style.left = e.clientX - r.left + 'px'; dot.style.top = e.clientY - r.top + 'px';
      b.append(dot); setTimeout(() => dot.remove(), 600);
    });
  }
  if (fine) {
    for (const el of $$('.hero-card, .info-cell')) {
      el.append(Object.assign(document.createElement('i'), { className: 'glow' }));
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', x * 100 + '%'); el.style.setProperty('--my', y * 100 + '%');
        el.style.setProperty('--rx', (.5 - y) * 10 + 'deg'); el.style.setProperty('--ry', (x - .5) * 12 + 'deg');
      });
    }
    for (const b of $$('.primary-button, .ghost-button')) {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--tx', (e.clientX - r.left - r.width / 2) * .18 + 'px');
        b.style.setProperty('--ty', (e.clientY - r.top - r.height / 2) * .3 + 'px');
      });
      b.addEventListener('pointerleave', () => { b.style.removeProperty('--tx'); b.style.removeProperty('--ty'); });
    }
  }

  // WebGL: ผิวน้ำ 3D จากจุดแสง คลื่นตามเมาส์ / นิ้ว
  function sea(host) {
    const cv = Object.assign(document.createElement('canvas'), { className: 'sea' });
    cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', { antialias: false });
    if (!gl) return;
    const program = gl.createProgram();
    const add = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s); };
    add(gl.VERTEX_SHADER, `
      attribute vec2 p; uniform float t, aspect, dpr; uniform vec2 m; varying float h, fade;
      void main() {
        float x = p.x * 9.0, z = p.y * 12.0 + 1.6;
        float d = distance(vec2(p.x, p.y), m);
        h = sin(x * 1.3 + t) * .16 + sin(z * 1.1 - t * 1.4) * .18 + sin((x + z) * .7 + t * .6) * .12 + sin(d * 26.0 - t * 5.0) * .2 * exp(-d * 5.0);
        gl_Position = vec4(x / z * 1.5 / max(aspect, .9), (h - 1.5) / z * 1.3 + .12, 0.0, 1.0);
        gl_PointSize = dpr * (1.2 + 5.0 / z + max(h, 0.0) * 2.5);
        fade = smoothstep(13.6, 4.0, z);
      }`);
    add(gl.FRAGMENT_SHADER, `
      precision mediump float; varying float h, fade;
      void main() {
        float a = smoothstep(.5, .1, length(gl_PointCoord - .5));
        vec3 c = mix(vec3(.25,.62,.85), vec3(.8,1.0,.9), clamp(h * 1.8 + .4, 0.0, 1.0));
        gl_FragColor = vec4(c, a * fade * .7);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    host.append(cv); gl.useProgram(program);
    const nx = innerWidth < 700 ? 70 : 150, nz = 70, pts = new Float32Array(nx * nz * 2);
    for (let i = 0, k = 0; i < nx; i++) for (let j = 0; j < nz; j++) { pts[k++] = i / (nx - 1) * 2 - 1; pts[k++] = j / (nz - 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const u = (n) => gl.getUniformLocation(program, n), uT = u('t'), uA = u('aspect'), uD = u('dpr'), uM = u('m');
    let mx = 9, my = 9, running = false;
    host.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width * 2 - 1; my = clamp((r.bottom - e.clientY) / r.height);
    }, { passive: true });
    function draw(ms) {
      if (!running) return;
      const dpr = Math.min(devicePixelRatio, 1.5), w = cv.clientWidth * dpr | 0, h = cv.clientHeight * dpr | 0;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform1f(uT, ms / 1000); gl.uniform1f(uA, w / h); gl.uniform1f(uD, dpr); gl.uniform2f(uM, mx, my);
      gl.drawArrays(gl.POINTS, 0, nx * nz);
      requestAnimationFrame(draw);
    }
    new IntersectionObserver(([e]) => { // วาดเฉพาะตอนมองเห็น ประหยัดแบต
      const was = running; running = e.isIntersecting;
      if (running && !was) requestAnimationFrame(draw);
    }).observe(cv);
  }
  sea(hero);
  sea(document.querySelector('.closing'));
})();
