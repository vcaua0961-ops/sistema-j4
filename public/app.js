'use strict';
const app = document.getElementById('app');
let me = null;
let meta = { modules: [], roles: [], rolePerms: {} };
let view = 'dashboard';
let obrasCache = [];

const MODULE_ICONS = { dashboard: '▦', propostas: '✎', obras: '⌂', diario: '☰', compras: '🛒', financeiro: 'R$', clientes: '☺', fornecedores: '▣', rh: '⚑', usuarios: '⚿', auditoria: '◷' };
const MODULE_LABELS = { dashboard: 'Painel', propostas: 'Propostas', obras: 'Obras', diario: 'Diário da obra', compras: 'Compras', financeiro: 'Financeiro', clientes: 'Clientes', fornecedores: 'Fornecedores', rh: 'RH / Equipe', usuarios: 'Funcionários e acessos', auditoria: 'Auditoria' };
const ROLE_LABELS = { dono: 'Dono', engenheiro: 'Engenheiro', encarregado: 'Empreiteiro / Encarregado geral', financeiro: 'Financeiro', compras: 'Compras', rh: 'RH', campo: 'Equipe de campo' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const can = (m, level = 'view') => me && (me.cargo === 'dono' || (me.permissoes[m] && me.permissoes[m][level]));

async function api(path, opts = {}) {
  const resp = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.erro || 'Algo deu errado. Tente de novo.');
  return data;
}
function formData(form) {
  const out = {};
  for (const [k, v] of new FormData(form).entries()) out[k] = v;
  return out;
}
function showError(e) {
  const el = document.getElementById('msg');
  if (el) { el.className = 'erro'; el.textContent = e.message; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  else alert(e.message);
}
function showOk(texto) {
  const el = document.getElementById('msg');
  if (el) { el.className = 'aviso'; el.textContent = texto; }
}
const obraNome = (id) => (obrasCache.find((o) => o.id === id) || {}).nome || '—';
async function loadObras() {
  try { obrasCache = (await api('/api/obras')).itens; } catch { obrasCache = []; }
  return obrasCache;
}
const obraOptions = (selected) => obrasCache.map((o) => `<option value="${o.id}" ${o.id === selected ? 'selected' : ''}>${esc(o.nome)}</option>`).join('');

/* ---------- Telas de acesso ---------- */
function renderSetup() {
  app.innerHTML = `<div class="auth-wrap"><div class="auth"><div class="marca">J4</div><h1>Projetos &amp; Construções</h1><p class="marca-sub">Sistema da J4</p>
    <p class="auth-intro">Primeiro acesso: crie sua conta de dono. Depois, cadastre a equipe e defina o acesso de cada um.</p>
    <div id="msg"></div>
    <form id="f"><label>Seu nome<input name="nome" required autocomplete="name"></label>
    <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
    <label>Senha (mínimo 8 caracteres)<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label>
    <button type="submit">Criar minha conta e entrar</button></form></div></div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { me = (await api('/api/setup', { method: 'POST', body: formData(e.target) })).user; renderApp(); }
    catch (err) { showError(err); }
  };
}
function renderLogin() {
  app.innerHTML = `<div class="auth-wrap"><div class="auth"><div class="marca">J4</div><h1>Projetos &amp; Construções</h1><p class="marca-sub">Sistema da J4</p>
    <p class="auth-intro">Acesse com seu e-mail e senha.</p>
    <div id="msg"></div>
    <form id="f"><label>E-mail<input name="email" type="email" required autocomplete="email"></label>
    <label>Senha<input name="senha" type="password" required autocomplete="current-password"></label>
    <button type="submit">Entrar</button></form>
    <p class="dica">No celular, adicione à tela inicial para usar como app.</p></div></div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { me = (await api('/api/login', { method: 'POST', body: formData(e.target) })).user; renderApp(); }
    catch (err) { showError(err); }
  };
}

