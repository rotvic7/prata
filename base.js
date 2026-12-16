'use strict';
/* =========================================================
   Prata · finanças pessoais
   base.js: ajudantes, estado, migração e gravação.
   Estado único (S) salvo no disco via server.js (porta 3002),
   com espelho no localStorage quando o servidor está fora.
   Na versão publicada, nuvem.js troca o disco pelo Google Drive.
   ========================================================= */

const API = '/api/state';
const LS_KEY = 'prata_financas_state_v1';
const LUGAR = Nuvem.on ? 'Drive' : 'disco';
const OLD_HUB_KEY = 'vortex_builder_dashboard_state';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = p => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const { sum, addMonths, monthDiff, daysIn } = Calculo;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ---------- datas ---------- */
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
const mkOf = d => String(d).slice(0, 7);
const curMonth = () => mkOf(todayISO());
const todayDay = () => new Date().getDate();
const monthName = m => `${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const monthShort = m => MESES[+m.slice(5) - 1].slice(0, 3);
const monthLong = m => `${MESES[+m.slice(5) - 1].toLowerCase()} de ${m.slice(0, 4)}`;
const fmtDate = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/* ---------- dinheiro ---------- */
const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const brl = (v, dec = 2) => `R$ ${(dec ? nf2 : nf0).format(Math.abs(v) < 0.005 ? 0 : v)}`;
const money = (v, dec = 2, cls = '') => `<span class="money num ${cls}">${brl(v, dec)}</span>`;
const nf1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const kfmt = v => Math.abs(v) >= 1000 ? `R$ ${nf1.format(v / 1000)}k` : `R$ ${nf0.format(v)}`;
const parseMoney = s => (Calculo.lerCentavos(s) ?? 0) / 100;
const pct = (a, b) => b ? (a / b) * 100 : 0;
const pctTxt = v => `${v >= 0 ? '+' : ''}${nf0.format(v)}%`;

/* ---------- ícones ---------- */
const ICONS = {
  plus: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  megaphone: 'M3 10v4h4l9 5V5l-9 5zM19 9a4 4 0 0 1 0 6',
  check: 'M4 12l5 5L20 6',
  card: 'M3 6h18v12H3zM3 10h18',
  home: 'M3 11 12 4l9 7v8a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  repeat: 'M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3',
  cart: 'M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6M10 21h.01M17 21h.01',
  bag: 'M6 7h12l1 14H5zM9 7a3 3 0 0 1 6 0',
  car: 'M5 17h14v-5l-2-5H7l-2 5zM5 17v2M19 17v2M7.5 14h.01M16.5 14h.01',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  paw: 'M12 14c-3 0-5 2.5-5 4.5S9 21 12 21s5-.5 5-2.5S15 14 12 14zM6 10h.01M9 6h.01M15 6h.01M18 10h.01',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5',
  briefcase: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01',
  swap: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  plane: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  gift: 'M4 11h16v10H4zM2 7h20v4H2zM12 7v14M12 7S10 3 7.5 3a2 2 0 0 0 0 4M12 7s2-4 4.5-4a2 2 0 0 1 0 4',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M19 12l-7 7-7-7',
  alert: 'M12 3 2 21h20zM12 10v5M12 18h.01',
  pin: 'M12 17v5M5 17h14l-2-5V4H7v8z',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 8v8M10 8h3a2 2 0 0 1 0 4h-3M10 12h3.5a2 2 0 0 1 0 4H10M11.5 6.5V8M11.5 16v1.5'
};
// Onde o dinheiro pode estar: [nome, ícone].
const TIPOS_SALDO = {
  conta: ['Conta corrente', 'card'], porquinho: ['Porquinho ou caixinha', 'shield'], cdb: ['CDB ou renda fixa', 'trend'], corretora: ['Corretora', 'briefcase'],
  cripto: ['Cripto', 'coin'], dinheiro: ['Dinheiro vivo', 'wallet'], outro: ['Outro', 'dots']
};
const icon = (name, cls = '') => `<span class="ico ${cls}"><svg viewBox="0 0 24 24"><path d="${ICONS[name] || ICONS.dots}"/></svg></span>`;
const svgi = name => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name]}"/></svg>`;

