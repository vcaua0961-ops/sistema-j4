'use strict';
const app = document.getElementById('app');
let me = null;
let meta = { modules: [], roles: [], rolePerms: {} };
let view = 'dashboard';
let obrasCache = [];
let obraDetalheId = null;
const logoImg = (cls) => (window.LOGO_J4 ? `<img class="${cls}" src="${window.LOGO_J4}" alt="Logo J4 Projetos e Construções">` : '<div class="marca">J4</div>');

const MODULE_ICONS = { dashboard: '▦', propostas: '✎', obras: '⌂', diario: '☰', compras: '🛒', cotacoes: '⚖', estoque: '▤', tarefas: '✓', medicoes: '📐', documentos: '🗂', orcamento: '◈', financeiro: 'R$', clientes: '☺', fornecedores: '▣', rh: '⚑', usuarios: '⚿', auditoria: '◷' };
const MODULE_LABELS = { dashboard: 'Painel', propostas: 'Propostas', obras: 'Obras', diario: 'Diário da obra', compras: 'Compras', cotacoes: 'Cotações', estoque: 'Estoque', tarefas: 'Tarefas', medicoes: 'Medições', documentos: 'Documentos', orcamento: 'Orçamento', financeiro: 'Financeiro', clientes: 'Clientes', fornecedores: 'Fornecedores', rh: 'RH / Equipe', usuarios: 'Funcionários e acessos', auditoria: 'Auditoria' };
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

const mesLabel = (chave) => { const [a, m] = String(chave).split('-'); const nomes = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez']; return `${nomes[Number(m) - 1] || m}/${String(a).slice(2)}`; };
function graficoFluxo(meses) {
  if (!meses || !meses.length) return '';
  const max = Math.max(1, ...meses.flatMap((m) => [m.receitas, m.despesas]));
  return `<div class="cartao"><h3>Fluxo de caixa — últimos 6 meses</h3>
    <div class="grafico">${meses.map((m) => `<div class="grafico-mes">
      <div class="grafico-barras">
        <div class="grafico-barra receita" style="height:${Math.max(2, Math.round((m.receitas / max) * 100))}%" title="Entradas ${brl(m.receitas)}"></div>
        <div class="grafico-barra despesa" style="height:${Math.max(2, Math.round((m.despesas / max) * 100))}%" title="Saídas ${brl(m.despesas)}"></div>
      </div><span>${mesLabel(m.mes)}</span>
      <small>${brl(m.receitas - m.despesas)}</small></div>`).join('')}</div>
    <p class="muted"><span class="legenda receita"></span>Entradas pagas &nbsp; <span class="legenda despesa"></span>Saídas pagas</p></div>`;
}
function barrasValores(titulo, itens, vazio) {
  if (!itens || !itens.length) return `<div class="cartao"><h3>${titulo}</h3><p class="muted">${vazio}</p></div>`;
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return `<div class="cartao"><h3>${titulo}</h3>${itens.map((i) => `
    <div class="barra-linha"><span>${esc(i.rotulo)}</span><strong>${brl(i.valor)}</strong></div>
    <div class="barra ${i.classe || ''}"><div style="width:${Math.max(2, Math.round((i.valor / max) * 100))}%"></div></div>`).join('')}</div>`;
}
const arquivoParaDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file);
});

