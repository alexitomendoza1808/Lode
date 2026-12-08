/* ==========================================================================
   LODE · Botón de humo líquido (componente reutilizable)
   Píldora de vidrio oscuro con borde plateado luminoso, humo blanco que fluye
   por dentro (shader WebGL con ruido simplex) y polvo de luz que parpadea.

   Uso:
     <button id="miBoton" data-texto="Texto">…</button>
     LodeBotonLiquido.montar(document.getElementById('miBoton'), { variante: 'principal' });
   variante: 'principal' | 'secundario' (parámetros en boton-liquido-config.js)
   Solo cambia la apariencia: los clics y la lógica del botón siguen igual.
   ========================================================================== */
(function () {
  'use strict';
  var D = {
    colorHumo: [236, 234, 255], colorParticulas: [255, 255, 255], colorBorde: [232, 230, 255],
    colorGlow: [196, 186, 255], colorVidrio: [8, 8, 12], opacidadVidrio: 0.62,
    velocidad: 0.32, ladoHumo: 0.78, escalaHumo: 1.8, agitacionToque: 1, fps: 60, dprMax: 2,
    principal: { glow: 1, humo: 1, particulas: 34, alto: 58 },
    secundario: { glow: 0.55, humo: 0.55, particulas: 14, alto: 50 }
  };
  var C = Object.assign({}, D, window.LODE_BOTON_CONFIG || {});
  C.principal = Object.assign({}, D.principal, C.principal || {});
  C.secundario = Object.assign({}, D.secundario, C.secundario || {});
  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var rgb = function (c) { return c.join(','); };

  /* ---------- Estilos del componente ---------- */
  var css = '' +
    '.bl-boton{--bl-alto:58px;--bl-g:1;--bl-p:0;position:relative;display:block;width:min(84vw,330px);height:var(--bl-alto);min-height:48px;padding:0;margin:0;border:0;background:none;color:#fff;cursor:pointer;' +
      '-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;touch-action:manipulation;font:inherit}' +
    '.bl-boton[hidden]{display:none}.bl-boton:focus-visible{outline:none}.bl-boton:focus-visible .bl-cuerpo{box-shadow:0 0 0 3px rgba(var(--bl-borde),.55),0 0 24px rgba(var(--bl-glow),.5)}' +
    '.bl-cuerpo{position:absolute;inset:0;display:block;border-radius:999px;transform:scale(1);transition:transform .6s cubic-bezier(.3,1.65,.45,1),box-shadow .45s ease;' +
      'box-shadow:0 0 calc(22px*var(--bl-g)) rgba(var(--bl-glow),calc(.2*var(--bl-g) + .14*var(--bl-p))),0 10px 30px rgba(0,0,0,.55),inset 0 0 18px rgba(0,0,0,.6)}' +
    '.bl-boton.bl-presionado .bl-cuerpo{transform:scale(.97);transition:transform .12s cubic-bezier(.2,.8,.3,1),box-shadow .12s ease}' +
    '.bl-clip{position:absolute;inset:0;border-radius:inherit;overflow:hidden;isolation:isolate;' +
      'background:radial-gradient(120% 160% at 85% -10%,rgba(255,255,255,.1),transparent 55%),linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,0) 45%,rgba(0,0,0,.35)),rgba(var(--bl-vidrio),var(--bl-op));' +
      '-webkit-backdrop-filter:blur(6px) saturate(120%);backdrop-filter:blur(6px) saturate(120%)}' +
    '.bl-lienzo{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}' +
    '.bl-sin-gl .bl-clip::before{content:"";position:absolute;inset:-20%;background:radial-gradient(40% 60% at 78% 45%,rgba(var(--bl-humo),calc(.28*var(--bl-h))),transparent 70%),radial-gradient(30% 50% at 60% 70%,rgba(var(--bl-humo),calc(.14*var(--bl-h))),transparent 70%);filter:blur(6px)}' +
    /* borde: aro fino, más brillante arriba y a la derecha */
    '.bl-borde{position:absolute;inset:0;border-radius:inherit;padding:1.3px;pointer-events:none;' +
      'background:linear-gradient(180deg,rgba(var(--bl-borde),calc(.55 + .4*var(--bl-g))) 0%,rgba(var(--bl-borde),calc(.12 + .1*var(--bl-g))) 55%,rgba(var(--bl-borde),calc(.2 + .15*var(--bl-g))) 100%),' +
        'linear-gradient(270deg,rgba(var(--bl-borde),calc(.5*var(--bl-g) + .3*var(--bl-p))) 0%,rgba(var(--bl-borde),0) 40%);' +
      '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);' +
      'filter:drop-shadow(0 0 calc(3px + 3px*var(--bl-g)) rgba(var(--bl-glow),calc(.55*var(--bl-g) + .35*var(--bl-p))));transition:filter .3s}' +
    /* reflejo del borde arriba a la derecha */
    '.bl-cuerpo::after{content:"";position:absolute;top:-1px;right:7%;width:46%;height:2px;border-radius:2px;pointer-events:none;' +
      'background:linear-gradient(90deg,transparent,rgba(255,255,255,calc(.5*var(--bl-g) + .4*var(--bl-p))) 60%,rgba(255,255,255,calc(.85*var(--bl-g))) 85%,transparent);filter:blur(.6px);' +
      'box-shadow:0 0 calc(10px*var(--bl-g)) rgba(var(--bl-glow),calc(.6*var(--bl-g)))}' +
    '.bl-txt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
      'font:500 clamp(15px,4.3vw,17.5px)/1 -apple-system,"SF Pro Text","Helvetica Neue",system-ui,sans-serif;letter-spacing:-.005em;color:#fff;' +
      'text-shadow:0 0 calc(5px + 4px*var(--bl-g)) rgba(255,255,255,calc(.45*var(--bl-g) + .35*var(--bl-p))),0 0 calc(14px + 10px*var(--bl-g)) rgba(var(--bl-glow),calc(.35*var(--bl-g) + .3*var(--bl-p))),0 1px 2px rgba(0,0,0,.6);transition:text-shadow .3s}' +
    '.bl-secundario .bl-txt{font-size:clamp(14px,4vw,16px);color:rgba(255,255,255,.92)}' +
    '.bl-haptico{position:fixed;left:-99px;top:-99px;width:1px;height:1px;opacity:0;pointer-events:none}';
  var st = document.createElement('style'); st.id = 'bl-estilos'; st.textContent = css; document.head.appendChild(st);

  /* ---------- Shader: humo con ruido simplex + polvo de luz ---------- */
  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = [
    'precision mediump float;',
    'uniform vec2 uRes;uniform float uT,uHumo,uLado,uEsc,uSem,uNP,uPres,uDpr;uniform vec3 uCH,uCP;uniform vec4 uTq;',
    'vec3 m289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 m289(vec4 x){return x-floor(x*(1./289.))*289.;}',
    'vec4 perm(vec4 x){return m289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}',
    'float sn(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);',
    'vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;',
    'vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=m289(i);',
    'vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));',
    'float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);',
    'vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);',
    'vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
    'vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);',
    'vec4 nr=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;',
    'vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;',
    'return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}',
    'float fbm(vec3 p){float a=.55,s=0.;for(int i=0;i<3;i++){s+=a*sn(p);p=p*1.9+vec3(1.7,9.2,3.1);a*=.45;}return s;}',
    'float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;vec2 p=vec2(uv.x*asp,uv.y);float t=uT;',
    // agitación desde el punto del toque: onda que se abre y desplaza el humo
    ' vec2 tq=vec2(uTq.x*asp,uTq.y);vec2 d=p-tq;float r=length(d);',
    ' float on=uTq.z*exp(-r*1.6)*sin(r*11.-uTq.w*10.);p+=d/(r+.001)*on*.16;p+=vec2(0.,on*.05);',
    ' vec3 b=vec3(p*vec2(.5,1.)*uEsc*.5,t*.22+uSem);',
    ' vec2 w=vec2(fbm(b),fbm(b+vec3(5.2,1.3,2.8)));',
    ' float n=fbm(vec3(p*vec2(.5,1.)*uEsc*.5+w*(1.25+uTq.z*.8)+vec2(-t*.3,t*.05),t*.16+uSem*1.7));',
    ' float dens=smoothstep(-.28,.62,n);dens=dens*dens*(3.-2.*dens);',
    ' float lado=exp(-pow((uv.x-uLado)/.42,2.))*.95+.1;',
    ' float vert=smoothstep(0.,.35,uv.y)*smoothstep(1.,.6,uv.y)*.35+.65;',
    ' float humo=dens*lado*vert*uHumo*(1.+uTq.z*.55+uPres*.35);',
    // polvo de luz: una partícula por celda, flotando y parpadeando
    ' float cs=sqrt(asp/max(uNP,1.));vec2 q=vec2(p.x,p.y+t*.035)/cs;vec2 c=floor(q);vec2 f=fract(q);',
    ' float s=0.;float hh=h1(c+uSem);',
    ' if(hh<.92){vec2 o=vec2(h1(c+3.1),h1(c+7.7));',
    '  vec2 pos=.5+(o-.5)*.5+.18*vec2(sin(t*.6+hh*40.),cos(t*.5+o.x*30.));',
    '  float dp=length((f-pos)*cs*uRes.y);float rr=(.55+o.y*.7)*uDpr;',
    '  float tw=pow(.5+.5*sin(t*(1.2+o.x*2.5)+hh*60.),3.);',
    '  s=(exp(-dp*dp/(rr*rr))+.25*exp(-dp/(rr*3.)))*tw*(.45+.55*lado);}',
    ' s*=smoothstep(0.,.12,uv.y)*smoothstep(1.,.88,uv.y);',
    ' float hm=min(humo*.62,.85);vec3 col=uCH*hm+uCP*s;float a=clamp(hm+s,0.,1.);',
    ' gl_FragColor=vec4(col,a);',
    '}'
  ].join('\n');

  var instancias = [], raf = 0, ultimo = 0, t0 = performance.now();

  function crearGL(cv) {
    var gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
    if (!gl) return null;
    function sh(tipo, src) { var s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    var bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uRes', 'uT', 'uHumo', 'uLado', 'uEsc', 'uSem', 'uNP', 'uPres', 'uDpr', 'uCH', 'uCP', 'uTq'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    return { gl: gl, U: U };
  }

  function montar(btn, op) {
    if (!btn || btn._bl) return btn && btn._bl;
    op = op || {};
    var variante = op.variante === 'secundario' ? 'secundario' : 'principal', P = C[variante];
    var texto = btn.getAttribute('data-texto') || btn.textContent.replace(/\s+/g, ' ').trim();
    btn.classList.add('bl-boton', 'bl-' + variante);
    btn.style.setProperty('--bl-alto', P.alto + 'px');
    btn.style.setProperty('--bl-g', P.glow);
    btn.style.setProperty('--bl-h', P.humo);
    btn.style.setProperty('--bl-borde', rgb(C.colorBorde));
    btn.style.setProperty('--bl-glow', rgb(C.colorGlow));
    btn.style.setProperty('--bl-humo', rgb(C.colorHumo));
    btn.style.setProperty('--bl-vidrio', rgb(C.colorVidrio));
    btn.style.setProperty('--bl-op', C.opacidadVidrio);
    btn.textContent = '';
    var cuerpo = document.createElement('span'); cuerpo.className = 'bl-cuerpo'; cuerpo.setAttribute('aria-hidden', 'true');
    var clip = document.createElement('span'); clip.className = 'bl-clip';
    var cv = document.createElement('canvas'); cv.className = 'bl-lienzo';
    var borde = document.createElement('span'); borde.className = 'bl-borde';
    var tx = document.createElement('span'); tx.className = 'bl-txt'; tx.textContent = texto;
    clip.appendChild(cv); cuerpo.appendChild(clip); cuerpo.appendChild(borde); cuerpo.appendChild(tx); btn.appendChild(cuerpo);
    if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', texto);

    var I = { btn: btn, cv: cv, P: P, gl: null, U: null, w: 0, h: 0, dpr: 1, visible: true, sem: op.fase != null ? op.fase : instancias.length * 7.3 + 1.1,
      tq: [0.78, 0.5, 0, 9], pres: 0, presObj: 0, sucio: true };
    var g = crearGL(cv);
    if (g) { I.gl = g.gl; I.U = g.U; } else btn.classList.add('bl-sin-gl');
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); I.gl = null; btn.classList.add('bl-sin-gl'); });

    function medir() {
      var r = btn.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, C.dprMax);
      var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (w && h && (w !== I.w || h !== I.h)) { I.w = cv.width = w; I.h = cv.height = h; I.dpr = dpr; I.sucio = true; if (quieto && quieto.matches) dibujar(I, tiempo()); }
    }
    I.medir = medir;
    if ('ResizeObserver' in window) new ResizeObserver(medir).observe(btn); else window.addEventListener('resize', medir);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { I.visible = e[0].isIntersecting; arrancar(); }).observe(btn);

    /* interacción: se encoge, brilla más y el humo se agita desde el dedo; al soltar, resorte */
    btn.addEventListener('pointerdown', function (e) {
      var r = btn.getBoundingClientRect();
      I.tq = [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, C.agitacionToque, 0];
      I.presObj = 1; btn.classList.add('bl-presionado'); btn.style.setProperty('--bl-p', 1);
      vibrar(); arrancar();
    });
    var soltar = function () { if (!I.presObj) return; I.presObj = 0; btn.classList.remove('bl-presionado'); btn.style.setProperty('--bl-p', 0); arrancar(); };
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { btn.addEventListener(ev, soltar); });
    btn.addEventListener('pointerup', function () { if (window.LODE_SONIDO && LODE_SONIDO.efecto) LODE_SONIDO.efecto('boton'); });

    instancias.push(I);
    medir();
    if (quieto && quieto.matches) requestAnimationFrame(function () { medir(); dibujar(I, tiempo()); });
    arrancar();
    btn._bl = { texto: function (s) { tx.textContent = s; }, medir: medir };
    return btn._bl;
  }

  /* vibración ligera: Android con vibrate; en iPhone (Safari 18+) con el truco del interruptor nativo */
  var hap = null;
  function vibrar() {
    try {
      if (navigator.vibrate) { navigator.vibrate(10); return; }
      if (!hap) {
        hap = document.createElement('label'); hap.className = 'bl-haptico'; hap.setAttribute('aria-hidden', 'true');
        var inp = document.createElement('input'); inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1;
        hap.appendChild(inp); document.body.appendChild(hap);
      }
      hap.click();
    } catch (e) { /* sin vibración */ }
  }

  function tiempo() { return (performance.now() - t0) / 1000; }

  function dibujar(I, t) {
    var gl = I.gl; if (!gl || !I.w) return;
    var U = I.U;
    gl.viewport(0, 0, I.w, I.h);
    gl.uniform2f(U.uRes, I.w, I.h);
    gl.uniform1f(U.uT, t * C.velocidad + I.sem);
    gl.uniform1f(U.uHumo, I.P.humo);
    gl.uniform1f(U.uLado, C.ladoHumo);
    gl.uniform1f(U.uEsc, C.escalaHumo);
    gl.uniform1f(U.uSem, I.sem);
    gl.uniform1f(U.uNP, I.P.particulas);
    gl.uniform1f(U.uPres, I.pres);
    gl.uniform1f(U.uDpr, I.dpr);
    gl.uniform3f(U.uCH, C.colorHumo[0] / 255, C.colorHumo[1] / 255, C.colorHumo[2] / 255);
    gl.uniform3f(U.uCP, C.colorParticulas[0] / 255, C.colorParticulas[1] / 255, C.colorParticulas[2] / 255);
    gl.uniform4f(U.uTq, I.tq[0], I.tq[1], I.tq[2], I.tq[3]);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    I.sucio = false;
  }

  function activa(I) { return I.gl && I.visible && I.btn.offsetParent !== null; }

  function cuadro(ts) {
    raf = 0;
    if (document.hidden || (quieto && quieto.matches)) return;
    var hay = false;
    for (var k = 0; k < instancias.length; k++) if (activa(instancias[k])) { hay = true; break; }
    if (!hay) return;
    raf = requestAnimationFrame(cuadro);
    var intervalo = 1000 / (C.fps || 60);
    if (ts - ultimo < intervalo - 2) return;
    var dt = ultimo ? Math.min(0.05, (ts - ultimo) / 1000) : 0.016; ultimo = ts;
    var t = tiempo();
    instancias.forEach(function (I) {
      if (!activa(I)) return;
      I.pres += (I.presObj - I.pres) * (I.presObj ? 0.35 : 0.12);
      I.tq[3] += dt;
      I.tq[2] *= Math.pow(I.presObj ? 0.985 : 0.955, dt * 60);
      if (I.tq[2] < 0.002) I.tq[2] = 0;
      dibujar(I, t);
    });
  }
  function arrancar() {
    if (quieto && quieto.matches) { instancias.forEach(function (I) { if (I.sucio || I.tq[2]) dibujar(I, tiempo()); }); return; }
    if (!raf) { ultimo = 0; raf = requestAnimationFrame(cuadro); }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) arrancar(); });
  if (quieto && quieto.addEventListener) quieto.addEventListener('change', arrancar);

  window.LodeBotonLiquido = {
    montar: montar,
    actualizar: function () { instancias.forEach(function (I) { I.medir(); }); arrancar(); },
    config: C
  };
})();
