'use strict';
/* formularios.js: janelas, lançamento rápido, cadastros, ajustes, cópias e PIN. */

/* ---------- janela ---------- */
let antesDaJanela = null;
function openModal(title, html) {
  if ($('#modal').hidden) antesDaJanela = document.activeElement;
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  $('#modal').hidden = false;
  document.body.classList.add('com-janela');
  $('#modal-body').scrollTop = 0;
  ($('#modal-body input:not([type=hidden]):not([type=checkbox]), #modal-body select, #modal-body button') || $('#modal-close')).focus();
}
function closeModal() {
  $('#modal').hidden = true; $('#modal-body').innerHTML = '';
  document.body.classList.remove('com-janela');
  if (antesDaJanela?.isConnected) antesDaJanela.focus();
  antesDaJanela = null;
  if (refreshView) { refreshView = false; render(); }
}
// Tab não sai da janela aberta.
function prenderTab(e) {
  const f = $$('button, input:not([type=hidden]), select, textarea, a[href], summary', $('#modal .modal')).filter(x => !x.disabled && x.offsetParent);
  if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
}

const optsHtml = (lista, v) => lista.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('');
const segHtml = (nome, lista, v, cls = '') => `<div class="seg ${cls}" role="group">${lista.map(([a, b]) => `<button type="button" data-seg="${nome}" data-v="${esc(a)}" aria-pressed="${String(a) === String(v)}" class="${String(a) === String(v) ? 'on' : ''}">${esc(b)}</button>`).join('')}</div>`;

function formModal({ title, fields, values = {}, submit = 'Salvar', onSubmit, onDelete, deleteLabel = 'Excluir', confirmar = 'Excluir? Não dá para desfazer.', extra = '' }) {
  openModal(title, `<form class="form" id="fm" novalidate>${fields.map(f => {
    const v = values[f.name] ?? f.value ?? '', id = `f-${f.name}`;
    let input;
    if (f.type === 'select') input = `<select class="campo" id="${id}" name="${f.name}">${optsHtml(f.options, v)}</select>`;
    else if (f.type === 'seg') input = `<input type="hidden" name="${f.name}" value="${esc(v)}">${segHtml(f.name, f.options, v, f.cls)}`;
    else if (f.type === 'checkbox') input = `<label class="check"><input type="checkbox" name="${f.name}" ${v ? 'checked' : ''}> <span>${esc(f.text || '')}</span></label>`;
    else if (f.type === 'textarea') input = `<textarea class="campo" id="${id}" name="${f.name}" placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`;
    else if (f.type === 'money') input = `<input class="campo num" id="${id}" name="${f.name}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${v === '' ? '' : esc(nf2.format(Number(v) || 0))}">`;
    else input = `<input class="campo" id="${id}" type="${f.type || 'text'}" name="${f.name}" value="${esc(v)}" autocomplete="off" placeholder="${esc(f.placeholder || '')}" ${f.min != null ? `min="${f.min}"` : ''} ${f.sugestoes ? `list="${id}-l"` : ''}>${f.sugestoes ? `<datalist id="${id}-l">${f.sugestoes.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
    return `<div class="field ${f.full ? 'full' : ''}" data-field="${f.name}">${f.label ? `<label for="${id}">${esc(f.label)}</label>` : ''}${input}${f.hint ? `<small>${f.hint}</small>` : ''}<em class="erro" hidden></em></div>`;
  }).join('')}${extra}
    <div class="form-fim">${onDelete ? `<button type="button" class="btn perigo" id="fm-del">${deleteLabel}</button>` : ''}<button type="button" class="btn claro" data-act="modal-close">Cancelar</button><button class="btn" type="submit">${submit}</button></div></form>`);
  const form = $('#fm');
  const read = () => {
    const o = {};
    for (const f of fields) {
      const el = form.elements[f.name];
      if (!el || el.disabled) continue;
      o[f.name] = f.type === 'checkbox' ? el.checked : f.type === 'money' ? parseMoney(el.value) : f.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value;
    }
    return o;
  };
  const refresh = () => {
    const v = read();
    for (const f of fields) if (f.show) { const some = !f.show(v); $(`[data-field="${f.name}"]`, form).hidden = some; form.elements[f.name].disabled = some; }
  };
  const erro = (nome, msg) => { const c = $(`[data-field="${nome}"]`, form), e = $('.erro', c); e.textContent = msg; e.hidden = false; c.classList.add('com-erro'); form.elements[nome].focus?.(); };
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-seg]'); if (!b) return;
    form.elements[b.dataset.seg].value = b.dataset.v;
    $$(`[data-seg="${b.dataset.seg}"]`, form).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    fields.find(f => f.name === b.dataset.seg)?.onChange?.(b.dataset.v, form);
    refresh();
  });
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  form.addEventListener('submit', e => {
    e.preventDefault();
    $$('.com-erro', form).forEach(c => { c.classList.remove('com-erro'); $('.erro', c).hidden = true; });
    const o = read();
    for (const f of fields) {
      if (!f.required || !(f.name in o)) continue;
      if (f.type === 'money' ? !(o[f.name] > 0) : !String(o[f.name]).trim()) return erro(f.name, f.type === 'money' ? 'Informe um valor maior que zero.' : 'Preencha este campo.');
    }
    if (onSubmit(o, erro) !== false && $('#fm') === form) closeModal();
  });
  if (onDelete) $('#fm-del').addEventListener('click', () => { if (confirmar && !confirm(confirmar)) return; if (onDelete() !== false && $('#fm') === form) closeModal(); });
  refresh();
  return form;
}

/* ---------- categorias em formulários ---------- */
const gasta = c => ['fixo', 'variavel'].includes(c.type);
// Na entrada, categoria de gasto significa devolução: o valor abate do gasto.
const catOptions = kind => kind === 'entrada'
  ? [...S.categories.filter(c => ['receita', 'ignorar'].includes(c.type)).map(c => [c.id, c.name]), ...S.categories.filter(c => gasta(c) || c.type === 'guardado').map(c => [c.id, `${gasta(c) ? 'Devolução' : 'Resgate'}: ${c.name}`])]
  : S.categories.filter(c => c.type !== 'receita' && c.id !== 'metas').map(c => [c.id, c.name]);
// As mais usadas nos últimos 120 dias vêm primeiro.
function catsFrequentes(kind, n = 8) {
  const de = addDays(todayISO(), -120), uso = {};
  for (const t of S.transactions) if (t.kind === kind && t.date >= de && !t.review) uso[t.cat] = (uso[t.cat] || 0) + 1;
  const base = kind === 'entrada' ? ['receitas', 'transferencia'] : ['mercado', 'ifood', 'delivery', 'transporte', 'compras', 'lazer', 'saude', 'assinaturas', 'contas', 'anuncios'];
  return [...new Set([...base.map((id, i) => [id, (uso[id] || 0) + (base.length - i) / 100]).concat(Object.entries(uso)).sort((a, b) => b[1] - a[1]).map(x => x[0])])]
    .filter(id => cat(id) && id !== 'metas' && (kind === 'entrada' ? ['receita', 'ignorar'].includes(catType(id)) : catType(id) !== 'receita')).slice(0, n);
}
const defaultDate = () => ui.month === curMonth() ? todayISO() : `${ui.month}-01`;
const agoraISO = () => new Date().toISOString();
const projOptions = () => [['', 'Sem projeto'], ...S.ads.projetos.map(p => [p.id, p.nome])];
const PLATAFORMAS = ['Meta Ads', 'Google Ads', 'TikTok Ads', 'Kwai Ads', 'Outra'];

