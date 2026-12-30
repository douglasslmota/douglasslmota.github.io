// Rede logística simulada em 3D. Empacotar: ver LEIA-ME.md
import * as T from 'three';

const DIA = 1.15, VEL = 3.1, CAP = 72, LARG = .62;
const CDS = [
  { nome: 'Sul', x: -2.6, z: 3.5, base: 5, fixa: 9, via: [[-5, 0], [-2.6, 0], [-2.6, 2.3]] },
  { nome: 'Sudeste', x: 2, z: 3.5, base: 7, fixa: 2, via: [[-5, 0], [2, 0], [2, 2.3]] },
  { nome: 'Centro-Oeste', x: .4, z: -3.6, base: 4, fixa: 6, via: [[-5, 0], [.4, 0], [.4, -1.3]] },
  { nome: 'Nordeste', x: 6, z: -2.6, base: 6, fixa: 1, via: [[-5, 0], [6, 0], [6, -.4]] },
];
const LOJAS = [[-4.6, 4.9], [-3.4, 6], [-1.4, 6], [.7, 6], [2.4, 6.1], [4.5, 4.6], [-1.6, -4.6], [.2, -5.9], [2.2, -5.2], [5, -5], [7.2, -4.9], [8.5, -2.6]];
const PAL = {
  claro: { chao: '#FFD02E', via: '#17181D', risco: '#FFFFFF', parede: '#FFFFFF', teto: '#1F35FF', caixa: '#1F35FF', falta: '#F0301F', planta: '#E3AC00', laje: '#F4BC0C', vidro: '#17181D', ceu: '#FFFFFF', solo: '#FFDf80', amb: 1.75, sol: 2.3, luz: '#FFE680', brilho: 0, sombra: .26 },
  escuro: { chao: '#1B2CD6', via: '#0B1261', risco: '#8C97FF', parede: '#AEB8FF', teto: '#FFD02E', caixa: '#FFD02E', falta: '#FF5A47', planta: '#3447F0', laje: '#1423AF', vidro: '#FFF3B8', ceu: '#FFFFFF', solo: '#8A93E8', amb: 1.9, sol: 1.7, luz: '#FFF0A0', brilho: 1, sombra: .42 },
};
// distância, giro, altura e ponto que a câmera olha em cada parada
const PARADAS = [
  { d: 33, a: .5, e: .6, p: [1, 0, .4] },
  { d: 11, a: .32, e: .42, p: [2, .3, 3.3] },
  { d: 11.5, a: .62, e: .2, p: [-3.2, 1.7, -2.6] },
  { d: 14, a: -.42, e: .36, p: [-4.4, .5, .3] },
];

/* ---------- simulação, sem depender do desenho ---------- */
export function criarSim() {
  const s = { dia: 0, plano: true, cargas: [], hist: [], cds: CDS.map((c, i) => {
    const comp = c.via.reduce((t, p, k) => k ? t + Math.hypot(p[0] - c.via[k - 1][0], p[1] - c.via[k - 1][1]) : 0, 0);
    return { ...c, comp, prazo: comp / VEL, estoque: c.base * 6, caminho: 0, pico: 0, dem: c.base, faltou: 0 };
  }) };
  s.enviar = (i, q) => { while (q > 0) { const n = Math.min(24, q); q -= n; s.cds[i].caminho += n; s.cargas.push({ i, q: n, u: -.9 * s.cargas.filter(c => c.i === i && c.u < .9).length }); } };
  s.virarDia = () => {
    s.dia++; let ped = 0, ok = 0;
    s.cds.forEach((c, i) => {
      if (c.pico > 0) c.pico--;
      c.dem = Math.max(1, Math.round(c.base * (c.pico ? 1.8 : 1) + Math.sin(s.dia * 1.7 + i * 2)));
      const v = Math.min(c.estoque, c.dem); c.estoque -= v; c.faltou = c.dem - v; ped += c.dem; ok += v;
      if (s.plano) { const media = c.base * (c.pico ? 1.8 : 1), alvo = media * (c.prazo + 5), pos = c.estoque + c.caminho;
        if (pos < alvo) s.enviar(i, Math.min(Math.ceil(alvo - pos + media * 1.5), Math.max(0, CAP - pos))); }
      else if (s.dia % 3 === i % 3) s.enviar(i, c.fixa * 3);
    });
    s.hist.push([ped, ok]); if (s.hist.length > 10) s.hist.shift();
  };
  s.andar = dt => { for (const c of s.cargas) c.u += dt * VEL / DIA; s.cargas = s.cargas.filter(c => { const cd = s.cds[c.i]; if (c.u < cd.comp) return true; cd.caminho -= c.q; cd.estoque = Math.min(CAP, cd.estoque + c.q); return false; }); };
  s.servico = () => { const t = s.hist.reduce((a, h) => [a[0] + h[0], a[1] + h[1]], [0, 0]); return t[0] ? t[1] / t[0] : 1; };
  return s;
}

