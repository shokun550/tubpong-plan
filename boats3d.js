// เรือใบ 3D (WebGL ล้วน) ของรถแต่ละคัน ถ้าเครื่องไม่รองรับ จะเห็นกรอบรูปเรือแบบแบนแทน
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sailColors = ['#f6ead2', '#f6ead2'], flagColors = [[.73, .95, .85], [.42, .73, .94]];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // ---- รูปทรง: ทุกชิ้นเป็นผิวตาราง u,v ---- แต่ละจุด: ตำแหน่ง3 นอร์มัล3 สี3 uv2
  function surface(out, nu, nv, f, color, uv) {
    const sub = (a, b) => a.map((v, i) => v - b[i]);
    const vert = (i, j, cu, cv) => {
      const u = i / nu, v = j / nv, e = .002;
      const a = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = Math.hypot(...n) || 1;
      out.push(...f(u, v), ...n.map(x => x / len), ...color(cu, cv), ...(uv ? uv(u, v) : [-1, -1]));
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const cu = (i + .5) / nu, cv = (j + .5) / nv;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) vert(i + a, j + b, cu, cv);
    }
  }
  const half = (s) => .82 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), s < 0 ? 3.4 : 2.2)), .75) + (s < 0 ? .03 : 0);
  const top = (s) => .42 + .5 * Math.pow(Math.abs(s), 3.5) + (s > 0 ? .18 * s ** 6 : 0);
  const keel = (s) => -.42 + .55 * s ** 6;
  const hull = (s, a, grow = 1) => [s * 2.2, top(s) - (top(s) - keel(s)) * Math.pow(Math.max(0, Math.sin(a)), .75), half(s) * grow * Math.cos(a)];
  const solid = (c) => () => c;
  const rod = (out, a, b, r, c) => surface(out, 1, 8, (u, v) => {
    const d = b.map((x, i) => x - a[i]), up = Math.abs(d[1]) > Math.hypot(d[0], d[2]);
    const t = v * Math.PI * 2, o = up ? [Math.cos(t) * r, 0, Math.sin(t) * r] : [0, Math.cos(t) * r, Math.sin(t) * r];
    return a.map((x, i) => x + d[i] * u + o[i]);
  }, solid(c));

  function build(index) {
    const m = [], wood = [.56, .31, .16], dark = [.37, .19, .1], trim = [.93, .75, .5], white = [.93, .93, .88];
    surface(m, 48, 24, (u, v) => hull(u * 2 - 1, v * Math.PI), (u, v) => {
      const depth = Math.sin(v * Math.PI);
      if (depth > .93) return [.55, .16, .12]; // ท้องเรือแดง
      if (depth > .86) return white;
      return (v * 24 | 0) % 2 ? wood : mix(wood, dark, .45);
    });
    for (const side of [0, Math.PI]) surface(m, 48, 3, (u, v) => { // กราบเรือ
      const s = u * 2 - 1, p = hull(s, side, 1.06); p[1] += .09 * (v - .3); return p;
    }, solid(trim));
    surface(m, 40, 8, (u, v) => { const s = u * 1.9 - .95; return [s * 2.2, top(s) - .2, half(s) * .9 * (v * 2 - 1)]; },
      (u, v) => (v * 8 | 0) % 2 ? [.72, .5, .29] : [.66, .44, .25]); // พื้นเรือ
    for (const x of [-1.25, -.55, .95]) surface(m, 1, 1, (u, v) => [x + u * .22, .36, (v * 2 - 1) * half(x / 2.2) * .94], solid(dark)); // ที่นั่ง
    rod(m, [.2, .1, 0], [.2, 2.75, 0], .045, dark);
    rod(m, [.2, .75, 0], [-1.35, .75, 0], .028, dark);
    rod(m, [1.9, .7, 0], [2.65, 1.02, 0], .026, dark); // หัวเรือ
    surface(m, 16, 16, (u, v) => { // ใบหลัก โป่งรับลม
      const w = 1.5 * (1 - v * .96);
      return [.14 - u * w, .8 + v * 1.85, Math.sin(u * Math.PI) * Math.sin(v * 2.6 + .25) * .3];
    }, () => [.96, .91, .8], (u, v) => [u * (1 - v * .96), v]);
    surface(m, 10, 10, (u, v) => [.27 + u * 2.3 * (1 - v) + v * .02, 1.0 + u * (1 - v) * .02 + v * 1.55, Math.sin(u * Math.PI) * (1 - v) * .2], solid(flagColors[index])); // ใบหน้า
    surface(m, 8, 1, (u, v) => [.2 - u * .62, 2.75 - v * .26 * (1 - u) - u * .13, Math.sin(u * 7) * .05], solid(flagColors[index])); // ธง
    return new Float32Array(m);
  }
  function water() {
    const m = [];
    surface(m, 40, 40, (u, v) => { const r = v * 3.6, a = u * Math.PI * 2; return [Math.cos(a) * r * 1.12, -.08, Math.sin(a) * r * .8]; }, (u, v) => [v, 0, 0]);
    return new Float32Array(m);
  }

  const vs = `
    attribute vec3 p, n, c; attribute vec2 uv; uniform mat4 proj, model; uniform float t; uniform mediump float sea;
    varying vec3 vn, vc, vp; varying vec2 vt;
    void main() {
      vec3 q = p, nn = n; vc = c; vt = uv;
      if (sea > .5) {
        q.y += sin(p.x * 3.1 + t * 2.0) * .045 + sin(p.z * 4.3 - t * 1.6) * .04;
        nn = normalize(vec3(-cos(p.x * 3.1 + t * 2.0) * .14, 1.0, -cos(p.z * 4.3 - t * 1.6) * .17));
      }
      vec4 w = model * vec4(q, 1.0); vp = w.xyz; vn = mat3(model) * nn; gl_Position = proj * w;
    }`;
  const fs = `
    precision mediump float; varying vec3 vn, vc, vp; varying vec2 vt; uniform mediump float sea; uniform vec3 eye; uniform sampler2D sail;
    void main() {
      vec3 n = normalize(vn), v = normalize(eye - vp), l = normalize(vec3(.5, .8, .45));
      if (dot(n, v) < 0.0) n = -n;
      float diff = max(dot(n, l), 0.0), spec = pow(max(dot(reflect(-l, n), v), 0.0), 40.0), rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      if (sea > .5) {
        float edge = vc.x;
        vec3 col = mix(vec3(.03, .22, .3), vec3(.3, .68, .82), rim) + vec3(1.0, .86, .62) * spec;
        gl_FragColor = vec4(col, (1.0 - smoothstep(.45, 1.0, edge)) * .78);
        return;
      }
      vec3 base = vt.x >= 0.0 ? texture2D(sail, vt).rgb : vc;
      gl_FragColor = vec4(base * (.45 + .68 * diff) + vec3(1.0, .9, .7) * spec * .22 + vec3(.35, .6, .75) * rim * .25, 1.0);
    }`;

  const mul = (a, b) => a.map((_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + i % 4] * b[(i - i % 4) + k], 0));
  const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const rx = (a) => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];
  const ry = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
  const rz = (a) => [Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  document.querySelectorAll('.boat').forEach((card, index) => {
    const cv = document.createElement('canvas');
    const gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: false });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); return; }
    gl.useProgram(program);
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'เรือใบ 3 มิติของคันที่ ' + (index + 1) + ' ลากเพื่อหมุน');
    card.querySelector('span').after(cv); card.classList.add('gl');

    // เลขคันบนใบเรือ
    const art = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), a2 = art.getContext('2d');
    a2.fillStyle = sailColors[index]; a2.fillRect(0, 0, 256, 256);
    a2.strokeStyle = 'rgba(120,90,50,.25)'; a2.lineWidth = 3;
    for (let y = 40; y < 256; y += 44) { a2.beginPath(); a2.moveTo(0, y); a2.lineTo(256, y); a2.stroke(); }
    a2.fillStyle = '#0d3a4a'; a2.font = "700 120px 'Kanit', sans-serif"; a2.textAlign = 'center';
    a2.save(); a2.translate(88, 176); a2.scale(-1, 1); a2.fillText(String(index + 1), 0, 0); a2.restore();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, art);
    gl.generateMipmap(gl.TEXTURE_2D);

    const meshes = [build(index), water()].map(data => {
      const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return { buffer, count: data.length / 11 };
    });
    const at = ['p', 'n', 'c', 'uv'].map(n => gl.getAttribLocation(program, n));
    const u = (n) => gl.getUniformLocation(program, n), uP = u('proj'), uM = u('model'), uT = u('t'), uS = u('sea'), uE = u('eye');
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let turn = 0, last = null, running = false;
    function paint(t) {
      const dpr = Math.min(devicePixelRatio, 2), w = cv.clientWidth * dpr | 0, h = cv.clientHeight * dpr | 0;
      if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      const aspect = w / h, tan = Math.tan(.3), dist = Math.max(2.9 / (tan * aspect), 1.9 / tan), pitch = .24, lift = .95;
      const proj = [1 / (tan * aspect), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, -1.02, -1, 0, 0, -.4, 0];
      const view = mul(move(0, 0, -dist), mul(rx(pitch), move(0, -lift, 0)));
      const yaw = -.35 + turn + Math.sin(t * .35 + index * 2) * .3, roll = Math.sin(t * 1.3 + index) * .045;
      const bob = Math.sin(t * 1.7 + index * 2) * .05;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(uP, false, mul(proj, view)); gl.uniform1f(uT, t);
      gl.uniform3f(uE, 0, lift + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
      meshes.forEach((mesh, i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
        [[3, 0], [3, 3], [3, 6], [2, 9]].forEach(([size, offset], k) => { gl.enableVertexAttribArray(at[k]); gl.vertexAttribPointer(at[k], size, gl.FLOAT, false, 44, offset * 4); });
        gl.uniform1f(uS, i);
        gl.uniformMatrix4fv(uM, false, i ? ry(yaw * .3) : mul(move(0, bob, 0), mul(ry(yaw), mul(rz(Math.sin(t * 1.1) * .025), rx(roll)))));
        gl.depthMask(!i); gl.drawArrays(gl.TRIANGLES, 0, mesh.count); gl.depthMask(true);
      });
    }
    const still = () => paint(2);
    new ResizeObserver(() => (calm ? still() : paint(performance.now() / 1000))).observe(cv);
    cv.addEventListener('pointerdown', (e) => { last = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (last === null) return; turn += (e.clientX - last) * .012; last = e.clientX; if (calm) still(); });
    for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, () => { last = null; });
    if (calm) return;
    let before = 0;
    function loop(ms) {
      if (!running) return;
      if (ms - before > 30) { before = ms; paint(ms / 1000); }
      requestAnimationFrame(loop);
    }
    new IntersectionObserver(([e]) => { const was = running; running = e.isIntersecting; if (running && !was) requestAnimationFrame(loop); }).observe(cv);
  });
})();