/* ---------- lançamento rápido: valor, categoria, pronto ---------- */
function rapido(pre = {}) {
  sairDemo();
  const st = { kind: 'saida', date: defaultDate(), card: !!ui.cartao, ...pre };
  openModal('Novo lançamento', `<form id="rap" class="rap" novalidate>
      <div class="rap-linha"><div class="seg" role="group" aria-label="Tipo"><button type="button" data-k="saida">Gastei</button><button type="button" data-k="entrada">Recebi</button></div>
        <div class="seg" role="group" aria-label="Pago com" id="rap-pago"><button type="button" data-c="">Conta</button><button type="button" data-c="1">Cartão</button></div></div>
      <label class="rap-valor"><span>R$</span><input id="rap-v" class="num" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Valor"></label>
      <div class="rap-linha"><input class="campo" id="rap-d" autocomplete="off" placeholder="Onde? (opcional)" aria-label="Onde"><input class="campo" id="rap-dt" type="date" value="${st.date}" aria-label="Data"></div>
      <p class="nota" id="rap-dica" aria-live="polite">Toque na categoria para salvar.</p>
      <div class="chips cats" id="rap-cats"></div>
      <div class="form-fim"><button type="button" class="link" id="rap-mais">Repetir, parcelar ou detalhar</button></div></form>`);
  const v = $('#rap-v'), d = $('#rap-d');
  let sug = null, todas = false;
  const pinta = () => {
    $$('[data-k]', $('#rap')).forEach(b => { b.classList.toggle('on', b.dataset.k === st.kind); b.setAttribute('aria-pressed', b.dataset.k === st.kind); });
    $$('[data-c]', $('#rap')).forEach(b => { b.classList.toggle('on', !!b.dataset.c === st.card); b.setAttribute('aria-pressed', !!b.dataset.c === st.card); });
    $('#rap-pago').hidden = st.kind === 'entrada';
    sug = d.value.trim().length > 2 ? Extrato.identificar({ desc: d.value, date: st.date, cents: st.kind === 'saida' ? -1 : 1 }, S) : null;
    if (sug?.confianca === 'baixa') sug = null;
    const ids = todas ? catOptions(st.kind).map(c => c[0]) : catsFrequentes(st.kind);
    const l = sug ? [sug.cat, ...ids.filter(x => x !== sug.cat)] : ids;
    $('#rap-cats').innerHTML = l.map(id => `<button type="button" class="chip ${sug?.cat === id ? 'sug' : ''}" data-cat="${id}">${esc(catName(id))}</button>`).join('') + (todas ? '' : '<button type="button" class="chip mais" data-todas>Mais</button>');
    $('#rap-dica').textContent = sug ? `${sug.motivo}. Enter salva em ${catName(sug.cat)}.` : 'Toque na categoria para salvar.';
  };
  const salva = id => {
    const amount = parseMoney(v.value);
    if (!(amount > 0)) { $('#rap-dica').textContent = 'Digite o valor primeiro.'; v.focus(); return; }
    const t = { id: uid('tx'), source: 'manual', date: $('#rap-dt').value || st.date, desc: d.value.trim() || catName(id), amount, kind: st.kind, cat: id, account: '', addedAt: agoraISO() };
    if (st.kind === 'saida' && st.card) t.card = true;
    if (id === 'anuncios') t.plataforma = sug?.plataforma || '';
    ui.cartao = st.card;
    S.transactions.push(t);
    closeModal(); commit();
    toast(`${brl(amount)} em ${catName(id)}.`, 'Desfazer', () => { S.transactions = S.transactions.filter(x => x.id !== t.id); commit('Lançamento desfeito.'); });
  };
  $('#rap').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) { st.kind = b.dataset.k; todas = false; pinta(); }
    else if ('c' in b.dataset) { st.card = !!b.dataset.c; pinta(); }
    else if (b.dataset.cat) salva(b.dataset.cat);
    else if ('todas' in b.dataset) { todas = true; pinta(); }
    else if (b.id === 'rap-mais') txForm(null, { kind: st.kind, date: $('#rap-dt').value || st.date, card: st.card, amount: parseMoney(v.value) || '', desc: d.value, cat: sug?.cat || (st.kind === 'entrada' ? 'receitas' : 'outros') });
  });
  $('#rap').addEventListener('submit', e => e.preventDefault());
  v.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); d.focus(); } });
  d.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (sug) salva(sug.cat); else $('#rap-cats button').focus(); } });
  d.addEventListener('input', pinta);
  pinta(); v.focus();
}

