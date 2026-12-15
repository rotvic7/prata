'use strict';
/* importacao.js: trazer extrato, revisar o que o app não soube e desfazer. A leitura em si está em extrato.js. */

const chaveIt = it => it.chave ? `${it.kind}:${it.chave}` : `i:${it.i}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

async function abrirArquivo(file) {
  if (!file) return;
  if (file.name !== 'extrato-de-exemplo.csv') sairDemo(); // extrato de verdade vai para a conta de verdade
  try {
    const buf = await file.arrayBuffer();
    ui.imp = { arq: Extrato.lerArquivo(Extrato.decode(buf), file.name), op: {}, esc: {}, marca: {} };
    ui.imp.usarSaldo = !!(S.settings.balanceConfirmar && ui.imp.arq.saldo);
    prepararImp();
  } catch (err) { ui.imp = { erro: err.message, nome: file.name }; }
  ui.tabs.extrato = 'importar';
  if (route() !== 'extrato') location.hash = 'extrato'; else render();
}
// Refaz a prévia e devolve as escolhas já feitas.
function prepararImp() {
  const I = ui.imp;
  I.prev = Extrato.preparar(S, I.arq, I.op);
  for (const it of I.prev.itens) {
    const e = I.esc[chaveIt(it)];
    if (e && catOptions(it.kind).some(c => c[0] === e)) Object.assign(it, { cat: e, escolhido: true, revisar: false, confianca: 'alta', motivo: 'Você escolheu' });
    if (it.i in I.marca) it.incluir = I.marca[it.i];
  }
}

const selCat = (it, vazia) => `<select class="campo" data-imp-cat="${it.i}" aria-label="Categoria de ${esc(it.nome)}">${vazia ? '<option value="">Escolher categoria</option>' : ''}${optsHtml(catOptions(it.kind), vazia ? '' : it.cat)}</select>`;
const valIt = it => `<span class="money num ${it.kind === 'entrada' ? 't-good' : ''}">${it.kind === 'entrada' ? '+ ' : ''}${brl(it.amount)}</span>`;
function linhaImp(it) {
  return `<li class="imp ${it.incluir ? '' : 'fora'}"><input type="checkbox" data-imp-inc="${it.i}" ${it.incluir ? 'checked' : ''} aria-label="Incluir ${esc(it.nome)}"><span class="nome">${esc(it.nome)}<small>${fmtDate(it.date)}${it.parcela ? `, parcela ${it.parcela.n} de ${it.parcela.total}` : ''}. ${esc(it.motivo)}</small></span>${selCat(it)}${valIt(it)}</li>`;
}
function grupos(itens) {
  const g = new Map();
  for (const it of itens) { const k = chaveIt(it); if (!g.has(k)) g.set(k, []); g.get(k).push(it); }
  return [...g.values()].sort((a, b) => Calculo.sum(b) - Calculo.sum(a));
}

function viewExtrato() {
  const n = Extrato.fila(S).length, tab = ui.tabs.extrato;
  return abas('extrato', [['importar', 'Trazer arquivo'], ['revisar', n ? `Revisar <b class="conta-n">${n}</b>` : 'Revisar'], ['importacoes', 'Arquivos trazidos']])
    + (tab === 'revisar' ? viewRevisar() : tab === 'importacoes' ? viewImportacoes() : ui.imp?.prev ? viewPrevia() : viewSoltar());
}
function viewSoltar() {
  const I = ui.imp || {}, f = I.fim;
  return `${f ? `<section class="bloco"><h2>${f.novas || f.conciliadas ? 'Extrato gravado' : 'Nada novo neste arquivo'}</h2>
      <p>${f.novas ? `${plural(f.novas, 'lançamento novo', 'lançamentos novos')}. ` : ''}${f.conciliadas ? `${plural(f.conciliadas, 'já estava lançado à mão e foi ligado', 'já estavam lançados à mão e foram ligados')} ao banco. ` : ''}${f.revisar ? `${f.revisar === 1 ? 'Falta 1 para' : `Faltam ${f.revisar} para`} você dizer o que é.` : f.novas ? 'Todos classificados.' : 'Todas as linhas já estavam no app.'}</p>
      <div class="linha-btn">${f.revisar ? botao('Revisar agora', 'ir', { go: 'extrato', tab: 'revisar' }) : ''}${f.novas ? botao('Ver lançamentos', 'ver', { f: JSON.stringify({ importId: f.id }) }, 'claro') : ''}${f.novas ? botao('Desfazer', 'imp-del', { id: f.id }, 'claro') : ''}</div></section>` : ''}
    <label class="solte" id="solte"><input type="file" id="imp-file" ${/iP(hone|ad|od)/.test(navigator.userAgent) || navigator.standalone ? '' : 'accept=".ofx,.csv,.txt"'}>
      <b>Escolha o extrato ou solte aqui</b><span>OFX ou CSV, da conta ou do cartão. Nada é gravado antes de você conferir.</span></label>
    ${ui.demo ? `<div class="linha-btn">${botao('Usar um extrato de exemplo', 'demo-extrato', {}, 'claro')}</div>` : ''}
    ${I.erro ? `<p class="erro" role="alert">${esc(I.nome)}: ${esc(I.erro)}</p>` : ''}
    <details class="ajuda"><summary>Onde baixar o arquivo</summary><p>No app ou site do banco, abra o extrato e procure Exportar, Baixar ou Salvar como. Se houver escolha, prefira OFX: ele traz um código por lançamento. Baixe também a fatura do cartão, para as compras aparecerem uma a uma.</p><p>O arquivo é lido neste aparelho. Nenhuma descrição ou valor vai para fora.</p></details>`;
}

function viewPrevia() {
  const { arq, prev, op, usarSaldo } = ui.imp, I = prev.itens;
  const rev = I.filter(i => i.incluir && i.revisar && i.estado === 'nova'), ok = I.filter(i => i.estado === 'nova' && !rev.includes(i));
  const conc = I.filter(i => i.estado === 'concilia'), pos = I.filter(i => i.estado === 'possivel'), ex = I.filter(i => i.estado === 'existe');
  const inc = I.filter(i => i.incluir), novas = inc.filter(i => i.estado !== 'concilia'), tot = k => Calculo.sum(novas.filter(i => i.kind === k));
  const datas = I.map(i => i.date).sort();
  const porCat = {};
  for (const i of ok) (porCat[i.cat] ||= []).push(i);
  const blocoCat = Object.entries(porCat).sort((a, b) => Calculo.sum(b[1]) - Calculo.sum(a[1])).map(([id, l]) => `<details class="grupo" data-det="cat:${id}" ${ui.imp.abertos?.has(`cat:${id}`) ? 'open' : ''}><summary><span class="nome">${esc(catName(id))}<small>${plural(l.length, 'lançamento', 'lançamentos')}</small></span>${money(Calculo.sum(l))}</summary><ul class="lista">${l.map(linhaImp).join('')}</ul></details>`).join('');
  return `<section class="bloco"><header><h2>${esc(prev.nome || 'Extrato')}</h2>${botao('Trocar arquivo', 'imp-sair', {}, 'peq claro')}</header>
      <p>${plural(I.length, 'linha', 'linhas')}, de ${fmtDate(datas[0])} a ${fmtDate(datas[datas.length - 1])}.${prev.ignoradas ? ` ${plural(prev.ignoradas, 'linha não tinha', 'linhas não tinham')} data ou valor e ${prev.ignoradas === 1 ? 'ficou' : 'ficaram'} de fora.` : ''} Entram ${novas.length}: ${money(tot('saida'))} de saída e ${money(tot('entrada'))} de entrada.${ex.length ? ` ${plural(ex.length, 'já está', 'já estão')} no app.` : ''}</p>
      <div class="imp-op"><label>Conta <input class="campo" id="imp-conta" value="${esc(prev.conta)}" placeholder="ex.: Nubank"></label>
        <label class="check"><input type="checkbox" id="imp-cartao" ${prev.cartao ? 'checked' : ''}> <span>É fatura de cartão</span></label>
        <label class="check"><input type="checkbox" id="imp-inverter" ${prev.inverter ? 'checked' : ''}> <span>Trocar entrada por saída</span></label>
        ${arq.saldo && !prev.cartao ? `<label class="check"><input type="checkbox" id="imp-saldo" ${usarSaldo ? 'checked' : ''}> <span>Usar o saldo do extrato: ${brl(arq.saldo.valor)} em ${fmtDate(arq.saldo.data)}</span></label>` : ''}</div></section>
    ${rev.length ? bloco(`Precisa de você (${rev.length})`, `<p class="nota">Se preferir, grave agora e responda depois em Revisar.</p><ul class="lista">${grupos(rev).map(g => { const p = g[0]; return `<li class="imp duvida"><span class="nome">${esc(p.nome)}${g.length > 1 ? ` <em>${g.length} vezes</em>` : ''}<small>${fmtDate(p.date)}. ${esc(p.motivo)}${p.confianca === 'media' ? `. Sugestão: ${esc(catName(p.cat))}` : ''}</small></span>${p.confianca === 'media' ? botao(esc(catName(p.cat)), 'imp-aceita', { i: p.i }, 'peq claro') : ''}${selCat(p, true)}${g.length > 1 ? money(Calculo.sum(g)) : valIt(p)}</li>`; }).join('')}</ul>`) : ''}
    ${pos.length ? bloco(`Talvez repetidos (${pos.length})`, `<p class="nota">Parecem lançamentos que você já tem. Marque só os que forem outros.</p><ul class="lista">${pos.map(linhaImp).join('')}</ul>`) : ''}
    ${ok.length ? bloco(`Reconhecidos (${ok.length})`, blocoCat) : ''}
    ${conc.length ? bloco(`Você já lançou à mão (${conc.length})`, `<p class="nota">O app liga ao banco sem criar outro.</p><ul class="lista">${conc.map(linhaImp).join('')}</ul>`) : ''}
    <div class="barra-fim"><span>${inc.length ? `${plural(novas.length, 'lançamento novo', 'lançamentos novos')}${rev.length ? `, ${rev.length} a revisar` : ''}` : 'Nada novo para gravar'}</span>${inc.length ? botao('Gravar', 'imp-gravar') : botao('Fechar', 'imp-sair')}</div>`;
}
function gravarImp() {
  if (!ui.imp?.arq) return;
  prepararImp();
  const { prev, arq, usarSaldo } = ui.imp, agora = agoraISO();
  if (usarSaldo && arq.saldo && !prev.cartao && arq.saldo.data <= todayISO()) {
    ancorarSaldo(arq.saldo.valor, arq.saldo.data);
    // Movimento de meta mexe direto no saldo: os feitos depois da data do extrato são descontados aqui.
    const m = S.transactions.filter(t => t.goalId && t.date > arq.saldo.data).reduce((s, t) => s + Calculo.cents(t.amount), 0);
    S.settings.balance = Calculo.reais(Calculo.cents(S.settings.balance) - m);
  }
  const fim = Extrato.aplicar(S, prev, { uid, agora });
  ui.imp = { fim };
  if (fim.meses.length) ui.month = fim.meses[fim.meses.length - 1] > curMonth() ? curMonth() : fim.meses[fim.meses.length - 1];
  window.scrollTo(0, 0);
  commit();
}

/* ---------- revisar ---------- */
function viewRevisar() {
  const g = new Map();
  for (const t of Extrato.fila(S)) { const c = Extrato.chaveDe(t), k = c ? `${t.kind}:${c}` : t.id; if (!g.has(k)) g.set(k, []); g.get(k).push(t); }
  if (!g.size) return bloco('', vazio('Nada para revisar', 'Quando um extrato trouxer algo que o app não conhece, ele pergunta aqui.'));
  const l = [...g.values()].sort((a, b) => b.length - a.length || b[0].amount - a[0].amount);
  return `<p class="nota">Toque no que é. O app usa a resposta nos iguais e nos próximos extratos.</p>${l.slice(0, 12).map(ts => {
    const t = ts[0], certa = t.cat !== 'outros' && t.cat !== 'receitas' ? t.cat : '', f = catsFrequentes(t.kind, 6);
    const op = certa ? [certa, ...f.filter(x => x !== certa)].slice(0, 6) : f, sep = ui.separar === t.id;
    return `<section class="bloco rev" data-rev="${t.id}"><header><h2>${esc(t.desc)}</h2><span class="money num ${t.kind === 'entrada' ? 't-good' : ''}">${t.kind === 'entrada' ? '+ ' : ''}${brl(Calculo.sum(ts))}</span></header>
      <p class="nota">${ts.length > 1 ? `${ts.length} vezes, de ${fmtDate(ts[ts.length - 1].date)} a ${fmtDate(t.date)}` : fmtDate(t.date)}. ${esc(t.motivo || '')}.${t.bank ? ` No extrato: <span class="cru">${esc(t.bank.desc)}</span>` : ''}</p>
      ${sep ? `<ul class="lista">${ts.map(x => `<li><time>${fmtDate(x.date)}</time><span class="nome cru">${esc(x.bank?.desc || x.desc)}</span><select class="campo" data-rev-um="${x.id}" aria-label="Categoria de ${esc(x.desc)}"><option value="">Escolher categoria</option>${optsHtml(catOptions(x.kind), '')}</select>${money(x.amount)}</li>`).join('')}</ul>`
        : `<div class="chips cats">${op.map(id => `<button type="button" class="chip ${id === certa ? 'sug' : ''}" data-act="rev-cat" data-id="${t.id}" data-cat="${id}">${esc(catName(id))}</button>`).join('')}<select class="campo chip-sel" data-rev-sel="${t.id}" aria-label="Outra categoria"><option value="">Outra</option>${optsHtml(catOptions(t.kind), '')}</select></div>
      <p class="rev-fim">${ts.length > 1 ? `<button type="button" class="link" data-act="rev-separar" data-id="${t.id}">Classificar um por um</button>` : ''}<button type="button" class="link" data-act="tx-open" data-id="${t.id}">Mudar nome ou detalhes</button></p>`}</section>`;
  }).join('')}${l.length > 12 ? `<p class="nota">Mais ${l.length - 12} depois destes.</p>` : ''}`;
}
function classificar(id, c, sozinho = false) {
  if (!c) return;
  const r = Extrato.corrigir(S, id, c, { agora: agoraISO(), sozinho });
  commit();
  toast(r.n > 1 ? `${r.n} iguais em ${catName(c)}.` : `Foi para ${catName(c)}.`, 'Desfazer', () => { Extrato.desfazer(S); commit('Desfeito.'); });
}

function viewImportacoes() {
  const l = [...S.imports].reverse();
  return bloco('', l.length ? `<ul class="lista">${l.map(i => `<li><span class="nome">${esc(i.nome)}<small>${quandoTxt(i.em)}${i.conta ? `, ${esc(i.conta)}` : ''}${i.cartao ? ', fatura' : ''}</small></span>${i.novas ? `<button type="button" class="link" data-act="ver" data-f="${esc(JSON.stringify({ importId: i.id }))}">${plural(i.novas, 'novo', 'novos')}</button>` : '<span class="nota">0 novos</span>'}${botao('Desfazer', 'imp-del', { id: i.id }, 'peq claro')}</li>`).join('')}</ul>` : vazio('Nenhum arquivo ainda', 'Cada extrato que você trouxer aparece aqui e pode ser desfeito.'));
}
