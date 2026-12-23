/* Spinning phone and peg for the retro Crew design, plus the circle colour change. */
(function () {
  const VS = `#version 300 es
in vec3 p; in vec3 n; uniform mat4 uVP,uLVP; uniform vec3 uS,uT; uniform mat3 uR; out vec3 N,W; out vec4 L;
void main(){vec3 w=uR*(p*uS)+uT;W=w;N=uR*(n/uS);L=uLVP*vec4(w,1.);gl_Position=uVP*vec4(w,1.);}`;
  const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 N,W; in vec4 L; out vec4 o; uniform sampler2DShadow uSh; uniform vec3 uC,uEye,uKey,uFire,uSky,uGnd,uKeyC; uniform float uE,uFireI;
void main(){
 vec3 n=normalize(N),v=normalize(uEye-W);
 vec3 q=L.xyz/L.w*.5+.5;float s=0.;float b=.0012+.003*(1.-max(dot(n,uKey),0.));
 for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uSh,vec3(q.xy+vec2(x,y)*1.4/1536.,q.z-b));
 s/=9.;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)s=1.;
 float d=max(dot(n,uKey),0.)*s;
 vec3 l=mix(uGnd,uSky,n.y*.5+.5)+uKeyC*d;
 vec3 f=uFire-W;float r2=dot(f,f);l+=vec3(1.,.42,.14)*uFireI*(max(dot(n,normalize(f)),0.)*.85+.15)/(.6+r2);
 vec3 h=normalize(uKey+v);float sp=pow(max(dot(n,h),0.),48.)*s*.35;
 float rim=pow(1.-max(dot(n,v),0.),3.)*.22;
 vec3 c=uC*l+sp+rim*uSky;c=mix(c,uC*1.5,uE);
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.);}`;
  const DV = `#version 300 es
in vec3 p; uniform mat4 uVP; uniform vec3 uS,uT; uniform mat3 uR; void main(){gl_Position=uVP*vec4(uR*(p*uS)+uT,1.);}`;
  const DF = `#version 300 es
