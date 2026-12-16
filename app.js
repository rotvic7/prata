'use strict';
/* app.js: navegação, ações e início. Último a carregar. */

// usa: o mês do topo vale para a tela; corte: aceita o botão Até hoje / Mês inteiro.
const VIEWS = {
  visao: { nome: 'Mês', titulo: 'Visão do mês', icone: 'home', usa: true, corte: true, tela: viewVisao },
  transacoes: { nome: 'Lançamentos', titulo: 'Lançamentos', icone: 'swap', usa: true, corte: true, tela: viewTransacoes },
  extrato: { nome: 'Extrato', titulo: 'Extrato do banco', icone: 'down', tela: viewExtrato },
  compras: { nome: 'Mercado e iFood', titulo: 'Mercado e iFood', icone: 'cart', usa: true, corte: true, tela: viewCompras },
  recorrencias: { nome: 'Contas fixas', titulo: 'Contas fixas e parcelas', icone: 'repeat', usa: true, tela: viewRecorrencias },
  fluxo: { nome: 'Fluxo', titulo: 'Fluxo de caixa', icone: 'trend', usa: true, corte: true, tela: viewFluxo },
  categorias: { nome: 'Categorias', titulo: 'Categorias e limites', icone: 'tag', usa: true, corte: true, tela: viewCategorias },
  metas: { nome: 'Metas', titulo: 'Metas e patrimônio', icone: 'star', tela: viewMetas },
  projecao: { nome: 'Projeção', titulo: 'Próximos 12 meses', icone: 'plane', tela: viewProjecao },
  anuncios: { nome: 'Anúncios', titulo: 'Anúncios e negócio', icone: 'megaphone', usa: true, corte: true, tela: viewAnuncios }
};
const route = () => { const r = location.hash.slice(1); return VIEWS[r] ? r : 'visao'; };
const navSvg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const linkNav = (k, n) => `<a href="#${k}" data-view="${k}">${navSvg(VIEWS[k].icone)}<span>${VIEWS[k].nome}</span>${k === 'extrato' && n ? `<b class="conta-n" aria-label="${n} a revisar">${n}</b>` : ''}</a>`;