/* ---------- lançamento completo ---------- */
function txForm(t = null, pre = {}) {
  const novo = !t, v = t ? { ...t, amount: Math.abs(t.amount), card: !!t.card } : { kind: 'saida', date: defaultDate(), cat: 'outros', mode: 'unico', parcels: 2, ...pre };
  if (t?.goalId) return metaTxForm(t);
  const n = novo ? 0 : Extrato.iguais(S, t).length, chave = novo ? '' : Extrato.chaveDe(t);
  const cats = catOptions(v.kind);
  if (v.cat && !cats.some(c => c[0] === v.cat)) cats.unshift([v.cat, catName(v.cat)]);
  formModal({
    title: novo ? 'Lançamento detalhado' : t.review ? 'O que é este lançamento?' : 'Editar lançamento', values: v,
    fields: [
      { name: 'kind', type: 'seg', full: true, options: [['saida', 'Saiu'], ['entrada', 'Entrou']], onChange: (k, form) => { form.elements.cat.innerHTML = optsHtml(catOptions(k), k === 'entrada' ? 'receitas' : 'outros'); } },
      { name: 'amount', label: 'Valor', type: 'money', required: true },
      { name: 'date', label: 'Data', type: 'date', required: true },
      { name: 'desc', label: 'Nome', full: true, placeholder: 'ex.: Mercado do mês', required: true, hint: t?.bank ? `No extrato: ${esc(t.bank.desc)}` : '' },
      { name: 'cat', label: 'Categoria', type: 'select', options: cats, hint: t?.motivo ? esc(t.motivo) : '' },
      { name: 'account', label: 'Conta', placeholder: 'ex.: Nubank' },
      ...(n || chave ? [{ name: 'todos', type: 'checkbox', full: true, value: true, text: n ? `Usar nome e categoria nos outros ${n} iguais e nos próximos extratos` : 'Usar nome e categoria nos próximos extratos' }] : []),
      { name: 'plataforma', label: 'Plataforma', type: 'select', options: [['', 'Não informada'], ...[...new Set([...PLATAFORMAS, t?.plataforma].filter(Boolean))].map(p => [p, p])], show: o => o.cat === 'anuncios' },
      { name: 'projeto', label: 'Projeto', type: 'select', options: projOptions(), show: o => cat(o.cat)?.grupo === 'negocio' },
      ...(novo ? [
        { name: 'mode', label: 'Repetição', type: 'seg', full: true, options: [['unico', 'Só uma vez'], ['mensal', 'Todo mês'], ['parcelado', 'Parcelado']] },
        { name: 'parcels', label: 'Número de parcelas', type: 'number', min: 2, show: o => o.mode === 'parcelado', hint: 'O valor acima é o total da compra.' }
      ] : []),
      { name: 'card', type: 'checkbox', text: 'Foi no cartão de crédito', full: true, show: o => o.kind === 'saida' && (!o.mode || o.mode === 'unico') }
    ],
    onSubmit: (o, erro) => {
      const desc = o.desc.trim();
      if (novo && o.mode === 'mensal') {
        S.recurrences.push({ id: uid('rec'), name: desc, amount: o.amount, day: +o.date.slice(8), cat: o.cat, kind: o.kind, start: mkOf(o.date), end: null, active: true });
        return commit('Conta fixa criada.');
      }
      if (novo && o.mode === 'parcelado') {
        const q = o.parcels, totalCents = Math.round(o.amount * 100);
        if (o.kind !== 'saida') { erro('amount', 'Parcelado só vale para o que saiu.'); return false; }
        if (!Number.isSafeInteger(q) || q < 2 || q > 120) { erro('parcels', 'Informe de 2 a 120 parcelas.'); return false; }
        if (totalCents < q) { erro('amount', 'Cada parcela precisa ter pelo menos R$ 0,01.'); return false; }
        S.installments.push({ id: uid('inst'), name: desc, totalCents, count: q, first: mkOf(o.date), day: +o.date.slice(8), cat: o.cat });
        return commit(`Compra em ${q} parcelas criada.`);
      }
      const data = { date: o.date, desc, amount: o.amount, kind: o.kind, cat: o.cat, account: o.account.trim() };
      const alvo = novo ? { id: uid('tx'), source: 'manual', addedAt: agoraISO() } : S.transactions.find(x => x.id === t.id);
      let outros = 0;
      if (!novo && o.kind === t.kind && (t.review || o.cat !== t.cat || desc !== t.desc)) outros = Extrato.corrigir(S, t.id, o.cat, { agora: agoraISO(), nome: desc, sozinho: !o.todos }).n - 1;
      Object.assign(alvo, data); delete alvo.review;
      if (o.card) alvo.card = true; else delete alvo.card;
      for (const k of ['plataforma', 'projeto']) if (o[k]) alvo[k] = o[k]; else delete alvo[k];
      if (novo) S.transactions.push(alvo);
      commit(novo ? 'Lançamento salvo.' : outros ? `Atualizado aqui e em mais ${outros}.` : 'Lançamento atualizado.');
    },
    onDelete: novo ? null : () => { S.transactions = S.transactions.filter(x => x.id !== t.id); commit('Lançamento excluído.'); }
  });
}
// Movimento de meta: mudar o valor ajusta a meta e o saldo juntos.
function metaTxForm(t) {
  const g = S.goals.find(x => x.id === t.goalId);
  formModal({
    title: t.amount > 0 ? 'Valor guardado na meta' : 'Valor retirado da meta', values: { amount: Math.abs(t.amount), date: t.date },
    fields: [{ name: 'amount', label: 'Valor', type: 'money', required: true }, { name: 'date', label: 'Data', type: 'date', required: true }],
    onSubmit: (o, erro) => {
      const novo = Math.sign(t.amount) * o.amount, dif = Calculo.cents(novo) - Calculo.cents(t.amount);
      if (g && Calculo.cents(g.saved) + dif < 0) { erro('amount', 'A meta ficaria negativa.'); return false; }
      if (g) g.saved = Calculo.reais(Calculo.cents(g.saved) + dif);
      S.settings.balance = Calculo.reais(Calculo.cents(S.settings.balance) - dif);
      Object.assign(S.transactions.find(x => x.id === t.id), { amount: novo, date: o.date });
      commit('Meta e saldo atualizados.');
    },
    onDelete: () => { Metas.undoGoalTransaction(S, t); S.transactions = S.transactions.filter(x => x.id !== t.id); commit('Movimento excluído. O valor voltou para o saldo.'); }
  });
}

