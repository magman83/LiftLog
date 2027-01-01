// The glass lens in the bottom bar. At rest the bar is plain HTML. While the lens moves, the bar's icons and names are drawn by the
// graphics chip on one canvas, seen through a lens that magnifies the middle and bends and splits the light along the edge.
// A browser on iPhone can't bend the page behind the bar, so that part is only blurred and tinted (CSS on #glass::before).
'use strict';
function glassBar(glass, { tabs, icons, pick }) {
  const PAD = 14, lens = glass.querySelector('#lens'), row = glass.querySelector('#tabs'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let cv, gl, U, texA, texB, key = '', at = -1, grip = null, raf = 0, last = 0, hold = 0, picked = 0, W = 0, tall = 0, cell = 0, lensInk, plain, dead = false;
  const s = { x: 0, v: 0, l: 0, lv: 0, tx: 0, tl: 0 };
  const VS = 'attribute vec2 a;varying vec2 v;uniform vec2 R;void main(){v=(a*.5+.5)*R;v.y=R.y-v.y;gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform vec2 R,C,H;uniform vec4 G,F;uniform float L,K;
float cap(vec2 p,vec2 c,vec2 h){float r=min(h.x,h.y);vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec4 tx(sampler2D t,vec2 p){return texture2D(t,clamp(p/R,0.,1.));}
// What lies under the lens: the chosen look of the icons (a little lighter on dark, except the red hearts), and the edge of the bar with the darker page outside it
vec4 under(vec2 p){float b=cap(p,G.xy,G.zw);float o=smoothstep(-.6,.6,b);vec4 c=vec4(0.,0.,0.,mix(.10,.42,K)*o*L);c+=vec4(1.)*(1.-o)*mix(.16,.05,K)*L*(1.-c.a);float e=exp(-b*b*1.4)*L*mix(.5,.55,K);c=c*(1.-e)+vec4(e);vec4 t=tx(B,p);t.rgb=mix(t.rgb,vec3(t.a),.55*L*K*(1.-step(t.b+.02,t.r*.7)));return t+c*(1.-t.a);}
void main(){vec4 o=tx(A,v);float d=cap(v,C,H);
if(d>1.){float sh=L*mix(.10,.30,K)*exp(-d/5.)*smoothstep(0.,4.,v.y)*smoothstep(0.,4.,R.y-v.y);gl_FragColor=o+vec4(0.,0.,0.,sh)*(1.-o.a);return;}
vec2 n=normalize(vec2(cap(v+vec2(.5,0.),C,H)-cap(v-vec2(.5,0.),C,H),cap(v+vec2(0.,.5),C,H)-cap(v-vec2(0.,.5),C,H))+1e-5);
float t=clamp(-d/17.,0.,1.),e=1.-t,bend=e*e*e*mix(11.,27.,smoothstep(.15,.95,abs(n.x)))*L;vec2 q=C+(v-C)/(1.+.13*L);
vec4 s1=under(q-n*bend*.82),s2=under(q-n*bend*.91),s3=under(q-n*bend),s4=under(q-n*bend*1.09),s5=under(q-n*bend*1.18);
vec4 r=(s1+s2)*.5,g=(s2+s3*2.+s4)*.25,b=(s4+s5)*.5;float m=max(g.a,max(r.a,b.a));
// On a light page the missing colours show as white, on a dark page as black
vec4 c=vec4(vec3(r.r,g.g,b.b)+(m-vec3(r.a,g.a,b.a))*(1.-K),m);
vec4 f=vec4(F.rgb*F.a,F.a)*(1.-L);c=c+f*(1.-c.a);
float top=pow(max(dot(n,normalize(vec2(-.45,-1.))),0.),2.),low=pow(max(dot(n,normalize(vec2(.45,1.))),0.),2.),band=smoothstep(-3.2,-1.6,d)*(1.-smoothstep(-1.5,-.4,d));
vec3 hue=.5+.5*cos(6.283*(d*.16+n.x*.55+vec3(0.,.33,.67)));float glow=smoothstep(-8.,-1.5,d)*(.05+.5*low+.16*top)*L;
c.rgb+=hue*glow*mix(.38,.5,K)*(1.-c.a*.4);c.a=max(c.a,glow*.34);
float w=band*(.08+.42*top+.45*low)*L;c=c*(1.-w)+vec4(w);
float line=smoothstep(-1.3,-.5,d)*mix(.20,.62,K)*L;c=vec4(c.rgb*(1.-line),c.a+line*(1.-c.a));
gl_FragColor=mix(c,o,smoothstep(-.5,.5,d));}`;
  function start() {
    cv?.remove(); cv = glass.appendChild(document.createElement('canvas')); cv.id = 'optics'; cv.setAttribute('aria-hidden', 'true'); const mine = cv;
    cv.addEventListener('webglcontextlost', () => { if (cv !== mine) return; gl = null; if (raf) stop(); });
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true }); if (!gl) return false;
    const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('glass', gl.getProgramInfoLog(p)); gl = null; return false; }
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const k of 'A B R C H G F L K'.split(' ')) U[k] = gl.getUniformLocation(p, k); gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); texA = gl.createTexture(); texB = gl.createTexture(); key = ''; return true;
  }
  const rgb = c => { const m = c.match(/[\d.]+/g) || [0, 0, 0]; return [m[0] / (/^color/.test(c) ? 1 : 255), m[1] / (/^color/.test(c) ? 1 : 255), m[2] / (/^color/.test(c) ? 1 : 255), m[3] == null ? 1 : +m[3]]; };
  // The icons and names as a picture: as they are, or all of them in the chosen look
  function picture(on, k, box) {
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.scale(k, k); x.lineCap = x.lineJoin = 'round';
    [...row.children].forEach((b, i) => {
      const sv = b.querySelector('svg'), r = sv.getBoundingClientRect(), col = on ? lensInk : plain, old = sv.innerHTML; if (on) sv.innerHTML = icons[tabs[i]][1]; else sv.innerHTML = icons[tabs[i]][0];
      x.save(); x.translate(r.left - box.left + PAD, r.top - box.top + PAD); x.scale(r.width / 24, r.height / 24);
      for (const e of sv.children) { const p = e.tagName === 'circle' ? new Path2D() : new Path2D(e.getAttribute('d')), a = n => e.getAttribute(n); if (e.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, 7); x.fillStyle = x.strokeStyle = e.style.color ? getComputedStyle(e).color : col; x.lineWidth = +(a('stroke-width') || 2); if (a('fill') === 'currentColor') x.fill(p, a('fill-rule') || 'nonzero'); if (a('stroke') !== 'none') x.stroke(p); }
      x.restore(); sv.innerHTML = old;
      const tn = [...b.childNodes].findLast(n => n.nodeType === 3), g = document.createRange(); g.selectNodeContents(tn); const q = g.getBoundingClientRect(), st = getComputedStyle(b); x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; x.fillStyle = col; x.textBaseline = 'alphabetic'; const m = x.measureText(tn.data);
      x.fillText(tn.data, q.left - box.left + PAD, q.top - box.top + PAD + (q.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
      const dot = b.querySelector('.dot'); if (dot) { const o = dot.getBoundingClientRect(); x.beginPath(); x.arc(o.left - box.left + PAD + o.width / 2, o.top - box.top + PAD + o.height / 2, 5, 0, 7); x.fillStyle = getComputedStyle(dot).backgroundColor; x.fill(); }
    });
    return c;
  }
  function dress() {
    if (gl?.isContextLost()) gl = null; if (!gl && (dead || !start())) { dead = true; return false; }
    const box = glass.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1); W = box.width; tall = box.height; cell = (W - 8) / tabs.length;
    lensInk = getComputedStyle(lens).color; plain = getComputedStyle(glass).color;
    const now = [W, box.height, k, plain, lensInk, !!row.querySelector('.dot'), document.fonts?.status].join(); if (now === key) return true;
    cv.width = Math.round((W + 2 * PAD) * k); cv.height = Math.round((box.height + 2 * PAD) * k); gl.viewport(0, 0, cv.width, cv.height);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); [[texA, 0, false], [texB, 1, true]].forEach(([t, n, on]) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture(on, k, box)); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); });
    gl.uniform2f(U.R, W + 2 * PAD, box.height + 2 * PAD); gl.uniform4f(U.G, W / 2 + PAD, box.height / 2 + PAD, W / 2, box.height / 2); gl.uniform4f(U.F, ...rgb(getComputedStyle(lens).backgroundColor)); gl.uniform1f(U.K, rgb(plain)[0] > .5 ? 1 : 0); key = now; return true;
  }
  const mid = i => 4 + cell * (i + .5);
  function draw() {
    const fast = Math.min(1, Math.abs(s.v) / 1900), L = Math.max(0, s.l), w = cell / 2 * (1 + .14 * L + .16 * fast * L), h = (tall / 2 - 4) * (1 + .42 * L * (1 - 1.15 * fast)), x = Math.min(W + 5 - w, Math.max(w - 5, s.x));
    gl.uniform2f(U.C, x + PAD, tall / 2 + PAD); gl.uniform2f(U.H, w, h); gl.uniform1f(U.L, Math.min(1.08, L)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    Object.assign(lens.style, { left: x - w + 'px', width: 2 * w + 'px', top: tall / 2 - h + 'px', height: 2 * h + 'px' });
  }
  function frame(now) {
    const dt = Math.max(.002, Math.min(.034, (now - last) / 1000)); last = now; // (the first frame can be stamped before the touch)
    s.tl = grip || Math.abs(s.tx - s.x) > 5 || now < hold ? 1 : 0;
    for (let n = Math.ceil(dt * 300), h = dt / n; n > 0; n--) { const k = grip?.on ? 1500 : 330, c = grip?.on ? 62 : 27; s.v += (k * (s.tx - s.x) - c * s.v) * h; s.x += s.v * h; s.lv += ((s.tl ? 420 : 300) * (s.tl - s.l) - (s.tl ? 25 : 26) * s.lv) * h; s.l += s.lv * h; }
    draw(); if (!grip && !s.tl && Math.abs(s.tx - s.x) < .25 && Math.abs(s.v) < 4 && Math.abs(s.l) < .006 && Math.abs(s.lv) < .1) return stop(); raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; glass.classList.remove('live'); lens.removeAttribute('style'); glass.style.setProperty('--i', Math.max(0, at)); Object.assign(s, { v: 0, l: 0, lv: 0 }); }
  function go() { if (raf) return true; if (calm.matches || !dress()) return false; s.x = mid(Math.max(0, at)); last = performance.now(); draw(); glass.classList.add('live'); raf = requestAnimationFrame(frame); return true; }
  const near = e => { const r = row.getBoundingClientRect(); return Math.min(tabs.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * tabs.length))); }, follow = e => { const r = glass.getBoundingClientRect(); return Math.min(mid(tabs.length - 1) + 6, Math.max(mid(0) - 6, e.clientX - r.left)); };
  glass.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; grip = { id: e.pointerId, x: e.clientX, on: false }; try { glass.setPointerCapture(e.pointerId); } catch {} if (go()) { hold = performance.now() + 260; s.tx = mid(near(e)); } });
  glass.addEventListener('pointermove', e => { if (e.pointerId !== grip?.id) return; if (!grip.on && Math.abs(e.clientX - grip.x) < 7) return; grip.on = true; if (go()) s.tx = follow(e); });
  const end = e => { if (e.pointerId !== grip?.id) return; const was = grip, i = e.type === 'pointerup' ? near(e) : at, same = i === at; grip = null; if (raf) s.tx = mid(i); else glass.style.setProperty('--i', i); if (e.type !== 'pointerup') return; picked = performance.now(); at = i; if (!same || !was.on) pick(tabs[i], same); };
  glass.addEventListener('pointerup', end); glass.addEventListener('pointercancel', end);
  // The tap that follows was already handled when the finger left the glass. Keyboard and VoiceOver taps come without it.
  glass.addEventListener('click', e => { if (performance.now() - picked < 500) { e.stopPropagation(); e.preventDefault(); } }, true);
  addEventListener('resize', () => { if (raf) stop(); });
  let warm = 0; const ready = () => { clearTimeout(warm); warm = setTimeout(() => { if (!raf && !grip && !calm.matches && glass.offsetWidth && document.visibilityState === 'visible') dress(); }, 400); };
  document.addEventListener('visibilitychange', ready); document.fonts?.ready.then(ready);
  return { set(i) { ready(); if (i < 0 || grip) return; const was = at; at = i; if (was < 0 || was === i && !raf) { glass.style.setProperty('--i', i); return; } if (was !== i && !raf) { at = was; const ok = go(); at = i; if (!ok) { glass.style.setProperty('--i', i); return; } hold = performance.now() + 260; } s.tx = mid(i); } };
}