/* ---------- estado padrão ---------- */
const DEFAULT_CATS = [
  { id: 'moradia', name: 'Moradia', icon: 'home', type: 'fixo', budget: 0 },
  { id: 'contas', name: 'Contas da casa', icon: 'bolt', type: 'fixo', budget: 0 },
  { id: 'assinaturas', name: 'Assinaturas', icon: 'repeat', type: 'fixo', budget: 0 },
  { id: 'mercado', name: 'Mercado', icon: 'cart', type: 'variavel', budget: 0 },
  { id: 'ifood', name: 'iFood', icon: 'bag', type: 'variavel', budget: 0 },
  { id: 'delivery', name: 'Restaurantes e lanches', icon: 'bag', type: 'variavel', budget: 0 },
  { id: 'transporte', name: 'Transporte', icon: 'car', type: 'variavel', budget: 0 },
  { id: 'saude', name: 'Saúde e academia', icon: 'heart', type: 'variavel', budget: 0 },
  { id: 'lazer', name: 'Lazer', icon: 'star', type: 'variavel', budget: 0 },
  { id: 'compras', name: 'Compras', icon: 'tag', type: 'variavel', budget: 0 },
  { id: 'pets', name: 'Pets', icon: 'paw', type: 'variavel', budget: 0 },
  { id: 'educacao', name: 'Educação', icon: 'book', type: 'variavel', budget: 0 },
  { id: 'anuncios', name: 'Anúncios', icon: 'megaphone', type: 'variavel', budget: 0, grupo: 'negocio' },
  { id: 'trabalho', name: 'Trabalho', icon: 'briefcase', type: 'variavel', budget: 0, grupo: 'negocio' },
  { id: 'taxas', name: 'Tarifas e juros', icon: 'alert', type: 'variavel', budget: 0 },
  { id: 'outros', name: 'Outros', icon: 'dots', type: 'variavel', budget: 0 },
  { id: 'investimento', name: 'Investimentos', icon: 'trend', type: 'guardado', budget: 0 },
  { id: 'reserva', name: 'Reserva', icon: 'shield', type: 'guardado', budget: 0 },
  { id: 'receitas', name: 'Receitas', icon: 'wallet', type: 'receita', budget: 0 },
  { id: 'transferencia', name: 'Transferência entre contas', icon: 'swap', type: 'ignorar', budget: 0 }
];
// Regras que vinham de fábrica na versão 2. Só servem para separar o que a pessoa escreveu: o resto agora vive em extrato.js e lojas.js.
const REGRAS_V2 = {
  transferencia: 'pagamento de fatura|pagamento recebido|transferencia entre contas',
  delivery: 'ifood|rappi|ze delivery|mcdonald|burger king|pizza|restaurante|padaria',
  transporte: 'uber|99app|99 pop|posto|ipiranga|shell|combustivel|estacionamento|sem parar',
  compras: 'mercado livre|mercadolivre|amazon|shopee|magalu|aliexpress|shein',
  mercado: 'supermercado|mercado|atacadao|assai|carrefour|pao de acucar|hortifruti',
  saude: 'drogaria|farmacia|drogasil|droga raia|pague menos|smartfit|smart fit|academia|wellhub|gympass',
  assinaturas: 'netflix|spotify|disney|prime video|youtube|apple.com|google one|claude|anthropic|openai|chatgpt|figma|canva|notion|hbo|globoplay',
  moradia: 'aluguel|condominio|iptu',
  contas: 'enel|cemig|copel|light s|energia|sabesp|internet|vivo|claro',
  trabalho: 'facebk|facebook|meta ads|google ads',
  pets: 'petz|cobasi|petshop',
  lazer: 'cinema|ingresso|steam|playstation|xbox',
  receitas: 'salario|pix recebido|transferencia recebida|ted recebida|rendimento'
};

