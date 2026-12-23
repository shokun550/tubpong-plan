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
  // ขอบฟ้าอยู่ใต้หัวข้อ นับเป็นสัดส่วนจากด้านล่าง
  sea(hero, () => innerWidth > 820 ? .66 : .74);
  sea(document.querySelector('.closing'), () => .62);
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

  // WebGL: ทะเลยามเย็น คลื่นขยับตลอด แตะหรือเลื่อนเมาส์แล้วน้ำกระเพื่อม
  function sea(host, horizon) {
    const cv = Object.assign(document.createElement('canvas'), { className: 'sea' });
    cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', { antialias: false });
    if (!gl) return; // ไม่มี WebGL ใช้รูปเดิมต่อ
    const program = gl.createProgram();
    const add = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s); };
    add(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }');
    add(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 res, touch; uniform float t, hy;
      const vec3 SUN = vec3(.33, .13, .935);
      float hash(vec2 p) { p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      // value noise คืนค่า (ความสูง, ความชัน x, ความชัน y)
      vec3 noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
        float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
        return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y,
                    du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
      }
      vec3 sky(vec3 d) {
        float y = max(d.y, 0.0), s = max(dot(d, SUN), 0.0);
        vec3 c = mix(vec3(.80, .52, .40), vec3(.16, .38, .48), smoothstep(0.0, .17, y));
        c = mix(c, vec3(.02, .09, .15), smoothstep(.12, .65, y));
        c += vec3(1.0, .62, .34) * (pow(s, 24.0) * .45 + pow(s, 400.0) * .6);
        return c + vec3(1.0, .88, .66) * smoothstep(.99935, .99965, s);
      }
      void main() {
        float f = min(res.y * .85, res.x * 1.3), line = hy * res.y;
        vec2 px = gl_FragCoord.xy - vec2(res.x * .5, line);
        vec3 col;
        if (px.y >= 0.0) {
          col = sky(normalize(vec3(px / f, 1.0)));
          // ป่าชายเลนไกล ๆ
          float x = px.x / f;
          float tree = (.014 + .022 * noise(vec2(x * 7.0, 1.0)).x + .012 * noise(vec2(x * 38.0, 4.0)).x) * smoothstep(-.75, -.15, -x);
          col = mix(col, vec3(.025, .09, .11), 1.0 - smoothstep(tree * f - 1.0, tree * f + 1.0, px.y));
        } else {
          float z = 3.0 * f / max(-px.y, .6);
          vec2 w = vec2(px.x * z / f, z), g = vec2(0.0);
          float foot = z * z / (3.0 * f), freq = .28, amp = .55;
          mat2 turn = mat2(.8, .6, -.6, .8), rot = mat2(1.0, 0.0, 0.0, 1.0);
          for (int i = 0; i < 6; i++) {
            float keep = exp(-pow(freq * foot * 1.3, 2.0));
            vec3 n = noise(rot * w * freq * vec2(.75, 1.35) + vec2(t * (.22 + .09 * float(i)), -t * (.34 + .07 * float(i))));
            g += (n.yz * vec2(.75, 1.35)) * rot * amp * freq * keep;
            rot = turn * rot; freq *= 1.85; amp *= .5;
          }
          float d = distance(vec2(px.x, -px.y), vec2(touch.x, touch.y)) / f;
          g += normalize(px + vec2(.001)) * sin(d * 90.0 - t * 7.0) * .22 * exp(-d * 9.0);
          vec3 nor = normalize(vec3(-g.x, 1.0, -g.y)), v = normalize(vec3(-w.x, 3.0, -w.y));
          vec3 r = reflect(-v, nor); r.y = abs(r.y);
          float fres = .03 + .97 * pow(1.0 - max(dot(nor, v), 0.0), 4.0);
          col = mix(vec3(.012, .105, .135), sky(r), clamp(fres, 0.0, 1.0));
          col += vec3(1.0, .72, .45) * pow(max(dot(r, SUN), 0.0), 180.0) * .9;
          col = mix(col, vec3(.38, .34, .33), smoothstep(40.0, 260.0, z));
        }
        gl_FragColor = vec4(col + (hash(gl_FragCoord.xy) - .5) / 160.0, 1.0);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); return; }
    host.append(cv); host.classList.add('has-sea'); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(program, n), uR = u('res'), uT = u('t'), uH = u('hy'), uM = u('touch');
    const scale = Math.min(devicePixelRatio, 1.5) * .6; // วาดเล็กกว่าจอแล้วขยาย ประหยัดแบต
    let tx = -9999, ty = -9999, running = false, last = 0;
    host.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      tx = e.clientX - r.left - r.width / 2; ty = e.clientY - r.top - (1 - horizon()) * r.height;
    }, { passive: true });
    host.addEventListener('pointerleave', () => { tx = ty = -9999; });
    function paint(seconds) {
      const w = cv.clientWidth * scale | 0, h = cv.clientHeight * scale | 0;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      const drift = calm ? 0 : clamp(-cv.getBoundingClientRect().top / h) * .08; // parallax ของขอบฟ้า
      gl.uniform2f(uR, w, h); gl.uniform1f(uT, seconds); gl.uniform1f(uH, horizon() - drift); gl.uniform2f(uM, tx * scale, ty * scale);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (calm) { new ResizeObserver(() => paint(12)).observe(cv); return; } // ลดการเคลื่อนไหว: ภาพนิ่ง
    function draw(ms) {
      if (!running) return;
      if (ms - last > 30) { last = ms; paint(ms / 1000 % 3600); } // ราว 30 เฟรมต่อวินาที
      requestAnimationFrame(draw);
    }
    new IntersectionObserver(([e]) => { // วาดเฉพาะตอนมองเห็น
      const was = running; running = e.isIntersecting;
      if (running && !was) requestAnimationFrame(draw);
    }).observe(cv);
  }
})();