/* ---------- Estrutura principal ---------- */
function renderApp() {
  const menu = meta.modules.filter((m) => can(m)).map((m) =>
    `<button data-view="${m}" class="${view === m ? 'ativo' : ''}"><span class="icone">${MODULE_ICONS[m] || '•'}</span>${MODULE_LABELS[m]}</button>`).join('');
  app.innerHTML = `<div class="layout">
    <nav class="menu"><div class="logo">J4</div><div class="logo-sub">Projetos &amp; Construções</div>
      <div class="quem"><strong>${esc(me.nome)}</strong><br>${esc(ROLE_LABELS[me.cargo] || me.cargo)}</div>
      ${menu}<button id="sair"><span class="icone">⎋</span>Sair</button></nav>
    <main><div id="msg"></div><div id="conteudo"><p class="carregando">Carregando…</p></div></main></div>`;
  document.querySelectorAll('nav.menu button[data-view]').forEach((b) => {
    b.onclick = () => { view = b.dataset.view; renderApp(); };
  });
  document.getElementById('sair').onclick = async () => { await api('/api/logout', { method: 'POST', body: {} }); me = null; renderLogin(); };
  const views = { dashboard: vDashboard, propostas: vPropostas, obras: vObras, diario: vDiario, compras: vCompras, financeiro: vFinanceiro, clientes: () => vCadastro('clientes'), fornecedores: () => vCadastro('fornecedores'), rh: vRh, usuarios: vUsuarios, auditoria: vAuditoria };
  (views[view] || vDashboard)().catch(showError);
}
const content = (html) => { document.getElementById('conteudo').innerHTML = html; };

async function vDashboard() {
  await loadObras();
  const d = await api('/api/dashboard');
  const fc = d.fluxoCaixa;
  content(`<div class="hero"><h2>Painel da J4</h2><p>Obras, propostas, compras e caixa em um só lugar.</p></div>
  <div class="grade">
    ${fc ? `<div class="cartao"><h3>Fluxo de caixa realizado</h3><div class="valor">${brl(fc.saldoRealizado)}</div>
      <p class="muted">Entradas pagas ${brl(fc.receitasPagas)} · Saídas pagas ${brl(fc.despesasPagas)}<br>
      A receber ${brl(fc.aReceber)} · A pagar ${brl(fc.aPagar)}<br>Previsto: <strong>${brl(fc.saldoPrevisto)}</strong></p></div>` : ''}
    ${d.propostas ? `<div class="cartao"><h3>Propostas</h3><div class="valor">${brl(d.propostas.valorAprovado)}</div>
      <p class="muted">${d.propostas.aprovadas} aprovadas · ${d.propostas.pendentes} pendentes · ${d.propostas.recusadas} recusadas</p></div>` : ''}
    <div class="cartao"><h3>Compras aguardando</h3><div class="valor">${d.comprasPendentes}</div>
      <p class="muted">Pedidos da obra aguardando aprovação.</p></div>
  </div>
  <h2>Obras</h2><div class="grade">
    ${d.obras.map((o) => `<div class="cartao"><h3>${esc(o.nome)}</h3>
      <p class="muted">${esc(o.clienteNome || '')} · ${esc(o.status || '')}</p>
      <div class="barra"><div style="width:${o.progresso}%"></div></div>
      <p><strong>${o.progresso}%</strong> do escopo</p>
      ${(o.etapas || []).map((e) => `<p class="muted">${esc(e.nome)} — ${e.percentual}%</p>`).join('')}
      ${o.ultimoDiario ? `<p class="muted">Último diário (${esc(o.ultimoDiario.data)}, ${esc(o.ultimoDiario.autorNome)}): ${esc(o.ultimoDiario.concluidoHoje)}</p>` : '<p class="muted">Sem diário ainda.</p>'}
    </div>`).join('') || '<div class="vazio"><span class="vazio-icone">⌂</span>Nenhuma obra por aqui ainda.</div>'}
  </div>
  <h2>Diário recente</h2><div class="grade">
    ${d.diarioRecente.map((x) => `<div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
      <h3>${esc(obraNome(x.obraId))}</h3><p class="muted">${esc(x.data)} · ${esc(x.autorNome)}${x.etapaNome ? ' · ' + esc(x.etapaNome) : ''}</p>
      <p>${esc(x.concluidoHoje)}</p></div>`).join('') || '<div class="vazio"><span class="vazio-icone">☰</span>Nenhum diário enviado ainda.</div>'}
  </div>`);
}