function defaultState() {
  return {
    version: 3,
    profile: { name: 'Você' },
    settings: { limit: 0, balance: 0, goalsMonthly: 0, variableEstimate: null, typeTargets: { fixo: 50, variavel: 35, guardado: 15 }, hide: false, ownNames: [], card: { closing: null, due: null }, naoRecorrente: [], avisosFechados: [] },
    categories: DEFAULT_CATS.map(c => ({ ...c })),
    rules: [],
    learned: {},
    imports: [],
    undoLog: [],
    ads: { projetos: [], retornos: [] },
    transactions: [],
    recurrences: [],
    installments: [],
    futureIncomes: [],
    goals: [],
    wishes: [],
    emergency: { saved: 0, targetMonths: 6 },
    investments: [],
    patrimonyHistory: {},
    createdAt: new Date().toISOString()
  };
}

let S = null;
const ui = {
  month: curMonth(),
  base: 'hoje',            // 'hoje' corta o mês atual em hoje; 'mes' inclui o que ainda vai vencer
  tx: {},                  // filtro aberto em Lançamentos
  txModo: 'lista',
  tabs: { recorrencias: 'fixas', categorias: 'cats', metas: 'metas', projecao: 'lista', fluxo: 6, extrato: 'importar' },
  sync: 'pending',
  acesso: null
};

/* ---------- migração ---------- */
function migrate(st) {
  const base = defaultState();
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const out = { ...base, ...st, settings: { ...base.settings, ...obj(st.settings) }, emergency: { ...base.emergency, ...obj(st.emergency) } };
  delete out.openbotReceipts;
  out.settings.typeTargets = { ...base.settings.typeTargets, ...obj(st.settings?.typeTargets) };
  out.settings.card = { ...base.settings.card, ...obj(st.settings?.card) };
  out.ads = { ...base.ads, ...obj(st.ads) };
  out.learned = obj(st.learned);
  for (const k of ['categories', 'rules', 'transactions', 'recurrences', 'installments', 'futureIncomes', 'goals', 'wishes', 'investments', 'imports', 'undoLog']) if (!Array.isArray(out[k])) out[k] = base[k];
  // Categoria nova entra ao lado da parecida; as que já existem ficam como estavam.
  DEFAULT_CATS.forEach((c, i) => {
    const tem = out.categories.find(x => x.id === c.id);
    if (tem) { if (c.grupo && tem.grupo === undefined) tem.grupo = c.grupo; return; }
    const antes = out.categories.findIndex(x => x.id === DEFAULT_CATS[i - 1]?.id);
    out.categories.splice(antes < 0 ? out.categories.length : antes + 1, 0, { ...c });
  });
  if (out.transactions.some(t => t.goalId)) Metas.ensureGoalCategory(out);
  if ((Number(st.version) || 1) < 3) {
    const fabrica = new Set(Object.entries(REGRAS_V2).flatMap(([c, l]) => l.split('|').map(m => `${m}|${c}`)));
    out.rules = out.rules.filter(r => !fabrica.has(`${r.match}|${r.cat}`));
    out.settings.balanceConfirmar = !!(out.transactions.length || Number(out.settings.balance));
    out.version = 3;
  }
  // Saldo, investimentos e reserva são fotos de um momento: sem data, valem a partir de agora.
  const hoje = todayISO(), agora = new Date().toISOString(), s = out.settings, e = out.emergency;
  if (!s.balanceDate) { s.balanceDate = hoje; s.balanceAt = agora; }
  if (!s.investDate) { s.investDate = hoje; s.investAt = agora; }
  if (!e.date) { e.date = hoje; e.at = agora; }
  return out;
}

