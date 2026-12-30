/* LODE v280 · Aceptar los términos y el aviso de privacidad una sola vez.
   La primera vez que se abre la app (también tras actualizar, para quien ya la usaba) sale una pantalla con el enlace a
   legal.html y el botón «Aceptar y continuar». Al aceptar se guarda en el teléfono y no vuelve a salir.
   Si los términos cambian de forma importante, sube VERSION_LEGAL y se pedirán otra vez. */
(function () {
  'use strict';
  const VERSION_LEGAL = '2026-12-30';
  const K = 'lode.legal.v1';
  const css = document.createElement('style');
  css.textContent = [
    '#lodeLegal{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);padding:16px 16px calc(16px + env(safe-area-inset-bottom))}',
    '#lodeLegal .ll-caja{width:100%;max-width:440px;background:rgba(22,23,36,.96);border:1px solid rgba(255,255,255,.16);border-radius:26px;padding:24px 22px 20px;color:#f2f2f6;font-family:inherit;box-shadow:0 20px 50px rgba(0,0,0,.55)}',
    '#lodeLegal h2{margin:0 0 8px;font-size:1.2rem}',
    '#lodeLegal p{margin:0 0 18px;font-size:.92rem;line-height:1.5;color:#c9c9d3}',
    '#lodeLegal a{color:#c4b5ff;text-decoration:underline}',
    '#lodeLegal .ll-ok{display:block;width:100%;padding:15px;border:0;border-radius:999px;font:inherit;font-weight:600;font-size:1rem;color:#05060c;background:#f2f2f6;cursor:pointer}',
    '#lodeLegalVer{position:fixed;inset:0;z-index:100001;display:flex;flex-direction:column;background:#05060c}',
    '#lodeLegalVer iframe{flex:1;width:100%;border:0;background:#05060c}',
    '#lodeLegalVer button{margin:0;padding:calc(14px + env(safe-area-inset-top)) 18px 14px;border:0;border-bottom:1px solid rgba(255,255,255,.12);background:#0d0e18;color:#fff;font:inherit;font-weight:600;text-align:left;cursor:pointer}'
  ].join('\n');

  function ver(ancla) {
    const v = document.createElement('div'); v.id = 'lodeLegalVer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Términos y aviso de privacidad');
    const cerrar = document.createElement('button'); cerrar.type = 'button'; cerrar.textContent = '← Volver';
    const f = document.createElement('iframe'); f.title = 'Términos y aviso de privacidad';
    // v282 (revisión aparte): sin scripts dentro del marco. Antes, «← Volver a LODE» abría otra copia completa de la app dentro del marco
    // (con su 3D y su sincronización). legal.html no usa scripts, así que se ve igual; además se quita ese enlace, que aquí sobra.
    f.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-to-custom-protocols'); // el último, para el correo (mailto) en iPhone
    f.addEventListener('load', () => { try { const a = f.contentDocument && f.contentDocument.querySelector('.volver'); if (a) a.remove(); } catch (e) { /* nada */ } });
    f.src = 'legal.html#' + ancla;
    cerrar.addEventListener('click', () => v.remove());
    v.append(cerrar, f); document.body.append(v); cerrar.focus();
  }

  // «Términos y privacidad» en Perfil (junto a la versión) abre lo mismo, sin salir de la app
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('#pfLegal');
    if (!a) return;
    e.preventDefault();
    if (!css.isConnected) document.head.append(css);
    ver('terminos');
  });

  let previa = null;
  try { previa = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { previa = null; }
  if (previa && previa.v === VERSION_LEGAL) return;

  function mostrar() {
    if (document.getElementById('lodeLegal')) return;
    if (!css.isConnected) document.head.append(css);
    const fondo = document.createElement('div'); fondo.id = 'lodeLegal'; fondo.setAttribute('role', 'dialog'); fondo.setAttribute('aria-modal', 'true'); fondo.setAttribute('aria-labelledby', 'lodeLegalT');
    const caja = document.createElement('div'); caja.className = 'll-caja';
    const t = document.createElement('h2'); t.id = 'lodeLegalT'; t.textContent = 'Antes de empezar';
    const p = document.createElement('p');
    const a1 = document.createElement('a'); a1.href = 'legal.html#terminos'; a1.textContent = 'Términos y condiciones';
    const a2 = document.createElement('a'); a2.href = 'legal.html#privacidad'; a2.textContent = 'Aviso de privacidad';
    [[a1, 'terminos'], [a2, 'privacidad']].forEach(([a, k]) => a.addEventListener('click', (e) => { e.preventDefault(); ver(k); }));
    p.append('Al continuar aceptas los ', a1, ' y el ', a2, ' de LODE, incluido el uso de tus datos de entrenamiento, peso y medidas que ahí se explica.');
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'll-ok'; ok.textContent = 'Aceptar y continuar';
    ok.addEventListener('click', () => {
      try { localStorage.setItem(K, JSON.stringify({ v: VERSION_LEGAL, ts: Date.now() })); } catch (e) { /* si no se puede guardar, se pedirá otra vez */ }
      fondo.remove();
    });
    caja.append(t, p, ok); fondo.append(caja); document.body.append(fondo);
    ok.focus({ preventScroll: true });
  }

  if (document.body) mostrar(); else document.addEventListener('DOMContentLoaded', mostrar);
})();