async function vPropostas() {
  const { itens } = await api('/api/propostas');
  content(`<h2>Propostas</h2>
  ${can('propostas', 'edit') ? `<form class="cartao" id="f"><h3>Nova proposta</h3>
    <label>Título<input name="titulo" required></label>
    <div class="linha"><label>Cliente<input name="clienteNome"></label>
    <label>Valor (R$)<input name="valor" type="number" step="0.01" min="0"></label></div>
    <label>Descrição<textarea name="descricao" rows="2"></textarea></label>
    <button>Salvar proposta</button></form>` : ''}
  <div class="grade">${itens.map((p) => `<div class="cartao"><h3>${esc(p.titulo)}</h3>
    <p class="muted">${esc(p.clienteNome || '')}</p><div class="valor">${brl(p.valor)}</div>
    <p>${esc(p.descricao || '')}</p><span class="selo ${esc(p.status)}">${esc(p.status || 'pendente')}</span>
    ${can('propostas', 'edit') ? `<div class="linha" style="margin-top:.6rem">
      <button data-status="aprovada" data-id="${p.id}">Aprovar</button>
      <button class="secundario" data-status="pendente" data-id="${p.id}">Pendente</button>
      <button class="perigo" data-status="recusada" data-id="${p.id}">Recusar</button></div>` : ''}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">✎</span>Nenhuma proposta ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/propostas', { method: 'POST', body: { ...formData(f), status: 'pendente' } }); vPropostas(); };
  document.querySelectorAll('button[data-status]').forEach((b) => {
    b.onclick = async () => { await api(`/api/propostas/${b.dataset.id}`, { method: 'PATCH', body: { status: b.dataset.status } }); vPropostas(); };
  });
}

async function vObras() {
  await loadObras();
  content(`<h2>Obras</h2>
  ${can('obras', 'edit') ? `<form class="cartao" id="f"><h3>Nova obra</h3>
    <label>Nome da obra<input name="nome" required></label>
    <div class="linha"><label>Cliente<input name="clienteNome"></label>
    <label>Orçamento (R$)<input name="orcamento" type="number" step="0.01" min="0"></label></div>
    <label>Endereço<input name="endereco"></label>
    <label>Etapas do escopo (uma por linha)<textarea name="etapasTexto" rows="4" placeholder="Fundação&#10;Estrutura&#10;Alvenaria&#10;Acabamento"></textarea></label>
    <button>Criar obra</button></form>` : ''}
  <div class="grade">${obrasCache.map((o) => {
    const prog = o.etapas && o.etapas.length ? Math.round(o.etapas.reduce((a, e) => a + Number(e.percentual || 0), 0) / o.etapas.length) : 0;
    return `<div class="cartao"><h3>${esc(o.nome)}</h3>
    <p class="muted">${esc(o.clienteNome || '')} · ${esc(o.endereco || '')}<br>Orçamento: ${brl(o.orcamento)}</p>
    <div class="barra"><div style="width:${prog}%"></div></div><p><strong>${prog}%</strong></p>
    ${(o.etapas || []).map((e) => `<div class="linha"><span>${esc(e.nome)} — <strong>${e.percentual}%</strong></span>
      ${can('obras', 'edit') ? `<input type="range" min="0" max="100" value="${e.percentual}" data-etapa="${e.id}" data-obra="${o.id}">` : ''}</div>`).join('')}
    ${can('obras', 'edit') ? `<form class="linha nova-etapa" data-obra="${o.id}"><input name="nome" placeholder="Nova etapa do escopo" required><button>Adicionar</button></form>` : ''}
  </div>`; }).join('') || '<div class="vazio"><span class="vazio-icone">⌂</span>Nenhuma obra ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const d = formData(f);
    d.etapas = String(d.etapasTexto || '').split('\n').map((n) => n.trim()).filter(Boolean).map((nome) => ({ nome, percentual: 0 }));
    delete d.etapasTexto;
    await api('/api/obras', { method: 'POST', body: { ...d, status: 'em andamento' } }); vObras();
  };
  document.querySelectorAll('input[data-etapa]').forEach((r) => {
    r.onchange = async () => { await api(`/api/obras/${r.dataset.obra}/etapas/${r.dataset.etapa}`, { method: 'PATCH', body: { percentual: r.value } }); vObras(); };
  });
  document.querySelectorAll('form.nova-etapa').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/obras/${form.dataset.obra}/etapas`, { method: 'POST', body: formData(form) }); vObras(); };
  });
}

