// Movimentos de meta (depósito e retirada) como transação, com histórico.
// Usado pelo painel (window.Metas) e pelos testes (require).
// Regra de 30/11: depositar em meta baixa o saldo e aparece no fluxo.
(function (root) {
  'use strict';

  // Categoria própria do tipo "guardado": entra nas saídas e no fluxo do mês, mas não conta como gasto,
  // e soma na fatia "guardado" da meta de 50/35/15. Não usa "reserva" (reserva de emergência) nem "investimento".
  const GOAL_CATEGORY = { id: 'metas', name: 'Metas', icon: 'trend', type: 'guardado', budget: 0 };
  const cents = n => Math.round(n * 100) / 100;

  function ensureGoalCategory(state) {
    state.categories = state.categories || [];
    if (!state.categories.some(c => c.id === GOAL_CATEGORY.id)) state.categories.push({ ...GOAL_CATEGORY });
  }

  // value > 0 guarda, value < 0 retira. A retirada nunca passa do que está guardado.
  // Devolve a transação criada. Depósito: saída positiva; retirada: saída negativa (devolve ao saldo).
  function moveGoal(state, goalId, value, { date, id }) {
    const goal = (state.goals || []).find(g => g.id === goalId);
    if (!goal) throw new Error('Meta não encontrada.');
    if (!Number.isFinite(value) || cents(value) === 0) throw new Error('Informe um valor diferente de zero.');
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Data inválida.');
    const saved = Number(goal.saved) || 0;
    const amount = value > 0 ? cents(value) : -cents(Math.min(-value, saved));
    if (amount === 0) throw new Error('Não há valor guardado nesta meta para retirar.');
    ensureGoalCategory(state);
    const tx = {
      id, date, amount, kind: 'saida', cat: GOAL_CATEGORY.id, account: '', source: 'meta', goalId,
      desc: amount > 0 ? `Guardado na meta: ${goal.name}` : `Retirado da meta: ${goal.name}`
    };
    state.transactions.push(tx);
    goal.saved = cents(saved + amount);
    state.settings = state.settings || {};
    state.settings.balance = cents((Number(state.settings.balance) || 0) - amount);
    return tx;
  }

  // Ao excluir um lançamento de meta, desfaz o efeito na meta e no saldo.
  function undoGoalTransaction(state, tx) {
    if (!tx || !tx.goalId) return;
    const goal = (state.goals || []).find(g => g.id === tx.goalId);
    if (goal) goal.saved = Math.max(0, cents((Number(goal.saved) || 0) - tx.amount));
    state.settings = state.settings || {};
    state.settings.balance = cents((Number(state.settings.balance) || 0) + tx.amount);
  }

  // Histórico da meta, do mais recente para o mais antigo.
  function goalHistory(state, goalId) {
    return (state.transactions || []).filter(t => t.goalId === goalId)
      .sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
  }

  const api = { GOAL_CATEGORY, ensureGoalCategory, moveGoal, undoGoalTransaction, goalHistory };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Metas = api;
})(typeof window !== 'undefined' ? window : globalThis);