/* ---------- desenho ---------- */
export function criarRede(canvas, { tema, rotulos, aoMudar }) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping;
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 120);
  const hemi = new T.HemisphereLight(), sol = new T.DirectionalLight(0xffffff, 2);
  sol.position.set(-9, 15, 7); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 45 }); sol.shadow.normalBias = .04;
  cena.add(hemi, sol);
  const M = {}; for (const k of ['via', 'risco', 'parede', 'teto', 'falta', 'planta', 'laje', 'caixa']) M[k] = new T.MeshLambertMaterial();
  M.vidro = new T.MeshLambertMaterial(); M.luz = new T.MeshBasicMaterial();
  M.anel = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide });
  const cubo = new T.BoxGeometry(1, 1, 1), o = new T.Object3D();
  const bloco = (mat, x, y, z, w, h, d, pai = cena) => { const m = new T.Mesh(cubo, mat); m.position.set(x, y + h / 2, z); m.scale.set(w, h, d); m.castShadow = mat !== M.via && mat !== M.risco && mat !== M.laje; m.receiveShadow = true; pai.add(m); return m; };
  const malha = (g, mat, x, y, z, pai = cena) => { const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pai.add(m); return m; };
  const piso = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial()); piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; cena.add(piso);
  // telhado de duas águas ou dente de serra
  const telhado = (w, h, d, serra) => { const f = new T.Shape(); f.moveTo(-w / 2, 0); f.lineTo(w / 2, 0); f.lineTo(serra ? w / 2 : 0, h); f.closePath(); const g = new T.ExtrudeGeometry(f, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };

  /* estradas */
  const feitas = new Set();
  const trecho = (a, b) => { const k = a + '|' + b; if (feitas.has(k)) return; feitas.add(k);
    const w = Math.abs(a[0] - b[0]), d = Math.abs(a[1] - b[1]); bloco(M.via, (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, w + LARG, .03, d + LARG);
    const n = Math.floor((w + d) / .55); for (let i = 1; i < n; i++) { const p = i / n; bloco(M.risco, a[0] + (b[0] - a[0]) * p, .031, a[1] + (b[1] - a[1]) * p, w ? .2 : .035, .004, w ? .035 : .2); } };
  trecho([-5, 0], [6, 0]); for (const c of CDS) trecho(c.via[1], c.via[2]);

  /* fábrica */
  bloco(M.laje, -6.4, 0, 0, 3.4, .05, 3.6); bloco(M.parede, -6.6, .05, -.1, 2.4, 1.15, 2.6);
  for (let i = 0; i < 3; i++) malha(telhado(.8, .55, 2.6, true), M.teto, -7.4 + i * .8, 1.2, -.1);
  for (const z of [-.9, -.35]) malha(new T.CylinderGeometry(.13, .17, 2.6, 20), M.parede, -7.45, 1.35, z - .6);
  for (let i = 0; i < 4; i++) bloco(M.vidro, -7.3 + i * .48, .6, 1.205, .3, .3, .02);
  bloco(M.vidro, -5.395, .05, 0, .02, .75, .9);
  const fumaca = [...Array(8)].map((_, i) => { const m = new T.Mesh(new T.SphereGeometry(.2, 14, 10), M.parede); m.userData.f = i / 8; m.position.set(-7.45, 3, i % 2 ? -1.5 : -.95); m.castShadow = true; cena.add(m); return m; });

  /* torre de planejamento */
  const torre = new T.Group(); torre.position.set(-3.2, 0, -2.7); cena.add(torre);
  malha(new T.CylinderGeometry(1, 1, .06, 8), M.laje, 0, .03, 0, torre).castShadow = false;
  malha(new T.CylinderGeometry(.3, .48, 2.5, 8), M.parede, 0, 1.3, 0, torre);
  malha(new T.CylinderGeometry(.86, .42, .34, 8), M.teto, 0, 2.7, 0, torre);
  malha(new T.CylinderGeometry(.92, .8, .46, 8), M.vidro, 0, 3.1, 0, torre);
  malha(new T.CylinderGeometry(.6, .98, .22, 8), M.parede, 0, 3.44, 0, torre);
  const radar = new T.Group(); radar.position.y = 3.6; torre.add(radar);
  bloco(M.parede, 0, 0, 0, .08, .4, .08, radar); bloco(M.falta, 0, .36, 0, 1, .26, .07, radar);
  const aneis = [0, 1, 2].map(i => { const m = new T.Mesh(new T.RingGeometry(.965, 1, 72), M.anel.clone()); m.rotation.x = -Math.PI / 2; m.position.set(-3.2, .045 + i * .002, -2.7); m.userData.f = i / 3; cena.add(m); return m; });

  /* centros de distribuição */
  const caixas = new T.InstancedMesh(new T.BoxGeometry(.235, .2, .235), new T.MeshLambertMaterial(), CAP * 4); caixas.castShadow = caixas.receiveShadow = true; caixas.frustumCulled = false;
  caixas.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP * 12).fill(1), 3); cena.add(caixas);
  const alvos = [];
  CDS.forEach((c, i) => {
    const f = i < 2 ? 1 : -1; // galpão atrás do pátio, visto da estrada
    bloco(M.laje, c.x, 0, c.z, 2.5, .05, 2.3);
    if (i < 2) { bloco(M.parede, c.x - .86, .05, c.z, .75, .95, 1.9); const t = malha(telhado(.85, .35, 2), M.teto, c.x - .86, 1, c.z); t.castShadow = true; for (let k = 0; k < 3; k++) bloco(M.vidro, c.x - .48, .05, c.z - .6 + k * .6, .02, .5, .34); }
    else { bloco(M.parede, c.x, .05, c.z - .72, 2.3, .95, .75); const t = malha(telhado(.85, .35, 2.4), M.teto, c.x, 1, c.z - .72); t.rotation.y = Math.PI / 2; for (let k = 0; k < 4; k++) bloco(M.vidro, c.x - .81 + k * .54, .05, c.z - .34, .34, .5, .02); }
    alvos.push({ nome: c.nome, v: new T.Vector3(c.x, 1.75, c.z) });
  });
  const posCaixa = (i, n) => { const c = CDS[i], alt = Math.floor(n / 24), q = n % 24;
    return i < 2 ? [c.x - .22 + (q % 4) * .3 + .1, .15 + alt * .205, c.z - .8 + Math.floor(q / 4) * .31] : [c.x - .9 + (q % 6) * .36, .15 + alt * .205, c.z - .02 + Math.floor(q / 6) * .3]; };

  /* lojas e entregas */
  const tetos = LOJAS.map(([x, z]) => { bloco(M.parede, x, 0, z, .62, .42, .56); bloco(M.vidro, x, 0, z + .285, .34, .26, .02); const m = new T.MeshLambertMaterial(); bloco(m, x, .42, z + .06, .74, .1, .72); return m; });
  const pac = new T.InstancedMesh(new T.BoxGeometry(.17, .17, .17), M.caixa, 24); pac.castShadow = true; pac.frustumCulled = false; cena.add(pac);
  const arv = new T.ConeGeometry(.26, .8, 7), PL = [[-5, -3.8], [-1.7, -2.2], [-1.2, 1.4], [-.4, 1.7], [4, 1.5], [4.6, 1.9], [3.4, -2.3], [3.8, -3], [3.1, -3.4], [7.6, .9], [8.2, .4], [-5.6, 3.2], [3.9, 6.2], [-6, 5], [-6.6, 4.4], [8, 3.2], [7.3, 3.8]];
  for (const [x, z] of PL) { const h = .8 + Math.abs(Math.sin(x * 9 + z)) * .6, m = malha(arv, M.planta, x, .4 * h, z); m.scale.setScalar(h); }

  /* caminhões */
  const frota = [...Array(26)].map(() => { const g = new T.Group(); bloco(M.parede, -.13, .1, 0, .72, .34, .32, g); bloco(M.teto, .36, .1, 0, .22, .27, .3, g); bloco(M.vidro, .474, .22, 0, .01, .1, .24, g); bloco(M.via, 0, .05, 0, .8, .07, .26, g);
    const luzes = bloco(M.luz, .475, .12, 0, .012, .05, .26, g); luzes.castShadow = false;
    const feixe = new T.Mesh(new T.PlaneGeometry(1, .5), new T.MeshBasicMaterial({ transparent: true, opacity: .32, depthWrite: false, color: '#FFF0A0' })); feixe.rotation.x = -Math.PI / 2; feixe.position.set(.95, .05, 0); g.add(feixe); g.userData.feixe = feixe;
    g.visible = false; cena.add(g); return g; });
  function noCaminho(via, u, g) { for (let k = 1; k < via.length; k++) { const [ax, az] = via[k - 1], [bx, bz] = via[k], l = Math.hypot(bx - ax, bz - az); if (u <= l || k === via.length - 1) { const p = Math.min(1, u / l), dx = (bx - ax) / l, dz = (bz - az) / l; g.position.set(ax + (bx - ax) * p - dz * .14, .03, az + (bz - az) * p + dx * .14); return Math.atan2(-dz, dx); } u -= l; } }

  /* cores */
  let P, corCaixa = new T.Color(), corFalta = new T.Color(), corTeto = new T.Color();
  function pintar(t) { P = PAL[t] || PAL.claro; for (const k of ['via', 'risco', 'parede', 'teto', 'falta', 'planta', 'laje', 'caixa', 'vidro']) M[k].color.set(P[k]);
    M.vidro.emissive.set(P.brilho ? '#C9A640' : '#000000'); M.luz.color.set(P.luz); hemi.color.set(P.ceu); hemi.groundColor.set(P.solo); hemi.intensity = P.amb; sol.intensity = P.sol; sol.color.set(P.brilho ? '#FFF6E0' : '#FFFFFF');
    piso.material.color.set(P.brilho ? '#050A50' : '#7A4B00'); piso.material.opacity = P.sombra; for (const a of aneis) a.material.color.set(P.brilho ? '#FFD02E' : '#1F35FF');
    for (const g of frota) g.userData.feixe.visible = !!P.brilho; corCaixa.set(P.caixa); corFalta.set(P.falta); corTeto.set(P.teto); }
  pintar(tema);

  /* câmera */
  let W = 1, H = 1, parada = 0, par = [0, 0], mir = [0, 0]; const olho = new T.Vector3(), v = new T.Vector3();
  function medir() { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; r.setPixelRatio(Math.min(devicePixelRatio, W < 800 ? 1.75 : 2)); r.setSize(W, H, false); }
  function mirar() {
    const i = Math.min(PARADAS.length - 1, Math.floor(parada)), j = Math.min(PARADAS.length - 1, i + 1), f0 = parada - i, f = f0 * f0 * (3 - 2 * f0), A = PARADAS[i], B = PARADAS[j], m = k => A[k] + (B[k] - A[k]) * f;
    const pe = W < 900, asp = W / H, perto = Math.min(1, parada);
    let d = m('d') * (pe ? Math.max(1, 1 + (1 - asp) * (1.6 - perto)) : Math.max(1, 1.75 / asp)), a = m('a') + par[0] * .1, e = m('e') + par[1] * .05 + (pe ? .12 : 0);
    const t = [0, 1, 2].map(k => A.p[k] + (B.p[k] - A.p[k]) * f);
    cam.position.set(t[0] + Math.sin(a) * Math.cos(e) * d, t[1] + Math.sin(e) * d, t[2] + Math.cos(a) * Math.cos(e) * d); olho.set(...t); cam.lookAt(olho);
    cam.aspect = asp; if (pe) cam.setViewOffset(W, H, (1 - perto) * W * .02, H * (perto * .2 - (1 - perto) * (H < 640 ? .09 : .05)), W, H); else cam.setViewOffset(W, H, -W * (.165 + perto * .035), H * .03 * (1 - perto), W, H);
    cam.updateProjectionMatrix();
  }

  const sim = criarSim(); for (let i = 0; i < 9; i++) { sim.virarDia(); sim.andar(DIA); }
  const mostra = sim.cds.map(c => c.estoque);
  let tDia = 0, tempo = 0, parado = false, visivel = true, ult = 0, pend = true;
  const Z = new T.Matrix4().makeScale(0, 0, 0);
  function quadro(dt) {
    tempo += dt; if (!parado) { sim.andar(dt); tDia += dt; if (tDia >= DIA) { tDia -= DIA; sim.virarDia(); aoMudar(sim); } }
    let k = 0; const dirK = 1 - Math.exp(-dt * 12);
    for (const g of frota) { const c = sim.cargas[k++]; if (!c || c.u < 0) { g.visible = false; g.userData.c = null; continue; } g.visible = true; const cd = sim.cds[c.i], ang = noCaminho(cd.via, c.u, g); if (g.userData.c !== c) { g.userData.c = c; g.rotation.y = ang; } let df = ang - g.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); g.rotation.y += df * dirK; g.scale.setScalar(Math.min(1, c.u / .5 + .01, (cd.comp - c.u) / .4 + .01)); }
    sim.cds.forEach((c, i) => { mostra[i] += (c.estoque - mostra[i]) * Math.min(1, dt * 6); const baixo = c.estoque < c.dem * 1.6;
      for (let n = 0; n < CAP; n++) { const id = i * CAP + n, s = Math.min(1, Math.max(0, mostra[i] - n)); if (s <= 0) { caixas.setMatrixAt(id, Z); continue; } const p = posCaixa(i, n); o.position.set(p[0], p[1] + (1 - s) * .5, p[2]); o.scale.setScalar(s); o.rotation.set(0, 0, 0); o.updateMatrix(); caixas.setMatrixAt(id, o.matrix); caixas.setColorAt(id, baixo ? corFalta : corCaixa); }
      for (let q = 0; q < 3; q++) tetos[i * 3 + q].color.lerp(c.faltou > q * c.dem / 3 ? corFalta : corTeto, Math.min(1, dt * 5)); });
    caixas.instanceMatrix.needsUpdate = caixas.instanceColor.needsUpdate = true;
    for (let n = 0; n < 24; n++) { const l = n % 12, c = sim.cds[Math.floor(l / 3)], u = ((tempo / DIA * .5 + n * .37) % 1), [x, z] = LOJAS[l]; if (c.estoque < 1 || parado) { pac.setMatrixAt(n, Z); continue; } o.position.set(c.x + (x - c.x) * u, .5 + Math.sin(u * Math.PI) * 1.1, c.z + (z - c.z) * u); o.rotation.set(u * 5, u * 3, 0); o.scale.setScalar(Math.min(1, u * 8, (1 - u) * 8)); o.updateMatrix(); pac.setMatrixAt(n, o.matrix); }
    pac.instanceMatrix.needsUpdate = true;
    for (const m of fumaca) { const f = (m.userData.f + tempo * .13) % 1; m.position.y = 2.75 + f * 1.7; m.position.x = -7.45 - f * .7; m.scale.setScalar(Math.sin(f * Math.PI) * (.6 + f)); }
    for (const a of aneis) { const f = (a.userData.f + tempo * .16) % 1; a.scale.setScalar(1 + f * 9); a.material.opacity = sim.plano ? (1 - f) * .75 : 0; }
    if (sim.plano) radar.rotation.y += dt * 1.3;
    par[0] += (mir[0] - par[0]) * Math.min(1, dt * 3); par[1] += (mir[1] - par[1]) * Math.min(1, dt * 3);
    mirar(); r.render(cena, cam);
    alvos.forEach((a, i) => { v.copy(a.v).project(cam); rotulos[i].style.transform = `translate(${Math.min(W - largR[i] / 2 - 8, Math.max(largR[i] / 2 + 8, (v.x + 1) / 2 * W)).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%,-100%)`; });
  }
  function laco(t) { requestAnimationFrame(laco); const dt = Math.min(.05, (t - ult) / 1000 || 0); ult = t; if (!visivel || document.hidden) return; if (parado && !pend) return; pend = false; quadro(parado ? 0 : dt); }
  let largR = rotulos.map(() => 130); const medirR = () => { largR = rotulos.map(b => b.offsetWidth); };
  medir(); new ResizeObserver(() => { medir(); medirR(); pend = true; }).observe(canvas);
  new IntersectionObserver(e => { visivel = e[0].isIntersecting; }).observe(canvas);
  if (matchMedia('(pointer:fine)').matches) addEventListener('pointermove', e => { mir = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
  aoMudar(sim); medirR(); quadro(.016); requestAnimationFrame(laco);
  return { sim, pintar: t => { pintar(t); pend = true; }, irPara: p => { if (p !== parada) { parada = p; pend = true; } }, pausar: s => { parado = s; pend = true; },
    plano: s => { sim.plano = s; if (parado) for (let i = 0; i < 18; i++) { sim.virarDia(); sim.andar(DIA); } aoMudar(sim); mostra.forEach((_, i) => { if (parado) mostra[i] = sim.cds[i].estoque; }); pend = true; },
    pico: i => { sim.cds[i].pico = 9; if (parado) for (let k = 0; k < 4; k++) { sim.virarDia(); sim.andar(DIA); } aoMudar(sim); pend = true; } };
}