async function vDiario() {
  await loadObras();
  const { itens } = await api('/api/diario');
  content(`<h2>Diário da obra</h2>
  ${can('diario', 'edit') ? `<form class="cartao" id="f"><h3>Enviar andamento do dia</h3>
    <label>Obra<select name="obraId" id="obraSel" required>${obraOptions()}</select></label>
    <label>Etapa / escopo<select name="etapaId" id="etapaSel"></select></label>
    <label>Andamento dessa etapa (%)<input name="percentualEtapa" type="number" min="0" max="100" placeholder="Ex.: 60"></label>
    <label>O que foi concluído hoje<textarea name="concluidoHoje" rows="3" required placeholder="Ex.: concretamos a laje do térreo"></textarea></label>
    <label>Equipe presente<textarea name="equipePresente" rows="2" placeholder="Quem trabalhou hoje / quem faltou"></textarea></label>
    <label>Ocorrências / atrasos<textarea name="ocorrencias" rows="2"></textarea></label>
    <label>Foto da obra<input name="foto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"></label>
    <button>Enviar diário</button></form>` : ''}
  <div class="grade">${itens.map((x) => `<div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
    <h3>${esc(obraNome(x.obraId))}</h3>
    <p class="muted">${esc(x.data)} · ${esc(x.autorNome)}${x.etapaNome ? ' · ' + esc(x.etapaNome) : ''}${x.percentualEtapa !== null && x.percentualEtapa !== undefined ? ' · ' + x.percentualEtapa + '%' : ''}</p>
    <p><strong>Concluído:</strong> ${esc(x.concluidoHoje)}</p>
    ${x.equipePresente ? `<p class="muted"><strong>Equipe:</strong> ${esc(x.equipePresente)}</p>` : ''}
    ${x.ocorrencias ? `<p class="muted"><strong>Ocorrências:</strong> ${esc(x.ocorrencias)}</p>` : ''}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">☰</span>Nenhum diário enviado ainda.</div>'}</div>`);
  const obraSel = document.getElementById('obraSel');
  const etapaSel = document.getElementById('etapaSel');
  const fillEtapas = () => {
    const obra = obrasCache.find((o) => o.id === obraSel.value);
    etapaSel.innerHTML = '<option value="">— sem etapa —</option>' + ((obra && obra.etapas) || []).map((e) => `<option value="${e.id}">${esc(e.nome)} (${e.percentual}%)</option>`).join('');
  };
  if (obraSel) { fillEtapas(); obraSel.onchange = fillEtapas; }
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    const d = formData(f); delete d.foto;
    if (d.percentualEtapa === '') delete d.percentualEtapa;
    const file = f.querySelector('input[name=foto]').files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) return showError(new Error('Foto maior que 5 MB. Tire outra ou reduza.'));
      d.fotoDataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file);
      });
    }
    try { await api('/api/diario', { method: 'POST', body: d }); showOk('Diário enviado.'); vDiario(); }
    catch (err) { showError(err); }
  };
}