function pintarNav() {
  const n = S.transactions.filter(t => t.review).length, r = route();
  $('#nav').innerHTML = Object.keys(VIEWS).map(k => linkNav(k, n)).join('');
  $('#barra-cel').innerHTML = `${linkNav('visao')}${linkNav('transacoes')}<button type="button" class="mais-btn" data-act="add" aria-label="Novo lançamento">${navSvg('plus')}</button>${linkNav('metas')}<button type="button" data-act="menu" class="${['visao', 'transacoes', 'metas'].includes(r) ? '' : 'on'}">${navSvg('menu')}<span>Mais</span>${n ? `<b class="conta-n">${n}</b>` : ''}</button>`;
  $$('[data-view]').forEach(a => { if (a.dataset.view === r) a.setAttribute('aria-current', 'page'); });
}
// Explica o app na primeira tela; nas outras, só lembra que os dados são inventados.
function pintarDemo(r) {
  const el = $('#demo'); el.hidden = !ui.demo;
  if (!ui.demo) return;
  const entrar = cls => botao('Entrar com o Google', 'entrar-google', {}, cls);
  if (ui.demo === 'conta') {
    el.className = 'faixa-demo conta';
    el.innerHTML = `<p><b>Exemplo com dados inventados.</b> Sua conta ainda está vazia.</p><div class="linha-btn">${botao('Trazer meu extrato', 'demo-comecar', {}, 'peq')}${botao('Registrar um gasto', 'add', {}, 'peq claro')}</div>`;
    return;
  }
  el.className = r === 'visao' ? 'apres' : 'faixa-demo';
  el.innerHTML = r === 'visao' ? `<div class="apres-txt"><div><p class="apres-marca">Prata, controle de gastos</p>
      <h2>Saiba quanto você pode gastar hoje</h2>
      <p>Traga o extrato do banco. O Prata separa os gastos, mostra as contas que ainda vencem e calcula quanto cabe por dia.</p>
      ${ui.aviso ? `<p class="erro" role="alert">${esc(ui.aviso)}</p>` : ''}</div>
      <div><div class="linha-btn">${entrar('')}${botao('Testar com um extrato', 'demo-extrato', {}, 'claro')}</div>
      <p class="nota">Gratuito. Seus dados ficam no seu Google Drive. <a href="privacidade.html">Privacidade</a></p></div></div>
    <p class="apres-ex"><b>Abaixo é um exemplo.</b> A pessoa e os valores são inventados. Pode mexer em tudo, nada é salvo.</p>`
    : `<p><b>Exemplo com dados inventados.</b> Nada é salvo.</p>${entrar('peq')}`;
}
function render() {
  if (ui.acesso) return telaAcesso();
  const r = route(), v = VIEWS[r];
  pintarDemo(r);
  document.body.classList.toggle('oculto', !!S.settings.hide);
  $('#btn-privacy').setAttribute('aria-pressed', !!S.settings.hide);
  $('#btn-privacy').setAttribute('aria-label', S.settings.hide ? 'Mostrar valores' : 'Ocultar valores');
  document.title = `${v.titulo} · Prata`;
  $('#view-title').textContent = v.titulo;
  $('#month-pill').hidden = !v.usa;
  $('#month-label').textContent = monthName(ui.month);
  $('#base-seg').hidden = !(v.corte && ui.month === curMonth());
  $$('#base-seg button').forEach(b => { const on = b.dataset.v === ui.base; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  pintarNav();
  $('#view').innerHTML = v.tela();
  paintSync();
}
// As dicas do cartão preto trocam sozinhas, menos com o ponteiro ou o foco nelas e para quem pediu menos movimento.
function proximaDica() {
  const pe = $('.heroi-pe'); if (!pe) return;
  const frases = $$('.dicas > span', pe), pontos = $$('.pontos i', pe);
  ui.dica = ((ui.dica || 0) + 1) % frases.length;
  for (const l of [frases, pontos]) l.forEach((x, i) => x.classList.toggle('on', i === ui.dica));
}
setInterval(() => { if (!document.hidden && $('#modal')?.hidden !== false && !$('.heroi-pe:is(:hover, :focus-visible)') && !matchMedia('(prefers-reduced-motion: reduce)').matches) proximaDica(); }, 8000);
function irMes(m) { ui.month = m; for (const k of ['dia', 'de', 'ate']) delete ui.tx[k]; render(); }
function irPara(v) { closeModal(); if (route() === v) { render(); window.scrollTo(0, 0); } else location.hash = v; }

let toastTimer;
function toast(msg, acao, fn) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${acao ? `<button type="button">${esc(acao)}</button>` : ''}`;
  if (acao) $('button', t).onclick = () => { t.hidden = true; fn(); };
  t.hidden = false; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, acao ? 7000 : 3600);
}

const achar = (lista, id) => S[lista].find(x => x.id === id);
function moverLote(l, muda, msg) {
  const antes = l.map(t => [t.id, { cat: t.cat, plataforma: t.plataforma }]);
  l.forEach(muda); commit();
  toast(msg, 'Desfazer', () => { for (const [id, a] of antes) { const t = achar('transactions', id); if (t) { t.cat = a.cat; if (a.plataforma) t.plataforma = a.plataforma; else delete t.plataforma; } } commit('Desfeito.'); });
}

const ACTIONS = {
  // Contas fixas mostra o mês inteiro; a lista aberta por ela também.
  ver(d) { const f = JSON.parse(d.f); if (route() === 'recorrencias') ui.base = 'mes'; if (f.m) ui.month = f.m; delete f.m; ui.tx = f; ui.txModo = 'lista'; ui.txMax = 0; irPara('transacoes'); },
  tab(d) { ui.tabs[d.scope] = d.scope === 'fluxo' ? Number(d.tab) : d.tab; render(); $(`[data-scope="${d.scope}"][data-tab="${d.tab}"]`)?.focus({ preventScroll: true }); },
  dica: proximaDica,
  add() { rapido(); },
  menu() { openModal('Mais', `<nav class="nav folha">${Object.keys(VIEWS).filter(k => !['visao', 'transacoes', 'metas'].includes(k)).map(k => linkNav(k, S.transactions.filter(t => t.review).length)).join('')}<button type="button" data-act="settings">${navSvg('dots')}<span>Ajustes</span></button></nav>`); },
  settings: settingsForm, 'saldo-form': saldoForm, 'saldo-ver': saldoVer,
  'avisos-todos'() { ui.todosAvisos = true; render(); },
  'aviso-fechar'(d) { S.settings.avisosFechados = [...(S.settings.avisosFechados || []), d.k].slice(-100); commit(); },
  'aumento-ok'(d) { const r = achar('recurrences', d.id); if (r) { Extrato.mudarValor(S, r, Number(d.v), d.m, uid); commit(`${r.name} atualizada. Os meses antigos ficam com o valor antigo.`); } },
  'rep-ok'(d) {
    const r = Extrato.repetidas(S, todayISO()).find(x => x.chave === d.k); if (!r) return;
    const ts = S.transactions.filter(t => r.ids.includes(t.id)), id = uid('rec');
    S.recurrences.push({ id, name: r.nome, amount: r.valor, day: r.day, cat: r.cat, kind: 'saida', start: ts.map(t => mkOf(t.date)).sort()[0], end: null, active: true });
    ts.forEach(t => { t.recId = id; t.recMonth = mkOf(t.date); });
    commit(`${r.nome} virou conta fixa.`);
  },
  'rep-nao'(d) { S.settings.naoRecorrente = [...(S.settings.naoRecorrente || []), d.k]; commit('Não aviso mais sobre esta.'); },
  'tx-open'(d) { openTx(d.id); },
  'tx-tirar'(d) { delete ui.tx[d.k]; if (d.k === 'de') delete ui.tx.ate; render(); },
  'tx-mais'() { ui.txMax = (ui.txMax || 200) + 200; render(); },
  'tx-modo'(d) { ui.txModo = d.v; if (d.v === 'calendario') for (const k of ['dia', 'de', 'ate']) delete ui.tx[k]; render(); },
  'tx-dia'(d) { ui.tx.dia = d.d; render(); window.scrollTo(0, 0); },
  'cat-edit'(d) { catForm(cat(d.id)); }, 'cat-new'() { catForm(); },
  'ifood-mover'() { const l = antigosIfood(); moverLote(l, t => { t.cat = 'ifood'; }, `${l.length} foram para iFood.`); },
  'ads-mover'() {
    const id = t => Extrato.identificar({ desc: t.bank?.desc || t.desc, date: t.date, cents: -1 }, { categories: S.categories });
    const l = S.transactions.filter(t => t.cat === 'trabalho' && id(t).cat === 'anuncios');
    moverLote(l, t => { const p = id(t).plataforma; t.cat = 'anuncios'; if (p) t.plataforma = p; }, `${l.length} foram para Anúncios.`);
  },
  'ads-ret'(d) { retornoForm(d.id ? S.ads.retornos.find(r => r.id === d.id) : null); },
  'ads-verba'() { txForm(null, { cat: 'anuncios', desc: 'Anúncio' }); },
  'ads-proj': projetosForm,
  'proj-del'(d) {
    const p = S.ads.projetos.find(x => x.id === d.id);
    if (!confirm(`Excluir o projeto ${p.nome}? Verbas e retornos ficam sem projeto.`)) return;
    S.ads.projetos = S.ads.projetos.filter(x => x !== p);
    S.transactions.forEach(t => { if (t.projeto === d.id) delete t.projeto; }); S.ads.retornos.forEach(r => { if (r.projeto === d.id) r.projeto = ''; });
    commit(); projetosForm();
  },
  'rec-new'() { recForm(); }, 'rec-edit'(d) { recForm(achar('recurrences', d.id)); }, 'rec-pay'(d) { pagarRec(d.id); },
  'inst-new'() { instForm(); }, 'inst-edit'(d) { instForm(achar('installments', d.id)); },
  'fut-new'() { futForm(); }, 'fut-edit'(d) { futForm(achar('futureIncomes', d.id)); }, 'fut-receive'(d) { receberFut(d.id); },
  'cartao-form': cartaoForm,
  mes(d) { irMes(d.m); }, 'proj-mes'(d) { projMes(d.m); },
  'apr-del'(d) { delete S.learned[d.k]; commit('Esquecido. Os lançamentos já feitos ficam como estão.'); },
  'rule-del'(d) { S.rules = S.rules.filter(r => r.id !== d.id); commit('Regra removida.'); },
  'goal-new'() { goalForm(); }, 'goal-edit'(d) { goalForm(achar('goals', d.id)); }, 'goal-add'(d) { guardarMeta(d.id); },
  'goal-del'(d) {
    const g = achar('goals', d.id);
    if (d.volta) Metas.moveGoal(S, g.id, -g.saved, { date: todayISO(), id: uid('tx') });
    // O histórico fica como lançamento comum: sem a meta, não dá mais para desfazer por ela.
    S.goals = S.goals.filter(x => x.id !== g.id);
    closeModal(); commit('Meta excluída.');
  },
  'reserve-edit': reservaForm,
  'inv-new'() { invForm(); }, 'inv-edit'(d) { invForm(achar('investments', d.id)); },
  'wish-new'() { wishForm(); }, 'wish-edit'(d) { wishForm(achar('wishes', d.id)); },
  'modal-close': closeModal,
  export() { exportBackup(); }, 'import-backup': importBackup, 'import-old': importOldForm, copias, 'copia-usar'(d) { usarCopia(d.id); },
  rascunho(d) { const r = rascunhos()[d.i]; if (r) exportBackup(r.state); },
  rede: redeForm,
  async 'rede-ligar'(d) {
    if (d.v && !confirm('Liberar o app para aparelhos da sua rede Wi-Fi? Quem tiver o PIN vê e muda os dados.')) return;
    const r = await api('/api/rede', { ligar: !!d.v });
    if (!r.ok) return toast(r.error || 'Não consegui mudar.');
    setTimeout(redeForm, 500);
  },
  'entrar-google'() { Nuvem.entrar(); },
  'demo-extrato'() { if (ui.demo) { window.scrollTo(0, 0); abrirArquivo(new File([Demo.extrato(todayISO())], 'extrato-de-exemplo.csv')); } },
  'demo-comecar'() { sairDemo(); ui.tabs.extrato = 'importar'; irPara('extrato'); },
  'demo-ver'() { if (semDados()) { abrirDemo(true); render(); window.scrollTo(0, 0); } },
  'comecar-zero'() { comecar(); render(); save(); },
  recarregar() { location.reload(); },
  async sair() {
    if (!Nuvem.on) await api('/api/sair', {});
    else if (draft && !confirm('Há mudanças que ainda não subiram para o Drive. Sair mesmo assim e perder essas mudanças?')) return;
    else { draft = null; clearTimeout(saveTimer); syncing = true; Nuvem.sair(); }
    location.reload();
  },
  /* extrato */
  'imp-sair'() { ui.imp = null; render(); },
  'imp-gravar': gravarImp,
  'imp-aceita'(d) { const it = ui.imp.prev.itens[d.i]; escolherImp(d.i, it.cat); },
  'imp-del'(d) {
    const n = S.transactions.filter(t => t.importId === d.id).length;
    if (!confirm(`Desfazer este arquivo? ${plural(n, 'lançamento sai', 'lançamentos saem')} do app. O que você lançou à mão fica.`)) return;
    Extrato.desfazerImportacao(S, d.id); ui.imp = null; commit('Arquivo desfeito.');
  },
  'rev-cat'(d) { classificar(d.id, d.cat); },
  'rev-separar'(d) { ui.separar = d.id; render(); }
};
function escolherImp(i, c) {
  const it = ui.imp.prev.itens.find(x => String(x.i) === String(i)); if (!it || !c) return;
  ui.imp.esc[chaveIt(it)] = c; prepararImp(); render();
}

const CHANGE = [
  ['#tx-cat', el => { delete ui.tx.ignorados; delete ui.tx.cat; if (el.value === '_fora') ui.tx.ignorados = true; else if (el.value) ui.tx.cat = el.value; render(); }],
  ['[data-aprendido]', el => { S.learned[el.dataset.aprendido].cat = el.value; commit('Vale para os próximos extratos.'); }],
  ['[data-rule]', el => { achar('rules', el.dataset.rule).cat = el.value; commit('Regra atualizada.'); }],
  ['[data-projeto]', el => { const p = S.ads.projetos.find(x => x.id === el.dataset.projeto); if (el.value.trim()) { p.nome = el.value.trim(); commit('Projeto renomeado.'); } }],
  ['#imp-file', el => abrirArquivo(el.files[0])],
  ['#imp-cartao', el => { ui.imp.op.cartao = el.checked; delete ui.imp.op.inverter; prepararImp(); render(); }],
  ['#imp-inverter', el => { ui.imp.op.inverter = el.checked; prepararImp(); render(); }],
  ['#imp-conta', el => { ui.imp.op.conta = el.value.trim(); prepararImp(); }],
  ['#imp-saldo', el => { ui.imp.usarSaldo = el.checked; }],
  ['[data-imp-inc]', el => { ui.imp.marca[el.dataset.impInc] = el.checked; prepararImp(); render(); }],
  ['[data-imp-cat]', el => escolherImp(el.dataset.impCat, el.value)],
  ['[data-rev-sel]', el => classificar(el.dataset.revSel, el.value)],
  ['[data-rev-um]', el => classificar(el.dataset.revUm, el.value, true)]
];
const SUBMIT = [
  ['[data-rapido]', f => {
    const id = f.dataset.rapido, amount = parseMoney(f.elements.v.value);
    if (!(amount > 0)) { f.elements.v.focus(); return toast('Digite um valor maior que zero.'); }
    ui.cartao = f.elements.c.checked;
    const t = { id: uid('tx'), source: 'manual', date: defaultDate(), desc: f.elements.d.value.trim() || catName(id), amount, kind: 'saida', cat: id, account: '', addedAt: agoraISO() };
    if (ui.cartao) t.card = true;
    S.transactions.push(t); commit();
    toast(`${brl(amount)} em ${catName(id)}.`, 'Desfazer', () => { S.transactions = S.transactions.filter(x => x.id !== t.id); commit(); });
  }],
  ['#regra-nova', f => {
    const m = norm(f.elements.m.value).trim(); if (m.length < 3) return toast('Use pelo menos 3 letras.');
    if (S.rules.some(r => norm(r.match) === m)) return toast('Essa regra já existe.');
    S.rules.unshift({ id: uid('rule'), match: m, cat: f.elements.c.value }); commit('Regra criada.');
  }],
  ['#proj-novo', f => { const n = f.elements.n.value.trim(); if (!n) return; S.ads.projetos.push({ id: uid('proj'), nome: n }); commit(); projetosForm(); }],
  ['#pin-form', async f => {
    const r = await api('/api/pin', { pin: f.elements.p.value });
    if (r.ok) { toast('PIN definido.'); return redeForm(); }
    $('#pin-erro').textContent = r.error || 'Não consegui salvar o PIN.'; $('#pin-erro').hidden = false;
  }],
  ['#entrar', async f => {
    const r = await api('/api/entrar', { pin: f.elements.p.value });
    if (r.ok) return location.reload();
    $('#pin-erro').textContent = r.error || 'Não consegui entrar.'; $('#pin-erro').hidden = false; f.elements.p.select();
  }]
];

// Cadastro novo nunca entra no exemplo de quem já tem conta: seria perdido.
const ehNovo = d => !d.id && /-new$|^(saldo-form|cartao-form|ads-ret|ads-verba|ads-proj|reserva-form|emergency)$/.test(d.act);
function bind() {
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) { if (go.dataset.tab) ui.tabs[go.dataset.go] = go.dataset.tab; irPara(go.dataset.go); return; }
    const v = e.target.closest('[data-view]');
    if (v) { e.preventDefault(); if (v.dataset.view === 'transacoes') { ui.tx = {}; ui.txMax = 0; } irPara(v.dataset.view); return; }
    const a = e.target.closest('[data-act]');
    if (a && ACTIONS[a.dataset.act]) { e.preventDefault(); if (ehNovo(a.dataset)) sairDemo(); ACTIONS[a.dataset.act](a.dataset, a); }
  });
  document.addEventListener('change', e => { for (const [s, fn] of CHANGE) if (e.target.matches(s)) return fn(e.target); });
  document.addEventListener('submit', e => { for (const [s, fn] of SUBMIT) if (e.target.matches(s)) { e.preventDefault(); return fn(e.target); } });
  document.addEventListener('input', e => {
    if (e.target.id !== 'tx-q') return;
    if (e.target.value) ui.tx.q = e.target.value; else delete ui.tx.q;
    if ($('#tx-lista')) $('#tx-lista').innerHTML = resultadoTx();
  });
  // Mantém abertos os grupos da prévia quando a tela é refeita.
  document.addEventListener('toggle', e => { const k = e.target.dataset?.det; if (k && ui.imp) { ui.imp.abertos ||= new Set(); ui.imp.abertos[e.target.open ? 'add' : 'delete'](k); } }, true);
  $('#btn-add').onclick = () => rapido();
  $('#btn-settings').onclick = settingsForm;
  $('#btn-privacy').onclick = () => { S.settings.hide = !S.settings.hide; commit(); };
  $('#sync-status').onclick = syncDetails; $('#sync-mini').onclick = syncDetails;
  $('#month-prev').onclick = () => irMes(addMonths(ui.month, -1));
  $('#month-next').onclick = () => irMes(addMonths(ui.month, 1));
  $('#month-label').onclick = () => irMes(curMonth());
  $('#base-seg').onclick = e => { const b = e.target.closest('button'); if (b) { ui.base = b.dataset.v; render(); } };
  $('#modal-close').onclick = closeModal;
  $('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', e => {
    if (!$('#modal').hidden) { if (e.key === 'Escape') closeModal(); else if (e.key === 'Tab') prenderTab(e); return; }
    if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !digitando() && !ui.acesso) { e.preventDefault(); rapido(); }
  });
  for (const t of ['dragover', 'drop']) document.addEventListener(t, e => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    $('#solte')?.classList.toggle('sobre', t === 'dragover');
    if (t === 'drop' && !ui.acesso && e.dataTransfer.files[0]) abrirArquivo(e.dataTransfer.files[0]);
  });
  document.addEventListener('dragleave', () => $('#solte')?.classList.remove('sobre'));
  window.addEventListener('hashchange', () => { if (!$('#modal').hidden) closeModal(); window.scrollTo(0, 0); render(); });
  window.addEventListener('focus', () => syncState());
  if (Nuvem.on) document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { if (draft) syncState(); return; }
    if (!ui.acesso && !ui.imp && $('#modal').hidden && !digitando() && await Nuvem.renovar()) return;
    syncState();
  });
  window.addEventListener('online', () => syncState());
  setInterval(() => syncState(), 10000);
}
async function init() {
  await load();
  bind();
  if (ui.acesso) return telaAcesso();
  render();
  if (Nuvem.on) syncState(); else save();
}
init();