/* ---------- gravação ---------- */
const SYNC_KEY = `${LS_KEY}_sync`;
const DRAFT_PREFIX = `${SYNC_KEY}_draft_`;
let tabId = uid('tab');
try {
  tabId = sessionStorage.getItem(SYNC_KEY) || tabId;
  sessionStorage.setItem(SYNC_KEY, tabId);
} catch { }
const DRAFT_KEY = DRAFT_PREFIX + tabId;
let baseline = null;
let draft = null;
let saveTimer;
let syncing = false;
let browserCopyOk = true;
let refreshView = false;

function readLocal(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); }
  catch { return null; }
}

// No celular, pela rede, só o rascunho ainda não salvo fica no aparelho.
const remoto = !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
function storeLocal() {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify({ baseline, state: draft, savedAt: new Date().toISOString() }));
    else localStorage.removeItem(DRAFT_KEY);
    browserCopyOk = true;
  } catch { browserCopyOk = false; }
  try {
    if (baseline && (Nuvem.on || !remoto)) localStorage.setItem(SYNC_KEY, JSON.stringify(baseline));
  } catch { }
}

async function readServer(previous = null) {
  if (Nuvem.on) return Nuvem.ler(previous);
  const headers = { 'X-Prata': '1' };
  if (previous) headers['If-None-Match'] = previous.revision;
  const res = await fetch(API, { cache: 'no-store', headers, signal: AbortSignal.timeout(5000) });
  if (res.status === 304 && previous) return previous;
  if (res.status === 401) throw Object.assign(new Error('Entre com o PIN'), { acesso: 'pin' });
  if (res.status === 503 && (await res.json().catch(() => ({}))).danificada) throw Object.assign(new Error('Base danificada'), { acesso: 'danificada' });
  const revision = res.headers.get('ETag');
  if (!res.ok || !revision) throw new Error('Dados indisponíveis');
  return { revision, state: await res.json() };
}

function mergeBotEntries(remoteState) {
  if (!baseline?.state || !remoteState) return false;
  const { transactions: before, ...previous } = baseline.state;
  const { transactions: after, ...current } = remoteState;
  if (JSON.stringify(previous) !== JSON.stringify(current) || after.length <= before.length
      || JSON.stringify(after.slice(0, before.length)) !== JSON.stringify(before)) return false;
  const ids = new Set(draft.transactions.map(t => t.id));
  const added = after.slice(before.length);
  if (!added.every(t => t.source === 'openbot' && !ids.has(t.id)
      && draft.categories.some(c => c.id === t.cat && (t.kind === 'entrada' ? ['receita', 'ignorar'].includes(c.type) : c.type !== 'receita')))) return false;
  draft = { ...draft, transactions: [...draft.transactions, ...added] };
  // Não troca as referências usadas por um formulário que já está aberto.
  S.transactions.push(...structuredClone(added));
  return true;
}

// Na nuvem, celular e computador podem ter mudado coisas diferentes. Junta, e só pergunta se o mesmo campo mudou nos dois.
function juntarNuvem(remoteState) {
  if (!baseline?.state) return false;
  const r = Fusao.fundir(baseline.state, draft, remoteState);
  if (r.conflitos.length) return false;
  S = migrate(r.state);
  draft = structuredClone(S);
  return true;
}
/* Rascunho que ficou de uma janela fechada (no iPhone, fechar o app troca a janela).
   Cada janela aberta segura uma trava com seu nome; rascunho sem trava não tem dono. */
async function adotarRascunho() {
  if (!Nuvem.on || draft || !navigator.locks) return false;
  const vivas = new Set((await navigator.locks.query()).held.map(l => l.name));
  if (draft) return false;
  for (const k of Object.keys(localStorage).filter(k => k.startsWith(DRAFT_PREFIX) && k !== DRAFT_KEY && !vivas.has(k))) {
    const d = readLocal(k);
    if (!d?.state) continue;
    draft = d.state; baseline = d.baseline;
    storeLocal();
    if (browserCopyOk) localStorage.removeItem(k);
    return true;
  }
  return false;
}