async function vCompras() {
  await loadObras();
  const { itens } = await api('/api/compras');
  const podeAprovar = can('compras', 'edit') && !['encarregado', 'campo'].includes(me.cargo);
  content(`<h2>Compras</h2>
  ${can('compras', 'edit') ? `<form class="cartao" id="f"><h3>Solicitar compra / lista de materiais</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <label>Item<input name="item" required placeholder="Ex.: cimento CP-II 50kg"></label>
    <div class="linha"><label>Quantidade<input name="quantidade" type="number" step="0.01" min="0"></label>
    <label>Unidade<input name="unidade" placeholder="sacos, m³, un…"></label>
    <label>Urgência<select name="urgencia"><option>normal</option><option>alta</option><option>baixa</option></select></label></div>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Enviar solicitação</button></form>` : ''}
  <div class="grade">${itens.map((c) => `<div class="cartao"><h3>${esc(c.item)}</h3>
    <p class="muted">${esc(obraNome(c.obraId))} · ${esc(c.quantidade)} ${esc(c.unidade || '')} · urgência ${esc(c.urgencia || 'normal')}<br>
    Solicitado por ${esc(c.solicitadoPor || '')}</p><p>${esc(c.observacoes || '')}</p>
    <span class="selo ${esc(c.status)}">${esc(c.status)}</span>
    ${podeAprovar && c.status === 'solicitada' ? `<div class="linha" style="margin-top:.6rem">
      <button data-id="${c.id}" data-status="aprovada">Aprovar</button>
      <button class="perigo" data-id="${c.id}" data-status="recusada">Recusar</button></div>` : ''}
    ${podeAprovar && c.status === 'aprovada' ? `<div class="linha" style="margin-top:.6rem">
      <button data-id="${c.id}" data-status="comprada">Marcar como comprada</button></div>` : ''}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">🛒</span>Nenhuma solicitação ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/compras', { method: 'POST', body: formData(f) }); vCompras(); };
  document.querySelectorAll('button[data-status]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/compras/${b.dataset.id}`, { method: 'PATCH', body: { status: b.dataset.status } }); vCompras(); } catch (err) { showError(err); } };
  });
}

