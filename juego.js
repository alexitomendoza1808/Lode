/* ==========================================================================
   LODE · «Juega y aprende entre descansos»
   1) Al empezar un descanso aparece arriba una tarjeta de cristal que se llena de un líquido espeso y transparente.
   2) «Empezar» abre el juego a pantalla completa: dura exactamente lo que queda de descanso.
      El líquido del fondo es el tiempo: va bajando hasta que se acaba el descanso.
   3) Al terminar el descanso se guardan XP, aciertos y repasos. Si sales antes, se pierde lo de esa partida.
   Preguntas en academia.js. Progreso en localStorage «lode.academia.v1» (también va en la copia de seguridad).
   ========================================================================== */
(function () {
  'use strict';
  var K = 'lode.academia.v1';
  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DIA = 864e5;
  var COLORES = { 1: [57, 255, 136], 2: [255, 170, 60], 3: [120, 170, 255], 4: [200, 120, 255], 5: [255, 90, 110], 6: [255, 220, 70], 7: [57, 255, 200] };
  var RANGOS = ['Novato', 'Constante', 'Disciplinado', 'Atleta', 'Experto', 'Leyenda'];

  /* ---------------- progreso ---------------- */
  function leer() { try { var d = JSON.parse(localStorage.getItem(K) || 'null'); if (d && typeof d === 'object') return d; } catch (e) { /* nada */ } return { xp: 0, mejorRacha: 0, partidas: 0, q: {} }; }
  function guardar(d) { try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { /* nada */ } }
  function banco() { return (window.LODE_ACADEMIA && LODE_ACADEMIA.preguntas) || []; }
  function niveles() { return (window.LODE_ACADEMIA && LODE_ACADEMIA.niveles) || []; }
  // Un nivel se desbloquea al acertar alguna vez el 70 % de las preguntas del anterior
  function nivelDesbloqueado(d) {
    var P = banco(), max = niveles().length || 1, n = 1;
    while (n < max) {
      var del = P.filter(function (p) { return p.n === n; });
      var ok = del.filter(function (p) { return d.q[p.id] && d.q[p.id][0] > 0; }).length;
      if (!del.length || ok / del.length < 0.7) break;
      n++;
    }
    return n;
  }
  function avanceNivel(d, n) {
    var del = banco().filter(function (p) { return p.n === n; });
    var ok = del.filter(function (p) { return d.q[p.id] && d.q[p.id][0] > 0; }).length;
    return del.length ? Math.min(1, ok / (del.length * 0.7)) : 1;
  }
  // Elige la siguiente pregunta: primero repasos pendientes (las que fallaste), luego nuevas del nivel más alto, luego al azar
  function elegir(d, usadas, nivel) {
    var ahora = Date.now(), P = banco().filter(function (p) { return p.n <= nivel && !usadas[p.id]; });
    if (!P.length) { P = banco().filter(function (p) { return p.n <= nivel; }); }
    var repaso = P.filter(function (p) { var s = d.q[p.id]; return s && s[2] && s[2] <= ahora && s[1] > 0; });
    if (repaso.length && Math.random() < 0.6) return azar(repaso);
    var nuevas = P.filter(function (p) { return !d.q[p.id]; });
    var top = nuevas.filter(function (p) { return p.n === nivel; });
    if (top.length && Math.random() < 0.65) return azar(top);
    if (nuevas.length) return azar(nuevas);
    return azar(P);
  }
  function azar(a) { return a[Math.floor(Math.random() * a.length)]; }
  function barajar(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------------- estilos ---------------- */
  var css = [
    '.jg-inv{position:fixed;z-index:8500;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);width:min(92vw,400px);translate:-50% 0;border-radius:28px;overflow:hidden;isolation:isolate;',
    'color:#fff;-webkit-user-select:none;user-select:none;touch-action:manipulation;',
    'background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04) 45%,rgba(255,255,255,.08));-webkit-backdrop-filter:blur(22px) saturate(170%);backdrop-filter:blur(22px) saturate(170%);',
    'box-shadow:0 18px 50px rgba(0,0,0,.55),0 2px 0 rgba(255,255,255,.35) inset,0 -1px 0 rgba(255,255,255,.12) inset,0 0 0 1px rgba(255,255,255,.22) inset;',
    'animation:jgEntra .75s cubic-bezier(.2,1.35,.35,1) both}',
    '.jg-inv.sale{animation:jgSale .5s cubic-bezier(.5,0,.8,.3) both}',
    '@keyframes jgEntra{from{opacity:0;transform:translateY(-40px) scale(.86)}}',
    '@keyframes jgSale{to{opacity:0;transform:translateY(-50px) scale(.9)}}',
    '.jg-inv canvas,.jg-juego>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:-1}',
    '.jg-inv::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:2;',
    'background:linear-gradient(115deg,transparent 20%,rgba(255,255,255,.22) 28%,transparent 36%) -120% 0/250% 100% no-repeat;animation:jgBrillo 2.4s 1.9s ease-in-out both}',
    '@keyframes jgBrillo{to{background-position:140% 0}}',
    '.jg-inv-c{position:relative;padding:18px 18px 16px;display:grid;gap:4px;opacity:0;animation:jgAparece .7s .95s ease both}',
    '@keyframes jgAparece{from{opacity:0;transform:translateY(8px);filter:blur(4px)}to{opacity:1}}',
    '.jg-kick{font-family:var(--mono,monospace);font-size:.6rem;font-weight:700;letter-spacing:.2em;color:#9dffc8;text-shadow:0 0 10px rgba(57,255,136,.6)}',
    '.jg-inv h3{margin:0;font-size:1.28rem;line-height:1.15;font-weight:800;letter-spacing:-.01em;text-shadow:0 2px 14px rgba(0,0,0,.45)}',
    '.jg-inv p{margin:2px 0 10px;font-size:.78rem;color:rgba(255,255,255,.75)}',
    '.jg-bots{display:grid;grid-template-columns:1.4fr 1fr;gap:10px}',
    '.jg-b{appearance:none;border:0;margin:0;min-height:46px;border-radius:16px;font:inherit;font-weight:800;font-size:.95rem;color:#fff;cursor:pointer;position:relative;overflow:hidden;',
    'transition:transform .18s cubic-bezier(.3,1.6,.5,1),box-shadow .3s,background .3s;-webkit-tap-highlight-color:transparent}',
    '.jg-b:active{transform:scale(.95)}',
    '.jg-b.pri{background:linear-gradient(180deg,rgba(90,255,165,.55),rgba(30,200,110,.45));box-shadow:0 0 0 1px rgba(170,255,210,.7) inset,0 1px 0 rgba(255,255,255,.6) inset,0 8px 24px rgba(57,255,136,.35);text-shadow:0 1px 6px rgba(0,60,30,.5)}',
    '.jg-inv .jg-b.pri{background:linear-gradient(180deg,rgba(110,160,255,.6),rgba(40,95,255,.45));box-shadow:0 0 0 1px rgba(180,205,255,.7) inset,0 1px 0 rgba(255,255,255,.6) inset,0 8px 24px rgba(77,140,255,.4);text-shadow:0 1px 6px rgba(0,20,70,.5)}',
    '.jg-b.sec{background:rgba(255,255,255,.1);box-shadow:0 0 0 1px rgba(255,255,255,.25) inset,0 1px 0 rgba(255,255,255,.3) inset;color:rgba(255,255,255,.88)}',
    /* juego a pantalla completa */
    '.jg-juego{position:fixed;inset:0;z-index:8800;color:#fff;overflow:hidden;isolation:isolate;-webkit-user-select:none;user-select:none;touch-action:manipulation;',
    'background:radial-gradient(120% 80% at 50% 0%,#1b2030 0%,#0a0c12 55%,#050608 100%);display:flex;flex-direction:column;',
    'padding:calc(env(safe-area-inset-top,0px) + 12px) 16px calc(env(safe-area-inset-bottom,0px) + 16px);animation:jgAbre .55s cubic-bezier(.2,1,.3,1) both}',
    '@keyframes jgAbre{from{opacity:0;transform:scale(1.06);filter:blur(10px)}}',
    '.jg-juego.cierra{animation:jgCierra .45s ease both}@keyframes jgCierra{to{opacity:0;transform:scale(.96);filter:blur(8px)}}',
    '.jg-juego.bien{animation:jgBien .5s ease}@keyframes jgBien{30%{box-shadow:inset 0 0 120px rgba(57,255,136,.35)}}',
    '.jg-juego.mal .jg-tarjeta{animation:jgTiembla .45s}@keyframes jgTiembla{20%,60%{transform:translateX(-9px)}40%,80%{transform:translateX(9px)}}',
    '.jg-top{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:10px}',
    '.jg-x{appearance:none;border:0;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;font-size:1.1rem;box-shadow:0 0 0 1px rgba(255,255,255,.2) inset;cursor:pointer}',
    '.jg-tiempo{text-align:center;line-height:1}',
    '.jg-tiempo b{display:block;font-family:var(--mono,monospace);font-size:1.7rem;font-weight:800;letter-spacing:.02em;text-shadow:0 0 20px rgba(255,255,255,.35)}',
    '.jg-tiempo small{font-family:var(--mono,monospace);font-size:.55rem;letter-spacing:.24em;color:rgba(255,255,255,.6)}',
    '.jg-tiempo.urge b{color:#ffcf6a;animation:jgLatido .5s ease infinite alternate}@keyframes jgLatido{to{transform:scale(1.08)}}',
    '.jg-xp{display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.08);box-shadow:0 0 0 1px rgba(255,255,255,.18) inset;font-weight:800;font-size:.9rem}',
    '.jg-xp i{font-style:normal;color:#ffe27a;text-shadow:0 0 10px rgba(255,210,80,.8)}',
    '.jg-xp.sube{animation:jgPop .45s cubic-bezier(.3,1.8,.5,1)}@keyframes jgPop{40%{transform:scale(1.22)}}',
    '.jg-fila2{display:flex;justify-content:space-between;align-items:center;margin:16px 2px 0;min-height:30px}',
    '.jg-cat{font-family:var(--mono,monospace);font-size:.62rem;font-weight:700;letter-spacing:.16em;padding:6px 10px;border-radius:999px;color:rgb(var(--c));background:rgba(var(--c),.12);box-shadow:0 0 0 1px rgba(var(--c),.45) inset,0 0 16px rgba(var(--c),.25)}',
    '.jg-combo{font-weight:900;font-size:1rem;color:#ffb347;text-shadow:0 0 14px rgba(255,140,40,.9);opacity:0;transform:scale(.6);transition:opacity .25s,transform .35s cubic-bezier(.3,1.8,.5,1)}',
    '.jg-combo.ver{opacity:1;transform:scale(1)}',
    '.jg-centro{flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px;min-height:0}',
    '.jg-tarjeta{position:relative}',
    '.jg-tipo{font-family:var(--mono,monospace);font-size:.62rem;letter-spacing:.2em;color:rgba(255,255,255,.55);margin-bottom:8px}',
    '.jg-q{margin:0;font-size:clamp(1.25rem,5.4vw,1.7rem);line-height:1.2;font-weight:800;letter-spacing:-.01em;text-wrap:balance;text-shadow:0 2px 20px rgba(0,0,0,.5)}',
    '.jg-q.entra{animation:jgQ .55s cubic-bezier(.2,1,.3,1) both}@keyframes jgQ{from{opacity:0;transform:translateY(16px);filter:blur(8px)}}',
    '.jg-ops{display:grid;gap:10px}',
    '.jg-op{appearance:none;border:0;margin:0;text-align:left;display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:10px 14px;border-radius:20px;font:inherit;font-size:1rem;font-weight:700;color:#fff;cursor:pointer;position:relative;overflow:hidden;',
    'background:linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.05));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);',
    'box-shadow:0 0 0 1px rgba(255,255,255,.18) inset,0 1px 0 rgba(255,255,255,.3) inset,0 8px 22px rgba(0,0,0,.3);',
    'transition:transform .2s cubic-bezier(.3,1.6,.5,1),opacity .35s,box-shadow .35s,background .35s;animation:jgOp .5s cubic-bezier(.2,1.2,.3,1) both;-webkit-tap-highlight-color:transparent}',
    '@keyframes jgOp{from{opacity:0;transform:translateY(18px) scale(.96)}}',
    '.jg-op:active{transform:scale(.97)}',
    '.jg-op u{text-decoration:none;flex:0 0 32px;height:32px;border-radius:11px;display:grid;place-items:center;font-family:var(--mono,monospace);font-size:.8rem;background:rgba(255,255,255,.12);box-shadow:0 0 0 1px rgba(255,255,255,.2) inset}',
    '.jg-op.ok{background:linear-gradient(180deg,rgba(80,255,160,.45),rgba(20,180,100,.35));box-shadow:0 0 0 1.5px #5dffa5 inset,0 0 30px rgba(57,255,136,.55)}',
    '.jg-op.ok u{background:#39ff88;color:#04210f}',
    '.jg-op.no{background:linear-gradient(180deg,rgba(255,90,90,.4),rgba(180,30,40,.3));box-shadow:0 0 0 1.5px #ff7a7a inset,0 0 24px rgba(255,60,60,.4)}',
    '.jg-op.apaga{opacity:.32}',
    '.jg-ops.hecho .jg-op{pointer-events:none}',
    '.jg-exp{border-radius:20px;padding:14px 16px;background:rgba(0,0,0,.35);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 0 0 1px rgba(255,255,255,.14) inset;animation:jgQ .45s cubic-bezier(.2,1,.3,1) both}',
    '.jg-exp b{display:block;font-size:1.05rem;margin-bottom:4px}',
    '.jg-exp span{font-size:.88rem;line-height:1.4;color:rgba(255,255,255,.85)}',
    '.jg-sig{margin-top:12px;width:100%;position:relative}',
    '.jg-sig::after{content:"";position:absolute;left:0;bottom:0;height:3px;width:100%;background:rgba(255,255,255,.75);transform-origin:left;animation:jgCuenta var(--t,5s) linear both}',
    '@keyframes jgCuenta{from{transform:scaleX(1)}to{transform:scaleX(0)}}',
    '.jg-fb{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:8px 6px;animation:jgFb .6s cubic-bezier(.2,1.2,.3,1) both}',
    '@keyframes jgFb{from{opacity:0;transform:scale(.92) translateY(14px);filter:blur(10px)}}',
    '.jg-fb-emoji{font-size:4.2rem;line-height:1;filter:drop-shadow(0 8px 24px rgba(0,0,0,.45));animation:jgEmoji .9s cubic-bezier(.3,1.8,.4,1) both}',
    '@keyframes jgEmoji{from{transform:scale(.2) rotate(-25deg);opacity:0}60%{transform:scale(1.15) rotate(6deg);opacity:1}}',
    '.jg-fb h2{margin:4px 0 0;font-size:clamp(1.7rem,8vw,2.3rem);line-height:1.05;font-weight:900;letter-spacing:-.02em;text-wrap:balance}',
    '.jg-fb.bien h2{color:#b9ffd6;text-shadow:0 0 28px rgba(57,255,136,.6)}',
    '.jg-fb.mal h2{color:#ffd1c4;text-shadow:0 0 28px rgba(255,110,80,.45)}',
    '.jg-fb-broma{margin:0;font-size:1.05rem;font-weight:600;color:rgba(255,255,255,.9);text-wrap:balance}',
    '.jg-fb-buena{margin-top:6px;padding:10px 16px;border-radius:18px;background:rgba(57,255,136,.12);box-shadow:0 0 0 1px rgba(125,255,181,.45) inset,0 0 22px rgba(57,255,136,.2)}',
    '.jg-fb-buena small{display:block;font-family:var(--mono,monospace);font-size:.58rem;letter-spacing:.2em;color:#9dffc8;margin-bottom:2px}',
    '.jg-fb-buena b{font-size:1.05rem}',
    '.jg-fb-exp{margin:4px 0 0;max-width:34ch;font-size:.95rem;line-height:1.45;color:rgba(255,255,255,.78);text-wrap:pretty}',
    '.jg-fb .jg-sig{margin-top:18px;max-width:340px}',
    '.jg-flota{position:absolute;z-index:5;pointer-events:none;font-weight:900;font-size:1.3rem;color:#7dffb5;text-shadow:0 0 14px rgba(57,255,136,.9);animation:jgFlota 1s ease-out both}',
    '@keyframes jgFlota{from{opacity:0;transform:translateY(6px) scale(.7)}25%{opacity:1;transform:translateY(-10px) scale(1.15)}to{opacity:0;transform:translateY(-60px)}}',
    '.jg-chispas{position:absolute;inset:0;pointer-events:none;z-index:4}',
    /* diálogo de salir y resumen */
    '.jg-capa{position:absolute;inset:0;z-index:10;display:grid;place-items:center;padding:24px;background:rgba(3,4,6,.6);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);animation:jgAparece .3s ease both}',
    '.jg-caja{width:min(100%,380px);border-radius:28px;padding:24px 20px 18px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.05));box-shadow:0 0 0 1px rgba(255,255,255,.2) inset,0 1px 0 rgba(255,255,255,.35) inset,0 30px 80px rgba(0,0,0,.6);animation:jgEntra .55s cubic-bezier(.2,1.35,.35,1) both}',
    '.jg-caja h3{margin:0 0 6px;font-size:1.35rem;font-weight:900}',
    '.jg-caja p{margin:0 0 16px;font-size:.9rem;color:rgba(255,255,255,.8);line-height:1.4}',
    '.jg-caja .jg-bots{grid-template-columns:1fr}',
    '.jg-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0 16px}',
    '.jg-stats div{border-radius:16px;padding:10px 4px;background:rgba(255,255,255,.07);box-shadow:0 0 0 1px rgba(255,255,255,.12) inset}',
    '.jg-stats b{display:block;font-size:1.4rem;font-weight:900}',
    '.jg-stats small{font-size:.62rem;letter-spacing:.08em;color:rgba(255,255,255,.65);text-transform:uppercase}',
    '.jg-barra{height:10px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin:6px 0 4px}',
    '.jg-barra i{display:block;height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,#1fd67a,#7dffb5);box-shadow:0 0 14px rgba(57,255,136,.7);transition:width 1.2s cubic-bezier(.2,.9,.2,1) .3s}',
    '.jg-nivel{font-size:.75rem;color:rgba(255,255,255,.7);text-align:left}',
    '.jg-nuevo{margin:0 0 14px;padding:10px;border-radius:16px;background:rgba(255,220,90,.12);box-shadow:0 0 0 1px rgba(255,220,90,.5) inset,0 0 24px rgba(255,200,60,.25);color:#ffe9a0;font-weight:800;animation:jgPop .6s .6s both}',
    '@media (prefers-reduced-motion: reduce){.jg-inv,.jg-juego,.jg-q.entra,.jg-op,.jg-exp,.jg-caja,.jg-inv-c,.jg-fb,.jg-fb-emoji{animation-duration:.01s!important;animation-delay:0s!important}}'
  ].join('');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------------- líquido espeso (canvas 2D) ---------------- */
  // nivel 0..1 (altura), con ola lenta y amortiguada, menisco brillante, cáusticas suaves y burbujas que suben despacio
  function Liquido(canvas, op) {
    var cx = canvas.getContext('2d'), W = 1, H = 1, dpr = Math.min(op.dprMax || 2, window.devicePixelRatio || 1);
    var L = { nivel: op.nivel || 0, obj: op.nivel || 0, vel: 0, chap: op.chapoteo || 0, color: op.color || [200, 230, 255], destello: 0, burbujas: [], t0: performance.now(), raf: 0, vivo: true };
    function medir() { var r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    medir();
    for (var i = 0; i < (op.burbujas || 10); i++) L.burbujas.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3.2, v: .02 + Math.random() * .05, f: Math.random() * 6 });
    var prev = performance.now();
    function cuadro(ahora) {
      if (!L.vivo) return;
      var dt = Math.min(.05, (ahora - prev) / 1000), t = (ahora - L.t0) / 1000; prev = ahora;
      // muelle viscoso hacia el nivel objetivo (se nota «espeso»)
      var k = op.rigidez || 18, amort = op.amortiguacion || 7;
      L.vel += ((L.obj - L.nivel) * k - L.vel * amort) * dt; L.nivel += L.vel * dt;
      L.chap *= Math.pow(.35, dt); L.destello *= Math.pow(.12, dt);
      var c = L.color, ySup = H * (1 - L.nivel);
      cx.clearRect(0, 0, W, H);
      if (L.nivel > .002) {
        var amp = (quieto ? .6 : 2.2) + L.chap * 26 + Math.abs(L.vel) * 30;
        var ola = function (x) { var u = x / W; return ySup + Math.sin(u * 5.2 + t * 1.25) * amp + Math.sin(u * 11.3 - t * 1.9) * amp * .35 + Math.sin(u * 2.1 - t * .7) * amp * .8 * L.chap; };
        cx.beginPath(); cx.moveTo(0, H);
        for (var x = 0; x <= W + 8; x += 8) cx.lineTo(x, ola(x));
        cx.lineTo(W, H); cx.closePath();
        var g = cx.createLinearGradient(0, ySup - 10, 0, H);
        var a = op.alfa || 1, d = L.destello;
        g.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + ((.26 + d * .3) * a) + ')');
        g.addColorStop(.35, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + ((.16 + d * .2) * a) + ')');
        g.addColorStop(1, 'rgba(' + Math.round(c[0] * .5) + ',' + Math.round(c[1] * .6) + ',' + Math.round(c[2] * .8) + ',' + ((.34 + d * .2) * a) + ')');
        cx.fillStyle = g; cx.fill();
        // cáusticas: manchas de luz que se mueven despacio dentro del líquido
        cx.save(); cx.clip();
        for (var j = 0; j < 3; j++) {
          var bx = W * (.5 + .42 * Math.sin(t * (.21 + j * .07) + j * 2)), by = ySup + (H - ySup) * (.35 + .25 * Math.sin(t * .3 + j));
          var rg = cx.createRadialGradient(bx, by, 0, bx, by, W * .45);
          rg.addColorStop(0, 'rgba(255,255,255,' + (.07 * a) + ')'); rg.addColorStop(1, 'rgba(255,255,255,0)');
          cx.fillStyle = rg; cx.fillRect(0, ySup - 30, W, H);
        }
        // burbujas lentas
        L.burbujas.forEach(function (b) {
          b.y -= b.v * dt * (op.velBurbujas || 1); if (b.y < 0) { b.y = 1; b.x = Math.random(); }
          var py = ySup + (H - ySup) * b.y, px = b.x * W + Math.sin(t * 1.3 + b.f) * 4;
          if (py < ySup + 4) return;
          cx.beginPath(); cx.arc(px, py, b.r, 0, Math.PI * 2);
          cx.fillStyle = 'rgba(255,255,255,' + (.10 * a) + ')'; cx.fill();
          cx.beginPath(); cx.arc(px - b.r * .35, py - b.r * .35, b.r * .35, 0, Math.PI * 2);
          cx.fillStyle = 'rgba(255,255,255,' + (.5 * a) + ')'; cx.fill();
        });
        cx.restore();
        // menisco: línea brillante en la superficie + halo
        cx.beginPath();
        for (var x2 = 0; x2 <= W + 8; x2 += 8) { var yy = ola(x2); if (x2 === 0) cx.moveTo(x2, yy); else cx.lineTo(x2, yy); }
        cx.lineWidth = 6; cx.strokeStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (.18 * a) + ')'; cx.stroke();
        cx.lineWidth = 1.4; cx.strokeStyle = 'rgba(255,255,255,' + (.75 * a) + ')'; cx.stroke();
      }
      if (op.alCuadro) op.alCuadro(t);
      L.raf = requestAnimationFrame(cuadro);
    }
    L.raf = requestAnimationFrame(cuadro);
    L.medir = medir;
    L.parar = function () { L.vivo = false; cancelAnimationFrame(L.raf); };
    window.addEventListener('resize', medir);
    L.quitar = function () { L.parar(); window.removeEventListener('resize', medir); };
    return L;
  }

  /* ---------------- utilidades ---------------- */
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function sonar(n, o) { try { if (window.LODE_SONIDO && LODE_SONIDO.efecto) LODE_SONIDO.efecto(n, o); } catch (e) { /* nada */ } }
  function vibrar(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* nada */ } }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function chispas(cont, x, y, color) {
    if (quieto) return;
    var cv = el('canvas', 'jg-chispas'); cont.appendChild(cv);
    var r = cont.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr; var c = cv.getContext('2d'); c.scale(dpr, dpr);
    var P = []; for (var i = 0; i < 34; i++) { var a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 6; P.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, r: 1.5 + Math.random() * 2.5 }); }
    var t0 = performance.now();
    (function f(ahora) {
      var t = (ahora - t0) / 1000; c.clearRect(0, 0, r.width, r.height);
      P.forEach(function (p) { p.vy += .18; p.vx *= .97; p.x += p.vx; p.y += p.vy; c.globalAlpha = Math.max(0, 1 - t / .9); c.fillStyle = 'rgb(' + color + ')'; c.shadowColor = 'rgb(' + color + ')'; c.shadowBlur = 8; c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill(); });
      if (t < .95) requestAnimationFrame(f); else cv.remove();
    })(t0);
  }

  /* ---------------- 1) tarjeta de invitación ---------------- */
  var inv = null, juego = null, espera = 0;
  function invitar(op) {
    if (juego || !op || !op.fin) return;
    cerrarInvitacion(true);
    clearTimeout(espera);
    // si se está festejando un récord, se espera a que termine
    if (document.querySelector('.festejo')) { espera = setTimeout(function () { invitar(op); }, 400); return; }
    var fin = op.fin();
    if (!fin || fin - Date.now() < 20000) return; // con menos de 20 s no da tiempo a jugar
    var d = leer(), nv = nivelDesbloqueado(d);
    var caja = el('div', 'jg-inv'); caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Juega y aprende entre descansos');
    var cv = el('canvas'); caja.appendChild(cv);
    var c = el('div', 'jg-inv-c');
    c.appendChild(el('span', 'jg-kick', 'LODE ACADEMY · ' + RANGOS[Math.min(RANGOS.length, nv) - 1].toUpperCase()));
    c.appendChild(el('h3', null, 'Juega y aprende entre descansos'));
    var sub = el('p', null, ''); c.appendChild(sub);
    var bots = el('div', 'jg-bots');
    var be = el('button', 'jg-b pri', 'Empezar'); be.type = 'button';
    var bc = el('button', 'jg-b sec', 'Cancelar'); bc.type = 'button';
    bots.appendChild(be); bots.appendChild(bc); c.appendChild(bots); caja.appendChild(c);
    document.body.appendChild(caja);
    var liq = Liquido(cv, { nivel: 0, color: [205, 235, 255], alfa: 1.15, rigidez: 22, amortiguacion: 6, chapoteo: .7, burbujas: 14, dprMax: 2 });
    // el vaso se llena despacio (≈1.9 s), como un líquido espeso: sube rápido al principio y se frena al final, con vaivén
    var tl0 = performance.now(), DURL = quieto ? 1 : 2300;
    (function llenar(ahora) {
      var k = Math.min(1, (ahora - tl0) / DURL), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      liq.obj = e * 1.12;
      if (k < 1 && liq.vivo) requestAnimationFrame(llenar);
    })(tl0);
    sonar('llenado');
    function texto() { var f = op.fin(); if (!f) return cerrarInvitacion(); var falta = f - Date.now(); if (falta < 12000) return cerrarInvitacion(); sub.textContent = '🔥 Preguntas rápidas mientras descansas · ' + mmss(falta); }
    texto();
    var reloj = setInterval(texto, 500);
    inv = { caja: caja, liq: liq, reloj: reloj };
    be.addEventListener('click', function () { var o = op; cerrarInvitacion(true); empezar(o); });
    bc.addEventListener('click', function () { cerrarInvitacion(); });
  }
  function cerrarInvitacion(rapido) {
    clearTimeout(espera);
    if (!inv) return;
    var i = inv; inv = null; clearInterval(i.reloj);
    if (rapido) { i.liq.quitar(); i.caja.remove(); return; }
    i.liq.obj = 0; // se vacía antes de irse
    setTimeout(function () { i.caja.classList.add('sale'); }, 180);
    setTimeout(function () { i.liq.quitar(); i.caja.remove(); }, 700);
  }

  /* ---------------- 2) juego a pantalla completa ---------------- */
  function empezar(op) {
    var fin0 = op.fin(); if (!fin0) return;
    var d = leer(), nivel = nivelDesbloqueado(d), nivelAntes = nivel;
    var total = Math.max(1000, fin0 - Date.now());
    var S = { xp: 0, ok: 0, n: 0, racha: 0, mejor: 0, usadas: {}, res: {}, actual: null, terminado: false, enCurso: true };
    var raiz = el('div', 'jg-juego'); raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Juega y aprende');
    var cv = el('canvas'); raiz.appendChild(cv);
    var top = el('div', 'jg-top');
    var bx = el('button', 'jg-x', '✕'); bx.type = 'button'; bx.setAttribute('aria-label', 'Salir del juego');
    var tiempo = el('div', 'jg-tiempo'); var tb = el('b', null, mmss(total)); tiempo.appendChild(tb); tiempo.appendChild(el('small', null, 'DESCANSO'));
    var xp = el('div', 'jg-xp'); xp.innerHTML = '<i>⚡</i><span>0</span>';
    top.appendChild(bx); top.appendChild(tiempo); top.appendChild(xp); raiz.appendChild(top);
    var fila2 = el('div', 'jg-fila2'); var cat = el('span', 'jg-cat', ''); var combo = el('span', 'jg-combo', ''); fila2.appendChild(cat); fila2.appendChild(combo); raiz.appendChild(fila2);
    var centro = el('div', 'jg-centro'); raiz.appendChild(centro);
    document.body.appendChild(raiz);
    document.documentElement.style.overflow = 'hidden';
    var liq = Liquido(cv, { nivel: 0, color: COLORES[1], alfa: .85, rigidez: 6, amortiguacion: 3, chapoteo: .8, burbujas: 18, dprMax: 1.5, velBurbujas: .6 });
    setTimeout(function () { liq.obj = 1; }, 60);
    // atrás del navegador/Android: pregunta antes de salir
    try { history.pushState({ jg: 1 }, ''); } catch (e) { /* nada */ }
    function alAtras() { if (!S.terminado) { try { history.pushState({ jg: 1 }, ''); } catch (e) { /* nada */ } preguntarSalir(); } }
    window.addEventListener('popstate', alAtras);

    function restante() { var f = op.fin(); return f ? f - Date.now() : 0; }
    var reloj = setInterval(function () {
      var r = restante();
      tb.textContent = mmss(r);
      tiempo.classList.toggle('urge', r < 10000);
      liq.obj = Math.max(.04, Math.min(1, r / total));
      if (r <= 0) terminar();
    }, 200);

    function ponerXP(n) { S.xp += n; xp.querySelector('span').textContent = S.xp; xp.classList.remove('sube'); void xp.offsetWidth; xp.classList.add('sube'); }
    function siguiente() {
      if (S.terminado) return;
      if (restante() < 5000) { centro.textContent = ''; var ul = el('p', 'jg-q entra', '¡Último suspiro! Prepárate para la serie 💪'); centro.appendChild(ul); return; }
      var p = null;
      if (op.tecnica && Math.random() < .2 && !S.usadas.tec) { p = op.tecnica(); if (p) S.usadas.tec = 1; }
      if (!p) p = elegir(d, S.usadas, nivel);
      if (!p) return terminar();
      S.usadas[p.id] = 1; S.actual = p; S.t0 = Date.now();
      var col = COLORES[p.n] || COLORES[1];
      liq.color = col; raiz.style.setProperty('--c', col.join(','));
      var nvl = niveles().filter(function (x) { return x.n === p.n; })[0] || { t: 'Técnica', i: '🏋️' };
      cat.textContent = (nvl.i || '') + ' ' + (p.n === 7 ? 'TU EJERCICIO' : nvl.t.toUpperCase());
      centro.textContent = '';
      var tarjeta = el('div', 'jg-tarjeta');
      tarjeta.appendChild(el('div', 'jg-tipo', p.t === 'vf' ? '¿VERDADERO O FALSO?' : p.t === 'mito' ? '¿MITO O REALIDAD?' : 'ELIGE UNA'));
      tarjeta.appendChild(el('p', 'jg-q entra', p.q));
      centro.appendChild(tarjeta);
      var ops = el('div', 'jg-ops');
      var orden = p.t === 'mc' ? barajar(p.o.map(function (t, i) { return i; })) : p.o.map(function (t, i) { return i; });
      orden.forEach(function (i, k) {
        var b = el('button', 'jg-op'); b.type = 'button'; b.style.animationDelay = (.12 + k * .07) + 's';
        b.appendChild(el('u', null, 'ABCD'[k])); b.appendChild(el('span', null, p.o[i]));
        b.addEventListener('click', function () { responder(i, b, ops); });
        ops.appendChild(b);
      });
      centro.appendChild(ops);
    }
    function responder(i, b, ops) {
      var p = S.actual; if (!p || ops.classList.contains('hecho')) return;
      ops.classList.add('hecho');
      var bien = i === p.c, rapido = Date.now() - S.t0 < 6000;
      S.n++;
      [].forEach.call(ops.children, function (x, k) { var idx = Array.prototype.indexOf.call(ops.children, x); x.classList.add('apaga'); });
      // marca la correcta y la elegida
      [].forEach.call(ops.children, function (x) { var txt = x.querySelector('span').textContent; if (txt === p.o[p.c]) { x.classList.remove('apaga'); x.classList.add('ok'); } });
      var rr = b.getBoundingClientRect(), rc = raiz.getBoundingClientRect();
      if (bien) {
        S.ok++; S.racha++; S.mejor = Math.max(S.mejor, S.racha);
        var mult = S.racha >= 5 ? 3 : S.racha >= 3 ? 2 : 1, gana = 10 * mult + (rapido ? 5 : 0);
        ponerXP(gana);
        var fl = el('div', 'jg-flota', '+' + gana + (mult > 1 ? ' · x' + mult : '') + (rapido ? ' ⚡' : ''));
        fl.style.left = (rr.left - rc.left + rr.width * .6) + 'px'; fl.style.top = (rr.top - rc.top) + 'px'; raiz.appendChild(fl); setTimeout(function () { fl.remove(); }, 1100);
        chispas(raiz, rr.left - rc.left + rr.width / 2, rr.top - rc.top + rr.height / 2, '125,255,181');
        liq.chap = 1.2; liq.destello = 1; liq.vel += .9;
        raiz.classList.remove('bien'); void raiz.offsetWidth; raiz.classList.add('bien');
        sonar(S.racha >= 3 ? 'combo' : 'acierto', { n: S.racha }); vibrar(18);
        if (S.racha >= 3) { combo.textContent = '🔥 RACHA x' + S.racha; combo.classList.add('ver'); }
      } else {
        b.classList.remove('apaga'); b.classList.add('no');
        S.racha = 0; combo.classList.remove('ver');
        liq.chap = .8; liq.vel -= .5;
        raiz.classList.remove('mal'); void raiz.offsetWidth; raiz.classList.add('mal');
        sonar('error'); vibrar([30, 40, 30]);
      }
      if (p.id && p.id.indexOf('tec') !== 0) S.res[p.id] = bien;
      // tras ver cuál era la buena, la reacción ocupa toda la pantalla (informal y con humor, aciertes o falles)
      S.auto = setTimeout(function () { reaccion(p, bien); }, 1000);
    }
    var FRASES_BIEN = [
      ['💪', '¡Eso, crack!', 'Tu cerebro acaba de hacer un PR.'],
      ['🧠', '¡Clavada!', 'Ni el entrenador lo explica mejor.'],
      ['😎', 'Respuesta limpia', 'Como tu técnica (o como debería ser).'],
      ['🔥', '¡Fuego!', 'El músculo del cerebro también está creciendo.'],
      ['🏆', '¡Correctísimo!', 'Ya casi puedes dar consejos sin que nadie te los pida.'],
      ['⚡', '¡Bingo!', 'Sabiduría muscular directo a la vena.'],
      ['🎯', '¡En el centro!', 'Así se levanta… el conocimiento.'],
      ['🦾', '¡Máquina!', 'Hoy entrenas cuerpo y coco.']
    ];
    var FRASES_MAL = [
      ['😅', '¡Uy, casi!', 'Tranquilo, el error también entrena.'],
      ['🏋️', 'Esa pesaba más de lo que parecía', 'La próxima la levantas.'],
      ['🙃', 'Fallo técnico', 'Pasa en las mejores familias… y en los mejores gyms.'],
      ['💧', 'Nop…', 'Respira, hidrátate y a por la siguiente.'],
      ['🤔', 'Mmm, no', 'Tu primo «el que entrena desde hace años» estaría de acuerdo contigo. Mala señal.'],
      ['🫠', 'Se te resbaló', 'Lo bueno: aquí fallar no duele.'],
      ['🐔', 'Respuesta de alas de pollo', 'Nada grave: esta vuelve a salir para que la claves.'],
      ['📚', 'Esta va al repaso', 'Volverá mañana. Y ahí la reventarás.']
    ];
    function reaccion(p, bien) {
      if (S.terminado) return;
      var f = azar(bien ? FRASES_BIEN : FRASES_MAL);
      centro.textContent = '';
      var fb = el('div', 'jg-fb ' + (bien ? 'bien' : 'mal'));
      fb.appendChild(el('div', 'jg-fb-emoji', f[0]));
      fb.appendChild(el('h2', null, f[1]));
      fb.appendChild(el('p', 'jg-fb-broma', f[2]));
      if (!bien) { var r = el('div', 'jg-fb-buena'); r.appendChild(el('small', null, 'LA BUENA ERA')); r.appendChild(el('b', null, p.o[p.c])); fb.appendChild(r); }
      if (p.e) fb.appendChild(el('p', 'jg-fb-exp', p.e));
      var sig = el('button', 'jg-b pri jg-sig', 'Siguiente ›'); sig.type = 'button'; sig.style.setProperty('--t', '10s');
      fb.appendChild(sig);
      centro.appendChild(fb);
      S.auto = setTimeout(siguiente, 10000);
      sig.addEventListener('click', function () { clearTimeout(S.auto); siguiente(); });
    }
    function preguntarSalir() {
      if (raiz.querySelector('.jg-capa')) return;
      var capa = el('div', 'jg-capa'), caja = el('div', 'jg-caja');
      caja.appendChild(el('h3', null, '¿Abandonar la partida?'));
      caja.appendChild(el('p', null, S.xp ? 'Si sales ahora se pierden los ' + S.xp + ' XP y los ' + S.ok + ' aciertos de esta partida. 😢' : 'Si sales ahora, lo de esta partida no se guarda.'));
      var bots = el('div', 'jg-bots');
      var seguir = el('button', 'jg-b pri', 'Seguir jugando'); seguir.type = 'button';
      var salir = el('button', 'jg-b sec', 'Salir y perder la partida'); salir.type = 'button';
      bots.appendChild(seguir); bots.appendChild(salir); caja.appendChild(bots); capa.appendChild(caja); raiz.appendChild(capa);
      seguir.addEventListener('click', function () { capa.remove(); });
      salir.addEventListener('click', function () { S.terminado = true; cerrar(); });
    }
    bx.addEventListener('click', preguntarSalir);

    function terminar() {
      if (S.terminado) return;
      S.terminado = true; clearTimeout(S.auto);
      var capaVieja = raiz.querySelector('.jg-capa'); if (capaVieja) capaVieja.remove();
      // se guarda la partida: XP, récord de racha y repasos (lo fallado vuelve mañana; lo acertado, más tarde)
      var dd = leer(), ahora = Date.now();
      dd.xp = (dd.xp || 0) + S.xp; dd.mejorRacha = Math.max(dd.mejorRacha || 0, S.mejor); dd.partidas = (dd.partidas || 0) + 1;
      Object.keys(S.res).forEach(function (k) {
        var s = dd.q[k] || [0, 0, 0];
        if (S.res[k]) { s[0]++; s[2] = ahora + DIA * Math.min(30, Math.pow(3, s[0])); } else { s[1]++; s[2] = ahora + DIA; }
        dd.q[k] = s;
      });
      guardar(dd);
      var nuevoNivel = nivelDesbloqueado(dd);
      var capa = el('div', 'jg-capa'), caja = el('div', 'jg-caja');
      caja.appendChild(el('h3', null, S.n ? (S.ok === S.n ? '¡Perfecto! 🏆' : S.ok >= S.n / 2 ? '¡Buen descanso! 💪' : '¡Se acabó el descanso!') : '¡Se acabó el descanso!'));
      caja.appendChild(el('p', null, 'A darle a la siguiente serie.'));
      var stt = el('div', 'jg-stats');
      [[S.ok + '/' + S.n, 'Aciertos'], ['+' + S.xp, 'XP'], [S.mejor, 'Racha']].forEach(function (x) { var dv = el('div'); dv.appendChild(el('b', null, String(x[0]))); dv.appendChild(el('small', null, x[1])); stt.appendChild(dv); });
      caja.appendChild(stt);
      if (nuevoNivel > nivelAntes) {
        var nv = niveles().filter(function (x) { return x.n === nuevoNivel; })[0];
        caja.appendChild(el('div', 'jg-nuevo', '🔓 ¡Nivel desbloqueado: ' + (nv ? nv.i + ' ' + nv.t : nuevoNivel) + '! Ahora eres ' + RANGOS[nuevoNivel - 1]));
      }
      var nvA = niveles().filter(function (x) { return x.n === nuevoNivel; })[0];
      var info = el('div', 'jg-nivel', 'Nivel ' + nuevoNivel + ' · ' + RANGOS[nuevoNivel - 1] + ' · ' + (dd.xp || 0) + ' XP en total');
      var barra = el('div', 'jg-barra'), bi = el('i'); barra.appendChild(bi);
      caja.appendChild(info); caja.appendChild(barra);
      setTimeout(function () { bi.style.width = Math.round(avanceNivel(dd, nuevoNivel) * 100) + '%'; }, 50);
      var bots = el('div', 'jg-bots'); bots.style.marginTop = '16px';
      var volver = el('button', 'jg-b pri', 'Volver a entrenar'); volver.type = 'button';
      bots.appendChild(volver); caja.appendChild(bots); capa.appendChild(caja); raiz.appendChild(capa);
      volver.addEventListener('click', cerrar);
      S.autoCierre = setTimeout(cerrar, 9000);
      if (op.alTerminar) try { op.alTerminar({ xp: S.xp, ok: S.ok, n: S.n }); } catch (e) { /* nada */ }
    }
    function cerrar() {
      clearInterval(reloj); clearTimeout(S.auto); clearTimeout(S.autoCierre);
      window.removeEventListener('popstate', alAtras);
      if (history.state && history.state.jg) { try { history.back(); } catch (e) { /* nada */ } }
      raiz.classList.add('cierra');
      setTimeout(function () { liq.quitar(); raiz.remove(); document.documentElement.style.overflow = ''; juego = null; }, 450);
    }
    juego = { raiz: raiz, terminar: terminar, cerrar: cerrar, S: S };
    setTimeout(siguiente, 350);
  }

  window.LODE_JUEGO = {
    invitar: invitar,
    cancelar: function () { cerrarInvitacion(); },
    activo: function () { return !!juego; },
    progreso: leer,
    _juego: function () { return juego; }
  };
})();
