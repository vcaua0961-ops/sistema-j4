'use strict';
const app = document.getElementById('app');
let me = null;
let minhaEmpresa = null;
let produto = { nome: 'ObraClara', precoMensal: 299, testeDias: 14, suporteEmail: '', suporteUrl: '', versao: '' };
let meta = { modules: [], roles: [], rolePerms: {}, appMode: 'j4' };
const modoProduto = () => meta.appMode === 'produto';
let view = 'dashboard';
let obrasCache = [];
let obraDetalheId = null;
let financeiroTela = 'menu';
let financeiroLancamentoId = null;
let financeiroVoltarPara = 'lancamentos';
let financeiroScrollMenu = 0;
let financeiroScrollLista = 0;
const ehJ4 = () => meta.appMode !== 'produto';
const logoImg = (cls) => (ehJ4() && window.LOGO_J4 ? `<img class="${cls}" src="${window.LOGO_J4}" alt="Logo J4 Projetos e Construções">` : `<div class="marca">${esc((minhaEmpresa && minhaEmpresa.nome || produto.nome || 'O').trim().slice(0, 2).toUpperCase())}</div>`);
const aplicarSessao = (data) => { me = data.user; minhaEmpresa = data.empresa || minhaEmpresa; produto = data.produto || produto; };

const MODULE_ICONS = { conta: '◉', dashboard: '▦', crm: '◎', propostas: '✎', obras: '⌂', cronograma: '▬', diario: '☰', qualidade: '✔', compras: '🛒', cotacoes: '⚖', estoque: '▤', tarefas: '✓', medicoes: '📐', documentos: '🗂', contratos: '✒', composicoes: 'Σ', orcamento: '◈', financeiro: 'R$', indicadores: '📊', clientes: '☺', fornecedores: '▣', posvenda: '★', rh: '⚑', usuarios: '⚿', auditoria: '◷' };
const MODULE_LABELS = { conta: 'Conta', dashboard: 'Painel', crm: 'Comercial', propostas: 'Propostas', obras: 'Obras', cronograma: 'Cronograma', diario: 'Diário', qualidade: 'Qualidade', compras: 'Compras', cotacoes: 'Cotações', estoque: 'Estoque', tarefas: 'Tarefas', medicoes: 'Medições', documentos: 'Documentos', contratos: 'Contratos', composicoes: 'Composições', orcamento: 'Orçamento', financeiro: 'Financeiro', indicadores: 'Indicadores', clientes: 'Clientes', fornecedores: 'Fornecedores', posvenda: 'Pós-venda', rh: 'Equipe', usuarios: 'Acessos', auditoria: 'Auditoria' };
const ROLE_LABELS = { dono: 'Dono', engenheiro: 'Engenheiro', encarregado: 'Encarregado', financeiro: 'Financeiro', compras: 'Compras', rh: 'RH', campo: 'Equipe de campo' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const can = (m, level = 'view') => me && (me.cargo === 'dono' || ((me.permissoes[m] || (meta.rolePerms[me.cargo] || {})[m] || {})[level]));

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

const dadosLinhas = (linhas) => {
  const validas = (linhas || []).filter((l) => l && l[1] !== null && l[1] !== undefined && l[1] !== '');
  if (!validas.length) return '';
  return `<dl class="dados-lista">${validas.map(([rotulo, valor, classe]) => `<div class="dados-linha"><dt>${esc(rotulo)}</dt><dd class="${esc(classe || '')}">${valor}</dd></div>`).join('')}</dl>`;
};
const dadosGrade = (linhas) => {
  const validas = (linhas || []).filter((l) => l && l[1] !== null && l[1] !== undefined && l[1] !== '');
  if (!validas.length) return '';
  return `<div class="dados-grade">${validas.map(([rotulo, valor, classe]) => `<div class="dado ${esc(classe || '')}"><span>${esc(rotulo)}</span><strong>${valor}</strong></div>`).join('')}</div>`;
};
const detalhesHtml = (titulo, conteudo, classe = '') => (conteudo
  ? `<details class="detalhes-bloco ${esc(classe)}"><summary><span>${esc(titulo)}</span><span class="chevron" aria-hidden="true">›</span></summary><div class="detalhes-conteudo">${conteudo}</div></details>`
  : '');
const chipsHtml = (chips) => {
  const validos = (chips || []).filter(Boolean);
  return validos.length ? `<div class="chips">${validos.map((c) => `<span class="selo ${esc(c.classe || '')}">${esc(c.texto)}</span>`).join('')}</div>` : '';
};
const descricaoHtml = (texto, rotulo = 'Observações') => {
  const valor = String(texto || '').trim();
  if (!valor) return '';
  if (valor.length <= 150) return `<p class="descricao">${esc(valor)}</p>`;
  return detalhesHtml(rotulo, `<p class="descricao">${esc(valor)}</p>`);
};
const rotuloStatus = (status) => String(status || '').replaceAll('_', ' ');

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
  return `<div class="cartao"><h3>Fluxo de caixa</h3>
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
const fmtDias = (v) => (v === null || v === undefined ? '—' : `${String(v).replace('.', ',')} dias`);
const fontePrazo = (p) => ({
  historico: `histórico de ${p.historicoQuantidade} conta(s)`,
  historico_pequeno: `histórico pequeno (${p.historicoQuantidade} conta(s))`,
  estimativa_aberto: 'estimativa das contas em aberto',
  sem_dados: 'sem dados ainda',
}[p.fonte] || 'estimativa');
const buracoTexto = (b) => (b && b.faltaCaixa
  ? { valor: brl(b.buraco), rotulo: 'diferença', detalhe: 'projeção' }
  : { valor: brl(Math.abs((b && b.buraco) || 0)), rotulo: 'folga', detalhe: 'projeção' });
function metasHtml(m) {
  if (!m) return '';
  if (!m.meta) return `<div class="cartao"><h3>Metas do mês</h3><p class="muted">Sem meta neste mês.</p></div>`;
  const linha = (rotulo, atual, alvo, prog, fmt) => `<div class="barra-linha"><span>${rotulo}</span><strong>${fmt(atual)} / ${fmt(alvo)}</strong></div>
    <div class="barra ${prog !== null && prog >= 100 ? 'verde' : ''}"><div style="width:${prog || 0}%"></div></div>`;
  return `<div class="cartao"><h3>Metas de ${esc(m.mes)}</h3>
    ${linha('Receita recebida', m.atual.receita, m.meta.receitaMeta, m.progresso.receita, brl)}
    ${linha('Margem do mês', m.atual.margemPercentual, m.meta.margemMeta, m.progresso.margem, (v) => (v === null || v === undefined ? 'sem base' : `${v}%`))}
    ${linha('Saldo em conta', m.atual.caixa, m.meta.caixaMeta, m.progresso.caixa, brl)}
    ${linha('Obras ativas', m.atual.obrasAtivas, m.meta.obrasMeta, m.progresso.obras, (v) => String(v ?? 0))}
  </div>`;
}
function cicloCaixaHtml(c, detalhado = false) {
  if (!c) return '';
  const buraco30 = (c.buracos || []).find((b) => b.dias === 30) || { buraco: 0, faltaCaixa: false };
  const estoqueTexto = c.estoque.incluiNoCiclo
    ? fmtDias(c.estoque.prazoDias)
    : (c.estoque.semValorCadastrado ? 'sem valor cadastrado' : 'fora do ciclo');
  const resumo = `<div class="cartao ciclo-caixa ">
    <h3>Ciclo de caixa</h3>
    <div class="ciclo-principal">
      <div><div class="ciclo-numero">${c.cicloDias === null ? '—' : esc(String(c.cicloDias).replace('.', ','))}</div>
      <p class="muted">${c.cicloDias === null ? 'sem dados' : 'dias'}</p></div>
      <div><div class="valor">${brl(c.capitalPreso)}</div>
      <p class="valor-rotulo">Capital em operação</p></div>
    </div>
    <div class="ciclo-grade">
      <div><strong>${fmtDias(c.pmr.dias)}</strong><span>para receber<br><small>${fontePrazo(c.pmr)}</small></span></div>
      <div><strong>${fmtDias(c.pmp.dias)}</strong><span>para pagar<br><small>${fontePrazo(c.pmp)}</small></span></div>
      <div><strong>${esc(estoqueTexto)}</strong><span>em estoque<br><small>${c.estoque.valor > 0 ? brl(c.estoque.valor) + ' em material' : 'cadastre o custo unitário'}</small></span></div>
      <div class="${buraco30.faltaCaixa ? 'ciclo-ruim' : ''}"><strong>${buracoTexto(buraco30).valor}</strong><span>${buracoTexto(buraco30).rotulo} em 30 dias<br><small>${buracoTexto(buraco30).detalhe}</small></span></div>
    </div>
  </div>`;
  if (!detalhado) return resumo;
  return `${resumo}
  <div class="cartao ciclo-detalhe">
    <h3>Detalhes</h3>
    ${dadosLinhas([
      ['A receber', brl(c.componentes.aReceber)],
      c.componentes.aReceberMedicoes ? ['Medições aprovadas incluídas', brl(c.componentes.aReceberMedicoes)] : null,
      ['Estoque', brl(c.componentes.estoqueValor)],
      ['A pagar', brl(c.componentes.aPagar)],
      ['Capital em operação', brl(c.capitalPreso)],
      c.medicoesPendentes.quantidade ? ['Medições aguardando aprovação', `${c.medicoesPendentes.quantidade} · ${brl(c.medicoesPendentes.valor)}`] : null,
      c.tendencia ? ['Tendência em 90 dias', `${fmtDias(c.tendencia.cicloAnteriorDias)} → ${fmtDias(c.tendencia.cicloRecenteDias)}`] : null,
    ])}
    ${c.medicoesPendentes.quantidade ? '<p class="texto-explicativo">Medições aguardando aprovação ainda não entram no capital em operação.</p>' : ''}
    <h3 class="subsecao">Projeção</h3>
    <div class="ciclo-grade ciclo-buracos">
      ${c.buracos.map((b) => `<div class="${b.faltaCaixa ? 'ciclo-ruim' : ''}"><strong>${buracoTexto(b).valor}</strong>
        <span>${buracoTexto(b).rotulo} em ${b.dias} dias<br><small>Entra ${brl(b.aReceber)}<br>Sai ${brl(b.aPagar)}</small></span></div>`).join('')}
    </div>
    ${c.alertas && c.alertas.length ? `<h3 class="subsecao">Atenção</h3><ul class="lista-alertas">${c.alertas.map((a) => `<li>${esc(a.mensagem)}</li>`).join('')}</ul>` : ''}
    ${detalhesHtml('Como é calculado', '<p class="texto-explicativo">Prazos são média ponderada por valor. Sem histórico suficiente, o sistema mostra estimativa das contas em aberto e avisa. Estoque só entra no ciclo com custo unitário cadastrado em todos os itens com saldo.</p>')}
  </div>
  <h2>Por obra</h2>
  <div class="grade ciclo-obras-cards">
  ${c.porObra.map((o) => { const b30 = o.buracos.find((b) => b.dias === 30) || {}; const b90 = o.buracos.find((b) => b.dias === 90) || {};
    return `<div class="cartao"><h3>${esc(o.obraNome)}</h3>
    <div class="valor">${brl(o.capitalPreso)}</div><p class="valor-rotulo">Capital em operação</p>
    ${dadosGrade([
      ['A receber', brl(o.aReceber)],
      ['Estoque', brl(o.estoqueValor)],
      ['A pagar', brl(o.aPagar)],
      ['Recebe em', fmtDias(o.prazoRecebimentoDias)],
      [`${buracoTexto(b30).rotulo} em 30 dias`, buracoTexto(b30).valor],
      [`${buracoTexto(b90).rotulo} em 90 dias`, buracoTexto(b90).valor],
    ])}</div>`; }).join('')}
  </div>
  <div class="ciclo-obras-tabela">
  <table><tr><th>Obra</th><th>A receber</th><th>Estoque</th><th>A pagar</th><th>Capital em operação</th><th>Recebe em</th><th>30 dias</th><th>90 dias</th></tr>
  ${c.porObra.map((o) => { const b30 = o.buracos.find((b) => b.dias === 30) || {}; const b90 = o.buracos.find((b) => b.dias === 90) || {};
    return `<tr><td>${esc(o.obraNome)}</td><td>${brl(o.aReceber)}</td><td>${brl(o.estoqueValor)}</td>
    <td>${brl(o.aPagar)}</td><td><strong>${brl(o.capitalPreso)}</strong></td>
    <td>${fmtDias(o.prazoRecebimentoDias)}</td>
    <td>${buracoTexto(b30).rotulo}: ${buracoTexto(b30).valor}</td>
    <td>${buracoTexto(b90).rotulo}: ${buracoTexto(b90).valor}</td></tr>`; }).join('')}
  </table></div>`;
}
const arquivoParaDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file);
});

/* ---------- Telas de acesso ---------- */
function renderSetup() {
  app.innerHTML = `<div class="auth-wrap"><div class="auth">${logoImg('logo-auth')}<h1>Projetos &amp; Construções</h1><p class="marca-sub">Sistema da J4</p>
    <p class="auth-intro">Crie a conta do dono.</p>
    <div id="msg"></div>
    <form id="f"><label>Seu nome<input name="nome" required autocomplete="name"></label>
    <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
    <label>Senha (mínimo 8 caracteres)<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label>
    <button type="submit">Criar minha conta e entrar</button></form></div></div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { aplicarSessao(await api('/api/setup', { method: 'POST', body: formData(e.target) })); renderApp(); }
    catch (err) { showError(err); }
  };
}
function renderLogin() {
  app.innerHTML = `<div class="auth-wrap"><div class="auth">${logoImg('logo-auth')}<h1>${ehJ4() ? 'Projetos &amp; Construções' : esc(produto.nome)}</h1><p class="marca-sub">${ehJ4() ? 'Sistema da J4' : 'Gestão de obras no celular'}</p>
    <p class="auth-intro">Acesse com seu e-mail e senha.</p>
    <div id="msg"></div>
    <form id="f"><label>E-mail<input name="email" type="email" required autocomplete="email"></label>
    <label>Senha<input name="senha" type="password" required autocomplete="current-password"></label>
    <button type="submit">Entrar</button></form>
    <button class="botao-texto auth-link" id="esqueci">Esqueci minha senha</button>
    ${modoProduto() ? `<button class="botao-texto auth-link" id="criar-empresa">Criar empresa e testar ${produto.testeDias} dias</button>` : ''}</div></div>`;
  document.getElementById('esqueci').onclick = renderEsqueci;
  const btnCriar = document.getElementById('criar-empresa');
  if (btnCriar) btnCriar.onclick = renderCadastro;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { aplicarSessao(await api('/api/login', { method: 'POST', body: formData(e.target) })); renderApp(); }
    catch (err) { showError(err); }
  };
}
function renderCadastro() {
  if (!modoProduto()) return renderLogin();
  app.innerHTML = `<div class="auth-wrap"><div class="auth auth-larga"><div class="marca">${esc(produto.nome.slice(0, 2).toUpperCase())}</div><h1>${esc(produto.nome)}</h1>
    <p class="auth-intro">Teste grátis por ${produto.testeDias} dias. Sem cartão.</p><div id="msg"></div>
    <form id="f">
      <label>Nome da construtora<input name="empresaNome" required autocomplete="organization"></label>
      <label>CNPJ (opcional)<input name="documento" autocomplete="off"></label>
      <label>Seu nome<input name="nome" required autocomplete="name"></label>
      <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
      <label>Senha<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label>
      <details class="auth-detalhe"><summary>Primeira obra (opcional)</summary>
        <label>Nome da obra<input name="obraNome"></label>
        <label>Endereço<input name="obraEndereco"></label>
      </details>
      <details class="auth-detalhe"><summary>Funcionário (opcional)</summary>
        <label>Nome<input name="funcionarioNome"></label>
        <label>E-mail<input name="funcionarioEmail" type="email"></label>
        <label>Senha inicial<input name="funcionarioSenha" type="password" minlength="8"></label>
        <label>Cargo<select name="funcionarioCargo"><option value="encarregado">Encarregado</option><option value="engenheiro">Engenheiro</option><option value="financeiro">Financeiro</option><option value="compras">Compras</option><option value="rh">RH</option><option value="campo">Equipe de campo</option></select></label>
      </details>
      <label class="check"><input type="checkbox" name="aceiteTermos" required> Aceito os <a href="/termos" target="_blank" rel="noopener">Termos</a> e a <a href="/privacidade" target="_blank" rel="noopener">Privacidade</a>.</label>
      <button type="submit">Começar teste</button></form>
    <button class="botao-texto auth-link" id="voltar-login">Já tenho conta</button></div></div>`;
  document.getElementById('voltar-login').onclick = renderLogin;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    const dados = formData(e.target); dados.aceiteTermos = !!e.target.aceiteTermos.checked;
    try { aplicarSessao(await api('/api/empresas/cadastro', { method: 'POST', body: dados })); renderApp(); }
    catch (err) { showError(err); }
  };
}
function renderEsqueci() {
  app.innerHTML = `<div class="auth-wrap"><div class="auth"><h1>Redefinir senha</h1><p class="auth-intro">Enviaremos um link para seu e-mail.</p><div id="msg"></div>
    <form id="f"><label>E-mail<input name="email" type="email" required autocomplete="email"></label><button>Enviar link</button></form>
    <button class="botao-texto auth-link" id="voltar">Voltar</button></div></div>`;
  document.getElementById('voltar').onclick = renderLogin;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { const r = await api('/api/senha/esqueci', { method: 'POST', body: formData(e.target) }); showOk(r.mensagem); }
    catch (err) { showError(err); }
  };
}
function renderRedefinir(token) {
  app.innerHTML = `<div class="auth-wrap"><div class="auth"><h1>Nova senha</h1><div id="msg"></div>
    <form id="f"><label>Nova senha<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label><button>Salvar senha</button></form></div></div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/api/senha/redefinir', { method: 'POST', body: { token, ...formData(e.target) } }); history.replaceState({}, '', '/app'); renderLogin(); showOk('Senha atualizada. Entre novamente.'); }
    catch (err) { showError(err); }
  };
}
function renderConvite(token) {
  app.innerHTML = `<div class="auth-wrap"><div class="auth"><h1>Convite</h1><p class="auth-intro">Crie sua senha para entrar.</p><div id="msg"></div>
    <form id="f"><label>Seu nome<input name="nome" autocomplete="name"></label>
    <label>Senha<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label><button>Entrar</button></form></div></div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { aplicarSessao(await api('/api/convites/aceitar', { method: 'POST', body: { token, ...formData(e.target) } })); history.replaceState({}, '', '/app'); renderApp(); }
    catch (err) { showError(err); }
  };
}
async function renderLegal(tipo) {
  const d = await api(`/api/legal/${tipo}`);
  app.innerHTML = `<div class="auth-wrap legal-wrap"><div class="auth auth-larga legal"><h1>${esc(d.titulo)}</h1><pre>${esc(d.texto)}</pre><a class="btn" href="/app">Voltar</a></div></div>`;
}

/* ---------- Estrutura principal ---------- */
// Setores agrupados: no notebook viram a sidebar; no celular, a folha dos três pontinhos.
const MENU_GROUPS = [
  { titulo: 'Obra', modulos: ['obras', 'cronograma', 'diario', 'qualidade', 'tarefas', 'medicoes', 'documentos'] },
  { titulo: 'Comercial', modulos: ['crm', 'propostas', 'clientes', 'contratos', 'posvenda'] },
  { titulo: 'Suprimentos', modulos: ['compras', 'cotacoes', 'estoque', 'fornecedores'] },
  { titulo: 'Financeiro', modulos: ['financeiro', 'orcamento', 'composicoes', 'indicadores'] },
  { titulo: 'Gestão', modulos: ['rh', 'usuarios', 'auditoria', 'conta'] },
];
// Atalhos da barra inferior do celular (máx. 4 + "Mais"), na ordem de importância.
// Se o cargo não tiver algum deles, a barra é completada com os permitidos seguintes.
const SHORTCUT_PRIORITY = ['dashboard', 'obras', 'diario', 'compras', 'financeiro', 'propostas', 'tarefas', 'cronograma', 'crm', 'estoque'];
const SHORT_LABELS = { dashboard: 'Painel', obras: 'Obras', diario: 'Diário', compras: 'Compras', financeiro: 'Financeiro', propostas: 'Propostas', tarefas: 'Tarefas', cronograma: 'Cronograma', crm: 'Comercial', estoque: 'Estoque' };