/* ---------- contas fixas, parcelas, ganhos ---------- */
function recForm(r = null, pre = {}) {
  const novo = !r;
  const v = r || { kind: 'saida', day: 10, cat: 'assinaturas', start: ui.month, active: true, ...pre };
  formModal({
    title: novo ? 'Nova conta fixa' : 'Editar conta fixa', values: { ...v, end: v.end || '' },
    fields: [
      { name: 'kind', type: 'seg', full: true, options: [['saida', 'Conta ou assinatura'], ['entrada', 'Salário ou entrada fixa']], onChange: (k, form) => { form.elements.cat.innerHTML = optsHtml(catOptions(k), k === 'entrada' ? 'receitas' : 'assinaturas'); } },
      { name: 'name', label: 'Nome', full: true, placeholder: 'ex.: Netflix', required: true },
      { name: 'amount', label: 'Valor por mês', type: 'money', required: true },
      { name: 'day', label: 'Dia do vencimento', type: 'number', min: 1, required: true },
      { name: 'passado', type: 'checkbox', full: true, text: 'Corrigir também os meses passados', show: o => !novo && r.start < curMonth() && o.amount !== r.amount, hint: 'Sem marcar, o valor novo vale deste mês em diante.' },
      { name: 'cat', label: 'Categoria', type: 'select', options: catOptions(v.kind) },
      { name: 'start', label: 'Começa em', type: 'month' },
      { name: 'end', label: 'Termina em (opcional)', type: 'month' },
      { name: 'active', type: 'checkbox', text: 'Ativa', full: true }
    ],
    onSubmit: (o, erro) => {
      const day = Number(o.day);
      if (!Number.isInteger(day) || day < 1 || day > 31) { erro('day', 'Use um dia de 1 a 31.'); return false; }
      if (o.end && o.end < (o.start || curMonth())) { erro('end', 'O fim vem antes do começo.'); return false; }
      const data = { name: o.name.trim(), day, cat: o.cat, kind: o.kind, active: o.active, end: o.end || null };
      if (novo) S.recurrences.push({ id: uid('rec'), ...data, amount: o.amount, start: o.start || curMonth() });
      else {
        const alvo = S.recurrences.find(x => x.id === r.id);
        if (o.amount !== r.amount && !o.passado && r.start < curMonth() && (!data.end || data.end >= curMonth())) Object.assign(Extrato.mudarValor(S, alvo, o.amount, curMonth(), uid), data);
        else Object.assign(alvo, data, { amount: o.amount, start: o.start || alvo.start });
      }
      commit('Conta fixa salva.');
    },
    confirmar: 'Excluir esta conta fixa? Os pagamentos já lançados ficam.',
    onDelete: novo ? null : () => { S.recurrences = S.recurrences.filter(x => x.id !== r.id); S.transactions.forEach(t => { if (t.recId === r.id) { delete t.recId; delete t.recMonth; } }); commit('Conta fixa excluída.'); }
  });
}
function pagarRec(id) {
  const r = S.recurrences.find(x => x.id === id), m = ui.month, venc = Calculo.inMonth(m, r.day), date = venc > todayISO() ? todayISO() : venc;
  const t = { id: uid('tx'), date, desc: r.name, amount: r.amount, kind: r.kind, cat: r.cat, account: '', source: 'manual', recId: r.id, recMonth: m, addedAt: agoraISO() };
  S.transactions.push(t); commit();
  toast(`${r.name}: ${r.kind === 'entrada' ? 'recebida' : 'paga'} em ${fmtDate(date)}.`, 'Desfazer', () => { S.transactions = S.transactions.filter(x => x.id !== t.id); commit(); });
}
function instForm(i = null) {
  const novo = !i, min = i?.count === 1 ? 1 : 2;
  formModal({
    title: novo ? 'Nova compra parcelada' : 'Editar parcelamento', values: i ? { ...i, total: instTotalCents(i) / 100 } : { first: curMonth(), count: 10, day: 10, cat: 'compras' },
    fields: [
      { name: 'name', label: 'O que foi comprado', full: true, required: true },
      { name: 'total', label: 'Valor total', type: 'money', required: true },
      { name: 'count', label: 'Parcelas', type: 'number', min, required: true },
      { name: 'first', label: 'Primeira parcela em', type: 'month' },
      { name: 'day', label: 'Dia', type: 'number', min: 1 },
      { name: 'cat', label: 'Categoria', type: 'select', options: catOptions('saida'), full: true }
    ],
    onSubmit: (o, erro) => {
      const totalCents = Math.round(o.total * 100);
      if (!Number.isSafeInteger(o.count) || o.count < min) { erro('count', `Informe pelo menos ${min}.`); return false; }
      if (totalCents < o.count) { erro('total', 'Cada parcela precisa ter pelo menos R$ 0,01.'); return false; }
      const data = { name: o.name.trim(), totalCents, count: o.count, first: o.first || curMonth(), day: clamp(Number(o.day) || 10, 1, 31), cat: o.cat };
      if (novo) S.installments.push({ id: uid('inst'), ...data }); else { const a = S.installments.find(x => x.id === i.id); Object.assign(a, data); delete a.parcel; }
      commit('Parcelamento salvo.');
    },
    onDelete: novo ? null : () => { S.installments = S.installments.filter(x => x.id !== i.id); S.transactions.forEach(t => { if (t.instId === i.id) { delete t.instId; delete t.instN; } }); commit('Parcelamento excluído.'); }
  });
}
function futForm(f = null) {
  const novo = !f;
  formModal({
    title: novo ? 'Novo ganho futuro' : 'Editar ganho futuro', values: f || { month: addMonths(curMonth(), 1) },
    fields: [
      { name: 'name', label: 'De onde vem', full: true, placeholder: 'ex.: Projeto do cliente X', required: true },
      { name: 'amount', label: 'Valor', type: 'money', required: true }, { name: 'month', label: 'Mês previsto', type: 'month' }, { name: 'note', label: 'Observação', full: true }
    ],
    onSubmit: o => {
      const data = { name: o.name.trim(), amount: o.amount, month: o.month || curMonth(), note: o.note.trim() };
      if (novo) S.futureIncomes.push({ id: uid('fut'), status: 'previsto', ...data }); else Object.assign(S.futureIncomes.find(x => x.id === f.id), data);
      commit('Ganho futuro salvo.');
    },
    onDelete: novo ? null : () => { S.futureIncomes = S.futureIncomes.filter(x => x.id !== f.id); commit('Ganho futuro excluído.'); }
  });
}
function receberFut(id) {
  const f = S.futureIncomes.find(x => x.id === id);
  f.status = 'recebido';
  S.transactions.push({ id: uid('tx'), date: todayISO(), desc: f.name, amount: f.amount, kind: 'entrada', cat: 'receitas', account: '', source: 'manual', addedAt: agoraISO() });
  commit(`${brl(f.amount)} entrou hoje.`);
}