// Não redesenha a tela embaixo de quem está digitando.
const digitando = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
function scheduleSync(ms = 350) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => syncState(), ms);
}

async function load() {
  if (Nuvem.on) {
    ui.aviso = Nuvem.voltar();
    if (await Nuvem.renovar(60e3)) return new Promise(() => { }); // a página está indo para o Google
    navigator.locks?.request(DRAFT_KEY, () => new Promise(() => { }));
  }
  const savedDraft = readLocal(DRAFT_KEY);
  baseline = savedDraft ? savedDraft.baseline : readLocal(SYNC_KEY);
  draft = savedDraft?.state || null;
  if (!draft) await adotarRascunho();
  S = migrate(structuredClone(draft || baseline?.state || readLocal(LS_KEY) || defaultState()));
  if (draft) draft = structuredClone(S);
  // Com dados neste aparelho, abre na hora e conversa com o Drive depois.
  if (Nuvem.on && (draft || baseline?.state) && !semDados()) return;
  await syncState(true);
  if (Nuvem.on && ui.acesso === 'google' && !Nuvem.conhecida()) abrirDemo();
  else if (Nuvem.on && !ui.acesso && ui.sync !== 'conflict' && semDados()) abrirDemo(true);
}
const semDados = () => !['transactions', 'recurrences', 'installments', 'futureIncomes', 'goals', 'wishes', 'investments'].some(k => S[k].length) && !Number(S.settings.balance) && !S.emergency.saved;
// Vive só na memória: com ui.demo ligado, nada é gravado no aparelho nem no Drive.
// 'visita' é quem ainda não entrou; 'conta' é quem entrou e ainda não tem nada. A conta real espera guardada em real.
let real = null;
function abrirDemo(conta = false) {
  if (conta) real = { S, baseline, draft, sync: ui.sync };
  clearTimeout(saveTimer);
  ui.demo = conta ? 'conta' : 'visita'; ui.acesso = null; ui.sync = 'demo';
  baseline = draft = null;
  S = migrate(Demo.base(todayISO()));
  for (const [id, v] of Object.entries(Demo.LIMITES)) S.categories.find(c => c.id === id).budget = v;
}

// Volta para a conta de verdade antes de qualquer lançamento real.
function sairDemo() {
  if (ui.demo !== 'conta') return false;
  ({ S, baseline, draft } = real); ui.sync = real.sync; real = null;
  ui.demo = false; ui.imp = null; ui.tx = {}; ui.month = curMonth();
  render(); syncState();
  return true;
}

function save() {
  S.patrimonyHistory[curMonth()] = M.patrimonyTotal();
  if (ui.demo) return;
  draft = structuredClone(S);
  storeLocal();
  if (ui.sync !== 'conflict') ui.sync = 'pending';
  paintSync();
  scheduleSync();
}