async function vFinanceiro() {
  await loadObras();
  const [resumo, lanc, extrato] = await Promise.all([
    api('/api/financeiro/resumo'), api('/api/lancamentos'), api('/api/financeiro/extrato'),
  ]);
  const fc = resumo.fluxoCaixa;
  const pendentes = lanc.itens.filter((l) => !l.conciliadoCom);
  content(`<h2>Financeiro e fluxo de caixa</h2>
  <div class="grade">
    <div class="cartao"><h3>Realizado</h3><div class="valor">${brl(fc.saldoRealizado)}</div>
      <p class="muted">Entradas ${brl(fc.receitasPagas)} · Saídas ${brl(fc.despesasPagas)}</p></div>
    <div class="cartao"><h3>Previsto</h3><div class="valor">${brl(fc.saldoPrevisto)}</div>
      <p class="muted">A receber ${brl(fc.aReceber)} · A pagar ${brl(fc.aPagar)}</p></div>
    ${resumo.porObra.map((o) => `<div class="cartao"><h3>${esc(o.obraNome)}</h3>
      <p class="muted">Receitas ${brl(o.receitas)} · Despesas ${brl(o.despesas)}</p>
      <div class="valor">${brl(o.resultado)}</div></div>`).join('')}
  </div>
  ${can('financeiro', 'edit') ? `<form class="cartao" id="f"><h3>Novo lançamento (conta a pagar/receber)</h3>
    <div class="linha"><label>Tipo<select name="tipo"><option value="despesa">Despesa / a pagar</option><option value="receita">Receita / a receber</option></select></label>
    <label>Obra<select name="obraId"><option value="">Empresa (geral)</option>${obraOptions()}</select></label></div>
    <label>Descrição<input name="descricao" required></label>
    <div class="linha"><label>Valor (R$)<input name="valor" type="number" step="0.01" min="0" required></label>
    <label>Vencimento<input name="vencimento" type="date"></label>
    <label>Situação<select name="status"><option value="pendente">Pendente</option><option value="pago">Pago/recebido</option></select></label></div>
    <label>Categoria<input name="categoria" placeholder="Material, mão de obra, medição…"></label>
    <button>Salvar lançamento</button></form>
  <div class="cartao"><h3>Conciliação Santander Empresas (extrato OFX)</h3>
    <p class="muted">Baixe o extrato em formato OFX no internet banking do Santander Empresas e importe aqui.
    O sistema casa cada movimentação com um lançamento de mesmo valor e data próxima. Nunca informe senha do banco neste sistema.</p>
    <input type="file" id="ofx" accept=".ofx,.qfx,text/plain">
    <button id="importar">Importar e conciliar</button></div>` : ''}
  <h2>Lançamentos</h2>
  <table><tr><th>Descrição</th><th>Obra</th><th>Valor</th><th>Vencimento</th><th>Situação</th></tr>
  ${lanc.itens.map((l) => `<tr><td>${esc(l.descricao)}<br><span class="muted">${esc(l.categoria || '')}</span></td>
    <td>${esc(l.obraId ? obraNome(l.obraId) : 'Empresa')}</td>
    <td>${l.tipo === 'receita' ? '+' : '−'} ${brl(l.valor)}</td><td>${esc(l.vencimento || '')}</td>
    <td><span class="selo ${esc(l.status)}">${esc(l.status)}</span>${l.conciliadoCom ? ' <span class="selo aprovada">conciliado</span>' : ''}</td></tr>`).join('')}
  </table>
  <h2>Extrato importado</h2>
  <table><tr><th>Data</th><th>Descrição do banco</th><th>Valor</th><th>Conciliação</th></tr>
  ${extrato.itens.map((t) => `<tr><td>${esc(t.data)}</td><td>${esc(t.descricao)}</td><td>${brl(t.valor)}</td>
    <td>${t.conciliada ? '<span class="selo aprovada">conciliada</span>' : can('financeiro', 'edit')
      ? `<span class="linha"><select id="sel-${t.id}">${pendentes.map((l) => `<option value="${l.id}">${esc(l.descricao)} (${brl(l.valor)})</option>`).join('')}</select>
         <button data-conciliar="${t.id}">Conciliar</button></span>` : '<span class="selo pendente">pendente</span>'}</td></tr>`).join('')}
  </table>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/lancamentos', { method: 'POST', body: formData(f) }); vFinanceiro(); };
  const btn = document.getElementById('importar');
  if (btn) btn.onclick = async () => {
    const file = document.getElementById('ofx').files[0];
    if (!file) return showError(new Error('Escolha o arquivo OFX primeiro.'));
    try {
      const conteudo = await file.text();
      const r = await api('/api/financeiro/ofx', { method: 'POST', body: { conteudo } });
      showOk(`OFX importado: ${r.novas} movimentações novas, ${r.conciliadas} conciliadas automaticamente, ${r.duplicadas} duplicadas ignoradas.`);
      vFinanceiro();
    } catch (err) { showError(err); }
  };
  document.querySelectorAll('button[data-conciliar]').forEach((b) => {
    b.onclick = async () => {
      const lancamentoId = document.getElementById(`sel-${b.dataset.conciliar}`).value;
      await api('/api/financeiro/conciliar', { method: 'POST', body: { transacaoId: b.dataset.conciliar, lancamentoId } });
      vFinanceiro();
    };
  });
}

async function vCadastro(tipo) {
  const { itens } = await api(`/api/${tipo}`);
  const titulo = tipo === 'clientes' ? 'Clientes' : 'Fornecedores';
  content(`<h2>${titulo}</h2>
  ${can(tipo, 'edit') ? `<form class="cartao" id="f"><h3>Novo cadastro</h3>
    <label>Nome<input name="nome" required></label>
    <div class="linha"><label>Telefone/WhatsApp<input name="telefone"></label>
    <label>E-mail<input name="email" type="email"></label></div>
    <label>${tipo === 'clientes' ? 'CPF/CNPJ' : 'CNPJ'}<input name="documento"></label>
    ${tipo === 'fornecedores' ? '<label>Categoria<input name="categoria" placeholder="Material, locação, mão de obra…"></label>' : '<label>Endereço<input name="endereco"></label>'}
    <button>Salvar</button></form>` : ''}
  <div class="grade">${itens.map((i) => `<div class="cartao"><h3>${esc(i.nome)}</h3>
    <p class="muted">${esc(i.telefone || '')}<br>${esc(i.email || '')}<br>${esc(i.categoria || i.endereco || '')}</p></div>`).join('')
    || '<div class="vazio"><span class="vazio-icone">▣</span>Nenhum cadastro ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api(`/api/${tipo}`, { method: 'POST', body: formData(f) }); vCadastro(tipo); };
}

async function vRh() {
  await loadObras();
  const { itens } = await api('/api/rh');
  content(`<h2>RH / Controle de funcionários</h2>
  <p class="muted">A presença do dia vem do diário enviado pelo encarregado. Aqui o RH mantém a ficha e a avaliação da equipe.</p>
  ${can('rh', 'edit') ? `<form class="cartao" id="f"><h3>Novo funcionário (ficha)</h3>
    <label>Nome<input name="nome" required></label>
    <div class="linha"><label>Cargo/função<input name="cargo" placeholder="Pedreiro, ajudante…"></label>
    <label>Obra atual<select name="obraId"><option value="">—</option>${obraOptions()}</select></label></div>
    <div class="linha"><label>Telefone<input name="telefone"></label>
    <label>Admissão<input name="admissao" type="date"></label></div>
    <label>Avaliação<textarea name="avaliacao" rows="2" placeholder="Execução, entendimento das tarefas, pontualidade…"></textarea></label>
    <button>Salvar ficha</button></form>` : ''}
  <div class="grade">${itens.map((i) => `<div class="cartao"><h3>${esc(i.nome)}</h3>
    <p class="muted">${esc(i.cargo || '')} · ${esc(i.obraId ? obraNome(i.obraId) : 'sem obra')}<br>${esc(i.telefone || '')}</p>
    ${i.avaliacao ? `<p><strong>Avaliação:</strong> ${esc(i.avaliacao)}</p>` : ''}
    ${can('rh', 'edit') ? `<form class="avaliar" data-id="${i.id}"><label>Atualizar avaliação<textarea name="avaliacao" rows="2">${esc(i.avaliacao || '')}</textarea></label><button class="secundario">Salvar avaliação</button></form>` : ''}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">⚑</span>Nenhuma ficha ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/rh', { method: 'POST', body: formData(f) }); vRh(); };
  document.querySelectorAll('form.avaliar').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/rh/${form.dataset.id}`, { method: 'PATCH', body: formData(form) }); vRh(); };
  });
}

function permCheckboxes(prefix, perms) {
  return `<div class="perm-grade"><strong>Módulo</strong><strong>Ver</strong><strong>Editar</strong>
  ${meta.modules.map((m) => `<span>${MODULE_LABELS[m]}</span>
    <input type="checkbox" name="${prefix}-view-${m}" ${perms[m] && perms[m].view ? 'checked' : ''}>
    <input type="checkbox" name="${prefix}-edit-${m}" ${perms[m] && perms[m].edit ? 'checked' : ''}>`).join('')}</div>`;
}
function readPerms(form, prefix) {
  const out = {};
  for (const m of meta.modules) {
    out[m] = {
      view: !!form.querySelector(`[name="${prefix}-view-${m}"]`).checked,
      edit: !!form.querySelector(`[name="${prefix}-edit-${m}"]`).checked,
    };
  }
  return out;
}
function obraCheckboxes(prefix, selected) {
  if (!obrasCache.length) return '<p class="muted">Cadastre uma obra antes para atribuir ao encarregado/campo.</p>';
  return obrasCache.map((o) => `<label class="check"><input type="checkbox" name="${prefix}-obra" value="${o.id}" ${selected.includes(o.id) ? 'checked' : ''}> ${esc(o.nome)}</label>`).join('');
}
const readObras = (form, prefix) => [...form.querySelectorAll(`[name="${prefix}-obra"]:checked`)].map((i) => i.value);

async function vUsuarios() {
  await loadObras();
  const { itens } = await api('/api/usuarios');
  content(`<h2>Funcionários e acessos</h2>
  <p class="muted">Cada um entra com seu e-mail e senha. Defina cargo, módulos e obras de cada funcionário.</p>
  <form class="cartao" id="f"><h3>Criar login de funcionário</h3>
    <label>Nome<input name="nome" required></label>
    <div class="linha"><label>E-mail (login)<input name="email" type="email" required></label>
    <label>Senha inicial<input name="senha" type="text" required minlength="8" placeholder="mín. 8 caracteres"></label></div>
    <label>Cargo<select name="cargo" id="cargoSel">${meta.roles.map((r) => `<option value="${r}" ${r === 'encarregado' ? 'selected' : ''}>${ROLE_LABELS[r]}</option>`).join('')}</select></label>
    <details open><summary>Permissões por módulo</summary><div id="permsNovo">${permCheckboxes('novo', meta.rolePerms.encarregado)}</div></details>
    <details><summary>Obras atribuídas (encarregado/campo)</summary>${obraCheckboxes('novo', [])}</details>
    <button>Criar funcionário</button></form>
  <div class="grade">${itens.map((u) => `<div class="cartao"><h3>${esc(u.nome)}</h3>
    <p class="muted">${esc(u.email)}<br>${esc(ROLE_LABELS[u.cargo] || u.cargo)} · ${u.ativo ? 'ativo' : 'desativado'}</p>
    <form class="editar-usuario" data-id="${u.id}">
      <label>Cargo<select name="cargo">${meta.roles.map((r) => `<option value="${r}" ${r === u.cargo ? 'selected' : ''}>${ROLE_LABELS[r]}</option>`).join('')}</select></label>
      <details><summary>Permissões</summary>${permCheckboxes(`u${u.id}`, u.permissoes)}</details>
      <details><summary>Obras atribuídas</summary>${obraCheckboxes(`u${u.id}`, u.obraIds || [])}</details>
      <label class="check"><input type="checkbox" name="ativo" ${u.ativo ? 'checked' : ''}> Acesso ativo</label>
      <label>Nova senha (opcional)<input name="senha" type="text" placeholder="deixe vazio para manter"></label>
      <button class="secundario">Salvar acessos</button>
    </form></div>`).join('')}</div>`);
  const cargoSel = document.getElementById('cargoSel');
  cargoSel.onchange = () => { document.getElementById('permsNovo').innerHTML = permCheckboxes('novo', meta.rolePerms[cargoSel.value]); };
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault(); const form = e.target; const d = formData(form);
    try {
      await api('/api/usuarios', { method: 'POST', body: { nome: d.nome, email: d.email, senha: d.senha, cargo: d.cargo, permissoes: readPerms(form, 'novo'), obraIds: readObras(form, 'novo') } });
      showOk('Funcionário criado. Envie o link do sistema com o e-mail e a senha inicial.'); vUsuarios();
    } catch (err) { showError(err); }
  };
  document.querySelectorAll('form.editar-usuario').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault(); const d = formData(form); const prefix = `u${form.dataset.id}`;
      const body = { cargo: d.cargo, permissoes: readPerms(form, prefix), obraIds: readObras(form, prefix), ativo: !!form.querySelector('[name=ativo]').checked };
      if (d.senha) body.senha = d.senha;
      try { await api(`/api/usuarios/${form.dataset.id}`, { method: 'PATCH', body }); showOk('Acessos atualizados.'); vUsuarios(); }
      catch (err) { showError(err); }
    };
  });
}

async function vAuditoria() {
  const { itens } = await api('/api/auditoria');
  content(`<h2>Auditoria</h2><table><tr><th>Quando</th><th>Quem</th><th>O quê</th></tr>
  ${itens.map((a) => `<tr><td>${esc(new Date(a.em).toLocaleString('pt-BR'))}</td><td>${esc(a.usuarioNome)}</td><td>${esc(a.detalhe)}</td></tr>`).join('')}</table>`);
}

(async function init() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  try {
    const s = await api('/api/status');
    meta = { modules: s.modules, roles: s.roles, rolePerms: s.rolePerms };
    if (s.needsSetup) return renderSetup();
    if (s.user) { me = s.user; return renderApp(); }
    renderLogin();
  } catch (e) {
    app.innerHTML = `<div class="auth-wrap"><div class="auth"><div class="marca">J4</div><h1>Projetos &amp; Construções</h1><p class="marca-sub">Sistema da J4</p><div class="erro">${esc(e.message)}</div></div></div>`;
  }
})();