/* ---------- Telas de acesso ---------- */
function renderSetup() {
  app.innerHTML = `<div class="auth-wrap"><div class="auth">${logoImg('logo-auth')}<h1>Projetos &amp; Construções</h1><p class="marca-sub">Sistema da J4</p>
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
  app.innerHTML = `<div class="auth-wrap"><div class="auth">${logoImg('logo-auth')}<h1>Projetos &amp; Construções</h1><p class="marca-sub">Sistema da J4</p>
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
    <nav class="menu">${logoImg('logo-menu')}<div class="logo-sub">Projetos &amp; Construções</div>
      <div class="quem"><strong>${esc(me.nome)}</strong><br>${esc(ROLE_LABELS[me.cargo] || me.cargo)}</div>
      ${menu}<button id="sair"><span class="icone">⎋</span>Sair</button></nav>
    <main><div id="msg"></div><div id="conteudo"><p class="carregando">Carregando…</p></div></main></div>`;
  document.querySelectorAll('nav.menu button[data-view]').forEach((b) => {
    b.onclick = () => { view = b.dataset.view; renderApp(); };
  });
  document.getElementById('sair').onclick = async () => { await api('/api/logout', { method: 'POST', body: {} }); me = null; renderLogin(); };
  const views = { dashboard: vDashboard, propostas: vPropostas, obras: vObras, diario: vDiario, compras: vCompras, cotacoes: vCotacoes, estoque: vEstoque, tarefas: vTarefas, medicoes: vMedicoes, documentos: vDocumentos, orcamento: vOrcamento, financeiro: vFinanceiro, clientes: () => vCadastro('clientes'), fornecedores: () => vCadastro('fornecedores'), rh: vRh, usuarios: vUsuarios, auditoria: vAuditoria, 'obra-detalhe': vObraDetalhe };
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
  <div class="grade" style="margin-top:1rem">
    ${d.fluxo6Meses ? graficoFluxo(d.fluxo6Meses) : ''}
    ${d.propostas ? barrasValores('Propostas por status', [
      { rotulo: `Aprovadas (${d.propostas.aprovadas})`, valor: d.propostas.valorAprovado || 0, classe: 'verde' },
      { rotulo: `Pendentes (${d.propostas.pendentes})`, valor: d.propostas.valorPendente || 0, classe: 'amarela' },
      { rotulo: `Recusadas (${d.propostas.recusadas})`, valor: d.propostas.valorRecusado || 0, classe: 'vermelha' },
    ], 'Nenhuma proposta ainda.') : ''}
    ${d.despesasPorCategoria ? barrasValores('Despesas por categoria',
      d.despesasPorCategoria.slice(0, 6).map((c) => ({ rotulo: c.categoria, valor: c.valor })),
      'Nenhuma despesa lançada ainda.') : ''}
    ${d.despesasPorObra ? barrasValores('Despesas por obra',
      d.despesasPorObra.filter((o) => o.despesas > 0).slice(0, 6).map((o) => ({ rotulo: o.obraNome, valor: o.despesas })),
      'Nenhuma despesa por obra ainda.') : ''}
    ${d.estoqueBaixo && d.estoqueBaixo.length ? `<div class="cartao alerta"><h3>⚠ Estoque baixo</h3>
      ${d.estoqueBaixo.map((i) => `<p>${esc(i.nome)} — <strong>${esc(i.quantidade)} ${esc(i.unidade || '')}</strong> (mínimo ${esc(i.estoqueMinimo)})</p>`).join('')}</div>` : ''}
    ${d.tarefasPendentes !== null && d.tarefasPendentes !== undefined ? `<div class="cartao"><h3>Tarefas pendentes</h3><div class="valor">${d.tarefasPendentes}</div><p class="muted">Tarefas da equipe aguardando conclusão.</p></div>` : ''}
    ${d.medicoesPendentes !== null && d.medicoesPendentes !== undefined ? `<div class="cartao"><h3>Medições pendentes</h3><div class="valor">${d.medicoesPendentes}</div><p class="muted">Medições aguardando aprovação.</p></div>` : ''}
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
    const prog = o.progresso !== undefined && o.progresso !== null && o.progresso !== '' ? Number(o.progresso) : (o.etapas && o.etapas.length ? Math.round(o.etapas.reduce((a, e) => a + Number(e.percentual || 0), 0) / o.etapas.length) : 0);
    return `<div class="cartao"><h3>${esc(o.nome)}</h3>
    <p class="muted">${esc(o.clienteNome || '')} · ${esc(o.endereco || '')}<br>Orçamento: ${brl(o.orcamento)}${o.responsavel ? `<br>Responsável: ${esc(o.responsavel)}` : ''}${o.observacoes ? `<br>${esc(o.observacoes)}` : ''}</p>
    <div class="barra"><div style="width:${prog}%"></div></div><p><strong>${prog}%</strong></p>
    ${(o.etapas || []).map((e) => `<div class="linha"><span>${esc(e.nome)} — <strong>${e.percentual}%</strong>${e.dataInicio || e.dataFim ? `<br><span class="muted">${esc(e.dataInicio || '')} → ${esc(e.dataFim || '')}</span>` : ''}</span>
      ${can('obras', 'edit') ? `<input type="range" min="0" max="100" value="${e.percentual}" data-etapa="${e.id}" data-obra="${o.id}">` : ''}</div>`).join('')}
    <button class="secundario" data-detalhe="${o.id}">Ver detalhe da obra</button>
    ${can('obras', 'edit') ? `<form class="nova-etapa" data-obra="${o.id}"><input name="nome" placeholder="Nova etapa do escopo" required>
      <div class="linha"><label>Início<input name="dataInicio" type="date"></label><label>Previsão fim<input name="dataFim" type="date"></label></div>
      <button>Adicionar etapa</button></form>` : ''}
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
  document.querySelectorAll('button[data-detalhe]').forEach((b) => {
    b.onclick = () => { obraDetalheId = b.dataset.detalhe; view = 'obra-detalhe'; renderApp(); };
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
      <p class="muted">Receitas ${brl(o.receitas)} · Despesas ${brl(o.despesas)}<br>
      Orçamento previsto ${brl(o.orcamento)} · Saldo do orçamento <strong>${brl(o.saldoOrcamento)}</strong></p>
      <div class="barra ${o.orcamento && o.despesas > o.orcamento ? 'vermelha' : ''}"><div style="width:${o.orcamento ? Math.min(100, Math.round((o.despesas / o.orcamento) * 100)) : 0}%"></div></div>
      <div class="valor">${brl(o.resultado)}</div></div>`).join('')}
    ${resumo.despesasPorCategoria ? barrasValores('Despesas por categoria',
      resumo.despesasPorCategoria.map((c) => ({ rotulo: c.categoria, valor: c.valor })), 'Nenhuma despesa ainda.') : ''}
    ${resumo.fluxo6Meses ? graficoFluxo(resumo.fluxo6Meses) : ''}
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
  ${lanc.itens.map((l) => `<tr><td>${esc(l.descricao)}<br><span class="muted">${esc(l.categoria || '')}${l.observacoes ? `<br>${esc(l.observacoes).replaceAll('\n', '<br>')}` : ''}</span></td>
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


async function vEstoque() {
  await loadObras();
  const { itens } = await api('/api/estoque');
  const baixos = itens.filter((i) => Number(i.quantidade) <= Number(i.estoqueMinimo));
  content(`<h2>Estoque de insumos</h2>
  ${baixos.length ? `<div class="cartao alerta"><h3>⚠ Estoque baixo (${baixos.length})</h3>
    ${baixos.map((i) => `<p>${esc(i.nome)} — ${esc(i.quantidade)} ${esc(i.unidade || '')} (mínimo ${esc(i.estoqueMinimo)})</p>`).join('')}</div>` : ''}
  ${can('estoque', 'edit') ? `<form class="cartao" id="f"><h3>Novo insumo</h3>
    <label>Material<input name="nome" required placeholder="Ex.: cimento CP-II 50kg"></label>
    <div class="linha"><label>Quantidade<input name="quantidade" type="number" step="0.01" min="0"></label>
    <label>Unidade<input name="unidade" placeholder="sacos, m³, un…"></label>
    <label>Estoque mínimo<input name="estoqueMinimo" type="number" step="0.01" min="0"></label></div>
    <div class="linha"><label>Categoria<input name="categoria" placeholder="Estrutura, acabamento…"></label>
    <label>Obra<select name="obraId"><option value="">Estoque geral</option>${obraOptions()}</select></label></div>
    <label>Local<input name="local" placeholder="Almoxarifado, canteiro…"></label>
    <button>Salvar insumo</button></form>` : ''}
  <div class="grade">${itens.map((i) => { const baixo = Number(i.quantidade) <= Number(i.estoqueMinimo); return `<div class="cartao ${baixo ? 'alerta' : ''}">
    <h3>${esc(i.nome)} ${baixo ? '<span class="selo recusada">estoque baixo</span>' : ''}</h3>
    <div class="valor">${esc(i.quantidade)} <small>${esc(i.unidade || '')}</small></div>
    <p class="muted">Mínimo ${esc(i.estoqueMinimo)} · ${esc(i.categoria || '')}<br>${esc(i.obraId ? obraNome(i.obraId) : 'Estoque geral')}${i.local ? ' · ' + esc(i.local) : ''}</p>
    ${can('estoque', 'edit') ? `<form class="ajustar-estoque linha" data-id="${i.id}">
      <input name="quantidade" type="number" step="0.01" min="0" value="${esc(i.quantidade)}" aria-label="Nova quantidade">
      <button class="secundario">Atualizar qtd.</button></form>` : ''}
  </div>`; }).join('') || '<div class="vazio"><span class="vazio-icone">▤</span>Nenhum insumo no estoque ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/estoque', { method: 'POST', body: formData(f) }); vEstoque(); };
  document.querySelectorAll('form.ajustar-estoque').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/estoque/${form.dataset.id}`, { method: 'PATCH', body: formData(form) }); vEstoque(); };
  });
}