precision mediump float; void main(){}`;

  // ---- small maths ----
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const look = (e, t) => { const z = norm(sub(e, t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
  const persp = (f, a, n, r) => [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0];
  const ortho = (s, n, f) => [1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1];
  const rot = ([x, y, z]) => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return [c * e + d * b * f, a * f, -d * e + c * b * f, -c * f + d * b * e, a * e, d * f + c * b * e, d * a, -b, c * a]; };
  const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const ease = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  // ---- shapes, as lists of position and normal ----
  function lathe(pts, seg = 40) {
    const nr = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const o = [], put = (i, k) => { const t = k / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); o.push(pts[i][0] * c, pts[i][1], pts[i][0] * s, nr[i][0] * c, nr[i][1], nr[i][0] * s); };
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { put(i, k); put(i + 1, k); put(i + 1, k + 1); put(i, k); put(i + 1, k + 1); put(i, k + 1); }
    return o;
  }
  function box(w, h, d, r) {
    const H = [w / 2, h / 2, d / 2], ax = H.map((x) => [-x, -x + r * .12, -x + r * .45, -x + r, x - r, x - r * .45, x - r * .12, x]), o = [];
    const put = (q) => { const i = q.map((c, k) => Math.max(-H[k] + r, Math.min(H[k] - r, c))), n = norm(sub(q, i)); o.push(i[0] + n[0] * r, i[1] + n[1] * r, i[2] + n[2] * r, ...n); };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3;
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const P = (x, y) => { const q = [0, 0, 0]; q[a] = s * H[a]; q[u] = ax[u][x]; q[v] = ax[v][y]; put(q); }; P(i, j); P(i + 1, j); P(i + 1, j + 1); P(i, j); P(i + 1, j + 1); P(i, j + 1); } }
    return o;
  }
  const flat = (tris) => tris.flatMap(([a, b, c]) => { const n = norm(cross(sub(b, a), sub(c, a))); return [a, b, c].flatMap((q) => [...q, ...n]); });
  const ball = (r, y = 0, from = 0, to = Math.PI, k = 18) => Array.from({ length: k + 1 }, (_, i) => { const a = from + (to - from) * i / k; return [Math.max(0, Math.sin(a) * r), y - Math.cos(a) * r]; });
  const disc = (r, h, e) => [[0, 0], [r - e, 0], [r - e * .3, e * .3], [r, e], [r, h - e], [r - e * .3, h - e * .3], [r - e, h], [r - e * 1.6, h], [0, h]];
  const tw = 1, th = 1.45, td = .95;
  const SHAPES = {
    peg: lathe([[0, 0], [.31, 0], [.35, .02], [.36, .06], [.34, .12], [.27, .36], [.205, .6], [.17, .74], ...ball(.27, .99, .68)]),
    ball: lathe(ball(1), 24), disc: lathe(disc(1, 1, .04), 72), coin: lathe(disc(.24, .085, .025), 28), pole: lathe([[.035, 0], [.035, 2.7], [0, 2.7]], 10),
    log: lathe([[0, -.42], [.08, -.42], [.09, -.4], [.09, .4], [.08, .42], [0, .42]], 14), flame: lathe([[0, 0], [.14, .03], [.24, .16], [.25, .3], [.18, .52], [.08, .76], [0, .95]], 20),
    land: lathe([[0, -1.25], [.9, -1.2], [2.1, -.95], [3.3, -.55], [3.95, -.2], [4.02, -.08], [3.98, 0], [3.9, .01]], 72), top: lathe([[3.95, -.06], [3.93, .0], [3.86, .03], [0, .03]], 72),
    leaf: lathe([[0, 0], [.6, .02], [.64, .08], [.58, .18], [.05, 1.08], [0, 1.1]], 28), trunk: lathe([[.1, 0], [.08, .5], [0, .5]], 12),
    lane: box(4.7, .12, .92, .055), fill: box(1, .1, .74, .045), bill: box(.86, 1.2, .07, .03), line: box(1, .07, .03, .012), step: box(1.5, 1, 1.5, .07),
    band: lathe([[.2, 0], [.23, 0], [.25, .13], [.215, .13], [.19, .02]], 32), spike: lathe([[.055, 0], [.03, .1], [0, .17]], 12), cap: lathe([[.27, 0], [.275, .05], ...ball(.27, .05, Math.PI / 2).slice(1)], 32), brim: lathe([[0, 0], [.2, 0], [.21, .02], [.2, .04], [0, .04]], 24),
    tent: flat([[[-tw, 0, td], [0, th, td], [0, th, -td]], [[-tw, 0, td], [0, th, -td], [-tw, 0, -td]], [[tw, 0, td], [0, th, -td], [0, th, td]], [[tw, 0, td], [tw, 0, -td], [0, th, -td]], [[-tw, 0, td], [tw, 0, td], [0, th, td]], [[tw, 0, -td], [-tw, 0, -td], [0, th, -td]]]),
    door: flat([[[-.42, 0, td + .012], [.42, 0, td + .012], [0, 1.05, td + .012]]])
  };

  const THEMES = [
    { bg: '#5A6F60', dark: '#46584C', acc: '#D794BC', body: '#22332B' }, { bg: '#56737F', dark: '#435C67', acc: '#F47A52', body: '#DCE5E4' },
    { bg: '#69754F', dark: '#535D3E', acc: '#F2AC45', body: '#3A3626' }, { bg: '#9A5260', dark: '#7D404D', acc: '#8BE08F', body: '#571E2B' }];
  const CREAM = '#FFF8E6', INK = '#1E2420', FONT = '"Londrina Solid", Impact, sans-serif', TEXT = 'Figtree, system-ui, sans-serif';
  const VS3 = `#version 300 es
in vec3 p; in vec3 n; in vec2 a; uniform mat4 uVP; uniform vec3 uS,uT; uniform mat3 uR,uQ; uniform vec3 uO; out vec3 N,W; out vec2 U;
void main(){vec3 l=uR*(p*uS)+uT;vec3 w=uQ*l+uO;W=w;N=uQ*(uR*(n/uS));U=a;gl_Position=uVP*vec4(w,1.);}`;
  const FS3 = `#version 300 es
