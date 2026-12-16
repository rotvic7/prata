'use strict';
/* telas.js: cada função devolve o HTML de uma tela. Nenhuma altera o estado. */

/* ---------- peças ---------- */
// Número que abre as transações que o formam.
const num = (v, filtro, { dec = 2, cls = '' } = {}) =>
  `<button type="button" class="num-link money num ${cls}" data-act="ver" data-f="${esc(JSON.stringify(filtro))}">${brl(v, dec)}</button>`;
const bloco = (titulo, corpo, { acao = '', cls = '', id = '' } = {}) =>
  `<section class="bloco ${cls}"${id ? ` id="${id}"` : ''}>${titulo || acao ? `<header><h2>${titulo}</h2>${acao}</header>` : ''}${corpo}</section>`;
const abas = (scope, itens) => `<div class="abas" role="tablist">${itens.map(([k, l]) => `<button type="button" role="tab" aria-selected="${String(ui.tabs[scope]) === String(k)}" data-act="tab" data-scope="${scope}" data-tab="${k}">${l}</button>`).join('')}</div>`;
const vazio = (titulo, texto, acao = '') => `<div class="vazio"><b>${titulo}</b><p>${texto}</p>${acao}</div>`;
const botao = (texto, act, data = {}, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}>${texto}</button>`;
const barra = (v, max, cls = '') => `<div class="barra ${v > max && max ? 'passou' : ''} ${cls}"><i style="width:${clamp(pct(v, max), 0, 100)}%"></i></div>`;
const conta = (titulo, linhas) => `<details class="conta"><summary>${titulo}</summary><dl>${linhas.map(([a, b, f]) => `<div class="${f || ''}"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></details>`;
const ehPessoal = id => ['fixo', 'variavel'].includes(catType(id)) && cat(id)?.grupo !== 'negocio';
const diaDoMes = m => m === curMonth() && ui.base === 'hoje' ? 'até hoje' : 'no mês inteiro';
// Comparação com o mês anterior no mesmo ponto do mês. Gasto menor é bom; receita menor é ruim.
function versus(atual, antes, m, menorMelhor = true) {
  if (!antes) return '';
  const d = atual - antes;
  if (Math.abs(d) < 0.005) return '<span class="versus">igual ao mês anterior</span>';
  return `<span class="versus ${(d < 0) === menorMelhor ? 't-good' : 't-bad'}">${brl(Math.abs(d), 0)} a ${d < 0 ? 'menos' : 'mais'} que em ${MESES[+addMonths(m, -1).slice(5) - 1].toLowerCase()}</span>`;
}

/* ---------- gráficos ---------- */
// Colunas em HTML, para o texto continuar legível no celular.
function colunas(itens, { altura = 150 } = {}) {
  const top = Math.max(0, ...itens.map(i => i.v)), base = Math.min(0, ...itens.map(i => i.v)), span = top - base || 1;
  const y = v => ((v - base) / span) * 100;
  return `<div class="colunas ${itens.length > 6 ? 'muitas' : ''}" style="--h:${altura}px">${itens.map(i => `<button type="button" class="${i.sel ? 'sel' : ''}" data-act="${i.act}" data-m="${i.m}" title="${esc(i.rotulo)}" aria-label="${esc(i.rotulo)}">
      <span class="col-v money num">${i.v < 0 ? '-' : ''}${kfmt(Math.abs(i.v))}</span>
      <span class="trilho"><u style="bottom:${y(0)}%"></u><i class="${i.v < 0 ? 'neg' : ''}" style="bottom:${Math.min(y(0), y(i.v))}%;height:${Math.max(1, Math.abs(y(i.v) - y(0)))}%"></i></span>
      <span class="col-l">${i.l}</span></button>`).join('')}</div>`;
}
function linha(values) {
  if (values.length < 2) return '';
  const w = 400, h = 90, min = Math.min(...values), span = Math.max(...values) - min || 1;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * w).toFixed(1)},${(h - 6 - ((v - min) / span) * (h - 12)).toFixed(1)}`).join('');
  return `<svg class="linha" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
}

/* A curva do mês: linha cheia é o que já saiu, tracejada é o ritmo que termina no teto. */
function curva(m) {
  const e = M.evolucao(m);
  const max = Math.max(1, e.teto, ...e.feito) * 1.08;
  const x = d => d / e.dim * 100, y = v => 100 - Math.max(0, v) / max * 100;
  const linha = l => l.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join('');
  const tem = e.feito.length > 1, px = x(e.upTo).toFixed(2), topo = y(e.feito[e.upTo] || 0), py = topo.toFixed(2);
  const lado = px > 70 ? 'esq' : px < 30 ? 'dir' : '';
  return `<div class="curva" role="img" aria-label="Gasto acumulado em ${monthLong(m)}${e.teto ? ' contra o ritmo do teto' : ''}">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="c-sombra" gradientUnits="userSpaceOnUse" x1="0" y1="${py}" x2="0" y2="100"><stop stop-color="#d9dce1" stop-opacity=".34"/><stop offset="1" stop-color="#d9dce1" stop-opacity="0"/></linearGradient>
      <linearGradient id="c-prata" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${Math.max(1, px)}" y2="0"><stop stop-color="#8d9199"/><stop offset=".6" stop-color="#e6e8eb"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
      ${e.ideal ? `<path class="c-ideal" d="${linha(e.ideal)}"/>` : ''}
      ${tem ? `<path class="c-area" d="${linha(e.feito)}L${px} 100L0 100Z"/><path class="c-feito" d="${linha(e.feito)}"/>` : ''}
    </svg>
    ${tem ? `<i class="c-ponto" style="left:${px}%;top:${py}%"></i>` : ''}
    ${tem && e.folga !== null ? `<span class="c-folga ${e.folga < 0 ? 'ruim' : ''} ${lado} ${topo > 62 ? 'cima' : ''}" style="left:${px}%;top:${py}%"><span class="money">${brl(Math.abs(e.folga), 0)}</span> ${e.folga < 0 ? 'acima' : 'abaixo'}</span>` : ''}
  </div>`;
}

/* Frases curtas que se alternam no pé do cartão preto. */
function dicas(m) {
  const out = [], e = M.evolucao(m), p = m === curMonth() ? M.podeGastar() : null, nome = monthLong(m).split(' ')[0];
  const b = (v, dec = 2) => `<b>${money(v, dec)}</b>`;
  if (p && !p.passou && p.sobra > 0) out.push(p.resta >= 0 ? `Hoje ainda cabem ${b(p.resta)}.${p.hoje > 0 ? ` Já foram ${money(p.hoje)}.` : ''}` : `Hoje passou ${b(-p.resta)} do valor do dia.`);
  if (p && e.previsto && e.fecha > 0) out.push(`No seu ritmo, ${nome} fecha em ${b(e.fecha, 0)}, ${money(Math.abs(e.teto - e.fecha), 0)} ${e.fecha > e.teto ? 'acima' : 'abaixo'} do teto.`);
  const s = resumo(m), ant = M.anterior(m, opts(m));
  if (ant.spend && m <= curMonth()) out.push(`Você gastou ${b(Math.abs(s.spend - ant.spend), 0)} a ${s.spend <= ant.spend ? 'menos' : 'mais'} que em ${monthLong(ant.m)}${ant.parcial ? ', até o mesmo dia' : ''}.`);
  const ass = Calculo.sum(S.recurrences.filter(r => r.kind === 'saida' && r.cat === 'assinaturas' && recActive(r, curMonth())));
  if (ass > 0) out.push(`Suas assinaturas somam ${b(ass)} por mês, ou ${money(ass * 12, 0)} no ano.`);
  if (!Number(S.settings.limit)) out.unshift('Defina um teto em Ajustes para saber quanto cabe por dia.');
  return out.length ? out : ['Tudo em ordem neste mês.'];
}

const CINZAS = ['#0a0a0b', '#3b3b41', '#62646b', '#8b8e95', '#b3b6bc', '#d5d7db', '#e9eaec'];
function rosca(partes, total) {
  const C = 2 * Math.PI * 100;
  let anda = 0;
  const arcos = partes.map(p => {
    const len = total ? p.v / total * C : 0, vao = partes.length > 1 ? Math.min(3, len / 3) : 0;
    const a = `<circle r="100" cx="120" cy="120" stroke="${p.cor}" stroke-dasharray="${(len - vao).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-anda).toFixed(2)}" transform="rotate(-90 120 120)"/>`;
    anda += len; return a;
  }).join('');
  return `<div class="rosca"><svg viewBox="0 0 240 240" aria-hidden="true"><circle r="100" cx="120" cy="120" stroke="#f0f1f3"/>${arcos}</svg>
    <p><span>Gasto total</span><b>${money(total, 0)}</b></p></div>`;
}

