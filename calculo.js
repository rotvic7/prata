// Motor de cálculo das Finanças: única fonte dos números de todas as abas.
// Puro: recebe o estado e a data de hoje. Usado pelo painel (window.Calculo) e pelos testes (require).
// Toda soma é feita em centavos inteiros; os valores saem em reais.
(function (root) {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const cents = v => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100 + (n < 0 ? -1e-7 : 1e-7)) : 0; };
  const reais = c => c / 100;
  const sum = (arr, f = x => x.amount) => reais(arr.reduce((s, x) => s + cents(f(x)), 0));
  const mkOf = d => String(d).slice(0, 7);
  function addMonths(m, n) { let [y, mo] = m.split('-').map(Number); mo += n; y += Math.floor((mo - 1) / 12); mo = ((mo - 1) % 12 + 12) % 12 + 1; return `${y}-${pad(mo)}`; }
  function monthDiff(a, b) { const [ay, am] = a.split('-').map(Number); const [by, bm] = b.split('-').map(Number); return (by - ay) * 12 + (bm - am); }
  const daysIn = m => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
  const dayNumber = d => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);
  const daysBetween = (a, b) => dayNumber(b) - dayNumber(a);
  const inMonth = (m, day) => `${m}-${pad(Math.min(Math.max(1, day || 1), daysIn(m)))}`;
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* Lê um valor digitado ou vindo do banco e devolve centavos inteiros (null quando não é um número).
     Aceita 1.234,56 · 1,234.56 · 1.234 · R$ 10 · (10,00) · 10,00- · −10 · 10,00 D */
  function lerCentavos(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? cents(v) : null;
    let s = String(v ?? '').replace(/[\u00a0\s]/g, '').replace(/[\u2212\u2013]/g, '-').replace(/R\$|BRL/i, '').toUpperCase();
    let neg = false;
    const marca = /^(.*?)(DB|CR|D|C)$/.exec(s);
    if (marca) { s = marca[1]; neg = marca[2][0] === 'D'; }
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
    if (/^[+-]/.test(s)) { if (s[0] === '-') neg = !marca ? true : neg || true; s = s.slice(1); }
    s = s.replace(/^R\$/, '');
    if (!/^\d[\d.,]*$|^[.,]\d+$/.test(s)) return null;
    const p = s.lastIndexOf('.'), q = s.lastIndexOf(',');
    let dec = '';
    if (p >= 0 && q >= 0) dec = p > q ? '.' : ',';
    else if (q >= 0) dec = s.indexOf(',') === q ? ',' : '';
    else if (p >= 0) dec = s.indexOf('.') === p && !/^[1-9]\d{0,2}\.\d{3}$/.test(s) ? '.' : '';
    const i = dec ? s.lastIndexOf(dec) : s.length;
    const n = Number(`${s.slice(0, i).replace(/[.,]/g, '') || '0'}.${s.slice(i + 1) || '0'}`);
    if (!Number.isFinite(n)) return null;
    const c = cents(n);
    return neg ? -c : c;
  }

  // Divide um total em n partes de centavos inteiros; as sobras vão para as últimas.
  function centsThrough(total, count, n) {
    const base = Math.floor(total / count);
    const remainder = total % count;
    return base * n + Math.max(0, n - (count - remainder));
  }
  const instTotalCents = i => i.totalCents ?? cents(i.parcel) * i.count;
  const instCentsThrough = (i, n) => centsThrough(instTotalCents(i), i.count, n);
  const instAmount = (i, n) => reais(instCentsThrough(i, n) - instCentsThrough(i, n - 1));
  function instPortion(i, m) { const k = monthDiff(i.first, m); return k >= 0 && k < i.count ? k + 1 : 0; }

  const recActive = (r, m) => r.active !== false && r.start <= m && (!r.end || r.end >= m);

  function criar(getState, getToday) {
    const S = new Proxy({}, { get: (_, key) => getState()[key] });
    const hoje = () => getToday();
    const curMonth = () => mkOf(hoje());
    const todayDay = () => +hoje().slice(8);

    const cat = id => S.categories.find(c => c.id === id);
    const catType = id => cat(id)?.type || 'variavel';
    const isBiz = id => cat(id)?.grupo === 'negocio';

    // Em qual bloco do dinheiro a linha entra e com que sinal. Estorno reduz o gasto; resgate reduz o guardado.
    function parte(l) {
      const t = cat(l.cat)?.type;
      if (t === 'ignorar') return null;
      const saida = l.kind === 'saida';
      if (t === 'receita' || (!t && !saida)) return { grupo: 'receita', valor: saida ? -l.amount : l.amount };
      const valor = saida ? l.amount : -l.amount;
      if (t === 'guardado') return { grupo: 'guardado', valor };
      return { grupo: isBiz(l.cat) ? 'negocio' : 'pessoal', valor };
    }
    // Como o gasto nasceu: conta fixa, parcela ou dia a dia.
    const origem = l => l.virtual === 'recorrencia' || l.recId ? 'fixas' : l.virtual === 'parcela' || l.instId ? 'parcelas' : 'diaadia';

    const recMonthOf = t => t.recMonth || mkOf(t.date);
    const recPaid = (r, m) => S.transactions.some(t => t.recId === r.id && recMonthOf(t) === m);
    const instPaid = (i, n) => S.transactions.some(t => t.instId === i.id && (t.instN ? t.instN === n : instPortion(i, mkOf(t.date)) === n));

    /* Linhas do mês: transações reais + recorrências e parcelas ainda sem lançamento.
       ate: último dia incluído. untilToday: no mês atual, corta em hoje. */
    function lines(m, { untilToday = false, forecast = false, ate = null } = {}) {
      const out = [];
      const limite = ate ?? (untilToday && m === curMonth() ? todayDay() : 31);
      const cabe = date => +date.slice(8) <= limite;
      for (const t of S.transactions) if (mkOf(t.date) === m && cabe(t.date)) out.push({ ...t, virtual: '' });
      for (const r of S.recurrences) {
        if (!recActive(r, m) || recPaid(r, m)) continue;
        const date = inMonth(m, r.day);
        if (cabe(date)) out.push({ id: `rec:${r.id}:${m}`, date, desc: r.name, amount: r.amount, kind: r.kind, cat: r.cat, virtual: 'recorrencia', recId: r.id });
      }
      for (const i of S.installments) {
        const n = instPortion(i, m);
        if (!n || (i.desde && m < i.desde) || instPaid(i, n)) continue;
        const date = inMonth(m, i.day || 10);
        if (cabe(date)) out.push({ id: `inst:${i.id}:${n}`, date, desc: `${i.name} ${n}/${i.count}`, amount: instAmount(i, n), kind: 'saida', cat: i.cat, virtual: 'parcela', instId: i.id, instN: n });
      }
      if (forecast) for (const f of S.futureIncomes) if (f.status !== 'recebido' && f.month === m) out.push({ id: `fut:${f.id}`, date: `${m}-01`, desc: f.name, amount: f.amount, kind: 'entrada', cat: 'receitas', virtual: 'previsto' });
      return out.filter(l => parte(l));
    }

    function resumir(L) {
      const g = { receita: 0, guardado: 0, negocio: 0, pessoal: 0 };
      const o = { fixas: 0, parcelas: 0, diaadia: 0 };
      const op = { fixas: 0, parcelas: 0, diaadia: 0 };
      const byCat = {}, type = { fixo: 0, variavel: 0, guardado: 0 };
      for (const l of L) {
        const p = parte(l), v = cents(p.valor);
        g[p.grupo] += v;
        byCat[l.cat] = (byCat[l.cat] || 0) + v;
        if (p.grupo === 'receita') continue;
        if (p.grupo === 'guardado') { type.guardado += v; continue; }
        o[origem(l)] += v;
        if (p.grupo === 'pessoal') { op[origem(l)] += v; if (catType(l.cat) in type) type[catType(l.cat)] += v; }
      }
      const out = g.pessoal + g.negocio + g.guardado;
      const r = obj => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, reais(v)]));
      return {
        lines: L, inc: reais(g.receita), spend: reais(g.pessoal), biz: reais(g.negocio), guardado: reais(g.guardado), out: reais(out), net: reais(g.receita - out),
        byCat: r(byCat), byType: r(type), fixed: reais(o.fixas), parcels: reais(o.parcelas), daily: reais(o.diaadia),
        fixedSpent: reais(op.fixas), parcelsSpent: reais(op.parcelas), dailySpent: reais(op.diaadia)
      };
    }
    const summary = (m, opts = {}) => resumir(lines(m, opts));

    // Mês anterior até o mesmo dia, para comparar períodos do mesmo tamanho.
    function anterior(m, { untilToday = false } = {}) {
      const p = addMonths(m, -1);
      if (!untilToday || m !== curMonth() || todayDay() === daysIn(m)) return { m: p, parcial: false, ...summary(p) };
      return { m: p, parcial: true, dia: Math.min(todayDay(), daysIn(p)), ...summary(p, { ate: todayDay() }) };
    }

    /* Saldo de hoje = saldo informado + o que entrou e saiu depois dele.
       No próprio dia do saldo, só conta o que foi lançado depois dele (o extrato do dia já estava no saldo). */
    const ancora = () => ({ valor: Number(S.settings.balance) || 0, data: S.settings.balanceDate || hoje(), em: S.settings.balanceAt || '' });
    const depois = (t, data, em) => t.date > data || (t.date === data && !!em && !!t.addedAt && t.addedAt > em && !['ofx', 'csv'].includes(t.source));
    function saldo() {
      const a = ancora();
      const movimentos = S.transactions.filter(t => !t.goalId && !t.card && t.date <= hoje() && depois(t, a.data, a.em));
      const total = movimentos.reduce((s, t) => s + (t.kind === 'saida' ? -1 : 1) * cents(t.amount), cents(a.valor));
      return { valor: reais(total), ancora: a, movimentos };
    }

    /* Faturas: a compra no cartão é gasto no dia da compra e sai da conta uma vez, no vencimento. */
    function vencimento(date) {
      const { closing, due } = S.settings.card || {};
      const m = mkOf(date);
      if (!closing || !due) return inMonth(addMonths(m, 1), due || 10);
      const fecha = +date.slice(8) <= Math.min(closing, daysIn(m)) ? m : addMonths(m, 1);
      return inMonth(due > closing ? fecha : addMonths(fecha, 1), due);
    }
    const ehPagamentoFatura = t => t.kind === 'saida' && !t.card && catType(t.cat) === 'ignorar' && /fatura|cartao/.test(norm(`${t.desc} ${t.bank?.desc || ''}`));
    function faturas() {
      const map = {};
      for (const t of S.transactions) {
        if (!t.card || catType(t.cat) === 'ignorar') continue;
        const d = vencimento(t.date);
        (map[d] ||= { vence: d, cents: 0, itens: [] }).itens.push(t);
        map[d].cents += (t.kind === 'saida' ? 1 : -1) * cents(t.amount);
      }
      const pagos = S.transactions.filter(ehPagamentoFatura);
      const a = ancora().data;
      return Object.values(map).sort((x, y) => x.vence.localeCompare(y.vence)).map(f => {
        const paga = pagos.some(p => Math.abs(daysBetween(f.vence, p.date)) <= 12);
        return { vence: f.vence, valor: reais(f.cents), itens: f.itens, paga, aberta: !paga && f.vence > a && f.cents > 0 };
      });
    }
    // Pagamento de fatura sem nenhuma compra de cartão lançada: o gasto do cartão está faltando no mês.
    const faturasSemCompras = m => S.transactions.filter(t => mkOf(t.date) === m && ehPagamentoFatura(t) && !faturas().some(f => Math.abs(daysBetween(f.vence, t.date)) <= 12));

    function avgVariable() {
      const v = S.settings.variableEstimate;
      if (v != null && v !== '') return Number(v) || 0;
      const vals = [1, 2, 3].map(k => summary(addMonths(curMonth(), -k)).daily).filter(x => x > 0);
      return vals.length ? reais(Math.round(vals.reduce((s, x) => s + cents(x), 0) / vals.length)) : 0;
    }
    function avgFixedCost() {
      const vals = [0, 1, 2].map(k => { const s = summary(addMonths(curMonth(), -k)); return cents(s.fixedSpent) + cents(s.parcelsSpent); }).filter(v => v > 0);
      const recs = cents(sum(S.recurrences.filter(r => recActive(r, curMonth()) && r.kind === 'saida' && !isBiz(r.cat) && catType(r.cat) !== 'guardado')));
      return reais(vals.length ? Math.max(Math.round(vals.reduce((s, x) => s + x, 0) / vals.length), recs) : recs);
    }

    // Reserva e investimentos: valor informado + o que foi guardado ou resgatado depois.
    function guardadoDepois(catId, data, em) {
      const itens = S.transactions.filter(t => t.cat === catId && !t.goalId && t.date <= hoje() && data && depois(t, data, em));
      return { valor: sum(itens, t => t.kind === 'saida' ? t.amount : -t.amount), itens };
    }
    const reserva = () => { const e = S.emergency; const n = guardadoDepois('reserva', e.date, e.at); return { valor: reais(Math.max(0, cents(e.saved) + cents(n.valor))), informado: Number(e.saved) || 0, novos: n }; };
    const aportes = () => guardadoDepois('investimento', S.settings.investDate, S.settings.investAt);
    /* Saldos em bancos: cada item diz onde o dinheiro está. Conta corrente e dinheiro vivo ficam fora do patrimônio.
       Item marcado como parte da reserva ou das metas não soma de novo: só aparece à parte o que ainda está sem banco. */
    const foraDoPatrimonio = i => ['conta', 'dinheiro'].includes(i.tipo);
    const parteDe = i => !foraDoPatrimonio(i) && ['reserva', 'metas'].includes(i.dentro) ? i.dentro : '';
    const somaItens = f => cents(sum(S.investments.filter(f), i => i.value));
    const investido = () => reais(somaItens(i => !foraDoPatrimonio(i) && !parteDe(i)) + cents(aportes().valor));
    const semBanco = (parte, valor) => Math.max(0, cents(valor) - somaItens(i => parteDe(i) === parte));
    function saldos() {
      const conta = saldo().valor, ap = aportes();
      const reservaResto = semBanco('reserva', reserva().valor), metasResto = semBanco('metas', sum(S.goals, g => g.saved));
      const itens = [...S.investments].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));
      return { conta, itens, aportes: ap, reserva: reais(reservaResto), metas: reais(metasResto), total: reais(cents(conta) + somaItens(() => true) + cents(ap.valor) + reservaResto + metasResto) };
    }
    // Reserva e metas pelo maior entre o informado e o que está nos bancos (o rendimento aparece primeiro no banco).
    const guardado = () => ({ reserva: reais(somaItens(i => parteDe(i) === 'reserva') + cents(saldos().reserva)), metas: reais(somaItens(i => parteDe(i) === 'metas') + cents(saldos().metas)) });
    const patrimonyTotal = () => { const s = saldos(); return reais(cents(s.total) - cents(s.conta) - somaItens(foraDoPatrimonio)); };
    const reserveMonths = () => { const f = avgFixedCost(); return f ? reserva().valor / f : 0; };

    /* Projeção de 12 meses: parte do saldo de hoje e só soma o que ainda não passou pela conta. */
    function projection(extra = null) {
      const start = curMonth(), td = hoje();
      const variable = avgVariable();
      const goalsM = Number(S.settings.goalsMonthly) || 0;
      const wishes = S.wishes.filter(w => w.status === 'lista' && w.month && w.id !== extra?.id).concat(extra ? [extra] : []);
      const abertas = faturas().filter(f => f.aberta);
      const a = ancora().data;
      let bal = cents(saldo().valor);
      const rows = [];
      for (let k = 0; k < 12; k++) {
        const m = addMonths(start, k);
        const itens = [];
        const add = (tipo, desc, valor, date) => { if (cents(valor)) itens.push({ tipo, desc, valor, date }); };
        const usar = (L, filtro) => { for (const l of L) if (filtro(l)) add(l.virtual || 'lancado', l.desc, l.kind === 'entrada' ? l.amount : -l.amount, l.date); };
        if (k === 0) {
          // Contas vencidas depois do saldo informado e ainda sem pagamento continuam pendentes.
          for (let p = mkOf(a); p < start; p = addMonths(p, 1)) usar(lines(p), l => l.virtual && l.date > a);
          usar(lines(m, { forecast: true }), l => l.virtual === 'previsto' || (l.virtual ? l.date > a : l.date > td && !l.card && !l.goalId));
          const left = (daysIn(m) - todayDay()) / daysIn(m);
          add('diaadia', 'Dia a dia estimado até o fim do mês', -variable * left);
          add('metas', 'Falta guardar no mês', -Math.max(0, goalsM - Math.max(0, summary(m).guardado)));
        } else {
          usar(lines(m, { forecast: true }), l => !l.card && !l.goalId);
          add('diaadia', 'Dia a dia estimado', -variable);
          add('metas', 'Guardar para metas', -goalsM);
        }
        for (const f of abertas) if (mkOf(f.vence) === m || (k === 0 && f.vence < `${m}-01`)) add('fatura', `Fatura que vence em ${f.vence.slice(8)}/${f.vence.slice(5, 7)}`, -f.valor, f.vence);
        const wishHere = [];
        for (const w of wishes) {
          const p = Math.max(1, Number(w.parcels) || 1), d = monthDiff(w.month, m), total = cents(w.price);
          if (d >= 0 && d < p) { const v = reais(centsThrough(total, p, d + 1) - centsThrough(total, p, d)); add('desejo', w.name, -v); wishHere.push({ id: w.id, amount: v }); }
        }
        let inc = 0, out = 0;
        for (const i of itens) { const c = cents(i.valor); if (c > 0) inc += c; else out -= c; }
        const inicio = bal;
        bal += inc - out;
        rows.push({ m, inicio: reais(inicio), inc: reais(inc), out: reais(out), bal: reais(bal), wishes: wishHere, itens });
      }
      return rows;
    }
    const firstNegative = rows => rows.find(r => r.bal < 0)?.m || null;
    function whenFits(w) {
      for (let k = 0; k < 12; k++) {
        const m = addMonths(curMonth(), k);
        if (projection({ ...w, month: m, status: 'lista' }).filter(r => r.m >= m).every(r => r.bal >= 0)) return m;
      }
      return null;
    }

    /* Ritmo do mês: contas fixas e parcelas entram no ideal no dia em que vencem; o resto do teto se espalha pelos dias. */
    function paceInfo(m) {
      const dim = daysIn(m);
      const upTo = m === curMonth() ? todayDay() : m < curMonth() ? dim : 0;
      const lim = Number(S.settings.limit) || 0;
      const spentDay = Array(dim + 1).fill(0), fixedDay = Array(dim + 1).fill(0);
      for (const l of lines(m)) {
        const p = parte(l);
        if (p.grupo !== 'pessoal') continue;
        const d = +l.date.slice(8), v = cents(p.valor);
        if (origem(l) !== 'diaadia') fixedDay[d] += v;
        if (d <= upTo) spentDay[d] += v;
      }
      const varBudget = Math.max(0, cents(lim) - fixedDay.reduce((s, x) => s + x, 0));
      const cum = [0], ideal = [0];
      for (let d = 1; d <= dim; d++) { cum.push(cum[d - 1] + spentDay[d]); ideal.push(ideal[d - 1] + fixedDay[d] + varBudget / dim); }
      return { dim, upTo, lim, cum: cum.map(reais), ideal: ideal.map(reais), dias: spentDay.map(reais), fixedRemaining: reais(fixedDay.slice(upTo + 1).reduce((s, x) => s + x, 0)), spent: reais(cum[upTo] || 0) };
    }

    /* Um dia por posição: o que é escolha do dia (livre) e o que já estava marcado (conta fixa ou parcela).
       A soma dos dois é o gasto pessoal do mês inteiro. */
    function porDia(m) {
      const dias = Array.from({ length: daysIn(m) }, (_, i) => ({ dia: i + 1, date: inMonth(m, i + 1), livre: 0, marcado: 0 }));
      for (const l of lines(m)) {
        const p = parte(l);
        if (p.grupo !== 'pessoal') continue;
        dias[+l.date.slice(8) - 1][origem(l) === 'diaadia' ? 'livre' : 'marcado'] += cents(p.valor);
      }
      return dias.map(d => ({ ...d, livre: reais(d.livre), marcado: reais(d.marcado), futuro: d.date > hoje() }));
    }
    /* A curva do mês: feito é o gasto somado dia a dia; ideal é o caminho que termina no teto;
       previsto soma as contas que ainda vencem e o seu gasto médio por dia. Na primeira semana o médio
       vem do mês anterior, porque poucos dias ainda não dizem nada. */
    function evolucao(m) {
      const p = paceInfo(m), dias = porDia(m), soma = l => l.reduce((s, d) => s + cents(d.livre), 0);
      const feito = p.cum.slice(0, p.upTo + 1), ideal = p.lim ? p.ideal : null;
      let previsto = null;
      if (p.upTo < p.dim) {
        const ant = porDia(addMonths(curMonth(), -1)), meu = m === curMonth() && p.upTo >= 7;
        const media = Math.max(0, meu ? soma(dias.slice(0, p.upTo)) / p.upTo : soma(ant) / ant.length);
        let v = cents(p.spent); previsto = [reais(v)];
        for (let d = p.upTo + 1; d <= p.dim; d++) { v += cents(dias[d - 1].marcado) + media; previsto.push(reais(Math.round(v))); }
      }
      return { dim: p.dim, upTo: p.upTo, teto: p.lim, feito, ideal, previsto, fecha: previsto ? previsto.at(-1) : p.spent, folga: ideal && p.upTo ? reais(cents(ideal[p.upTo]) - cents(p.spent)) : null };
    }
    /* Quanto cabe por dia até o fim do mês, já descontadas as contas fixas e parcelas que ainda vencem.
       resta = o que sobra para hoje depois do que já foi gasto hoje. */
    function podeGastar() {
      const lim = cents(S.settings.limit);
      if (!lim) return null;
      const m = curMonth(), dias = daysIn(m) - todayDay() + 1;
      const gastoHoje = cents(porDia(m)[todayDay() - 1].livre);
      const gastoMes = cents(summary(m).spend);
      const sobra = lim - (gastoMes - gastoHoje);
      const cada = Math.floor(sobra / dias);
      return { porDia: reais(cada), hoje: reais(gastoHoje), resta: reais(cada - gastoHoje), dias, sobra: reais(sobra), teto: reais(lim), gastoMes: reais(gastoMes), passou: reais(Math.max(0, gastoMes - lim)) };
    }

    /* Média mensal real por categoria, só de meses fechados com lançamento. */
    function mediaPorCategoria(n = 3) {
      const meses = Array.from({ length: n }, (_, k) => addMonths(curMonth(), -k - 1)).filter(m => S.transactions.some(t => mkOf(t.date) === m));
      const tot = {};
      for (const m of meses) for (const [id, v] of Object.entries(summary(m).byCat)) tot[id] = (tot[id] || 0) + cents(v);
      return { meses, media: Object.fromEntries(Object.entries(tot).map(([id, c]) => [id, reais(Math.round(c / meses.length))])) };
    }

    /* Plano da meta: quanto por mês, em que ritmo está, quando chega e o que cortar. */
    const CORTAVEIS = ['ifood', 'delivery', 'lazer', 'compras', 'assinaturas'];
    function planoMeta(g) {
      const falta = Math.max(0, cents(g.target) - cents(g.saved));
      const mes = curMonth();
      const prazo = g.deadline ? Math.max(1, monthDiff(mes, mkOf(g.deadline))) : 0;
      const precisa = prazo ? Math.ceil(falta / prazo) : 0;
      // Ritmo: depósitos menos retiradas nos últimos 3 meses corridos, contando desde o primeiro depósito.
      const hist = S.transactions.filter(t => t.goalId === g.id && t.date <= hoje());
      const desde = addMonths(mes, -2);
      const recentes = hist.filter(t => mkOf(t.date) >= desde);
      const primeiro = recentes.reduce((m, t) => t.date < m ? t.date : m, hoje());
      const meses = hist.some(t => mkOf(t.date) < desde) ? 3 : monthDiff(mkOf(primeiro), mes) + 1;
      const ritmo = recentes.length ? Math.max(0, Math.round(recentes.reduce((s, t) => s + cents(t.amount), 0) / meses)) : 0;
      const quando = (porMes) => porMes > 0 && falta > 0 ? addMonths(mes, Math.ceil(falta / porMes)) : null;
      const { media, meses: base } = mediaPorCategoria();
      const cortes = CORTAVEIS.filter(id => media[id] > 0 && !isBiz(id)).sort((a, b) => media[b] - media[a]).slice(0, 3).map(id => {
        const corte = Math.round(cents(media[id]) * 0.2);
        const novo = ritmo + corte, q = quando(novo);
        return { cat: id, media: media[id], corte: reais(corte), novoRitmo: reais(novo), quando: q, antes: q && quando(ritmo) ? monthDiff(q, quando(ritmo)) : null };
      });
      return { falta: reais(falta), prazo, precisa: reais(precisa), ritmo: reais(ritmo), mesesRitmo: meses, quando: quando(ritmo), noPrazo: prazo ? ritmo >= precisa : null, diferenca: reais(Math.max(0, precisa - ritmo)), cortes, base: base.length };
    }

    /* Retrato de um conjunto de compras (mercado, iFood): total, ticket médio, frequência e locais. */
    function retrato(catId, m, opts = {}) {
      const calc = L => {
        const its = L.filter(l => l.cat === catId && !l.virtual);
        const compras = its.filter(l => l.kind === 'saida');
        const locais = {};
        for (const l of its) { const k = l.nome || l.desc; (locais[k] ||= { nome: k, n: 0, cents: 0 }); if (l.kind === 'saida') locais[k].n++; locais[k].cents += (l.kind === 'saida' ? 1 : -1) * cents(l.amount); }
        const total = its.reduce((s, l) => s + (l.kind === 'saida' ? 1 : -1) * cents(l.amount), 0);
        return { itens: its, total: reais(total), n: compras.length, ticket: compras.length ? reais(Math.round(compras.reduce((s, l) => s + cents(l.amount), 0) / compras.length)) : 0, locais: Object.values(locais).map(l => ({ nome: l.nome, n: l.n, total: reais(l.cents) })).sort((a, b) => b.total - a.total) };
      };
      const ant = anterior(m, opts);
      const dias = opts.untilToday && m === curMonth() ? todayDay() : daysIn(m);
      const atual = calc(lines(m, opts));
      return { ...atual, dias, intervalo: atual.n ? dias / atual.n : 0, anterior: { ...calc(ant.lines), parcial: ant.parcial, dia: ant.dia, m: ant.m } };
    }

    return {
      recActive, recPaid, instPortion, instPaid, instTotalCents, instCentsThrough, instAmount, lines, summary, resumir, anterior, parte, origem,
      saldo, ancora, faturas, faturasSemCompras, ehPagamentoFatura, vencimento, avgVariable, avgFixedCost, reserva, aportes, investido, saldos, guardado, parteDe, patrimonyTotal, reserveMonths,
      projection, firstNegative, whenFits, paceInfo, porDia, evolucao, podeGastar, mediaPorCategoria, planoMeta, retrato, isBiz
    };
  }

  const api = { criar, lerCentavos, cents, reais, sum, mkOf, addMonths, monthDiff, daysIn, daysBetween, inMonth, centsThrough };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Calculo = api;
})(typeof window !== 'undefined' ? window : globalThis);
