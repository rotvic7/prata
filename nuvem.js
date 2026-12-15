'use strict';
/* nuvem.js: entrada com Google e arquivo de dados no Drive do próprio usuário.
   Só liga na versão publicada, quando o config.js define PRATA_CONFIG.
   Permissão drive.file: o app enxerga apenas os arquivos que ele mesmo criou. */
const Nuvem = (() => {
  const cfg = typeof PRATA_CONFIG === 'undefined' ? null : PRATA_CONFIG;
  const on = !!cfg;
  const K = { token: 'prata_nuvem_token', conta: 'prata_nuvem_conta', arq: 'prata_nuvem_arquivo', ida: 'prata_nuvem_ida', calado: 'prata_nuvem_calado', volta: 'prata_nuvem_volta', dia: 'prata_nuvem_dia' };
  const ESCOPO = 'https://www.googleapis.com/auth/drive.file';
  const RAIZ = 'https://www.googleapis.com/drive/v3/', ENVIO = 'https://www.googleapis.com/upload/drive/v3/files';
  const ler = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const por = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } };
  const erro = (m, x) => Object.assign(new Error(m), x);
  const iosApp = () => navigator.standalone === true;
  const casa = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const valido = (folga = 60e3) => { const t = ler(K.token); return t && t.ate > Date.now() + folga ? t.v : null; };

  /* ---------- entrada ---------- */
  function entrar(calado = false) {
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
    por(K.ida, { state, hash: location.hash, calado, em: Date.now() });
    const p = new URLSearchParams({ client_id: cfg.clientId, redirect_uri: casa(), response_type: 'token', scope: ESCOPO, state });
    const conta = ler(K.conta);
    if (conta?.email) p.set('login_hint', conta.email);
    if (calado) p.set('prompt', 'none'); else if (!conta) p.set('prompt', 'select_account');
    location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${p}`);
  }
  // O Google devolve a chave no fim do endereço. Ela sai de lá antes de qualquer tela.
  function voltar() {
    const p = new URLSearchParams(location.hash.slice(1));
    if (!p.has('access_token') && !p.has('error')) return null;
    const ida = ler(K.ida); por(K.ida, null);
    const certa = !!ida && ida.state === p.get('state') && Date.now() - ida.em < 15 * 60e3;
    history.replaceState(null, '', location.pathname + (certa && /^#[a-z]+$/.test(ida.hash) ? ida.hash : ''));
    if (!certa) return 'A entrada expirou. Tente de novo.';
    if (p.has('error')) {
      if (ida.calado) { por(K.calado, Date.now()); return null; }
      return p.get('error') === 'access_denied' ? 'Você não liberou o acesso ao Drive.' : 'O Google não concluiu a entrada. Tente de novo.';
    }
    if (!(p.get('scope') || '').split(' ').includes(ESCOPO)) return 'Faltou marcar a permissão do Google Drive na tela do Google.';
    por(K.token, { v: p.get('access_token'), ate: Date.now() + (Number(p.get('expires_in')) || 3600) * 1000 });
    por(K.calado, null);
    if (iosApp()) por(K.volta, true);
    return null;
  }
  // A chave do Google dura 1 hora. Com a conta já liberada, renova sem perguntar.
  async function renovar(folga = 10 * 60e3) {
    if (!on || valido(folga) || !ler(K.conta) || navigator.onLine === false) return false;
    if (Date.now() - (ler(K.calado) || 0) < 6 * 3600e3) return false;
    if (iosApp() && !ler(K.volta)) return false; // no iPhone, só depois que a ida e volta funcionou uma vez
    try { await fetch(`${RAIZ}about`, { cache: 'no-store', signal: AbortSignal.timeout(4000) }); } catch { return false; } // sem internet de verdade
    entrar(true);
    return true;
  }
  function sair() {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('prata_')) localStorage.removeItem(k); sessionStorage.clear(); } catch { }
  }

  /* ---------- Drive ---------- */
  async function chamar(url, op = {}) {
    const t = valido(0);
    if (!t) throw erro('Entre com o Google', { acesso: 'google' });
    const r = await fetch(url, { cache: 'no-store', ...op, headers: { Authorization: `Bearer ${t}`, ...op.headers }, signal: AbortSignal.timeout(20000) });
    if (r.status === 401) { por(K.token, null); throw erro('Entre com o Google', { acesso: 'google' }); }
    if (r.status === 404) return null;
    if (!r.ok) throw erro(`Drive respondeu ${r.status}`, { status: r.status });
    return r;
  }
  const json = async r => r && r.json();
  const enviarJson = (metodo, corpo) => ({ method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  async function buscar(tipo, campos, ordem = 'createdTime') {
    const p = new URLSearchParams({ q: `appProperties has { key='prata' and value='${tipo}' } and trashed=false`, fields: `files(${campos})`, orderBy: ordem, pageSize: '100' });
    return (await json(await chamar(`${RAIZ}files?${p}`)))?.files || [];
  }
  const META = 'id,md5Checksum,trashed,appProperties';
  async function achar() {
    const id = ler(K.arq);
    if (id) {
      const m = await json(await chamar(`${RAIZ}files/${id}?fields=${META}`));
      if (m && !m.trashed && m.appProperties?.prata === 'base') return m; // outro aparelho pode ter separado um arquivo danificado
      por(K.arq, null);
    }
    const m = (await buscar('base', META))[0] || null;
    if (m) por(K.arq, m.id);
    return m;
  }
  let contaOk = false;
  async function conferirConta() {
    const u = (await json(await chamar(`${RAIZ}about?fields=user(emailAddress,permissionId)`)))?.user;
    if (!u) throw erro('Conta indisponível');
    const tinha = ler(K.conta);
    if (tinha && tinha.id !== u.permissionId) { por(K.token, null); throw erro('Outra conta', { acesso: 'outra-conta' }); }
    if (!tinha) por(K.conta, { id: u.permissionId, email: u.emailAddress });
    contaOk = true;
  }
  async function lerBase(anterior) {
    if (!contaOk) await conferirConta();
    const m = await achar();
    if (!m) return { revision: 'vazio', state: null };
    if (anterior?.revision === m.md5Checksum) return anterior;
    const r = await chamar(`${RAIZ}files/${m.id}?alt=media`);
    if (!r) return { revision: 'vazio', state: null };
    let d; try { d = JSON.parse(await r.text()); } catch { d = null; }
    if (!Array.isArray(d?.state?.transactions)) throw erro('Arquivo danificado', { acesso: 'danificada' });
    return { revision: m.md5Checksum, state: d.state, rev: d.rev, hist: d.hist || [] };
  }
  async function pasta() {
    const p = (await buscar('pasta', 'id'))[0];
    if (p) return p.id;
    return (await json(await chamar(`${RAIZ}files?fields=id`, enviarJson('POST', { name: 'Prata (finanças)', mimeType: 'application/vnd.google-apps.folder', appProperties: { prata: 'pasta' } })))).id;
  }
  /* Grava se ninguém mexeu desde a última leitura; senão devolve null e quem chamou lê de novo.
     O Drive não tem gravação condicional: se dois aparelhos gravarem no mesmo segundo, o histórico
     de versões dentro do arquivo mostra que uma ficou para trás, e ela é juntada de novo. */
  async function gravar(state, base, outra = null) {
    if (!contaOk) await conferirConta();
    const m = await achar();
    if ((m?.md5Checksum || 'vazio') !== base.revision) return null;
    if (m) await copiaDoDia(m.id);
    const rev = crypto.randomUUID(), hist = [...new Set([base.rev, outra, ...(base.hist || [])].filter(Boolean))].slice(0, 300);
    const corpo = JSON.stringify({ app: 'prata', rev, hist, salvoEm: new Date().toISOString(), state });
    let r;
    if (m) r = await json(await chamar(`${ENVIO}/${m.id}?uploadType=media&fields=${META}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: corpo }));
    else {
      const b = `prata${rev}`, meta = { name: 'financas.json', parents: [await pasta()], appProperties: { prata: 'base' } };
      r = await json(await chamar(`${ENVIO}?uploadType=multipart&fields=${META}`, {
        method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` },
        body: `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${corpo}\r\n--${b}--`
      }));
    }
    if (!r?.md5Checksum) throw erro('Falha ao salvar');
    por(K.arq, r.id);
    return { revision: r.md5Checksum, state, rev, hist };
  }

  /* ---------- cópias ---------- */
  const hojeTxt = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const copiar = async (id, nome) => chamar(`${RAIZ}files/${id}/copy?fields=id`, enviarJson('POST', { name: nome, parents: [await pasta()], appProperties: { prata: 'copia' } }));
  const listarCopias = () => buscar('copia', 'id,name,createdTime', 'createdTime desc');
  // 30 cópias mais novas e a mais nova de cada um dos 12 últimos meses.
  function sobrando(l) {
    const fica = new Set(l.slice(0, 30).map(x => x.id)), meses = new Set();
    for (const x of l) { const m = x.createdTime.slice(0, 7); if (!meses.has(m) && meses.size < 12) { meses.add(m); fica.add(x.id); } }
    return l.filter(x => !fica.has(x.id));
  }
  async function copiaDoDia(id) {
    const dia = hojeTxt(), nome = `copia-${dia}.json`;
    if (ler(K.dia) === dia) return;
    try {
      const l = await listarCopias();
      if (!l.some(x => x.name === nome)) await copiar(id, nome);
      for (const x of sobrando(l)) await chamar(`${RAIZ}files/${x.id}`, { method: 'DELETE' });
      por(K.dia, dia);
    } catch (e) { if (e.acesso) throw e; } // a cópia falhou: os dados ainda são salvos, e ela tenta de novo na próxima
  }
  async function lerCopia(id) {
    const d = JSON.parse(await (await chamar(`${RAIZ}files/${id}?alt=media`)).text());
    if (!Array.isArray(d?.state?.transactions)) throw erro('Cópia danificada');
    return d.state;
  }
  async function copiaAgora() { const m = await achar(); if (m && !await copiar(m.id, `antes-de-trocar-${hojeTxt()}.json`)) throw erro('Cópia não feita'); }
  // Arquivo danificado: guarda de lado, com outro nome, e libera a base para receber uma cópia.
  async function separarDanificado() {
    const m = await achar(); if (!m) return;
    await chamar(`${RAIZ}files/${m.id}?fields=id`, enviarJson('PATCH', { name: `danificado-${hojeTxt()}.json`, appProperties: { prata: 'danificado' } }));
    por(K.arq, null);
  }
  if (on && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  return { on, entrar, voltar, renovar, sair, ler: lerBase, gravar, copias: listarCopias, lerCopia, copiaAgora, separarDanificado, sobrando, conta: () => ler(K.conta)?.email || '', conhecida: () => !!ler(K.conta), valido: () => !!valido() };
})();