/* ---------- avisos ---------- */
function avisos() {
  const out = [], m = curMonth(), st = S.settings;
  const n = Extrato.fila(S).length;
  if (st.balanceConfirmar) out.push({ t: 'Confirme o saldo da conta hoje. A projeção parte dele.', b: ['Confirmar', 'saldo-form'] });
  if (n) out.push({ t: `${n} ${n === 1 ? 'lançamento espera' : 'lançamentos esperam'} você dizer o que é.`, b: ['Revisar', 'ir', { go: 'extrato', tab: 'revisar' }] });
  if (!Number(st.limit)) out.push({ t: 'Defina um teto de gastos para saber quanto cabe por dia.', b: ['Definir teto', 'settings'] });
  for (const k of [0, 1]) for (const t of M.faturasSemCompras(addMonths(m, -k))) out.push({ t: `A fatura paga em ${fmtDate(t.date)} está sem as compras. O gasto do cartão não aparece no mês.`, b: ['Importar fatura', 'ir', { go: 'extrato', tab: 'importar' }] });
  const venc = M.lines(m).filter(l => l.virtual === 'recorrencia' && l.kind === 'saida' && l.date < todayISO());
  if (venc.length) out.push({ t: `${venc.length === 1 ? `${esc(venc[0].desc)} venceu` : `${venc.length} contas fixas venceram`} e ninguém marcou como paga.`, b: ['Conferir', 'ir', { go: 'recorrencias', tab: 'fixas' }] });
  for (const a of Extrato.aumentos(S)) out.push({ t: `${esc(a.nome)} subiu de ${brl(a.antes)} para ${brl(a.agora)}.`, b: ['Atualizar', 'aumento-ok', { id: a.id, v: a.agora, m: a.mes }], x: ['aviso-fechar', { k: a.aviso }] });
  for (const r of Extrato.repetidas(S, todayISO()).slice(0, 2)) out.push({ t: `${esc(r.nome)} cobrou ${brl(r.valor)} em ${r.ids.length} meses seguidos e não está nas contas fixas.`, b: ['Cadastrar', 'rep-ok', { k: r.chave }], x: ['rep-nao', { k: r.chave }] });
  const s = M.summary(m, { untilToday: true });
  for (const c of S.categories) if (c.budget > 0 && s.byCat[c.id] > c.budget) out.push({ t: `${esc(c.name)} passou do limite em ${brl(s.byCat[c.id] - c.budget)}.`, b: ['Ver', 'ver', { f: JSON.stringify({ cat: c.id, m }) }] });
  const neg = M.firstNegative(M.projection());
  if (neg) out.push({ t: `O saldo previsto fica negativo em ${monthLong(neg)}.`, b: ['Ver projeção', 'ir', { go: 'projecao' }] });
  return out;
}
const avisoHtml = a => `<li><span>${a.t}</span>${botao(a.b[0], a.b[1], a.b[2], 'peq')}${a.x ? `<button type="button" class="icon-btn" data-act="${a.x[0]}" data-k="${esc(a.x[1].k)}" aria-label="Dispensar aviso">×</button>` : ''}</li>`;

/* ---------- Mês ---------- */
function viewVisao() {
  const m = ui.month, atual = m === curMonth(), futuro = m > curMonth();
  if (!S.transactions.length && !S.recurrences.length) return bloco('', vazio('Comece pelo extrato do banco', 'Baixe o arquivo OFX ou CSV no site do banco e solte aqui. O app separa os gastos e pergunta só o que não souber.',
    `<div class="linha-btn">${botao('Trazer extrato', 'ir', { go: 'extrato', tab: 'importar' })}${botao('Registrar um gasto', 'add', {}, 'claro')}${Nuvem.on ? botao('Ver um exemplo', 'demo-ver', {}, 'claro') : ''}</div>`), { cls: 'largo' }) + blocoSaldos();
  const s = resumo(m), inteiro = M.summary(m), p = atual ? M.podeGastar() : null;
  const lim = Number(S.settings.limit) || 0, gasto = atual ? s.spend : inteiro.spend;
  let porDia;
  if (p && p.passou > 0) porDia = `O mês passou <b>${money(p.passou)}</b> do teto`;
  else if (p && p.sobra <= 0) porDia = 'As contas que ainda vencem já ocupam o resto do teto';
  else if (p) porDia = `Mantenha os gastos em até <b>${money(p.porDia)}</b> por dia`;
  else if (futuro) porDia = `Já marcado: <b>${money(inteiro.spend)}</b> em contas fixas e parcelas`;
  else if (atual) porDia = 'Sem teto definido';
  else porDia = lim ? `Fechou o mês <b>${money(Math.abs(lim - inteiro.spend))}</b> ${inteiro.spend <= lim ? 'abaixo' : 'acima'} do teto` : 'Mês fechado';
  const D = dicas(m); ui.dica = (ui.dica || 0) % D.length;
  const heroi = `<section class="heroi">
    <span class="h-orbe" aria-hidden="true"></span>
    <span class="h-vidro" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg></span>
    <h2 class="rotulo">Gastos no mês</h2>
    <p class="heroi-valor"><button type="button" class="heroi-num money num" data-act="ver" data-f="${esc(JSON.stringify({ grupo: 'pessoal' }))}">${brl(gasto)}</button>${lim ? ` <span class="de money num">/ ${brl(lim, 0)}</span>` : ''}</p>
    ${curva(m)}
    <p class="por-dia">${porDia}</p>
    <button type="button" class="heroi-pe" data-act="dica" aria-label="Próxima dica"${D.length > 1 ? '' : ' disabled'}>
      <span class="dicas">${D.map((t, i) => `<span class="${i === ui.dica ? 'on' : ''}">${t}</span>`).join('')}</span>
      ${D.length > 1 ? `<span class="pontos" aria-hidden="true">${D.map((_, i) => `<i class="${i === ui.dica ? 'on' : ''}"></i>`).join('')}</span>` : ''}
    </button></section>`;

  const cats = Object.entries(s.byCat).filter(([id, v]) => ehPessoal(id) && v >= 0.005).sort((a, b) => b[1] - a[1]);
  const partes = cats.slice(0, cats.length === 7 ? 7 : 6).map(([id, v], i) => ({ id, v, cor: CINZAS[i] }));
  const resto = cats.slice(partes.length);
  if (resto.length) partes.push({ v: Calculo.sum(resto, x => x[1]), cor: CINZAS[6], n: resto.length });
  const soma = Calculo.sum(partes, x => x.v);
  const distribuicao = `<section class="bloco distrib"><header><h2 class="rotulo">Distribuição de gastos</h2><button type="button" class="link" data-go="categorias">Categorias</button></header>
    ${partes.length ? `<div class="distrib-corpo">${rosca(partes, soma)}<ul>${partes.map(x => {
    const c = x.id ? cat(x.id) : null, lm = c?.budget || 0;
    return `<li><button type="button" ${x.id ? `data-act="ver" data-f="${esc(JSON.stringify({ cat: x.id }))}"` : 'data-go="categorias"'}><i style="background:${x.cor}"></i>${icon(c?.icon || 'dots')}<span class="nome">${x.id ? esc(catName(x.id)) : `Outras ${x.n}`} <em>${Math.round(pct(x.v, soma))}%</em></span><span class="val ${lm && x.v > lm ? 't-bad' : ''}">${money(x.v)}${lm ? `<small class="money">de ${brl(lm, 0)}</small>` : ''}</span></button></li>`;
  }).join('')}</ul></div>` : vazio('Nenhum gasto ainda', 'Use o botão + ou traga o extrato.')}</section>`;

  const falta = Calculo.sum(M.lines(m).filter(l => l.virtual && l.kind === 'saida' && M.parte(l).grupo === 'pessoal' && l.date > todayISO()));
  const contaHoje = blocoSaldos({ max: 5, pe: `<dl class="soma">${atual || futuro ? `<div><dt>Ainda vence no mês</dt><dd>${num(falta, { pendente: true, grupo: 'pessoal' })}</dd></div>` : `<div><dt>Sobrou no mês</dt><dd>${num(inteiro.net, {})}</dd></div>`}</dl>` });

  const av = avisos();
  const pend = atual && av.length ? bloco('Resolver', `<ul class="avisos">${av.slice(0, ui.todosAvisos ? 99 : 3).map(avisoHtml).join('')}</ul>${av.length > 3 && !ui.todosAvisos ? `<button type="button" class="link" data-act="avisos-todos">Mostrar mais ${av.length - 3}</button>` : ''}`) : '';

  const td = todayISO(), ate = addDays(td, 30);
  const prox = [0, 1].flatMap(k => M.lines(addMonths(curMonth(), k))).filter(l => l.virtual && l.kind === 'saida' && l.date >= td && l.date <= ate).sort((a, b) => a.date.localeCompare(b.date));
  const vence = atual ? bloco('Próximas contas', prox.length ? `<ul class="lista">${prox.slice(0, 5).map(l => `<li><time>${fmtDate(l.date)}</time><button type="button" class="nome" data-act="tx-open" data-id="${l.id}">${esc(l.desc)}</button>${money(l.amount)}</li>`).join('')}</ul>` : '<p class="nota">Nada vence nos próximos 30 dias.</p>', { acao: '<button type="button" class="link" data-go="recorrencias">Ver todas</button>' }) : '';

  const g = S.goals.find(x => x.priority && x.saved < x.target) || S.goals.find(x => x.saved < x.target);
  let meta = '';
  if (g && atual) {
    const pl = M.planoMeta(g);
    meta = bloco(esc(g.name), `<p class="meta-linha">${money(g.saved, 0)} <span class="nota">de ${money(g.target, 0)}</span></p>${barra(g.saved, g.target, 'prata')}
      <p class="nota">${fraseMeta(pl)}</p>`, { acao: '<button type="button" class="link" data-go="metas" data-tab="metas">Ver plano</button>' });
  }
  const esq = pend + vence;
  return `<div class="abertura">${heroi}${distribuicao}</div><div class="duas ${esq ? 'iguais' : ''}">${esq ? `<div>${esq}</div>` : ''}<div>${contaHoje}${semana(atual)}${meta}</div></div>`;
}
function addDays(d, n) { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; }

