(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  let rede = null;

  /* Tema claro e escuro */
  const raiz = document.documentElement;
  const textoTema = $('#tema-texto');
  const pintarTema = () => { textoTema.textContent = raiz.dataset.tema === 'escuro' ? 'Modo claro' : 'Modo escuro'; };
  $('#tema').addEventListener('click', () => {
    raiz.dataset.tema = raiz.dataset.tema === 'escuro' ? 'claro' : 'escuro';
    try { localStorage.setItem('tema', raiz.dataset.tema); } catch (e) {}
    pintarTema();
    if (rede) rede.pintar(raiz.dataset.tema);
  });
  pintarTema();

  /* Menu no celular */
  const menu = $('#menu'), nav = $('#nav');
  const abrirMenu = (sim) => { nav.classList.toggle('aberto', sim); menu.setAttribute('aria-expanded', String(sim)); menu.textContent = sim ? 'Fechar' : 'Menu'; };
  menu.addEventListener('click', () => abrirMenu(!nav.classList.contains('aberto')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) abrirMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('aberto')) { abrirMenu(false); menu.focus(); } });

  /* Galerias e imagem ampliada */
  $$('.visor').forEach((gal) => {
    const img = $('.tela img', gal), abas = $$('.abas button', gal);
    if (!img) return;
    abas.forEach((b) => b.addEventListener('click', () => {
      abas.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      img.src = b.dataset.img; img.alt = b.dataset.alt;
    }));
  });
  const ampliada = $('#ampliada'), grande = $('img', ampliada);
  $$('.tela').forEach((t) => t.addEventListener('click', () => {
    const i = $('img', t);
    grande.src = i.src; grande.alt = i.alt;
    ampliada.showModal();
    const q = $('.quadro', ampliada);
    q.scrollTo(0, 0);
  }));
  $('#fechar').addEventListener('click', () => ampliada.close());
  ampliada.addEventListener('click', (e) => { if (e.target === ampliada) ampliada.close(); });

  /* Projetos: lista de abas com setas do teclado */
  const abasP = $$('.lista [role=tab]');
  const abrirProjeto = (b, foco) => {
    abasP.forEach((o) => { const s = o === b; o.setAttribute('aria-selected', String(s)); o.tabIndex = s ? 0 : -1; $('#' + o.getAttribute('aria-controls')).hidden = !s; });
    if (foco) b.focus({ preventScroll: true });
    const l = b.parentElement;
    if (l.scrollWidth > l.clientWidth) l.scrollTo({ left: b.offsetLeft - l.offsetLeft - 20, behavior: 'smooth' });
  };
  abasP.forEach((b, i) => {
    b.addEventListener('click', () => abrirProjeto(b));
    b.addEventListener('keydown', (e) => {
      const n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: abasP.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); abrirProjeto(abasP[(n + abasP.length) % abasP.length], true);
    });
  });
  abrirProjeto(abasP[0]);

  /* Linha do tempo: a marca de hoje e o emprego atual acompanham a data */
  const agora = new Date(), hoje = Math.min(100, ((agora.getFullYear() - 2021) * 12 + agora.getMonth() + agora.getDate() / 31) / 108 * 100);
  $('.trajeto').style.setProperty('--hoje', hoje + '%'); $('#hoje').style.left = hoje + '%';
  const atual = $('.atual .trilho i'); atual.style.width = (hoje - parseFloat(atual.style.left)) + '%';

  /* Maquete 3D: carrega depois do texto */
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rots = $$('.rot'), nivel = $('#nivel'), frase = $('#mesa-t'), plano = $('#plano'), pausa = $('#pausa');
  const dias = (n) => n <= 0 ? 'sem estoque' : n + (n === 1 ? ' dia' : ' dias') + ' de estoque';
  let estado = 'inicio', desde = 0;
  const dizer = (e, t) => { if (estado !== e) { estado = e; frase.textContent = t; } };
  function aoMudar(sim) {
    const s = Math.round(sim.servico() * 100);
    nivel.textContent = s + '%'; nivel.parentElement.classList.toggle('ruim', s < 95);
    sim.cds.forEach((c, i) => { rots[i].classList.toggle('falta', c.estoque < c.dem * 1.6); rots[i].lastChild.textContent = dias(Math.floor(c.estoque / c.dem)); });
    if (estado === 'inicio') return;
    if (!sim.plano && s < 85) dizer('caiu', 'Faltou produto onde vende mais e sobrou onde vende menos. Ligue o planejamento para recuperar.');
    if (sim.plano && s >= 97 && (estado === 'voltando' || (estado === 'pico' && sim.dia - desde > 9))) dizer('bom', 'Rede estável. Cada centro recebe o que vende, no tempo certo.');
  }
  function ligarRede() {
    let r;
    try { r = window.Rede.criarRede($('#rede'), { tema: raiz.dataset.tema, rotulos: rots, aoMudar }); }
    catch (e) { raiz.classList.add('sem-3d'); return; }
    rede = r;
    const pausar = (sim) => { r.pausar(sim); pausa.setAttribute('aria-pressed', String(sim)); pausa.textContent = sim ? 'Continuar' : 'Pausar'; };
    if (reduz) pausar(true);
    pausa.addEventListener('click', () => pausar(pausa.getAttribute('aria-pressed') !== 'true'));
    plano.addEventListener('click', () => {
      const s = plano.getAttribute('aria-checked') !== 'true';
      plano.setAttribute('aria-checked', String(s));
      dizer(s ? 'voltando' : 'desligou', s ? 'Planejamento ligado. Os caminhões voltam a ir para onde falta.' : 'Agora a fábrica repete sempre a mesma carga, sem olhar a venda. Espere alguns segundos.');
      r.plano(s);
    });
    const pico = (i) => { desde = r.sim.dia; estado = ''; dizer('pico', 'Pico de vendas no ' + r.sim.cds[i].nome + (plano.getAttribute('aria-checked') === 'true' ? '. O planejamento já está mandando mais caminhões.' : '. Sem planejamento, ninguém reage.')); r.pico(i); };
    let vez = 0; $('#pico').addEventListener('click', () => pico([1, 3, 0, 2][vez++ % 4]));
    rots.forEach((b, i) => { b.setAttribute('title', 'Criar pico de vendas aqui'); b.addEventListener('click', () => pico(i)); });
    const etapas = $$('.etapa'), caixa = $('#rotulos'), estreito = matchMedia('(max-width:899px)');
    const rolar = () => {
      const h = innerHeight; let p = 0;
      if (estreito.matches) { r.irPara(0); caixa.classList.remove('some'); return; } // no celular a maquete fica parada, acima dos controles
      etapas.forEach((e, i) => { const t = e.getBoundingClientRect().top; if (t < h) p = Math.max(p, i + Math.min(1, (h - t) / (h * .85))); });
      r.irPara(Math.min(3, p)); caixa.classList.toggle('some', p > .25);
    };
    addEventListener('scroll', rolar, { passive: true }); addEventListener('resize', rolar); rolar();
  }
  const js = document.createElement('script'); js.src = 'js/rede.js?v=2'; js.onload = ligarRede; js.onerror = () => raiz.classList.add('sem-3d'); document.body.append(js);

  /* Copiar e-mail */
  $('#copiar').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText('contato@meeddata.com.br'); b.textContent = 'E-mail copiado'; }
    catch (err) { b.textContent = 'contato@meeddata.com.br'; }
    setTimeout(() => { b.textContent = 'Copiar e-mail'; }, 3000);
  });
})();