function renderApp() {
  const permitidos = [...meta.modules.filter((m) => can(m)), ...(me.cargo === 'dono' ? ['conta'] : [])];
  if (!permitidos.includes(view) && view !== 'obra-detalhe') view = permitidos[0] || 'dashboard';
  const tituloAtual = view === 'obra-detalhe' ? 'Detalhe da obra' : (MODULE_LABELS[view] || produto.nome);
  const botaoMenu = (m) => `<button data-view="${m}" class="${view === m ? 'ativo' : ''}" ${view === m ? 'aria-current="page"' : ''}><span class="icone" aria-hidden="true">${MODULE_ICONS[m] || '•'}</span><span>${MODULE_LABELS[m]}</span></button>`;
  const gruposHtml = MENU_GROUPS.map((g) => {
    const itens = g.modulos.filter((m) => permitidos.includes(m));
    if (!itens.length) return '';
    return `<div class="menu-grupo"><p class="menu-grupo-titulo">${g.titulo}</p>${itens.map(botaoMenu).join('')}</div>`;
  }).join('');
  const painelBtn = permitidos.includes('dashboard') ? `<div class="menu-grupo">${botaoMenu('dashboard')}</div>` : '';
  // Barra inferior: até 5 destinos, sem rolagem horizontal.
  let atalhos = SHORTCUT_PRIORITY.filter((m) => permitidos.includes(m));
  if (permitidos.length > 5) atalhos = atalhos.slice(0, 4);
  else atalhos = permitidos.slice(0, 5);
  const temMais = permitidos.length > atalhos.length;
  const maisAtivo = temMais && !atalhos.includes(view);
  const barraInferior = atalhos.map((m) =>
    `<button data-view="${m}" class="${view === m ? 'ativo' : ''}" ${view === m ? 'aria-current="page"' : ''}><span class="icone" aria-hidden="true">${MODULE_ICONS[m] || '•'}</span><span class="rotulo">${SHORT_LABELS[m] || MODULE_LABELS[m]}</span></button>`).join('')
    + (temMais ? `<button id="abrir-mais" class="${maisAtivo ? 'ativo' : ''}" aria-haspopup="dialog"><span class="icone" aria-hidden="true">⋯</span><span class="rotulo">Mais</span></button>` : '');
  const quemHtml = `<strong>${esc(me.nome)}</strong><span>${esc(ROLE_LABELS[me.cargo] || me.cargo)}</span>`;
  app.innerHTML = `<div class="layout">
    <header class="topo-mobile">
      ${ehJ4() && window.LOGO_J4 ? `<img class="logo-topo" src="${window.LOGO_J4}" alt="Logo J4">` : `<span class="logo-topo-texto">${esc((minhaEmpresa && minhaEmpresa.nome || produto.nome).trim().slice(0, 2).toUpperCase())}</span>`}
      <div class="topo-titulos"><strong>${esc(tituloAtual)}</strong><span>${esc(minhaEmpresa ? minhaEmpresa.nome : produto.nome)}</span></div>
      <button id="tres-pontinhos" class="tres-pontinhos" aria-label="Abrir todos os setores" aria-haspopup="dialog">⋯</button>
    </header>
    <nav class="menu" aria-label="Setores do sistema">${logoImg('logo-menu')}<div class="logo-sub">${esc(minhaEmpresa ? minhaEmpresa.nome : produto.nome)}</div>
      <div class="quem">${quemHtml}</div>
      <div class="menu-scroll">${painelBtn}${gruposHtml}</div>
      <button id="sair"><span class="icone" aria-hidden="true">⎋</span><span>Sair</span></button></nav>
    <main><div id="msg"></div><div id="conteudo"><p class="carregando">Carregando…</p></div></main>
    <nav class="barra-inferior" aria-label="Atalhos principais">${barraInferior}</nav>
    <div class="folha-fundo" id="folha-fundo" hidden>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Todos os setores">
        <div class="folha-cabecalho">
          ${ehJ4() && window.LOGO_J4 ? `<img class="logo-folha" src="${window.LOGO_J4}" alt="Logo J4">` : ''}
          <div class="folha-quem">${quemHtml}</div>
          <button id="fechar-folha" class="fechar-folha" aria-label="Fechar menu">✕</button>
        </div>
        <div class="folha-scroll">${painelBtn}${gruposHtml}</div>
        <button id="sair-folha" class="sair-folha"><span aria-hidden="true">⎋</span> Sair</button>
      </div>
    </div></div>`;
  const fundo = document.getElementById('folha-fundo');
  const fecharFolha = () => { fundo.hidden = true; document.body.classList.remove('menu-aberto'); };
  const abrirFolha = () => { fundo.hidden = false; document.body.classList.add('menu-aberto'); };
  document.getElementById('tres-pontinhos').onclick = abrirFolha;
  const btnMais = document.getElementById('abrir-mais');
  if (btnMais) btnMais.onclick = abrirFolha;
  document.getElementById('fechar-folha').onclick = fecharFolha;
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharFolha(); });
  document.onkeydown = (e) => { if (e.key === 'Escape' && !fundo.hidden) fecharFolha(); };
  document.querySelectorAll('button[data-view]').forEach((b) => {
    b.onclick = () => { view = b.dataset.view; if (view === 'financeiro') { financeiroTela = 'menu'; financeiroLancamentoId = null; } fecharFolha(); renderApp(); window.scrollTo(0, 0); };
  });
  const sair = async () => { fecharFolha(); await api('/api/logout', { method: 'POST', body: {} }); me = null; minhaEmpresa = null; renderLogin(); };
  document.getElementById('sair').onclick = sair;
  document.getElementById('sair-folha').onclick = sair;
  const views = { dashboard: vDashboard, crm: vCrm, propostas: vPropostas, obras: vObras, cronograma: vCronograma, diario: vDiario, qualidade: vQualidade, compras: vCompras, cotacoes: vCotacoes, estoque: vEstoque, tarefas: vTarefas, medicoes: vMedicoes, documentos: vDocumentos, contratos: vContratos, composicoes: vComposicoes, orcamento: vOrcamento, financeiro: vFinanceiro, indicadores: vIndicadores, clientes: () => vCadastro('clientes'), fornecedores: () => vCadastro('fornecedores'), posvenda: vPosvenda, rh: vRh, usuarios: vUsuarios, auditoria: vAuditoria, 'obra-detalhe': vObraDetalhe, conta: vConta };
  (views[view] || vDashboard)().catch(showError);
}
const content = (html) => {
  const el = document.getElementById('conteudo');
  el.innerHTML = html;
  // Formulários ficam recolhidos: a tela abre limpa e o cadastro aparece ao tocar.
  el.querySelectorAll(':scope > form.cartao').forEach((form) => {
    const titulo = (form.querySelector('h3') || {}).textContent || 'Novo';
    const details = document.createElement('details');
    details.className = 'novo-details';
    const summary = document.createElement('summary');
    summary.innerHTML = `<span>${esc(titulo)}</span><span class="novo-mais" aria-hidden="true">+</span>`;
    form.parentNode.insertBefore(details, form);
    details.appendChild(summary);
    details.appendChild(form);
    form.classList.add('form-recolhido');
  });
  // Tabelas ganham rolagem própria para nunca espremer nem estourar a tela do celular.
  el.querySelectorAll('table').forEach((t) => {
    const wrap = document.createElement('div'); wrap.className = 'tabela-wrap';
    t.parentNode.insertBefore(wrap, t); wrap.appendChild(t);
  });
};

/* ---------- Edição de registros (abrir/voltar) ----------
 * Todo registro editável tem botão Editar no cartão/detalhe. Tocar abre uma
 * tela própria com o formulário preenchido; Voltar retorna à lista/setor.
 * Quem só visualiza não vê os botões (e o servidor recusa a edição). */
