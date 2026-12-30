/* Contador de visitantes sem servidor próprio.
   Totais: abacus.jasoncameron.dev | Estado ou país pelo IP: ipwho.is
   Para não contar as suas visitas, abra uma vez: https://douglasslmota.github.io/?dono=1 */
(function () {
  'use strict';
  const SITE = 'douglasslmota.github.io';
  const BASE = 'https://abacus.jasoncameron.dev';
  const ESPACO = 'douglasslmota-portfolio';
  const UF = { ac: 'Acre', al: 'Alagoas', ap: 'Amapá', am: 'Amazonas', ba: 'Bahia', ce: 'Ceará', df: 'Distrito Federal', es: 'Espírito Santo', go: 'Goiás', ma: 'Maranhão', mt: 'Mato Grosso', ms: 'Mato Grosso do Sul', mg: 'Minas Gerais', pa: 'Pará', pb: 'Paraíba', pr: 'Paraná', pe: 'Pernambuco', pi: 'Piauí', rj: 'Rio de Janeiro', rn: 'Rio Grande do Norte', rs: 'Rio Grande do Sul', ro: 'Rondônia', rr: 'Roraima', sc: 'Santa Catarina', sp: 'São Paulo', se: 'Sergipe', to: 'Tocantins' };
  const PAIS = { us: 'Estados Unidos', pt: 'Portugal', ar: 'Argentina', py: 'Paraguai', uy: 'Uruguai', cl: 'Chile', co: 'Colômbia', mx: 'México', ca: 'Canadá', gb: 'Reino Unido', ie: 'Irlanda', es: 'Espanha', fr: 'França', de: 'Alemanha', it: 'Itália', nl: 'Países Baixos', in: 'Índia', jp: 'Japão' };
  const LUGARES = [
    ...Object.entries(UF).map(([k, nome]) => ['br-' + k, nome]),
    ['br-outro', 'Brasil, sem estado'],
    ...Object.entries(PAIS).map(([k, nome]) => ['pais-' + k, nome]),
    ['pais-outro', 'Outros países'], ['sem-origem', 'Não identificado'],
  ];
  // A seção só aparece com MINIMO visitantes. Para ver antes: ?contador=1
  const MINIMO = 50;
  const $ = (s) => document.querySelector(s);
  const nf = new Intl.NumberFormat('pt-BR');
  const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  async function chamar(acao, chave) {
    const r = await fetch(`${BASE}/${acao}/${ESPACO}/${chave}`, { signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return 0;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.json()).value;
  }

  async function origem() {
    try {
      const r = await fetch('https://ipwho.is/?fields=success,country_code,region_code', { signal: AbortSignal.timeout(6000) });
      const d = await r.json();
      if (!d.success) return 'sem-origem';
      const pais = String(d.country_code).toLowerCase(), uf = String(d.region_code).toLowerCase();
      if (pais === 'br') return UF[uf] ? 'br-' + uf : 'br-outro';
      return PAIS[pais] ? 'pais-' + pais : 'pais-outro';
    } catch (e) { return 'sem-origem'; }
  }

  function podeContar() {
    if (new URLSearchParams(location.search).get('dono') === '1') gravar('visita', 'nao-contar');
    return location.hostname === SITE && !navigator.globalPrivacyControl && !navigator.webdriver && !ler('visita');
  }

  async function contar() {
    if (!podeContar()) return false;
    // Sem armazenamento local não dá para evitar contagem repetida.
    if (!gravar('visita', 'contada')) return false;
    try {
      const lugar = await origem();
      await chamar('hit', 'total');
      await chamar('hit', lugar);
    } catch (e) { /* o site funciona sem o contador */ }
    return true;
  }

  function mostrar(totais) {
    const itens = LUGARES.map(([k, nome]) => [nome, totais[k] || 0]).filter((i) => i[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const maior = itens.length ? itens[0][1] : 1;
    $('#vis-lista').replaceChildren(...itens.map(([nome, n]) => {
      const li = document.createElement('li'), a = document.createElement('span'), t = document.createElement('span'), b = document.createElement('div'), c = document.createElement('span');
      a.textContent = nome; b.className = 'barra'; b.style.width = (100 * n / maior) + '%'; c.className = 'num'; c.textContent = nf.format(n);
      t.append(b); li.append(a, t, c);
      return li;
    }));
    $('#vis-estado').textContent = itens.length ? '' : 'Nenhuma origem registrada ainda.';
  }

  // O serviço aceita cerca de 30 consultas a cada 10 segundos: leitura em dois
  // grupos, do lugar mais provável ao menos provável, com pausa entre eles.
  const PRIMEIROS = ['br-sp', 'br-rj', 'br-mg', 'br-pr', 'br-sc', 'br-rs', 'br-ba', 'br-df', 'br-go', 'br-pe', 'br-ce', 'br-es', 'br-pa', 'br-am', 'br-mt', 'br-ms', 'br-outro', 'sem-origem', 'pais-us', 'pais-pt', 'pais-outro', 'pais-py', 'pais-ar', 'pais-gb'];
  const PAUSA = 10500, VALIDADE = 10 * 60 * 1000;

  async function lerChaves(chaves, totais) {
    const faltam = [];
    await Promise.all(chaves.map(async (k) => {
      try { totais[k] = await chamar('get', k); } catch (e) { faltam.push(k); }
    }));
    return faltam;
  }

  const forcar = new URLSearchParams(location.search).get('contador') === '1';
  const revelar = (total) => { const v = forcar || total >= MINIMO; $('#visitas').hidden = !v; return v; };

  function mostrarTotal(total) {
    $('#vis-total').textContent = nf.format(total);
    $('#vis-rotulo').textContent = total === 1 ? 'visitante' : 'visitantes';
  }

  async function carregar(contouAgora) {
    let cache = null;
    try { cache = JSON.parse(ler('visitas-cache')); } catch (e) {}
    if (cache && !contouAgora && Date.now() - cache.em < VALIDADE) {
      if (revelar(cache.total)) { mostrarTotal(cache.total); mostrar(cache.totais); }
      return;
    }
    let total;
    try {
      total = await chamar('get', 'total');
      if (!revelar(total)) return;
      mostrarTotal(total);
    } catch (e) {
      if (!forcar) return;
      $('#visitas').hidden = false;
      $('#vis-total').textContent = '–';
      $('#vis-estado').textContent = 'O contador está fora do ar. Tente de novo mais tarde.';
      return;
    }
    const totais = {};
    const completo = () => Object.values(totais).reduce((x, y) => x + y, 0) >= total;
    let fila = [...PRIMEIROS, ...LUGARES.map((l) => l[0]).filter((k) => !PRIMEIROS.includes(k))];
    for (let rodada = 0; rodada < 4 && fila.length && !completo(); rodada++) {
      if (rodada) await espera(PAUSA);
      const faltam = await lerChaves(fila.slice(0, 24), totais);
      fila = [...faltam, ...fila.slice(24)];
      mostrar(totais);
      if (fila.length && !completo()) $('#vis-estado').textContent = 'Buscando mais origens…';
    }
    if (completo() || !fila.length) {
      $('#vis-estado').textContent = total ? '' : 'Nenhuma origem registrada ainda.';
      gravar('visitas-cache', JSON.stringify({ em: Date.now(), total, totais }));
    } else {
      $('#vis-estado').textContent = 'Algumas origens não carregaram. Recarregue a página em alguns segundos.';
    }
  }

  const sair = $('#vis-sair');
  if (ler('visita') === 'nao-contar') sair.textContent = 'Você não é contado';
  sair.addEventListener('click', () => {
    gravar('visita', 'nao-contar');
    sair.textContent = 'Certo, próximas visitas não contam';
  });

  const contagem = contar();
  const obs = new IntersectionObserver((e) => {
    if (e.some((i) => i.isIntersecting)) { obs.disconnect(); contagem.then(carregar); }
  }, { rootMargin: '600px' });
  obs.observe($('.contato'));
})();