// Saldos em bancos: onde está cada dinheiro e quanto dá tudo somado.
function blocoSaldos({ max = 99, pe = '' } = {}) {
  const s = M.saldos(), semSaldo = !S.settings.bankName && !Number(S.settings.balance) && !M.saldo().movimentos.length;
  const li = (ic, alvo, nome, obs, valor) => `<li>${icon(ic)}<button type="button" class="nome" ${alvo}>${nome}<small>${obs}</small></button>${valor}</li>`;
  const L = [
    semSaldo ? '' : li('card', 'data-act="saldo-ver"', esc(nomeConta()), S.settings.bankName ? 'Conta do dia a dia' : 'Atualiza com os lançamentos', money(s.conta)),
    ...s.itens.map(i => { const [rot, ic] = TIPOS_SALDO[tipoSaldo(i)], p = M.parteDe(i);
      return li(ic, `data-act="inv-edit" data-id="${esc(i.id)}"`, esc(i.name), `${esc(i.tipo ? rot : i.kind || 'Investimento')}${p ? `, ${p === 'reserva' ? 'da reserva' : 'das metas'}` : ''}${i.updated ? `, em ${fmtDate(i.updated)}` : ''}`, money(i.value)); }),
    s.aportes.valor ? li('trend', `data-act="ver" data-f="${esc(JSON.stringify({ ids: s.aportes.itens.map(x => x.id) }))}"`, s.aportes.valor > 0 ? 'Aplicado depois' : 'Resgatado depois', 'Desde a última atualização', money(s.aportes.valor)) : '',
    s.reserva ? li('shield', 'data-go="metas" data-tab="reserva"', 'Reserva de emergência', 'Sem banco informado', money(s.reserva)) : '',
    s.metas ? li('star', 'data-go="metas" data-tab="metas"', 'Guardado em metas', 'Sem banco informado', money(s.metas)) : ''
  ].filter(Boolean);
  const vistos = L.length > max ? L.slice(0, max - 1) : L;
  return bloco('Saldos em bancos', `${L.length ? `<p class="grande money num">${brl(s.total)}</p><p class="nota">Tudo somado hoje.</p><ul class="lista saldos">${vistos.join('')}</ul>${vistos.length < L.length ? `<button type="button" class="link" data-go="metas" data-tab="patrimonio">Ver todos os ${L.length}</button>` : ''}`
    : '<p class="nota">Coloque o saldo de cada lugar: banco, porquinho, CDB, corretora, cripto ou dinheiro vivo.</p>'}${pe}`, { acao: botao('Adicionar', 'inv-new', {}, 'peq') });
}

// Últimos 7 dias contra os 7 anteriores.
function semana(mostrar) {
  if (!mostrar) return '';
  const td = todayISO(), f = { de: addDays(td, -6), ate: td, grupo: 'pessoal' }, fa = { de: addDays(td, -13), ate: addDays(td, -7), grupo: 'pessoal' };
  const L = linhasDe(f), v = totais(L).saiu, a = totais(linhasDe(fa)).saiu;
  if (!L.length) return '';
  const top = Object.entries(M.resumir(L).byCat).sort((x, y) => y[1] - x[1])[0];
  return bloco('Últimos 7 dias', `<p class="meta-linha">${num(v, f)}</p><p class="nota">${a ? `Nos 7 dias anteriores foram ${brl(a, 0)}. ` : ''}${top ? `A maior parte foi em ${esc(catName(top[0]))}: ${brl(top[1], 0)}.` : ''}</p>`);
}

