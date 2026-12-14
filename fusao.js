// Junta mudanças feitas em dois aparelhos. Puro: usado pelo painel e pelos testes.
// base = última versão comum; meu = este aparelho; deles = a versão que está na nuvem.
(function (root) {
  'use strict';
  const eObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const igual = (a, b) => {
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => igual(x, b[i]));
    if (!eObj(a) || !eObj(b)) return false;
    const chaves = o => Object.keys(o).filter(k => o[k] !== undefined), ka = chaves(a), kb = chaves(b);
    return ka.length === kb.length && ka.every(k => igual(a[k], b[k]));
  };
  const temId = l => Array.isArray(l) && l.every(x => eObj(x) && x.id != null);
  const simples = l => Array.isArray(l) && l.every(x => !eObj(x) && !Array.isArray(x));
  // Diferença aqui não muda dinheiro: fica a deste aparelho, sem perguntar.
  const SEM_AVISO = /^(undoLog|learned|patrimonyHistory|imports|profile|createdAt|version|avisosFechados|settings\.(hide|avisosFechados))(\.|$)/;
  const c = v => Math.round((Number(v) || 0) * 100);

  function fundir(base, meu, deles) {
    const conflitos = [];
    const ancora = s => s?.settings?.balanceAt;
    const mesmaAncora = ancora(base) === ancora(meu) && ancora(base) === ancora(deles);
    // Guardar em dois aparelhos soma os dois movimentos.
    const soma = p => /^goals\.[^.]+\.saved$/.test(p) || (p === 'settings.balance' && mesmaAncora);

    function junta(b, m, d, p) {
      if (igual(m, d) || igual(d, b)) return m;
      if (igual(m, b)) return d;
      if (soma(p)) return (c(m) + c(d) - c(b)) / 100;
      if (eObj(m) && eObj(d)) {
        const out = {}, bb = eObj(b) ? b : {};
        for (const k of new Set([...Object.keys(d), ...Object.keys(m)])) {
          const v = junta(bb[k], m[k], d[k], p ? `${p}.${k}` : k);
          if (v !== undefined) out[k] = v;
        }
        return out;
      }
      if (temId(m) && temId(d)) return lista(temId(b) ? b : [], m, d, p);
      if (simples(m) && simples(d)) {
        const bb = new Set(simples(b) ? b : []), mm = new Set(m), dd = new Set(d);
        return [...new Set([...d, ...m])].filter(x => bb.has(x) ? mm.has(x) && dd.has(x) : true);
      }
      if (!SEM_AVISO.test(p)) conflitos.push(p);
      return m;
    }

    function lista(b, m, d, p) {
      const mapa = l => new Map(l.map(x => [x.id, x])), B = mapa(b), M = mapa(m), D = mapa(d), out = [];
      for (const x of d) {
        const meuX = M.get(x.id), era = B.get(x.id);
        if (meuX) out.push(junta(era, meuX, x, `${p}.${x.id}`));
        else if (!era || !igual(era, x)) out.push(x); // novo lá, ou apagado aqui e editado lá: fica
      }
      const pool = p === 'transactions' ? d.filter(x => !B.has(x.id) && doBanco(x)).map(chave) : [];
      for (const x of m) {
        if (D.has(x.id)) continue;
        const era = B.get(x.id);
        if (era) { if (!igual(era, x)) out.push(x); continue; }
        // O mesmo extrato importado nos dois aparelhos entra uma vez só.
        const i = p === 'transactions' && doBanco(x) ? pool.indexOf(chave(x)) : -1;
        if (i >= 0) pool.splice(i, 1); else out.push(x);
      }
      return out;
    }
    return { state: structuredClone(junta(base, meu, deles, '')), conflitos };
  }
  const doBanco = t => !!(t.bank || t.fitid || ['ofx', 'csv'].includes(t.source));
  const chave = t => [t.bank?.date || t.date, t.kind, c(t.amount), String(t.bank?.desc || t.desc).toLowerCase().replace(/\s+/g, ' ').trim()].join('|');

  const api = { fundir, igual };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Fusao = api;
})(typeof window !== 'undefined' ? window : globalThis);