precision highp float; in vec3 N,W; in vec2 U; out vec4 o; uniform vec3 uC,uEye,uAcc; uniform float uTex,uGloss; uniform sampler2D uM;
void main(){vec3 n=normalize(N),v=normalize(uEye-W),c=uC;if(uTex>.5)c=pow(texture(uM,U).rgb,vec3(2.2));
 vec3 k=normalize(vec3(-.55,.8,.9));float d=max(dot(n,k),0.);vec3 l=mix(vec3(.42,.38,.4),vec3(.66,.66,.64),n.y*.5+.5)+vec3(.9,.85,.78)*d;
 vec3 r=reflect(-v,n);float s=smoothstep(.45,.62,r.x)*smoothstep(.95,.75,r.x)*.55+smoothstep(-.62,-.74,r.x)*smoothstep(-.96,-.86,r.x)*.35;
 float f=pow(1.-max(dot(n,v),0.),3.);vec3 h=normalize(k+v);
 c=c*l+uGloss*(s*vec3(.55)*(.35+f)+pow(max(dot(n,h),0.),70.)*.5)+f*.16*uAcc;
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.);}`;

  // rounded phone body, and a flat face that carries a picture
  function outline(w, h, r, k = 10) { const o = []; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([x, y, q]) => { for (let i = 0; i <= k; i++) { const a = (q + i / k) * Math.PI / 2; o.push([x * (w / 2 - r) + Math.cos(a) * r, y * (h / 2 - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } }); return o; }
  function slab(w, h, r, d, b) {
    const O = outline(w, h, r), o = [], L = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; L.push([-(1 - Math.sin(a)) * b, d / 2 - (1 - Math.cos(a)) * b * 0 - b + Math.cos(a) * b, Math.sin(a), Math.cos(a)]); }
    const lv = [...L, ...L.map((q) => [q[0], -q[1], q[2], -q[3]]).reverse()], put = (e, l) => o.push(e[0] + e[2] * l[0], e[1] + e[3] * l[0], l[1], e[2] * l[2], e[3] * l[2], l[3]);
    for (let j = 0; j < lv.length - 1; j++) O.forEach((e, i) => { const g = O[(i + 1) % O.length]; put(e, lv[j]); put(e, lv[j + 1]); put(g, lv[j + 1]); put(e, lv[j]); put(g, lv[j + 1]); put(g, lv[j]); });
    for (const s of [1, -1]) O.forEach((e, i) => { const g = O[(i + 1) % O.length]; [[0, 0, 0, 0], e, g].forEach((q) => o.push(q[0] - q[2] * b, q[1] - q[3] * b, s * d / 2, 0, 0, s)); });
    return o;
  }
  function face(w, h, r, z, back) { const O = outline(w, h, r), o = [], uv = [], s = back ? -1 : 1; O.forEach((e, i) => { [[0, 0], e, O[(i + 1) % O.length]].forEach((q) => { o.push(q[0], q[1], z, 0, 0, s); uv.push(s * q[0] / w + .5, .5 - q[1] / h); }); }); o.uv = uv; return o; }
  const PW = 1.62, PH = 3.3, G = { ...SHAPES, slab: slab(PW, PH, .27, .2, .07), front: face(PW - .15, PH - .15, .2, .1025), back: face(PW - .15, PH - .15, .2, -.1025, 1), isl: slab(.42, .11, .054, .02, .008), btn: box(.05, .42, .07, .02), lens: lathe(disc(.17, .06, .02), 36), party: lathe([[.2, 0], [.03, .5], [0, .52]], 28), sign: box(.95, .62, .08, .035), post: lathe([[.035, 0], [.035, 1.1], [0, 1.1]], 12) };

  // ---- pictures on the phone ----
  function pic(paint) { const c = document.createElement('canvas'); c.width = 600; c.height = 1286; paint(c.getContext('2d')); return c; }
  const rr = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const tx = (g, s, x, y, z, c, f = TEXT, w = 600, al = 'left') => { g.fillStyle = c; g.font = `${w} ${z}px ${f}`; g.textAlign = al; g.fillText(s, x, y); };
  const base = (g, t, a, b) => { g.fillStyle = t.dark; g.fillRect(0, 0, 600, 1286); g.fillStyle = t.acc; g.beginPath(); g.moveTo(0, 0); g.lineTo(600, 0); g.lineTo(600, 470); g.quadraticCurveTo(300, 560, 0, 470); g.fill(); g.save(); g.fillStyle = INK; g.font = `900 150px ${FONT}`; g.textAlign = 'center'; g.fillText(a, 300, 260, 520); g.restore(); tx(g, b, 300, 330, 36, INK, TEXT, 600, 'center'); };
  const FRONT = [
    (g, t) => { base(g, t, 'BONFIRE', 'Saturday 16 Jan, 7:30 pm'); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(150 + i * 75, 640, 50, 0, 7); g.fillStyle = [t.bg, '#F47A52', '#F2AC45', '#56737F', '#9A5260'][i]; g.fill(); g.lineWidth = 8; g.strokeStyle = t.dark; g.stroke(); } tx(g, 'ARMKS'[0], 150, 655, 40, CREAM, TEXT, 700, 'center'); [...'RMKS'].forEach((s, i) => tx(g, s, 225 + i * 75, 655, 40, i === 1 || i === 0 ? INK : CREAM, TEXT, 700, 'center')); tx(g, '6 friends are going', 300, 770, 40, CREAM, TEXT, 700, 'center'); rr(g, 50, 850, 500, 110, 55, INK); tx(g, 'Going', 300, 920, 46, CREAM, TEXT, 700, 'center'); rr(g, 50, 985, 240, 100, 50, 'rgba(24,28,25,.42)'); rr(g, 310, 985, 240, 100, 50, 'rgba(24,28,25,.42)'); tx(g, 'Maybe', 170, 1048, 38, CREAM, TEXT, 700, 'center'); tx(g, "Can't go", 430, 1048, 38, CREAM, TEXT, 700, 'center'); },
    (g, t) => { base(g, t, 'WHERE TO?', '6 votes, closes Friday'); [['Beach', 3], ['Trek', 2], ['Movie', 1]].forEach(([n, v], i) => { const y = 610 + i * 175; rr(g, 50, y, 500, 140, 34, 'rgba(24,28,25,.42)'); g.save(); g.beginPath(); g.roundRect(50, y, 500, 140, 34); g.clip(); g.fillStyle = i ? '#A9BCC2' : t.acc; g.fillRect(50, y, i === 2 ? 26 : 500 * v / 6, 140); g.restore(); tx(g, n, 85, y + 88, 52, i === 2 ? CREAM : INK, TEXT, 700); tx(g, String(v), 515, y + 92, 64, CREAM, FONT, 900, 'right'); }); },
    (g, t) => { base(g, t, '\u20B92,400', 'Dinner, split between 6'); ['Asha', 'Ravi', 'Meena', 'Kiran'].forEach((n, i) => { const y = 620 + i * 118; g.beginPath(); g.arc(95, y + 30, 42, 0, 7); g.fillStyle = ['#D794BC', '#F47A52', '#8BE08F', '#A9BCC2'][i]; g.fill(); tx(g, n[0], 95, y + 45, 40, INK, TEXT, 700, 'center'); tx(g, n, 165, y + 45, 44, CREAM, TEXT, 600); tx(g, '\u20B9400', 545, y + 47, 54, CREAM, TEXT, 700, 'right'); }); rr(g, 50, 1110, 500, 105, 52, INK); tx(g, 'Settle up', 300, 1177, 44, CREAM, TEXT, 700, 'center'); },
    (g, t) => { base(g, t, 'CAMPERS', '9 friends, 1 invite link'); [['Asha', 'Owner'], ['Ravi', 'Admin'], ['Meena', 'Member'], ['Kiran', 'Member']].forEach(([n, r], i) => { const y = 600 + i * 128; rr(g, 50, y, 500, 108, 30, 'rgba(24,28,25,.42)'); g.beginPath(); g.arc(112, y + 54, 38, 0, 7); g.fillStyle = ['#D794BC', '#F47A52', '#F2AC45', '#A9BCC2'][i]; g.fill(); tx(g, n[0], 112, y + 68, 38, INK, TEXT, 700, 'center'); tx(g, n, 172, y + 69, 42, CREAM, TEXT, 700); tx(g, r, 520, y + 67, 34, '#EFE4CC', TEXT, 600, 'right'); }); rr(g, 50, 1130, 500, 100, 50, INK); tx(g, 'Copy invite link', 300, 1194, 42, CREAM, TEXT, 700, 'center'); }];
  const BACK = (g, t, i) => { g.fillStyle = t.body; g.fillRect(0, 0, 600, 1286); const light = i === 1; tx(g, 'CREW', 300, 800, 220, light ? INK : CREAM, FONT, 900, 'center'); tx(g, ['Events', 'Polls', 'Bills', 'Friends'][i], 300, 880, 52, light ? '#B8431E' : t.acc, TEXT, 700, 'center'); g.strokeStyle = t.acc; g.lineWidth = 16; g.lineJoin = 'miter'; g.beginPath(); [[150, 1010], [250, 950], [300, 1030], [400, 950], [450, 1010]].forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

  function mount(canvas, opt = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) return { to() {}, destroy() {} };
    const pr = gl.createProgram(); [[gl.VERTEX_SHADER, VS3], [gl.FRAGMENT_SHADER, FS3]].forEach(([k, s]) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); });
    ['p', 'n', 'a'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr); gl.useProgram(pr); const u = {}; for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(pr, i).name; u[n] = gl.getUniformLocation(pr, n); }
    const mesh = {}; ['peg', 'ball', 'coin', 'spike', 'band', 'slab', 'front', 'back', 'isl', 'btn', 'lens', 'party', 'sign', 'post'].forEach((k) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(G[k]), gl.STATIC_DRAW); [0, 1].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }); if (G[k].uv) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(G[k].uv), gl.STATIC_DRAW); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0); } mesh[k] = { vao, n: G[k].length / 6 }; });
    const phone = opt.kind !== 'peg', tex = []; let dirty = true;
    const paint = () => { if (!phone) return; THEMES.forEach((t, i) => [(g) => FRONT[i](g, t), (g) => BACK(g, t, i)].forEach((f, k) => { const id = i * 2 + k; tex[id] = tex[id] || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex[id]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic(f)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); })); dirty = true; };
    paint(); if (document.fonts) Promise.all(['900 60px "Londrina Solid"', '700 40px Figtree', '600 40px Figtree'].map((f) => document.fonts.load(f))).then(paint, () => {});
    gl.enable(gl.DEPTH_TEST); gl.uniform1i(u.uM, 0);
    const mq = matchMedia('(prefers-reduced-motion: reduce)'), L = THEMES.map((t) => ({ acc: lin(t.acc), body: lin(t.body) })), pegC = ['#D794BC', '#F47A52', '#F2AC45', '#8BE08F', '#FFF1D2'].map(lin), dark = lin('#15110F'), gold = lin('#F2B63A');
    let cur = opt.i || 0, from = cur, t0 = -9, dir = 1, now = 0, last = 0, raf = 0, seen = true, yaw = 0, vel = 0, drag = null, mx = 0, my = 0, sx = 0, sy = 0, size = '';
    const I = [1, 0, 0, 0, 1, 0, 0, 0, 1]; let Q = I, O = [0, 0, 0], VP;
    const draw = (m, t, s, r, c, gloss = .6, tx2) => { const S3 = Array.isArray(s) ? s : [s, s, s]; if (S3[0] < .02) return; gl.uniform3fv(u.uS, S3); gl.uniform3fv(u.uT, t); gl.uniformMatrix3fv(u.uR, false, r ? rot(r) : I); gl.uniformMatrix3fv(u.uQ, false, Q); gl.uniform3fv(u.uO, O); gl.uniform1f(u.uTex, tx2 ? 1 : 0); gl.uniform1f(u.uGloss, gloss); if (tx2) gl.bindTexture(gl.TEXTURE_2D, tx2); else gl.uniform3fv(u.uC, c); gl.bindVertexArray(mesh[m].vao); gl.drawArrays(gl.TRIANGLES, 0, mesh[m].n); };
    const peg = (t, s, a, c, blink) => { draw('peg', t, s, [0, a, 0], c); const C = Math.cos(a), D = Math.sin(a); for (const x of [-.095, .095]) draw('ball', [t[0] + x * s * C + .243 * s * D, t[1] + 1.02 * s, t[2] - x * s * D + .243 * s * C], [.036 * s, .05 * s * (blink ? .15 : 1), .036 * s], [0, a, 0], dark, .4); };
    const inout = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    function render(still) {
      const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (!w || !h) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const k = still ? 1 : inout((now - t0) / 1.25), show = k > .25 ? cur : from, T = L[show], asp = w / h, f = 1 / Math.tan(.2), slim = asp < .8 ? .8 : 1, need = phone ? [slim < 1 ? 1.72 : 2.35, 2.32] : [1.75, 1.5], dist = Math.max(need[1] * f, need[0] * f / asp) + .6;
      sx += (mx - sx) * .08; sy += (my - sy) * .08; const lean = still ? 0 : Math.sin(Math.PI * k) * .2 * dir, eye = [0, 0, dist];
      VP = mul(persp(f, asp, 1, dist + 8), look(eye, [0, 0, 0])); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uAcc, T.acc);
      const spin = Math.PI * 2 * k * dir, bob = still ? 0 : Math.sin(now * 1.5) * .05, idle = still ? -.2 : -.16 + Math.sin(now * .8) * .1;
      if (phone) {
        Q = rot([sy * .22 + .04, spin + idle + yaw + sx * .35, -.05 + lean]); O = [0, bob + (slim < 1 ? .1 : .16), 0]; const c = Math.cos(spin + idle + yaw + sx * .35);
        draw('slab', [0, 0, 0], 1, 0, T.body, 1); draw('btn', [PW / 2 + .005, .55, 0], 1, 0, T.acc); draw('btn', [-PW / 2 - .005, .75, 0], [1, .7, 1], 0, T.body); draw('btn', [-PW / 2 - .005, .38, 0], [1, .7, 1], 0, T.body);
        if (c > -.1) { draw('front', [0, 0, 0], 1, 0, 0, .35, tex[show * 2]); draw('isl', [0, PH / 2 - .2, .108], 1, 0, dark, .3); }
        if (c < .1) { draw('back', [0, 0, 0], 1, 0, 0, .8, tex[show * 2 + 1]); [[.42, 1.28], [.42, .86]].forEach(([x, y]) => { draw('lens', [x, y, -.1], 1, [-Math.PI / 2, 0, 0], T.acc); draw('lens', [x, y, -.135], .66, [-Math.PI / 2, 0, 0], dark, 1); }); draw('ball', [.06, 1.28, -.1], .07, 0, gold); }
        // four friends circle the phone while it turns
        [[2.55, -1.3, .62], [.62, -1.42, .74], [3.75, .3, .5], [5.7, .62, .5]].forEach(([a, y, s], i) => { const b = a + spin * (1 + i % 2 * 0) + (still ? 0 : Math.sin(now * .5 + i * 2) * .07), z = Math.sin(b), R = 1.5 * slim; Q = I; O = [0, 0, 0]; peg([Math.cos(b) * R * 1.12, y + (still ? 0 : Math.sin(now * 1.7 + i * 1.9) * .07), z * .95], s, -Math.cos(b) * .5 + spin, pegC[(i + (show === i ? 4 : 0)) % 5 === show ? 4 : i], !still && Math.sin(now * 1.3 + i * 2) > .985); });
      } else {
        const hop = still ? 0 : Math.sin(Math.PI * k) * .35, a = spin + yaw + sx * .5 + (still ? -.15 : Math.sin(now * .8) * .16); Q = rot([sy * .15, a, lean * .7]); O = [0, -1.02 + bob * .6 + hop, 0]; const e = still ? 1 : k > .25 ? inout((k - .25) / .5) : 1 - inout(k / .22), s = 1.5;
        peg([0, 0, 0], s, 0, T.acc, !still && Math.sin(now * 1.3) > .985);
        if (show === 0) { draw('party', [0, 1.2 * s, 0], s * e, 0, lin('#FFF1D2')); draw('ball', [0, 1.72 * s, 0], .1 * e * s, 0, lin('#F47A52')); }
        if (show === 1) { draw('post', [.86, .42, .42], [e, e, e], [0, 0, -.1], lin('#7A4B2C')); draw('sign', [.98, 1.72, .42], e, [0, 0, -.1], lin('#FFF1D2')); [[-.2, .16], [0, .3], [.2, .44]].forEach(([x, hh], i) => draw('sign', [.98 + x, 1.55 + hh / 2, .475], [.14 * e, hh * 1.1 * e, .3], [0, 0, -.1], pegC[i])); }
        if (show === 2) for (let i = 0; i < 10; i++) { const b = i / 10 * Math.PI * 2 + (still ? 0 : now * .8); draw('coin', [Math.cos(b) * 1.05, .55 + Math.sin(b * 2 + (still ? 0 : now)) * .22, Math.sin(b) * 1.05], e * .8, [Math.PI / 2, b, 0], gold, 1); }
        if (show === 3) { draw('band', [0, 1.19 * s, 0], s * e, 0, gold, 1); for (let i = 0; i < 6; i++) { const b = i / 6 * Math.PI * 2 + .3; draw('spike', [Math.cos(b) * .23 * s, 1.31 * s, Math.sin(b) * .23 * s], s * e, 0, gold, 1); } }
        Q = I; O = [0, 0, 0]; [[-1.12, -1.05, -.5, .72], [1.15, -1.05, -.35, .6]].forEach(([x, y, z, q], i) => { const j = still ? 0 : Math.pow(Math.max(0, Math.sin(now * 2.2 + i * 2)), 6) * .16 + Math.max(0, Math.sin(Math.PI * Math.min(1, k * 1.2 - i * .12))) * .4 * (k < 1 ? 1 : 0); peg([x, y + j, z], q, -x * .3, pegC[(show + 1 + i) % 4]); });
      }
    }
    const frame = (ms) => { raf = requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (!seen) return; now += dt; if (drag === null) { yaw += vel; vel *= .94; yaw *= .95; } const z = canvas.clientWidth + 'x' + canvas.clientHeight; if (mq.matches) { if (dirty || drag !== null || Math.abs(yaw) > .002 || z !== size) { render(true); dirty = false; size = z; } return; } render(false); };
    const io = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; }); io.observe(canvas); const area = opt.area || canvas;
    area.addEventListener('pointermove', (e) => { const r = area.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; my = (e.clientY - r.top) / r.height * 2 - 1; if (drag !== null) { vel = 0; yaw += (e.clientX - drag) * .012; drag = e.clientX; } }); canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); }); ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { drag = null; }));
    raf = requestAnimationFrame(frame);
    return { to(i, d = 1) { if (i === cur) return; from = cur; cur = i; dir = d; t0 = now; dirty = true; }, destroy() { cancelAnimationFrame(raf); io.disconnect(); const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } };
  }

  // the circle that spreads: a darker ring first, then the new colour
  function wipe(base, rings, i, x = 50, y = 50) {
    const t = THEMES[i], n = (base._n = (base._n || 0) + 1);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !base.animate) { base.style.background = t.bg; return; }
    rings.forEach((el, k) => { el.style.background = k ? t.bg : t.dark; const a = el.animate([{ clipPath: `circle(0% at ${x}% ${y}%)` }, { clipPath: `circle(125% at ${x}% ${y}%)` }], { duration: 1050, delay: 120 + k * 190, easing: 'cubic-bezier(.6,.02,.3,1)', fill: 'both' }); a.onfinish = () => { if (k && base._n === n) { base.style.background = t.bg; rings.forEach((r) => r.getAnimations().forEach((q) => q.cancel())); } }; });
  }
  window.CrewSpin = { mount, wipe, THEMES };
})();