const registrosEditaveis = new Map();
let editorScroll = 0;
const numBrEditor = (v) => Number(String(v ?? '0').replace(/\./g, '').replace(',', '.')) || 0;
function editConfig() {
  const obraOpt = [['', 'Empresa (geral)']];
  return {
    propostas: { modulo: 'propostas', titulo: 'Proposta', campos: [
      ['titulo', 'Título'], ['clienteId', 'Cliente cadastrado', 'clientes-opcional'], ['clienteNome', 'Cliente'],
      ['valor', 'Valor (R$)', 'number'], ['status', 'Status', 'select', [['pendente', 'Pendente'], ['aprovada', 'Aprovada'], ['recusada', 'Recusada']]],
      ['validade', 'Validade'], ['descricao', 'Descrição', 'textarea'], ['observacoes', 'Observações', 'textarea']] },
    obras: { modulo: 'obras', titulo: 'Obra', excluirSoDono: true, campos: [
      ['nome', 'Nome da obra'], ['clienteId', 'Cliente cadastrado', 'clientes-opcional'], ['clienteNome', 'Cliente'],
      ['endereco', 'Endereço'], ['enderecosTexto', 'Outros endereços (um por linha)', 'textarea'],
      ['responsavel', 'Responsável'], ['status', 'Status'],
      ['dataInicio', 'Início', 'date'], ['dataPrevisao', 'Previsão de término', 'date'],
      ['orcamento', 'Orçamento (R$)', 'number'], ['progresso', 'Progresso (%)', 'number'],
      ['areaM2', 'Área (m²)', 'number'], ['observacoes', 'Observações', 'textarea']] },
    etapas: { modulo: 'obras', titulo: 'Etapa', campos: [
      ['nome', 'Nome da etapa'], ['percentual', 'Andamento (%)', 'number'], ['responsavel', 'Responsável'],
      ['status', 'Status'], ['dataInicio', 'Início', 'date'], ['dataFim', 'Previsão fim', 'date'],
      ['dependeDeNome', 'Depende de']] },
    diario: { modulo: 'diario', titulo: 'Diário', arquivo: 'foto', campos: [
      ['obraId', 'Obra', 'obras'], ['data', 'Data', 'date'], ['etapaNome', 'Etapa / escopo'],
      ['percentualEtapa', 'Andamento da etapa (%)', 'number'], ['concluidoHoje', 'Concluído hoje', 'textarea'],
      ['atividades', 'Atividades', 'textarea'], ['clima', 'Clima'], ['equipamentos', 'Equipamentos'],
      ['equipePorFuncao', 'Equipe por função', 'textarea'], ['equipePresente', 'Equipe presente', 'textarea'],
      ['ocorrencias', 'Ocorrências', 'textarea']] },
    compras: { modulo: 'compras', titulo: 'Solicitação de compra', campos: [
      ['obraId', 'Obra', 'obras'], ['item', 'Item'], ['etapa', 'Etapa'],
      ['quantidade', 'Quantidade', 'number'], ['unidade', 'Unidade'],
      ['urgencia', 'Urgência', 'select', [['normal', 'Normal'], ['alta', 'Alta'], ['baixa', 'Baixa']]],
      ['status', 'Status', 'select', [['solicitada', 'Solicitada'], ['aprovada', 'Aprovada'], ['recusada', 'Recusada'], ['comprada', 'Comprada/pedida'], ['entregue', 'Entregue']]],
      ['fornecedorId', 'Fornecedor cadastrado', 'fornecedores-opcional'], ['fornecedorNome', 'Fornecedor'],
      ['valorEstimado', 'Valor estimado (R$)', 'number'],
      ['dataPedido', 'Data do pedido', 'date'], ['dataPrometida', 'Entrega prometida', 'date'], ['dataEntrega', 'Entregue em', 'date'],
      ['observacoes', 'Observações', 'textarea']] },
    lancamentos: { modulo: 'financeiro', titulo: 'Lançamento', campos: [
      ['descricao', 'Descrição'],
      ['tipo', 'Tipo', 'select', [['despesa', 'Despesa / a pagar'], ['receita', 'Receita / a receber'], ['aporte', 'Aporte'], ['ajuste_saldo', 'Ajuste de saldo']]],
      ['valor', 'Valor (R$)', 'number'], ['obraId', 'Obra', 'obras-opcional'],
      ['categoria', 'Categoria'], ['centroCusto', 'Centro de custo'],
      ['contaBancariaId', 'Conta bancária', 'contas-opcional'],
      ['clienteId', 'Cliente', 'clientes-opcional'], ['fornecedorId', 'Fornecedor', 'fornecedores-opcional'],
      ['competencia', 'Competência', 'date'], ['vencimento', 'Vencimento', 'date'],
      ['status', 'Situação', 'select', [['pendente', 'Pendente'], ['pago', 'Pago/recebido']]],
      ['pagoEm', 'Pago/recebido em', 'date'],
      ['natureza', 'Classificação', 'select', [['', 'Não classificar'], ['opex', 'OPEX'], ['capex', 'CAPEX']]],
      ['comportamento', 'Comportamento', 'select', [['', 'Não classificar'], ['fixo', 'Fixo'], ['variavel', 'Variável']]],
      ['recorrente', 'Recorrente?', 'select', [['nao', 'Não'], ['sim', 'Sim, todo mês']]],
      ['observacoes', 'Observações', 'textarea']] },
    contasBancarias: { modulo: 'financeiro', titulo: 'Conta bancária', campos: [
      ['banco', 'Banco'], ['agencia', 'Agência'], ['conta', 'Conta'], ['tipo', 'Tipo'],
      ['saldoInicial', 'Saldo inicial (R$)', 'number'], ['observacoes', 'Observações', 'textarea']] },
    estoque: { modulo: 'estoque', titulo: 'Insumo', campos: [
      ['nome', 'Material'], ['categoria', 'Categoria'], ['quantidade', 'Quantidade', 'number'],
      ['unidade', 'Unidade'], ['estoqueMinimo', 'Estoque mínimo', 'number'],
      ['custoUnitario', 'Custo unitário (R$)', 'number'], ['obraId', 'Obra', 'obras-opcional'],
      ['local', 'Local'], ['observacoes', 'Observações', 'textarea']] },
    cotacoes: { modulo: 'cotacoes', titulo: 'Cotação', campos: [
      ['obraId', 'Obra', 'obras'], ['item', 'Item'],
      ['fornecedorId', 'Fornecedor cadastrado', 'fornecedores-opcional'], ['fornecedorNome', 'Fornecedor'],
      ['valor', 'Valor total (R$)', 'number'], ['prazoDias', 'Prazo (dias)', 'number'],
      ['status', 'Status', 'select', [['aberta', 'Aberta'], ['escolhida', 'Escolhida'], ['recusada', 'Recusada']]],
      ['condicoes', 'Condições'], ['observacoes', 'Observações', 'textarea']] },
    tarefas: { modulo: 'tarefas', titulo: 'Tarefa', campos: [
      ['titulo', 'Tarefa'], ['responsavel', 'Responsável'], ['obraId', 'Obra', 'obras-opcional'],
      ['prazo', 'Prazo', 'date'],
      ['prioridade', 'Prioridade', 'select', [['normal', 'Normal'], ['alta', 'Alta'], ['baixa', 'Baixa']]],
      ['status', 'Status', 'select', [['pendente', 'Pendente'], ['em andamento', 'Em andamento'], ['concluida', 'Concluída']]],
      ['descricao', 'Detalhes', 'textarea']] },
    medicoes: { modulo: 'medicoes', titulo: 'Medição', campos: [
      ['obraId', 'Obra', 'obras'], ['titulo', 'Título'], ['periodo', 'Período'],
      ['valor', 'Valor bruto (R$)', 'number'], ['percentual', 'Executado (%)', 'number'], ['data', 'Vencimento', 'date'],
      ['retencaoPercentual', 'Retenção técnica (%)', 'number'], ['retencaoValor', 'Retenção (R$)', 'number'],
      ['impostosValor', 'Impostos (R$)', 'number'], ['descontosValor', 'Descontos (R$)', 'number'],
      ['garantiaMeses', 'Garantia (meses)', 'number'], ['garantiaAte', 'Garantia até', 'date'],
      ['status', 'Status', 'select', [['pendente', 'Pendente'], ['aprovada', 'Aprovada'], ['paga', 'Paga']]],
      ['observacoes', 'Observações', 'textarea']] },
    documentos: { modulo: 'documentos', titulo: 'Documento', arquivo: 'documento', campos: [
      ['obraId', 'Obra', 'obras'], ['titulo', 'Título'],
      ['tipo', 'Tipo', 'select', [['alvara', 'Alvará'], ['art_rrt', 'ART/RRT'], ['habite_se', 'Habite-se'], ['memorial_descritivo', 'Memorial descritivo'], ['projeto_executivo', 'Projeto executivo'], ['as_built', 'As Built'], ['licenca_certificado', 'Licença/certificado'], ['contrato', 'Contrato'], ['nota_fiscal', 'Nota fiscal'], ['outro', 'Outro']]],
      ['numero', 'Número'], ['responsavel', 'Responsável'], ['validade', 'Validade', 'date'],
      ['statusDocumento', 'Status', 'select', [['vigente', 'Vigente'], ['em_analise', 'Em análise'], ['aprovado', 'Aprovado'], ['vencido', 'Vencido'], ['substituido', 'Substituído']]],
      ['revisao', 'Revisão'], ['valor', 'Valor (R$)', 'number'], ['observacoes', 'Observações', 'textarea']] },
    orcamento: { modulo: 'orcamento', titulo: 'Item do orçamento', campos: [
      ['obraId', 'Obra', 'obras'], ['categoria', 'Categoria'], ['descricao', 'Descrição'], ['codigo', 'Código'],
      ['composicaoId', 'Composição', 'composicoes-opcional'],
      ['quantidade', 'Quantidade', 'number'], ['unidade', 'Unidade'],
      ['precoUnitario', 'Preço unitário (R$)', 'number'], ['bdiPercentual', 'BDI (%)', 'number'],
      ['valorPrevisto', 'Valor previsto direto (R$)', 'number']] },
    composicoes: { modulo: 'composicoes', titulo: 'Composição', campos: [
      ['codigo', 'Código'], ['nome', 'Nome'], ['unidade', 'Unidade'], ['fonte', 'Fonte'],
      ['itensTexto', 'Itens (tipo | descrição | unidade | coeficiente | preço)', 'textarea'],
      ['observacoes', 'Observações', 'textarea']] },
    oportunidades: { modulo: 'crm', titulo: 'Oportunidade', campos: [
      ['nome', 'Oportunidade'], ['contato', 'Contato'], ['telefone', 'Telefone/WhatsApp'], ['email', 'E-mail'],
      ['origem', 'Origem'], ['valor', 'Valor estimado (R$)', 'number'], ['responsavel', 'Responsável'],
      ['proximoFollowUp', 'Próximo follow-up', 'date'],
      ['etapaFunil', 'Etapa do funil', 'select', FUNIL],
      ['observacoes', 'Observações', 'textarea']] },
    contratos: { modulo: 'contratos', titulo: 'Contrato', campos: [
      ['titulo', 'Título'], ['parteNome', 'Parte (cliente/fornecedor)'], ['tipo', 'Tipo'],
      ['obraId', 'Obra', 'obras-opcional'], ['clienteId', 'Cliente', 'clientes-opcional'],
      ['fornecedorId', 'Fornecedor', 'fornecedores-opcional'],
      ['valor', 'Valor atual (R$)', 'number'], ['dataInicio', 'Início', 'date'], ['dataFim', 'Vencimento', 'date'],
      ['statusAssinatura', 'Assinatura', 'select', [['pendente', 'Pendente'], ['enviado', 'Enviado'], ['assinado', 'Assinado']]],
      ['status', 'Status'], ['garantiaMeses', 'Garantia (meses)', 'number'], ['garantiaAte', 'Garantia até', 'date'],
      ['observacoes', 'Observações', 'textarea']] },
    checklists: { modulo: 'qualidade', titulo: 'Checklist', campos: [
      ['obraId', 'Obra', 'obras'], ['titulo', 'Título'],
      ['tipo', 'Tipo', 'select', [['qualidade', 'Qualidade'], ['seguranca', 'Segurança']]],
      ['data', 'Data', 'date'], ['responsavel', 'Responsável'], ['status', 'Status'],
      ['itensTexto', 'Itens (descrição | conforme, nao_conforme ou na)', 'textarea'],
      ['observacoes', 'Observações', 'textarea']] },
    pendencias: { modulo: 'qualidade', titulo: 'Pendência', campos: [
      ['obraId', 'Obra', 'obras'], ['titulo', 'Pendência'], ['descricao', 'Detalhes', 'textarea'],
      ['responsavel', 'Responsável'], ['prazo', 'Prazo', 'date'],
      ['prioridade', 'Prioridade', 'select', [['normal', 'Normal'], ['alta', 'Alta'], ['baixa', 'Baixa']]],
      ['status', 'Status', 'select', [['aberta', 'Aberta'], ['em andamento', 'Em andamento'], ['concluida', 'Concluída']]]] },
    clientes: { modulo: 'clientes', titulo: 'Cliente', campos: [
      ['nome', 'Nome'], ['telefone', 'Telefone/WhatsApp'], ['email', 'E-mail'], ['documento', 'CPF/CNPJ'],
      ['endereco', 'Endereço'], ['observacoes', 'Observações', 'textarea']] },
    fornecedores: { modulo: 'fornecedores', titulo: 'Fornecedor', campos: [
      ['nome', 'Nome'], ['telefone', 'Telefone/WhatsApp'], ['email', 'E-mail'], ['documento', 'CNPJ'],
      ['categoria', 'Categoria'], ['observacoes', 'Observações', 'textarea']] },
    assistencias: { modulo: 'posvenda', titulo: 'Chamado', campos: [
      ['titulo', 'Chamado'], ['obraId', 'Obra', 'obras-opcional'],
      ['clienteId', 'Cliente cadastrado', 'clientes-opcional'], ['clienteNome', 'Cliente'],
      ['tipo', 'Tipo', 'select', [['garantia', 'Garantia'], ['assistencia', 'Assistência técnica'], ['vistoria', 'Vistoria de entrega'], ['reclamacao', 'Reclamação']]],
      ['status', 'Status', 'select', [['aberta', 'Aberta'], ['em andamento', 'Em andamento'], ['concluida', 'Concluída']]],
      ['responsavel', 'Responsável'], ['prazo', 'Prazo/SLA', 'date'], ['slaHoras', 'SLA (horas)', 'number'],
      ['nps', 'NPS (0 a 10)', 'number'], ['dataAbertura', 'Abertura', 'date'], ['dataConclusao', 'Conclusão', 'date'],
      ['descricao', 'Descrição', 'textarea'], ['observacoes', 'Observações', 'textarea']] },
    rh: { modulo: 'rh', titulo: 'Funcionário', campos: [
      ['nome', 'Nome'], ['cargo', 'Cargo/função'], ['obraId', 'Obra atual', 'obras-opcional'],
      ['telefone', 'Telefone'], ['documento', 'Documento'], ['admissao', 'Admissão', 'date'],
      ['desligamento', 'Desligamento', 'date'], ['motivoDesligamento', 'Motivo do desligamento'],
      ['status', 'Status'], ['asoVencimento', 'ASO vence em', 'date'], ['nrVencimento', 'NR vence em', 'date'],
      ['avaliacao', 'Avaliação', 'textarea'], ['observacoes', 'Observações', 'textarea']] },
    presencas: { modulo: 'rh', titulo: 'Presença', campos: [
      ['nome', 'Funcionário'], ['data', 'Data', 'date'],
      ['status', 'Situação', 'select', [['presente', 'Presente'], ['falta', 'Falta'], ['atestado', 'Atestado'], ['folga', 'Folga']]],
      ['obraId', 'Obra', 'obras-opcional'], ['observacoes', 'Observações', 'textarea']] },
    rhDocumentos: { modulo: 'rh', titulo: 'Documento do funcionário', campos: [
      ['nome', 'Funcionário'], ['tipo', 'Tipo'], ['validade', 'Validade', 'date'],
      ['status', 'Status'], ['observacoes', 'Observações', 'textarea']] },
    metas: { modulo: 'financeiro', titulo: 'Meta mensal', campos: [
      ['mes', 'Mês', 'month'], ['receitaMeta', 'Receita recebida (R$)', 'number'],
      ['margemMeta', 'Margem (%)', 'number'], ['caixaMeta', 'Caixa/saldo (R$)', 'number'],
      ['obrasMeta', 'Obras ativas', 'number'], ['observacoes', 'Observações', 'textarea']] },
  };
}
function podeEditarRegistro(colecao, item) {
  const cfg = editConfig()[colecao];
  if (!cfg || !item || !can(cfg.modulo, 'edit')) return false;
  if (colecao === 'diario' && !(me.cargo === 'dono' || me.cargo === 'engenheiro' || item.autorId === me.id)) return false;
  return true;
}
function acoesRegistro(colecao, item) {
  if (!podeEditarRegistro(colecao, item)) return '';
  registrosEditaveis.set(`${colecao}:${item.id}`, item);
  const cfg = editConfig()[colecao];
  const podeExcluir = !cfg.excluirSoDono || me.cargo === 'dono';
  return `<div class="linha acoes-registro">
    <button type="button" class="secundario" data-editar="${colecao}:${esc(item.id)}">Editar</button>
    ${podeExcluir ? `<button type="button" class="perigo" data-excluir-registro="${colecao}:${esc(item.id)}">Excluir</button>` : ''}
  </div>`;
}
function acoesEtapa(obra, etapa) {
  if (!can('obras', 'edit')) return '';
  registrosEditaveis.set(`etapas:${etapa.id}`, { ...etapa, obraId: obra.id });
  return `<div class="linha acoes-registro">
    <button type="button" class="secundario" data-editar="etapas:${esc(etapa.id)}">Editar etapa</button>
    <button type="button" class="perigo" data-excluir-registro="etapas:${esc(etapa.id)}">Excluir etapa</button>
  </div>`;
}
async function opcoesEditor(tipo, atual) {
  const vazio = '<option value="">— nenhum —</option>';
  const montar = (itens, rotulo) => vazio + itens.map((i) =>
    `<option value="${esc(i.id)}" ${i.id === atual ? 'selected' : ''}>${esc(rotulo(i))}</option>`).join('');
  try {
    if (tipo === 'obras') return obrasCache.map((o) => `<option value="${esc(o.id)}" ${o.id === atual ? 'selected' : ''}>${esc(o.nome)}</option>`).join('');
    if (tipo === 'obras-opcional') return montar(obrasCache, (o) => o.nome);
    if (tipo === 'clientes-opcional' && can('clientes')) return montar((await api('/api/clientes')).itens, (i) => i.nome);
    if (tipo === 'fornecedores-opcional' && can('fornecedores')) return montar((await api('/api/fornecedores')).itens, (i) => i.nome);
    if (tipo === 'contas-opcional') return montar((await api('/api/contasBancarias')).itens, (i) => i.banco);
    if (tipo === 'composicoes-opcional' && can('composicoes')) return montar((await api('/api/composicoes')).itens, (i) => i.nome);
  } catch { /* sem permissão para a lista: mantém só o valor atual */ }
  return atual ? `<option value="${esc(atual)}" selected>Atual</option>` : vazio;
}
function valorEditor(colecao, item, campo) {
  if (campo === 'enderecosTexto') return (item.enderecos || []).join('\n');
  if (campo === 'itensTexto' && colecao === 'composicoes') {
    return (item.itens || []).map((i) => `${i.tipo || 'insumo'} | ${i.descricao || ''} | ${i.unidade || ''} | ${i.coeficiente ?? ''} | ${i.precoUnitario ?? ''}`).join('\n');
  }
  if (campo === 'itensTexto' && colecao === 'checklists') {
    return (item.itens || []).map((i) => `${i.descricao || ''} | ${i.resultado || 'conforme'}`).join('\n');
  }
  return item[campo] ?? '';
}
async function abrirEditor(colecao, item) {
  const cfg = editConfig()[colecao];
  if (!cfg || !podeEditarRegistro(colecao, item)) return;
  editorScroll = window.scrollY;
  await loadObras();
  const campos = [];
  for (const [campo, rotulo, tipo, opcoes] of cfg.campos) {
    const valor = valorEditor(colecao, item, campo);
    if (tipo === 'textarea') campos.push(`<label>${rotulo}<textarea name="${campo}" rows="3">${esc(valor)}</textarea></label>`);
    else if (tipo === 'select') campos.push(`<label>${rotulo}<select name="${campo}">${opcoes.map(([v, l]) =>
      `<option value="${esc(v)}" ${String(valor) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`);
    else if (tipo && tipo.includes('-opcional') || tipo === 'obras') {
      campos.push(`<label>${rotulo}<select name="${campo}">${await opcoesEditor(tipo, valor)}</select></label>`);
    } else {
      const inputTipo = tipo === 'number' ? 'number" step="0.01' : (tipo || 'text');
      campos.push(`<label>${rotulo}<input name="${campo}" type="${inputTipo}" value="${esc(valor)}"></label>`);
    }
  }
  const arquivoHtml = cfg.arquivo === 'foto'
    ? `<label>Trocar foto (opcional)<input name="arquivoEditor" type="file" accept="image/jpeg,image/png,image/webp"></label>`
    : cfg.arquivo === 'documento'
      ? `<label>Trocar arquivo (opcional)<input name="arquivoEditor" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label>` : '';
  content(`<div class="fin-cabecalho">
    <button type="button" class="fin-voltar" id="editor-voltar">‹ Voltar</button>
    <h2>Editar ${esc(cfg.titulo.toLowerCase())}</h2></div>
  <form class="cartao" id="form-editor">${campos.join('')}${arquivoHtml}
    <div class="linha"><button type="submit">Salvar</button>
    <button type="button" class="secundario" id="editor-cancelar">Cancelar</button></div></form>`);
  window.scrollTo(0, 0);
  const voltar = () => { renderApp(); setTimeout(() => window.scrollTo(0, editorScroll), 60); };
  document.getElementById('editor-voltar').onclick = voltar;
  document.getElementById('editor-cancelar').onclick = voltar;
  document.getElementById('form-editor').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const dados = formData(form);
    delete dados.arquivoEditor;
    if (colecao === 'obras') {
      dados.enderecos = String(dados.enderecosTexto || '').split('\n').map((x) => x.trim()).filter(Boolean);
      delete dados.enderecosTexto;
    }
    if (colecao === 'composicoes') {
      dados.itens = String(dados.itensTexto || '').split('\n').map((linha) => {
        const [tipo, descricao, unidade, coeficiente, precoUnitario] = linha.split('|').map((x) => (x || '').trim());
        return { tipo: tipo || 'insumo', descricao, unidade, coeficiente: numBrEditor(coeficiente), precoUnitario: numBrEditor(precoUnitario) };
      }).filter((i) => i.descricao);
      delete dados.itensTexto;
    }
    if (colecao === 'checklists') {
      dados.itens = String(dados.itensTexto || '').split('\n').map((linha) => {
        const [descricao, resultado] = linha.split('|').map((x) => (x || '').trim());
        return { descricao, resultado: resultado || 'conforme' };
      }).filter((i) => i.descricao);
      delete dados.itensTexto;
    }
    // Nome acompanha o cadastro selecionado, sem apagar nome digitado à mão.
    const sincronizarNome = (idCampo, nomeCampo) => {
      const sel = form.querySelector(`[name="${idCampo}"]`);
      if (sel && sel.value && dados[nomeCampo] !== undefined) {
        const texto = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent.trim() : '';
        if (texto && texto !== 'Atual') dados[nomeCampo] = texto;
      }
    };
    sincronizarNome('clienteId', 'clienteNome');
    sincronizarNome('fornecedorId', 'fornecedorNome');
    const arquivo = form.querySelector('input[name=arquivoEditor]');
    try {
      if (arquivo && arquivo.files[0]) {
        if (arquivo.files[0].size > 5 * 1024 * 1024) throw new Error('Arquivo maior que 5 MB.');
        const dataUrl = await arquivoParaDataUrl(arquivo.files[0]);
        if (colecao === 'diario') dados.fotoDataUrl = dataUrl;
        if (colecao === 'documentos') { dados.arquivoDataUrl = dataUrl; dados.arquivoNome = arquivo.files[0].name; }
      }
      const rota = colecao === 'etapas' ? `/api/obras/${item.obraId}/etapas/${item.id}` : `/api/${colecao}/${item.id}`;
      await api(rota, { method: 'PATCH', body: dados });
      showOk('Salvo.');
      voltar();
    } catch (err) { showError(err); }
  };
}
async function excluirRegistro(colecao, item) {
  const cfg = editConfig()[colecao];
  if (!cfg || !podeEditarRegistro(colecao, item)) return;
  const nome = item.nome || item.titulo || item.item || item.descricao || cfg.titulo;
  if (!confirm(`Excluir "${nome}"? Essa ação não tem desfazer.`)) return;
  try {
    const rota = colecao === 'etapas' ? `/api/obras/${item.obraId}/etapas/${item.id}` : `/api/${colecao}/${item.id}`;
    await api(rota, { method: 'DELETE' });
    if (colecao === 'lancamentos' && financeiroLancamentoId === item.id) {
      financeiroTela = financeiroVoltarPara || 'lancamentos';
      financeiroLancamentoId = null;
    }
    showOk('Excluído.');
    renderApp();
  } catch (err) { showError(err); }
}
document.addEventListener('click', (e) => {
  const btnEditar = e.target.closest('button[data-editar]');
  if (btnEditar) {
    const [colecao, id] = btnEditar.dataset.editar.split(/:(.+)/).filter(Boolean);
    const item = registrosEditaveis.get(`${colecao}:${id}`);
    if (item) abrirEditor(colecao, item).catch(showError);
    return;
  }
  const btnExcluir = e.target.closest('button[data-excluir-registro]');
  if (btnExcluir) {
    const [colecao, id] = btnExcluir.dataset.excluirRegistro.split(/:(.+)/).filter(Boolean);
    const item = registrosEditaveis.get(`${colecao}:${id}`);
    if (item) excluirRegistro(colecao, item);
  }
});

async function vDashboard() {
  await loadObras();
  const d = await api('/api/dashboard');
  const fc = d.fluxoCaixa;
  const primeiroNome = String(me.nome || '').trim().split(/\s+/)[0];
  const obraAtual = (d.obras || []).find((o) => /andamento/i.test(o.status || '')) || (d.obras || [])[0] || null;
  const etapaAtual = obraAtual && (obraAtual.etapas || []).find((e) => Number(e.percentual || 0) < 100);
  const metricas = [
    fc ? { rotulo: 'Saldo em conta', valor: brl(fc.dinheiroEmContaHoje ?? fc.saldoBancario) } : null,
    fc ? { rotulo: 'A receber', valor: brl(fc.aReceber) } : null,
    { rotulo: 'Compras', valor: String(d.comprasPendentes ?? 0), sub: 'aguardando' },
    d.tarefasPendentes !== null && d.tarefasPendentes !== undefined
      ? { rotulo: 'Tarefas', valor: String(d.tarefasPendentes), sub: 'pendentes' }
      : (d.propostas ? { rotulo: 'Propostas', valor: String(d.propostas.pendentes ?? 0), sub: 'pendentes' } : null),
  ].filter(Boolean).slice(0, 4);
  const atalhos = ['obras', 'diario', 'compras', 'financeiro'].filter((m) => can(m));
  const alertas = [];
  if (d.estoqueBaixo && d.estoqueBaixo.length) alertas.push(['Estoque baixo', d.estoqueBaixo.length]);
  if (d.alertas) {
    if (d.alertas.cronogramaAtrasadas) alertas.push(['Cronograma atrasado', d.alertas.cronogramaAtrasadas]);
    if (d.alertas.pendenciasAbertas) alertas.push(['Qualidade', d.alertas.pendenciasAbertas]);
    if (d.alertas.contratosVencendo) alertas.push(['Contratos vencendo', d.alertas.contratosVencendo]);
    if (d.alertas.documentosVencendo) alertas.push(['Documentos vencendo', d.alertas.documentosVencendo]);
    if (d.alertas.assistenciasVencidas || d.alertas.assistenciasAbertas) alertas.push(['Pós-venda', d.alertas.assistenciasVencidas || d.alertas.assistenciasAbertas]);
  }
  const onboarding = minhaEmpresa && minhaEmpresa.onboarding && !minhaEmpresa.onboarding.concluido && me.cargo === 'dono'
    ? `<section class="cartao onboarding"><h3>Comece aqui</h3>
       ${dadosLinhas([
         ['Primeira obra', minhaEmpresa.onboarding.primeiraObra ? 'Concluído' : 'Pendente'],
         ['Funcionário com acesso', minhaEmpresa.onboarding.funcionarioConvidado ? 'Concluído' : 'Pendente'],
       ])}
       <div class="linha">${!minhaEmpresa.onboarding.primeiraObra ? '<button data-ir="obras">Criar obra</button>' : ''}${!minhaEmpresa.onboarding.funcionarioConvidado ? '<button class="secundario" data-ir="usuarios">Convidar funcionário</button>' : ''}</div></section>` : '';
  const assinatura = minhaEmpresa && minhaEmpresa.assinatura;
  const avisoAssinatura = assinatura && assinatura.estado !== 'ativa' && me.cargo === 'dono'
    ? `<section class="cartao aviso-assinatura"><strong>${assinatura.estado === 'teste' ? `Teste: ${assinatura.diasRestantesTeste} dias restantes` : 'Assinatura pendente'}</strong><button class="botao-texto" data-ir="conta">Ver conta ›</button></section>` : '';
  content(`<header class="pagina-cabecalho"><p class="pagina-eyebrow">${esc(minhaEmpresa ? minhaEmpresa.nome : produto.nome)}</p><h2>${primeiroNome ? `Olá, ${esc(primeiroNome)}` : 'Painel'}</h2></header>
  ${onboarding}${avisoAssinatura}
  ${metricas.length ? `<section class="metricas" aria-label="Resumo">${metricas.map((m) => `
    <div class="metrica"><span>${esc(m.rotulo)}</span><strong>${esc(m.valor)}</strong>${m.sub ? `<small>${esc(m.sub)}</small>` : ''}</div>`).join('')}</section>` : ''}
  ${obraAtual ? `<section class="cartao obra-destaque">
    <div class="linha-titulo"><div><p class="rotulo-secao">Obra em andamento</p><h3>${esc(obraAtual.nome)}</h3>
    ${dadosLinhas([['Cliente', esc(obraAtual.clienteNome || '—')], etapaAtual ? ['Etapa atual', esc(etapaAtual.nome)] : null])}</div>
    <strong class="progresso-numero">${obraAtual.progresso}%</strong></div>
    <div class="barra"><div style="width:${obraAtual.progresso}%"></div></div>
    ${can('obras') ? `<button class="botao-texto" data-detalhe="${obraAtual.id}">Detalhes <span aria-hidden="true">›</span></button>` : ''}
  </section>` : '<div class="vazio">Nenhuma obra em andamento.</div>'}
  ${atalhos.length ? `<nav class="atalhos" aria-label="Atalhos">${atalhos.map((m) =>
    `<button class="atalho" data-ir="${m}"><span aria-hidden="true">${MODULE_ICONS[m] || '•'}</span>${esc(SHORT_LABELS[m] || MODULE_LABELS[m])}</button>`).join('')}</nav>` : ''}
  ${alertas.length ? `<section class="lista-simples" aria-label="Atenção">${alertas.map(([rotulo, quantidade]) => `<div class="lista-linha"><span>${esc(rotulo)}</span><strong>${esc(quantidade)}</strong></div>`).join('')}</section>` : ''}
  <details class="ver-mais"><summary><span>Ver mais</span><span class="chevron" aria-hidden="true">›</span></summary>
    <div class="ver-mais-conteudo">
      ${d.cicloCaixa ? cicloCaixaHtml(d.cicloCaixa) : ''}
      ${d.metas ? metasHtml(d.metas) : ''}
      <div class="grade">
        ${fc ? `<div class="cartao"><h3>Financeiro</h3>
          <div class="barra-linha"><span>Saldo em conta</span><strong>${brl(fc.dinheiroEmContaHoje ?? fc.saldoBancario)}</strong></div>
          <div class="barra-linha"><span>A receber</span><strong>${brl(fc.aReceber)}</strong></div>
          <div class="barra-linha"><span>A pagar</span><strong>${brl(fc.aPagar)}</strong></div>
          <div class="barra-linha"><span>Recebido</span><strong>${brl(fc.recebidoHistorico ?? fc.receitasPagas)}</strong></div></div>` : ''}
        ${d.propostas ? `<div class="cartao"><h3>Propostas</h3>
          <div class="barra-linha"><span>Aprovadas</span><strong>${d.propostas.aprovadas}</strong></div>
          <div class="barra-linha"><span>Pendentes</span><strong>${d.propostas.pendentes}</strong></div>
          <div class="barra-linha"><span>Recusadas</span><strong>${d.propostas.recusadas}</strong></div></div>` : ''}
        ${d.fluxo6Meses ? graficoFluxo(d.fluxo6Meses) : ''}
        ${d.despesasPorCategoria ? barrasValores('Despesas', d.despesasPorCategoria.slice(0, 5).map((c) => ({ rotulo: c.categoria, valor: c.valor })), 'Sem despesas.') : ''}
      </div>
      ${(d.diarioRecente || []).length ? `<h2>Diário</h2><div class="grade">${d.diarioRecente.slice(0, 3).map((x) => `
        <div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
        <h3>${esc(obraNome(x.obraId))}</h3>${dadosLinhas([['Data', esc(x.data)], ['Responsável', esc(x.autorNome)]])}<p class="descricao">${esc(x.concluidoHoje)}</p></div>`).join('')}</div>` : ''}
    </div>
  </details>`);
  document.querySelectorAll('button[data-ir]').forEach((b) => {
    b.onclick = () => { view = b.dataset.ir; if (view === 'financeiro') { financeiroTela = 'menu'; financeiroLancamentoId = null; } renderApp(); window.scrollTo(0, 0); };
  });
  document.querySelectorAll('button[data-detalhe]').forEach((b) => {
    b.onclick = () => { obraDetalheId = b.dataset.detalhe; view = 'obra-detalhe'; renderApp(); };
  });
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
    <div class="valor">${brl(p.valor)}</div>${p.clienteNome ? dadosLinhas([['Cliente', esc(p.clienteNome)]]) : ''}
    ${descricaoHtml(p.descricao, 'Descrição')}<div class="chips"><span class="selo ${esc(p.status)}">${esc(p.status || 'pendente')}</span></div>
    ${can('propostas', 'edit') ? `<div class="linha" style="margin-top:.6rem">
      <button data-status="aprovada" data-id="${p.id}">Aprovar</button>
      <button class="secundario" data-status="pendente" data-id="${p.id}">Pendente</button>
      <button class="perigo" data-status="recusada" data-id="${p.id}">Recusar</button></div>` : ''}
    ${acoesRegistro('propostas', p)}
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
    <label>Área (m²) — para custo por m²<input name="areaM2" type="number" step="0.01" min="0"></label>
    <label>Etapas do escopo (uma por linha)<textarea name="etapasTexto" rows="4" placeholder="Fundação&#10;Estrutura&#10;Alvenaria&#10;Acabamento"></textarea></label>
    <button>Criar obra</button></form>` : ''}
  <div class="grade">${obrasCache.map((o) => {
    const prog = o.progresso !== undefined && o.progresso !== null && o.progresso !== '' ? Number(o.progresso) : (o.etapas && o.etapas.length ? Math.round(o.etapas.reduce((a, e) => a + Number(e.percentual || 0), 0) / o.etapas.length) : 0);
    return `<div class="cartao"><h3>${esc(o.nome)}</h3>
    ${dadosLinhas([['Cliente', esc(o.clienteNome || '—')], ['Endereço', esc(o.endereco || '—')], ['Orçamento', brl(o.orcamento)], o.responsavel ? ['Responsável', esc(o.responsavel)] : null, o.status ? ['Status', esc(o.status)] : null])}${descricaoHtml(o.observacoes)}
    <div class="barra"><div style="width:${prog}%"></div></div><p class="valor-rotulo"><strong>${prog}%</strong> concluído</p>
    ${(o.etapas || []).map((e) => `<div class="linha"><span>${esc(e.nome)} — <strong>${e.percentual}%</strong>${e.dataInicio || e.dataFim ? `<br><span class="muted">${esc(e.dataInicio || '')} → ${esc(e.dataFim || '')}</span>` : ''}</span>
      ${can('obras', 'edit') ? `<input type="range" min="0" max="100" value="${e.percentual}" data-etapa="${e.id}" data-obra="${o.id}">` : ''}</div>${acoesEtapa(o, e)}`).join('')}
    <button class="secundario" data-detalhe="${o.id}">Ver detalhe da obra</button>
    ${acoesRegistro('obras', o)}
    ${can('obras', 'edit') ? `<form class="nova-etapa" data-obra="${o.id}"><input name="nome" placeholder="Nova etapa do escopo" required>
      <div class="linha"><label>Início<input name="dataInicio" type="date"></label><label>Previsão fim<input name="dataFim" type="date"></label></div>
      <label>Depende de<select name="dependeDeNome"><option value="">— nenhuma —</option>${(o.etapas || []).map((e) => `<option value="${esc(e.nome)}">${esc(e.nome)}</option>`).join('')}</select></label>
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
    <div class="linha"><label>Clima<select name="clima"><option value="">—</option><option>Sol</option><option>Nublado</option><option>Chuva leve</option><option>Chuva forte</option><option>Impediu o trabalho</option></select></label>
    <label>Equipamentos usados<input name="equipamentos" placeholder="Betoneira, andaime, guincho…"></label></div>
    <label>Atividades executadas<textarea name="atividades" rows="2"></textarea></label>
    <label>Equipe por função<textarea name="equipePorFuncao" rows="2" placeholder="Ex.: 2 pedreiros, 3 ajudantes, 1 eletricista"></textarea></label>
    <label>Equipe presente<textarea name="equipePresente" rows="2" placeholder="Quem trabalhou hoje / quem faltou"></textarea></label>
    <label>Ocorrências / atrasos<textarea name="ocorrencias" rows="2"></textarea></label>
    <label>Foto da obra<input name="foto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"></label>
    <button>Enviar diário</button></form>` : ''}
  <div class="grade">${itens.map((x) => `<div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
    <h3>${esc(obraNome(x.obraId))}</h3>
    ${dadosLinhas([['Data', esc(x.data)], ['Responsável', esc(x.autorNome)], x.etapaNome ? ['Etapa', esc(x.etapaNome)] : null, x.percentualEtapa !== null && x.percentualEtapa !== undefined ? ['Andamento da etapa', `${esc(x.percentualEtapa)}%`] : null])}
    <h4 class="subsecao">Concluído hoje</h4><p class="descricao">${esc(x.concluidoHoje)}</p>
    ${detalhesHtml('Detalhes do dia', dadosLinhas([
      x.clima ? ['Clima', esc(x.clima)] : null,
      x.equipamentos ? ['Equipamentos', esc(x.equipamentos)] : null,
      x.atividades ? ['Atividades', esc(x.atividades)] : null,
      x.equipePorFuncao ? ['Equipe por função', esc(x.equipePorFuncao)] : null,
      x.equipePresente ? ['Equipe presente', esc(x.equipePresente)] : null,
      x.ocorrencias ? ['Ocorrências', esc(x.ocorrencias)] : null,
    ]))}
    ${acoesRegistro('diario', x)}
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

const MAPA_CATEGORIAS = [
  'Depósito de construção',
  'Loja de material de construção',
  'Serralheria',
  'Vidraçaria',
  'Elétrica',
  'Hidráulica',
  'Locação de equipamentos',
  'Mão de obra/pedreiro',
];
const enderecosObra = (obra) => {
  const lista = Array.isArray(obra && obra.enderecos) ? obra.enderecos : [];
  const enderecos = lista.map((e) => String(e || '').trim()).filter(Boolean);
  if (enderecos.length) return [...new Set(enderecos)];
  const endereco = String((obra && obra.endereco) || '').trim();
  return endereco ? [endereco] : [];
};
const mapaBusca = (termo, endereco) => `${String(termo || '').trim()} perto de ${String(endereco || '').trim()}`.trim();
const mapaEmbedUrl = (termo, endereco) => `https://www.google.com/maps?q=${encodeURIComponent(mapaBusca(termo, endereco))}&output=embed`;
const mapaExternoUrl = (termo, endereco) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapaBusca(termo, endereco))}`;

function pertoDaObraHtml() {
  const obraInicial = obrasCache.find((o) => enderecosObra(o).length) || obrasCache[0] || null;
  const enderecosIniciais = enderecosObra(obraInicial);
  const enderecoInicial = enderecosIniciais[0] || '';
  const termoInicial = MAPA_CATEGORIAS[0];
  return `<section class="cartao perto-obra" aria-labelledby="perto-obra-titulo">
    <h3 id="perto-obra-titulo">Perto da obra</h3>
        <div class="linha mapa-seletores">
      <label>Obra<select id="mapa-obra" ${obrasCache.length ? '' : 'disabled'}>
        ${obrasCache.length ? obrasCache.map((o) => `<option value="${esc(o.id)}" ${obraInicial && o.id === obraInicial.id ? 'selected' : ''}>${esc(o.nome)}</option>`).join('') : '<option value="">Nenhuma obra visível</option>'}
      </select></label>
      <label id="mapa-endereco-wrap" ${enderecosIniciais.length > 1 ? '' : 'hidden'}>Endereço da obra<select id="mapa-endereco">
        ${enderecosIniciais.map((e) => `<option value="${esc(e)}">${esc(e)}</option>`).join('')}
      </select></label>
    </div>
    <p class="muted" id="mapa-endereco-atual">${enderecoInicial ? `Buscando perto de: <strong>${esc(enderecoInicial)}</strong>` : ''}</p>
    <div id="mapa-sem-endereco" ${enderecoInicial ? 'hidden' : ''}>
      <p class="mapa-aviso">Sem endereço cadastrado.</p>
      <div class="linha mapa-manual">
        <label>Endereço ou bairro<input id="mapa-endereco-manual" placeholder="Ex.: Perdizes, São Paulo - SP" autocomplete="street-address"></label>
        <button type="button" class="secundario" id="mapa-usar-endereco">Usar no mapa</button>
      </div>
    </div>
    <div class="mapa-categorias" aria-label="Categorias perto da obra">
      ${MAPA_CATEGORIAS.map((categoria, i) => `<button type="button" class="secundario mapa-categoria ${i === 0 ? 'ativo' : ''}" data-mapa-termo="${esc(categoria)}" aria-pressed="${i === 0}">${esc(categoria)}</button>`).join('')}
    </div>
    <form id="mapa-busca-livre" class="linha mapa-busca-livre">
      <label>O que você procura perto da obra?<input id="mapa-busca" placeholder="Ex.: massa corrida, Bianco, cimento queimado"></label>
      <button type="submit">Buscar no mapa</button>
    </form>
    <div class="mapa-frame-wrap" id="mapa-frame-wrap" ${enderecoInicial ? '' : 'hidden'}>
      <iframe id="mapa-frame" title="Mapa de lojas e serviços perto da obra" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen
        src="${enderecoInicial ? esc(mapaEmbedUrl(termoInicial, enderecoInicial)) : ''}"></iframe>
    </div>
    <a class="btn mapa-abrir" id="mapa-abrir" href="${enderecoInicial ? esc(mapaExternoUrl(termoInicial, enderecoInicial)) : '#'}" target="_blank" rel="noopener noreferrer" ${enderecoInicial ? '' : 'hidden'}>Abrir no Google Maps</a>
  </section>`;
}

function ligarMapaPertoDaObra() {
  const obraSel = document.getElementById('mapa-obra');
  if (!obraSel) return;
  const enderecoWrap = document.getElementById('mapa-endereco-wrap');
  const enderecoSel = document.getElementById('mapa-endereco');
  const enderecoAtual = document.getElementById('mapa-endereco-atual');
  const semEndereco = document.getElementById('mapa-sem-endereco');
  const enderecoManual = document.getElementById('mapa-endereco-manual');
  const usarEndereco = document.getElementById('mapa-usar-endereco');
  const buscaLivre = document.getElementById('mapa-busca-livre');
  const buscaInput = document.getElementById('mapa-busca');
  const frameWrap = document.getElementById('mapa-frame-wrap');
  const frame = document.getElementById('mapa-frame');
  const abrir = document.getElementById('mapa-abrir');
  let termoAtual = MAPA_CATEGORIAS[0];
  let enderecoBusca = '';

  const atualizarMapa = () => {
    const temEndereco = !!enderecoBusca;
    frameWrap.hidden = !temEndereco;
    abrir.hidden = !temEndereco;
    semEndereco.hidden = temEndereco;
    enderecoAtual.innerHTML = temEndereco
      ? `Buscando <strong>${esc(termoAtual)}</strong> perto de: <strong>${esc(enderecoBusca)}</strong>`
      : '';
    if (!temEndereco) {
      frame.removeAttribute('src');
      abrir.href = '#';
      return;
    }
    frame.src = mapaEmbedUrl(termoAtual, enderecoBusca);
    abrir.href = mapaExternoUrl(termoAtual, enderecoBusca);
  };
  const selecionarObra = () => {
    const obra = obrasCache.find((o) => o.id === obraSel.value) || null;
    const enderecos = enderecosObra(obra);
    enderecoSel.innerHTML = enderecos.map((e) => `<option value="${esc(e)}">${esc(e)}</option>`).join('');
    enderecoWrap.hidden = enderecos.length <= 1;
    enderecoBusca = enderecos[0] || '';
    if (!enderecoBusca) enderecoManual.value = '';
    atualizarMapa();
  };

  obraSel.onchange = selecionarObra;
  enderecoSel.onchange = () => { enderecoBusca = enderecoSel.value; atualizarMapa(); };
  usarEndereco.onclick = () => {
    enderecoBusca = enderecoManual.value.trim();
    atualizarMapa();
    if (!enderecoBusca) enderecoManual.focus();
  };
  document.querySelectorAll('button[data-mapa-termo]').forEach((botao) => {
    botao.onclick = () => {
      termoAtual = botao.dataset.mapaTermo;
      document.querySelectorAll('button[data-mapa-termo]').forEach((b) => {
        const ativo = b === botao;
        b.classList.toggle('ativo', ativo);
        b.setAttribute('aria-pressed', String(ativo));
      });
      atualizarMapa();
    };
  });
  buscaLivre.onsubmit = (e) => {
    e.preventDefault();
    const termo = buscaInput.value.trim();
    if (!termo) { buscaInput.focus(); return; }
    termoAtual = termo;
    document.querySelectorAll('button[data-mapa-termo]').forEach((b) => {
      b.classList.remove('ativo');
      b.setAttribute('aria-pressed', 'false');
    });
    atualizarMapa();
  };
  selecionarObra();
}

async function vCompras() {
  await loadObras();
  const { itens } = await api('/api/compras');
  const podeAprovar = can('compras', 'edit') && !['encarregado', 'campo'].includes(me.cargo);
  content(`<h2>Compras</h2>
  ${pertoDaObraHtml()}
  ${can('compras', 'edit') ? `<form class="cartao" id="f"><h3>Nova solicitação</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <label>Item<input name="item" required placeholder="Ex.: cimento CP-II 50kg"></label>
    <div class="linha"><label>Quantidade<input name="quantidade" type="number" step="0.01" min="0"></label>
    <label>Unidade<input name="unidade" placeholder="sacos, m³, un…"></label>
    <label>Urgência<select name="urgencia"><option>normal</option><option>alta</option><option>baixa</option></select></label></div>
    <div class="linha"><label>Fornecedor<input name="fornecedorNome"></label>
    <label>Data do pedido<input name="dataPedido" type="date"></label>
    <label>Entrega prometida<input name="dataPrometida" type="date"></label></div>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Enviar solicitação</button></form>` : ''}
  <div class="grade">${itens.map((c) => `<div class="cartao"><h3>${esc(c.item)}</h3>
    ${dadosGrade([
      ['Obra', esc(obraNome(c.obraId))],
      ['Quantidade', `${esc(c.quantidade)} ${esc(c.unidade || '')}`],
      ['Urgência', esc(c.urgencia || 'normal')],
      ['Solicitado por', esc(c.solicitadoPor || '—')],
      c.fornecedorNome ? ['Fornecedor', esc(c.fornecedorNome)] : null,
      c.leadTimeDias !== null && c.leadTimeDias !== undefined ? ['Lead time real', `${c.leadTimeDias} dia(s)`] : null,
      c.atrasoEntregaDias > 0 ? ['Atraso', `${c.atrasoEntregaDias} dia(s)`] : (c.atrasoEntregaDias !== null && c.atrasoEntregaDias !== undefined && c.leadTimeDias !== null && c.leadTimeDias !== undefined ? ['Entrega', 'No prazo'] : null),
    ])}
    ${(c.dataPedido || c.dataPrometida || c.dataEntrega) ? dadosLinhas([['Pedido', esc(c.dataPedido || '—')], ['Prometido', esc(c.dataPrometida || '—')], ['Entregue', esc(c.dataEntrega || '—')]]) : ''}
    ${descricaoHtml(c.observacoes)}
    <div class="chips"><span class="selo ${esc(c.status)}">${esc(rotuloStatus(c.status))}</span></div>
    ${podeAprovar && c.status === 'solicitada' ? `<div class="linha" style="margin-top:.6rem">
      <button data-id="${c.id}" data-status="aprovada">Aprovar</button>
      <button class="perigo" data-id="${c.id}" data-status="recusada">Recusar</button></div>` : ''}
    ${podeAprovar && c.status === 'aprovada' ? `<div class="linha" style="margin-top:.6rem">
      <button data-id="${c.id}" data-status="comprada">Marcar como comprada/pedida</button></div>` : ''}
    ${can('compras', 'edit') && c.status === 'comprada' ? `<form class="entrega-compra" data-id="${c.id}">
      <div class="linha"><label>Fornecedor<input name="fornecedorNome" value="${esc(c.fornecedorNome || '')}"></label>
      <label>Data do pedido<input name="dataPedido" type="date" value="${esc(c.dataPedido || '')}"></label>
      <label>Prometido<input name="dataPrometida" type="date" value="${esc(c.dataPrometida || '')}"></label>
      <label>Entregue em<input name="dataEntrega" type="date"></label></div>
      <button class="secundario">Registrar entrega</button></form>` : ''}
    ${acoesRegistro('compras', c)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">🛒</span>Nenhuma solicitação ainda.</div>'}</div>`);
  ligarMapaPertoDaObra();
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/compras', { method: 'POST', body: formData(f) }); vCompras(); };
  document.querySelectorAll('button[data-status]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/compras/${b.dataset.id}`, { method: 'PATCH', body: { status: b.dataset.status } }); vCompras(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('form.entrega-compra').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); try { await api(`/api/compras/${form.dataset.id}`, { method: 'PATCH', body: { ...formData(form), status: 'entregue' } }); showOk('Entrega registrada.'); vCompras(); } catch (err) { showError(err); } };
  });
}


function faturamentoHtml(f) {
  if (!f) return '';
  const atividades = (f.perdizes && f.perdizes.atividades) || [];
  const composicao = `
    ${f.nota ? `<p class="texto-explicativo">${esc(f.nota)}</p>` : ''}
    ${f.perdizes ? `<h4 class="subsecao">Spotlight / Perdizes</h4>
      ${dadosLinhas([
        ['Recebido', brl(f.perdizes.recebidoHistorico ?? f.perdizes.recebido)],
        ['A receber ao concluir', brl(f.perdizes.aReceber)],
      ])}
      ${atividades.map((a) => `<div class="cartao" style="margin-top:.7rem">
        <div class="item-resumo"><h3>${esc(a.nome)}</h3>${chipsHtml([{ texto: rotuloStatus(a.status), classe: /conclu/i.test(a.status || '') ? 'aprovada' : 'pendente' }])}</div>
        ${dadosLinhas([
          ['Recebido', brl(a.recebido)],
          a.faltaReceber ? ['Falta receber', brl(a.faltaReceber)] : null,
        ])}
      </div>`).join('')}` : ''}
    ${f.cooperpac ? `<h4 class="subsecao">COOPERPAC</h4>
      ${dadosLinhas([
        ['Faturado', brl(f.cooperpac.faturado)],
        ['Recebimento', 'A confirmar'],
      ])}` : ''}
    <h4 class="subsecao">Fora do faturamento formal</h4>
    ${dadosLinhas([
      ['Receita de obra sem nota confirmada', brl(f.receitaObraSemNotaConfirmada)],
      f.receitaSemNotaCalimerio !== undefined ? ['Calimerio', brl(f.receitaSemNotaCalimerio)] : null,
      f.receitaSemNotaMr !== undefined ? ['Parceria Co-Braind / MR', brl(f.receitaSemNotaMr)] : null,
      ['Obra indireta / a identificar', brl(f.entradasIndiretas)],
      ['Aportes e transferências', brl(f.aportes)],
    ])}`;
  return `<div class="cartao"><h3>Faturamento formal</h3>
    <div class="valor">${brl(f.totalFormal)}</div>
    <p class="valor-rotulo">Notas fiscais emitidas</p>
    ${dadosGrade([
      ['Saldo em conta', brl(f.dinheiroEmContaHoje ?? 0)],
      ['A receber', brl(f.aReceber ?? 0)],
      ['Recebido', brl(f.recebidoHistorico ?? 0)],
      ['Sem nota confirmada', brl(f.receitaObraSemNotaConfirmada)],
    ])}
    ${detalhesHtml('Detalhes', composicao)}
  </div>`;
}
async function vFinanceiro() {
  await loadObras();
  const [resumo, lanc, extrato] = await Promise.all([
    api('/api/financeiro/resumo'), api('/api/lancamentos'), api('/api/financeiro/extrato'),
  ]);
  const fc = resumo.fluxoCaixa;
  const podeEditar = can('financeiro', 'edit');
  const pendentes = lanc.itens.filter((l) => !l.conciliadoCom);
  const aReceberItens = lanc.itens.filter((l) => l.tipo === 'receita' && l.status === 'pendente');
  const aPagarItens = lanc.itens.filter((l) => l.tipo === 'despesa' && l.status === 'pendente');
  const extratoPendentes = extrato.itens.filter((t) => !t.conciliada).length;
  const valorLanc = (l) => (l.tipo === 'ajuste_saldo' ? brl(l.valor)
    : `${['receita', 'aporte'].includes(l.tipo) ? '+' : '−'} ${brl(Math.abs(l.valor))}`);
  const cabecalho = (titulo) => `<div class="fin-cabecalho">
    <button type="button" class="fin-voltar" data-fin-voltar aria-label="Voltar ao menu do Financeiro">‹ Financeiro</button>
    <h2>${esc(titulo)}</h2></div>`;
  const itemLanc = (l) => `<button type="button" class="fin-item" data-fin-lancamento="${esc(l.id)}">
      <span class="fin-item-texto"><strong>${esc(l.descricao)}</strong>
      <small>${esc(l.obraId ? obraNome(l.obraId) : 'Empresa')}${l.vencimento ? ` · vence ${esc(l.vencimento)}` : ''}</small></span>
      <span class="fin-item-valor">${valorLanc(l)}<small>${esc(rotuloStatus(l.status))}${l.conciliadoCom ? ' · conciliado' : ''}</small></span>
      <span class="chevron" aria-hidden="true">›</span></button>`;
  const listaLanc = (itens, vazio) => (itens.length
    ? `<div class="fin-lista">${itens.map(itemLanc).join('')}</div>`
    : `<div class="vazio">${esc(vazio)}</div>`);

  const telas = {
    menu: () => `<h2>Financeiro</h2>
  <section class="metricas fin-metricas">
    <div class="metrica"><span>Saldo em conta</span><strong>${brl(fc.dinheiroEmContaHoje ?? fc.saldoBancario)}</strong></div>
    <div class="metrica"><span>A receber</span><strong>${brl(fc.aReceber)}</strong></div>
    <div class="metrica"><span>A pagar</span><strong>${brl(fc.aPagar)}</strong></div>
    <div class="metrica"><span>Recebido</span><strong>${brl(fc.recebidoHistorico ?? fc.receitasPagas)}</strong></div>
  </section>
  <nav class="fin-menu" aria-label="Áreas do Financeiro">
    ${[
      ['receber', 'Contas a receber', brl(fc.aReceber), `${aReceberItens.length} em aberto`],
      ['pagar', 'Contas a pagar', brl(fc.aPagar), `${aPagarItens.length} em aberto`],
      ['lancamentos', 'Lançamentos', String(lanc.itens.length), 'todos os registros'],
      ['fluxo', 'Fluxo de caixa', resumo.cicloCaixa && resumo.cicloCaixa.cicloDias !== null && resumo.cicloCaixa.cicloDias !== undefined ? fmtDias(resumo.cicloCaixa.cicloDias) : brl(fc.saldoBancario), 'ciclo e projeção'],
      ['obras', 'Por obra', String((resumo.porObra || []).length), 'resultado de cada obra'],
      ['dre', 'DRE', resumo.dre ? brl(resumo.dre.resultado) : '—', 'resultado e faturamento'],
      ['bancos', 'Contas e conciliação', String((resumo.contasBancarias || []).length), extratoPendentes ? `${extratoPendentes} do extrato a conciliar` : 'banco e extrato'],
    ].map(([tela, titulo, valor, sub]) => `<button type="button" class="fin-menu-item" data-fin-tela="${tela}">
      <span class="fin-item-texto"><strong>${titulo}</strong><small>${sub}</small></span>
      <span class="fin-item-valor">${valor}</span><span class="chevron" aria-hidden="true">›</span></button>`).join('')}
    ${podeEditar ? `<button type="button" class="fin-menu-item fin-menu-novo" data-fin-tela="novo">
      <span class="fin-item-texto"><strong>Novo lançamento</strong><small>receita ou despesa</small></span>
      <span class="fin-novo-mais" aria-hidden="true">+</span></button>` : ''}
  </nav>`,

    receber: () => `${cabecalho('Contas a receber')}
  <div class="cartao fin-total"><span>Total em aberto</span><strong>${brl(fc.aReceber)}</strong></div>
  ${listaLanc(aReceberItens, 'Nada a receber em aberto.')}`,

    pagar: () => `${cabecalho('Contas a pagar')}
  <div class="cartao fin-total"><span>Total em aberto</span><strong>${brl(fc.aPagar)}</strong></div>
  ${listaLanc(aPagarItens, 'Nada a pagar em aberto.')}`,

    lancamentos: () => `${cabecalho('Lançamentos')}
  ${listaLanc(lanc.itens, 'Nenhum lançamento ainda.')}`,

    lancamento: () => {
      const l = lanc.itens.find((x) => x.id === financeiroLancamentoId);
      if (!l) return `${cabecalho('Lançamento')}<div class="vazio">Lançamento não encontrado.</div>`;
      return `<div class="fin-cabecalho">
    <button type="button" class="fin-voltar" data-fin-voltar-lista aria-label="Voltar à lista">‹ Voltar</button>
    <h2>${esc(l.descricao)}</h2></div>
  <div class="cartao"><div class="valor">${valorLanc(l)}</div>
    <p class="valor-rotulo">${esc(rotuloStatus(l.status))}${l.conciliadoCom ? ' · conciliado' : ''}</p>
    ${dadosLinhas([
      ['Obra', esc(l.obraId ? obraNome(l.obraId) : 'Empresa')],
      ['Tipo', esc(rotuloStatus(l.tipo))],
      l.categoria ? ['Categoria', esc(l.categoria)] : null,
      l.centroCusto ? ['Centro de custo', esc(l.centroCusto)] : null,
      l.competencia ? ['Competência', esc(l.competencia)] : null,
      l.vencimento ? ['Vencimento', esc(l.vencimento)] : null,
      l.pagoEm ? ['Pago/recebido em', esc(l.pagoEm)] : null,
      l.natureza ? ['Classificação', esc(String(l.natureza).toUpperCase())] : null,
      l.comportamento ? ['Comportamento', esc(rotuloStatus(l.comportamento))] : null,
      l.recorrente ? ['Recorrente', 'Sim'] : null,
    ])}
    ${l.observacoes ? descricaoHtml(l.observacoes) : ''}
    ${podeEditar ? `<div class="linha acoes-registro">
      ${l.status !== 'pago'
        ? `<button type="button" data-fin-marcar-pago="${esc(l.id)}">${l.tipo === 'receita' ? 'Marcar recebido' : 'Marcar pago'}</button>`
        : `<button type="button" class="secundario" data-fin-reabrir="${esc(l.id)}">Reabrir</button>`}
    </div>` : ''}
    ${acoesRegistro('lancamentos', l)}
  </div>`;
    },

    fluxo: () => `${cabecalho('Fluxo de caixa')}
  ${resumo.cicloCaixa ? cicloCaixaHtml(resumo.cicloCaixa, true) : ''}
  ${resumo.fluxoProjetado ? `<div class="cartao"><h3>Projeção</h3>
    ${resumo.fluxoProjetado.map((m) => `<div class="fin-projecao"><div class="item-resumo"><h3>${mesLabel(m.mes)}</h3><span class="item-valor">${brl(m.saldoProjetado)}</span></div>
      ${dadosGrade([
        ['Entradas previstas', `+ ${brl(m.entradas)}`],
        ['Saídas previstas', `− ${brl(m.saidas)}`],
        m.vencidosEntradas ? ['Vencidos a receber', `+ ${brl(m.vencidosEntradas)}`] : null,
        m.vencidosSaidas ? ['Vencidos a pagar', `− ${brl(m.vencidosSaidas)}`] : null,
      ])}</div>`).join('')}</div>` : ''}
  <div class="grade" style="margin-top:1rem">
    ${resumo.fluxo6Meses ? graficoFluxo(resumo.fluxo6Meses) : ''}
    ${resumo.despesasPorCategoria ? barrasValores('Despesas por categoria',
      resumo.despesasPorCategoria.map((c) => ({ rotulo: c.categoria, valor: c.valor })), 'Nenhuma despesa ainda.') : ''}
  </div>`,

    obras: () => `${cabecalho('Por obra')}
  <div class="grade">
    ${resumo.porObra.map((o) => `<div class="cartao"><div class="item-resumo"><h3>${esc(o.obraNome)}</h3>${o.obraStatus ? chipsHtml([{ texto: rotuloStatus(o.obraStatus) }]) : ''}</div>
      <div class="valor">${brl(o.resultado)}</div><p class="valor-rotulo">Resultado</p>
      ${dadosGrade([
        ['Receitas', brl(o.receitas)],
        ['Despesas', brl(o.despesas)],
        ['Orçamento previsto', brl(o.orcamento)],
        ['Saldo do orçamento', brl(o.saldoOrcamento)],
      ])}
      <div class="barra ${o.orcamento && o.despesas > o.orcamento ? 'vermelha' : ''}"><div style="width:${o.orcamento ? Math.min(100, Math.round((o.despesas / o.orcamento) * 100)) : 0}%"></div></div>
      </div>`).join('') || '<div class="vazio">Nenhuma obra com movimento.</div>'}
  </div>`,

    dre: () => `${cabecalho('DRE')}
  <div class="grade">
    ${resumo.dre ? `<div class="cartao"><h3>${esc(resumo.dre.nome)}</h3>
      ${detalhesHtml('Sobre este resultado', `<p class="texto-explicativo">${esc(resumo.dre.nota)}</p>`)}
      <div class="barra-linha"><span>Receita bruta</span><strong>${brl(resumo.dre.receitaBruta)}</strong></div>
      <div class="barra-linha"><span>Impostos</span><strong>− ${brl(resumo.dre.impostos)}</strong></div>
      <div class="barra-linha"><span>Custo direto</span><strong>− ${brl(resumo.dre.custoDireto)}</strong></div>
      <div class="barra-linha"><span>Lucro bruto${resumo.dre.margemBrutaPercentual !== null ? ` (${resumo.dre.margemBrutaPercentual}%)` : ''}</span><strong>${brl(resumo.dre.lucroBruto)}</strong></div>
      <div class="barra-linha"><span>Despesas operacionais (OPEX)</span><strong>− ${brl(resumo.dre.despesasOperacionais)}</strong></div>
      <div class="barra-linha"><span>Resultado operacional</span><strong>${brl(resumo.dre.resultadoOperacional)}</strong></div>
      <div class="barra-linha"><span>CAPEX</span><strong>− ${brl(resumo.dre.capex)}</strong></div>
      <div class="valor">${brl(resumo.dre.resultado)}</div>
      <p class="valor-rotulo">Resultado líquido simplificado</p>
      ${dadosGrade([
        resumo.dre.margemLiquidaPercentual !== null ? ['Margem líquida', `${resumo.dre.margemLiquidaPercentual}%`] : null,
        ['Entradas realizadas', brl(resumo.dre.realizado.receitas)],
        ['Saídas realizadas', brl(resumo.dre.realizado.despesas)],
        ['A receber', brl(resumo.dre.previstoAberto.receitas)],
        ['A pagar', brl(resumo.dre.previstoAberto.despesas)],
      ])}
      ${resumo.dre.centrosCusto.length ? `<h4 class="subsecao">Centros de custo</h4>${dadosLinhas(resumo.dre.centrosCusto.map((c) => [c.centroCusto, brl(c.resultado)]))}` : ''}</div>` : ''}
    ${faturamentoHtml(resumo.faturamento)}
  </div>`,

    bancos: () => `${cabecalho('Contas e conciliação')}
  <div class="cartao"><h3>Contas bancárias</h3>
    ${(resumo.contasBancarias || []).map((c) => `<div class="fin-projecao"><h3>${esc(c.banco)}</h3>
      ${dadosLinhas([
        c.agencia ? ['Agência', esc(c.agencia)] : null,
        c.conta ? ['Conta', esc(c.conta)] : null,
        ['Saldo inicial', brl(c.saldoInicial)],
        ['Saldo atual vinculado', brl(c.saldoAtual)],
      ])}${acoesRegistro('contasBancarias', c)}</div>`).join('') || '<p class="muted">Nenhuma conta cadastrada (ex.: Santander Empresas).</p>'}
    <p><a class="btn" href="/api/financeiro/exportar.csv">Exportar lançamentos (CSV)</a></p></div>
  ${podeEditar ? `<form class="cartao" id="fconta" style="margin-top:1rem"><h3>Nova conta</h3>
    <div class="linha"><label>Banco<input name="banco" required placeholder="Ex.: Santander Empresas"></label>
    <label>Agência<input name="agencia"></label><label>Conta<input name="conta"></label></div>
    <div class="linha"><label>Tipo<input name="tipo" placeholder="Corrente PJ"></label>
    <label>Saldo inicial (R$)<input name="saldoInicial" type="number" step="0.01"></label></div>
    <button>Salvar conta</button></form>
  <div class="cartao" style="margin-top:1rem"><h3>Conciliação</h3>
    <p class="muted">Importe o OFX do Santander Empresas.</p>
    <input type="file" id="ofx" accept=".ofx,.qfx,text/plain">
    <button id="importar">Importar e conciliar</button></div>` : ''}
  <h2>Extrato importado</h2>
  ${extrato.itens.length ? `<div class="fin-lista">${extrato.itens.map((t) => `<div class="fin-extrato">
      <div class="item-resumo"><h3>${esc(t.descricao)}</h3><span class="item-valor">${brl(t.valor)}</span></div>
      <p class="muted">${esc(t.data)}</p>
      ${t.conciliada ? '<span class="selo aprovada">conciliada</span>' : podeEditar
        ? `<span class="linha"><select id="sel-${t.id}">${pendentes.map((l) => `<option value="${l.id}">${esc(l.descricao)} (${brl(l.valor)})</option>`).join('')}</select>
           <button data-conciliar="${t.id}">Conciliar</button></span>` : '<span class="selo pendente">pendente</span>'}
      ${podeEditar ? `<div class="linha acoes-registro">
        ${t.conciliada ? `<button type="button" class="secundario" data-desconciliar="${esc(t.id)}">Desfazer conciliação</button>` : ''}
        <button type="button" class="perigo" data-excluir-extrato="${esc(t.id)}">Excluir movimentação</button></div>` : ''}
    </div>`).join('')}</div>` : '<div class="vazio">Nenhum extrato importado.</div>'}`,

    novo: () => `${cabecalho('Novo lançamento')}
  <form class="cartao" id="f">
    <div class="linha"><label>Tipo<select name="tipo"><option value="despesa">Despesa / a pagar</option><option value="receita">Receita / a receber</option></select></label>
    <label>Obra<select name="obraId"><option value="">Empresa (geral)</option>${obraOptions()}</select></label></div>
    <label>Descrição<input name="descricao" required></label>
    <div class="linha"><label>Valor (R$)<input name="valor" type="number" step="0.01" min="0" required></label>
    <label>Competência<input name="competencia" type="date"></label>
    <label>Vencimento<input name="vencimento" type="date"></label></div>
    <div class="linha"><label>Situação<select name="status"><option value="pendente">Pendente</option><option value="pago">Pago/recebido</option></select></label>
    <label>Pago/recebido em<input name="pagoEm" type="date"></label></div>
    <div class="linha"><label>Categoria<input name="categoria" placeholder="Material, mão de obra, medição…"></label>
    <label>Centro de custo<input name="centroCusto" placeholder="Obra, escritório, frota…"></label></div>
    <div class="linha"><label>Classificação<select name="natureza"><option value="opex">OPEX — despesa operacional</option><option value="capex">CAPEX — investimento/ativo</option></select></label>
    <label>Comportamento<select name="comportamento"><option value="">Não classificar</option><option value="fixo">Fixo</option><option value="variavel">Variável</option></select></label>
    <label>Recorrente?<select name="recorrente"><option value="nao">Não</option><option value="sim">Sim, todo mês</option></select></label></div>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Salvar lançamento</button></form>`,
  };

  if (!telas[financeiroTela]) financeiroTela = 'menu';
  content(`<div class="fin-tela" data-fin-tela-atual="${esc(financeiroTela)}">${telas[financeiroTela]()}</div>`);

  document.querySelectorAll('button[data-fin-tela]').forEach((b) => {
    b.onclick = () => {
      financeiroScrollMenu = window.scrollY;
      financeiroTela = b.dataset.finTela;
      vFinanceiro().then(() => window.scrollTo(0, 0)).catch(showError);
    };
  });
  document.querySelectorAll('button[data-fin-voltar]').forEach((b) => {
    b.onclick = () => {
      financeiroTela = 'menu';
      financeiroLancamentoId = null;
      vFinanceiro().then(() => window.scrollTo(0, financeiroScrollMenu)).catch(showError);
    };
  });
  document.querySelectorAll('button[data-fin-lancamento]').forEach((b) => {
    b.onclick = () => {
      financeiroScrollLista = window.scrollY;
      financeiroVoltarPara = financeiroTela;
      financeiroLancamentoId = b.dataset.finLancamento;
      financeiroTela = 'lancamento';
      vFinanceiro().then(() => window.scrollTo(0, 0)).catch(showError);
    };
  });
  document.querySelectorAll('button[data-fin-voltar-lista]').forEach((b) => {
    b.onclick = () => {
      financeiroTela = financeiroVoltarPara || 'lancamentos';
      financeiroLancamentoId = null;
      vFinanceiro().then(() => window.scrollTo(0, financeiroScrollLista)).catch(showError);
    };
  });
  document.querySelectorAll('button[data-fin-marcar-pago]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/lancamentos/${b.dataset.finMarcarPago}`, { method: 'PATCH', body: { status: 'pago' } }); vFinanceiro(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('button[data-fin-reabrir]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/lancamentos/${b.dataset.finReabrir}`, { method: 'PATCH', body: { status: 'pendente', pagoEm: '' } }); vFinanceiro(); } catch (err) { showError(err); } };
  });
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/lancamentos', { method: 'POST', body: formData(f) }); financeiroTela = 'lancamentos'; vFinanceiro(); };
  const fconta = document.getElementById('fconta');
  if (fconta) fconta.onsubmit = async (e) => { e.preventDefault(); await api('/api/contasBancarias', { method: 'POST', body: formData(fconta) }); financeiroTela = 'bancos'; vFinanceiro(); };
  const btn = document.getElementById('importar');
  if (btn) btn.onclick = async () => {
    const file = document.getElementById('ofx').files[0];
    if (!file) return showError(new Error('Escolha o arquivo OFX primeiro.'));
    try {
      const conteudo = await file.text();
      const r = await api('/api/financeiro/ofx', { method: 'POST', body: { conteudo } });
      showOk(`OFX importado: ${r.novas} movimentações novas, ${r.conciliadas} conciliadas automaticamente, ${r.duplicadas} duplicadas ignoradas.`);
      financeiroTela = 'bancos';
      vFinanceiro();
    } catch (err) { showError(err); }
  };
  document.querySelectorAll('button[data-desconciliar]').forEach((b) => {
    b.onclick = async () => { try { await api('/api/financeiro/desconciliar', { method: 'POST', body: { transacaoId: b.dataset.desconciliar } }); financeiroTela = 'bancos'; vFinanceiro(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('button[data-excluir-extrato]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Excluir esta movimentação do extrato?')) return;
      try { await api(`/api/financeiro/extrato/${b.dataset.excluirExtrato}`, { method: 'DELETE' }); financeiroTela = 'bancos'; vFinanceiro(); } catch (err) { showError(err); }
    };
  });
  document.querySelectorAll('button[data-conciliar]').forEach((b) => {
    b.onclick = async () => {
      const lancamentoId = document.getElementById(`sel-${b.dataset.conciliar}`).value;
      await api('/api/financeiro/conciliar', { method: 'POST', body: { transacaoId: b.dataset.conciliar, lancamentoId } });
      financeiroTela = 'bancos';
      vFinanceiro();
    };
  });
}

async function vEstoque() {
  await loadObras();
  const { itens } = await api('/api/estoque');
  const baixos = itens.filter((i) => Number(i.quantidade) <= Number(i.estoqueMinimo));
  content(`<h2>Estoque de insumos</h2>
  ${baixos.length ? `<div class="cartao alerta"><h3>Estoque baixo (${baixos.length})</h3>
    ${dadosLinhas(baixos.map((i) => [i.nome, `${esc(i.quantidade)} ${esc(i.unidade || '')}<small> · mínimo ${esc(i.estoqueMinimo)}</small>`]))}</div>` : ''}
  ${can('estoque', 'edit') ? `<form class="cartao" id="f"><h3>Novo insumo</h3>
    <label>Material<input name="nome" required placeholder="Ex.: cimento CP-II 50kg"></label>
    <div class="linha"><label>Quantidade<input name="quantidade" type="number" step="0.01" min="0"></label>
    <label>Unidade<input name="unidade" placeholder="sacos, m³, un…"></label>
    <label>Estoque mínimo<input name="estoqueMinimo" type="number" step="0.01" min="0"></label>
    <label>Custo unitário (R$)<input name="custoUnitario" type="number" step="0.01" min="0" placeholder="Para o ciclo de caixa"></label></div>
    <div class="linha"><label>Categoria<input name="categoria" placeholder="Estrutura, acabamento…"></label>
    <label>Obra<select name="obraId"><option value="">Estoque geral</option>${obraOptions()}</select></label></div>
    <label>Local<input name="local" placeholder="Almoxarifado, canteiro…"></label>
    <button>Salvar insumo</button></form>` : ''}
  <div class="grade">${itens.map((i) => { const baixo = Number(i.quantidade) <= Number(i.estoqueMinimo); return `<div class="cartao ${baixo ? 'alerta' : ''}">
    <h3>${esc(i.nome)} ${baixo ? '<span class="selo recusada">estoque baixo</span>' : ''}</h3>
    <div class="valor">${esc(i.quantidade)} <small>${esc(i.unidade || '')}</small></div>
    ${dadosGrade([
      ['Mínimo', `${esc(i.estoqueMinimo)} ${esc(i.unidade || '')}`],
      ['Categoria', esc(i.categoria || '—')],
      ['Obra', esc(i.obraId ? obraNome(i.obraId) : 'Estoque geral')],
      i.local ? ['Local', esc(i.local)] : null,
      Number(i.custoUnitario) > 0 ? ['Custo unitário', `${brl(i.custoUnitario)}/${esc(i.unidade || 'un')}`] : ['Custo unitário', 'Não cadastrado'],
      Number(i.custoUnitario) > 0 ? ['Valor em estoque', brl(Number(i.quantidade) * Number(i.custoUnitario))] : null,
    ])}
    ${Number(i.custoUnitario) > 0 ? '' : '<p class="texto-explicativo">Sem custo unitário, este item não entra no ciclo de caixa.</p>'}
    ${can('estoque', 'edit') ? `<form class="ajustar-estoque linha" data-id="${i.id}">
      <input name="quantidade" type="number" step="0.01" min="0" value="${esc(i.quantidade)}" aria-label="Nova quantidade">
      <button class="secundario">Atualizar qtd.</button></form>` : ''}
    ${acoesRegistro('estoque', i)}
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
    return `<h2>${esc(grupo[0].item)}</h2><p class="valor-rotulo">${esc(obraNome(grupo[0].obraId))}</p>
    <div class="grade">${ordenado.map((c, idx) => `<div class="cartao ${c.status === 'escolhida' ? 'destaque' : ''}">
      <h3>${esc(c.fornecedorNome || 'Fornecedor')} ${idx === 0 && grupo.length > 1 ? '<span class="selo aprovada">menor preço</span>' : ''}</h3>
      <div class="valor">${brl(c.valor)}</div>
    ${dadosLinhas([
        ['Prazo', c.prazoDias ? `${esc(c.prazoDias)} dias` : '—'],
        c.condicoes ? ['Condições', esc(c.condicoes)] : null,
        c.valorOriginal !== undefined && c.valorOriginal !== null && Number(c.valorOriginal) !== Number(c.valor) ? ['Valor original', brl(c.valorOriginal)] : null,
        (c.aditivos || []).length ? ['Aditivos', c.aditivos.length] : null,
        c.garantiaAte ? ['Garantia até', esc(c.garantiaAte)] : (c.garantiaMeses ? ['Garantia', `${esc(c.garantiaMeses)} mês(es)`] : null),
      ])}
      ${(c.aditivos || []).length ? detalhesHtml('Aditivos', dadosLinhas(c.aditivos.map((a) => [`${a.data || 'Aditivo'} — ${a.descricao || ''}`, `${brl(a.valorImpacto)}<small> · ${esc(a.prazoDias)} dia(s)</small>`]))) : ''}
      <div class="chips"><span class="selo ${esc(c.status)}">${esc(rotuloStatus(c.status))}</span></div>
      ${can('cotacoes', 'edit') && c.status !== 'escolhida' ? `<div style="margin-top:.6rem"><button data-escolher="${c.id}">Escolher esta</button></div>` : ''}
      ${acoesRegistro('cotacoes', c)}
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
    ${dadosGrade([
      ['Responsável', esc(t.responsavel || 'Sem responsável')],
      ['Obra', esc(t.obraId ? obraNome(t.obraId) : 'Empresa')],
      ['Prazo', esc(t.prazo || '—')],
      ['Prioridade', esc(t.prioridade || 'normal')],
    ])}
    ${descricaoHtml(t.descricao, 'Detalhes')}
    <div class="chips"><span class="selo ${t.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(rotuloStatus(t.status))}</span></div>
    ${can('tarefas', 'edit') && t.status !== 'concluida' ? `<div class="linha" style="margin-top:.6rem">
      ${t.status === 'pendente' ? `<button class="secundario" data-tarefa="${t.id}" data-status="em andamento">Começar</button>` : ''}
      <button data-tarefa="${t.id}" data-status="concluida">Concluir</button></div>` : ''}
    ${acoesRegistro('tarefas', t)}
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
    ${can('medicoes', 'edit') ? `<form class="cartao" id="f"><h3>Nova medição</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Título<input name="titulo" required placeholder="Ex.: Medição 03 — estrutura"></label>
    <label>Período<input name="periodo" placeholder="Ex.: dez/2026"></label></div>
    <div class="linha"><label>Valor bruto (R$)<input name="valor" type="number" step="0.01" min="0" required></label>
    <label>Executado (%)<input name="percentual" type="number" min="0" max="100"></label>
    <label>Vencimento<input name="data" type="date"></label></div>
    <div class="linha"><label>Retenção técnica (%)<input name="retencaoPercentual" type="number" step="0.01" min="0"></label>
    <label>ou retenção (R$)<input name="retencaoValor" type="number" step="0.01" min="0"></label>
    <label>Impostos (R$)<input name="impostosValor" type="number" step="0.01" min="0"></label>
    <label>Descontos (R$)<input name="descontosValor" type="number" step="0.01" min="0"></label></div>
    <div class="linha"><label>Garantia (meses)<input name="garantiaMeses" type="number" min="0"></label>
    <label>Garantia até<input name="garantiaAte" type="date"></label></div>
        <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Salvar medição</button></form>` : ''}
  <div class="grade">${itens.map((m) => `<div class="cartao"><h3>${esc(m.titulo)}</h3>
    ${dadosLinhas([
      ['Obra', esc(obraNome(m.obraId))],
      m.periodo ? ['Período', esc(m.periodo)] : null,
      ['Executado', `${esc(m.percentual || 0)}%`],
    ])}
    <div class="valor">${brl(m.valorLiquido ?? m.valor)}</div><p class="valor-rotulo">Líquido a receber</p>
    ${dadosGrade([
      ['Valor bruto', brl(m.valorBruto ?? m.valor)],
      ['Retenção', brl(m.retencaoValor)],
      ['Impostos', brl(m.impostosValor)],
      ['Descontos', brl(m.descontosValor)],
      m.garantiaAte ? ['Garantia até', esc(m.garantiaAte)] : (m.garantiaMeses ? ['Garantia', `${esc(m.garantiaMeses)} mês(es)`] : null),
    ])}
    ${descricaoHtml(m.observacoes)}
    <div class="chips"><span class="selo ${m.status === 'aprovada' ? 'aprovada' : m.status === 'paga' ? 'pago' : 'pendente'}">${esc(rotuloStatus(m.status))}</span></div>
    ${can('medicoes', 'edit') && m.status === 'pendente' ? `<div style="margin-top:.6rem"><button data-aprovar="${m.id}">Aprovar e gerar a receber</button></div>` : ''}
    ${can('medicoes', 'edit') && m.status === 'aprovada' ? `<div style="margin-top:.6rem"><button class="secundario" data-paga="${m.id}">Marcar como paga</button></div>` : ''}
    ${acoesRegistro('medicoes', m)}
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
  content(`<h2>Documentos da empresa e das obras</h2>
  ${can('documentos', 'edit') ? `<form class="cartao" id="f"><h3>Enviar documento</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Título<input name="titulo" required placeholder="Ex.: alvará da obra"></label>
    <label>Tipo<select name="tipo">
      <option value="alvara">Alvará</option><option value="art_rrt">ART/RRT</option>
      <option value="habite_se">Habite-se</option><option value="memorial_descritivo">Memorial descritivo</option>
      <option value="projeto_executivo">Projeto executivo</option><option value="as_built">As Built</option>
      <option value="licenca_certificado">Licença/certificado</option><option value="contrato">Contrato</option>
      <option value="outro">Outro</option></select></label></div>
    <div class="linha"><label>Número<input name="numero" placeholder="Nº do alvará/ART…"></label>
    <label>Responsável<input name="responsavel"></label>
    <label>Validade<input name="validade" type="date"></label></div>
    <div class="linha"><label>Status<select name="statusDocumento"><option value="vigente">Vigente</option><option value="em_analise">Em análise</option><option value="aprovado">Aprovado</option><option value="vencido">Vencido</option><option value="substituido">Substituído</option></select></label>
    <label>Revisão<input name="revisao" placeholder="R00, R01…"></label></div>
    <label>Arquivo (PDF ou foto, até 5 MB)<input name="arquivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Enviar documento</button></form>` : ''}
  ${itens.some((d) => d.vencido || d.vencendo) ? `<div class="cartao alerta"><h3>Documentos legais vencendo/vencidos</h3>
    ${dadosLinhas(itens.filter((d) => d.vencido || d.vencendo).map((d) => [d.titulo, `${esc(d.validade)}<small> · ${d.vencido ? 'vencido' : `em ${d.diasParaVencer} dia(s)`}</small>`]))}</div>` : ''}
  <div class="grade">${itens.map((d) => `<div class="cartao ${d.vencido || d.vencendo ? 'alerta' : ''}"><h3>${esc(d.titulo)}</h3>
    ${dadosLinhas([
      ['Obra', esc(d.obraId ? obraNome(d.obraId) : 'Empresa')],
      ['Tipo', esc(String(d.tipo || '').replaceAll('_', ' '))],
      d.valor ? ['Valor', brl(d.valor)] : null,
      d.numero ? ['Número', esc(d.numero)] : null,
      d.responsavel ? ['Responsável', esc(d.responsavel)] : null,
      d.validade ? ['Validade', `${esc(d.validade)}${d.vencido ? '<small> · vencido</small>' : d.vencendo ? `<small> · vence em ${d.diasParaVencer} dia(s)</small>` : ''}`] : null,
      d.revisao ? ['Revisão', esc(d.revisao)] : null,
      d.criadoPor ? ['Enviado por', esc(d.criadoPor)] : null,
    ])}
    ${chipsHtml([{ texto: rotuloStatus(d.statusDocumento || 'vigente'), classe: d.vencido ? 'recusada' : d.vencendo ? 'pendente' : 'aprovada' }])}
    ${descricaoHtml(d.observacoes)}
    ${d.arquivo ? `<a class="btn" href="/uploads/${esc(d.arquivo)}" target="_blank" rel="noopener">Abrir arquivo</a>` : '<span class="muted">Sem arquivo anexado.</span>'}
    ${acoesRegistro('documentos', d)}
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
  const [{ itens, resumoPorObra }, comps, abc] = await Promise.all([
    api('/api/orcamento'),
    can('composicoes') ? api('/api/composicoes').catch(() => ({ itens: [] })) : Promise.resolve({ itens: [] }),
    api('/api/orcamento/curva-abc').catch(() => ({ itens: [] })),
  ]);
  const porObra = {};
  for (const i of itens) (porObra[i.obraId] = porObra[i.obraId] || []).push(i);
  content(`<h2>Orçamento — previsto × realizado</h2>
    ${can('orcamento', 'edit') ? `<form class="cartao" id="f"><h3>Item do orçamento</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Categoria<input name="categoria" required placeholder="Material, mão de obra…"></label>
    <label>Descrição<input name="descricao"></label></div>
    <label>Composição de custo (opcional)<select name="composicaoId"><option value="">— preço manual —</option>
      ${comps.itens.map((c) => `<option value="${c.id}">${esc(c.nome)} (${brl(c.custoUnitario)}/${esc(c.unidade || 'un')})</option>`).join('')}</select></label>
    <div class="linha"><label>Quantidade<input name="quantidade" type="number" step="0.01" min="0"></label>
    <label>Unidade<input name="unidade" placeholder="m², un…"></label>
    <label>Preço unitário (R$)<input name="precoUnitario" type="number" step="0.01" min="0"></label>
    <label>BDI (%)<input name="bdiPercentual" type="number" step="0.01" min="0"></label></div>
    <label>Ou valor previsto direto (R$)<input name="valorPrevisto" type="number" step="0.01" min="0"></label>
        <button>Salvar item</button></form>
  <div class="cartao"><h3>Importar itens por CSV</h3>
    ${detalhesHtml('Formato do CSV', '<p class="texto-explicativo">Cabeçalho: categoria;descricao;unidade;quantidade;precoUnitario;bdi. Serve para tabelas que você exportar, como SINAPI/TCPO.</p>')}
    <label>Obra<select id="csvObra">${obraOptions()}</select></label>
    <input type="file" id="csvOrc" accept=".csv,text/csv,text/plain">
    <button id="importarOrc">Importar CSV</button></div>` : ''}
  ${abc.itens.length ? `<h2>Curva ABC do orçamento</h2>
    <div class="grade cartoes-mobile">${abc.itens.map((i) => `<div class="cartao">
      <div class="item-resumo"><h3>${esc(i.descricao)}</h3>${chipsHtml([{ texto: `Classe ${i.classe}`, classe: i.classe === 'A' ? 'pendente' : 'aprovada' }])}</div>
      <div class="valor">${brl(i.valor)}</div>
      ${dadosGrade([['Categoria', esc(i.categoria)], ['Percentual', `${esc(i.percentual)}%`], ['Acumulado', `${esc(i.percentualAcumulado)}%`]])}
    </div>`).join('')}</div>
    <div class="tabela-desktop"><table><tr><th>Item</th><th>Valor</th><th>%</th><th>% acumulado</th><th>Classe</th></tr>
    ${abc.itens.map((i) => `<tr><td>${esc(i.descricao)}<br><span class="muted">${esc(i.categoria)}</span></td>
      <td>${brl(i.valor)}</td><td>${esc(i.percentual)}%</td><td>${esc(i.percentualAcumulado)}%</td>
      <td><span class="selo ${i.classe === 'A' ? 'pendente' : 'aprovada'}">${esc(i.classe)}</span></td></tr>`).join('')}</table></div>` : ''}
  ${Object.entries(porObra).map(([obraId, lista]) => {
    const previsto = lista.reduce((a, i) => a + Number(i.valorPrevisto || 0), 0);
    const realizado = lista.reduce((a, i) => a + Number(i.realizado || 0), 0);
    const resumo = (resumoPorObra || []).find((o) => o.obraId === obraId);
    return `<h2>${esc(obraNome(obraId))}</h2>
    ${resumo ? `<div class="cartao"><div class="barra-linha"><span>Orçamento geral da obra</span><strong>${brl(resumo.orcamentoGeral)}</strong></div>
      <div class="barra-linha"><span>Soma dos itens detalhados</span><strong>${brl(resumo.somaItens)}</strong></div>
      <div class="barra-linha"><span>Diferença geral × itens</span><strong>${brl(resumo.diferencaGeralItens)}</strong></div></div>` : ''}
    <div class="cartao"><div class="barra-linha"><span>Previsto (itens)</span><strong>${brl(previsto)}</strong></div>
      <div class="barra-linha"><span>Realizado</span><strong>${brl(realizado)}</strong></div>
      <div class="barra-linha"><span>Saldo</span><strong>${brl(previsto - realizado)}</strong></div>
      <div class="barra ${realizado > previsto ? 'vermelha' : ''}"><div style="width:${previsto ? Math.min(100, Math.round((realizado / previsto) * 100)) : 0}%"></div></div></div>
    <div class="grade cartoes-mobile">${lista.map((i) => `<div class="cartao"><h3>${esc(i.categoria)}</h3>
      ${i.descricao ? `<p class="descricao">${esc(i.descricao)}</p>` : ''}
      ${dadosGrade([
        ['Previsto', brl(i.valorPrevisto)],
        ['Realizado', brl(i.realizado)],
        ['Diferença', brl(i.diferenca)],
        ['Consumido', `${esc(i.percentualConsumido)}%`],
        i.rateado ? ['Realizado da categoria', brl(i.realizadoCategoria)] : null,
      ])}
      ${i.rateado ? '<p class="texto-explicativo">Realizado rateado da categoria.</p>' : ''}
      ${acoesRegistro('orcamento', i)}
    </div>`).join('')}</div>
    <div class="tabela-desktop"><table><tr><th>Categoria</th><th>Previsto</th><th>Realizado</th><th>Diferença</th><th>Consumido</th></tr>
    ${lista.map((i) => `<tr><td>${esc(i.categoria)}<br><span class="muted">${esc(i.descricao || '')}${i.rateado ? `<br>realizado rateado da categoria (${brl(i.realizadoCategoria)})` : ''}</span></td>
      <td>${brl(i.valorPrevisto)}</td><td>${brl(i.realizado)}</td>
      <td>${brl(i.diferenca)}</td><td>${esc(i.percentualConsumido)}%</td></tr>`).join('')}</table></div>`;
  }).join('') || '<div class="vazio"><span class="vazio-icone">◈</span>Nenhum item de orçamento ainda.</div>'}`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/orcamento', { method: 'POST', body: formData(f) }); vOrcamento(); };
  const btnOrc = document.getElementById('importarOrc');
  if (btnOrc) btnOrc.onclick = async () => {
    const file = document.getElementById('csvOrc').files[0];
    if (!file) return showError(new Error('Escolha o arquivo CSV primeiro.'));
    try { const r = await api('/api/orcamento/importar-csv', { method: 'POST', body: { obraId: document.getElementById('csvObra').value, conteudo: await file.text() } });
      showOk(`${r.importados} item(ns) importado(s).`); vOrcamento(); } catch (err) { showError(err); }
  };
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
    ${dadosLinhas([
      ['Cliente', esc(obra.clienteNome || '—')],
      ['Endereço', esc(obra.endereco || '—')],
      obra.status ? ['Status', esc(obra.status)] : null,
      obra.responsavel ? ['Responsável', esc(obra.responsavel)] : null,
      obra.dataInicio ? ['Início', esc(obra.dataInicio)] : null,
    ])}
    ${descricaoHtml(obra.observacoes)}${acoesRegistro('obras', obra)}</div>
  <div class="grade">
    <div class="cartao"><h3>Progresso do escopo</h3><div class="barra"><div style="width:${prog}%"></div></div>
      <div class="valor">${prog}%</div></div>
    ${fin ? `<div class="cartao"><h3>Financeiro da obra</h3>
      <div class="valor">${brl(fin.resultado)}</div><p class="valor-rotulo">Resultado</p>
      ${dadosGrade([
        ['Orçamento previsto', brl(fin.orcamento)],
        ['Saldo do orçamento', brl(fin.saldoOrcamento)],
        ['Receitas', brl(fin.receitas)],
        ['Despesas', brl(fin.despesas)],
      ])}</div>` : ''}
  </div>
  <h2>Etapas e cronograma</h2><div class="grade">
    ${(obra.etapas || []).map((e) => `<div class="cartao"><h3>${esc(e.nome)}</h3>
      <div class="barra"><div style="width:${e.percentual}%"></div></div>
      <div class="valor">${e.percentual}%</div>
      ${dadosLinhas([
        e.responsavel ? ['Responsável', esc(e.responsavel)] : null,
        e.status ? ['Status', esc(rotuloStatus(e.status))] : null,
        ['Período', e.dataInicio || e.dataFim ? `${esc(e.dataInicio || '—')} → ${esc(e.dataFim || '—')}` : 'Sem datas'],
      ])}${acoesEtapa(obra, e)}</div>`).join('')
      || '<div class="vazio">Nenhuma etapa cadastrada.</div>'}
  </div>
  ${orc.length ? `<h2>Orçamento previsto × realizado</h2>
    <table><tr><th>Categoria</th><th>Previsto</th><th>Realizado</th><th>Diferença</th></tr>
    ${orc.map((i) => `<tr><td>${esc(i.categoria)}</td><td>${brl(i.valorPrevisto)}</td><td>${brl(i.realizado)}</td><td>${brl(i.diferenca)}</td></tr>`).join('')}</table>` : ''}
  <h2>Diário e fotos</h2><div class="grade">
    ${diario.itens.map((x) => `<div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
      ${dadosLinhas([['Data', esc(x.data)], ['Responsável', esc(x.autorNome)]])}<p class="descricao">${esc(x.concluidoHoje)}</p>${acoesRegistro('diario', x)}</div>`).join('')
      || '<div class="vazio">Nenhum diário ainda.</div>'}
  </div>
  <h2>Medições</h2><div class="grade">
    ${medicoes.itens.filter((m) => m.obraId === obra.id).map((m) => `<div class="cartao"><h3>${esc(m.titulo)}</h3>
      <div class="valor">${brl(m.valor)}</div><div class="chips"><span class="selo pendente">${esc(rotuloStatus(m.status))}</span></div>${acoesRegistro('medicoes', m)}</div>`).join('')
      || '<div class="vazio">Nenhuma medição ainda.</div>'}
  </div>
  <h2>Tarefas</h2><div class="grade">
    ${tarefas.itens.filter((t) => t.obraId === obra.id).map((t) => `<div class="cartao"><h3>${esc(t.titulo)}</h3>
      ${dadosLinhas([['Responsável', esc(t.responsavel || '—')], ['Prazo', esc(t.prazo || '—')]])}
      <div class="chips"><span class="selo ${t.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(rotuloStatus(t.status))}</span></div>${acoesRegistro('tarefas', t)}</div>`).join('')
      || '<div class="vazio">Nenhuma tarefa ainda.</div>'}
  </div>
  <h2>Documentos</h2><div class="grade">
    ${documentos.itens.filter((d) => d.obraId === obra.id).map((d) => `<div class="cartao"><h3>${esc(d.titulo)}</h3>
      ${dadosLinhas([['Tipo', esc(rotuloStatus(d.tipo || '—'))]])}
      ${d.arquivo ? `<a class="btn" href="/uploads/${esc(d.arquivo)}" target="_blank" rel="noopener">Abrir arquivo</a>` : ''}${acoesRegistro('documentos', d)}</div>`).join('')
      || '<div class="vazio">Nenhum documento ainda.</div>'}
  </div>`);
  document.getElementById('voltar').onclick = () => { view = 'obras'; renderApp(); };
}

/* ---------- Expansão master: CRM, cronograma, qualidade, contratos, composições, BI ---------- */
const FUNIL = [['novo_lead', 'Novo lead'], ['contato', 'Contato'], ['visita', 'Visita'], ['proposta', 'Proposta enviada'], ['negociacao', 'Negociação'], ['ganha', 'Ganha'], ['perdida', 'Perdida']];
async function vCrm() {
  const { itens } = await api('/api/oportunidades');
  const hoje = new Date().toISOString().slice(0, 10);
  content(`<h2>Comercial / CRM — funil de oportunidades</h2>
  ${can('crm', 'edit') ? `<form class="cartao" id="f"><h3>Nova oportunidade / lead</h3>
    <label>Oportunidade<input name="nome" required placeholder="Ex.: reforma de fachada — condomínio"></label>
    <div class="linha"><label>Contato<input name="contato"></label><label>Telefone/WhatsApp<input name="telefone"></label></div>
    <div class="linha"><label>E-mail<input name="email" type="email"></label>
    <label>Origem<select name="origem"><option>Indicação</option><option>Instagram</option><option>Site</option><option>Google</option><option>Cliente antigo</option><option>Outro</option></select></label></div>
    <div class="linha"><label>Valor estimado (R$)<input name="valor" type="number" step="0.01" min="0"></label>
    <label>Responsável<input name="responsavel"></label>
    <label>Próximo follow-up<input name="proximoFollowUp" type="date"></label></div>
    <label>Etapa do funil<select name="etapaFunil">${FUNIL.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Salvar oportunidade</button></form>` : ''}
  ${FUNIL.map(([etapa, rotulo]) => { const lista = itens.filter((i) => (i.etapaFunil || 'novo_lead') === etapa);
    if (!lista.length) return '';
    return `<h2>${rotulo}</h2><p class="valor-rotulo">${lista.length} oportunidade(s) · ${brl(lista.reduce((a, i) => a + Number(i.valor || 0), 0))}</p>
    <div class="grade">${lista.map((i) => `<div class="cartao ${i.proximoFollowUp && i.proximoFollowUp < hoje && !['ganha', 'perdida'].includes(etapa) ? 'alerta' : ''}">
      <h3>${esc(i.nome)}</h3><div class="valor">${brl(i.valor)}</div>
      ${dadosLinhas([
        i.contato ? ['Contato', esc(i.contato)] : null,
        i.telefone ? ['Telefone', esc(i.telefone)] : null,
        ['Origem', esc(i.origem || '—')],
        ['Responsável', esc(i.responsavel || '—')],
        ['Follow-up', `${esc(i.proximoFollowUp || '—')}${i.proximoFollowUp && i.proximoFollowUp < hoje ? '<small> · vencido</small>' : ''}`],
      ])}
      ${descricaoHtml(i.observacoes)}
      ${can('crm', 'edit') ? `<div class="linha"><select data-funil="${i.id}">${FUNIL.map(([v, l]) => `<option value="${v}" ${v === etapa ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button class="secundario" data-converter="${i.id}">Virar cliente + proposta</button></div>` : ''}
      ${acoesRegistro('oportunidades', i)}
    </div>`).join('')}</div>`; }).join('') || '<div class="vazio"><span class="vazio-icone">◎</span>Nenhuma oportunidade ainda.</div>'}`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/oportunidades', { method: 'POST', body: formData(f) }); vCrm(); };
  document.querySelectorAll('select[data-funil]').forEach((sel) => {
    sel.onchange = async () => { await api(`/api/oportunidades/${sel.dataset.funil}`, { method: 'PATCH', body: { etapaFunil: sel.value } }); vCrm(); };
  });
  document.querySelectorAll('button[data-converter]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/oportunidades/${b.dataset.converter}/converter`, { method: 'POST', body: {} }); showOk('Cliente e proposta criados a partir da oportunidade.'); vCrm(); } catch (err) { showError(err); } };
  });
}

async function vCronograma() {
  const d = await api('/api/cronograma');
  const totalDias = Math.max(1, (new Date(d.fim) - new Date(d.inicio)) / 864e5);
  const pos = (data) => Math.min(100, Math.max(0, Math.round(((new Date(data) - new Date(d.inicio)) / 864e5 / totalDias) * 100)));
  content(`<h2>Cronograma das obras (Gantt)</h2>
  <div class="cartao">${dadosGrade([
    ['Período', `${esc(d.inicio)} → ${esc(d.fim)}`],
    ['Hoje', esc(d.hoje)],
    ['Atrasadas', d.atrasadas || 0],
  ])}</div>
  <div class="cartao gantt">${d.itens.map((i) => {
    const ini = i.dataInicio || i.dataFim; const fim = i.dataFim || i.dataInicio;
    const left = ini ? pos(ini) : 0; const width = ini && fim ? Math.max(2, pos(fim) - left) : 2;
    return `<div class="gantt-linha"><div class="gantt-rotulo"><strong>${esc(i.nome)}</strong><br>
      <span class="muted">${esc(i.obraNome)}${i.responsavel ? `<br>Responsável: ${esc(i.responsavel)}` : ''}${i.dependeDeNome ? `<br>Depende de: ${esc(i.dependeDeNome)}` : ''}</span></div>
      <div class="gantt-trilho"><div class="gantt-barra ${i.atrasada ? 'atrasada' : ''}" style="left:${left}%;width:${width}%">
        <div class="gantt-feito" style="width:${Math.min(100, i.percentual)}%"></div></div>
        <div class="gantt-hoje" style="left:${pos(d.hoje)}%"></div></div>
      <div class="gantt-info"><strong>${i.percentual}% feito</strong>${i.percentualPrevisto !== null ? `<br><span class="muted">${i.percentualPrevisto}% previsto</span>` : ''}
        ${i.atrasada ? `<br><span class="selo recusada">${i.atrasoDias} dia(s) de atraso</span>` : ''}
        <br><span class="muted">${esc(i.dataInicio || '')} → ${esc(i.dataFim || '')}</span>
        ${i.nome.startsWith('Tarefa: ') ? acoesRegistro('tarefas', { id: i.etapaId, titulo: i.nome.slice(8), responsavel: i.responsavel, obraId: i.obraId, prazo: i.dataFim, status: i.status })
          : acoesEtapa({ id: i.obraId }, { id: i.etapaId, nome: i.nome, percentual: i.percentual, responsavel: i.responsavel, status: i.status, dataInicio: i.dataInicio, dataFim: i.dataFim, dependeDeNome: i.dependeDeNome })}</div></div>`;
  }).join('') || '<p class="muted">Cadastre etapas com datas nas obras para ver o Gantt.</p>'}</div>`);
}

async function vQualidade() {
  await loadObras();
  const [checks, pend] = await Promise.all([api('/api/checklists'), api('/api/pendencias')]);
  const hoje = new Date().toISOString().slice(0, 10);
  content(`<h2>Qualidade e segurança — checklists e pendências</h2>
  ${can('qualidade', 'edit') ? `<form class="cartao" id="f"><h3>Novo checklist de fiscalização</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Título<input name="titulo" required placeholder="Ex.: inspeção de alvenaria"></label>
    <label>Tipo<select name="tipo"><option value="qualidade">Qualidade</option><option value="seguranca">Segurança</option></select></label></div>
    <div class="linha"><label>Responsável<input name="responsavel"></label>
    <label>Prazo das pendências<input name="prazoPendencias" type="date"></label></div>
    <label>Itens verificados (um por linha: descrição | conforme, nao_conforme ou na)
      <textarea name="itensTexto" rows="5" placeholder="Prumo das paredes | conforme&#10;Uso de EPI pela equipe | nao_conforme&#10;Sinalização do canteiro | conforme"></textarea></label>
        <button>Salvar checklist</button></form>
  <form class="cartao" id="fp"><h3>Nova pendência (punch list)</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <label>Pendência<input name="titulo" required></label>
    <div class="linha"><label>Responsável<input name="responsavel"></label>
    <label>Prazo<input name="prazo" type="date"></label>
    <label>Prioridade<select name="prioridade"><option>normal</option><option>alta</option><option>baixa</option></select></label></div>
    <button>Salvar pendência</button></form>` : ''}
  <h2>Pendências abertas</h2><div class="grade">
  ${pend.itens.filter((p) => p.status !== 'concluida').map((p) => `<div class="cartao ${p.prazo && p.prazo < hoje ? 'alerta' : ''}">
    <h3>${esc(p.titulo)}</h3>
    ${dadosGrade([
      ['Obra', esc(obraNome(p.obraId))],
      ['Responsável', esc(p.responsavel || 'Sem responsável')],
      ['Prazo', `${esc(p.prazo || '—')}${p.prazo && p.prazo < hoje ? '<small>Vencida</small>' : ''}`],
      ['Prioridade', esc(p.prioridade || 'normal')],
    ])}
    ${descricaoHtml(p.descricao, 'Detalhes')}
    <div class="chips"><span class="selo pendente">${esc(rotuloStatus(p.status))}</span></div>
    ${can('qualidade', 'edit') ? `<div style="margin-top:.6rem"><button data-pendencia="${p.id}">Concluir</button></div>` : ''}
    ${acoesRegistro('pendencias', p)}
  </div>`).join('') || '<div class="vazio">Nenhuma pendência aberta. 🎉</div>'}</div>
  <h2>Checklists realizados</h2><div class="grade">
  ${checks.itens.map((c) => { const nc = (c.itens || []).filter((i) => i.resultado === 'nao_conforme').length;
    return `<div class="cartao"><h3>${esc(c.titulo)}</h3>
    ${dadosGrade([
      ['Obra', esc(obraNome(c.obraId))],
      ['Tipo', esc(rotuloStatus(c.tipo))],
      ['Data', esc(c.data)],
      ['Responsável', esc(c.responsavel || '—')],
    ])}
    ${detalhesHtml('Itens verificados', `<ul class="lista-alertas">${(c.itens || []).map((i) => `<li>${i.resultado === 'conforme' ? '✅' : i.resultado === 'nao_conforme' ? '❌' : '➖'} ${esc(i.descricao)}${i.observacao ? `<br><span class="muted">${esc(i.observacao)}</span>` : ''}</li>`).join('')}</ul>`)}
    ${nc ? `<span class="selo recusada">${nc} não conformidade(s)</span>` : '<span class="selo aprovada">tudo conforme</span>'}
    ${acoesRegistro('checklists', c)}</div>`; }).join('')
    || '<div class="vazio">Nenhum checklist ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const d = formData(f);
    d.itens = String(d.itensTexto || '').split('\n').map((linha) => {
      const [descricao, resultado] = linha.split('|').map((x) => (x || '').trim());
      return { descricao, resultado: resultado || 'conforme' };
    }).filter((i) => i.descricao);
    delete d.itensTexto;
    try { const r = await api('/api/checklists', { method: 'POST', body: d }); showOk(`Checklist salvo. ${r.pendenciasCriadas} pendência(s) criada(s).`); vQualidade(); }
    catch (err) { showError(err); }
  };
  const fp = document.getElementById('fp');
  if (fp) fp.onsubmit = async (e) => { e.preventDefault(); await api('/api/pendencias', { method: 'POST', body: formData(fp) }); vQualidade(); };
  document.querySelectorAll('button[data-pendencia]').forEach((b) => {
    b.onclick = async () => { await api(`/api/pendencias/${b.dataset.pendencia}`, { method: 'PATCH', body: { status: 'concluida' } }); vQualidade(); };
  });
}

async function vContratos() {
  await loadObras();
  const { itens } = await api('/api/contratos');
  const hoje = new Date().toISOString().slice(0, 10);
  const em30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  content(`<h2>Contratos</h2>
    ${can('contratos', 'edit') ? `<form class="cartao" id="f"><h3>Novo contrato</h3>
    <label>Título<input name="titulo" required placeholder="Ex.: contrato de empreitada"></label>
    <div class="linha"><label>Parte (cliente/fornecedor)<input name="parteNome"></label>
    <label>Tipo<select name="tipo"><option>Cliente</option><option>Fornecedor</option><option>Empreiteiro</option><option>Locação</option><option>Outro</option></select></label></div>
    <label>Obra<select name="obraId"><option value="">Empresa (geral)</option>${obraOptions()}</select></label>
    <div class="linha"><label>Valor (R$)<input name="valor" type="number" step="0.01" min="0"></label>
    <label>Início<input name="dataInicio" type="date"></label><label>Vencimento<input name="dataFim" type="date"></label></div>
    <label>Status da assinatura<select name="statusAssinatura"><option value="pendente">Pendente</option><option value="enviado">Enviado para assinatura</option><option value="assinado">Assinado</option></select></label>
    <div class="linha"><label>Garantia (meses)<input name="garantiaMeses" type="number" min="0"></label>
    <label>Garantia até<input name="garantiaAte" type="date"></label></div>
    <button>Salvar contrato</button></form>` : ''}
  <div class="grade">${itens.map((c) => { const vencendo = c.dataFim && c.dataFim >= hoje && c.dataFim <= em30;
    const vencido = c.dataFim && c.dataFim < hoje;
    return `<div class="cartao ${vencendo || vencido ? 'alerta' : ''}"><h3>${esc(c.titulo)}</h3>
    <div class="valor">${brl(c.valor)}</div>
    ${dadosLinhas([
      c.parteNome ? ['Parte', esc(c.parteNome)] : null,
      ['Tipo', esc(c.tipo || '—')],
      ['Obra', esc(c.obraId ? obraNome(c.obraId) : 'Empresa')],
      ['Vigência', `${esc(c.dataInicio || '—')} → ${esc(c.dataFim || '—')}${vencido ? '<small> · vencido</small>' : vencendo ? '<small> · vence em até 30 dias</small>' : ''}`],
      ['Valor original', brl(c.valorOriginal ?? c.valor)],
      (c.aditivos || []).length ? ['Aditivos', c.aditivos.length] : null,
      c.garantiaAte ? ['Garantia até', esc(c.garantiaAte)] : (c.garantiaMeses ? ['Garantia', `${esc(c.garantiaMeses)} mês(es)`] : null),
    ])}
    ${(c.aditivos || []).length ? detalhesHtml('Aditivos', dadosLinhas(c.aditivos.map((a) => [`${a.data || 'Aditivo'} — ${a.descricao || ''}`, `${brl(a.valorImpacto)}<small> · ${esc(a.prazoDias)} dia(s)</small>`]))) : ''}
    <div class="chips"><span class="selo ${c.statusAssinatura === 'assinado' ? 'aprovada' : 'pendente'}">Assinatura: ${esc(rotuloStatus(c.statusAssinatura || 'pendente'))}</span></div>
    ${can('contratos', 'edit') ? `<div class="linha" style="margin-top:.6rem"><select data-assinatura="${c.id}">
      ${['pendente', 'enviado', 'assinado'].map((v) => `<option value="${v}" ${v === c.statusAssinatura ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <form class="aditivo" data-id="${c.id}"><h3>Aditivo de escopo/valor/prazo</h3>
      <label>Descrição<input name="descricao" required placeholder="Ex.: incluiu pintura da fachada"></label>
      <div class="linha"><label>Impacto no valor (R$)<input name="valorImpacto" type="number" step="0.01"></label>
      <label>Impacto no prazo (dias)<input name="prazoDias" type="number"></label>
      <label>Data<input name="data" type="date"></label></div>
      <button class="secundario">Registrar aditivo</button></form>` : ''}
    ${acoesRegistro('contratos', c)}
  </div>`; }).join('') || '<div class="vazio"><span class="vazio-icone">✒</span>Nenhum contrato ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/contratos', { method: 'POST', body: formData(f) }); vContratos(); };
  document.querySelectorAll('select[data-assinatura]').forEach((sel) => {
    sel.onchange = async () => { await api(`/api/contratos/${sel.dataset.assinatura}`, { method: 'PATCH', body: { statusAssinatura: sel.value } }); vContratos(); };
  });
  document.querySelectorAll('form.aditivo').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); try { await api(`/api/contratos/${form.dataset.id}/aditivos`, { method: 'POST', body: formData(form) }); showOk('Aditivo registrado.'); vContratos(); } catch (err) { showError(err); } };
  });
}

async function vComposicoes() {
  const { itens } = await api('/api/composicoes');
  content(`<h2>Composições de custo unitário</h2>
    ${can('composicoes', 'edit') ? `<form class="cartao" id="f"><h3>Nova composição</h3>
    <div class="linha"><label>Código<input name="codigo" placeholder="Ex.: 0001"></label>
    <label>Unidade<input name="unidade" placeholder="m², m³, un…"></label>
    <label>Fonte<input name="fonte" placeholder="Própria, SINAPI importado…"></label></div>
    <label>Nome<input name="nome" required placeholder="Ex.: alvenaria de bloco cerâmico 14cm"></label>
    <label>Itens (um por linha: tipo | descrição | unidade | coeficiente | preço unitário)
      <textarea name="itensTexto" rows="5" placeholder="insumo | bloco cerâmico | un | 12,5 | 1,20&#10;mao_obra | pedreiro | h | 0,8 | 25,00&#10;mao_obra | ajudante | h | 0,4 | 16,00"></textarea></label>
    <button>Salvar composição</button></form>
  <div class="cartao"><h3>Importar composições por CSV</h3>
    ${detalhesHtml('Formato do CSV', '<p class="texto-explicativo">Cabeçalho: codigo;nome;unidade;fonte;tipoItem;descricaoItem;unidadeItem;coeficiente;precoUnitario</p>')}
    <input type="file" id="csvComp" accept=".csv,text/csv,text/plain">
    <button id="importarComp">Importar CSV</button></div>` : ''}
  <div class="grade">${itens.map((c) => `<div class="cartao"><h3>${esc(c.codigo ? c.codigo + ' — ' : '')}${esc(c.nome)}</h3>
    <div class="valor">${brl(c.custoUnitario)} <small>/ ${esc(c.unidade || 'un')}</small></div>
    ${dadosLinhas([
      ['Unidade', esc(c.unidade || 'un')],
      ['Fonte', esc(c.fonte || 'própria')],
      ['Itens', (c.itens || []).length],
    ])}
    ${(c.itens || []).length ? detalhesHtml('Composição', (c.itens || []).map((i) => `<div class="cartao" style="margin-top:.7rem"><h3>${esc(i.descricao)}</h3>${dadosGrade([
      ['Tipo', esc(rotuloStatus(i.tipo))],
      ['Coeficiente', `${esc(i.coeficiente)} ${esc(i.unidade || '')}`],
      ['Preço unitário', brl(i.precoUnitario)],
      ['Subtotal', brl(Number(i.coeficiente) * Number(i.precoUnitario))],
    ])}</div>`).join('')) : ''}
    ${acoesRegistro('composicoes', c)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">Σ</span>Nenhuma composição ainda.</div>'}</div>`);
  const numBr = (v) => Number(String(v || '0').replace(/\./g, '').replace(',', '.')) || 0;
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const d = formData(f);
    d.itens = String(d.itensTexto || '').split('\n').map((linha) => {
      const [tipo, descricao, unidade, coeficiente, precoUnitario] = linha.split('|').map((x) => (x || '').trim());
      return { tipo: tipo || 'insumo', descricao, unidade, coeficiente: numBr(coeficiente), precoUnitario: numBr(precoUnitario) };
    }).filter((i) => i.descricao);
    delete d.itensTexto;
    await api('/api/composicoes', { method: 'POST', body: d }); vComposicoes();
  };
  const btn = document.getElementById('importarComp');
  if (btn) btn.onclick = async () => {
    const file = document.getElementById('csvComp').files[0];
    if (!file) return showError(new Error('Escolha o arquivo CSV primeiro.'));
    try { const r = await api('/api/composicoes/importar-csv', { method: 'POST', body: { conteudo: await file.text() } });
      showOk(`${r.importadas} composição(ões) importada(s).`); vComposicoes(); } catch (err) { showError(err); }
  };
}

async function vIndicadores() {
  const d = await api('/api/indicadores');
  const metasItens = can('financeiro', 'edit') ? (await api('/api/metas').catch(() => ({ itens: [] }))).itens : [];
  const emp = d.empresa || {};
  const semBase = '<span class="muted">sem base suficiente</span>';
  content(`<h2>Indicadores (BI)</h2>
  <div class="grade">
    <div class="cartao"><h3>Saldo em conta</h3><div class="valor">${brl(emp.saldoBancario ? emp.saldoBancario.dinheiroEmContaHoje ?? emp.saldoBancario.saldoBancario : 0)}</div>
      ${dadosLinhas([['Recebido', brl(emp.saldoBancario ? emp.saldoBancario.recebidoHistorico : 0)], ['A receber', brl(emp.saldoBancario ? emp.saldoBancario.aReceber : 0)]])}</div>
    <div class="cartao"><h3>Break-even mensal</h3><div class="valor">${emp.breakEven && emp.breakEven.mensal !== null ? brl(emp.breakEven.mensal) : '—'}</div>
      ${emp.breakEven && emp.breakEven.mensal !== null ? dadosLinhas([['Custos fixos mensais', brl(emp.breakEven.custoFixoMensal)], ['Custos variáveis', `${emp.breakEven.razaoVariavelPercentual}%`]]) : '<p class="muted">Sem base suficiente.</p>'}</div>
    <div class="cartao"><h3>Burn rate / runway</h3><div class="valor">${emp.burnRateMensal === null || emp.burnRateMensal === undefined ? '—' : brl(emp.burnRateMensal) + '/mês'}</div>
      ${emp.burnRateMensal === null || emp.burnRateMensal === undefined ? '<p class="muted">Sem base suficiente.</p>' : emp.runwaySemQueima ? '<p class="muted">Sem queima líquida nos últimos 90 dias.</p>' : dadosLinhas([['Runway com o saldo', `${emp.runwayMeses} mês(es)`]])}</div>
    <div class="cartao"><h3>Ticket médio</h3><div class="valor">${emp.ticketMedioPropostasAprovadas === null || emp.ticketMedioPropostasAprovadas === undefined ? '—' : brl(emp.ticketMedioPropostasAprovadas)}</div>
      <p class="valor-rotulo">Propostas aprovadas</p>${emp.ticketMedioObras ? dadosLinhas([['Ticket médio das obras', brl(emp.ticketMedioObras)]]) : ''}</div>
    <div class="cartao"><h3>Pós-venda / NPS</h3><div class="valor">${emp.posvenda && emp.posvenda.npsMedio !== null ? emp.posvenda.npsMedio : '—'}</div>
      ${emp.posvenda ? dadosGrade([['Chamados abertos', emp.posvenda.abertas], ['Vencidos', emp.posvenda.vencidas], ['Respostas de NPS', emp.posvenda.npsRespostas]]) : ''}</div>
    <div class="cartao"><h3>Turnover (12 meses)</h3><div class="valor">${emp.rh && emp.rh.turnover12MesesPercentual !== null ? emp.rh.turnover12MesesPercentual + '%' : '—'}</div>
      ${emp.rh ? dadosGrade([['Funcionários ativos', emp.rh.ativos], ['Desligamentos em 12 meses', emp.rh.desligados12Meses]]) : ''}</div>
    ${faturamentoHtml(d.faturamento || emp.faturamento)}
    ${emp.metas ? metasHtml(emp.metas) : ''}
  </div>
  ${can('financeiro', 'edit') ? `<form class="cartao" id="fmeta" style="margin-top:1rem"><h3>Meta mensal simples</h3>
    <div class="linha"><label>Mês<input name="mes" type="month" value="${esc(emp.metas ? emp.metas.mes : '')}" required></label>
    <label>Receita recebida (R$)<input name="receitaMeta" type="number" step="0.01" min="0"></label>
    <label>Margem (%)<input name="margemMeta" type="number" step="0.01"></label></div>
    <div class="linha"><label>Caixa/saldo (R$)<input name="caixaMeta" type="number" step="0.01"></label>
    <label>Obras ativas<input name="obrasMeta" type="number" min="0"></label></div>
    <button>Salvar meta do mês</button></form>
  ${metasItens.length ? `<div class="grade">${metasItens.map((m) => `<div class="cartao"><h3>Meta de ${esc(m.mes)}</h3>
    ${dadosGrade([['Receita', brl(m.receitaMeta)], ['Margem', `${esc(m.margemMeta || 0)}%`], ['Caixa', brl(m.caixaMeta)], ['Obras ativas', esc(m.obrasMeta || 0)]])}
    ${acoesRegistro('metas', m)}</div>`).join('')}</div>` : ''}` : ''}
  <div class="grade" style="margin-top:1rem">
    <div class="cartao"><h3>Propostas</h3><div class="valor">${d.propostas.taxaConversaoPercentual === null ? '—' : d.propostas.taxaConversaoPercentual + '%'}</div>
      <p class="valor-rotulo">Taxa de conversão</p>${dadosGrade([['Ganhas', `${d.propostas.ganhas}<small>${brl(d.propostas.valorGanho)}</small>`], ['Perdidas', `${d.propostas.perdidas}<small>${brl(d.propostas.valorPerdido)}</small>`], ['Pendentes', d.propostas.pendentes]])}</div>
    <div class="cartao"><h3>Cronograma</h3><div class="valor">${d.cronograma.etapasAtrasadas}</div>
      <p class="valor-rotulo">Etapas atrasadas</p>${dadosLinhas([['Atraso médio', `${esc(d.cronograma.atrasoMedioDias)} dia(s)`]])}</div>
    <div class="cartao ${d.contasVencidas.quantidade ? 'alerta' : ''}"><h3>Contas vencidas</h3><div class="valor">${brl(d.contasVencidas.valor)}</div>
      ${dadosLinhas([['Lançamentos vencidos', d.contasVencidas.quantidade]])}</div>
    <div class="cartao ${d.estoqueCritico ? 'alerta' : ''}"><h3>Estoque crítico</h3><div class="valor">${d.estoqueCritico}</div>
      <p class="valor-rotulo">Insumos no mínimo ou abaixo</p></div>
    <div class="cartao"><h3>Funil comercial</h3><div class="valor">${brl(d.crm.valorFunil)}</div>
      ${dadosGrade([['Oportunidades abertas', d.crm.oportunidadesAbertas], ['Follow-ups vencidos', d.crm.followUpsVencidos]])}</div>
    <div class="cartao"><h3>Contratos e pendências</h3><div class="valor">${d.contratosVencendo} / ${d.pendenciasAbertas}</div>
      ${dadosGrade([['Contratos vencendo em 30 dias', d.contratosVencendo], ['Pendências de qualidade', d.pendenciasAbertas]])}</div>
  </div>
  ${d.cicloCaixa ? `<div style="margin-top:1rem">${cicloCaixaHtml(d.cicloCaixa, true)}</div>` : ''}
  <h2>Margem e custo por obra</h2>
  ${detalhesHtml('Como ler', '<p class="texto-explicativo">Realizado usa só pago/recebido. Previsto inclui contas em aberto. Margem bruta desconta custo direto e impostos; líquida desconta tudo.</p>')}
  <div class="grade cartoes-mobile">${d.porObra.map((o) => `<div class="cartao">
    <div class="item-resumo"><h3>${esc(o.obraNome)}</h3>${o.obraStatus ? chipsHtml([{ texto: rotuloStatus(o.obraStatus) }]) : ''}</div>
    <div class="valor">${brl(o.resultadoRealizado)}</div><p class="valor-rotulo">Resultado realizado</p>
    ${dadosGrade([
      ['Progresso', `${o.progresso}%`],
      ['Recebido', `${brl(o.receitasPagas)}<small>Aberto ${brl(o.receitasAbertas)}</small>`],
      ['Pago', `${brl(o.despesasPagas)}<small>Aberto ${brl(o.despesasAbertas)}</small>`],
      ['Margem bruta realizada', o.margemBrutaRealizadaPercentual === null ? 'Sem base' : `${o.margemBrutaRealizadaPercentual}%`],
      ['Margem líquida realizada', o.margemLiquidaRealizadaPercentual === null ? 'Sem base' : `${o.margemLiquidaRealizadaPercentual}%`],
      ['Margem líquida prevista', o.margemLiquidaPercentual === null ? 'Sem base' : `${o.margemLiquidaPercentual}%`],
      ['Custo/m² realizado', o.custoM2 === null ? 'Informe a área' : brl(o.custoM2)],
    ])}</div>`).join('') || '<div class="vazio">Sem obras para analisar.</div>'}</div>
  <div class="tabela-desktop"><table><tr><th>Obra</th><th>Progresso</th><th>Recebido / a receber</th><th>Pago / a pagar</th><th>Resultado realizado</th><th>Margem bruta realizada</th><th>Margem líquida realizada</th><th>Margem líquida prevista</th><th>Custo/m² realizado</th></tr>
  ${d.porObra.map((o) => `<tr><td>${esc(o.obraNome)}<br><span class="muted">${esc(o.obraStatus || '')}</span></td><td>${o.progresso}%</td>
    <td>${brl(o.receitasPagas)}<br><span class="muted">aberto ${brl(o.receitasAbertas)}</span></td>
    <td>${brl(o.despesasPagas)}<br><span class="muted">aberto ${brl(o.despesasAbertas)}</span></td>
    <td><strong>${brl(o.resultadoRealizado)}</strong></td>
    <td>${o.margemBrutaRealizadaPercentual === null ? 'sem base' : o.margemBrutaRealizadaPercentual + '%'}</td>
    <td>${o.margemLiquidaRealizadaPercentual === null ? 'sem base' : o.margemLiquidaRealizadaPercentual + '%'}</td>
    <td>${o.margemLiquidaPercentual === null ? 'sem base' : o.margemLiquidaPercentual + '%'}</td>
    <td>${o.custoM2 === null ? 'informe a área da obra' : brl(o.custoM2)}</td></tr>`).join('')}</table></div>
  <h2>Receita histórica e margem acumuladas por cliente</h2>
  <div class="grade cartoes-mobile">${(emp.porCliente || []).map((c) => `<div class="cartao"><h3>${esc(c.clienteNome)}</h3>
    <div class="valor">${brl(c.margemAcumulada)}</div><p class="valor-rotulo">Margem acumulada histórica</p>
    ${dadosGrade([
      ['Recebido', brl(c.receitaRecebida)],
      ['Despesas das obras', brl(c.despesasObras)],
      ['Margem', c.margemPercentual === null ? 'Sem base' : `${c.margemPercentual}%`],
      ['Propostas aprovadas', `${c.propostasAprovadas}<small>${brl(c.valorAprovado)}</small>`],
    ])}</div>`).join('') || '<div class="vazio">Sem base suficiente ainda.</div>'}</div>
  <div class="tabela-desktop"><table><tr><th>Cliente</th><th>Recebido</th><th>Despesas das obras</th><th>Margem acumulada histórica</th><th>Margem %</th><th>Propostas aprovadas</th></tr>
  ${(emp.porCliente || []).map((c) => `<tr><td>${esc(c.clienteNome)}</td><td>${brl(c.receitaRecebida)}</td>
    <td>${brl(c.despesasObras)}</td><td><strong>${brl(c.margemAcumulada)}</strong></td>
    <td>${c.margemPercentual === null ? 'sem base' : c.margemPercentual + '%'}</td>
    <td>${c.propostasAprovadas} (${brl(c.valorAprovado)})</td></tr>`).join('') || '<tr><td colspan="6">Sem base suficiente ainda.</td></tr>'}</table></div>
  <h2>Lead time de fornecedores</h2>
  <div class="grade cartoes-mobile">${(d.fornecedoresDesempenho || []).map((f) => `<div class="cartao"><h3>${esc(f.nome)}</h3>
    ${dadosGrade([
      ['Entregas', `${f.entregues}/${f.compras}`],
      ['Lead time médio', f.leadTimeMedioDias === null ? 'Sem entrega registrada' : `${f.leadTimeMedioDias} dia(s)`],
      ['Atraso médio', f.atrasoMedioDias === null ? '—' : `${f.atrasoMedioDias} dia(s)`],
      ['No prazo', f.entregasNoPrazoPercentual === null ? '—' : `${f.entregasNoPrazoPercentual}%`],
    ])}</div>`).join('') || '<div class="vazio">Registre pedido, promessa e entrega em Compras.</div>'}</div>
  <div class="tabela-desktop"><table><tr><th>Fornecedor</th><th>Entregas</th><th>Lead time médio</th><th>Atraso médio</th><th>No prazo</th></tr>
  ${(d.fornecedoresDesempenho || []).map((f) => `<tr><td>${esc(f.nome)}</td><td>${f.entregues}/${f.compras}</td>
    <td>${f.leadTimeMedioDias === null ? 'sem entrega registrada' : f.leadTimeMedioDias + ' dia(s)'}</td>
    <td>${f.atrasoMedioDias === null ? '—' : f.atrasoMedioDias + ' dia(s)'}</td>
    <td>${f.entregasNoPrazoPercentual === null ? '—' : f.entregasNoPrazoPercentual + '%'}</td></tr>`).join('') || '<tr><td colspan="5">Registre pedido, promessa e entrega em Compras.</td></tr>'}</table></div>
  <p style="margin-top:1rem"><a class="btn" href="/api/indicadores/exportar.csv">Exportar indicadores (CSV)</a></p>`);
  const fmeta = document.getElementById('fmeta');
  if (fmeta) fmeta.onsubmit = async (e) => { e.preventDefault(); await api('/api/metas', { method: 'POST', body: formData(fmeta) }); showOk('Meta salva.'); vIndicadores(); };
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
    ${dadosLinhas([
      i.telefone ? ['Telefone', esc(i.telefone)] : null,
      i.email ? ['E-mail', esc(i.email)] : null,
      i.categoria ? ['Categoria', esc(i.categoria)] : (i.endereco ? ['Endereço', esc(i.endereco)] : null),
      i.documento ? ['Documento', esc(i.documento)] : null,
      i.desempenho ? ['Lead time médio', i.desempenho.leadTimeMedioDias === null ? 'Sem entrega registrada' : `${i.desempenho.leadTimeMedioDias} dia(s)`] : null,
      i.desempenho && i.desempenho.atrasoMedioDias !== null ? ['Atraso médio', `${i.desempenho.atrasoMedioDias} dia(s)`] : null,
      i.desempenho && i.desempenho.entregasNoPrazoPercentual !== null && i.desempenho.entregasNoPrazoPercentual !== undefined ? ['Entregas no prazo', `${i.desempenho.entregasNoPrazoPercentual}%`] : null,
    ])}${descricaoHtml(i.observacoes)}${acoesRegistro(tipo, i)}</div>`).join('')
    || '<div class="vazio"><span class="vazio-icone">▣</span>Nenhum cadastro ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api(`/api/${tipo}`, { method: 'POST', body: formData(f) }); vCadastro(tipo); };
}

async function vPosvenda() {
  await loadObras();
  const { itens } = await api('/api/assistencias');
  const hoje = new Date().toISOString().slice(0, 10);
  const nps = itens.filter((i) => i.nps !== '' && i.nps !== null && i.nps !== undefined);
  content(`<h2>Pós-venda, garantia e assistência técnica</h2>
  <section class="metricas"><div class="metrica"><span>Chamados abertos</span><strong>${itens.filter((i) => i.status !== 'concluida').length}</strong></div>
  <div class="metrica"><span>NPS médio</span><strong>${nps.length ? (nps.reduce((a, i) => a + Number(i.nps), 0) / nps.length).toFixed(1) : '—'}</strong>${nps.length ? `<small>${nps.length} resposta(s)</small>` : ''}</div></section>
  ${can('posvenda', 'edit') ? `<form class="cartao" id="f"><h3>Novo chamado</h3>
    <label>Chamado<input name="titulo" required placeholder="Ex.: vazamento no banheiro entregue"></label>
    <div class="linha"><label>Obra<select name="obraId"><option value="">Empresa (geral)</option>${obraOptions()}</select></label>
    <label>Cliente<input name="clienteNome"></label>
    <label>Tipo<select name="tipo"><option value="garantia">Garantia</option><option value="assistencia">Assistência técnica</option><option value="vistoria">Vistoria de entrega</option><option value="reclamacao">Reclamação</option></select></label></div>
    <div class="linha"><label>Responsável<input name="responsavel"></label>
    <label>Prazo/SLA<input name="prazo" type="date"></label>
    <label>SLA (horas)<input name="slaHoras" type="number" min="0"></label></div>
    <label>Descrição<textarea name="descricao" rows="2"></textarea></label>
    <button>Abrir chamado</button></form>` : ''}
  <div class="grade">${itens.map((i) => `<div class="cartao ${i.status !== 'concluida' && i.prazo && i.prazo < hoje ? 'alerta' : ''}">
    <h3>${esc(i.titulo)}</h3>
    ${dadosGrade([
      ['Obra', esc(i.obraId ? obraNome(i.obraId) : 'Empresa')],
      i.clienteNome ? ['Cliente', esc(i.clienteNome)] : null,
      ['Tipo', esc(rotuloStatus(i.tipo || '—'))],
      ['Responsável', esc(i.responsavel || '—')],
      ['Prazo', `${esc(i.prazo || '—')}${i.status !== 'concluida' && i.prazo && i.prazo < hoje ? '<small>Vencido</small>' : ''}`],
      i.slaHoras ? ['SLA', `${esc(i.slaHoras)}h`] : null,
    ])}
    ${descricaoHtml(i.descricao, 'Descrição')}
    <div class="chips"><span class="selo ${i.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(rotuloStatus(i.status))}</span>
    ${i.nps !== '' && i.nps !== null && i.nps !== undefined ? `<span class="selo aprovada">NPS ${esc(i.nps)}</span>` : ''}</div>
    ${can('posvenda', 'edit') && i.status !== 'concluida' ? `<form class="concluir-assistencia" data-id="${i.id}">
      <label>NPS após entrega (0 a 10, opcional)<input name="nps" type="number" min="0" max="10"></label>
      <button>Concluir chamado</button></form>` : ''}
    ${acoesRegistro('assistencias', i)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">★</span>Nenhum chamado de pós-venda ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/assistencias', { method: 'POST', body: formData(f) }); vPosvenda(); };
  document.querySelectorAll('form.concluir-assistencia').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/assistencias/${form.dataset.id}`, { method: 'PATCH', body: { ...formData(form), status: 'concluida' } }); vPosvenda(); };
  });
}

async function vRh() {
  await loadObras();
  const [{ itens }, presencas, rhDocs] = await Promise.all([
    api('/api/rh'), api('/api/presencas').catch(() => ({ itens: [] })), api('/api/rhDocumentos').catch(() => ({ itens: [] })),
  ]);
  const hojeRh = new Date().toISOString().slice(0, 10);
  const em30Rh = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  content(`<h2>RH / Controle de funcionários</h2>
  ${detalhesHtml('Como funciona', '<p class="texto-explicativo">A presença do dia vem do diário enviado pelo encarregado. Aqui o RH mantém a ficha e a avaliação da equipe.</p>')}
  ${can('rh', 'edit') ? `<form class="cartao" id="f"><h3>Novo funcionário (ficha)</h3>
    <label>Nome<input name="nome" required></label>
    <div class="linha"><label>Cargo/função<input name="cargo" placeholder="Pedreiro, ajudante…"></label>
    <label>Obra atual<select name="obraId"><option value="">—</option>${obraOptions()}</select></label></div>
    <div class="linha"><label>Telefone<input name="telefone"></label>
    <label>Admissão<input name="admissao" type="date"></label></div>
    <div class="linha"><label>Desligamento<input name="desligamento" type="date"></label>
    <label>Motivo do desligamento<input name="motivoDesligamento" placeholder="Pedido, término de obra…"></label></div>
    <div class="linha"><label>ASO vence em<input name="asoVencimento" type="date"></label>
    <label>Treinamento NR vence em<input name="nrVencimento" type="date"></label></div>
    <label>Avaliação<textarea name="avaliacao" rows="2" placeholder="Execução, entendimento das tarefas, pontualidade…"></textarea></label>
    <button>Salvar ficha</button></form>
  <form class="cartao" id="fpresenca"><h3>Registrar presença / falta</h3>
    <div class="linha"><label>Funcionário<input name="nome" required list="rhNomes">
      <datalist id="rhNomes">${itens.map((i) => `<option value="${esc(i.nome)}">`).join('')}</datalist></label>
    <label>Data<input name="data" type="date" value="${hojeRh}"></label>
    <label>Situação<select name="status"><option value="presente">Presente</option><option value="falta">Falta</option><option value="atestado">Atestado</option><option value="folga">Folga</option></select></label></div>
    <label>Obra<select name="obraId"><option value="">—</option>${obraOptions()}</select></label>
    <button>Salvar presença</button></form>
  <form class="cartao" id="frhdoc"><h3>Documento do funcionário (ASO, NR, contrato…)</h3>
    <div class="linha"><label>Funcionário<input name="nome" required list="rhNomes"></label>
    <label>Tipo<input name="tipo" required placeholder="ASO, NR-35, contrato…"></label>
    <label>Validade<input name="validade" type="date"></label></div>
    <button>Salvar documento</button></form>` : ''}
  ${rhDocs.itens.filter((d) => d.validade && d.validade <= em30Rh).length ? `<div class="cartao alerta"><h3>Documentos vencendo/vencidos</h3>
    ${dadosLinhas(rhDocs.itens.filter((d) => d.validade && d.validade <= em30Rh).map((d) => [`${d.nome} — ${d.tipo}`, esc(d.validade)]))}</div>` : ''}
  ${presencas.itens.length ? `<h2>Presenças recentes</h2><div class="grade">
    ${presencas.itens.slice(-12).reverse().map((x) => `<div class="cartao"><h3>${esc(x.nome)}</h3>
      ${dadosLinhas([['Data', esc(x.data)], x.obraId ? ['Obra', esc(obraNome(x.obraId))] : null])}
      <div class="chips"><span class="selo ${x.status === 'presente' ? 'aprovada' : x.status === 'falta' ? 'recusada' : 'pendente'}">${esc(rotuloStatus(x.status))}</span></div>${acoesRegistro('presencas', x)}</div>`).join('')}</div>` : ''}
  ${rhDocs.itens.length ? `<h2>Documentos da equipe</h2><div class="grade">
    ${rhDocs.itens.map((d) => `<div class="cartao"><h3>${esc(d.nome)} — ${esc(d.tipo)}</h3>
      ${dadosLinhas([d.validade ? ['Validade', esc(d.validade)] : null, d.status ? ['Status', esc(rotuloStatus(d.status))] : null])}
      ${descricaoHtml(d.observacoes)}${acoesRegistro('rhDocumentos', d)}</div>`).join('')}</div>` : ''}
  <h2>Fichas da equipe</h2>
  <div class="grade">${itens.map((i) => `<div class="cartao"><h3>${esc(i.nome)}</h3>
    ${dadosLinhas([
      ['Cargo', esc(i.cargo || '—')],
      ['Obra', esc(i.obraId ? obraNome(i.obraId) : 'Sem obra')],
      i.telefone ? ['Telefone', esc(i.telefone)] : null,
      i.admissao ? ['Admissão', esc(i.admissao)] : null,
      i.desligamento ? ['Desligamento', esc(i.desligamento)] : null,
      i.motivoDesligamento ? ['Motivo', esc(i.motivoDesligamento)] : null,
      i.asoVencimento ? ['ASO vence', esc(i.asoVencimento)] : null,
      i.nrVencimento ? ['NR vence', esc(i.nrVencimento)] : null,
    ])}
    ${i.avaliacao ? `<h4 class="subsecao">Avaliação</h4>${descricaoHtml(i.avaliacao, 'Avaliação completa')}` : ''}
    ${can('rh', 'edit') ? `<form class="avaliar" data-id="${i.id}"><label>Atualizar avaliação<textarea name="avaliacao" rows="2">${esc(i.avaliacao || '')}</textarea></label>
      <div class="linha"><label>Desligamento<input name="desligamento" type="date" value="${esc(i.desligamento || '')}"></label>
      <label>Motivo<input name="motivoDesligamento" value="${esc(i.motivoDesligamento || '')}"></label></div>
      <button class="secundario">Salvar ficha</button></form>` : ''}
    ${acoesRegistro('rh', i)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone">⚑</span>Nenhuma ficha ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/rh', { method: 'POST', body: formData(f) }); vRh(); };
  document.querySelectorAll('form.avaliar').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/rh/${form.dataset.id}`, { method: 'PATCH', body: formData(form) }); vRh(); };
  });
  const fpresenca = document.getElementById('fpresenca');
  if (fpresenca) fpresenca.onsubmit = async (e) => { e.preventDefault(); await api('/api/presencas', { method: 'POST', body: formData(fpresenca) }); vRh(); };
  const frhdoc = document.getElementById('frhdoc');
  if (frhdoc) frhdoc.onsubmit = async (e) => { e.preventDefault(); await api('/api/rhDocumentos', { method: 'POST', body: formData(frhdoc) }); vRh(); };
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
  ${detalhesHtml('Como funciona', '<p class="texto-explicativo">Cada um entra com seu e-mail e senha. Defina cargo, módulos e obras de cada funcionário.</p>')}
  <form class="cartao" id="fconvite"><h3>Convidar funcionário</h3>
    <label>Nome<input name="nome" required></label>
    <label>E-mail<input name="email" type="email" required></label>
    <label>Cargo<select name="cargo">${meta.roles.filter((r) => r !== 'dono').map((r) => `<option value="${r}" ${r === 'encarregado' ? 'selected' : ''}>${ROLE_LABELS[r]}</option>`).join('')}</select></label>
    <details><summary>Obras atribuídas</summary>${obraCheckboxes('convite', [])}</details>
    <button>Gerar link de convite</button><p class="muted" id="convite-link"></p></form>
  <form class="cartao" id="f"><h3>Criar login de funcionário</h3>
    <label>Nome<input name="nome" required></label>
    <div class="linha"><label>E-mail (login)<input name="email" type="email" required></label>
    <label>Senha inicial<input name="senha" type="text" required minlength="8" placeholder="mín. 8 caracteres"></label></div>
    <label>Cargo<select name="cargo" id="cargoSel">${meta.roles.map((r) => `<option value="${r}" ${r === 'encarregado' ? 'selected' : ''}>${ROLE_LABELS[r]}</option>`).join('')}</select></label>
    <details open><summary>Permissões por módulo</summary><div id="permsNovo">${permCheckboxes('novo', meta.rolePerms.encarregado)}</div></details>
    <details><summary>Obras atribuídas (encarregado/campo)</summary>${obraCheckboxes('novo', [])}</details>
    <button>Criar funcionário</button></form>
  <div class="grade">${itens.map((u) => `<div class="cartao"><h3>${esc(u.nome)}</h3>
    ${dadosLinhas([['E-mail', esc(u.email)], ['Cargo', esc(ROLE_LABELS[u.cargo] || u.cargo)]])}
    ${chipsHtml([{ texto: u.ativo ? 'Ativo' : 'Desativado', classe: u.ativo ? 'aprovada' : 'recusada' }])}
    <form class="editar-usuario" data-id="${u.id}">
      <label>Nome<input name="nome" value="${esc(u.nome)}" required></label>
      <label>E-mail (login)<input name="email" type="email" value="${esc(u.email)}" required></label>
      <label>Cargo<select name="cargo">${meta.roles.map((r) => `<option value="${r}" ${r === u.cargo ? 'selected' : ''}>${ROLE_LABELS[r]}</option>`).join('')}</select></label>
      <details><summary>Permissões</summary>${permCheckboxes(`u${u.id}`, u.permissoes)}</details>
      <details><summary>Obras atribuídas</summary>${obraCheckboxes(`u${u.id}`, u.obraIds || [])}</details>
      <label class="check"><input type="checkbox" name="ativo" ${u.ativo ? 'checked' : ''}> Acesso ativo</label>
      <label>Nova senha (opcional)<input name="senha" type="text" placeholder="deixe vazio para manter"></label>
      <button class="secundario">Salvar acessos</button>
    </form><button class="botao-texto reset-senha" data-id="${u.id}">Gerar link de nova senha</button><p class="muted reset-link"></p>
    ${me.cargo === 'dono' && u.id !== me.id ? `<button type="button" class="perigo excluir-usuario" data-id="${u.id}">Excluir login</button>` : ''}</div>`).join('')}</div>`);
  document.getElementById('fconvite').onsubmit = async (e) => {
    e.preventDefault(); const form = e.target; const d = formData(form);
    try {
      const r = await api('/api/convites', { method: 'POST', body: { ...d, obraIds: readObras(form, 'convite') } });
      document.getElementById('convite-link').textContent = r.link;
      if (navigator.clipboard) await navigator.clipboard.writeText(r.link).catch(() => {});
      showOk('Link de convite gerado.');
    } catch (err) { showError(err); }
  };
  document.querySelectorAll('.reset-senha').forEach((b) => {
    b.onclick = async () => {
      try {
        const r = await api(`/api/usuarios/${b.dataset.id}/reset-senha`, { method: 'POST', body: {} });
        b.parentElement.querySelector('.reset-link').textContent = r.link;
        if (navigator.clipboard) await navigator.clipboard.writeText(r.link).catch(() => {});
        showOk('Link de nova senha gerado.');
      } catch (err) { showError(err); }
    };
  });
  document.querySelectorAll('.excluir-usuario').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Excluir este login? A pessoa perde o acesso na hora.')) return;
      try { await api(`/api/usuarios/${b.dataset.id}`, { method: 'DELETE' }); showOk('Login excluído.'); vUsuarios(); }
      catch (err) { showError(err); }
    };
  });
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
      const body = { nome: d.nome, email: d.email, cargo: d.cargo, permissoes: readPerms(form, prefix), obraIds: readObras(form, prefix), ativo: !!form.querySelector('[name=ativo]').checked };
      if (d.senha) body.senha = d.senha;
      try { await api(`/api/usuarios/${form.dataset.id}`, { method: 'PATCH', body }); showOk('Acessos atualizados.'); vUsuarios(); }
      catch (err) { showError(err); }
    };
  });
}


async function vConta() {
  const d = await api('/api/conta');
  minhaEmpresa = d.empresa; produto = d.produto || produto;
  const a = d.empresa.assinatura || {};
  const estado = { teste: `Teste: ${a.diasRestantesTeste ?? ''} dias restantes`, ativa: 'Assinatura ativa', teste_expirado: 'Teste encerrado', inadimplente: 'Assinatura vencida', aguardando_pagamento: 'Aguardando pagamento' }[a.estado] || a.estado;
  const suporte = d.suporte.url ? `<a class="btn secundario" href="${esc(d.suporte.url)}" target="_blank" rel="noopener">Suporte</a>`
    : (d.suporte.email ? `<a class="btn secundario" href="mailto:${esc(d.suporte.email)}">Suporte</a>` : '<p class="muted">Suporte em configuração.</p>');
  content(`<div class="pagina-cabecalho"><p class="pagina-eyebrow">${esc(produto.nome)}</p><h2>Conta</h2></div>
    ${modoProduto() ? `<div class="cartao"><h3>${esc(d.empresa.nome)}</h3>${chipsHtml([{ texto: estado }])}
      <div class="valor">${brl(a.precoMensal)}<small>/mês</small></div>
      <div class="linha"><button id="assinar">Assinar</button>${suporte}</div>
      <p class="muted">Pagamento por Pix/cartão via suporte. Nenhum cartão é pedido aqui.</p></div>` : ''}
    <form class="cartao" id="fempresa"><h3>Empresa</h3>
      <label>Nome<input name="nome" value="${esc(d.empresa.nome)}" required></label>
      <label>CNPJ<input name="documento" value="${esc(d.empresa.documento || '')}"></label>
      <button>Salvar</button></form>
    <div class="cartao"><h3>Dados</h3><div class="linha">
      <a class="btn secundario" href="/api/conta/exportar.json">Exportar JSON</a>
      <a class="btn secundario" href="/api/conta/exportar.csv">Exportar CSV</a>
      <button class="secundario" id="backup">Criar backup</button></div>
      <label>Restaurar exportação JSON<input type="file" id="restaurar-arquivo" accept="application/json"></label>
      <button class="secundario" id="restaurar">Restaurar dados</button></div>
    ${modoProduto() ? `<div class="cartao"><h3>Legal</h3>${dadosLinhas([
      ['Termos', '<a href="/termos">Abrir</a>'],
      ['Privacidade', '<a href="/privacidade">Abrir</a>'],
      ['Versão', esc(d.versao)],
    ])}</div>
    <form class="cartao" id="fexcluir"><h3>Excluir empresa</h3>
      <p class="muted">Apaga empresa, usuários e arquivos. Exporte antes.</p>
      <label>Digite o nome exato<input name="confirmacao" required></label>
      <label>Sua senha<input name="senha" type="password" required></label>
      <button class="perigo">Excluir empresa</button></form>` : `<div class="cartao">${dadosLinhas([['Versão', esc(d.versao)]])}</div>`}`);
  const btnAssinar = document.getElementById('assinar');
  if (btnAssinar) btnAssinar.onclick = async () => {
    try { const r = await api('/api/conta/assinatura', { method: 'POST', body: { plano: 'mensal' } }); showOk(r.mensagem); }
    catch (e) { showError(e); }
  };
  document.getElementById('fempresa').onsubmit = async (e) => {
    e.preventDefault();
    try { const r = await api('/api/conta/empresa', { method: 'PATCH', body: formData(e.target) }); minhaEmpresa = r.empresa; showOk('Empresa salva.'); }
    catch (err) { showError(err); }
  };
  document.getElementById('backup').onclick = async () => {
    try { await api('/api/conta/backup', { method: 'POST', body: {} }); showOk('Backup criado.'); }
    catch (e) { showError(e); }
  };
  document.getElementById('restaurar').onclick = async () => {
    const arquivo = document.getElementById('restaurar-arquivo').files[0];
    if (!arquivo) return showError(new Error('Escolha o arquivo JSON exportado.'));
    if (!confirm('Restaurar substituirá os dados atuais desta empresa. Continuar?')) return;
    try {
      const exportacao = JSON.parse(await arquivo.text());
      await api('/api/conta/restaurar', { method: 'POST', body: { confirmacao: 'RESTAURAR', exportacao } });
      showOk('Dados restaurados.'); obrasCache = [];
    } catch (e) { showError(e); }
  };
  const fExcluir = document.getElementById('fexcluir');
  if (fExcluir) fExcluir.onsubmit = async (e) => {
    e.preventDefault();
    if (!confirm('Excluir a empresa e todos os dados?')) return;
    try {
      await api('/api/conta/empresa', { method: 'DELETE', body: formData(e.target) });
      me = null; minhaEmpresa = null; renderCadastro();
    } catch (err) { showError(err); }
  };
}

async function vAuditoria() {
  const { itens } = await api('/api/auditoria');
  content(`<h2>Auditoria</h2>
  <div class="grade cartoes-mobile">${itens.map((a) => `<div class="cartao"><h3>${esc(a.usuarioNome)}</h3>
    ${dadosLinhas([['Quando', esc(new Date(a.em).toLocaleString('pt-BR'))]])}
    <p class="descricao">${esc(a.detalhe)}</p></div>`).join('') || '<div class="vazio">Nenhum registro ainda.</div>'}</div>
  <div class="tabela-desktop"><table><tr><th>Quando</th><th>Quem</th><th>O quê</th></tr>
  ${itens.map((a) => `<tr><td>${esc(new Date(a.em).toLocaleString('pt-BR'))}</td><td>${esc(a.usuarioNome)}</td><td>${esc(a.detalhe)}</td></tr>`).join('')}</table></div>`);
}

(async function init() {
  const params = new URLSearchParams(location.search);
  try {
    const s = await api('/api/status');
    meta = s; produto = s.produto || produto; minhaEmpresa = s.empresa || null;
    document.title = modoProduto() ? `${produto.nome} — gestão de obras` : 'Sistema J4 — Projetos & Construções';
    if (modoProduto() && location.pathname === '/termos') return renderLegal('termos');
    if (modoProduto() && location.pathname === '/privacidade') return renderLegal('privacidade');
    if (params.get('redefinir')) return renderRedefinir(params.get('redefinir'));
    if (params.get('convite')) return renderConvite(params.get('convite'));
    if (s.user) { me = s.user; return renderApp(); }
    if (modoProduto() && params.get('cadastro')) return renderCadastro();
    if (s.needsSetup && !params.get('login')) return renderSetup();
    renderLogin();
  } catch (e) {
    app.innerHTML = `<p class="carregando">Não consegui carregar. ${esc(e.message)}</p>`;
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
