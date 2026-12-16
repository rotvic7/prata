'use strict';
/* demo.js: base de demonstração. Pessoa, lojas e valores inventados, sempre em torno de hoje.
   Na versão publicada, é o que aparece para quem ainda não entrou com o Google. */
(function (root) {
  const { mkOf, addMonths, daysIn } = typeof module === 'object' && module.exports ? require('./calculo.js') : root.Calculo;
  function base(hoje) {
    const m0 = mkOf(hoje), p = n => String(n).padStart(2, '0'); let n = 0;
    const tx = [], at = (m, d) => `${m}-${p(Math.min(d, daysIn(m)))}`;
    const add = (m, d, desc, amount, cat, extra = {}) => { const date = at(m, d); if (date < hoje || (date === hoje && extra.recId)) tx.push({ id: `tx_f${++n}`, source: 'manual', date, desc, amount, kind: extra.kind || 'saida', cat, account: '', addedAt: `${date}T15:00:00.000Z`, ...extra }); };
    const recs = [['rec_sal', 'Salário fictício', 5200, 5, 'receitas', 'entrada'], ['rec_alu', 'Aluguel', 1450, 8, 'moradia', 'saida'], ['rec_luz', 'Energia', 182.4, 12, 'contas', 'saida'], ['rec_net', 'Internet', 99.9, 15, 'contas', 'saida'], ['rec_str', 'Streaming', 44.9, 20, 'assinaturas', 'saida'], ['rec_gym', 'Academia', 119.9, 10, 'saude', 'saida']]
      .map(([id, name, amount, day, cat, kind]) => ({ id, name, amount, day, cat, kind, start: addMonths(m0, -5), end: null, active: true }));
    for (let k = -5; k <= 0; k++) {
      const m = addMonths(m0, k), v = (x, q = 1) => Math.round(x * (100 + ((k + 6) * 37 * q) % 23) ) / 100;
      for (const r of recs) if (!(k === 0 && r.id === 'rec_luz')) add(m, r.day, r.name, r.amount, r.cat, { kind: r.kind, recId: r.id, recMonth: m });
      [[2, 'Mercado Modelo', 212.35], [9, 'Atacado Modelo', 168.9], [16, 'Mercado Modelo', 187.6], [24, 'Feira da Quadra', 74.25]].forEach(([d, l, x], i) => add(m, d, l, v(x, i + 1), 'mercado'));
      [[3, 'Lanche do Cerrado', 42.9], [7, 'Pizza da Vila', 68.5], [12, 'Lanche do Cerrado', 39.9], [21, 'Japonês Modelo', 82]].forEach(([d, l, x], i) => add(m, d, l, v(x, i + 2), 'ifood'));
      [[4, 'Corrida por app', 23.4, 'transporte'], [9 + ((k + 6) * 5) % 9, 'Posto Modelo', 150, 'transporte'], [13, 'Farmácia Modelo', 36.8, 'saude'], [18, 'Cinema Modelo', 54, 'lazer'], [22, 'Loja de Roupas Modelo', 139.9, 'compras']].forEach(([d, l, x, c], i) => add(m, d, l, v(x, i + 3), c));
      add(m, 6, 'Meta Ads', v(180, 2), 'anuncios', { plataforma: 'Meta Ads', projeto: 'proj_a' });
      add(m, 10, 'Google Ads', v(90, 3), 'anuncios', { plataforma: 'Google Ads', projeto: 'proj_b' });
      add(m, 9, 'Aplicação em CDB', 300, 'investimento');
      if (k > -4) add(m, 6, 'Guardado na meta: Viagem', 250, 'metas', { goalId: 'goal_v', source: 'meta' });
    }
    // Hoje só tem um gasto pequeno: a primeira tela precisa mostrar quanto ainda dá para gastar.
    tx.push({ id: `tx_f${++n}`, source: 'manual', date: hoje, desc: 'Padaria Modelo', amount: 12.5, kind: 'saida', cat: 'mercado', account: '', addedAt: `${hoje}T11:00:00.000Z` });
    return {
      version: 3, profile: { name: 'Pessoa Fictícia' },
      settings: { limit: 4300, bankName: 'Banco Modelo', balance: 1830.55, balanceDate: at(m0, 1), balanceAt: `${at(m0, 1)}T10:00:00.000Z`, goalsMonthly: 250, variableEstimate: null, hide: false, card: { closing: 28, due: 8 } },
      transactions: tx, recurrences: recs,
      installments: [{ id: 'inst_n', name: 'Notebook', totalCents: 360000, count: 10, first: addMonths(m0, -3), day: 14, cat: 'compras' }],
      futureIncomes: [{ id: 'fut_p', name: 'Projeto do cliente fictício', amount: 1200, month: addMonths(m0, 1), status: 'previsto', note: '' }],
      goals: [{ id: 'goal_v', name: 'Viagem', target: 6000, saved: 1800, deadline: at(addMonths(m0, 9), 1), image: '', priority: true }, { id: 'goal_c', name: 'Curso', target: 900, saved: 900, deadline: '', image: '', priority: false }],
      wishes: [{ id: 'wish_f', name: 'Fone de ouvido', price: 480, parcels: 4, month: addMonths(m0, 2), status: 'lista', link: '' }],
      emergency: { saved: 4200, targetMonths: 6 },
      investments: [
        { id: 'inv_c', tipo: 'cdb', name: 'CDB fictício', value: 3500, dentro: '' }, { id: 'inv_p', tipo: 'porquinho', name: 'Porquinho do Banco Modelo', value: 4200, dentro: 'reserva' },
        { id: 'inv_a', tipo: 'corretora', name: 'Corretora Modelo', value: 1850, dentro: '' }, { id: 'inv_b', tipo: 'cripto', name: 'Cripto fictícia', value: 640, dentro: '' }
      ],
      ads: { projetos: [{ id: 'proj_a', nome: 'Curso fictício' }, { id: 'proj_b', nome: 'Loja fictícia' }], retornos: [{ id: 'ret_1', valor: 620, date: at(m0, 8), projeto: 'proj_a', nota: '2 vendas' }] }
    };
  }
  const LIMITES = { mercado: 750, ifood: 260, transporte: 220, lazer: 120 };
  // Extrato curto, no formato que os bancos exportam. Duas linhas são vagas de propósito, para mostrar a pergunta.
  function extrato(hoje) {
    const dia = n => { const d = new Date(`${hoje}T12:00:00`); d.setDate(d.getDate() - n); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
    const l = [[8, 'SUPERMERCADO IRMAOS FICTICIOS', '-94,30'], [7, 'IFOOD *IFOOD', '-41,90'], [6, 'UBER *TRIP HELP.UBER.COM SAO PAULO', '-18,37'], [5, 'PIX ENVIADO MARIA DE SOUZA', '-80,00'], [4, 'PADARIA DO BAIRRO', '-14,50'], [3, 'AUTO POSTO CENTRAL LTDA', '-120,00'], [2, 'XPTO COMERCIO 9931', '-73,40'], [1, 'NETFLIX.COM', '-44,90']];
    return `Data Lançamento;Histórico;Valor\r\n${l.map(([n, d, v]) => `${dia(n)};${d};${v}`).join('\r\n')}\r\n`;
  }
  const api = { base, extrato, LIMITES };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Demo = api;
})(typeof window !== 'undefined' ? window : globalThis);