async function syncState(initial = false) {
  if (ui.demo) return;
  if (syncing || (!initial && !draft && (!$('#modal').hidden || digitando()))) return;
  if (Nuvem.on && !initial && (ui.acesso || (document.hidden && !draft))) return;
  syncing = true;
  let retry = false;
  try {
    const remote = await readServer(baseline);
    if (!draft && !initial && (!$('#modal').hidden || digitando())) return;
    let perdida = null;
    if (Nuvem.on) {
      if (!remote.state && !baseline?.state && !draft) { ui.acesso = 'vazia'; if (!initial) telaAcesso(); return; }
      // O arquivo sumiu do Drive: não apaga o que está aqui, pergunta.
      if (!remote.state && baseline?.state && !draft) { draft = structuredClone(S); ui.sync = 'conflict'; return; }
      // Minha última gravação não está no histórico do arquivo: outro aparelho gravou por cima. Junta de novo.
      if (remote.state && baseline?.anterior && remote.rev !== baseline.rev && !remote.hist.includes(baseline.rev)) {
        perdida = baseline.rev;
        draft ||= baseline.state;
        baseline = baseline.anterior;
      }
    }
    if (!draft && initial && !remote.state && !baseline?.state) draft = structuredClone(S);

    if (draft && remote.state && JSON.stringify(draft) === JSON.stringify(remote.state)) {
      baseline = remote;
      draft = null;
    }
    if (draft) {
      if (baseline?.revision !== remote.revision && remote.state) {
        // Juntar troca os dados da tela: espera fechar o formulário.
        if (Nuvem.on && (!$('#modal').hidden || digitando())) { ui.sync = 'pending'; retry = 1500; return; }
        if (!(Nuvem.on ? juntarNuvem(remote.state) : mergeBotEntries(remote.state))) {
          ui.sync = 'conflict';
          return;
        }
        refreshView = true;
      }
      if (!remote.state && baseline?.state) {
        ui.sync = 'conflict';
        return;
      }
      baseline = remote;
      storeLocal();
      const sending = draft;
      if (Nuvem.on) {
        const nova = await Nuvem.gravar(sending, baseline, perdida);
        if (!nova) { ui.sync = 'pending'; retry = true; return; }
        const { anterior, ...antes } = baseline;
        baseline = antes.state ? { ...nova, anterior: antes } : nova;
        if (draft === sending) draft = null;
        if (!draft) { storeLocal(); if (await adotarRascunho()) { S = migrate(structuredClone(draft)); refreshView = true; } }
        retry = !!draft;
        storeLocal();
        ui.sync = draft ? 'pending' : 'ok';
        return;
      }
      const res = await fetch(API, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Prata': '1', 'If-Match': baseline.revision },
        body: JSON.stringify(sending),
        signal: AbortSignal.timeout(5000)
      });
      if (res.status === 412) {
        ui.sync = 'pending';
        retry = true;
        return;
      }
      const revision = res.headers.get('ETag');
      if (!res.ok || !revision) throw new Error('Falha ao salvar');
      baseline = { revision, state: sending };
      if (draft === sending) draft = null;
      retry = !!draft;
    } else if (remote !== baseline) {
      baseline = remote;
      S = migrate(structuredClone(remote.state || defaultState()));
      refreshView = true;
    } else if (ui.sync === 'ok') {
      return;
    }
    storeLocal();
    ui.sync = draft ? 'pending' : 'ok';
  } catch (err) {
    // Sem a entrada do Google, quem já tem dados neste aparelho continua usando; o rascunho sobe depois.
    if (err.acesso === 'google' && (baseline?.state || draft)) { if (ui.sync !== 'conflict') ui.sync = 'google'; return; }
    if (ui.sync !== 'conflict') ui.sync = 'local';
    if (Nuvem.on && initial && !err.acesso && !baseline?.state && !draft) err.acesso = 'sem-conexao';
    if (err.acesso && ui.acesso !== err.acesso) { ui.acesso = err.acesso; if (!initial) telaAcesso(); }
  } finally {
    syncing = false;
    if (retry) scheduleSync(retry === true ? 350 : retry);
    if (!initial && refreshView && $('#modal').hidden && !digitando()) {
      refreshView = false;
      render();
    }
    else paintSync();
  }
}

