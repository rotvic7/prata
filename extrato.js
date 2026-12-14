// Leitura do extrato: lê OFX e CSV, limpa a descrição, identifica o gasto, evita repetidos e aprende.
// Puro e local: nenhuma descrição ou valor sai deste computador.
// Usado pelo painel (window.Extrato) e pelos testes (require).
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const C = node ? require('./calculo.js') : root.Calculo;
  const { LOJAS, FORTES, FRACAS } = node ? require('./lojas.js') : root.Lojas;
  const { lerCentavos, cents, reais, mkOf, addMonths, monthDiff, daysIn, daysBetween, inMonth, centsThrough } = C;

  const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const cru = s => semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim();
  const norm = s => semAcento(s).toLowerCase();

  /* ========== 1. Ler o arquivo ========== */
  function decode(buf) {
    const bytes = new Uint8Array(buf);
    const utf8 = new TextDecoder('utf-8').decode(bytes);
    return utf8.includes('�') ? new TextDecoder('windows-1252').decode(bytes) : utf8;
  }
  function lerData(v) {
    const s = String(v ?? '').trim();
    let m, r;
    if ((m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(s))) r = [m[1], m[2], m[3]];
    else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/.exec(s))) r = [m[3].length === 2 ? `20${m[3]}` : m[3], m[2].padStart(2, '0'), m[1].padStart(2, '0')];
    if (!r || +r[1] < 1 || +r[1] > 12 || +r[2] < 1 || +r[2] > daysIn(`${r[0]}-${r[1]}`)) return null;
    return r.join('-');
  }
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const entidades = s => s.replace(/&(?:#(\d+)|(amp|lt|gt|quot|apos|nbsp));/gi, (t, d, n) => d ? String.fromCharCode(+d) : ENT[n.toLowerCase()]);

  function lerOFX(texto) {
    const tag = (b, t) => { const r = new RegExp(`<${t}>([^<\\r\\n]*)`, 'i').exec(b); return r ? entidades(r[1]).trim() : ''; };
    const itens = []; let ignoradas = 0;
    for (const bloco of texto.split(/<STMTTRN>/i).slice(1)) {
      const b = bloco.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
      const c = lerCentavos(tag(b, 'TRNAMT')), date = lerData(tag(b, 'DTPOSTED'));
      if (!date || !c) { ignoradas++; continue; }
      const memo = tag(b, 'MEMO'), name = tag(b, 'NAME');
      const desc = !memo || norm(name).includes(norm(memo)) ? name : !name || norm(memo).includes(norm(name)) ? memo : `${name} ${memo}`;
      itens.push({ date, cents: c, desc: desc || 'Sem descrição', fitid: tag(b, 'FITID') });
    }
    const bal = (/<LEDGERBAL>([\s\S]*?)(<\/LEDGERBAL>|$)/i.exec(texto) || [])[1] || '';
    const valor = lerCentavos(tag(bal, 'BALAMT')), data = lerData(tag(bal, 'DTASOF'));
    const conta = tag(texto, 'ACCTID').replace(/\W/g, '');
    return {
      formato: 'ofx', itens, ignoradas, cartao: /<CCSTMTRS>|CREDITCARD/i.test(texto),
      conta: conta ? `final ${conta.slice(-4)}` : '', saldo: valor != null && data ? { valor: reais(valor), data } : null
    };
  }

  function linhasCSV(texto, d) {
    const out = []; let linha = [], cur = '', q = false;
    for (let i = 0; i < texto.length; i++) {
      const ch = texto[i];
      if (ch === '"') { if (q && texto[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === d && !q) { linha.push(cur.trim()); cur = ''; }
      else if (ch === '\n' && !q) { linha.push(cur.trim()); out.push(linha); linha = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (cur || linha.length) { linha.push(cur.trim()); out.push(linha); }
    return out.filter(l => l.some(Boolean));
  }
  const COLUNAS = {
    data: /^(data|date|dt)\b/, valor: /^(valor|amount|quantia|montante|value)\b/, credito: /^(credito|entradas?)\b/, debito: /^(debito|saidas?)\b/,
    tipo: /^(tipo|d\/c|natureza|dc)\b/, id: /^(identificador|id|codigo da transacao|fitid)\b/
  };
  const COL_DESC = /descri|histor|title|titulo|lancamento|estabelecimento|memo|detalhe/;
  function lerCSV(texto) {
    const limpo = texto.replace(/^﻿/, '');
    let melhor = null;
    for (const d of [';', ',', '\t']) {
      const linhas = linhasCSV(limpo, d);
      for (let h = 0; h < Math.min(20, linhas.length); h++) {
        const cab = linhas[h].map(x => norm(x).trim());
        const col = {};
        for (const k in COLUNAS) col[k] = cab.findIndex(c => COLUNAS[k].test(c));
        if (col.data < 0 || (col.valor < 0 && (col.credito < 0 || col.debito < 0))) continue;
        const usadas = Object.values(col);
        col.desc = cab.map((c, i) => COL_DESC.test(c) && !usadas.includes(i) ? i : -1).filter(i => i >= 0);
        const pontos = col.desc.length + cab.length / 100;
        if (!melhor || pontos > melhor.pontos) melhor = { pontos, linhas, h, col, cab };
        break;
      }
    }
    if (!melhor) throw new Error('Não encontrei as colunas de data e valor neste CSV.');
    const { linhas, h, col, cab } = melhor;
    const itens = []; let ignoradas = 0;
    for (const l of linhas.slice(h + 1)) {
      const date = lerData(l[col.data]);
      const desc = [...new Set(col.desc.map(i => l[i]).filter(Boolean))].join(' ');
      if (/^(saldo|sdo)\b/.test(norm(desc).trim())) continue;
      let c;
      if (col.valor >= 0) c = lerCentavos(l[col.valor]);
      else { const e = lerCentavos(l[col.credito]), s = lerCentavos(l[col.debito]); c = e ? Math.abs(e) : s ? -Math.abs(s) : null; }
      if (c && col.tipo >= 0 && /^(d|deb|debito|saida)$/.test(norm(l[col.tipo]))) c = -Math.abs(c);
      if (!date || !c) { ignoradas++; continue; }
      itens.push({ date, cents: c, desc: desc || 'Sem descrição', fitid: col.id >= 0 ? l[col.id] || '' : '' });
    }
    const cartao = (cab.includes('title') && cab.includes('amount')) || /fatura|cartao/.test(norm(linhas.slice(0, h).flat().join(' ')));
    return { formato: 'csv', itens, ignoradas, cartao, conta: '', saldo: null };
  }
  function lerArquivo(texto, nome = '') {
    if (/^%PDF/.test(texto)) throw new Error('PDF ainda não é lido. Baixe o extrato em OFX ou CSV no site do banco.');
    if (!texto.trim()) throw new Error('O arquivo está vazio. Baixe o extrato de novo.');
    const r = /<OFX>|<STMTTRN>/i.test(texto) ? lerOFX(texto) : lerCSV(texto);
    if (!r.itens.length) throw new Error('O arquivo não tem nenhum lançamento com data e valor.');
    if (/fatura/.test(norm(nome))) r.cartao = true;
    r.nome = nome;
    return r;
  }

  /* ========== 2. Limpar a descrição ========== */
  // MP, PAG, IUG e SUMUP têm fonte pública. IFD veio do uso. Os demais ficam sem nome.
  const INTERMED = { IFD: 'iFood', MP: 'Mercado Pago', PAG: 'PagBank', PAGSEGURO: 'PagBank', SUMUP: 'SumUp', IUG: 'Iugu' };
  const PRE_INTER = /^(IFD|MP|PAG|PAGSEGURO|SUMUP|IUG|DL|DM|EC|EBN|HTM|PG|ZP|STN|TON) ?\* ?(.+)$/;
  const LOCAIS = ['BRASILIA', 'TAGUATINGA', 'CEILANDIA', 'GUARA', 'GAMA', 'SAMAMBAIA', 'SOBRADINHO', 'PLANALTINA', 'AGUAS CLARAS', 'VICENTE PIRES', 'LAGO SUL', 'LAGO NORTE', 'ASA SUL', 'ASA NORTE', 'SUDOESTE', 'NOROESTE', 'CRUZEIRO', 'SAO SEBASTIAO', 'PARANOA', 'RECANTO DAS EMAS', 'SANTA MARIA', 'RIACHO FUNDO', 'NUCLEO BANDEIRANTE', 'VALPARAISO', 'LUZIANIA', 'GOIANIA', 'SAO PAULO', 'OSASCO', 'BARUERI', 'CAMPINAS', 'RIO DE JANEIRO', 'BELO HORIZONTE', 'CURITIBA', 'PORTO ALEGRE', 'SALVADOR', 'RECIFE', 'FORTALEZA', 'FLORIANOPOLIS', 'DUBLIN', 'SAN FRANCISCO', 'AMSTERDAM', 'LONDON', 'NEW YORK', 'LUXEMBOURG'];
  const FIM_LOCAL = new RegExp(`^(.+?)[ ,/-]+(${LOCAIS.join('|')}|BRASIL|BRA|BR|IE|US|USA|NL|LU|GB|DF|GO|SP|RJ|MG|PR|RS|SC|BA|PE|CE|MT|MS|ES)$`);
  const T = '(?:PIX|TRANSFERENCIA|TRANSF|TED|DOC)\\.?';
  const PREFIXOS = [
    [/^(ESTORNO|DEVOLUCAO|REEMBOLSO|CANCELAMENTO)( DE| DA| DO)?( COMPRA| DEBITO| CREDITO| PIX)*\b[ :-]*/, 'estorno'],
    [new RegExp(`^${T}( PELO PIX| PIX)? (RECEBID[AO]|CREDITAD[AO])( PELO PIX| VIA PIX| PIX| DE)*\\b[ :-]*`), 'pix-recebido'],
    [new RegExp(`^${T}( PELO PIX| PIX)? (ENVIAD[AO]|EMITID[AO])( PELO PIX| VIA PIX| PIX| PARA)*\\b[ :-]*`), 'pix-enviado'],
    [/^(PAGAMENTO (COM )?PIX|PIX QR ?CODE|PIX QRS|PIX)\b[ :-]*/, 'pix-enviado'],
    [/^(DEB|DEBITO)\.?[ -]?(AUT|AUTOM|AUTOMATICO)\b\.?( CONV| CONTA)?[ :-]*/, 'debito-automatico'],
    [/^(COMPRAS?|CPRA)\b( NO| COM| DE| EM)?( CARTAO| CART| DEBITO| DEB| CREDITO| CRED| ELO| VISA| ELECTRON| MASTERCARD| MASTER| MAESTRO| NACIONAL| INTERNACIONAL| A VISTA| PARCELADA)*\b[ :.-]*/, 'compra'],
    [/^(PAGAMENTO|PAGTO|PGTO|PAG)\b\.?( DE| DO| DA)?( TITULO| BOLETO| CONTA| CONVENIO| COBRANCA)+\b[ :.-]*/, 'boleto'],
    [/^SAQUE\b[ :.-]*/, 'saque']
  ];
  const MIUDAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no']);
  const SIGLAS = new Set(['BR', 'CDB', 'RDB', 'LCI', 'LCA', 'IOF', 'IPTU', 'IPVA', 'SQN', 'SQS', 'ME', 'TV', 'DF', 'BH', 'JB']);
  const titulo = s => s.split(' ').map((w, i) => SIGLAS.has(w) ? w : i && MIUDAS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase()).join(' ');

  function limpar(original, date = '') {
    const t0 = cru(original);
    let t = t0, mov = '', estorno = false, inter = null, parcela = null;
    for (const [re, tipo] of PREFIXOS) {
      const n = t.replace(re, '');
      if (n === t) continue;
      t = n;
      if (tipo === 'estorno') { estorno = true; continue; }
      mov = tipo; break;
    }
    t = t.replace(/\bPARC(?:ELA)?\.?[ :]*(\d{1,2}) ?(?:\/|DE) ?(\d{1,2})\b/, (s, a, b) => { if (+a >= 1 && +a <= +b && +b >= 2) parcela = { n: +a, total: +b }; return ' '; });
    // Parcela "3/10" e data "04/05" têm a mesma cara: perto do dia do lançamento, é data.
    t = t.replace(/\b(\d{1,2})\/(\d{1,2})(\/\d{2,4})?\b/g, (s, a, b, ano) => {
      const ehData = ano || (date && +b >= 1 && +b <= 12 && +a >= 1 && +a <= 31 && Math.abs(daysBetween(`${date.slice(0, 4)}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`, date)) <= 7);
      if (!ehData && !parcela && +a >= 1 && +a <= +b && +b >= 2 && +b <= 48) parcela = { n: +a, total: +b };
      return ' ';
    });
    t = t.replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ').replace(/\s+/g, ' ').trim();
    const pre = PRE_INTER.exec(t);
    if (pre) { inter = { sigla: pre[1], nome: INTERMED[pre[1]] || '' }; t = pre[2]; }
    const texto = t.replace(/[*]/g, ' ').replace(/\s+/g, ' ').trim();   // base das regras: ainda com a cidade
    let n = texto.replace(/\b(LTDA|EIRELI|EPP|S\/A|S\.A)\b\.?/g, ' ');
    n = n.split(/[ ,]+/).filter(w => w && !/^\d{3,}([-.]\d+)*$/.test(w) && !(/\d/.test(w) && /[A-Z]/.test(w) && w.length >= 5) && !/^[-.:#/]+$/.test(w)).join(' ');
    let local = '';
    if (!/^pix|boleto/.test(mov)) for (let m; (m = FIM_LOCAL.exec(n));) { n = m[1]; if (LOCAIS.includes(m[2])) local ||= titulo(m[2]); }
    n = n.replace(/ (L|LJ|LOJA|FILIAL)$/, '').replace(/[ .,-]+$/, '').trim();
    const chave = n.replace(/[^A-Z]/g, '').length >= 4 ? norm(n).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/( \d+)+$/, '') : '';
    return { original: String(original ?? ''), texto, nome: /[A-Z]/.test(n) ? titulo(n) : mov === 'boleto' ? 'Boleto' : titulo(texto || t0), chave, mov, estorno, parcela, intermediador: inter, local };
  }

  /* ========== 3. Identificar ========== */
  const palavra = (texto, p) => { const m = cru(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return !!m && new RegExp(`(^|[^A-Z0-9])${m}([^A-Z0-9]|$)`).test(texto); };

  /* ctx: {learned, rules, recurrences, categories, settings}. Sempre devolve o motivo da escolha.
     Só confiança alta dispensa revisão. O valor sozinho nunca define a categoria. */
  function identificar(item, ctx = {}) {
    const L = item.limpo || limpar(item.desc, item.date);
    const saida = item.cents < 0, kind = saida ? 'saida' : 'entrada';
    const t = L.texto, tudo = cru(item.desc), ifd = L.intermediador?.sigla === 'IFD';
    const cats = new Set((ctx.categories || []).map(c => c.id));
    const existe = id => !cats.size || cats.has(id);
    const loja = LOJAS.find(([re]) => re.test(t));
    const usaLoja = loja && !ifd;
    const base = { nome: usaLoja ? loja[1] : L.nome, chave: usaLoja ? norm(loja[1]).replace(/[^a-z0-9 ]/g, '') : L.chave };
    const r = (cat, confianca, camada, motivo, extra = {}) => {
      if (!existe(cat)) { cat = saida ? 'outros' : 'receitas'; confianca = 'baixa'; }
      return { cat, confianca, camada, motivo, revisar: confianca !== 'alta', ...base, ...extra };
    };
    // 1. correção da pessoa
    const ap = base.chave && ctx.learned?.[`${kind}:${base.chave}`];
    if (ap && existe(ap.cat)) return r(ap.cat, 'alta', 'correcao', 'Você já classificou um igual', { nome: ap.nome || base.nome });
    // 2. regra escrita pela pessoa
    for (const g of ctx.rules || []) if (palavra(tudo, g.match)) {
      const tipo = (ctx.categories || []).find(c => c.id === g.cat)?.type;
      if (!existe(g.cat) || (saida ? tipo === 'receita' : !L.estorno && ['fixo', 'variavel'].includes(tipo))) continue;
      return r(g.cat, 'alta', 'regra', `Regra sua: contém "${g.match}"`);
    }
    // 3. movimentos do próprio banco
    const proprio = /^pix/.test(L.mov) && (ctx.settings?.ownNames || []).some(n => palavra(tudo, n));
    if (proprio || /MESMA TITULARIDADE|ENTRE CONTAS/.test(tudo)) return r('transferencia', 'alta', 'padrao', 'Transferência entre as suas contas');
    if (/\b(PAGAMENTO|PAGTO|PGTO|PAG)\b.*\bFATURA\b/.test(tudo) && (/\bCARTAO\b/.test(tudo) || /FATURA[ \d*.-]*$/.test(tudo))) return r('transferencia', 'alta', 'padrao', 'Pagamento da fatura: as compras já contam uma a uma', { nome: 'Pagamento da fatura' });
    if (item.cartao && !saida && /^(PAGAMENTO|PGTO|PAGTO)\b/.test(tudo)) return r('transferencia', 'alta', 'padrao', 'Pagamento recebido pelo cartão', { nome: 'Pagamento da fatura' });
    if (/\b(IOF|ANUIDADE|TARIFA|JUROS|ENCARGOS|CESTA DE SERVICOS|PACOTE DE SERVICOS)\b/.test(tudo) && !/SEM JUROS/.test(tudo)) return r('taxas', saida || L.estorno ? 'alta' : 'media', 'padrao', 'Tarifa ou juros do banco');
    const inv = /\b(APLICACAO|APLIC|RESGATE|RESG)\b/.test(tudo);
    if (/\bTESOURO DIRETO\b/.test(tudo) || (inv && /\b(CDB|RDB|LCI|LCA|TESOURO|FUNDO|POUPANCA|RENDA FIXA)\b/.test(tudo))) return r('investimento', 'alta', 'padrao', saida ? 'Aplicação: dinheiro guardado' : 'Resgate: volta do que estava guardado');
    if (inv || /\b(CAIXINHA|COFRINHO|PORQUINHO)\b/.test(tudo)) return r('investimento', 'media', 'padrao', 'Parece dinheiro guardado; confira se é investimento, reserva ou meta');
    if (L.mov === 'saque') return r('outros', 'baixa', 'revisar', 'Saque: só você sabe onde o dinheiro foi usado', { nome: 'Saque' });
    if (!saida && !L.estorno) {
      if (/\b(SALARIO|PROVENTOS|FOLHA DE PAGAMENTO)\b/.test(tudo)) return r('receitas', 'alta', 'padrao', 'Salário');
      if (/\b(RENDIMENTOS?|CASHBACK)\b/.test(tudo)) return r('receitas', 'alta', 'padrao', 'Rendimento');
    }
    // 4. estabelecimento conhecido. Entrada com nome de loja, sem a palavra estorno, é só suspeita de devolução.
    const volta = !saida && !L.estorno;
    const forte = FORTES.find(([re]) => re.test(t));
    if (ifd) {
      const outro = (loja || forte) && (loja ? loja[2] : forte[1]);
      return outro && !['delivery', 'ifood'].includes(outro) ? r('ifood', 'media', 'loja', 'Comprado no iFood, mas a loja não parece de comida') : r('ifood', 'alta', 'loja', 'Pedido no iFood');
    }
    if (loja) return volta ? r(loja[2], 'media', 'loja', `Entrada de ${loja[1]}: parece devolução`)
      : r(loja[2], 'alta', 'loja', L.estorno ? `Estorno de ${loja[1]}` : `Loja conhecida: ${loja[1]}`, loja[2] === 'anuncios' ? { plataforma: loja[1] } : {});
    // 5. padrão forte do texto
    if (forte && !volta) return r(forte[1], 'alta', 'padrao', `O texto diz "${forte[0].exec(t)[0].toLowerCase()}"`);
    // 6. recorrência cadastrada: nome parecido, ou mesmo valor perto do vencimento (só sugestão)
    const rec = acharRecorrencia(item, L, ctx.recurrences || []);
    if (rec) return r(rec.r.cat, rec.porNome ? 'alta' : 'media', 'recorrencia', rec.porNome ? `Conta fixa cadastrada: ${rec.r.name}` : `Mesmo valor e época de "${rec.r.name}"`, { recId: rec.r.id });
    if (!volta) {
      const f = FRACAS.find(([re]) => re.test(t));
      if (f) return r(f[1], 'media', 'padrao', f[2] ? `Pista: ${f[2]}` : `O texto sugere, por "${f[0].exec(t)[0].toLowerCase()}"`);
    }
    // 7. não sei
    if (!saida) return r('receitas', 'baixa', 'revisar', L.mov === 'pix-recebido' ? 'Pix recebido: pode ser renda, devolução ou dinheiro seu' : 'Entrada sem origem conhecida');
    if (L.mov === 'pix-enviado') return r('outros', 'baixa', 'revisar', 'Pix: só você sabe o motivo');
    if (L.intermediador) return r('outros', 'baixa', 'revisar', `Pago por maquininha${L.intermediador.nome ? ` (${L.intermediador.nome})` : ''}; o nome não diz o que é`);
    return r('outros', 'baixa', 'revisar', 'Nome que o app ainda não conhece');
  }

  function parecido(a, b) {
    const pa = norm(a).split(/[^a-z0-9]+/).filter(w => w.length >= 4), pb = new Set(norm(b).split(/[^a-z0-9]+/));
    return pa.some(w => pb.has(w));
  }
  const contem = (texto, nome) => norm(nome).replace(/[^a-z0-9]/g, '').length >= 3 && palavra(cru(texto), nome);
  const longeDoDia = (date, day) => { const n = daysIn(mkOf(date)), x = Math.abs(+date.slice(8) - Math.min(day || 1, n)); return Math.min(x, n - x); };
  function acharRecorrencia(item, L, recs) {
    const kind = item.cents < 0 ? 'saida' : 'entrada', v = Math.abs(item.cents), m = mkOf(item.date);
    const vivas = recs.filter(r => r.kind === kind && r.active !== false && r.start <= addMonths(m, 1) && (!r.end || r.end >= m));
    const nome = vivas.find(r => (contem(item.desc, r.name) || contem(L.nome, r.name)) && Math.abs(cents(r.amount) - v) <= cents(r.amount) * 0.3);
    if (nome) return { r: nome, porNome: true };
    const valor = vivas.filter(r => Math.abs(cents(r.amount) - v) <= cents(r.amount) * 0.02 && longeDoDia(item.date, r.day) <= 5);
    return valor.length === 1 ? { r: valor[0], porNome: false } : null;
  }

  /* ========== 4. Repetidos e conciliação ========== */
  const deBanco = t => !!(t.bank || t.fitid || ['ofx', 'csv'].includes(t.source));
  const bancoDe = t => ({ date: t.bank?.date || t.date, cents: t.bank?.cents ?? (t.kind === 'saida' ? -1 : 1) * cents(t.amount), desc: cru(t.bank?.desc || t.desc) });
  /* Cada linha casa com no máximo um lançamento, então duas compras iguais no mesmo dia continuam duas.
     existe   = certeza de que é o mesmo: fica de fora
     concilia = lançado à mão ou pelo bot: recebe os dados do banco, sem criar outro
     possivel = parecido: vem desmarcado e visível
     nova     = entra */
  function deduplicar(itens, transactions) {
    const banco = [], manuais = [];
    for (const t of transactions) (deBanco(t) ? banco : manuais).push({ t, b: bancoDe(t), usado: false });
    const res = itens.map(() => ({ estado: 'nova', alvo: null }));
    const casar = (estado, pool, teste) => itens.forEach((it, i) => {
      if (res[i].alvo) return;
      const p = pool.find(x => !x.usado && teste(it, x));
      if (p) { p.usado = true; res[i] = { estado, alvo: p.t }; }
    });
    const igual = (it, x) => x.b.date === (it.bankDate || it.date) && x.b.cents === it.cents;
    casar('existe', banco, (it, x) => it.fitid && x.t.fitid === it.fitid && igual(it, x));
    casar('existe', banco, (it, x) => igual(it, x) && x.b.desc === cru(it.desc) && !(it.fitid && x.t.fitid));
    // Código diferente com o resto igual: o banco trocou o código, ou são duas compras. A pessoa decide.
    casar('possivel', banco, (it, x) => igual(it, x) && x.b.desc === cru(it.desc));
    casar('possivel', banco, (it, x) => igual(it, x) && !(it.fitid && x.t.fitid) && (parecido(it.desc, x.b.desc) || (x.t.chave && x.t.chave === it.chave)));
    const perto = (it, x) => x.b.cents === it.cents && Math.abs(daysBetween(x.b.date, it.date)) <= 3 && !!x.t.card === !!it.cartao;
    casar('concilia', manuais, (it, x) => perto(it, x) && (parecido(x.t.desc, `${it.desc} ${it.nome || ''}`) || (it.cat && it.cat === x.t.cat && !['outros', 'receitas'].includes(it.cat))));
    casar('concilia', manuais, (it, x) => x.t.recId && x.t.recId === it.recId && (x.t.recMonth || mkOf(x.t.date)) === it.recMonth && Math.abs(x.b.cents - it.cents) <= Math.abs(x.b.cents) * 0.2);
    casar('possivel', manuais, perto);
    return res;
  }

  /* ========== 5. Prévia ========== */
  const contexto = S => ({ learned: S.learned, rules: S.rules, recurrences: S.recurrences, categories: S.categories, settings: S.settings });
  // Conta que vence dia 1 e cai no dia 31 pertence ao mês seguinte.
  const mesDaConta = (date, day) => { const d = +date.slice(8), m = mkOf(date); return d - day > 15 ? addMonths(m, 1) : day - d > 15 ? addMonths(m, -1) : m; };
  const valorParcela = (i, n) => { const tot = i.totalCents ?? cents(i.parcel) * i.count; return centsThrough(tot, i.count, n) - centsThrough(tot, i.count, n - 1); };

  function preparar(S, arq, { cartao = arq.cartao, inverter = false, conta = arq.conta } = {}) {
    // Fatura: cada banco usa um sinal. A maioria das linhas de uma fatura é compra.
    const pos = arq.itens.filter(i => i.cents > 0).length;
    const troca = (!!cartao && pos > arq.itens.length / 2) !== inverter;
    const ultima = arq.itens.reduce((m, i) => i.date > m ? i.date : m, '');
    const ctx = contexto(S);
    const itens = arq.itens.map((orig, i) => {
      const it = { i, ...orig, cents: troca ? -orig.cents : orig.cents, cartao: !!cartao };
      const limpo = limpar(it.desc, it.date), p = limpo.parcela;
      // Fatura que repete a data da compra em todas as parcelas: a parcela n cai n-1 meses depois.
      if (cartao && p?.n > 1 && daysBetween(it.date, ultima) > 35) { it.bankDate = it.date; it.date = inMonth(addMonths(mkOf(it.date), p.n - 1), +it.date.slice(8)); }
      Object.assign(it, identificar({ ...it, limpo }, ctx), { kind: it.cents < 0 ? 'saida' : 'entrada', amount: reais(Math.abs(it.cents)), parcela: it.cents < 0 ? p : null, local: limpo.local });
      if (it.recId) it.recMonth = mesDaConta(it.date, S.recurrences.find(r => r.id === it.recId).day);
      return it;
    });
    const ocupadas = new Set(S.transactions.filter(t => t.recId).map(t => `${t.recId}:${t.recMonth || mkOf(t.date)}`));
    const dup = deduplicar(itens, S.transactions);
    itens.forEach((it, i) => {
      Object.assign(it, { estado: dup[i].estado, alvoId: dup[i].alvo?.id || null });
      it.incluir = it.estado === 'nova' || it.estado === 'concilia';
      if (it.estado !== 'nova') return;
      // Conta fixa com outro nome no banco: mesma categoria e valor quase igual também liga.
      if (!it.recId && !it.revisar) {
        const porNome = acharRecorrencia(it, { nome: it.nome }, S.recurrences);
        const r = porNome?.porNome ? porNome.r : S.recurrences.find(x => x.kind === it.kind && x.active !== false && x.cat === it.cat && x.start <= mkOf(it.date) && (!x.end || x.end >= mkOf(it.date))
          && Math.abs(cents(x.amount) - Math.abs(it.cents)) <= cents(x.amount) * 0.02 && longeDoDia(it.date, x.day) <= 10);
        if (r) { it.recId = r.id; it.recMonth = mesDaConta(it.date, r.day); }
      }
      if (it.recId) { const k = `${it.recId}:${it.recMonth}`; if (ocupadas.has(k)) { delete it.recId; delete it.recMonth; } else ocupadas.add(k); }
      if (it.parcela) {
        const m = mkOf(it.date), { n, total } = it.parcela;
        const inst = S.installments.find(x => x.count === total && monthDiff(x.first, m) + 1 === n && Math.abs(valorParcela(x, n) + it.cents) <= 2);
        if (inst) { it.instId = inst.id; it.instN = n; if (it.revisar) Object.assign(it, { cat: inst.cat, confianca: 'alta', revisar: false, motivo: `Parcela de ${inst.name}` }); }
        else if (n < total) it.criarParcelas = true;
      }
      // Mesmo valor saindo de uma conta e entrando em outra: provável transferência própria.
      if (it.revisar && conta) {
        const par = S.transactions.find(t => deBanco(t) && t.account && t.account !== conta && bancoDe(t).cents === -it.cents && Math.abs(daysBetween(bancoDe(t).date, it.date)) <= 2);
        if (par) Object.assign(it, { cat: 'transferencia', confianca: 'media', motivo: `Mesmo valor na conta ${par.account}: parece transferência sua` });
      }
    });
    return { ...arq, cartao: !!cartao, inverter, trocouSinal: troca, conta: conta || '', itens };
  }

  /* ========== 6. Gravar, desfazer e aprender ========== */
  const MAX_IMPORTS = 60, MAX_UNDO = 10;
  function aplicar(S, prev, { uid, agora }) {
    S.imports ||= [];
    const imp = { id: uid('imp'), nome: prev.nome || 'extrato', formato: prev.formato, conta: prev.conta, cartao: prev.cartao, em: agora, novas: 0, conciliadas: 0, revisar: 0 };
    const meses = new Set();
    for (const it of prev.itens) {
      if (!it.incluir) continue;
      const bank = { date: it.bankDate || it.date, cents: it.cents, desc: it.desc };
      const alvo = it.estado === 'concilia' && S.transactions.find(t => t.id === it.alvoId);
      if (alvo) {
        Object.assign(alvo, { bank, concil: imp.id, chave: it.chave });
        if (it.fitid) alvo.fitid = it.fitid;
        imp.conciliadas++; continue;
      }
      const t = { id: uid('tx'), date: it.date, desc: it.nome, amount: it.amount, kind: it.kind, cat: it.cat, account: prev.conta, source: prev.formato, importId: imp.id, bank, chave: it.chave, motivo: it.motivo, addedAt: agora };
      if (it.fitid) t.fitid = it.fitid;
      if (prev.cartao) t.card = true;
      if (it.revisar) { t.review = true; imp.revisar++; }
      if (it.local) t.local = it.local;
      if (it.plataforma) t.plataforma = it.plataforma;
      if (it.recId) { t.recId = it.recId; t.recMonth = it.recMonth; }
      if (it.instId) { t.instId = it.instId; t.instN = it.instN; }
      else if (it.criarParcelas) {
        const m = mkOf(it.date);
        const inst = { id: uid('inst'), name: it.nome, totalCents: -it.cents * it.parcela.total, count: it.parcela.total, first: addMonths(m, 1 - it.parcela.n), day: +it.date.slice(8), cat: it.cat, desde: m, importId: imp.id };
        S.installments.push(inst); t.instId = inst.id; t.instN = it.parcela.n;
      }
      // Categoria trocada na prévia vale como correção: os próximos iguais já chegam certos.
      if (it.escolhido && it.chave) (S.learned ||= {})[`${it.kind}:${it.chave}`] = { cat: it.cat, nome: it.nome, em: agora };
      S.transactions.push(t); imp.novas++; meses.add(mkOf(t.date));
    }
    if (imp.novas || imp.conciliadas) S.imports = [...S.imports, imp].slice(-MAX_IMPORTS);
    return { ...imp, meses: [...meses].sort() };
  }
  function desfazerImportacao(S, id) {
    const antes = S.transactions.length;
    S.transactions = S.transactions.filter(t => t.importId !== id);
    for (const t of S.transactions) if (t.concil === id) { delete t.bank; delete t.concil; delete t.fitid; delete t.chave; }
    const insts = new Set(S.installments.filter(i => i.importId === id).map(i => i.id));
    S.installments = S.installments.filter(i => !insts.has(i.id));
    for (const t of S.transactions) if (insts.has(t.instId)) { delete t.instId; delete t.instN; }
    S.imports = (S.imports || []).filter(i => i.id !== id);
    return antes - S.transactions.length;
  }

  const chaveDe = t => t.chave ?? identificar({ desc: t.bank?.desc || t.desc, date: t.date, cents: t.kind === 'saida' ? -1 : 1 }).chave;
  // Iguais ao corrigido que ainda estão na categoria antiga ou esperando revisão.
  function iguais(S, tx) {
    const k = chaveDe(tx);
    return k ? S.transactions.filter(t => t !== tx && t.kind === tx.kind && !t.goalId && (t.review || t.cat === tx.cat) && chaveDe(t) === k) : [];
  }
  /* Corrige um lançamento e aplica aos iguais, do passado e do futuro. Guarda como estava, para desfazer. */
  function corrigir(S, txId, catId, { agora, nome = '', sozinho = false } = {}) {
    const tx = S.transactions.find(t => t.id === txId);
    if (!tx) return { n: 0, aprendeu: false };
    const k = chaveDe(tx), aprendeu = !sozinho && !!k, lk = `${tx.kind}:${k}`;
    const alvos = [tx, ...(sozinho ? [] : iguais(S, tx))];
    S.learned ||= {};
    const u = { em: agora, rotulo: nome || tx.desc, chave: aprendeu ? lk : null, antes: S.learned[lk] || null, itens: alvos.map(t => ({ id: t.id, cat: t.cat, desc: t.desc, review: !!t.review })) };
    S.undoLog = [...(S.undoLog || []), u].slice(-MAX_UNDO);
    for (const t of alvos) { t.cat = catId; delete t.review; if (nome) t.desc = nome; }
    if (aprendeu) S.learned[lk] = { cat: catId, nome: nome || tx.desc, em: agora };
    return { n: alvos.length, aprendeu };
  }
  function desfazer(S) {
    const u = (S.undoLog || []).pop();
    if (!u) return null;
    for (const a of u.itens) {
      const t = S.transactions.find(x => x.id === a.id); if (!t) continue;
      t.cat = a.cat; t.desc = a.desc; if (a.review) t.review = true; else delete t.review;
    }
    if (u.chave) { if (u.antes) S.learned[u.chave] = u.antes; else delete S.learned[u.chave]; }
    return u;
  }
  const fila = S => S.transactions.filter(t => t.review).sort((a, b) => b.date.localeCompare(a.date));

  /* Cobranças que se repetem e não estão cadastradas: mesmo nome, valor parecido, uma por mês. */
  function repetidas(S, hoje) {
    const g = {};
    for (const t of S.transactions) {
      if (t.kind !== 'saida' || t.recId || t.instId || t.goalId || t.review) continue;
      const k = chaveDe(t); if (k) (g[k] ||= []).push(t);
    }
    const fora = new Set([...S.transactions.filter(t => t.recId).map(chaveDe), ...(S.settings.naoRecorrente || [])]);
    // Guardar dinheiro ou passar entre contas todo mês não é cobrança.
    const naoCobra = new Set(S.categories.filter(c => c.type === 'guardado' || c.type === 'ignorar').map(c => c.id));
    const out = [];
    for (const [k, l] of Object.entries(g)) {
      const ts = l.sort((a, b) => a.date.localeCompare(b.date)), ult = ts[ts.length - 1], v = cents(ult.amount);
      if (fora.has(k) || naoCobra.has(ult.cat) || ts.length < 2 || new Set(ts.map(t => mkOf(t.date))).size !== ts.length || daysBetween(ult.date, hoje) > 40) continue;
      if (!ts.slice(1).every((t, i) => { const p = daysBetween(ts[i].date, t.date); return p >= 26 && p <= 35; })) continue;
      // Lanche e farmácia de valor parecido não são assinatura: fora das contas fixas, o valor precisa ser o mesmo.
      const folga = S.categories.find(c => c.id === ult.cat)?.type === 'fixo' ? 0.1 : 0.01;
      if (!ts.every(t => Math.abs(cents(t.amount) - v) <= v * folga)) continue;
      if (S.recurrences.some(r => r.kind === 'saida' && r.active !== false && (contem(ult.desc, r.name) || contem(r.name, ult.desc)))) continue;
      out.push({ chave: k, nome: ult.desc, valor: ult.amount, cat: ult.cat, day: +ult.date.slice(8), ids: ts.map(t => t.id) });
    }
    return out.sort((a, b) => b.valor - a.valor);
  }

  /* Conta fixa que veio mais cara na última cobrança. Conta de consumo (luz, água) varia todo mês e fica de fora. */
  function aumentos(S) {
    const out = [];
    for (const r of S.recurrences) {
      if (r.kind !== 'saida' || r.active === false || r.end || r.cat === 'contas') continue;
      const irmas = new Set(S.recurrences.filter(x => norm(x.name) === norm(r.name)).map(x => x.id));
      const t = S.transactions.filter(x => irmas.has(x.recId)).sort((a, b) => b.date.localeCompare(a.date))[0];
      if (!t || cents(t.amount) - cents(r.amount) < Math.max(100, cents(r.amount) * 0.03)) continue;
      if ((S.settings.avisosFechados || []).includes(`aum:${r.id}:${cents(t.amount)}`)) continue;
      out.push({ id: r.id, nome: r.name, antes: r.amount, agora: t.amount, mes: t.recMonth || mkOf(t.date), aviso: `aum:${r.id}:${cents(t.amount)}` });
    }
    return out;
  }
  /* Valor novo vale do mês informado em diante. O passado continua com o valor antigo. */
  function mudarValor(S, r, valor, mes, uid) {
    if (r.start >= mes || r.amount === valor) { r.amount = valor; return r; }
    const nova = { ...r, id: uid('rec'), amount: valor, start: mes };
    r.end = addMonths(mes, -1);
    for (const t of S.transactions) if (t.recId === r.id && (t.recMonth || mkOf(t.date)) >= mes) t.recId = nova.id;
    S.recurrences.push(nova);
    return nova;
  }

  const api = { decode, lerData, lerArquivo, limpar, identificar, deduplicar, preparar, aplicar, desfazerImportacao, corrigir, desfazer, iguais, fila, chaveDe, repetidas, aumentos, mudarValor };
  if (node) module.exports = api;
  else root.Extrato = api;
})(typeof window !== 'undefined' ? window : globalThis);