/* ---------- metas, reserva, investimentos, desejos ---------- */
function goalForm(g = null) {
  const novo = !g;
  formModal({
    title: novo ? 'Nova meta' : 'Editar meta', values: g || { priority: !S.goals.length },
    fields: [
      { name: 'name', label: 'Nome', full: true, placeholder: 'ex.: Viagem ao Chile', required: true },
      { name: 'target', label: 'Quanto precisa', type: 'money', required: true },
      // Só na criação: depois, o total muda por Guardar valor, que deixa histórico.
      ...(novo ? [{ name: 'saved', label: 'Já guardado', type: 'money' }] : []),
      { name: 'deadline', label: 'Até quando', type: 'date' },
      { name: 'image', label: 'Link de uma foto (opcional)', placeholder: 'https://' },
      { name: 'priority', type: 'checkbox', text: 'Mostrar na tela do mês', full: true }
    ],
    onSubmit: o => {
      if (o.priority) S.goals.forEach(x => { x.priority = false; });
      const data = { name: o.name.trim(), target: o.target, deadline: o.deadline, image: /^https?:\/\//.test(o.image.trim()) ? o.image.trim() : '', priority: o.priority };
      if (novo) S.goals.push({ id: uid('goal'), ...data, saved: o.saved || 0 }); else Object.assign(S.goals.find(x => x.id === g.id), data);
      commit('Meta salva.');
    },
    confirmar: g?.saved > 0 ? '' : 'Excluir a meta?',
    onDelete: novo ? null : () => {
      if (g.saved > 0) { excluirMeta(g); return false; }
      S.goals = S.goals.filter(x => x.id !== g.id); commit('Meta excluída.');
    }
  });
}
function excluirMeta(g) {
  openModal(`Excluir ${g.name}`, `<p>Esta meta tem ${money(g.saved)} guardados. Para onde foi esse dinheiro?</p><div class="pilha-btn">
    ${botao(`Voltou para a conta: somar ${brl(g.saved)} ao saldo`, 'goal-del', { id: g.id, volta: 1 })}${botao('Já usei o dinheiro: só excluir', 'goal-del', { id: g.id }, 'claro')}${botao('Manter a meta', 'modal-close', {}, 'claro')}</div>`);
}
function guardarMeta(id) {
  const g = S.goals.find(x => x.id === id), p = M.planoMeta(g);
  formModal({
    title: g.name, submit: 'Salvar', values: { acao: 'guardar', v: '' },
    fields: [
      { name: 'acao', type: 'seg', full: true, options: [['guardar', 'Guardar'], ['retirar', 'Retirar']] },
      { name: 'v', label: 'Valor', type: 'money', full: true, required: true, hint: p.precisa && p.falta ? `Para o prazo: ${brl(p.precisa)} por mês.` : `Guardado: ${brl(g.saved)}` }
    ],
    // Vira lançamento da categoria Metas: baixa o saldo, entra no fluxo e fica no histórico da meta.
    onSubmit: (o, erro) => {
      try { Metas.moveGoal(S, g.id, o.acao === 'retirar' ? -o.v : o.v, { date: todayISO(), id: uid('tx') }); }
      catch (err) { erro('v', err.message); return false; }
      commit(o.acao === 'retirar' ? 'Valor voltou para o saldo.' : 'Guardado na meta.');
    }
  });
}
function wishForm(w = null) {
  const novo = !w, meses = Array.from({ length: 12 }, (_, k) => addMonths(curMonth(), k));
  if (w?.month && !meses.includes(w.month)) meses.unshift(w.month);
  formModal({
    title: novo ? 'Novo desejo' : 'Editar desejo', values: w || { parcels: 1, status: 'lista', month: '' },
    fields: [
      { name: 'name', label: 'O que você quer', full: true, placeholder: 'ex.: Fone de ouvido', required: true },
      { name: 'price', label: 'Preço total', type: 'money', required: true }, { name: 'parcels', label: 'Parcelas', type: 'number', min: 1 },
      { name: 'month', label: 'Quando comprar', type: 'select', options: [['', 'Ainda não escolhi'], ...meses.map(m => [m, monthName(m)])], hint: 'Com um mês escolhido, entra na projeção.' },
      { name: 'status', label: 'Situação', type: 'select', options: [['lista', 'Na lista'], ['comprado', 'Comprado'], ['arquivado', 'Arquivado']] },
      { name: 'link', label: 'Link da loja (opcional)', full: true, placeholder: 'https://' }
    ],
    onSubmit: o => {
      const data = { name: o.name.trim(), price: o.price, parcels: Math.max(1, Math.floor(Number(o.parcels)) || 1), month: o.month, status: o.status, link: o.link.trim() };
      if (novo) S.wishes.push({ id: uid('wish'), ...data }); else Object.assign(S.wishes.find(x => x.id === w.id), data);
      commit('Desejo salvo.');
    },
    onDelete: novo ? null : () => { S.wishes = S.wishes.filter(x => x.id !== w.id); commit('Desejo excluído.'); }
  });
}
// "Saldos em bancos": a lista mora em S.investments, para as bases antigas continuarem valendo.
const BANCOS = ['Nubank', 'Itaú', 'Bradesco', 'Banco do Brasil', 'Caixa', 'Santander', 'Inter', 'C6 Bank', 'PicPay', 'Mercado Pago', 'PagBank', 'BTG Pactual', 'XP', 'Rico', 'Binance', 'Mercado Bitcoin'];
const tipoSaldo = i => TIPOS_SALDO[i.tipo] ? i.tipo : 'outro';
const nomeConta = () => S.settings.bankName || 'Conta do dia a dia';
function invForm(i = null) {
  const novo = !i, ap = M.aportes(), atual = M.saldo().valor, investe = o => !['conta', 'dinheiro'].includes(o.tipo);
  // Sem banco informado, a primeira conta corrente pode ser a própria conta do dia a dia: evita contar duas vezes.
  const perguntaConta = novo && !S.settings.bankName;
  formModal({
    title: novo ? 'Adicionar saldo' : 'Atualizar saldo',
    values: i ? { ...i, tipo: i.tipo || (/cripto|bitcoin/i.test(i.kind) ? 'cripto' : /renda fixa|cdb|tesouro/i.test(`${i.kind} ${i.name}`) ? 'cdb' : 'outro'), value: Math.abs(i.value), neg: i.value < 0 } : { tipo: 'conta', principal: true, dentro: '' },
    fields: [
      { name: 'tipo', label: 'Onde está o dinheiro', type: 'seg', cls: 'grade', full: true, options: Object.entries(TIPOS_SALDO).map(([k, [n]]) => [k, n]) },
      { name: 'name', label: 'Nome do banco, corretora ou app', full: true, placeholder: 'ex.: Nubank', sugestoes: BANCOS, show: o => o.tipo !== 'dinheiro' },
      { name: 'value', label: 'Saldo hoje', type: 'money', full: true },
      { name: 'neg', type: 'checkbox', full: true, text: 'A conta está no negativo', show: o => o.tipo === 'conta' },
      ...(perguntaConta ? [{ name: 'principal', type: 'checkbox', full: true, text: `É a conta que uso no dia a dia${atual ? `, que hoje marca ${brl(atual)} no app` : ''}`, hint: 'O app soma o que entra e desconta o que sai dela.', show: o => o.tipo === 'conta' }] : []),
      { name: 'dentro', label: 'Esse dinheiro faz parte de', type: 'select', full: true, options: [['', 'Nenhuma das duas'], ['reserva', 'Minha reserva de emergência'], ['metas', 'Minhas metas']], hint: 'Assim o mesmo dinheiro não é somado duas vezes.', show: investe },
      ...(ap.itens.length ? [{ name: 'inclui', type: 'checkbox', full: true, value: true, text: `Os saldos cadastrados já incluem os ${brl(ap.valor)} aplicados depois`, show: investe }] : [])
    ],
    onSubmit: (o, erro) => {
      const name = (o.name || '').trim() || (o.tipo === 'dinheiro' ? 'Dinheiro vivo' : '');
      if (!name) { erro('name', 'Diga o nome do banco, da corretora ou do app.'); return false; }
      if (Calculo.lerCentavos($('#f-value').value) == null) { erro('value', 'Digite um valor, como 1.250,00.'); return false; }
      const value = (o.neg ? -1 : 1) * Math.abs(o.value);
      if (o.principal) { S.settings.bankName = name; ancorarSaldo(value, todayISO()); commit('Saldo salvo.'); return; }
      const data = { tipo: o.tipo, name, value, dentro: o.dentro || '', updated: todayISO() };
      if (novo) S.investments.push({ id: uid('inv'), ...data }); else Object.assign(S.investments.find(x => x.id === i.id), data);
      if (o.inclui) { S.settings.investDate = todayISO(); S.settings.investAt = agoraISO(); }
      commit('Saldo salvo.');
    },
    confirmar: 'Excluir este saldo da lista? Os lançamentos continuam.',
    onDelete: novo ? null : () => { S.investments = S.investments.filter(x => x.id !== i.id); commit('Saldo removido.'); }
  });
}
function reservaForm() {
  formModal({
    title: 'Reserva de emergência', values: { saved: M.reserva().valor, targetMonths: S.emergency.targetMonths },
    fields: [{ name: 'saved', label: 'Valor guardado hoje', type: 'money' }, { name: 'targetMonths', label: 'Alvo em meses de contas', type: 'number', min: 1 }],
    onSubmit: o => { S.emergency = { saved: o.saved, targetMonths: Math.max(1, Number(o.targetMonths) || 6), date: todayISO(), at: agoraISO() }; commit('Reserva atualizada.'); }
  });
}

/* ---------- categorias ---------- */
function catForm(c = null) {
  const novo = !c, fixa = !novo && (c.id === 'metas' || DEFAULT_CATS.some(d => d.id === c.id));
  formModal({
    title: novo ? 'Nova categoria' : c.name, values: c ? { ...c, grupo: c.grupo || '', budget: c.budget || '' } : { type: 'variavel', grupo: '' },
    fields: [
      { name: 'budget', label: 'Limite por mês', type: 'money', full: true, show: o => o.type === 'variavel' || o.type === 'fixo', hint: 'Vazio fica sem limite.' },
      { name: 'name', label: 'Nome', required: true },
      { name: 'type', label: 'Tipo', type: 'select', options: [['variavel', 'Gasto variável'], ['fixo', 'Gasto fixo'], ['guardado', 'Dinheiro guardado'], ['receita', 'Entrada'], ['ignorar', 'Fora das contas (transferência)']] },
      { name: 'grupo', label: 'Este gasto é', type: 'seg', full: true, options: [['', 'Pessoal'], ['negocio', 'Do negócio']], show: o => o.type === 'variavel' || o.type === 'fixo' }
    ],
    onSubmit: o => {
      const data = { name: o.name.trim(), type: o.type, budget: o.budget || 0, grupo: o.grupo || '' };
      if (novo) S.categories.push({ id: uid('cat'), icon: 'tag', ...data }); else Object.assign(S.categories.find(x => x.id === c.id), data);
      commit('Categoria salva.');
    },
    confirmar: 'Excluir a categoria? Os lançamentos dela vão para Outros.',
    onDelete: novo || fixa ? null : () => {
      S.categories = S.categories.filter(x => x.id !== c.id);
      [...S.transactions, ...S.recurrences, ...S.installments].forEach(t => { if (t.cat === c.id) t.cat = 'outros'; });
      S.rules = S.rules.filter(r => r.cat !== c.id);
      for (const k in S.learned) if (S.learned[k].cat === c.id) delete S.learned[k];
      commit('Categoria excluída.');
    }
  });
}

/* ---------- anúncios ---------- */
function retornoForm(r = null) {
  formModal({
    title: r ? 'Editar retorno' : 'Anotar retorno dos anúncios', values: r || { date: defaultDate(), projeto: S.ads.projetos[0]?.id || '' },
    fields: [
      { name: 'valor', label: 'Quanto voltou em vendas', type: 'money', required: true }, { name: 'date', label: 'Data', type: 'date', required: true },
      { name: 'projeto', label: 'Projeto', type: 'select', options: projOptions() }, { name: 'nota', label: 'Anotação', placeholder: 'ex.: 3 vendas do curso' }
    ],
    onSubmit: o => {
      const data = { valor: o.valor, date: o.date, projeto: o.projeto, nota: o.nota.trim() };
      if (r) Object.assign(S.ads.retornos.find(x => x.id === r.id), data); else S.ads.retornos.push({ id: uid('ret'), ...data });
      commit('Retorno anotado.');
    },
    onDelete: r ? () => { S.ads.retornos = S.ads.retornos.filter(x => x.id !== r.id); commit('Retorno excluído.'); } : null
  });
}
function projetosForm() {
  openModal('Projetos', `${S.ads.projetos.length ? `<ul class="lista">${S.ads.projetos.map(p => `<li><input class="campo" data-projeto="${p.id}" value="${esc(p.nome)}" aria-label="Nome do projeto"><button type="button" class="icon-btn" data-act="proj-del" data-id="${p.id}" aria-label="Excluir ${esc(p.nome)}">×</button></li>`).join('')}</ul>` : '<p class="nota">Um projeto junta a verba e o retorno da mesma campanha ou produto.</p>'}
    <form class="linha-form" id="proj-novo"><input class="campo" name="n" placeholder="Nome do projeto" aria-label="Novo projeto"><button class="btn" type="submit">Criar</button></form>`);
}

/* ---------- saldo, cartão e ajustes ---------- */
function saldoVer() {
  const s = M.saldo(), t = { e: 0, s: 0 };
  for (const x of s.movimentos) t[x.kind === 'saida' ? 's' : 'e'] += Calculo.cents(x.amount);
  openModal(esc(nomeConta()), `<dl class="soma"><div><dt>Saldo informado em ${fmtDate(s.ancora.data)}</dt><dd>${money(s.ancora.valor)}</dd></div><div><dt>Entrou depois</dt><dd>${money(t.e / 100)}</dd></div><div><dt>Saiu depois</dt><dd>- ${money(t.s / 100)}</dd></div><div class="total"><dt>Saldo hoje</dt><dd>${money(s.valor)}</dd></div></dl>
    <p class="nota">Compra no cartão sai daqui só quando a fatura é paga.</p><div class="form-fim">${s.movimentos.length ? botao(`Ver ${s.movimentos.length} ${s.movimentos.length === 1 ? 'lançamento' : 'lançamentos'}`, 'ver', { f: JSON.stringify({ saldo: true }) }, 'claro') : ''}${botao('Corrigir saldo', 'saldo-form')}</div>`);
}
function ancorarSaldo(valor, data) {
  Object.assign(S.settings, { balance: valor, balanceDate: data, balanceAt: agoraISO() });
  delete S.settings.balanceConfirmar;
}
function saldoForm() {
  formModal({
    title: 'Conta do dia a dia', values: { v: M.saldo().valor, banco: S.settings.bankName || '' }, fields: [{ name: 'banco', label: 'Banco (opcional)', full: true, placeholder: 'ex.: Nubank', sugestoes: BANCOS }, { name: 'neg', type: 'checkbox', full: true, value: M.saldo().valor < 0, text: 'A conta está no negativo' }, { name: 'v', label: 'Valor que aparece no banco agora', type: 'text', full: true, value: nf2.format(Math.abs(M.saldo().valor)), hint: 'A partir daqui, o app soma o que entrar e desconta o que sair.' }].reverse(),
    onSubmit: (o, erro) => {
      const c = Calculo.lerCentavos(o.v);
      if (c == null) { erro('v', 'Digite um valor, como 1.250,00.'); return false; }
      ancorarSaldo((o.neg ? -1 : 1) * Math.abs(c) / 100, todayISO()); S.settings.bankName = o.banco.trim(); commit('Saldo confirmado.');
    }
  });
  $('#f-v').value = nf2.format(Math.abs(M.saldo().valor)); $('#f-v').inputMode = 'decimal'; $('#f-v').select();
}
function cartaoForm() {
  const c = S.settings.card;
  formModal({
    title: 'Cartão de crédito', values: { closing: c.closing || '', due: c.due || '' },
    fields: [{ name: 'closing', label: 'Dia em que a fatura fecha', type: 'number', min: 1 }, { name: 'due', label: 'Dia do vencimento', type: 'number', min: 1 }],
    onSubmit: (o, erro) => {
      for (const k of ['closing', 'due']) if (!Number.isInteger(o[k]) || o[k] < 1 || o[k] > 31) { erro(k, 'Use um dia de 1 a 31.'); return false; }
      S.settings.card = { closing: o.closing, due: o.due }; commit('Cartão salvo.');
    }
  });
}
function rascunhos() {
  try {
    return Object.keys(localStorage).filter(k => k.startsWith(DRAFT_PREFIX) && k !== DRAFT_KEY).map(readLocal).filter(i => i?.state && i.savedAt).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch { return []; }
}
function settingsForm() {
  sairDemo();
  const st = S.settings, velhos = rascunhos();
  formModal({
    title: 'Ajustes', values: { name: S.profile.name, limit: st.limit || '', goalsMonthly: st.goalsMonthly || '', variableEstimate: st.variableEstimate ?? '', fixo: st.typeTargets.fixo, variavel: st.typeTargets.variavel, guardado: st.typeTargets.guardado, own: (st.ownNames || []).join(', ') },
    fields: [
      { name: 'limit', label: 'Teto de gastos pessoais por mês', type: 'money', hint: 'Dele sai quanto você pode gastar por dia.' },
      { name: 'goalsMonthly', label: 'Guardar para metas por mês', type: 'money', hint: 'Entra na projeção.' },
      { name: 'variableEstimate', label: 'Dia a dia por mês, na projeção', placeholder: `automático: ${brl(M.avgVariable(), 0)}`, hint: 'Vazio usa a média dos 3 últimos meses.' },
      { name: 'name', label: 'Seu nome' },
      { name: 'own', label: 'Como seu nome aparece nas suas contas', full: true, placeholder: 'ex.: João Silva Souza', hint: 'Um Pix com esse nome vira transferência entre contas suas. Separe por vírgula.' },
      { name: 'fixo', label: 'Alvo de gasto fixo, em %', type: 'number', min: 0 }, { name: 'variavel', label: 'Alvo de gasto variável, em %', type: 'number', min: 0 }, { name: 'guardado', label: 'Alvo guardado, em %', type: 'number', min: 0 }
    ],
    extra: `<div class="field full ajustes-mais"><h3>Conta e cartão</h3><div class="linha-btn">${botao('Conta do dia a dia', 'saldo-form', {}, 'peq claro')}${botao('Adicionar saldo', 'inv-new', {}, 'peq claro')}${botao('Dias da fatura', 'cartao-form', {}, 'peq claro')}</div>
      ${ui.demo ? '' : `<h3>Seus dados</h3><div class="linha-btn">${botao('Cópias de segurança', 'copias', {}, 'peq claro')}${botao('Baixar cópia', 'export', {}, 'peq claro')}${botao('Usar arquivo de cópia', 'import-backup', {}, 'peq claro')}${Nuvem.on ? botao('Conta Google', 'rede', {}, 'peq claro') : botao('Abrir no celular', 'rede', {}, 'peq claro') + botao('Trazer do Builder Hub', 'import-old', {}, 'peq claro')}</div>`}
      ${velhos.map((x, i) => botao(`Baixar rascunho de ${new Date(x.savedAt).toLocaleString('pt-BR')}`, 'rascunho', { i }, 'peq claro')).join('')}</div>`,
    onSubmit: o => {
      S.profile.name = o.name.trim() || 'Você';
      Object.assign(st, { limit: o.limit, goalsMonthly: o.goalsMonthly, variableEstimate: String(o.variableEstimate).trim() === '' ? null : parseMoney(String(o.variableEstimate)), ownNames: o.own.split(',').map(x => x.trim()).filter(x => x.length >= 5) });
      st.typeTargets = { fixo: Number(o.fixo) || 0, variavel: Number(o.variavel) || 0, guardado: Number(o.guardado) || 0 };
      commit('Ajustes salvos.');
    }
  });
}

/* ---------- cópias ---------- */
function exportBackup(state = S) {
  const a = document.createElement('a'), nome = `financas-backup-${todayISO()}.json`, txt = JSON.stringify(state, null, 2);
  // No app do iPhone, baixar não funciona bem: abre o menu de compartilhar, com Salvar em Arquivos.
  if (navigator.standalone) {
    const f = new File([txt], nome, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) { navigator.share({ files: [f] }).catch(() => { }); return; }
  }
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importBackup() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json';
  inp.onchange = async () => {
    let data;
    try { data = JSON.parse(await inp.files[0].text()); if (!Array.isArray(data.transactions) || !Array.isArray(data.categories)) throw 0; }
    catch { toast('Este arquivo não é uma cópia das Finanças.'); return; }
    const vazia = ui.acesso === 'vazia';
    if (!vazia && !confirm(`Trocar os dados atuais por esta cópia, com ${data.transactions.length} lançamentos? O estado de agora fica nas cópias de segurança.`)) return;
    if (Nuvem.on && !vazia) { try { await Nuvem.copiaAgora(); } catch { return toast('Não consegui guardar o estado de agora no Drive. Nada mudou.'); } }
    if (vazia) comecar();
    S = migrate(data); closeModal(); commit(vazia ? `${data.transactions.length} lançamentos trazidos.` : 'Cópia restaurada.');
  };
  inp.click();
}
const api = (url, corpo, headers = {}) => fetch(url, { method: corpo ? 'POST' : 'GET', cache: 'no-store', headers: { 'X-Prata': '1', ...(corpo && { 'Content-Type': 'application/json' }), ...headers }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(8000) })
  .then(async r => ({ ok: r.ok, status: r.status, ...(await r.json().catch(() => ({}))) }), () => ({ ok: false, error: 'O servidor não respondeu.' }));
const quandoTxt = q => { const d = new Date(q); return isNaN(d) ? String(q) : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const copiasHtml = l => l.length ? `<ul class="lista">${l.map(c => `<li><span class="nome">${esc(quandoTxt(c.quando))}<small>${c.lancamentos} lançamentos</small></span>${botao('Restaurar', 'copia-usar', { id: c.id }, 'peq claro')}</li>`).join('')}</ul>` : '<p class="nota">Nenhuma cópia ainda. A primeira é feita na próxima gravação.</p>';
const copiasNuvem = l => l.length ? `<ul class="lista">${l.map(c => `<li><span class="nome">${esc(quandoTxt(c.createdTime))}<small>${esc(c.name)}</small></span>${botao('Restaurar', 'copia-usar', { id: c.id }, 'peq claro')}</li>`).join('')}</ul>` : '<p class="nota">Nenhuma cópia ainda. A primeira é feita na próxima gravação.</p>';
async function copias() {
  if (Nuvem.on) {
    let l; try { l = await Nuvem.copias(); } catch (e) { return openModal('Cópias de segurança', `<p>${e.acesso ? 'Entre no Google para ver as cópias.' : 'Não consegui falar com o Drive.'}</p>`); }
    return openModal('Cópias de segurança', `<p class="nota">Uma cópia por dia de uso, na pasta Prata (finanças) do seu Drive. Restaurar também guarda o estado de agora.</p>${copiasNuvem(l)}`);
  }
  const r = await api('/api/backups');
  openModal('Cópias de segurança', r.ok ? `<p class="nota">O app guarda uma cópia antes de mudar os dados. Restaurar também guarda o estado de agora.</p>${copiasHtml(r.copias)}` : `<p>${esc(r.error || 'Não consegui ler as cópias.')}</p>`);
}
async function usarCopia(id) {
  if (!confirm('Voltar os dados para esta cópia?')) return;
  if (Nuvem.on) {
    try {
      const st = await Nuvem.lerCopia(id);
      if (ui.acesso) { await Nuvem.separarDanificado(); baseline = { revision: 'vazio', state: null }; comecar(); } else await Nuvem.copiaAgora();
      S = migrate(st); closeModal(); commit('Cópia restaurada.');
    } catch { toast('Não consegui restaurar. Nada mudou.'); }
    return;
  }
  if (draft && !ui.acesso) return toast('Espere a gravação terminar e tente de novo.');
  const r = await api('/api/backups/restaurar', { id }, baseline?.revision ? { 'If-Match': baseline.revision } : {});
  if (!r.ok) return toast(r.error || 'Não consegui restaurar.');
  if (ui.acesso) return location.reload();
  await lerDisco(); closeModal(); toast('Cópia restaurada.');
}
async function lerDisco() {
  const remote = await readServer();
  baseline = remote; draft = null;
  S = migrate(structuredClone(remote.state || defaultState()));
  storeLocal(); ui.sync = 'ok'; render();
}

/* ---------- celular e PIN ---------- */
async function redeForm() {
  if (Nuvem.on) return openModal('Conta Google', `<p>${Nuvem.valido() ? 'Conectado como' : 'A entrada expirou. Última conta:'} <strong>${esc(Nuvem.conta())}</strong></p>
    <p class="nota">Os dados ficam no arquivo financas.json, na pasta Prata (finanças) do seu Drive. O app só enxerga os arquivos que ele criou.</p>
    ${draft ? '<p class="erro">Há mudanças que ainda não subiram para o Drive. Sair agora apaga essas mudanças.</p>' : ''}
    <div class="form-fim">${botao('Sair deste aparelho', 'sair', {}, 'claro')}${Nuvem.valido() ? '' : botao('Entrar de novo', 'entrar-google')}</div>`);
  const s = await api('/api/sessao');
  if (!s.ok) return toast(s.error || 'O servidor não respondeu.');
  if (!s.local) return openModal('Este aparelho', `<p>Você entrou com o PIN. A entrada vale por 12 horas.</p><div class="form-fim">${botao('Sair deste aparelho', 'sair')}</div>`);
  openModal('Abrir no celular', `<p>${s.rede ? 'O app está aberto para aparelhos da mesma rede Wi-Fi, com PIN.' : 'O app só abre neste computador.'}</p>
    ${s.rede ? `<ul class="lista">${(s.enderecos || []).map(e => `<li><code>${esc(e)}</code></li>`).join('')}</ul>` : ''}
    <p class="nota">Use só em rede sua. O endereço é http, sem criptografia: quem controla a rede consegue ver o tráfego.</p>
    <form id="pin-form" class="linha-form"><input class="campo" name="p" inputmode="numeric" type="password" autocomplete="new-password" placeholder="${s.pinDefinido ? 'Novo PIN' : 'PIN de 6 a 12 números'}" aria-label="PIN"><button class="btn claro" type="submit">${s.pinDefinido ? 'Trocar PIN' : 'Definir PIN'}</button></form><p class="erro" id="pin-erro" role="alert" hidden></p>
    <div class="form-fim">${s.rede ? botao('Fechar para a rede', 'rede-ligar', { v: '' }) : s.pinDefinido ? botao('Liberar para o Wi-Fi', 'rede-ligar', { v: 1 }) : '<span class="nota">Defina um PIN para poder liberar.</span>'}</div>`);
}
function comecar() { ui.acesso = null; document.body.classList.remove('travado'); }
const TELAS_NUVEM = {
  google: ['Entrar', () => `<p>Entre com o Google para abrir suas finanças. Os dados ficam no seu próprio Drive, e o app só enxerga os arquivos que ele criou.</p>${ui.aviso ? `<p class="erro" role="alert">${esc(ui.aviso)}</p>` : ''}<div class="form-fim">${botao('Entrar com o Google', 'entrar-google')}</div>`],
  vazia: ['Vamos começar', () => `<p>Ainda não há dados no seu Drive. Se você já usa o app no computador, abra os Ajustes dele, clique em Baixar backup (.json) e escolha esse arquivo aqui.</p><div class="form-fim">${botao('Começar do zero', 'comecar-zero', {}, 'claro')}${botao('Trazer meus dados', 'import-backup')}</div>`],
  'outra-conta': ['Conta diferente', () => `<p>Este aparelho tem dados da conta <strong>${esc(Nuvem.conta())}</strong>. Para não misturar, entre com ela. Para usar outra conta, saia primeiro: isso apaga os dados guardados neste aparelho, não os do Drive.</p><div class="form-fim">${botao('Sair deste aparelho', 'sair', {}, 'claro')}${botao('Entrar com a conta certa', 'entrar-google')}</div>`],
  'sem-conexao': ['Sem conexão', () => `<p>Não consegui falar com o Google Drive. Confira a internet e tente de novo.</p><div class="form-fim">${botao('Tentar de novo', 'recarregar')}</div>`]
};
async function telaAcesso() {
  document.body.classList.add('travado');
  if (!$('#modal').hidden) closeModal();
  if (TELAS_NUVEM[ui.acesso]) {
    const [titulo, html] = TELAS_NUVEM[ui.acesso];
    $('#view-title').textContent = titulo; $('#view').innerHTML = `<section class="bloco">${html()}</section>`; return;
  }
  $('#view-title').textContent = ui.acesso === 'pin' ? 'Entrar' : 'Arquivo de dados danificado';
  if (ui.acesso === 'pin') {
    $('#view').innerHTML = `<section class="bloco entrar"><p>Digite o PIN definido no computador.</p><form id="entrar"><input class="campo" name="p" type="password" inputmode="numeric" autocomplete="current-password" aria-label="PIN" autofocus><button class="btn" type="submit">Entrar</button></form><p class="erro" id="pin-erro" role="alert" hidden></p></section>`;
    $('#entrar input').focus(); return;
  }
  const r = Nuvem.on ? await Nuvem.copias().then(l => ({ ok: true, html: copiasNuvem(l) }), () => ({ ok: false, error: 'Não consegui listar as cópias.' })) : await api('/api/backups');
  $('#view').innerHTML = `<section class="bloco"><p>O app não conseguiu ler o arquivo de dados e parou de gravar para não perder nada. Escolha uma cópia. O arquivo danificado fica guardado na pasta de dados.</p>${r.ok ? r.html || copiasHtml(r.copias) : `<p class="erro">${esc(r.error)}</p>`}</section>`;
}

const importOldForm = () => { };
function openTx(id) {
  const [tipo, ref] = id.split(':');
  const abre = { rec: [S.recurrences, recForm], inst: [S.installments, instForm], fut: [S.futureIncomes, futForm] }[tipo];
  if (abre && ref) { const x = abre[0].find(y => y.id === ref); if (x) abre[1](x); return; }
  const t = S.transactions.find(x => x.id === id);
  if (t) txForm(t);
}
// Como um mês da projeção foi formado.
function projMes(m) {
  const r = M.projection().find(x => x.m === m); if (!r) return;
  openModal(monthName(m), `<dl class="soma"><div><dt>${m === curMonth() ? 'Saldo hoje' : 'Começa com'}</dt><dd>${money(r.inicio)}</dd></div>${r.itens.map(i => `<div><dt>${esc(i.desc)}${i.date && i.tipo !== 'previsto' ? ` <small>${fmtDate(i.date)}</small>` : ''}</dt><dd class="${i.valor > 0 ? 't-good' : ''}">${i.valor > 0 ? '+ ' : '- '}${money(Math.abs(i.valor))}</dd></div>`).join('')}<div class="total"><dt>Fim do mês</dt><dd class="${r.bal < 0 ? 't-bad' : ''}">${money(r.bal)}</dd></div></dl>`);
}