function syncDetails() {
  if (ui.demo) return toast('Estes dados são inventados e nada é salvo.', 'Usar os meus', () => sairDemo() || Nuvem.entrar());
  if (ui.sync === 'google') return Nuvem.entrar();
  if (ui.sync !== 'conflict') {
    if (ui.sync === 'local') toast(`Tentando sincronizar com o ${LUGAR}.`);
    syncState();
    return;
  }
  openModal('Alterações em conflito', Nuvem.on ? `<p>O mesmo item mudou neste aparelho e em outro, ou o arquivo saiu do Drive. Escolha qual versão fica.</p>
    <div class="linha-btn">
      <button class="btn claro" type="button" data-act="export">Baixar a deste aparelho</button>
      <button class="btn claro" type="button" id="sync-use-disk">Ficar com a do Drive</button>
      <button class="btn" type="button" id="sync-use-mine">Ficar com a deste aparelho</button>
    </div>` : `<p>O disco recebeu alterações. Baixe o rascunho para guardar o que você digitou.</p>
    <div class="linha-btn">
      <button class="btn claro" type="button" data-act="export">Baixar rascunho</button>
      <button class="btn" type="button" id="sync-use-disk">Usar dados do disco</button>
    </div>`);
  $('#sync-use-mine')?.addEventListener('click', async () => {
    if (syncing) return;
    syncing = true;
    try {
      const remote = await readServer();
      if (remote.state) await Nuvem.copiaAgora(); // a versão do Drive fica nas cópias
      baseline = remote; draft = structuredClone(S); ui.sync = 'pending';
      storeLocal(); closeModal(); paintSync(); scheduleSync();
    } catch { toast('Não consegui falar com o Drive. Nada mudou.'); }
    finally { syncing = false; }
  });
  $('#sync-use-disk').addEventListener('click', async () => {
    if (syncing || !confirm(`Usar a versão do ${LUGAR} e descartar a deste aparelho?`)) return;
    syncing = true;
    try {
      const remote = await readServer();
      if (Nuvem.on && !remote.state) return toast('O arquivo não está mais no Drive. Fique com a versão deste aparelho.');
      baseline = remote;
      draft = null;
      S = migrate(structuredClone(remote.state || defaultState()));
      storeLocal();
      ui.sync = 'ok';
      closeModal();
      render();
    } catch { toast(`Não consegui ler os dados do ${LUGAR}. O rascunho continua aberto.`); }
    finally { syncing = false; }
  });
}

function paintSync() {
  const el = $('#sync-status');
  el.className = `sync ${ui.sync}`;
  const labels = {
    demo: ['Dados de exemplo', 'Nada do que você mudar aqui é salvo.'],
    google: ['Entrar no Google', 'As mudanças estão neste aparelho. Entre para salvar no Drive.'],
    ok: [`Salvo no ${LUGAR}`, 'Clique para buscar atualizações.'],
    pending: ['Sincronizando…', `As alterações aguardam confirmação do ${LUGAR}.`],
    local: browserCopyOk ? [Nuvem.on ? 'Salvo neste aparelho' : 'Só no navegador', `A conexão com o ${LUGAR} falhou. Clique para tentar de novo.`] : ['Sem cópia salva', 'Mantenha esta aba aberta e baixe um backup em Ajustes.'],
    conflict: ['Alterações em conflito', 'Clique para escolher a versão que fica.']
  };
  const [label, title] = labels[ui.sync];
  $('.sync-text', el).textContent = label;
  el.title = title;
  $('#sync-mini').hidden = ui.sync === 'demo';
  $('#sync-mini').className = `sync-mini ${ui.sync}`;
  $('#sync-mini').textContent = label;
}
function commit(msg) { save(); render(); if (msg) toast(msg); }

/* ---------- categorias e cálculo ---------- */
const cat = id => S.categories.find(c => c.id === id);
const catName = id => cat(id)?.name || 'Sem categoria';
const catType = id => cat(id)?.type || 'variavel';
const M = Calculo.criar(() => S, todayISO);
const { recActive, recPaid, instTotalCents, instCentsThrough, instAmount } = M;
// Mesmo corte em todas as abas: o botão "Até hoje / Mês inteiro" do topo.
const opts = (m = ui.month) => ({ untilToday: ui.base === 'hoje' && m === curMonth() });
const resumo = (m = ui.month) => M.summary(m, opts(m));