async function vCotacoes() {
  await loadObras();
  const [{ itens }, fornecedores] = await Promise.all([
    api('/api/cotacoes'),
    can('fornecedores') ? api('/api/fornecedores').catch(() => ({ itens: [] })) : Promise.resolve({ itens: [] }),
  ]);
  const grupos = {};
  for (const c of itens) { const k = `${c.obraId}|${String(c.item).toLowerCase()}`; (grupos[k] = grupos[k] || []).push(c); }
  content(`<h2>Cotações de compra</h2>
  <p class="muted">Compare fornecedores e preços do mesmo item e escolha a melhor cotação.</p>
  ${can('cotacoes', 'edit') ? `<form class="cartao" id="f"><h3>Nova cotação</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <label>Item<input name="item" required placeholder="Ex.: cimento CP-II 50kg (100 sacos)"></label>
    <div class="linha"><label>Fornecedor<input name="fornecedorNome" list="fornecedoresLista" required>
      <datalist id="fornecedoresLista">${fornecedores.itens.map((x) => `<option value="${esc(x.nome)}">`).join('')}</datalist></label>
    <label>Valor total (R$)<input name="valor" type="number" step="0.01" min="0" required></label>
    <label>Prazo (dias)<input name="prazoDias" type="number" min="0"></label></div>
    <label>Condições<input name="condicoes" placeholder="Frete, pagamento, validade…"></label>
    <button>Salvar cotação</button></form>` : ''}
  ${Object.values(grupos).map((grupo) => { const ordenado = [...grupo].sort((a, b) => Number(a.valor) - Number(b.valor));
    return `<h2>${esc(grupo[0].item)} <span class="muted">· ${esc(obraNome(grupo[0].obraId))}</span></h2>
    <div class="grade">${ordenado.map((c, idx) => `<div class="cartao ${c.status === 'escolhida' ? 'destaque' : ''}">
      <h3>${esc(c.fornecedorNome || 'Fornecedor')} ${idx === 0 && grupo.length > 1 ? '<span class="selo aprovada">menor preço</span>' : ''}</h3>
      <div class="valor">${brl(c.valor)}</div>
      <p class="muted">Prazo ${esc(c.prazoDias || '—')} dias · ${esc(c.condicoes || '')}</p>
      <span class="selo ${esc(c.status)}">${esc(c.status)}</span>
      ${can('cotacoes', 'edit') && c.status !== 'escolhida' ? `<div style="margin-top:.6rem"><button data-escolher="${c.id}">Escolher esta</button></div>` : ''}
    </div>`).join('')}</div>`; }).join('') || '<div class="vazio"><span class="vazio-icone">⚖</span>Nenhuma cotação ainda.</div>'}`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/cotacoes', { method: 'POST', body: formData(f) }); vCotacoes(); };
  document.querySelectorAll('button[data-escolher]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/cotacoes/${b.dataset.escolher}/escolher`, { method: 'POST', body: {} }); showOk('Cotação escolhida.'); vCotacoes(); } catch (err) { showError(err); } };
  });
}