/* ---------- Lançamentos ---------- */
/* Filtro: {m, dia, de, ate, grupo, origem, cat, cats, nome, plataforma, projeto, goalId, importId, fatura, pendente, saldo, revisar, q, previstas} */
function linhasDe(f = ui.tx) {
  const m = f.m || ui.month;
  let L;
  if (f.saldo) L = M.saldo().movimentos;
  else if (f.fatura) L = M.faturas().find(x => x.vence === f.fatura)?.itens || [];
  else if (f.importId) L = S.transactions.filter(t => t.importId === f.importId);
  else if (f.goalId) L = S.transactions.filter(t => t.goalId === f.goalId);
  else if (f.ids) L = S.transactions.filter(t => f.ids.includes(t.id));
  else if (f.de) { L = []; for (let k = mkOf(f.de); k <= mkOf(f.ate); k = addMonths(k, 1)) L.push(...M.lines(k)); L = L.filter(l => l.date >= f.de && l.date <= f.ate); }
  else if (f.ignorados) L = S.transactions.filter(t => mkOf(t.date) === m && !M.parte(t));
  else L = M.lines(m, f.dia || f.pendente ? {} : opts(m));
  if (f.dia) L = L.filter(l => l.date === f.dia);
  if (f.pendente) L = L.filter(l => l.virtual && l.kind === 'saida' && l.date > todayISO());
  if (f.grupo) L = L.filter(l => { const g = M.parte(l)?.grupo; return f.grupo === 'gastos' ? g === 'pessoal' || g === 'negocio' : f.grupo === 'saiu' ? g && g !== 'receita' : g === f.grupo; });
  if (f.origem) L = L.filter(l => M.origem(l) === f.origem);
  if (f.cat) L = L.filter(l => l.cat === f.cat);
  if (f.nome) L = L.filter(l => l.desc === f.nome);
  if (f.plataforma) L = L.filter(l => (l.plataforma || 'Sem plataforma') === f.plataforma);
  if (f.projeto !== undefined) L = L.filter(l => (l.projeto || '') === f.projeto);
  if (f.revisar) L = L.filter(l => l.review);
  if (f.previstas === false) L = L.filter(l => !l.virtual);
  if (f.q) { const q = norm(f.q); L = L.filter(l => norm(`${l.desc} ${l.bank?.desc || ''} ${catName(l.cat)} ${l.account || ''}`).includes(q) || nf2.format(l.amount).includes(f.q)); }
  return [...L].sort((a, b) => b.date.localeCompare(a.date));
}
function totais(L) {
  let e = 0, s = 0;
  for (const l of L) {
    const p = M.parte(l) || { grupo: l.kind === 'entrada' ? 'receita' : 'x', valor: l.amount };
    if (p.grupo === 'receita') e += Calculo.cents(p.valor); else s += Calculo.cents(p.valor);
  }
  return { entrou: Calculo.reais(e), saiu: Calculo.reais(s) };
}
const ROTULO = { pessoal: 'Gasto pessoal', negocio: 'Negócio', guardado: 'Guardado', receita: 'Entrou', gastos: 'Gastos', saiu: 'Tudo que saiu', fixas: 'Contas fixas', parcelas: 'Parcelas', diaadia: 'Dia a dia' };
function chipsFiltro(f) {
  const c = [];
  const add = (k, t) => c.push(`<button type="button" class="chip-x" data-act="tx-tirar" data-k="${k}">${esc(t)} <span aria-hidden="true">×</span></button>`);
  if (f.dia) add('dia', fmtDate(f.dia));
  if (f.de) add('de', `${fmtDate(f.de)} a ${fmtDate(f.ate)}`);
  if (f.grupo) add('grupo', ROTULO[f.grupo]);
  if (f.origem) add('origem', ROTULO[f.origem]);
  if (f.nome) add('nome', f.nome);
  if (f.plataforma) add('plataforma', f.plataforma);
  if (f.projeto !== undefined) add('projeto', f.projeto ? S.ads.projetos.find(p => p.id === f.projeto)?.nome || 'Projeto' : 'Sem projeto');
  if (f.fatura) add('fatura', `Fatura que vence em ${fmtDate(f.fatura)}`);
  if (f.importId) add('importId', `Arquivo ${S.imports.find(i => i.id === f.importId)?.nome || ''}`);
  if (f.goalId) add('goalId', `Meta ${S.goals.find(g => g.id === f.goalId)?.name || ''}`);
  if (f.pendente) add('pendente', 'Ainda vence');
  if (f.saldo) add('saldo', 'Depois do saldo informado');
  if (f.ids) add('ids', 'Cobranças iguais');
  if (f.revisar) add('revisar', 'A revisar');
  if (f.ignorados) add('ignorados', 'Fora das contas');
  return c.join('');
}
function linhaTx(l) {
  const p = M.parte(l), entra = p ? (p.grupo === 'receita') === (p.valor > 0) && (p.grupo === 'receita' || p.valor < 0) : l.kind === 'entrada';
  const marca = l.virtual ? (l.virtual === 'previsto' ? 'previsto' : l.date < todayISO() ? 'sem baixa' : 'prevista') : l.review ? 'a revisar' : '';
  const det = [catName(l.cat), l.card ? 'cartão' : '', l.account].filter(Boolean).map(esc).join(', ');
  return `<li><button type="button" class="tx ${l.virtual ? 'prev' : ''}" data-act="tx-open" data-id="${esc(l.id)}"><span class="nome">${esc(l.desc)}${marca ? ` <em class="${l.review ? 'rev' : ''}">${marca}</em>` : ''}<small>${det}</small></span><span class="money num ${entra ? 't-good' : ''}">${entra ? '+ ' : ''}${brl(l.amount < 0 ? -l.amount : l.amount)}</span></button></li>`;
}
function listaPorDia(L) {
  let dia = '', h = '';
  for (const l of L) {
    if (l.date !== dia) { if (dia) h += '</ul>'; dia = l.date; h += `<h3 class="dia">${fmtDate(dia)}, ${SEMANA[new Date(`${dia}T12:00:00`).getDay()]}</h3><ul class="lista">`; }
    h += linhaTx(l);
  }
  return dia ? `${h}</ul>` : '';
}
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function resultadoTx() {
  const L = linhasDe(), t = totais(L), n = ui.txMax || 200;
  return `<p class="total-filtro" id="total-filtro" data-entrou="${t.entrou}" data-saiu="${t.saiu}"><span>${L.length} ${L.length === 1 ? 'lançamento' : 'lançamentos'}</span>${t.saiu || !t.entrou ? `<span>Saiu ${money(t.saiu)}</span>` : ''}${t.entrou ? `<span>Entrou <b class="t-good">${money(t.entrou)}</b></span>` : ''}</p>
    ${L.length ? listaPorDia(L.slice(0, n)) + (L.length > n ? botao(`Mostrar mais ${L.length - n}`, 'tx-mais', {}, 'claro') : '') : vazio('Nada com esse filtro', 'Tire um filtro ou mude o mês no topo.')}`;
}
function viewTransacoes() {
  const f = ui.tx, m = ui.month;
  const fora = S.transactions.filter(t => mkOf(t.date) === m && !M.parte(t)).length;
  const op = S.categories.filter(c => c.type !== 'ignorar').map(c => `<option value="${c.id}" ${f.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  return `<div class="filtros"><input class="campo" id="tx-q" type="search" placeholder="Buscar nome, valor ou categoria" aria-label="Buscar" value="${esc(f.q || '')}">
      <select class="campo" id="tx-cat" aria-label="Categoria"><option value="">Todas as categorias</option>${op}${fora ? `<option value="_fora" ${f.ignorados ? 'selected' : ''}>Transferências e faturas (${fora})</option>` : ''}</select>
      <div class="seg" role="group" aria-label="Modo">${[['lista', 'Lista'], ['calendario', 'Calendário']].map(([k, l]) => `<button type="button" data-act="tx-modo" data-v="${k}" aria-pressed="${ui.txModo === k}" class="${ui.txModo === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="chips">${chipsFiltro(f)}</div>
    ${ui.txModo === 'calendario' && !f.dia ? calendario(m) : `<section class="bloco" id="tx-lista">${resultadoTx()}</section>`}`;
}
function calendario(m) {
  const f = { ...ui.tx }; delete f.dia; delete f.de; delete f.ate;
  const por = {};
  for (const l of linhasDe(f)) { const p = M.parte(l); if (p && p.grupo !== 'receita') por[l.date] = (por[l.date] || 0) + Calculo.cents(p.valor); }
  const max = Math.max(1, ...Object.values(por)), ini = new Date(`${m}-01T12:00:00`).getDay();
  const cel = Array.from({ length: daysIn(m) }, (_, i) => {
    const d = `${m}-${pad(i + 1)}`, v = por[d] || 0, n = v > 0 ? Math.ceil((v / max) * 4) : 0;
    return `<button type="button" class="n${n} ${d === todayISO() ? 'hoje' : ''}" data-act="tx-dia" data-d="${d}" aria-label="${fmtDate(d)}: ${brl(v / 100)}"><span>${i + 1}</span>${v ? `<b class="money num">${nf0.format(v / 100)}</b>` : ''}</button>`;
  }).join('');
  return `<section class="bloco"><div class="cal">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(d => `<span class="cal-h">${d}</span>`).join('')}${'<span></span>'.repeat(ini)}${cel}</div><p class="nota">Tudo que saiu em cada dia, em reais. Toque para ver os lançamentos.</p></section>`;
}

/* ---------- Mercado e iFood ---------- */
function cartaoCompras(id, nome) {
  const m = ui.month, r = M.retrato(id, m, opts(m)), c = cat(id), lim = c?.budget || 0, a = r.anterior;
  const freq = !r.n ? 'Nenhuma compra' : r.n === 1 ? '1 compra' : `${r.n} compras, uma a cada ${nf1.format(r.intervalo)} dias`;
  const resto = lim - r.total, dias = m === curMonth() ? daysIn(m) - todayDay() + 1 : 0;
  const lugares = [...new Set(S.transactions.filter(t => t.cat === id && t.kind === 'saida').map(t => t.desc))].slice(-40);
  return `<section class="bloco compras" data-compras="${id}"><header><h2>${nome}</h2>${versus(r.total, a.total, m)}</header>
    <p class="grande">${num(r.total, { cat: id })}</p>
    ${lim ? `${barra(r.total, lim)}<p class="nota">${resto >= 0 ? `Restam ${money(resto)} de ${money(lim, 0)}${dias && resto > 0 ? `, ou ${money(resto / dias * Math.min(7, dias), 0)} por semana` : ''}.` : `Passou ${money(-resto)} do limite de ${money(lim, 0)}.`} <button type="button" class="link" data-act="cat-edit" data-id="${id}">Mudar limite</button></p>` : `<p class="nota">Sem limite definido. <button type="button" class="link" data-act="cat-edit" data-id="${id}">Definir limite</button></p>`}
    <dl class="tres"><div><dt>Média por compra</dt><dd>${money(r.ticket)}</dd><small>${a.n ? `${brl(a.ticket)} antes` : 'sem mês anterior'}</small></div><div><dt>Frequência</dt><dd class="txt">${freq}</dd><small>${a.n ? `${a.n} ${a.parcial ? 'até o mesmo dia do mês anterior' : 'no mês anterior'}` : ''}</small></div></dl>
    ${r.locais.length ? `<h3>${id === 'ifood' ? 'Lojas' : 'Onde comprou'}</h3><ul class="lista">${r.locais.slice(0, 6).map(l => `<li><span class="nome">${esc(l.nome)}<small>${l.n} ${l.n === 1 ? 'vez' : 'vezes'}</small></span>${num(l.total, { cat: id, nome: l.nome })}</li>`).join('')}</ul>` : ''}
    <form class="rapido" data-rapido="${id}"><h3>Registrar ${id === 'ifood' ? 'pedido' : 'compra'}</h3>
      <input class="campo num" name="v" inputmode="decimal" placeholder="Valor" aria-label="Valor" required><input class="campo" name="d" list="lug-${id}" placeholder="${id === 'ifood' ? 'Loja' : 'Mercado'}" aria-label="Nome do lugar"><datalist id="lug-${id}">${lugares.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <label class="check"><input type="checkbox" name="c" ${ui.cartao ? 'checked' : ''}> No cartão</label><button class="btn" type="submit">Salvar</button></form></section>`;
}
function antigosIfood() { return S.transactions.filter(t => t.cat !== 'ifood' && /ifood/.test(norm(`${t.desc} ${t.bank?.desc || ''}`)) && ['delivery', 'outros'].includes(t.cat)); }
function viewCompras() {
  const n = antigosIfood().length;
  return `${n ? `<ul class="avisos solto"><li><span>${n} ${n === 1 ? 'pedido antigo do iFood está' : 'pedidos antigos do iFood estão'} em outra categoria.</span>${botao('Trazer para iFood', 'ifood-mover', {}, 'peq')}</li></ul>` : ''}
    <div class="duas iguais"><div>${cartaoCompras('mercado', 'Mercado')}</div><div>${cartaoCompras('ifood', 'iFood')}</div></div>
    <p class="nota">O extrato mostra loja, data e total da compra. A lista de produtos não vem nele.</p>`;
}

/* ---------- Anúncios ---------- */
function viewAnuncios() {
  const m = ui.month, s = resumo(m), ant = M.anterior(m, opts(m));
  const L = s.lines.filter(l => l.cat === 'anuncios'), verba = s.byCat.anuncios || 0, outros = Calculo.reais(Calculo.cents(s.biz) - Calculo.cents(verba));
  const ret = S.ads.retornos.filter(r => mkOf(r.date) === m && (ui.base !== 'hoje' || m !== curMonth() || r.date <= todayISO()));
  const voltou = Calculo.sum(ret, r => r.valor), res = Calculo.reais(Calculo.cents(voltou) - Calculo.cents(verba));
  const soma = (arr, k, v) => { const o = {}; for (const x of arr) o[k(x)] = (o[k(x)] || 0) + Calculo.cents(v(x)); return o; };
  const valor = l => M.parte(l).valor;
  const plat = Object.entries(soma(L, l => l.plataforma || 'Sem plataforma', valor)).sort((a, b) => b[1] - a[1]);
  const gp = soma(L, l => l.projeto || '', valor), rp = soma(ret, r => r.projeto || '', r => r.valor);
  const proj = [...new Set([...Object.keys(gp), ...Object.keys(rp)])].sort((a, b) => (gp[b] || 0) - (gp[a] || 0));
  const nomeP = id => S.ads.projetos.find(p => p.id === id)?.nome || 'Sem projeto';
  const velhos = S.transactions.filter(t => t.cat === 'trabalho' && Extrato.identificar({ desc: t.bank?.desc || t.desc, date: t.date, cents: -1 }, { categories: S.categories }).cat === 'anuncios').length;
  const cab = `${velhos ? `<ul class="avisos solto"><li><span>${velhos} ${velhos === 1 ? 'anúncio antigo está' : 'anúncios antigos estão'} em Trabalho.</span>${botao('Trazer para Anúncios', 'ads-mover', {}, 'peq')}</li></ul>` : ''}
    <section class="bloco"><dl class="tres separa"><div><dt>Gasto pessoal</dt><dd>${num(s.spend, { grupo: 'pessoal' })}</dd><small>Conta no teto do mês</small></div><div><dt>Negócio</dt><dd>${num(s.biz, { grupo: 'negocio' })}</dd><small>Anúncios e trabalho, fora do teto</small></div><div><dt>Investimento financeiro</dt><dd>${num(s.guardado, { grupo: 'guardado' })}</dd><small>Dinheiro guardado, entra no patrimônio</small></div></dl></section>`;
  const resultado = `<section class="bloco"><header><h2>Resultado dos anúncios</h2>${versus(verba, ant.byCat.anuncios, m, false).replace(/t-(good|bad)/, '')}</header>
    <p class="grande money num ${res < 0 && voltou ? 't-bad' : ''}">${voltou ? brl(res) : brl(0)}</p>
    <p class="nota">${!verba && !voltou ? 'Nenhuma verba neste mês.' : !voltou ? 'Registre o que voltou para ver o resultado.' : `Para cada R$ 1 em anúncios, voltaram ${verba ? brl(voltou / verba) : brl(voltou)}.`}</p>
    <dl class="soma"><div><dt>Voltou, anotado por você</dt><dd>${money(voltou)}</dd></div><div><dt>Verba de anúncios</dt><dd>${num(verba, { cat: 'anuncios' })}</dd></div>${outros ? `<div><dt>Outros custos de trabalho</dt><dd>${num(outros, { cat: 'trabalho' })}</dd></div>` : ''}</dl>
    <div class="linha-btn">${botao('Anotar retorno', 'ads-ret')}${botao('Registrar verba', 'ads-verba', {}, 'claro')}</div>
    <p class="nota">O retorno é só uma anotação para medir o anúncio. O dinheiro que caiu na conta já aparece em Entrou pelo extrato.</p></section>`;
  const porPlat = bloco('Verba por plataforma', plat.length ? `<ul class="lista">${plat.map(([k, v]) => `<li class="cat"><span class="nome">${esc(k)}</span>${barra(v, plat[0][1], 'parte')}${num(v / 100, { cat: 'anuncios', plataforma: k })}</li>`).join('')}</ul>` : '<p class="nota">A verba aparece aqui quando o extrato trouxer Meta, Google ou outra plataforma.</p>');
  const porProj = bloco('Por projeto', proj.length ? `<div class="rola"><table><thead><tr><th>Projeto</th><th>Verba</th><th>Voltou</th><th>Resultado</th></tr></thead><tbody>${proj.map(id => `<tr><td>${esc(nomeP(id))}</td><td>${num((gp[id] || 0) / 100, { cat: 'anuncios', projeto: id })}</td><td>${money((rp[id] || 0) / 100)}</td><td>${money(((rp[id] || 0) - (gp[id] || 0)) / 100)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nota">Crie um projeto e escolha nele cada verba.</p>', { acao: botao('Projetos', 'ads-proj', {}, 'peq claro') });
  const lRet = bloco('Retornos anotados', ret.length ? `<ul class="lista">${[...ret].sort((a, b) => b.date.localeCompare(a.date)).map(r => `<li><time>${fmtDate(r.date)}</time><button type="button" class="nome" data-act="ads-ret" data-id="${r.id}">${esc(r.nota || 'Retorno')}<small>${esc(nomeP(r.projeto))}</small></button>${money(r.valor)}</li>`).join('')}</ul>` : '<p class="nota">Nada anotado neste mês.</p>');
  return `${cab}<div class="duas"><div>${resultado}${lRet}</div><div>${porPlat}${porProj}</div></div>`;
}

/* ---------- Contas fixas, parcelas e ganhos futuros ---------- */
function viewRecorrencias() {
  const tab = ui.tabs.recorrencias, m = ui.month;
  const topo = abas('recorrencias', [['fixas', 'Contas fixas'], ['parcelas', 'Parcelas'], ['faturas', 'Faturas'], ['ganhos', 'Ganhos futuros']]);
  if (tab === 'fixas') {
    const ativas = S.recurrences.filter(r => !r.end || r.end >= m || !S.recurrences.some(x => x !== r && norm(x.name) === norm(r.name) && x.start > r.end));
    const recs = [...ativas].sort((a, b) => a.day - b.day), on = recs.filter(r => recActive(r, m));
    const tot = k => Calculo.sum(on.filter(r => r.kind === k)), subs = Calculo.sum(on.filter(r => r.kind === 'saida' && r.cat === 'assinaturas'));
    const item = r => {
      const pago = S.transactions.find(t => t.recId === r.id && (t.recMonth || mkOf(t.date)) === m), ativa = recActive(r, m);
      const st = !ativa ? '<em>pausada</em>' : pago ? `<button type="button" class="link" data-act="tx-open" data-id="${pago.id}">${r.kind === 'entrada' ? 'recebida' : 'paga'} em ${fmtDate(pago.date)}</button>` : botao(r.kind === 'entrada' ? 'Recebi' : 'Paguei', 'rec-pay', { id: r.id }, 'peq claro');
      return `<li><time>dia ${r.day}</time><button type="button" class="nome" data-act="rec-edit" data-id="${r.id}">${esc(r.name)}<small>${esc(catName(r.cat))}${r.end ? `, até ${monthShort(r.end)}/${r.end.slice(2, 4)}` : ''}</small></button>${st}${money(pago ? pago.amount : r.amount)}</li>`;
    };
    const ent = recs.filter(r => r.kind === 'entrada'), sai = recs.filter(r => r.kind === 'saida');
    return `${topo}<section class="bloco"><dl class="tres"><div><dt>Saídas por mês</dt><dd>${money(tot('saida'))}</dd></div><div><dt>Só assinaturas</dt><dd>${money(subs)}</dd><small>${brl(subs * 12, 0)} por ano</small></div><div><dt>Entradas por mês</dt><dd>${money(tot('entrada'))}</dd></div></dl></section>
      ${bloco('Contas e assinaturas', sai.length ? `<ul class="lista">${sai.map(item).join('')}</ul>` : vazio('Nenhuma conta fixa', 'Aluguel, internet, academia. Cadastre uma vez e o app avisa quando vence.'), { acao: botao('Nova', 'rec-new', {}, 'peq') })}
      ${ent.length ? bloco('Entradas fixas', `<ul class="lista">${ent.map(item).join('')}</ul>`) : ''}`;
  }
  if (tab === 'parcelas') {
    const l = S.installments.map(i => {
      const n = clamp(monthDiff(i.first, m) + 1, 0, i.count), falta = (instTotalCents(i) - instCentsThrough(i, n)) / 100;
      return { falta, h: `<li class="cat"><button type="button" class="nome" data-act="inst-edit" data-id="${i.id}">${esc(i.name)}<small>${n} de ${i.count}, termina em ${monthLong(addMonths(i.first, i.count - 1))}</small></button>${barra(n, i.count, 'prata')}<span class="dir">${money(instAmount(i, clamp(n, 1, i.count)))}<small>faltam ${brl(falta)}</small></span></li>` };
    });
    const t = M.summary(m);
    return topo + bloco(`Parcelas em ${monthLong(m)}`, `<p class="grande">${num(t.parcels, { origem: 'parcelas', grupo: 'gastos' })}</p><p class="nota">Depois deste mês ainda faltam ${money(Calculo.sum(l, x => x.falta))}.</p>${l.length ? `<ul class="lista">${l.map(x => x.h).join('')}</ul>` : vazio('Nenhuma compra parcelada', 'A importação reconhece parcelas como "3/10" e cadastra sozinha.')}`, { acao: botao('Nova', 'inst-new', {}, 'peq') });
  }
  if (tab === 'faturas') {
    const c = S.settings.card, fs = M.faturas().slice(-12).reverse();
    return topo + bloco('Faturas do cartão', `<p class="nota">A compra conta como gasto no dia em que você comprou. O dinheiro sai da conta uma vez, no pagamento da fatura.${c.closing && c.due ? ` Fecha dia ${c.closing}, vence dia ${c.due}.` : ' Informe o dia de fechamento e de vencimento para separar as compras por fatura.'} <button type="button" class="link" data-act="cartao-form">${c.closing ? 'Mudar dias' : 'Informar dias'}</button></p>
      ${fs.length ? `<ul class="lista">${fs.map(f => `<li><time>${fmtDate(f.vence)}</time><span class="nome">Vence em ${monthLong(mkOf(f.vence))}<small>${f.paga ? 'paga' : f.vence < todayISO() ? 'sem pagamento no extrato' : 'em aberto'}, ${f.itens.length} ${f.itens.length === 1 ? 'compra' : 'compras'}</small></span>${num(f.valor, { fatura: f.vence })}</li>`).join('')}</ul>` : vazio('Nenhuma compra no cartão', 'Traga o arquivo da fatura em Extrato.')}`);
  }
  const fl = [...S.futureIncomes].sort((a, b) => a.month.localeCompare(b.month));
  return topo + bloco('Ganhos futuros', `<p class="nota">Vendas, freelas e comissões que você espera receber. Entram na projeção do mês marcado.</p>${fl.length ? `<ul class="lista">${fl.map(f => `<li><time>${monthShort(f.month)}/${f.month.slice(2, 4)}</time><button type="button" class="nome" data-act="fut-edit" data-id="${f.id}">${esc(f.name)}${f.note ? `<small>${esc(f.note)}</small>` : ''}</button>${f.status === 'recebido' ? '<em>recebido</em>' : botao('Recebi', 'fut-receive', { id: f.id }, 'peq claro')}${money(f.amount)}</li>`).join('')}</ul>` : vazio('Nada previsto', 'Cadastre um valor que você espera receber.')}`, { acao: botao('Novo', 'fut-new', {}, 'peq') });
}

/* ---------- Fluxo ---------- */
function viewFluxo() {
  const n = ui.tabs.fluxo, meses = Array.from({ length: n }, (_, i) => addMonths(ui.month, i - n + 1));
  const s = resumo(), ant = M.anterior(ui.month, opts());
  const L = (rot, v, f, cls = '') => `<div class="${cls}"><dt>${rot}</dt><dd>${num(v, f)}</dd></div>`;
  const gasto = M.lines(ui.month, opts()).filter(l => M.parte(l).grupo === 'pessoal');
  return `<div class="duas"><div>${bloco(monthName(ui.month), `
      <p class="grande money num ${s.net < 0 ? 't-bad' : ''}">${brl(s.net)}</p><p class="nota">${s.net >= 0 ? 'Sobrou' : 'Faltou'} ${diaDoMes(ui.month)}. ${ant.inc || ant.out ? `Em ${monthLong(ant.m)}${ant.parcial ? `, até o dia ${ant.dia},` : ''} foi ${brl(ant.net)}.` : ''}</p>
      <dl class="soma" id="fluxo-soma">${L('Entrou', s.inc, { grupo: 'receita' })}${L('Contas fixas', s.fixedSpent, { grupo: 'pessoal', origem: 'fixas' })}${L('Parcelas', s.parcelsSpent, { grupo: 'pessoal', origem: 'parcelas' })}${L('Dia a dia', s.dailySpent, { grupo: 'pessoal', origem: 'diaadia' })}${L('Negócio', s.biz, { grupo: 'negocio' })}${L('Guardado', s.guardado, { grupo: 'guardado' })}${L('Tudo que saiu', s.out, { grupo: 'saiu' }, 'total')}</dl>`)}</div>
    <div>${bloco('Sobra de cada mês', colunas(meses.map(m => { const v = M.summary(m, opts(m)).net; return { m, v, l: monthShort(m), sel: m === ui.month, act: 'mes', rotulo: `${monthName(m)}: ${S.settings.hide ? '' : brl(v)}` }; })), { acao: segMeses(n) })}
    ${bloco('Gasto pessoal de cada mês', colunas(meses.map(m => { const v = M.summary(m, opts(m)).spend; return { m, v, l: monthShort(m), sel: m === ui.month, act: 'mes', rotulo: `${monthName(m)}: ${S.settings.hide ? '' : brl(v)}` }; })) + (gasto.length ? '' : '<p class="nota">Nenhum gasto neste mês.</p>'))}</div></div>`;
}
const segMeses = n => `<div class="seg" role="group" aria-label="Período">${[3, 6, 12].map(k => `<button type="button" data-act="tab" data-scope="fluxo" data-tab="${k}" aria-pressed="${n === k}" class="${n === k ? 'on' : ''}">${k} meses</button>`).join('')}</div>`;

/* ---------- Categorias ---------- */
function viewCategorias() {
  const tab = ui.tabs.categorias, s = resumo(), m = ui.month;
  const topo = abas('categorias', [['cats', 'Gastos e limites'], ['tipo', 'Fixo, variável, guardado'], ['regras', 'O que o app aprendeu']]);
  if (tab === 'cats') {
    const grupos = [['Pessoal', c => ehPessoal(c.id), s.spend, 'pessoal'], ['Negócio', c => c.grupo === 'negocio', s.biz, 'negocio'], ['Guardado', c => c.type === 'guardado', s.guardado, 'guardado'], ['Entradas', c => c.type === 'receita', s.inc, 'receita']];
    return topo + grupos.map(([nome, teste, tot, g]) => {
      const cs = S.categories.filter(teste).map(c => [c, s.byCat[c.id] || 0]).sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)), max = Math.max(1, ...cs.map(x => x[1]));
      return cs.length ? bloco(nome, `<ul class="lista">${cs.map(([c, v]) => `<li class="cat"><button type="button" class="nome" data-act="cat-edit" data-id="${c.id}">${esc(c.name)}<small class="${c.budget && v > c.budget ? 't-bad' : ''}">${c.budget ? (v > c.budget ? `passou ${brl(v - c.budget)} do limite` : `restam ${brl(c.budget - v)} de ${brl(c.budget, 0)}`) : g === 'pessoal' ? 'definir limite' : 'editar'}</small></button>${barra(v, c.budget || max, c.budget ? '' : 'parte')}${num(v, { cat: c.id })}</li>`).join('')}</ul>`, { acao: num(tot, { grupo: g }, { cls: 'forte' }) }) : '';
    }).join('') + `<div class="linha-btn">${botao('Nova categoria', 'cat-new', {}, 'claro')}</div>`;
  }
  if (tab === 'tipo') {
    const tt = S.settings.typeTargets, b = s.byType, tot = Math.max(0, b.fixo) + Math.max(0, b.variavel) + Math.max(0, b.guardado), base = s.inc || Number(S.settings.limit) || 0;
    const T = [['fixo', 'Fixo'], ['variavel', 'Variável'], ['guardado', 'Guardado']];
    return topo + bloco(`Como o dinheiro se dividiu em ${monthLong(m)}`, `<div class="pilha">${T.map(([k]) => `<i class="${k}" style="width:${tot ? pct(Math.max(0, b[k]), tot) : 33.3}%"></i>`).join('')}</div>
      <ul class="lista">${T.map(([k, l]) => { const alvo = base * (tt[k] || 0) / 100, ruim = k === 'guardado' ? b[k] < alvo : b[k] > alvo; return `<li><span class="nome"><i class="cor ${k}"></i>${l}<small>${tot ? Math.round(pct(Math.max(0, b[k]), tot)) : 0}% do que saiu, alvo de ${tt[k]}%${base ? ` (${brl(alvo, 0)})` : ''}</small></span><span class="money num ${ruim && base ? 't-bad' : ''}">${brl(b[k])}</span></li>`; }).join('')}</ul>
      <p class="nota">O alvo em reais usa o que entrou no mês. Sem entradas, usa o teto. Gasto do negócio fica fora. <button type="button" class="link" data-act="settings">Mudar alvos</button></p>`);
  }
  const opt = id => S.categories.map(c => `<option value="${c.id}" ${c.id === id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const ap = Object.entries(S.learned).sort((a, b) => (b[1].em || '').localeCompare(a[1].em || ''));
  return topo + bloco('Suas correções', ap.length ? `<p class="nota">Tudo que você classificou vira regra para os próximos extratos.</p><ul class="lista">${ap.map(([k, v]) => `<li><span class="nome">${esc(v.nome || k.split(':')[1])}<small>${k.startsWith('entrada') ? 'entrada' : 'saída'}, aparece como "${esc(k.slice(k.indexOf(':') + 1))}"</small></span><select class="campo" data-aprendido="${esc(k)}" aria-label="Categoria">${opt(v.cat)}</select><button type="button" class="icon-btn" data-act="apr-del" data-k="${esc(k)}" aria-label="Esquecer">×</button></li>`).join('')}</ul>` : vazio('Nada aprendido ainda', 'Ao corrigir a categoria de um lançamento, o app guarda a escolha aqui.'))
    + bloco('Regras por palavra', `<p class="nota">Se a descrição tiver a palavra, vai direto para a categoria.</p><form class="linha-form" id="regra-nova"><input class="campo" name="m" placeholder="ex.: padaria do zé" aria-label="Palavra" required><select class="campo" name="c" aria-label="Categoria">${opt('mercado')}</select><button class="btn" type="submit">Criar regra</button></form>
      <ul class="lista">${S.rules.map(r => `<li><span class="nome">${esc(r.match)}</span><select class="campo" data-rule="${r.id}" aria-label="Categoria">${opt(r.cat)}</select><button type="button" class="icon-btn" data-act="rule-del" data-id="${r.id}" aria-label="Remover">×</button></li>`).join('')}</ul>`)
    + `<p class="nota">Além disso, o app já conhece ${Lojas.LOJAS.length} redes e serviços do Brasil, com as do DF.</p>`;
}

/* ---------- Metas, reserva e patrimônio ---------- */
function fraseMeta(p) {
  if (!p.falta) return 'Meta batida.';
  if (p.prazo && p.noPrazo) return `No ritmo de ${brl(p.ritmo, 0)} por mês, chega em ${monthLong(p.quando)}, dentro do prazo.`;
  if (p.prazo && p.ritmo) return `Você guarda ${brl(p.ritmo, 0)} por mês. Para o prazo faltam mais ${brl(p.diferenca, 0)} por mês.`;
  if (p.prazo) return `Guarde ${brl(p.precisa, 0)} por mês para chegar no prazo.`;
  return p.ritmo ? `No ritmo de ${brl(p.ritmo, 0)} por mês, chega em ${monthLong(p.quando)}.` : 'Guarde um valor para o app calcular quando chega.';
}
function cartaoMeta(g) {
  const p = M.planoMeta(g), h = Metas.goalHistory(S, g.id).slice(0, 3);
  const pronta = !p.falta;
  return bloco(esc(g.name), `${g.image ? `<img class="meta-foto" src="${esc(g.image)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
    <p class="grande">${money(g.saved, 0)} <span class="nota">de ${money(g.target, 0)}</span></p>${barra(g.saved, g.target, 'prata')}
    <p>${fraseMeta(p)}</p>
    ${pronta ? '' : `<dl class="tres"><div><dt>Falta</dt><dd>${money(p.falta, 0)}</dd></div><div><dt>${p.prazo ? 'Precisa por mês' : 'Sem prazo'}</dt><dd>${p.prazo ? money(p.precisa) : '<span class="nota">defina um</span>'}</dd>${p.prazo ? `<small>${p.prazo} ${p.prazo === 1 ? 'mês' : 'meses'} até ${monthLong(mkOf(g.deadline))}</small>` : ''}</div><div><dt>Seu ritmo</dt><dd>${money(p.ritmo)}</dd><small>por mês</small></div></dl>`}
    ${!pronta && p.cortes.length ? `<h3>Para chegar antes</h3><ul class="lista">${p.cortes.map(c => `<li><span class="nome">${esc(catName(c.cat))}<small>Média de ${brl(c.media, 0)} por mês. Cortando 20%, sobram ${brl(c.corte, 0)}.</small></span><span class="dir">${c.quando ? monthLong(c.quando) : ''}<small>${c.antes > 0 ? `${c.antes} ${c.antes === 1 ? 'mês' : 'meses'} antes` : c.antes === 0 ? 'mesmo mês' : ''}</small></span></li>`).join('')}</ul>` : ''}
    ${pronta ? '' : conta('Ver a conta', [
      ['Objetivo', brl(g.target)], ['Já guardado', `- ${brl(g.saved)}`], ['Falta', brl(p.falta), 'total'],
      ...(p.prazo ? [[`Dividido por ${p.prazo} ${p.prazo === 1 ? 'mês' : 'meses'}`, `${brl(p.precisa)} por mês`]] : []),
      [`Ritmo: depósitos menos retiradas, ${p.mesesRitmo} ${p.mesesRitmo === 1 ? 'mês' : 'meses'}`, `${brl(p.ritmo)} por mês`],
      ...(p.quando ? [['Falta dividida pelo ritmo', monthLong(p.quando), 'total']] : []),
      ...(p.base ? [[`Médias de gasto: ${p.base} ${p.base === 1 ? 'mês fechado' : 'meses fechados'}`, '']] : [])])}
    ${h.length ? `<h3>Últimos movimentos</h3><ul class="lista">${h.map(t => `<li><time>${fmtDate(t.date)}</time><span class="nome">${t.amount > 0 ? 'Guardado' : 'Retirado'}</span>${money(Math.abs(t.amount))}</li>`).join('')}</ul><button type="button" class="link" data-act="ver" data-f="${esc(JSON.stringify({ goalId: g.id }))}">Ver todos</button>` : ''}
    <div class="linha-btn">${botao('Guardar valor', 'goal-add', { id: g.id })}${botao('Editar', 'goal-edit', { id: g.id }, 'claro')}</div>`, { acao: g.priority ? '<em>prioritária</em>' : '' });
}
function viewMetas() {
  const tab = ui.tabs.metas, topo = abas('metas', [['metas', 'Metas'], ['reserva', 'Reserva'], ['patrimonio', 'Patrimônio']]);
  if (tab === 'metas') return `${topo}${S.goals.length ? `<div class="linha-topo"><p class="nota">Guardado em metas: ${money(Calculo.sum(S.goals, g => g.saved))}</p>${botao('Nova meta', 'goal-new')}</div><div class="duas iguais">${[0, 1].map(k => `<div>${S.goals.filter((_, i) => i % 2 === k).map(cartaoMeta).join('')}</div>`).join('')}</div>` : bloco('', vazio('Nenhuma meta', 'Viagem, carro, um curso. Diga quanto custa e até quando, e o app mostra quanto guardar por mês.', botao('Criar meta', 'goal-new')))}`;
  if (tab === 'reserva') {
    const rm = M.reserveMonths(), f = M.avgFixedCost(), t = S.emergency.targetMonths || 6, r = M.reserva(), alvo = f * t;
    return topo + bloco('Reserva de emergência', `<p class="grande num">${nf1.format(rm)} <span class="nota">${rm === 1 ? 'mês' : 'meses'} de contas</span></p>${barra(r.valor, alvo, 'prata')}
      <p>${!f ? 'Cadastre as contas fixas para o app saber quanto custa um mês seu.' : r.valor >= alvo ? `A reserva cobre o alvo de ${t} meses.` : `Para ${t} meses faltam ${money(alvo - r.valor)}.`}</p>
      ${conta('Ver a conta', [['Reserva informada', brl(r.informado)], ['Guardado ou retirado depois', `<button type="button" class="num-link money" data-act="ver" data-f="${esc(JSON.stringify({ ids: r.novos.itens.map(x => x.id) }))}">${brl(r.novos.valor)}</button>`], ['Reserva hoje', brl(r.valor), 'total'], ['Contas fixas e parcelas, média por mês', brl(f)], [`Alvo: ${t} meses`, brl(alvo), 'total']])}
      <div class="linha-btn">${botao('Atualizar reserva', 'reserve-edit')}</div>`);
  }
  const guardado = M.guardado(), hist = Object.keys(S.patrimonyHistory).sort().slice(-12);
  return topo + `<div class="duas"><div>${bloco('Patrimônio', `<p class="grande money num">${brl(M.patrimonyTotal())}</p>${linha(hist.map(k => S.patrimonyHistory[k]))}
      <dl class="soma"><div><dt>Investimentos</dt><dd>${money(M.investido())}</dd></div><div><dt>Reserva</dt><dd>${money(guardado.reserva)}</dd></div><div><dt>Metas</dt><dd>${money(guardado.metas)}</dd></div></dl>
      <p class="nota">Conta corrente, dinheiro vivo e verba de anúncios ficam fora daqui.</p>`)}</div>
    <div>${blocoSaldos()}</div></div>`;
}

/* ---------- Projeção ---------- */
function viewProjecao() {
  const rows = M.projection(), neg = M.firstNegative(rows), tab = ui.tabs.projecao, fim = rows[rows.length - 1];
  const ws = S.wishes.filter(w => w.status === tab);
  const desejos = ws.map(w => {
    const q = tab === 'lista' ? M.whenFits(w) : null;
    const t = tab !== 'lista' ? '' : !q ? 'Não cabe nos próximos 12 meses.' : w.month && w.month < q ? `Em ${monthLong(w.month)} o saldo ficaria negativo. Cabe em ${monthLong(q)}.` : w.month ? `Marcado para ${monthLong(w.month)}.` : `Cabe em ${monthLong(q)}.`;
    return `<li><button type="button" class="nome" data-act="wish-edit" data-id="${w.id}">${esc(w.name)}<small class="${tab === 'lista' && (!q || (w.month && w.month < q)) ? 't-warn' : ''}">${t}</small></button>${/^https?:/.test(w.link || '') ? `<a class="link" href="${esc(w.link)}" target="_blank" rel="noopener noreferrer">loja</a>` : ''}<span class="dir">${money(w.price)}${w.parcels > 1 ? `<small>em ${w.parcels}x</small>` : ''}</span></li>`;
  }).join('');
  const nada = !S.transactions.length && !S.recurrences.length && !Number(S.settings.balance) && !S.futureIncomes.length;
  if (nada) return bloco('', vazio('Ainda não dá para projetar', 'Informe o saldo da conta e cadastre salário e contas fixas. Com isso o app calcula os próximos 12 meses.', `${botao('Informar saldo', 'saldo-form')} ${botao('Cadastrar conta fixa', 'rec-new', {}, 'claro')}`));
  return `<div class="duas"><div>${bloco('Saldo no fim de cada mês', `<p class="${neg ? 't-bad' : ''}">${neg ? `O saldo fica negativo em ${monthLong(neg)}.` : `O saldo fica positivo nos 12 meses e chega a ${money(fim.bal, 0)} em ${monthLong(fim.m)}.`}</p>
      ${colunas(rows.map(r => ({ m: r.m, v: r.bal, l: monthShort(r.m), act: 'proj-mes', rotulo: `${monthName(r.m)}: ${S.settings.hide ? '' : brl(r.bal)}` })), { altura: 170 })}
      <div class="rola"><table><thead><tr><th>Mês</th><th>Entra</th><th>Sai</th><th>Saldo</th></tr></thead><tbody>${rows.map(r => `<tr><td><button type="button" class="link" data-act="proj-mes" data-m="${r.m}">${monthShort(r.m)} ${r.m.slice(2, 4)}</button></td><td>${money(r.inc, 0)}</td><td>${money(r.out, 0)}</td><td class="${r.bal < 0 ? 't-bad' : ''}">${money(r.bal, 0)}</td></tr>`).join('')}</tbody></table></div>`)}</div>
    <div>${bloco('De onde parte', `<dl class="soma"><div><dt>Saldo hoje</dt><dd><button type="button" class="num-link money num" data-act="saldo-ver">${brl(M.saldo().valor)}</button></dd></div><div><dt>Dia a dia estimado por mês</dt><dd>${money(M.avgVariable())}</dd></div><div><dt>Guardar para metas por mês</dt><dd>${money(S.settings.goalsMonthly || 0)}</dd></div></dl><button type="button" class="link" data-act="settings">Mudar estimativas</button>`)}
    ${bloco('Desejos', `${abas('projecao', [['lista', 'Na lista'], ['comprado', 'Comprados'], ['arquivado', 'Arquivados']])}${desejos ? `<ul class="lista">${desejos}</ul>` : tab === 'lista' ? '<p class="nota">Cadastre algo que quer comprar e veja em que mês cabe.</p>' : '<p class="nota">Nada aqui.</p>'}`, { acao: botao('Novo', 'wish-new', {}, 'peq') })}</div></div>`;
}