async function vTarefas() {
  await loadObras();
  const { itens } = await api('/api/tarefas');
  const ordem = { pendente: 0, 'em andamento': 1, concluida: 2 };
  const lista = [...itens].sort((a, b) => (ordem[a.status] ?? 0) - (ordem[b.status] ?? 0));
  content(`<h2>Tarefas da equipe</h2>
  ${can('tarefas', 'edit') ? `<form class="cartao" id="f"><h3>Nova tarefa</h3>
    <label>Tarefa<input name="titulo" required placeholder="Ex.: conferir ferragem da laje"></label>
    <div class="linha"><label>Responsável<input name="responsavel"></label>
    <label>Obra<select name="obraId"><option value="">Empresa (geral)</option>${obraOptions()}</select></label></div>
    <div class="linha"><label>Prazo<input name="prazo" type="date"></label>
    <label>Prioridade<select name="prioridade"><option>normal</option><option>alta</option><option>baixa</option></select></label></div>
    <label>Detalhes<textarea name="descricao" rows="2"></textarea></label>
    <button>Salvar tarefa</button></form>` : ''}
  <div class="grade">${lista.map((t) => `<div class="cartao"><h3>${esc(t.titulo)}</h3>
    <p class="muted">${esc(t.responsavel || 'sem responsável')} · ${esc(t.obraId ? obraNome(t.obraId) : 'Empresa')}<br>
    Prazo ${esc(t.prazo || '—')} · prioridade ${esc(t.prioridade || 'normal')}</p>
    <p>${esc(t.descricao || '')}</p><span class="selo ${t.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(t.status)}</span>
    ${can('tarefas', 'edit') && t.status !== 'concluida' ? `<div class="linha" style="margin-top:.6rem">
      ${t.status === 'pendente' ? `<button class="secundario" data-tarefa="${t.id}" data-status="em andamento">Começar</button>` : ''}
      <button data-tarefa="${t.id}" data-status="concluida">Concluir</button></div>` : ''}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">✓</span>Nenhuma tarefa ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/tarefas', { method: 'POST', body: formData(f) }); vTarefas(); };
  document.querySelectorAll('button[data-tarefa]').forEach((b) => {
    b.onclick = async () => { await api(`/api/tarefas/${b.dataset.tarefa}`, { method: 'PATCH', body: { status: b.dataset.status } }); vTarefas(); };
  });
}

async function vMedicoes() {
  await loadObras();
  const { itens } = await api('/api/medicoes');
  content(`<h2>Medições da obra</h2>
  <p class="muted">Ao aprovar uma medição, o sistema cria a conta a receber no financeiro.</p>
  ${can('medicoes', 'edit') ? `<form class="cartao" id="f"><h3>Nova medição</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Título<input name="titulo" required placeholder="Ex.: Medição 03 — estrutura"></label>
    <label>Período<input name="periodo" placeholder="Ex.: dez/2026"></label></div>
    <div class="linha"><label>Valor (R$)<input name="valor" type="number" step="0.01" min="0" required></label>
    <label>Executado (%)<input name="percentual" type="number" min="0" max="100"></label>
    <label>Vencimento<input name="data" type="date"></label></div>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Salvar medição</button></form>` : ''}
  <div class="grade">${itens.map((m) => `<div class="cartao"><h3>${esc(m.titulo)}</h3>
    <p class="muted">${esc(obraNome(m.obraId))} · ${esc(m.periodo || '')} · ${esc(m.percentual || 0)}% executado</p>
    <div class="valor">${brl(m.valor)}</div><p>${esc(m.observacoes || '')}</p>
    <span class="selo ${m.status === 'aprovada' ? 'aprovada' : m.status === 'paga' ? 'pago' : 'pendente'}">${esc(m.status)}</span>
    ${can('medicoes', 'edit') && m.status === 'pendente' ? `<div style="margin-top:.6rem"><button data-aprovar="${m.id}">Aprovar e gerar a receber</button></div>` : ''}
    ${can('medicoes', 'edit') && m.status === 'aprovada' ? `<div style="margin-top:.6rem"><button class="secundario" data-paga="${m.id}">Marcar como paga</button></div>` : ''}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">📐</span>Nenhuma medição ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/medicoes', { method: 'POST', body: formData(f) }); vMedicoes(); };
  document.querySelectorAll('button[data-aprovar]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/medicoes/${b.dataset.aprovar}/aprovar`, { method: 'POST', body: {} }); showOk('Medição aprovada e conta a receber criada.'); vMedicoes(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('button[data-paga]').forEach((b) => {
    b.onclick = async () => { await api(`/api/medicoes/${b.dataset.paga}`, { method: 'PATCH', body: { status: 'paga' } }); vMedicoes(); };
  });
}

async function vDocumentos() {
  await loadObras();
  const { itens } = await api('/api/documentos');
  content(`<h2>Documentos da obra</h2>
  ${can('documentos', 'edit') ? `<form class="cartao" id="f"><h3>Enviar documento</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Título<input name="titulo" required placeholder="Ex.: contrato assinado"></label>
    <label>Tipo<input name="tipo" placeholder="Contrato, projeto, ART, foto…"></label></div>
    <label>Arquivo (PDF ou foto, até 5 MB)<input name="arquivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Enviar documento</button></form>` : ''}
  <div class="grade">${itens.map((d) => `<div class="cartao"><h3>${esc(d.titulo)}</h3>
    <p class="muted">${esc(obraNome(d.obraId))} · ${esc(d.tipo || '')}<br>Enviado por ${esc(d.criadoPor || '')}</p>
    <p>${esc(d.observacoes || '')}</p>
    ${d.arquivo ? `<a class="btn" href="/uploads/${esc(d.arquivo)}" target="_blank" rel="noopener">Abrir arquivo</a>` : '<span class="muted">Sem arquivo anexado.</span>'}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">🗂</span>Nenhum documento ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const d = formData(f); delete d.arquivo;
    const file = f.querySelector('input[name=arquivo]').files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) return showError(new Error('Arquivo maior que 5 MB.'));
      d.arquivoDataUrl = await arquivoParaDataUrl(file); d.arquivoNome = file.name;
    }
    try { await api('/api/documentos', { method: 'POST', body: d }); showOk('Documento enviado.'); vDocumentos(); }
    catch (err) { showError(err); }
  };
}

async function vOrcamento() {
  await loadObras();
  const { itens } = await api('/api/orcamento');
  const porObra = {};
  for (const i of itens) (porObra[i.obraId] = porObra[i.obraId] || []).push(i);
  content(`<h2>Orçamento — previsto × realizado</h2>
  <p class="muted">O realizado soma as despesas do financeiro com a mesma categoria e obra. Use a mesma categoria nos lançamentos (ex.: Material, Mão de obra).</p>
  ${can('orcamento', 'edit') ? `<form class="cartao" id="f"><h3>Item do orçamento</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Categoria<input name="categoria" required placeholder="Material, mão de obra…"></label>
    <label>Valor previsto (R$)<input name="valorPrevisto" type="number" step="0.01" min="0" required></label></div>
    <label>Descrição<input name="descricao"></label>
    <button>Salvar item</button></form>` : ''}
  ${Object.entries(porObra).map(([obraId, lista]) => {
    const previsto = lista.reduce((a, i) => a + Number(i.valorPrevisto || 0), 0);
    const realizado = lista.reduce((a, i) => a + Number(i.realizado || 0), 0);
    return `<h2>${esc(obraNome(obraId))}</h2>
    <div class="cartao"><div class="barra-linha"><span>Previsto</span><strong>${brl(previsto)}</strong></div>
      <div class="barra-linha"><span>Realizado</span><strong>${brl(realizado)}</strong></div>
      <div class="barra-linha"><span>Saldo</span><strong>${brl(previsto - realizado)}</strong></div>
      <div class="barra ${realizado > previsto ? 'vermelha' : ''}"><div style="width:${previsto ? Math.min(100, Math.round((realizado / previsto) * 100)) : 0}%"></div></div></div>
    <table><tr><th>Categoria</th><th>Previsto</th><th>Realizado</th><th>Diferença</th><th>Consumido</th></tr>
    ${lista.map((i) => `<tr><td>${esc(i.categoria)}<br><span class="muted">${esc(i.descricao || '')}</span></td>
      <td>${brl(i.valorPrevisto)}</td><td>${brl(i.realizado)}</td>
      <td>${brl(i.diferenca)}</td><td>${esc(i.percentualConsumido)}%</td></tr>`).join('')}</table>`;
  }).join('') || '<div class="vazio"><span class="vazio-icone">◈</span>Nenhum item de orçamento ainda.</div>'}`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/orcamento', { method: 'POST', body: formData(f) }); vOrcamento(); };
}

async function vObraDetalhe() {
  await loadObras();
  const obra = obrasCache.find((o) => o.id === obraDetalheId) || obrasCache[0];
  if (!obra) { content('<div class="vazio">Nenhuma obra cadastrada.</div>'); return; }
  const prog = obra.progresso !== undefined && obra.progresso !== null && obra.progresso !== '' ? Number(obra.progresso) : (obra.etapas && obra.etapas.length ? Math.round(obra.etapas.reduce((a, e) => a + Number(e.percentual || 0), 0) / obra.etapas.length) : 0);
  const [diario, documentos, medicoes, tarefas, orcamento, resumo] = await Promise.all([
    can('diario') ? api(`/api/diario?obraId=${obra.id}`).catch(() => ({ itens: [] })) : { itens: [] },
    can('documentos') ? api('/api/documentos').catch(() => ({ itens: [] })) : { itens: [] },
    can('medicoes') ? api('/api/medicoes').catch(() => ({ itens: [] })) : { itens: [] },
    can('tarefas') ? api('/api/tarefas').catch(() => ({ itens: [] })) : { itens: [] },
    can('orcamento') ? api('/api/orcamento').catch(() => ({ itens: [] })) : { itens: [] },
    can('financeiro') ? api('/api/financeiro/resumo').catch(() => null) : null,
  ]);
  const fin = resumo ? resumo.porObra.find((o) => o.obraId === obra.id) : null;
  const orc = orcamento.itens.filter((i) => i.obraId === obra.id);
  content(`<button class="secundario" id="voltar">← Obras</button>
  <div class="hero" style="margin-top:1rem"><h2>${esc(obra.nome)}</h2>
    <p>${esc(obra.clienteNome || '')} · ${esc(obra.endereco || '')} · ${esc(obra.status || '')}${obra.responsavel ? ` · Responsável: ${esc(obra.responsavel)}` : ''}${obra.dataInicio ? ` · Início: ${esc(obra.dataInicio)}` : ''}</p>
    ${obra.observacoes ? `<p>${esc(obra.observacoes)}</p>` : ''}</div>
  <div class="grade">
    <div class="cartao"><h3>Progresso do escopo</h3><div class="barra"><div style="width:${prog}%"></div></div>
      <div class="valor">${prog}%</div></div>
    ${fin ? `<div class="cartao"><h3>Financeiro da obra</h3>
      <p class="muted">Orçamento previsto ${brl(fin.orcamento)}<br>Despesas ${brl(fin.despesas)} · Receitas ${brl(fin.receitas)}<br>
      Saldo do orçamento <strong>${brl(fin.saldoOrcamento)}</strong></p><div class="valor">${brl(fin.resultado)}</div></div>` : ''}
  </div>
  <h2>Etapas e cronograma</h2><div class="grade">
    ${(obra.etapas || []).map((e) => `<div class="cartao"><h3>${esc(e.nome)}</h3>
      <div class="barra"><div style="width:${e.percentual}%"></div></div>
      <p><strong>${e.percentual}%</strong>${e.responsavel ? ' · ' + esc(e.responsavel) : ''}${e.status ? ' · ' + esc(e.status) : ''}</p>
      <p class="muted">${e.dataInicio || e.dataFim ? `${esc(e.dataInicio || '')} → ${esc(e.dataFim || '')}` : 'Sem datas no cronograma.'}</p></div>`).join('')
      || '<div class="vazio">Nenhuma etapa cadastrada.</div>'}
  </div>
  ${orc.length ? `<h2>Orçamento previsto × realizado</h2>
    <table><tr><th>Categoria</th><th>Previsto</th><th>Realizado</th><th>Diferença</th></tr>
    ${orc.map((i) => `<tr><td>${esc(i.categoria)}</td><td>${brl(i.valorPrevisto)}</td><td>${brl(i.realizado)}</td><td>${brl(i.diferenca)}</td></tr>`).join('')}</table>` : ''}
  <h2>Diário e fotos</h2><div class="grade">
    ${diario.itens.map((x) => `<div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
      <p class="muted">${esc(x.data)} · ${esc(x.autorNome)}</p><p>${esc(x.concluidoHoje)}</p></div>`).join('')
      || '<div class="vazio">Nenhum diário ainda.</div>'}
  </div>
  <h2>Medições</h2><div class="grade">
    ${medicoes.itens.filter((m) => m.obraId === obra.id).map((m) => `<div class="cartao"><h3>${esc(m.titulo)}</h3>
      <div class="valor">${brl(m.valor)}</div><span class="selo pendente">${esc(m.status)}</span></div>`).join('')
      || '<div class="vazio">Nenhuma medição ainda.</div>'}
  </div>
  <h2>Tarefas</h2><div class="grade">
    ${tarefas.itens.filter((t) => t.obraId === obra.id).map((t) => `<div class="cartao"><h3>${esc(t.titulo)}</h3>
      <p class="muted">${esc(t.responsavel || '')} · prazo ${esc(t.prazo || '—')}</p>
      <span class="selo ${t.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(t.status)}</span></div>`).join('')
      || '<div class="vazio">Nenhuma tarefa ainda.</div>'}
  </div>
  <h2>Documentos</h2><div class="grade">
    ${documentos.itens.filter((d) => d.obraId === obra.id).map((d) => `<div class="cartao"><h3>${esc(d.titulo)}</h3>
      <p class="muted">${esc(d.tipo || '')}</p>
      ${d.arquivo ? `<a class="btn" href="/uploads/${esc(d.arquivo)}" target="_blank" rel="noopener">Abrir arquivo</a>` : ''}</div>`).join('')
      || '<div class="vazio">Nenhum documento ainda.</div>'}
  </div>`);
  document.getElementById('voltar').onclick = () => { view = 'obras'; renderApp(); };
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
    app.innerHTML = `<div class="auth-wrap"><div class="auth">${logoImg('logo-auth')}<h1>Projetos &amp; Construções</h1><p class="marca-sub">Sistema da J4</p><div class="erro">${esc(e.message)}</div></div></div>`;
  }
})();
