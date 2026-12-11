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


/* Icones vetoriais inline, traco fino e espessura uniforme (estilo Lucide). */
const ICON_PATHS = {
  painel: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  obras: '<path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/>',
  financeiro: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/><path d="M7 15h4"/>',
  diario: '<path d="M6 3h12a2 2 0 0 1 2 2v16l-4-3-4 3-4-3-4 3V5a2 2 0 0 1 2-2Z"/><path d="M8 8h8"/><path d="M8 12h5"/>',
  comercial: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  propostas: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/>',
  clientes: '<circle cx="9" cy="8" r="3.5"/><path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><path d="M16 5.5a3.5 3.5 0 0 1 0 5.6"/><path d="M17.5 15.3c1.7.7 2.7 2.3 3 4.7"/>',
  contratos: '<path d="M6 3h9l4 4v14H6Z"/><path d="M15 3v4h4"/><path d="m9 16 2 2 4-4"/>',
  posvenda: '<path d="M12 3l2.5 5.3 5.5.7-4 4 1 5.7L12 16l-5 2.7 1-5.7-4-4 5.5-.7Z"/>',
  compras: '<circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 3h2l2.4 12.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.2L20 7H6"/>',
  cotacoes: '<path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-2.5 6a3.8 3.8 0 0 0 5 0Z"/><path d="m19 7-2.5 6a3.8 3.8 0 0 0 5 0Z"/><path d="M8 21h8"/>',
  estoque: '<path d="M4 8 12 4l8 4v8l-8 4-8-4Z"/><path d="m4 8 8 4 8-4"/><path d="M12 12v8"/>',
  fornecedores: '<path d="M4 21V10l5 3v-3l5 3V6h6v15"/><path d="M3 21h18"/><path d="M8 17h2"/><path d="M14 17h2"/>',
  cronograma: '<path d="M4 5h10"/><path d="M4 12h16"/><path d="M4 19h7"/><circle cx="17" cy="5" r="2"/><circle cx="14" cy="19" r="2"/>',
  qualidade: '<path d="M12 3 5 5.5V11c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10V5.5Z"/><path d="m9 11.5 2 2 4-4"/>',
  tarefas: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="m8 12 2.5 2.5L16 9"/>',
  medicoes: '<path d="M4 20 20 4"/><path d="m7 17 2 2"/><path d="m11 13 2 2"/><path d="m15 9 2 2"/><path d="M4 4h6"/><path d="M4 4v6"/>',
  documentos: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  composicoes: '<path d="M5 4h14"/><path d="M5 12h14"/><path d="M5 20h14"/><circle cx="9" cy="4" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="20" r="1.6"/>',
  orcamento: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M15 9.2c-.7-.8-1.7-1.2-3-1.2-1.9 0-3.2 1-3.2 2.4 0 3.3 6.5 1.7 6.5 4.3 0 1.4-1.4 2.3-3.3 2.3-1.4 0-2.5-.5-3.2-1.4"/>',
  indicadores: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-8"/><path d="M22 20H2"/>',
  rh: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2"/>',
  usuarios: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4"/>',
  auditoria: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  conta: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
  fechar: '<path d="m6 6 12 12"/><path d="M18 6 6 18"/>',
  voltar: '<path d="m14 6-6 6 6 6"/>',
  avancar: '<path d="m10 6 6 6-6 6"/>',
  sair: '<path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m4.9 19.1 1.4-1.4"/><path d="m17.7 6.3 1.4-1.4"/>',
  lua: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
  abas: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18"/><path d="M7 5v4"/><path d="M13 5v4"/>',
  mais: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  adicionar: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  vazio: '<path d="M4 13h5l2 3h2l2-3h5"/><path d="M5 5h14l1 8v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5Z"/>',
  editar: '<path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4Z"/>',
  excluir: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/><path d="M10 11v6"/><path d="M14 11v6"/>',
};
const MODULE_ICON_NAMES = { conta:'conta', dashboard:'painel', crm:'comercial', propostas:'propostas', obras:'obras', cronograma:'cronograma', diario:'diario', qualidade:'qualidade', compras:'compras', cotacoes:'cotacoes', estoque:'estoque', tarefas:'tarefas', medicoes:'medicoes', documentos:'documentos', contratos:'contratos', composicoes:'composicoes', orcamento:'orcamento', financeiro:'financeiro', indicadores:'indicadores', clientes:'clientes', fornecedores:'fornecedores', posvenda:'posvenda', rh:'rh', usuarios:'usuarios', auditoria:'auditoria' };
const icon = (nome, classe = '') => `<svg class="icone-svg ${classe}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[nome] || ICON_PATHS.painel}</svg>`;
const moduleIcon = (m) => icon(MODULE_ICON_NAMES[m] || 'painel');

/* Tema claro padrao, escuro opcional e persistente. */
const aplicarTema = (tema) => {
  const escolhido = tema === 'escuro' ? 'escuro' : 'claro';
  document.documentElement.dataset.theme = escolhido;
  try { localStorage.setItem('j4-tema', escolhido); } catch { /* armazenamento indisponivel */ }
  const metaTema = document.querySelector('meta[name="theme-color"]');
  if (metaTema) metaTema.setAttribute('content', escolhido === 'escuro' ? '#10141b' : '#f4f5f7');
  document.querySelectorAll('[data-tema-alternar]').forEach((b) => {
    b.innerHTML = icon(escolhido === 'escuro' ? 'sol' : 'lua');
    b.setAttribute('aria-label', escolhido === 'escuro' ? 'Ativar modo claro' : 'Ativar modo escuro');
  });
};
try { aplicarTema(localStorage.getItem('j4-tema') || 'claro'); } catch { aplicarTema('claro'); }

/* Avisos discretos, sem interromper o trabalho. */
function toast(texto, tipo = 'ok', acao = null) {
  let caixa = document.getElementById('toasts');
  if (!caixa) { caixa = document.createElement('div'); caixa.id = 'toasts'; caixa.setAttribute('aria-live', 'polite'); document.body.appendChild(caixa); }
  const item = document.createElement('div');
  item.className = `toast ${tipo}`;
  const span = document.createElement('span'); span.textContent = texto; item.appendChild(span);
  if (acao && acao.rotulo && acao.executar) {
    const botao = document.createElement('button'); botao.type = 'button'; botao.className = 'toast-acao'; botao.textContent = acao.rotulo;
    botao.onclick = async () => { botao.disabled = true; try { await acao.executar(); item.remove(); } catch (err) { showError(err); } };
    item.appendChild(botao);
  }
  caixa.appendChild(item);
  requestAnimationFrame(() => item.classList.add('visivel'));
  setTimeout(() => { item.classList.remove('visivel'); setTimeout(() => item.remove(), 220); }, acao ? 9000 : tipo === 'erro' ? 5200 : 3400);
}
let sincronizando = 0;
let ultimoBotaoAcao = null;
function atualizarConexao() {
  document.querySelectorAll('[data-conexao]').forEach((el) => {
    const offline = !navigator.onLine;
    el.hidden = !offline && sincronizando === 0;
    el.textContent = offline ? 'Sem conexão' : 'Sincronizando';
    el.classList.toggle('offline', offline);
  });
}
window.addEventListener('online', atualizarConexao);
window.addEventListener('offline', atualizarConexao);
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ultimoBotaoAcao = b; }, true);

const MODULE_LABELS = { conta: 'Conta', dashboard: 'Painel', crm: 'Comercial', propostas: 'Propostas', obras: 'Obras', cronograma: 'Cronograma', diario: 'Diário', qualidade: 'Qualidade', compras: 'Compras', cotacoes: 'Cotações', estoque: 'Estoque', tarefas: 'Tarefas', medicoes: 'Medições', documentos: 'Documentos', contratos: 'Contratos', composicoes: 'Composições', orcamento: 'Orçamento', financeiro: 'Financeiro', indicadores: 'Indicadores', clientes: 'Clientes', fornecedores: 'Fornecedores', posvenda: 'Pós-venda', rh: 'Equipe', usuarios: 'Acessos', auditoria: 'Auditoria' };
const ROLE_LABELS = { dono: 'Diretoria', comercial: 'Comercial', orcamentista: 'Orçamentista', engenheiro: 'Engenheiro', encarregado: 'Encarregado de obra', financeiro: 'Financeiro', administrativo: 'Administrativo', compras: 'Compras', rh: 'RH', campo: 'Equipe de campo' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const can = (m, level = 'view') => {
  if (!me) return false;
  if (me.cargo === 'dono') return true;
  const matriz = (meta.rolePerms[me.cargo] || {})[m] || {};
  const pessoal = me.permissoesPersonalizadas ? (me.permissoes || {})[m] : null;
  if (pessoal) return !!pessoal[level];
  if (me.permissoes && me.permissoes[m] && !('create' in me.permissoes[m])) {
    const legado = me.permissoes[m];
    if (level === 'view') return !!(legado.view || legado.edit);
    if (['create', 'edit', 'delete'].includes(level)) return !!legado.edit && (level !== 'delete' || !!matriz.delete);
    return !!matriz[level] && !!(legado.view || legado.edit);
  }
  return !!matriz[level];
};
const fmtData = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v || ''); };
/* Período sem "a" solto: duas datas, uma só, ou "Sem datas" quando não há nenhuma. */
const periodoTexto = (inicio, fim) => { const a = fmtData(inicio || ''); const b = fmtData(fim || ''); if (a && b) return `${a} a ${b}`; return a || b || 'Sem datas'; };
const fmtNumero = (v, casas = 2) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

async function api(path, opts = {}) {
  const metodo = opts.method || 'GET';
  const botao = metodo !== 'GET' ? ultimoBotaoAcao : null;
  if (metodo !== 'GET') { sincronizando += 1; atualizarConexao(); }
  if (botao && botao.isConnected) { botao.disabled = true; botao.classList.add('processando'); botao.setAttribute('aria-busy', 'true'); }
  try {
    const resp = await fetch(path, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: opts.body ? JSON.stringify(metodo === 'POST' && typeof opts.body === 'object' && !opts.body.idempotencyKey ? { ...opts.body, idempotencyKey: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}` } : opts.body) : undefined,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.erro || 'Não foi possível concluir a operação. Verifique os dados e tente novamente.');
    return data;
  } finally {
    if (metodo !== 'GET') { sincronizando = Math.max(0, sincronizando - 1); atualizarConexao(); }
    if (botao && botao.isConnected) { botao.disabled = false; botao.classList.remove('processando'); botao.removeAttribute('aria-busy'); }
  }
}
function formData(form) {
  const out = {};
  for (const [k, v] of new FormData(form).entries()) out[k] = v;
  return out;
}
function showError(e) {
  const mensagem = (e && e.message) || 'Não foi possível concluir a operação.';
  const el = document.getElementById('msg');
  if (el && !document.querySelector('.layout')) { el.className = 'erro'; el.textContent = mensagem; }
  toast(mensagem, 'erro');
}
function showOk(texto) {
  const el = document.getElementById('msg');
  if (el && !document.querySelector('.layout')) { el.className = 'aviso'; el.textContent = texto; }
  toast(texto, 'ok');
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
const podeEditarOrcamento = () => can('orcamento', 'edit') || can('orcamento', 'create');
const linhaOrcamentoObra = (o, recarregar = 'obras') => {
  if (!o || o.orcamento === undefined || o.orcamento === null) return '';
  const valor = Number(o.orcamento || 0);
  const conteudo = podeEditarOrcamento()
    ? `<button type="button" class="orcamento-valor-botao" data-editar-orcamento-obra="${esc(o.id)}" data-valor-orcamento="${valor}" data-recarregar-orcamento="${recarregar}" aria-label="Editar orçamento de ${esc(o.nome)}"><strong>${brl(valor)}</strong><small>Editar</small></button>`
    : `<strong>${brl(valor)}</strong>`;
  return `<dl class="dados-lista"><div class="dados-linha"><dt>Orçamento</dt><dd>${conteudo}</dd></div></dl>`;
};
function ligarEdicaoOrcamentoObra() {
  document.querySelectorAll('[data-editar-orcamento-obra]').forEach((botao) => {
    botao.onclick = () => {
      const dd = botao.closest('dd');
      if (!dd || dd.querySelector('.orcamento-edicao')) return;
      const valorAtual = Number(botao.dataset.valorOrcamento || 0);
      dd.innerHTML = `<form class="orcamento-edicao">
        <label class="campo-oculto-rotulo">Novo orçamento (R$)<input name="valor" type="number" step="0.01" min="0" inputmode="decimal" required value="${valorAtual.toFixed(2)}"></label>
        <button type="submit">Salvar</button>
        <button type="button" class="secundario" data-cancelar-orcamento>Cancelar</button>
      </form>`;
      const form = dd.querySelector('form');
      const input = form.querySelector('input');
      input.focus(); input.select();
      form.querySelector('[data-cancelar-orcamento]').onclick = () => {
        if (botao.dataset.recarregarOrcamento === 'detalhe') vObraDetalhe(); else vObras();
      };
      form.onsubmit = async (e) => {
        e.preventDefault();
        const salvar = form.querySelector('button[type="submit"]');
        salvar.disabled = true;
        try {
          const r = await api(`/api/orcamentos/${botao.dataset.editarOrcamentoObra}/valor-geral`, {
            method: 'POST', body: { valor: Number(input.value), motivo: 'Alteração do valor geral do orçamento.' },
          });
          showOk(r.versao.status === 'vigente' ? 'Orçamento atualizado.' : 'Orçamento salvo como rascunho para aprovação.');
          if (botao.dataset.recarregarOrcamento === 'detalhe') vObraDetalhe(); else vObras();
        } catch (err) { salvar.disabled = false; showError(err); }
      };
    };
  });
}
const detalhesHtml = (titulo, conteudo, classe = '') => (conteudo
  ? `<details class="detalhes-bloco ${esc(classe)}"><summary><span>${esc(titulo)}</span><span class="chevron" aria-hidden="true">${icon('avancar')}</span></summary><div class="detalhes-conteudo">${conteudo}</div></details>`
  : '');
const chipsHtml = (chips) => {
  const validos = (chips || []).filter(Boolean);
  return validos.length ? `<div class="chips">${validos.map((c) => `<span class="selo ${esc(c.classe || '')}">${esc(c.texto)}</span>`).join('')}</div>` : '';
};
/* Texto longo nunca abre como bloco corrido: resumo curto, destaques
   (valores e datas), lista curta de pontos e o texto completo apenas
   atrás de toque. Datas ISO dentro do texto viram dd/mm/aaaa. */
const datasIsoParaBr = (texto) => String(texto).replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
const segmentosTexto = (valor) => String(valor)
  .split(/\n+/)
  .flatMap((linha) => linha.split(/;\s+/))
  .flatMap((parte) => parte.split(/\.\s+/))
  .map((parte) => parte.trim().replace(/[.;]+$/, '').trim())
  .filter((parte) => parte.length > 2);
const truncarTexto = (texto, limite) => {
  const valor = String(texto).trim();
  if (valor.length <= limite) return valor;
  const corte = valor.slice(0, limite);
  const espaco = corte.lastIndexOf(' ');
  return `${(espaco > limite * 0.6 ? corte.slice(0, espaco) : corte).trim()}…`;
};
const rotuloTextoCompleto = (rotulo) => ({
  'Observações': 'Ver observação completa',
  'Descrição': 'Ver descrição completa',
  'Detalhes': 'Ver detalhes completos',
  'Avaliação completa': 'Ver avaliação completa',
  'Concluído hoje': 'Ver registro completo',
  'Detalhe': 'Ver detalhe completo',
}[rotulo] || 'Ver texto completo');
const descricaoHtml = (texto, rotulo = 'Observações') => {
  const valor = String(texto || '').trim();
  if (!valor) return '';
  const segmentos = segmentosTexto(valor);
  if (valor.length <= 150 && segmentos.length <= 2) {
    return `<p class="descricao">${esc(datasIsoParaBr(valor))}</p>`;
  }
  if (valor.length <= 150) {
    return `<ul class="lista-pontos">${segmentos.map((s) => `<li>${esc(datasIsoParaBr(s))}</li>`).join('')}</ul>`;
  }
  const resumo = truncarTexto(datasIsoParaBr(segmentos[0] || valor), 150);
  const pontos = segmentos.slice(1, 4).map((s) => truncarTexto(datasIsoParaBr(s), 170));
  const valores = [...new Set(valor.match(/R\$\s?[\d.]+,\d{2}/g) || [])].slice(0, 6);
  const datas = [...new Set((valor.match(/\b\d{4}-\d{2}-\d{2}\b/g) || []).map((d) => fmtData(d))
    .concat(valor.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) || []))].slice(0, 4);
  const destaques = [
    ...valores.map((v) => `<span class="selo destaque-valor">${esc(v.replace(/\s+/g, ' '))}</span>`),
    ...datas.map((d) => `<span class="selo destaque-data">${esc(d)}</span>`),
  ].join('');
  const paragrafos = valor.split(/\n+/).map((linha) => {
    const frases = segmentosTexto(linha);
    const grupos = [];
    for (let i = 0; i < frases.length; i += 2) grupos.push(frases.slice(i, i + 2).join('. '));
    return (grupos.length ? grupos : [linha.trim()])
      .map((g) => `<p class="descricao">${esc(datasIsoParaBr(g))}${/[.!?]$/.test(g.trim()) ? '' : '.'}</p>`).join('');
  }).join('');
  return `<section class="texto-escaneavel" aria-label="${esc(rotulo)}">
    <h4 class="subsecao">${esc(rotulo)}</h4>
    <p class="descricao resumo-texto">${esc(resumo)}</p>
    ${destaques ? `<div class="chips chips-destaques">${destaques}</div>` : ''}
    ${pontos.length ? `<ul class="lista-pontos">${pontos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    ${detalhesHtml(rotuloTextoCompleto(rotulo), paragrafos)}
  </section>`;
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
        <button type="button" class="grafico-barra receita" style="height:${Math.max(2, Math.round((m.receitas / max) * 100))}%" title="Entradas ${brl(m.receitas)}" data-grafico-financeiro="receita:${esc(m.mes)}" aria-label="Entradas de ${esc(mesLabel(m.mes))}"></button>
        <button type="button" class="grafico-barra despesa" style="height:${Math.max(2, Math.round((m.despesas / max) * 100))}%" title="Saídas ${brl(m.despesas)}" data-grafico-financeiro="despesa:${esc(m.mes)}" aria-label="Saídas de ${esc(mesLabel(m.mes))}"></button>
      </div><span>${mesLabel(m.mes)}</span>
      <small>${brl(m.receitas - m.despesas)}</small></div>`).join('')}</div>
    <p class="muted"><span class="legenda receita"></span>Entradas pagas &nbsp; <span class="legenda despesa"></span>Saídas pagas</p></div>`;
}
function barrasValores(titulo, itens, vazio) {
  if (!itens || !itens.length) return `<div class="cartao"><h3>${titulo}</h3><p class="muted">${vazio}</p></div>`;
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return `<div class="cartao"><h3>${titulo}</h3>${itens.map((i) => `
    <button type="button" class="barra-acionavel" data-grafico-categoria="${esc(i.rotulo)}"><span class="barra-linha"><span>${esc(i.rotulo)}</span><strong>${brl(i.valor)}</strong></span>
    <span class="barra ${i.classe || ''}"><span style="width:${Math.max(2, Math.round((i.valor / max) * 100))}%"></span></span></button>`).join('')}</div>`;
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
  return `<div class="cartao"><h3>Metas de ${esc(mesLabel(m.mes))}</h3>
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
      c.tendencia ? ['Tendência em 90 dias', `${fmtDias(c.tendencia.cicloAnteriorDias)} a ${fmtDias(c.tendencia.cicloRecenteDias)}`] : null,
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
    <p class="auth-intro">Período de teste de ${produto.testeDias} dias. Sem necessidade de cartão.</p><div id="msg"></div>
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

/* ---------- Estrutura principal e abas de sessão ---------- */
const MENU_GROUPS = [
  { titulo: 'Obra', modulos: ['obras', 'cronograma', 'diario', 'qualidade', 'tarefas', 'medicoes', 'documentos'] },
  { titulo: 'Comercial', modulos: ['crm', 'propostas', 'clientes', 'contratos', 'posvenda'] },
  { titulo: 'Suprimentos', modulos: ['compras', 'cotacoes', 'estoque', 'fornecedores'] },
  { titulo: 'Financeiro', modulos: ['financeiro', 'orcamento', 'composicoes', 'indicadores'] },
  { titulo: 'Gestão', modulos: ['rh', 'usuarios', 'auditoria', 'conta'] },
];
const SHORTCUT_PRIORITY = ['dashboard', 'obras', 'financeiro', 'diario', 'compras', 'propostas', 'tarefas', 'cronograma', 'crm', 'estoque'];
const SHORT_LABELS = { dashboard: 'Painel', obras: 'Obras', diario: 'Diário', compras: 'Compras', financeiro: 'Financeiro', propostas: 'Propostas', tarefas: 'Tarefas', cronograma: 'Cronograma', crm: 'Comercial', estoque: 'Estoque' };
const FIN_TITULOS = { menu: 'Financeiro', receber: 'Financeiro · Contas a receber', pagar: 'Financeiro · Contas a pagar', lancamentos: 'Financeiro · Lançamentos', fluxo: 'Financeiro · Fluxo de caixa', obras: 'Financeiro · Por obra', dre: 'Financeiro · DRE', bancos: 'Financeiro · Contas e conciliação', diarias: 'Financeiro · Diárias quinzenais', novo: 'Financeiro · Novo lançamento' };

let abas = [];
let abaAtivaId = null;
let historicoAbas = [];
let shellUsuarioChave = null;
let abaCarregandoId = null;
let abaRenderizandoId = null;
let buscaCache = { em: 0, itens: [] };

const modulosPermitidos = () => [...meta.modules.filter((m) => can(m)), ...(me && me.cargo === 'dono' ? ['conta'] : [])];
const chaveAbas = () => `j4-abas:${meta.appMode}:${minhaEmpresa ? minhaEmpresa.id : ''}:${me ? me.id : ''}`;
const abaAtiva = () => abas.find((a) => a.id === abaAtivaId) || null;
const skeletonHtml = () => `<div class="skeleton-pagina" aria-label="Carregando conteúdo"><div class="skeleton skeleton-titulo"></div><div class="skeleton-grade"><div class="skeleton skeleton-cartao"></div><div class="skeleton skeleton-cartao"></div></div><div class="skeleton skeleton-lista"></div><div class="skeleton skeleton-lista curta"></div></div>`;

function persistirAbas() {
  if (!me) return;
  try {
    const dados = abas.map(({ pane, item, rendered, ...resto }) => resto);
    localStorage.setItem(chaveAbas(), JSON.stringify({ abas: dados, ativa: abaAtivaId, historico: historicoAbas.slice(-30) }));
  } catch { /* armazenamento indisponivel */ }
}
function abaPermitida(aba) {
  const permitidos = modulosPermitidos();
  if (aba.tipo === 'setor') return permitidos.includes(aba.view);
  if (aba.tipo === 'obra') return permitidos.includes('obras');
  if (aba.tipo === 'financeiro') return permitidos.includes('financeiro');
  if (aba.tipo === 'editor') {
    const cfg = editConfig()[aba.params.colecao];
    return !!cfg && can(cfg.modulo, 'edit');
  }
  if (aba.tipo === 'detalhe') {
    const cfg = editConfig()[aba.params.colecao];
    return !!cfg && can(cfg.modulo);
  }
  return false;
}
function restaurarAbas() {
  abas = []; abaAtivaId = null; historicoAbas = [];
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveAbas()) || 'null');
    if (salvo && Array.isArray(salvo.abas)) {
      abas = salvo.abas.filter((a) => a && a.id && a.chave && abaPermitida(a)).map((a) => ({ ...a, pane: null, rendered: false, drafts: a.drafts || {}, scroll: a.scroll || 0 }));
      abaAtivaId = abas.some((a) => a.id === salvo.ativa) ? salvo.ativa : (abas[0] && abas[0].id);
      historicoAbas = Array.isArray(salvo.historico) ? salvo.historico.filter((id) => abas.some((a) => a.id === id)) : [];
    }
  } catch { abas = []; }
  if (!abas.length) {
    const inicial = modulosPermitidos().includes('dashboard') ? 'dashboard' : modulosPermitidos()[0];
    if (inicial) criarAba({ chave: `setor:${inicial}`, tipo: 'setor', view: inicial, titulo: MODULE_LABELS[inicial] || inicial, params: {} }, false);
  }
}
function criarAba(def, ativar = true) {
  const existente = abas.find((a) => a.chave === def.chave);
  if (existente) {
    if (def.titulo) existente.titulo = def.titulo;
    if (def.item) existente.item = def.item;
    if (def.params && JSON.stringify(def.params) !== JSON.stringify(existente.params || {})) { existente.params = def.params; existente.rendered = false; }
    /* Reabrir Editar sempre recarrega os valores atuais do servidor: sem
     * isso, uma aba de editor já renderizada exibia o formulário antigo. */
    if (existente.tipo === 'editor') existente.rendered = false;
    if (ativar) ativarAba(existente.id);
    return existente;
  }
  const aba = { id: `aba-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, pane: null, rendered: false, drafts: {}, scroll: 0, ...def };
  abas.push(aba);
  persistirAbas();
  if (ativar) ativarAba(aba.id);
  else abaAtivaId = aba.id;
  return aba;
}
function abrirSetor(modulo, params = {}, titulo = '') {
  if (!modulosPermitidos().includes(modulo)) return;
  if (modulo === 'financeiro' && !params.tela) return abrirFinanceiro('menu', null, '', params);
  const sufixo = params && Object.keys(params).length ? `:${JSON.stringify(params)}` : '';
  return criarAba({ chave: `setor:${modulo}${sufixo}`, tipo: 'setor', view: modulo, titulo: titulo || MODULE_LABELS[modulo] || modulo, params });
}
function abrirRegistroDetalhe(colecao, item) {
  const cfg = editConfig()[colecao];
  if (!cfg || !item || !can(cfg.modulo)) return null;
  registrosEditaveis.set(`${colecao}:${item.id}`, item);
  const nome = item.nome || item.titulo || item.item || item.descricao || cfg.titulo;
  return criarAba({ chave: `detalhe:${colecao}:${item.id}`, tipo: 'detalhe', view: cfg.modulo, titulo: `${cfg.titulo} · ${String(nome).slice(0, 42)}`, params: { colecao, itemId: item.id, obraId: item.obraId || null }, item });
}
function abrirFinanceiro(tela = 'menu', lancamentoId = null, tituloLancamento = '', filtro = {}) {
  if (!can('financeiro')) return;
  if (tela === 'lancamento' && lancamentoId) {
    return criarAba({ chave: `financeiro:lancamento:${lancamentoId}`, tipo: 'financeiro', view: 'financeiro',
      titulo: `Lançamento · ${String(tituloLancamento || 'Detalhe').slice(0, 42)}`,
      params: { tela, lancamentoId, voltarPara: financeiroVoltarPara || 'lancamentos' } });
  }
  const sufixoFiltro = filtro && Object.keys(filtro).length ? `:${JSON.stringify(filtro)}` : '';
  return criarAba({ chave: `financeiro:${tela}${sufixoFiltro}`, tipo: 'financeiro', view: 'financeiro', titulo: filtro.titulo || FIN_TITULOS[tela] || 'Financeiro', params: { tela, filtro } });
}
function abrirObra(id, titulo) {
  if (!can('obras') || !id) return;
  const obra = obrasCache.find((o) => o.id === id);
  return criarAba({ chave: `obra:${id}`, tipo: 'obra', view: 'obra-detalhe', titulo: `Obra · ${String(titulo || (obra && obra.nome) || 'Detalhe').slice(0, 42)}`, params: { obraId: id } });
}
function sincronizarGlobais(aba) {
  view = aba.view;
  if (aba.tipo === 'obra') obraDetalheId = aba.params.obraId;
  if (aba.tipo === 'financeiro') {
    financeiroTela = aba.params.tela || 'menu';
    financeiroLancamentoId = aba.params.lancamentoId || null;
    financeiroVoltarPara = aba.params.voltarPara || 'lancamentos';
  }
  if (aba.tipo === 'editor') view = aba.view || view;
}
function atualizarShell() {
  const ativa = abaAtiva();
  if (!ativa) return;
  sincronizarGlobais(ativa);
  document.querySelectorAll('button[data-view]').forEach((b) => {
    const moduloAtivo = ativa.tipo === 'financeiro' ? 'financeiro' : ativa.view;
    b.classList.toggle('ativo', b.dataset.view === moduloAtivo);
    if (b.dataset.view === moduloAtivo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const titulo = document.getElementById('titulo-atual');
  if (titulo) titulo.textContent = ativa.titulo;
  const barra = document.getElementById('barra-abas');
  if (barra) {
    barra.innerHTML = abas.map((a) => `<div class="aba ${a.id === abaAtivaId ? 'ativa' : ''}" role="tab" aria-selected="${a.id === abaAtivaId}">
      <button type="button" class="aba-titulo" data-aba="${esc(a.id)}" title="${esc(a.titulo)}">${icon(a.tipo === 'financeiro' ? 'financeiro' : a.tipo === 'obra' ? 'obras' : a.tipo === 'editor' ? 'editar' : (MODULE_ICON_NAMES[a.view] || 'painel'))}<span>${esc(a.titulo)}</span></button>
      <button type="button" class="aba-fechar" data-fechar-aba="${esc(a.id)}" aria-label="Fechar aba ${esc(a.titulo)}">${icon('fechar')}</button></div>`).join('')
      + `<button type="button" class="abas-todas" id="abas-todas" aria-label="Ver todas as abas abertas">${icon('abas')}</button>`;
    barra.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => ativarAba(b.dataset.aba); });
    barra.querySelectorAll('[data-fechar-aba]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); fecharAba(b.dataset.fecharAba); }; });
    const todas = document.getElementById('abas-todas');
    if (todas) todas.onclick = abrirListaAbas;
    const ativaEl = barra.querySelector('.aba.ativa');
    if (ativaEl) ativaEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  atualizarConexao();
}
function montarPane(aba) {
  if (!aba.pane) {
    aba.pane = document.createElement('section');
    aba.pane.className = 'tab-pane';
    aba.pane.dataset.abaId = aba.id;
    aba.pane.innerHTML = skeletonHtml();
  }
  const destino = document.getElementById('conteudo');
  if (destino && aba.pane.parentNode !== destino) destino.replaceChildren(aba.pane);
}
async function ativarAba(id, opcoes = {}) {
  const aba = abas.find((a) => a.id === id);
  if (!aba || abaCarregandoId) return;
  const anterior = abaAtiva();
  if (anterior && anterior.id !== id) {
    anterior.scroll = window.scrollY;
    historicoAbas = historicoAbas.filter((x) => x !== anterior.id);
    historicoAbas.push(anterior.id);
  }
  abaAtivaId = id;
  sincronizarGlobais(aba);
  montarPane(aba);
  atualizarShell();
  persistirAbas();
  if (!opcoes.semHistorico) {
    try { history.pushState({ abaId: id }, '', location.pathname); } catch { /* historico indisponivel */ }
  }
  if (!aba.rendered || opcoes.forcar) await renderizarAba(aba, opcoes.forcar);
  else window.scrollTo(0, aba.scroll || 0);
}
async function fecharAba(id, opcoes = {}) {
  const indice = abas.findIndex((a) => a.id === id);
  if (indice < 0) return;
  const eraAtiva = id === abaAtivaId;
  abas.splice(indice, 1);
  historicoAbas = historicoAbas.filter((x) => x !== id);
  if (!abas.length) {
    const inicial = modulosPermitidos().includes('dashboard') ? 'dashboard' : modulosPermitidos()[0];
    if (inicial) criarAba({ chave: `setor:${inicial}`, tipo: 'setor', view: inicial, titulo: MODULE_LABELS[inicial] || inicial, params: {} }, false);
  }
  persistirAbas();
  if (eraAtiva) {
    const proximaId = [...historicoAbas].reverse().find((x) => abas.some((a) => a.id === x)) || (abas[Math.min(indice, abas.length - 1)] || {}).id;
    if (proximaId) await ativarAba(proximaId, { forcar: !!opcoes.atualizarProxima, semHistorico: true });
  } else atualizarShell();
}
function voltarAba() {
  const anteriorId = [...historicoAbas].reverse().find((id) => id !== abaAtivaId && abas.some((a) => a.id === id));
  if (anteriorId) ativarAba(anteriorId, { semHistorico: true });
}
window.addEventListener('popstate', (e) => {
  const id = e.state && e.state.abaId;
  if (id && abas.some((a) => a.id === id) && id !== abaAtivaId) ativarAba(id, { semHistorico: true });
  else voltarAba();
});
async function renderizarAba(aba, forcar = false) {
  if (abaCarregandoId) return;
  montarPane(aba);
  if (forcar || !aba.rendered) aba.pane.innerHTML = skeletonHtml();
  abaCarregandoId = aba.id;
  abaRenderizandoId = aba.id;
  sincronizarGlobais(aba);
  try {
    if (aba.tipo === 'editor') await renderizarEditorAba(aba);
    else if (aba.tipo === 'detalhe') await renderizarDetalheAba(aba);
    else {
      const views = { dashboard: vDashboard, crm: vCrm, propostas: vPropostas, obras: vObras, cronograma: vCronograma, diario: vDiario, qualidade: vQualidade, compras: vCompras, cotacoes: vCotacoes, estoque: vEstoque, tarefas: vTarefas, medicoes: vMedicoes, documentos: vDocumentos, contratos: vContratos, composicoes: vComposicoes, orcamento: vOrcamento, financeiro: vFinanceiro, indicadores: vIndicadores, clientes: () => vCadastro('clientes'), fornecedores: () => vCadastro('fornecedores'), posvenda: vPosvenda, rh: vRh, usuarios: vUsuarios, auditoria: vAuditoria, 'obra-detalhe': vObraDetalhe, conta: vConta };
      await (views[aba.view] || vDashboard)();
    }
    aba.rendered = true;
    if (!forcar && aba.scroll) window.scrollTo(0, aba.scroll);
  } catch (err) {
    aba.rendered = false;
    if (aba.pane) aba.pane.innerHTML = `<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span><p>Não foi possível carregar esta aba.</p><button type="button" class="secundario" data-recarregar-aba>Tentar novamente</button></div>`;
    const btn = aba.pane && aba.pane.querySelector('[data-recarregar-aba]');
    if (btn) btn.onclick = () => renderizarAba(aba, true);
    showError(err);
  } finally {
    abaCarregandoId = null;
    abaRenderizandoId = null;
    atualizarShell();
    persistirAbas();
  }
}
function abrirListaAbas() {
  fecharDialogos();
  const fundo = document.createElement('div');
  fundo.className = 'dialogo-fundo'; fundo.id = 'dialogo-abas';
  fundo.innerHTML = `<div class="dialogo" role="dialog" aria-modal="true" aria-label="Abas abertas">
    <div class="dialogo-cabecalho"><h2>Abas abertas</h2><button type="button" class="botao-icone" data-fechar-dialogo aria-label="Fechar">${icon('fechar')}</button></div>
    <div class="lista-abas">${abas.map((a) => `<div class="lista-aba ${a.id === abaAtivaId ? 'ativa' : ''}">
      <button type="button" data-ir-aba="${esc(a.id)}"><span>${esc(a.titulo)}</span></button>
      <button type="button" class="botao-icone" data-fechar-aba-lista="${esc(a.id)}" aria-label="Fechar aba ${esc(a.titulo)}">${icon('fechar')}</button></div>`).join('')}</div></div>`;
  document.body.appendChild(fundo);
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharDialogos(); });
  fundo.querySelector('[data-fechar-dialogo]').onclick = fecharDialogos;
  fundo.querySelectorAll('[data-ir-aba]').forEach((b) => { b.onclick = () => { fecharDialogos(); ativarAba(b.dataset.irAba); }; });
  fundo.querySelectorAll('[data-fechar-aba-lista]').forEach((b) => { b.onclick = async () => { await fecharAba(b.dataset.fecharAbaLista); if (document.getElementById('dialogo-abas')) abrirListaAbas(); }; });
}
function fecharDialogos() { document.querySelectorAll('.dialogo-fundo').forEach((el) => el.remove()); }

const BUSCA_FONTES = [
  ['obras', 'obras', 'Obra'], ['propostas', 'propostas', 'Proposta'], ['clientes', 'clientes', 'Cliente'],
  ['fornecedores', 'fornecedores', 'Fornecedor'], ['lancamentos', 'financeiro', 'Lançamento'],
  ['compras', 'compras', 'Compra'], ['contratos', 'contratos', 'Contrato'], ['documentos', 'documentos', 'Documento'],
  ['tarefas', 'tarefas', 'Tarefa'], ['oportunidades', 'crm', 'Oportunidade'],
];
async function carregarBusca() {
  if (Date.now() - buscaCache.em < 30000 && buscaCache.itens.length) return buscaCache.itens;
  const fontes = BUSCA_FONTES.filter(([, modulo]) => can(modulo));
  const respostas = await Promise.all(fontes.map(async ([colecao, modulo, rotulo]) => {
    try {
      const dados = await api(`/api/${colecao}`);
      return (dados.itens || []).map((item) => ({ colecao, modulo, rotulo, item,
        titulo: item.nome || item.titulo || item.descricao || item.item || rotulo,
        detalhe: item.clienteNome || item.fornecedorNome || item.categoria || item.status || '' }));
    } catch { return []; }
  }));
  buscaCache = { em: Date.now(), itens: respostas.flat() };
  return buscaCache.itens;
}
function abrirBuscaGlobal() {
  fecharDialogos();
  const fundo = document.createElement('div');
  fundo.className = 'dialogo-fundo'; fundo.id = 'dialogo-busca';
  fundo.innerHTML = `<div class="dialogo dialogo-busca" role="dialog" aria-modal="true" aria-label="Busca global">
    <div class="busca-campo">${icon('busca')}<input id="busca-global" type="search" inputmode="search" autocomplete="off" placeholder="Buscar obra, cliente, proposta ou lançamento" aria-label="Buscar no sistema">
    <button type="button" class="botao-icone" data-fechar-dialogo aria-label="Fechar busca">${icon('fechar')}</button></div>
    <div class="busca-resultados" id="busca-resultados"><p class="muted">Digite pelo menos dois caracteres.</p></div></div>`;
  document.body.appendChild(fundo);
  const input = fundo.querySelector('#busca-global');
  const resultados = fundo.querySelector('#busca-resultados');
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharDialogos(); });
  fundo.querySelector('[data-fechar-dialogo]').onclick = fecharDialogos;
  input.focus();
  input.oninput = async () => {
    const termo = input.value.trim().toLowerCase();
    if (termo.length < 2) { resultados.innerHTML = '<p class="muted">Digite pelo menos dois caracteres.</p>'; return; }
    resultados.innerHTML = skeletonHtml();
    const itens = (await carregarBusca()).filter((r) => `${r.titulo} ${r.detalhe} ${r.rotulo}`.toLowerCase().includes(termo)).slice(0, 30);
    resultados.innerHTML = itens.length ? itens.map((r, i) => `<button type="button" class="busca-resultado" data-busca="${i}">
      ${icon(MODULE_ICON_NAMES[r.modulo] || 'busca')}<span><strong>${esc(r.titulo)}</strong><small>${esc(r.rotulo)}${r.detalhe ? ` · ${esc(r.detalhe)}` : ''}</small></span>${icon('avancar')}</button>`).join('')
      : '<div class="vazio">Nenhum resultado encontrado.</div>';
    resultados.querySelectorAll('[data-busca]').forEach((b) => {
      b.onclick = () => {
        const r = itens[Number(b.dataset.busca)];
        fecharDialogos();
        if (r.colecao === 'obras') abrirObra(r.item.id, r.titulo);
        else if (r.colecao === 'lancamentos') { financeiroVoltarPara = 'lancamentos'; abrirFinanceiro('lancamento', r.item.id, r.titulo); }
        else if (editConfig()[r.colecao]) abrirRegistroDetalhe(r.colecao, r.item);
        else abrirSetor(r.modulo);
      };
    });
  };
}
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && me) { e.preventDefault(); abrirBuscaGlobal(); }
  if (e.key === 'Escape') fecharDialogos();
});

function renderApp() {
  const permitidos = modulosPermitidos();
  const chaveUsuario = `${meta.appMode}:${minhaEmpresa ? minhaEmpresa.id : ''}:${me ? me.id : ''}`;
  if (shellUsuarioChave === chaveUsuario && document.querySelector('.layout')) {
    const ativa = abaAtiva();
    if (ativa) renderizarAba(ativa, true);
    return;
  }
  shellUsuarioChave = chaveUsuario;
  restaurarAbas();
  const botaoMenu = (m) => `<button type="button" data-view="${m}">${moduleIcon(m)}<span>${MODULE_LABELS[m]}</span></button>`;
  const gruposHtml = MENU_GROUPS.map((g) => {
    const itens = g.modulos.filter((m) => permitidos.includes(m));
    if (!itens.length) return '';
    return `<div class="menu-grupo"><p class="menu-grupo-titulo">${g.titulo}</p>${itens.map(botaoMenu).join('')}</div>`;
  }).join('');
  const painelBtn = permitidos.includes('dashboard') ? `<div class="menu-grupo">${botaoMenu('dashboard')}</div>` : '';
  const preferidos = ['dashboard', 'obras', 'financeiro', 'diario'];
  let atalhos = preferidos.filter((m) => permitidos.includes(m));
  for (const m of SHORTCUT_PRIORITY) { if (atalhos.length >= 4) break; if (permitidos.includes(m) && !atalhos.includes(m)) atalhos.push(m); }
  const temMais = permitidos.length > atalhos.length;
  const barraInferior = atalhos.map((m) =>
    `<button type="button" data-view="${m}">${moduleIcon(m)}<span class="rotulo">${SHORT_LABELS[m] || MODULE_LABELS[m]}</span></button>`).join('')
    + (temMais ? `<button type="button" id="abrir-mais" aria-haspopup="dialog">${icon('menu')}<span class="rotulo">Mais</span></button>` : '');
  const quemHtml = `<strong>${esc(me.nome)}</strong><span>${esc(ROLE_LABELS[me.cargo] || me.cargo)}</span>`;
  app.innerHTML = `<div class="layout">
    <nav class="menu" aria-label="Setores do sistema">${logoImg('logo-menu')}<div class="logo-sub">${esc(minhaEmpresa ? minhaEmpresa.nome : produto.nome)}</div>
      <div class="quem">${quemHtml}</div>
      <div class="menu-scroll">${painelBtn}${gruposHtml}</div>
      <button type="button" id="sair">${icon('sair')}<span>Sair</span></button></nav>
    <div class="coluna-principal">
      <header class="topo">
        <button type="button" class="botao-icone apenas-mobile" id="abrir-gaveta" aria-label="Abrir setores">${icon('menu')}</button>
        ${ehJ4() && window.LOGO_J4 ? `<img class="logo-topo apenas-mobile" src="${window.LOGO_J4}" alt="Logo J4">` : ''}
        <div class="topo-titulos"><strong id="titulo-atual"></strong><span>${esc(minhaEmpresa ? minhaEmpresa.nome : produto.nome)}</span></div>
        <span class="conexao" data-conexao hidden></span>
        <button type="button" class="botao-icone" id="abrir-busca" aria-label="Buscar no sistema">${icon('busca')}</button>
        <button type="button" class="botao-icone" data-tema-alternar aria-label="Alternar tema"></button>
      </header>
      <div class="barra-abas" id="barra-abas" role="tablist" aria-label="Abas abertas"></div>
      <main><div id="msg"></div><div id="conteudo"></div></main>
    </div>
    <nav class="barra-inferior" aria-label="Atalhos principais">${barraInferior}</nav>
    <div class="folha-fundo" id="folha-fundo" hidden>
      <aside class="gaveta" role="dialog" aria-modal="true" aria-label="Todos os setores">
        <div class="folha-cabecalho">
          ${ehJ4() && window.LOGO_J4 ? `<img class="logo-folha" src="${window.LOGO_J4}" alt="Logo J4">` : ''}
          <div class="folha-quem">${quemHtml}</div>
          <button type="button" id="fechar-folha" class="botao-icone" aria-label="Fechar menu">${icon('fechar')}</button>
        </div>
        <div class="folha-scroll">${painelBtn}${gruposHtml}</div>
        <button type="button" id="sair-folha" class="sair-folha">${icon('sair')} Sair</button>
      </aside>
    </div></div>`;
  aplicarTema(document.documentElement.dataset.theme || 'claro');
  const fundo = document.getElementById('folha-fundo');
  const fecharFolha = () => { fundo.hidden = true; document.body.classList.remove('menu-aberto'); };
  const abrirFolha = () => { fundo.hidden = false; document.body.classList.add('menu-aberto'); };
  document.getElementById('abrir-gaveta').onclick = abrirFolha;
  const btnMais = document.getElementById('abrir-mais');
  if (btnMais) btnMais.onclick = abrirFolha;
  document.getElementById('fechar-folha').onclick = fecharFolha;
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharFolha(); });
  document.getElementById('abrir-busca').onclick = abrirBuscaGlobal;
  document.querySelector('[data-tema-alternar]').onclick = () => aplicarTema(document.documentElement.dataset.theme === 'escuro' ? 'claro' : 'escuro');
  document.querySelectorAll('button[data-view]').forEach((b) => {
    b.onclick = () => { fecharFolha(); abrirSetor(b.dataset.view); };
  });
  const sair = async () => {
    fecharFolha(); persistirAbas();
    await api('/api/logout', { method: 'POST', body: {} });
    me = null; minhaEmpresa = null; shellUsuarioChave = null; abas = []; abaAtivaId = null;
    renderLogin();
  };
  document.getElementById('sair').onclick = sair;
  document.getElementById('sair-folha').onclick = sair;
  const ativa = abaAtiva();
  if (ativa) ativarAba(ativa.id, { semHistorico: true });
}

function aplicarRascunhos(aba, raiz) {
  if (!aba || !aba.drafts) return;
  raiz.querySelectorAll('input, select, textarea').forEach((campo, indice) => {
    if (!campo.name || campo.type === 'password' || campo.type === 'file') return;
    const chave = `${campo.name}:${indice}`;
    if (!(chave in aba.drafts)) return;
    if (campo.type === 'checkbox' || campo.type === 'radio') campo.checked = !!aba.drafts[chave];
    else campo.value = aba.drafts[chave];
  });
}
function prepararCampos(raiz) {
  raiz.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
  raiz.querySelectorAll('input').forEach((campo) => {
    const nome = (campo.name || '').toLowerCase();
    if (campo.type === 'number') campo.setAttribute('inputmode', campo.step && campo.step !== '1' ? 'decimal' : 'numeric');
    if (/telefone|whatsapp|celular/.test(nome)) { campo.type = 'tel'; campo.setAttribute('inputmode', 'tel'); campo.setAttribute('autocomplete', 'tel'); }
    if (/documento|cnpj|cpf/.test(nome)) campo.setAttribute('inputmode', 'numeric');
    if (campo.type === 'email') campo.setAttribute('inputmode', 'email');
    if (/valor|preco|quantidade|custo|orcamento|saldo|meta/.test(nome) && campo.type === 'text') campo.setAttribute('inputmode', 'decimal');
  });
  raiz.querySelectorAll('table').forEach((tabela) => {
    if (tabela.closest('.tabela-desktop')) return;
    const cabecalhos = [...tabela.querySelectorAll('tr:first-child th')].map((th) => th.textContent.trim());
    tabela.querySelectorAll('tr').forEach((linha) => {
      [...linha.children].forEach((celula, i) => { if (celula.tagName === 'TD' && cabecalhos[i]) celula.dataset.label = cabecalhos[i]; });
    });
    tabela.classList.add('tabela-cartoes');
  });
  raiz.querySelectorAll('form').forEach((form) => {
    const campos = form.querySelectorAll('input, select, textarea');
    if (campos.length < 9 || form.querySelector('.form-progresso')) return;
    const progresso = document.createElement('div');
    progresso.className = 'form-progresso';
    progresso.innerHTML = '<span>Preenchimento</span><div class="barra"><div></div></div><strong>0%</strong>';
    form.prepend(progresso);
    const atualizar = () => {
      const obrigatorios = [...form.querySelectorAll('[required]')];
      const base = obrigatorios.length ? obrigatorios : [...campos];
      const preenchidos = base.filter((c) => c.type === 'checkbox' ? c.checked : String(c.value || '').trim()).length;
      const percentual = base.length ? Math.round((preenchidos / base.length) * 100) : 100;
      progresso.querySelector('.barra > div').style.width = `${percentual}%`;
      progresso.querySelector('strong').textContent = `${percentual}%`;
    };
    form.addEventListener('input', atualizar);
    atualizar();
  });
  const novo = raiz.querySelector('.novo-details');
  if (novo) raiz.querySelectorAll('.vazio').forEach((vazio) => {
    if (vazio.querySelector('button')) return;
    const botao = document.createElement('button');
    botao.type = 'button'; botao.className = 'secundario vazio-acao'; botao.textContent = 'Cadastrar';
    botao.onclick = () => { novo.open = true; novo.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    vazio.appendChild(botao);
  });
}
const content = (html) => {
  const aba = abas.find((a) => a.id === (abaRenderizandoId || abaAtivaId));
  const el = aba && aba.pane ? aba.pane : document.getElementById('conteudo');
  if (!el) return;
  el.innerHTML = html;
  el.querySelectorAll(':scope > form.cartao').forEach((form) => {
    /* O formulário do editor nunca é "novo registro": ele abre preenchido e
     * visível. Recolher aqui escondia os valores atrás de "Novo registro". */
    if (form.id === 'form-editor') return;
    const titulo = (form.querySelector('h3') || {}).textContent || 'Novo registro';
    const details = document.createElement('details');
    details.className = 'novo-details';
    const summary = document.createElement('summary');
    summary.innerHTML = `<span>${esc(titulo)}</span><span class="novo-mais" aria-hidden="true">${icon('adicionar')}</span>`;
    form.parentNode.insertBefore(details, form);
    details.appendChild(summary);
    details.appendChild(form);
    form.classList.add('form-recolhido');
  });
  el.querySelectorAll('table').forEach((t) => {
    if (t.parentNode.classList && t.parentNode.classList.contains('tabela-wrap')) return;
    const wrap = document.createElement('div'); wrap.className = 'tabela-wrap';
    t.parentNode.insertBefore(wrap, t); wrap.appendChild(t);
  });
  // Criação fica depois da lista, recolhida, para a tela abrir no conteúdo.
  const gradePrincipal = el.querySelector(':scope > .grade, :scope > .fin-lista, :scope > .lista-simples');
  el.querySelectorAll(':scope > .novo-details').forEach((details) => {
    if (gradePrincipal && gradePrincipal.nextSibling) el.insertBefore(details, gradePrincipal.nextSibling);
    else if (gradePrincipal) el.appendChild(details);
  });
  prepararListaInterativa(aba, el);
  prepararCampos(el);
  aplicarRascunhos(aba, el);
};
function prepararListaInterativa(aba, el) {
  if (!aba || aba.tipo === 'editor' || aba.tipo === 'detalhe') return;
  const grade = el.querySelector(':scope > .grade');
  if (!grade) return;
  const cartoes = [...grade.children].filter((c) => c.classList && c.classList.contains('cartao'));
  if (cartoes.length < 2) return;
  aba.filtroLista = aba.filtroLista || { busca: (aba.params && aba.params.filtro && aba.params.filtro.busca) || '', status: (aba.params && aba.params.filtro && aba.params.filtro.status) || '', ordem: 'padrao', limite: 60 };
  const barra = document.createElement('div');
  barra.className = 'lista-ferramentas';
  barra.innerHTML = `<label class="lista-busca">${icon('busca')}<input type="search" inputmode="search" placeholder="Filtrar nesta lista" value="${esc(aba.filtroLista.busca)}" aria-label="Filtrar nesta lista"></label>
    <select aria-label="Ordenar lista"><option value="padrao">Ordem padrão</option><option value="nome">Nome</option><option value="valor-desc">Maior valor</option><option value="valor-asc">Menor valor</option><option value="data-desc">Mais recente</option></select>`;
  grade.parentNode.insertBefore(barra, grade);
  const busca = barra.querySelector('input'); const ordem = barra.querySelector('select');
  ordem.value = aba.filtroLista.ordem || 'padrao';
  const valorCartao = (c) => { const m = /R\$\s*([0-9.]+,[0-9]{2})/.exec(c.textContent); return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : 0; };
  const aplicar = () => {
    aba.filtroLista.busca = busca.value; aba.filtroLista.ordem = ordem.value; persistirAbas();
    const termo = busca.value.trim().toLowerCase();
    const status = String(aba.filtroLista.status || '').toLowerCase();
    let visiveis = cartoes.filter((c) => (!termo || c.textContent.toLowerCase().includes(termo)) && (!status || c.textContent.toLowerCase().includes(status)));
    if (ordem.value === 'nome') visiveis.sort((a, b) => a.textContent.localeCompare(b.textContent, 'pt-BR'));
    if (ordem.value === 'valor-desc') visiveis.sort((a, b) => valorCartao(b) - valorCartao(a));
    if (ordem.value === 'valor-asc') visiveis.sort((a, b) => valorCartao(a) - valorCartao(b));
    if (ordem.value === 'data-desc') visiveis.reverse();
    cartoes.forEach((c) => { c.hidden = true; });
    visiveis.slice(0, aba.filtroLista.limite || 60).forEach((c) => { c.hidden = false; grade.appendChild(c); });
    let mais = el.querySelector('.lista-mais');
    if (visiveis.length > (aba.filtroLista.limite || 60)) {
      if (!mais) { mais = document.createElement('button'); mais.type = 'button'; mais.className = 'secundario lista-mais'; mais.textContent = 'Mostrar mais'; grade.after(mais); }
      mais.onclick = () => { aba.filtroLista.limite = (aba.filtroLista.limite || 60) + 60; aplicar(); };
    } else if (mais) mais.remove();
  };
  busca.oninput = aplicar; ordem.onchange = aplicar; aplicar();
  cartoes.forEach((cartao) => {
    let inicioX = null;
    cartao.addEventListener('touchstart', (e) => { inicioX = e.changedTouches[0].clientX; }, { passive: true });
    cartao.addEventListener('touchend', (e) => {
      if (inicioX === null) return;
      const delta = e.changedTouches[0].clientX - inicioX; inicioX = null;
      if (Math.abs(delta) < 72) return;
      const alvo = delta < 0 ? cartao.querySelector('[data-detalhe-registro]') : cartao.querySelector('[data-editar]');
      if (alvo) alvo.click();
    }, { passive: true });
  });
}
document.addEventListener('input', (e) => {
  const campo = e.target.closest && e.target.closest('input, select, textarea');
  const aba = abaAtiva();
  if (!campo || !aba || !aba.pane || !aba.pane.contains(campo)) return;
  if (!campo.name || campo.type === 'password' || campo.type === 'file') return;
  const campos = [...aba.pane.querySelectorAll('input, select, textarea')];
  aba.drafts[`${campo.name}:${campos.indexOf(campo)}`] = (campo.type === 'checkbox' || campo.type === 'radio') ? campo.checked : campo.value;
  persistirAbas();
});
document.addEventListener('submit', (e) => {
  if (e.target.dataset && e.target.dataset.enviando === '1') { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (e.target.dataset) { e.target.dataset.enviando = '1'; setTimeout(() => { delete e.target.dataset.enviando; }, 2500); }
  const aba = abaAtiva();
  if (aba && aba.tipo !== 'editor') { aba.drafts = {}; persistirAbas(); }
  const botao = e.target.querySelector && e.target.querySelector('button[type="submit"], button:not([type])');
  if (botao) ultimoBotaoAcao = botao;
}, true);
document.addEventListener('focusin', (e) => {
  const campo = e.target.closest && e.target.closest('input, select, textarea');
  if (!campo) return;
  setTimeout(() => campo.scrollIntoView({ behavior: 'smooth', block: 'center' }), 280);
});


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
      ['diariaPadrao', 'Diária padrão (R$)', 'number'], ['diariaMinima', 'Diária mínima (R$)', 'number'],
      ['diariaMaxima', 'Diária máxima (R$)', 'number'], ['transportePadrao', 'Transporte por dia (R$)', 'number'],
      ['cicloInicio', 'Início do ciclo quinzenal', 'date'], ['regimePagamento', 'Regime de pagamento'],
      ['avaliacao', 'Avaliação', 'textarea'], ['observacoes', 'Observações', 'textarea']] },
    presencas: { modulo: 'rh', titulo: 'Presença', campos: [
      ['nome', 'Funcionário'], ['data', 'Data', 'date'],
      ['status', 'Situação', 'select', [['presente', 'Presente'], ['falta', 'Falta'], ['atestado', 'Atestado'], ['folga', 'Folga']]],
      ['obraId', 'Obra', 'obras-opcional'], ['funcao', 'Função no dia'], ['servico', 'Serviço executado'],
      ['tipoRegistro', 'Tipo de registro', 'select', [['presenca', 'Presença'], ['diaria', 'Diária']]],
      ['diariaValor', 'Diária (R$)', 'number'], ['transporteValor', 'Transporte (R$)', 'number'],
      ['registradoPor', 'Registrado por'], ['pagamentoStatus', 'Pagamento', 'select', [['pendente', 'Pendente'], ['pago', 'Pago']]],
      ['observacoes', 'Observações', 'textarea']] },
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
  const cfg = editConfig()[colecao];
  if (!cfg || !item || !can(cfg.modulo)) return '';
  registrosEditaveis.set(`${colecao}:${item.id}`, item);
  const podeEditar = podeEditarRegistro(colecao, item);
  const podeExcluir = podeEditar && can(cfg.modulo, 'delete') && (!cfg.excluirSoDono || me.cargo === 'dono');
  return `<div class="linha acoes-registro">
    <button type="button" class="secundario" data-detalhe-registro="${colecao}:${esc(item.id)}">Detalhes</button>
    ${podeEditar ? `<button type="button" class="secundario" data-editar="${colecao}:${esc(item.id)}">${icon('editar')} Editar</button>` : ''}
    ${podeExcluir ? `<button type="button" class="perigo" data-excluir-registro="${colecao}:${esc(item.id)}">${icon('excluir')} Excluir</button>` : ''}
  </div>`;
}
async function renderizarDetalheAba(aba) {
  const colecao = aba.params.colecao;
  const cfg = editConfig()[colecao];
  let item = aba.item;
  if (!item) {
    const dados = await api(`/api/${colecao}`);
    item = (dados.itens || []).find((i) => i.id === aba.params.itemId);
    aba.item = item;
  }
  if (!cfg || !item) throw new Error('Registro não encontrado.');
  registrosEditaveis.set(`${colecao}:${item.id}`, item);
  const nome = item.nome || item.titulo || item.item || item.descricao || cfg.titulo;
  const camposLongos = new Set(['descricao', 'observacoes', 'avaliacao', 'condicoes',
    'itensTexto', 'enderecosTexto', 'atividades', 'equipePorFuncao', 'equipePresente',
    'ocorrencias', 'concluidoHoje', 'motivoDesligamento']);
  const camposData = new Set(['data', 'dataInicio', 'dataFim', 'dataPrevisao', 'dataPedido',
    'dataPrometida', 'dataEntrega', 'validade', 'vencimento', 'prazo', 'admissao',
    'desligamento', 'inicio', 'fim', 'competencia', 'pagoEm', 'asoVencimento', 'nrVencimento', 'garantiaAte']);
  const linhas = [];
  const blocosLongos = [];
  for (const [campo, rotulo] of cfg.campos) {
    let valor = valorEditor(colecao, item, campo);
    if (valor === '' || valor === null || valor === undefined) continue;
    if (camposLongos.has(campo) || String(valor).length > 110) {
      blocosLongos.push(descricaoHtml(valor, rotulo));
      continue;
    }
    if (/valor|preco|custo|salario|orcamento/i.test(campo) && !Number.isNaN(Number(valor))) valor = brl(valor);
    else if (camposData.has(campo)) valor = fmtData(valor);
    else if (campo === 'obraId') valor = obraNome(valor);
    else if (campo === 'status' || campo === 'tipo' || campo === 'prioridade') valor = rotuloStatus(valor);
    else if (typeof valor === 'number') valor = fmtNumero(valor, Number.isInteger(valor) ? 0 : 2);
    linhas.push([rotulo, esc(datasIsoParaBr(valor))]);
  }
  content(`<div class="fin-cabecalho"><button type="button" class="fin-voltar" data-voltar-aba>${icon('voltar')} Voltar</button><h2>${esc(truncarTexto(nome, 90))}</h2></div>
  <section class="cartao detalhe-registro">${dadosLinhas(linhas) || '<p class="muted">Sem dados adicionais.</p>'}
  ${blocosLongos.join('')}
  ${item.status ? chipsHtml([{ texto: rotuloStatus(item.status), classe: esc(item.status) }]) : ''}
  ${acoesRegistro(colecao, item)}</section>`);
  const voltar = document.querySelector('[data-voltar-aba]');
  if (voltar) voltar.onclick = () => voltarAba();
}
function acoesEtapa(obra, etapa) {
  if (!can('obras', 'edit')) return '';
  registrosEditaveis.set(`etapas:${etapa.id}`, { ...etapa, obraId: obra.id });
  return `<div class="linha acoes-registro">
    <button type="button" class="secundario" data-editar="etapas:${esc(etapa.id)}">Editar etapa</button>
    ${can('obras', 'delete') ? `<button type="button" class="perigo" data-excluir-registro="etapas:${esc(etapa.id)}">Excluir etapa</button>` : ''}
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
function abrirEditor(colecao, item) {
  const cfg = editConfig()[colecao];
  if (!cfg || !podeEditarRegistro(colecao, item)) return null;
  const nome = item.nome || item.titulo || item.item || item.descricao || cfg.titulo;
  return criarAba({ chave: `editor:${colecao}:${item.id}`, tipo: 'editor', view: cfg.modulo,
    titulo: `Editar · ${String(nome).slice(0, 42)}`, params: { colecao, itemId: item.id, obraId: item.obraId || null }, item });
}
async function carregarItemEditor(aba) {
  /* Editar sempre lê o valor atual do servidor: a cópia guardada na aba pode
   * estar desatualizada (edição feita em outra aba, slider, diário ou RDO).
   * Se a leitura falhar, usa a cópia guardada em vez de abrir em branco. */
  const { colecao, itemId, obraId } = aba.params;
  try {
    if (colecao === 'etapas') {
      await loadObras();
      const obra = obrasCache.find((o) => o.id === obraId) || obrasCache.find((o) => (o.etapas || []).some((e) => e.id === itemId));
      const etapa = obra && (obra.etapas || []).find((e) => e.id === itemId);
      if (etapa) aba.item = { ...etapa, obraId: obra.id };
      return aba.item;
    }
    const dados = await api(`/api/${colecao}`);
    const fresco = (dados.itens || []).find((i) => i.id === itemId) || null;
    if (fresco) aba.item = fresco;
    return aba.item;
  } catch { return aba.item || null; }
}
async function renderizarEditorAba(aba) {
  const colecao = aba.params.colecao;
  const item = await carregarItemEditor(aba);
  const cfg = editConfig()[colecao];
  if (!cfg || !item || !podeEditarRegistro(colecao, item)) throw new Error('Registro não encontrado ou sem permissão de edição.');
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
  const secoes = [];
  for (let i = 0; i < campos.length; i += 6) {
    const tituloSecao = i === 0 ? 'Dados principais' : (i + 6 >= campos.length ? 'Detalhes finais' : 'Detalhes');
    secoes.push(`<details class="editor-secao" ${i === 0 ? 'open' : ''}><summary><span>${tituloSecao}</span>${icon('avancar')}</summary><div class="editor-secao-conteudo">${campos.slice(i, i + 6).join('')}</div></details>`);
  }
  content(`<div class="fin-cabecalho">
    <button type="button" class="fin-voltar" id="editor-voltar">${icon('voltar')} Voltar</button>
    <h2>Editar ${esc(cfg.titulo.toLowerCase())}</h2></div>
  ${colecao === 'etapas' ? `<p class="muted">Obra: ${esc(obraNome(item.obraId))}</p>` : ''}
  <form class="cartao" id="form-editor">${secoes.join('')}${arquivoHtml}
    <div class="linha acoes-fixas"><button type="submit">Salvar</button>
    <button type="button" class="secundario" id="editor-cancelar">Cancelar</button></div></form>`);
  const voltar = () => fecharAba(aba.id);
  const voltarAtualizando = () => fecharAba(aba.id, { atualizarProxima: true });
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
      showOk('Registro salvo.');
      aba.drafts = {};
      voltarAtualizando();
    } catch (err) { showError(err); }
  };
}
async function excluirRegistro(colecao, item) {
  const cfg = editConfig()[colecao];
  if (!cfg || !podeEditarRegistro(colecao, item)) return;
  const nome = item.nome || item.titulo || item.item || item.descricao || cfg.titulo;
  if (!confirm(`Excluir "${nome}"? O registro poderá ser restaurado pela opção Desfazer.`)) return;
  try {
    const rota = colecao === 'etapas' ? `/api/obras/${item.obraId}/etapas/${item.id}` : `/api/${colecao}/${item.id}`;
    const exclusao = await api(rota, { method: 'DELETE' });
    if (colecao === 'lancamentos' && financeiroLancamentoId === item.id) {
      financeiroTela = financeiroVoltarPara || 'lancamentos';
      financeiroLancamentoId = null;
    }
    toast('Registro excluído.', 'ok', exclusao.desfazer ? { rotulo: 'Desfazer', executar: async () => { await api(exclusao.desfazer, { method: 'POST', body: {} }); showOk('Registro restaurado.'); renderApp(); } } : null);
    const relacionadas = abas.filter((a) => a.chave === `editor:${colecao}:${item.id}` || (colecao === 'obras' && a.chave === `obra:${item.id}`) || (colecao === 'lancamentos' && a.chave === `financeiro:lancamento:${item.id}`));
    for (const aba of relacionadas) await fecharAba(aba.id, { atualizarProxima: true });
    if (!relacionadas.length) renderApp();
    buscaCache.em = 0;
  } catch (err) { showError(err); }
}
document.addEventListener('click', (e) => {
  const grafico = e.target.closest('button[data-grafico-financeiro]');
  if (grafico) { const [tipo, mes] = grafico.dataset.graficoFinanceiro.split(':'); abrirFinanceiro('lancamentos', null, '', { tipo, mes, status: 'pago', titulo: `Financeiro · ${tipo === 'receita' ? 'Entradas' : 'Saídas'} ${mesLabel(mes)}` }); return; }
  const categoria = e.target.closest('button[data-grafico-categoria]');
  if (categoria) { abrirFinanceiro('lancamentos', null, '', { tipo: 'despesa', categoria: categoria.dataset.graficoCategoria, titulo: `Financeiro · ${categoria.dataset.graficoCategoria}` }); return; }
  const btnDetalhe = e.target.closest('button[data-detalhe-registro]');
  if (btnDetalhe) {
    const [colecao, id] = btnDetalhe.dataset.detalheRegistro.split(/:(.+)/).filter(Boolean);
    const item = registrosEditaveis.get(`${colecao}:${id}`);
    if (item) abrirRegistroDetalhe(colecao, item);
    return;
  }
  const btnEditar = e.target.closest('button[data-editar]');
  if (btnEditar) {
    const [colecao, id] = btnEditar.dataset.editar.split(/:(.+)/).filter(Boolean);
    const item = registrosEditaveis.get(`${colecao}:${id}`);
    if (item) { try { abrirEditor(colecao, item); } catch (err) { showError(err); } }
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
    fc ? { rotulo: 'Saldo em conta', valor: brl(fc.dinheiroEmContaHoje ?? fc.saldoBancario), acao: "financeiro:bancos" } : null,
    fc ? { rotulo: 'A receber', valor: brl(fc.aReceber), acao: 'financeiro:receber' } : null,
    { rotulo: 'Compras', valor: String(d.comprasPendentes ?? 0), sub: 'aguardando', acao: 'setor:compras:solicitada' },
    d.tarefasPendentes !== null && d.tarefasPendentes !== undefined
      ? { rotulo: 'Tarefas', valor: String(d.tarefasPendentes), sub: 'pendentes', acao: 'setor:tarefas:pendente' }
      : (d.propostas ? { rotulo: 'Propostas', valor: String(d.propostas.pendentes ?? 0), sub: 'pendentes', acao: 'setor:propostas:pendente' } : null),
  ].filter(Boolean).slice(0, 4);
  const atalhos = ['obras', 'diario', 'compras', 'financeiro'].filter((m) => can(m));
  const alertas = [];
  if (d.estoqueBaixo && d.estoqueBaixo.length) alertas.push(['Estoque baixo', d.estoqueBaixo.length, 'setor:estoque']);
  if (d.alertas) {
    if (d.alertas.cronogramaAtrasadas) alertas.push(['Cronograma atrasado', d.alertas.cronogramaAtrasadas, 'setor:cronograma:atrasada']);
    if (d.alertas.pendenciasAbertas) alertas.push(['Qualidade', d.alertas.pendenciasAbertas, 'setor:qualidade:aberta']);
    if (d.alertas.contratosVencendo) alertas.push(['Contratos vencendo', d.alertas.contratosVencendo, 'setor:contratos']);
    if (d.alertas.documentosVencendo) alertas.push(['Documentos vencendo', d.alertas.documentosVencendo, 'setor:documentos']);
    if (d.alertas.assistenciasVencidas || d.alertas.assistenciasAbertas) alertas.push(['Pós-venda', d.alertas.assistenciasVencidas || d.alertas.assistenciasAbertas, 'setor:posvenda:aberta']);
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
    ? `<section class="cartao aviso-assinatura"><strong>${assinatura.estado === 'teste' ? `Teste: ${assinatura.diasRestantesTeste} dias restantes` : 'Assinatura pendente'}</strong><button class="botao-texto" data-ir="conta">Ver conta ${icon('avancar')}</button></section>` : '';
  content(`<header class="pagina-cabecalho"><p class="pagina-eyebrow">${esc(minhaEmpresa ? minhaEmpresa.nome : produto.nome)}</p><h2>${primeiroNome ? `Painel` : 'Painel'}</h2></header>
  ${onboarding}${avisoAssinatura}
  ${metricas.length ? `<section class="metricas" aria-label="Resumo">${metricas.map((m) => `
    <button type="button" class="metrica metrica-acionavel" data-painel-acao="${esc(m.acao || '')}"><span>${esc(m.rotulo)}</span><strong>${esc(m.valor)}</strong>${m.sub ? `<small>${esc(m.sub)}</small>` : ''}</button>`).join('')}</section>` : ''}
  ${obraAtual ? `<section class="cartao obra-destaque">
    <div class="linha-titulo"><div><p class="rotulo-secao">Obra em andamento</p><h3>${esc(obraAtual.nome)}</h3>
    ${dadosLinhas([['Cliente', esc(obraAtual.clienteNome || '—')], etapaAtual ? ['Etapa atual', esc(etapaAtual.nome)] : null])}</div>
    <strong class="progresso-numero">${obraAtual.progresso}%</strong></div>
    <div class="barra"><div style="width:${obraAtual.progresso}%"></div></div>
    ${can('obras') ? `<button class="botao-texto" data-detalhe="${obraAtual.id}">Detalhes ${icon('avancar')}</button>` : ''}
  </section>` : '<div class="vazio">Nenhuma obra em andamento.</div>'}
  ${atalhos.length ? `<nav class="atalhos" aria-label="Atalhos">${atalhos.map((m) =>
    `<button class="atalho" data-ir="${m}">${moduleIcon(m)}${esc(SHORT_LABELS[m] || MODULE_LABELS[m])}</button>`).join('')}</nav>` : ''}
  ${alertas.length ? `<section class="lista-simples" aria-label="Atenção">${alertas.map(([rotulo, quantidade, acao]) => `<button type="button" class="lista-linha lista-acionavel" data-painel-acao="${esc(acao || '')}"><span>${esc(rotulo)}</span><strong>${esc(quantidade)}</strong></button>`).join('')}</section>` : ''}
  <details class="ver-mais"><summary><span>Ver mais</span><span class="chevron" aria-hidden="true">${icon('avancar')}</span></summary>
    <div class="ver-mais-conteudo">
      ${d.cicloCaixa ? cicloCaixaHtml(d.cicloCaixa) : ''}
      ${d.metas ? metasHtml(d.metas) : ''}
      <div class="grade">
        ${fc ? `<div class="cartao"><h3>Financeiro</h3>
          ${[['Saldo em conta', brl(fc.dinheiroEmContaHoje ?? fc.saldoBancario), 'financeiro:bancos'], ['A receber', brl(fc.aReceber), 'financeiro:receber'], ['A pagar', brl(fc.aPagar), 'financeiro:pagar'], ['Recebido', brl(fc.recebidoHistorico ?? fc.receitasPagas), 'financeiro:lancamentos:pago']].map(([r, v, a]) => `<button type="button" class="barra-linha linha-acionavel" data-painel-acao="${a}"><span>${r}</span><strong>${v}</strong></button>`).join('')}</div>` : ''}
        ${d.propostas ? `<div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="setor:propostas">Propostas</button></h3>
          ${[['Aprovadas', d.propostas.aprovadas, 'aprovada'], ['Pendentes', d.propostas.pendentes, 'pendente'], ['Recusadas', d.propostas.recusadas, 'recusada']].map(([r, v, st]) => `<button type="button" class="barra-linha linha-acionavel" data-painel-acao="setor:propostas:${st}"><span>${r}</span><strong>${v}</strong></button>`).join('')}</div>` : ''}
        ${d.fluxo6Meses ? graficoFluxo(d.fluxo6Meses) : ''}
        ${d.despesasPorCategoria ? barrasValores('Despesas', d.despesasPorCategoria.slice(0, 5).map((c) => ({ rotulo: c.categoria, valor: c.valor })), 'Sem despesas.') : ''}
      </div>
      ${(d.diarioRecente || []).length ? `<h2>Diário</h2><div class="grade">${d.diarioRecente.slice(0, 3).map((x) => `
        <div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
        <h3>${esc(obraNome(x.obraId))}</h3>${dadosLinhas([['Data', fmtData(x.data)], ['Responsável', esc(x.autorNome)]])}${descricaoHtml(x.concluidoHoje, 'Concluído hoje')}</div>`).join('')}</div>` : ''}
    </div>
  </details>`);
  document.querySelectorAll('button[data-ir]').forEach((b) => {
    b.onclick = () => abrirSetor(b.dataset.ir);
  });
  document.querySelectorAll('button[data-detalhe]').forEach((b) => {
    b.onclick = () => abrirObra(b.dataset.detalhe);
  });
  document.querySelectorAll('button[data-painel-acao]').forEach((b) => {
    b.onclick = () => {
      const [tipo, destino, filtro] = b.dataset.painelAcao.split(':');
      if (tipo === 'financeiro') abrirFinanceiro(destino, null, '', filtro ? { status: filtro } : {});
      else if (tipo === 'setor' && can(destino)) abrirSetor(destino, filtro ? { filtro: { status: filtro } } : {}, filtro ? `${MODULE_LABELS[destino]} · ${rotuloStatus(filtro)}` : '');
    };
  });
}

async function vPropostas() {
  const { itens } = await api('/api/propostas');
  content(`<h2>Propostas</h2>
  ${can('propostas', 'create') ? `<form class="cartao" id="f"><h3>Nova proposta</h3>
    <label>Título<input name="titulo" required></label>
    <div class="linha"><label>Cliente<input name="clienteNome"></label>
    <label>Valor (R$)<input name="valor" type="number" step="0.01" min="0"></label></div>
    <label>Descrição<textarea name="descricao" rows="2"></textarea></label>
    <button>Salvar proposta</button></form>` : ''}
  <div class="grade">${itens.map((p) => `<div class="cartao"><h3>${esc(p.titulo)}</h3>
    <div class="valor">${brl(p.valor)}</div>${p.clienteNome ? dadosLinhas([['Cliente', esc(p.clienteNome)]]) : ''}
    ${descricaoHtml(p.descricao, 'Descrição')}<div class="chips"><span class="selo ${esc(p.status)}">${esc(p.status || 'pendente')}</span></div>
    ${can('propostas', 'approve') ? `<div class="linha" style="margin-top:.6rem">
      <button data-status="aprovada" data-id="${p.id}">Aprovar</button>
      <button class="secundario" data-status="pendente" data-id="${p.id}">Pendente</button>
      <button class="perigo" data-status="recusada" data-id="${p.id}">Recusar</button></div>` : ''}
    ${acoesRegistro('propostas', p)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma proposta ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/propostas', { method: 'POST', body: { ...formData(f), status: 'pendente' } }); vPropostas(); };
  document.querySelectorAll('button[data-status]').forEach((b) => {
    b.onclick = async () => { await api(`/api/propostas/${b.dataset.id}`, { method: 'PATCH', body: { status: b.dataset.status } }); vPropostas(); };
  });
}

async function vObras() {
  await loadObras();
  content(`<h2>Obras</h2>
  ${can('obras', 'create') ? `<form class="cartao" id="f"><h3>Nova obra</h3>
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
    ${dadosLinhas([['Cliente', esc(o.clienteNome || '—')], ['Endereço', esc(o.endereco || '—')]])}${linhaOrcamentoObra(o)}${dadosLinhas([o.responsavel ? ['Responsável', esc(o.responsavel)] : null, o.status ? ['Status', esc(o.status)] : null])}${descricaoHtml(o.observacoes)}
    <div class="barra"><div style="width:${prog}%"></div></div><p class="valor-rotulo"><strong>${prog}%</strong> concluído</p>
    ${(o.etapas || []).map((e) => `<div class="linha"><span>${esc(e.nome)} — <strong>${Number(e.percentual || 0)}%</strong>${e.dataInicio || e.dataFim ? `<br><span class="muted">${esc(periodoTexto(e.dataInicio, e.dataFim))}</span>` : ''}</span>
      ${can('obras', 'edit') ? `<input type="range" min="0" max="100" value="${Number(e.percentual || 0)}" data-etapa="${e.id}" data-obra="${o.id}">` : ''}</div>${acoesEtapa(o, e)}`).join('')}
    <button class="secundario" data-detalhe="${o.id}">Ver detalhe da obra</button>
    ${acoesRegistro('obras', o)}
    ${can('obras', 'create') ? `<form class="nova-etapa" data-obra="${o.id}"><input name="nome" placeholder="Nova etapa do escopo" required>
      <div class="linha"><label>Início<input name="dataInicio" type="date"></label><label>Previsão fim<input name="dataFim" type="date"></label></div>
      <label>Depende de<select name="dependeDeNome"><option value="">— nenhuma —</option>${(o.etapas || []).map((e) => `<option value="${esc(e.nome)}">${esc(e.nome)}</option>`).join('')}</select></label>
      <button>Adicionar etapa</button></form>` : ''}
  </div>`; }).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma obra ainda.</div>'}</div>`);
  ligarEdicaoOrcamentoObra();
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
    b.onclick = () => abrirObra(b.dataset.detalhe);
  });
  document.querySelectorAll('button[data-painel-acao]').forEach((b) => {
    b.onclick = () => {
      const [tipo, destino, filtro] = b.dataset.painelAcao.split(':');
      if (tipo === 'financeiro') abrirFinanceiro(destino, null, '', filtro ? { status: filtro } : {});
      else if (tipo === 'setor' && can(destino)) abrirSetor(destino, filtro ? { filtro: { status: filtro } } : {}, filtro ? `${MODULE_LABELS[destino]} · ${rotuloStatus(filtro)}` : '');
    };
  });
  document.querySelectorAll('form.nova-etapa').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/obras/${form.dataset.obra}/etapas`, { method: 'POST', body: formData(form) }); vObras(); };
  });
}

async function vDiario() {
  await loadObras();
  const { itens } = await api('/api/diario');
  content(`<h2>Diário da obra</h2>
  ${can('diario', 'create') ? `<form class="cartao" id="f"><h3>Enviar andamento do dia</h3>
    <label>Obra<select name="obraId" id="obraSel" required>${obraOptions()}</select></label>
    <label>Etapa / escopo<select name="etapaId" id="etapaSel"></select></label>
    <label>Andamento dessa etapa (%)<input name="percentualEtapa" type="number" min="0" max="100" placeholder="Ex.: 60"></label>
    <label>O que foi concluído hoje<textarea name="concluidoHoje" rows="3" required placeholder="Ex.: concretamos a laje do térreo"></textarea></label>
    <div class="linha"><label>Clima<select name="clima"><option value="">—</option><option>Sol</option><option>Nublado</option><option>Chuva leve</option><option>Chuva forte</option><option>Impediu o trabalho</option></select></label>
    <label>Equipamentos usados<input name="equipamentos" placeholder="Betoneira, andaime, guincho"></label></div>
    <label>Atividades executadas<textarea name="atividades" rows="2"></textarea></label>
    <label>Equipe por função<textarea name="equipePorFuncao" rows="2" placeholder="Ex.: 2 pedreiros, 3 ajudantes, 1 eletricista"></textarea></label>
    <label>Equipe presente<textarea name="equipePresente" rows="2" placeholder="Quem trabalhou hoje / quem faltou"></textarea></label>
    <label>Ocorrências / atrasos<textarea name="ocorrencias" rows="2"></textarea></label>
    <label>Foto da obra<input name="foto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"></label>
    <button>Enviar diário</button></form>` : ''}
  <div class="grade">${itens.map((x) => `<div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
    <h3>${esc(obraNome(x.obraId))}</h3>
    ${dadosLinhas([['Data', fmtData(x.data)], ['Responsável', esc(x.autorNome)], x.etapaNome ? ['Etapa', esc(x.etapaNome)] : null, x.percentualEtapa !== null && x.percentualEtapa !== undefined ? ['Andamento da etapa', `${esc(x.percentualEtapa)}%`] : null])}
    ${descricaoHtml(x.concluidoHoje, 'Concluído hoje')}
    ${detalhesHtml('Detalhes do dia', dadosLinhas([
      x.clima ? ['Clima', esc(x.clima)] : null,
      x.equipamentos ? ['Equipamentos', esc(x.equipamentos)] : null,
      x.atividades ? ['Atividades', esc(x.atividades)] : null,
      x.equipePorFuncao ? ['Equipe por função', esc(x.equipePorFuncao)] : null,
      x.equipePresente ? ['Equipe presente', esc(x.equipePresente)] : null,
      x.ocorrencias ? ['Ocorrências', esc(x.ocorrencias)] : null,
    ]))}
    ${acoesRegistro('diario', x)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhum diário enviado ainda.</div>'}</div>`);
  const obraSel = document.getElementById('obraSel');
  const etapaSel = document.getElementById('etapaSel');
  const fillEtapas = () => {
    const obra = obrasCache.find((o) => o.id === obraSel.value);
    etapaSel.innerHTML = '<option value="">— sem etapa —</option>' + ((obra && obra.etapas) || []).map((e) => `<option value="${e.id}">${esc(e.nome)} (${Number(e.percentual || 0)}%)</option>`).join('');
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
  const podeAprovar = can('compras', 'approve') && !['encarregado', 'campo'].includes(me.cargo);
  content(`<h2>Compras</h2>
  ${pertoDaObraHtml()}
  ${can('compras', 'create') ? `<form class="cartao" id="f"><h3>Nova solicitação</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <label>Item<input name="item" required placeholder="Ex.: cimento CP-II 50kg"></label>
    <div class="linha"><label>Quantidade<input name="quantidade" type="number" step="0.01" min="0"></label>
    <label>Unidade<input name="unidade" placeholder="sacos, m³, un"></label>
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
    ${(c.dataPedido || c.dataPrometida || c.dataEntrega) ? dadosLinhas([['Pedido', esc(fmtData(c.dataPedido || '—'))], ['Prometido', esc(fmtData(c.dataPrometida || '—'))], ['Entregue', esc(fmtData(c.dataEntrega || '—'))]]) : ''}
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
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma solicitação ainda.</div>'}</div>`);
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
    ${f.nota ? descricaoHtml(f.nota, 'Observações') : ''}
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
      f.receitaSemNotaMr !== undefined ? ['Parceria Co-Branding / MR', brl(f.receitaSemNotaMr)] : null,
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
  const [resumo, lanc, extrato, resumoDiariasFin, clientesFin, fornecedoresFin] = await Promise.all([
    api('/api/financeiro/resumo'), api('/api/lancamentos'), api('/api/financeiro/extrato'),
    api('/api/diarias/resumo').catch(() => null),
    can('clientes') ? api('/api/clientes').catch(() => ({ itens: [] })) : Promise.resolve({ itens: [] }),
    can('fornecedores') ? api('/api/fornecedores').catch(() => ({ itens: [] })) : Promise.resolve({ itens: [] }),
  ]);
  const fc = resumo.fluxoCaixa;
  const podeEditar = can('financeiro', 'edit');
  const pendentes = lanc.itens.filter((l) => !l.conciliadoCom);
  const filtroAba = (abaAtiva() && abaAtiva().params && abaAtiva().params.filtro) || {};
  const ordenarVencimento = (itens) => [...itens].sort((a, b) => String(a.vencimento || '9999-12-31').localeCompare(String(b.vencimento || '9999-12-31')));
  const hojeFin = new Date().toISOString().slice(0, 10);
  const estaVencida = (l) => l.status !== 'pago' && !!l.vencimento && l.vencimento < hojeFin;
  const rotuloParcela = (l) => (!l.grupoParcelamentoId ? ''
    : l.parcelaTipo === 'entrada' ? 'Entrada'
      : l.parcelaTipo === 'baixa_parcial' ? `Baixa parcial da parcela ${l.parcelaNumero}/${l.parcelaTotal}`
        : `Parcela ${l.parcelaNumero}/${l.parcelaTotal}`);
  const aplicarFiltroLanc = (itens) => ordenarVencimento(itens.filter((l) =>
    (!filtroAba.tipo || l.tipo === filtroAba.tipo) &&
    (!filtroAba.status || l.status === filtroAba.status) &&
    (!filtroAba.categoria || l.categoria === filtroAba.categoria) &&
    (!filtroAba.mes || String(l.pagoEm || l.competencia || l.vencimento || '').startsWith(filtroAba.mes)) &&
    (!filtroAba.vencidas || estaVencida(l)) &&
    (!filtroAba.grupoParcelamentoId || l.grupoParcelamentoId === filtroAba.grupoParcelamentoId) &&
    (!filtroAba.obraId || l.obraId === filtroAba.obraId)));
  const aReceberItens = aplicarFiltroLanc(lanc.itens.filter((l) => l.tipo === 'receita' && l.status === 'pendente'));
  const aPagarItens = aplicarFiltroLanc(lanc.itens.filter((l) => l.tipo === 'despesa' && l.status === 'pendente'));
  const lancamentosFiltrados = aplicarFiltroLanc(lanc.itens);
  const extratoPendentes = extrato.itens.filter((t) => !t.conciliada).length;
  const valorLanc = (l) => (l.tipo === 'ajuste_saldo' ? brl(l.valor)
    : `${['receita', 'aporte'].includes(l.tipo) ? '+' : '−'} ${brl(Math.abs(l.valor))}`);
  const cabecalho = (titulo) => `<div class="fin-cabecalho">
    <button type="button" class="fin-voltar" data-fin-voltar aria-label="Voltar ao menu do Financeiro">${icon('voltar')} Financeiro</button>
    <h2>${esc(titulo)}</h2></div>`;
  const itemLanc = (l) => `<button type="button" class="fin-item" data-fin-lancamento="${esc(l.id)}">
      <span class="fin-item-texto"><strong>${esc(l.descricao)}</strong>
      <small>${esc(l.obraId ? obraNome(l.obraId) : 'Empresa')}${rotuloParcela(l) ? ` · ${esc(rotuloParcela(l))}` : ''}${l.vencimento ? ` · vence ${fmtData(l.vencimento)}` : ''}</small></span>
      <span class="fin-item-valor">${valorLanc(l)}<small>${estaVencida(l) ? 'vencida · ' : ''}${esc(rotuloStatus(l.status))}${l.conciliadoCom ? ' · conciliado' : ''}</small></span>
      <span class="chevron" aria-hidden="true">${icon('avancar')}</span></button>`;
  const listaLanc = (itens, vazio) => (itens.length
    ? `<div class="fin-lista">${itens.map(itemLanc).join('')}</div>`
    : `<div class="vazio">${esc(vazio)}</div>`);

  const telas = {
    menu: () => `<h2>Financeiro</h2>
  <section class="metricas fin-metricas">
    ${[['Saldo em conta', brl(fc.dinheiroEmContaHoje ?? fc.saldoBancario), 'bancos'], ['A receber', brl(fc.aReceber), 'receber'], ['A pagar', brl(fc.aPagar), 'pagar'], ['Recebido', brl(fc.recebidoHistorico ?? fc.receitasPagas), 'lancamentos']].map(([r, v, t]) => `<button type="button" class="metrica metrica-acionavel" data-fin-tela="${t}"><span>${r}</span><strong>${v}</strong></button>`).join('')}
  </section>
  <nav class="fin-menu" aria-label="Áreas do Financeiro">
    ${[
      ['receber', 'Contas a receber', brl(fc.aReceber), `${aReceberItens.length} em aberto${aReceberItens.some(estaVencida) ? ` · ${aReceberItens.filter(estaVencida).length} vencida(s)` : ''}`],
      ['pagar', 'Contas a pagar', brl(fc.aPagar), `${aPagarItens.length} em aberto${aPagarItens.some(estaVencida) ? ` · ${aPagarItens.filter(estaVencida).length} vencida(s)` : ''}`],
      ['lancamentos', 'Lançamentos', String(lanc.itens.length), 'todos os registros'],
      ['fluxo', 'Fluxo de caixa', resumo.cicloCaixa && resumo.cicloCaixa.cicloDias !== null && resumo.cicloCaixa.cicloDias !== undefined ? fmtDias(resumo.cicloCaixa.cicloDias) : brl(fc.saldoBancario), 'ciclo e projeção'],
      ['obras', 'Por obra', String((resumo.porObra || []).length), 'resultado de cada obra'],
      ['dre', 'DRE', resumo.dre ? brl(resumo.dre.resultado) : '—', 'resultado e faturamento'],
      ['bancos', 'Contas e conciliação', String((resumo.contasBancarias || []).length), extratoPendentes ? `${extratoPendentes} do extrato a conciliar` : 'banco e extrato'],
      ['diarias', 'Diárias quinzenais', resumoDiariasFin ? brl(resumoDiariasFin.totalGeral.pendente) : '—', resumoDiariasFin ? `${resumoDiariasFin.totalGeral.dias} dias · pendente` : 'escala e diárias'], 
    ].map(([tela, titulo, valor, sub]) => `<button type="button" class="fin-menu-item" data-fin-tela="${tela}">
      <span class="fin-item-texto"><strong>${titulo}</strong><small>${sub}</small></span>
      <span class="fin-item-valor">${valor}</span><span class="chevron" aria-hidden="true">${icon('avancar')}</span></button>`).join('')}
    ${can('financeiro', 'create') ? `<button type="button" class="fin-menu-item fin-menu-novo" data-fin-tela="novo">
      <span class="fin-item-texto"><strong>Novo lançamento</strong><small>à vista ou parcelado</small></span>
      <span class="fin-novo-mais" aria-hidden="true">${icon('adicionar')}</span></button>` : ''}
  </nav>`,

    receber: () => `${cabecalho('Contas a receber')}
  <div class="cartao fin-total"><span>${filtroAba.vencidas ? 'Total vencido' : 'Total em aberto'}</span><strong>${brl(aReceberItens.reduce((soma, l) => soma + Math.abs(Number(l.valor || 0)), 0))}</strong></div>
  <div class="linha fin-filtros"><button type="button" class="${filtroAba.vencidas ? 'secundario' : ''}" data-fin-filtro-vencidas="receber:todas">Todas</button><button type="button" class="${filtroAba.vencidas ? '' : 'secundario'}" data-fin-filtro-vencidas="receber:vencidas">Vencidas</button></div>
  ${listaLanc(aReceberItens, filtroAba.vencidas ? 'Nenhuma conta a receber vencida.' : 'Nada a receber em aberto.')}`,

    pagar: () => `${cabecalho('Contas a pagar')}
  <div class="cartao fin-total"><span>${filtroAba.vencidas ? 'Total vencido' : 'Total em aberto'}</span><strong>${brl(aPagarItens.reduce((soma, l) => soma + Math.abs(Number(l.valor || 0)), 0))}</strong></div>
  <div class="linha fin-filtros"><button type="button" class="${filtroAba.vencidas ? 'secundario' : ''}" data-fin-filtro-vencidas="pagar:todas">Todas</button><button type="button" class="${filtroAba.vencidas ? '' : 'secundario'}" data-fin-filtro-vencidas="pagar:vencidas">Vencidas</button></div>
  ${listaLanc(aPagarItens, filtroAba.vencidas ? 'Nenhuma conta a pagar vencida.' : 'Nada a pagar em aberto.')}`,

    lancamentos: () => `${cabecalho(filtroAba.titulo || 'Lançamentos')}
  <div class="cartao fin-total"><span>Total filtrado</span><strong>${brl(lancamentosFiltrados.reduce((soma, l) => soma + (['receita', 'aporte'].includes(l.tipo) ? Number(l.valor || 0) : -Math.abs(Number(l.valor || 0))), 0))}</strong></div>
  ${listaLanc(lancamentosFiltrados, 'Nenhum lançamento neste filtro.')}`,

    diarias: () => `${cabecalho('Diárias quinzenais')}
  ${resumoDiariasFin ? `<div class="cartao fin-total"><span>Total pendente de diárias</span><strong>${brl(resumoDiariasFin.totalGeral.pendente)}</strong></div>
  ${detalhesHtml('Regra do pagamento', '<p class="texto-explicativo">Pagamento após os primeiros 15 dias e depois a cada 15 dias. O registro é feito pelo dono, não pelo funcionário. Diárias não geram conta a pagar automática.</p>')}
  ${resumoDiariasFin.pessoas.map((pessoa) => `<div class="cartao"><h3>${esc(pessoa.nome)}</h3>
    ${dadosLinhas([['Dias', `${pessoa.dias}`], ['Total', brl(pessoa.total)], ['Pago', brl(pessoa.pago)], ['Pendente', brl(pessoa.pendente)],
      ['Próximo pagamento', pessoa.proximoPagamento ? fmtData(pessoa.proximoPagamento) : (pessoa.cicloAConfirmar ? 'A confirmar' : '—')]])}
    ${pessoa.periodos.map((periodo) => dadosLinhas([[`${fmtData(periodo.inicio)} a ${fmtData(periodo.fim)}`, `${periodo.dias} dias · ${brl(periodo.total)} · pendente ${brl(periodo.pendente)} · pagamento ${fmtData(periodo.pagamentoEm)}`]])).join('')}
  </div>`).join('') || '<div class="vazio">Nenhuma diária registrada.</div>'}
  ${resumoDiariasFin.porObra.length ? `<div class="cartao"><h3>Por obra</h3>${dadosLinhas(resumoDiariasFin.porObra.map((o) => [`${o.obra} · ${o.dias} dias`, `${brl(o.total)} · pendente ${brl(o.pendente)}`]))}</div>` : ''}
  <p class="muted">Para registrar um dia ou marcar um período como pago, use RH / Controle de funcionários.</p>` : '<div class="vazio">Resumo de diárias indisponível.</div>'}`,
    lancamento: () => {
      const l = lanc.itens.find((x) => x.id === financeiroLancamentoId);
      if (!l) return `${cabecalho('Lançamento')}<div class="vazio">Lançamento não encontrado.</div>`;
      const grupoParcelas = l.grupoParcelamentoId
        ? lanc.itens.filter((x) => x.grupoParcelamentoId === l.grupoParcelamentoId)
          .sort((a, b) => (a.parcelaNumero - b.parcelaNumero) || String(a.vencimento || '').localeCompare(String(b.vencimento || '')))
        : [];
      const totalGrupo = grupoParcelas.reduce((soma, x) => soma + Math.abs(Number(x.valor || 0)), 0);
      const abertoGrupo = grupoParcelas.filter((x) => x.status !== 'pago').reduce((soma, x) => soma + Math.abs(Number(x.valor || 0)), 0);
      const baixadoGrupo = totalGrupo - abertoGrupo;
      return `<div class="fin-cabecalho">
    <button type="button" class="fin-voltar" data-fin-voltar-lista aria-label="Voltar à lista">${icon('voltar')} Voltar</button>
    <h2>${esc(truncarTexto(l.descricao, 90))}</h2></div>
  <div class="cartao"><div class="valor">${valorLanc(l)}</div>
    <p class="valor-rotulo">${esc(rotuloStatus(l.status))}${l.conciliadoCom ? ' · conciliado' : ''}</p>
    ${dadosLinhas([
      ['Obra', esc(l.obraId ? obraNome(l.obraId) : 'Empresa')],
      ['Tipo', esc(rotuloStatus(l.tipo))],
      l.categoria ? ['Categoria', esc(l.categoria)] : null,
      l.centroCusto ? ['Centro de custo', esc(l.centroCusto)] : null,
      l.competencia ? ['Competência', fmtData(l.competencia)] : null,
      l.vencimento ? ['Vencimento', fmtData(l.vencimento)] : null,
      l.pagoEm ? ['Pago/recebido em', fmtData(l.pagoEm)] : null,
      l.natureza ? ['Classificação', esc(String(l.natureza).toUpperCase())] : null,
      l.comportamento ? ['Comportamento', esc(rotuloStatus(l.comportamento))] : null,
      l.recorrente === 'sim' ? ['Recorrente', 'Sim'] : null,
      rotuloParcela(l) ? ['Parcela', esc(rotuloParcela(l))] : null,
      l.valorTotalParcelamento ? ['Valor total parcelado', brl(l.valorTotalParcelamento)] : null,
      estaVencida(l) ? ['Situação do vencimento', 'Vencida'] : null,
    ])}
    ${l.observacoes ? descricaoHtml(l.observacoes) : ''}
    ${podeEditar ? `<div class="linha acoes-registro">
      ${l.status !== 'pago'
        ? `<button type="button" data-fin-marcar-pago="${esc(l.id)}">${l.tipo === 'receita' ? 'Marcar recebido' : 'Marcar pago'}</button>`
        : `<button type="button" class="secundario" data-fin-reabrir="${esc(l.id)}">Reabrir</button>`}
    </div>` : ''}
    ${podeEditar && l.status !== 'pago' && ['receita', 'despesa'].includes(l.tipo) ? `<form class="fin-baixa-parcial" data-fin-baixa-parcial="${esc(l.id)}">
      <h3>Baixa parcial</h3>
      <div class="linha"><label>Valor baixado (R$)<input name="valor" type="number" step="0.01" min="0.01" inputmode="decimal" required></label>
      <label>Data da baixa<input name="pagoEm" type="date" value="${hojeFin}"></label></div>
      <button type="submit" class="secundario">Registrar baixa parcial</button></form>` : ''}
    ${acoesRegistro('lancamentos', l)}
  </div>
  ${grupoParcelas.length ? `<div class="cartao" style="margin-top:1rem"><h3>Parcelamento</h3>
    ${dadosGrade([
      ['Total do conjunto', brl(totalGrupo)],
      ['Em aberto', brl(abertoGrupo)],
      ['Baixado', brl(baixadoGrupo)],
      ['Lançamentos', String(grupoParcelas.length)],
    ])}
    <div class="fin-lista fin-grupo-lista">${grupoParcelas.map((parcela) => `<button type="button" class="fin-item ${parcela.id === l.id ? 'fin-item-atual' : ''}" data-fin-lancamento="${esc(parcela.id)}">
      <span class="fin-item-texto"><strong>${esc(rotuloParcela(parcela))}</strong><small>vence ${fmtData(parcela.vencimento)}${parcela.pagoEm ? ` · baixa ${fmtData(parcela.pagoEm)}` : ''}</small></span>
      <span class="fin-item-valor">${valorLanc(parcela)}<small>${estaVencida(parcela) ? 'vencida · ' : ''}${esc(rotuloStatus(parcela.status))}</small></span>
      <span class="chevron" aria-hidden="true">${icon('avancar')}</span></button>`).join('')}</div>
    ${podeEditar ? detalhesHtml('Editar conjunto', `<form data-fin-editar-grupo="${esc(l.grupoParcelamentoId)}">
      <label>Descrição<input name="descricao" required value="${esc(l.descricao)}"></label>
      <div class="linha"><label>Obra<select name="obraId"><option value="">Empresa (geral)</option>${obraOptions(l.obraId)}</select></label>
      <label>Competência<input name="competencia" type="date" value="${esc(l.competencia || '')}"></label></div>
      <div class="linha"><label>Categoria<input name="categoria" value="${esc(l.categoria || '')}"></label>
      <label>Centro de custo<input name="centroCusto" value="${esc(l.centroCusto || '')}"></label></div>
      <label>Observações<textarea name="observacoes" rows="2">${esc(l.observacoes || '')}</textarea></label>
      <p class="muted">Valor, vencimento e situação continuam individuais por parcela.</p>
      <button type="submit">Salvar conjunto</button></form>`) : ''}
    ${can('financeiro', 'delete') ? `<div class="linha acoes-registro"><button type="button" class="perigo" data-fin-excluir-grupo="${esc(l.grupoParcelamentoId)}">${icon('excluir')} Excluir conjunto</button></div>` : ''}
  </div>` : ''}`;
    },

    fluxo: () => `${cabecalho('Fluxo de caixa')}
  ${resumo.cicloCaixa ? cicloCaixaHtml(resumo.cicloCaixa, true) : ''}
  ${resumo.fluxoProjetado ? `<div class="cartao"><h3>Projeção</h3>
    ${resumo.fluxoProjetado.map((m) => `<div class="fin-projecao"><div class="item-resumo"><h3>${mesLabel(m.mes)}</h3><span class="item-valor">${brl(m.saldoProjetado)}</span></div>
      ${dadosGrade([
        ['Entradas previstas', `+ ${brl(m.entradas)}`],
        ['Saídas previstas', `- ${brl(m.saidas)}`],
        m.vencidosEntradas ? ['Vencidos a receber', `+ ${brl(m.vencidosEntradas)}`] : null,
        m.vencidosSaidas ? ['Vencidos a pagar', `- ${brl(m.vencidosSaidas)}`] : null,
      ])}</div>`).join('')}</div>` : ''}
  <div class="grade" style="margin-top:1rem">
    ${resumo.fluxo6Meses ? graficoFluxo(resumo.fluxo6Meses) : ''}
    ${resumo.despesasPorCategoria ? barrasValores('Despesas por categoria',
      resumo.despesasPorCategoria.map((c) => ({ rotulo: c.categoria, valor: c.valor })), 'Nenhuma despesa ainda.') : ''}
  </div>`,

    obras: () => `${cabecalho('Por obra')}
  <div class="grade">
    ${resumo.porObra.map((o) => `<div class="cartao"><div class="item-resumo"><h3><button type="button" class="botao-texto" data-fin-obra="${esc(o.obraId || '')}">${esc(o.obraNome)}</button></h3>${o.obraStatus ? chipsHtml([{ texto: rotuloStatus(o.obraStatus) }]) : ''}</div>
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
      <div class="barra-linha"><span>Impostos</span><strong>- ${brl(resumo.dre.impostos)}</strong></div>
      <div class="barra-linha"><span>Custo direto</span><strong>- ${brl(resumo.dre.custoDireto)}</strong></div>
      <div class="barra-linha"><span>Lucro bruto${resumo.dre.margemBrutaPercentual !== null ? ` (${resumo.dre.margemBrutaPercentual}%)` : ''}</span><strong>${brl(resumo.dre.lucroBruto)}</strong></div>
      <div class="barra-linha"><span>Despesas operacionais (OPEX)</span><strong>- ${brl(resumo.dre.despesasOperacionais)}</strong></div>
      <div class="barra-linha"><span>Resultado operacional</span><strong>${brl(resumo.dre.resultadoOperacional)}</strong></div>
      <div class="barra-linha"><span>CAPEX</span><strong>- ${brl(resumo.dre.capex)}</strong></div>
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
    ${can('financeiro', 'export') ? '<p><a class="btn" href="/api/financeiro/exportar.csv">Exportar lançamentos (CSV)</a></p>' : ''}</div>
  ${can('financeiro', 'create') ? `<form class="cartao" id="fconta" style="margin-top:1rem"><h3>Nova conta</h3>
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
      <p class="muted">${fmtData(t.data)}</p>
      ${podeEditar ? `<div class="extrato-edicao"><label>Descrição<input data-extrato-descricao="${esc(t.id)}" value="${esc(t.descricao)}"></label>
      <label>Valor<input data-extrato-valor="${esc(t.id)}" type="number" step="0.01" value="${esc(t.valor)}"></label>
      <label>Data<input data-extrato-data="${esc(t.id)}" type="date" value="${esc(t.data)}"></label>
      <button type="button" class="secundario" data-salvar-extrato="${esc(t.id)}">Salvar movimentação</button></div>` : ''}
      ${t.conciliada ? '<span class="selo aprovada">conciliada</span>' : podeEditar
        ? `<span class="linha"><select id="sel-${t.id}">${pendentes.map((l) => `<option value="${l.id}">${esc(l.descricao)} (${brl(l.valor)})</option>`).join('')}</select>
           <button data-conciliar="${t.id}">Conciliar</button></span>` : '<span class="selo pendente">pendente</span>'}
      ${podeEditar ? `<div class="linha acoes-registro">
        ${t.conciliada ? `<button type="button" class="secundario" data-desconciliar="${esc(t.id)}">Desfazer conciliação</button>` : ''}
        ${can('financeiro', 'delete') ? `<button type="button" class="perigo" data-excluir-extrato="${esc(t.id)}">Excluir movimentação</button>` : ''}</div>` : ''}
    </div>`).join('')}</div>` : '<div class="vazio">Nenhum extrato importado.</div>'}`,

    novo: () => `${cabecalho('Novo lançamento')}
  <form class="cartao" id="f">
    <div class="fin-forma-opcoes" role="group" aria-label="Forma de pagamento">
      <button type="button" data-fin-forma-opcao="avista" aria-pressed="true">À vista</button>
      <button type="button" data-fin-forma-opcao="parcelado" aria-pressed="false">Parcelado</button>
    </div>
    <select name="forma" id="fin-forma" class="campo-oculto" tabindex="-1" aria-hidden="true"><option value="avista">À vista</option><option value="parcelado">Parcelado</option></select>
    <div class="linha"><label>Tipo<select name="tipo"><option value="despesa">Despesa / a pagar</option><option value="receita">Receita / a receber</option></select></label>
    <label>Obra<select name="obraId"><option value="">Empresa (geral)</option>${obraOptions()}</select></label></div>
    <label>Descrição<input name="descricao" required></label>
    <div class="linha"><label>Valor total (R$)<input name="valor" id="fin-valor-total" type="number" step="0.01" min="0.01" inputmode="decimal" required></label>
    <label>Competência<input name="competencia" type="date"></label>
    <label>Vencimento<input name="vencimento" id="fin-vencimento" type="date"></label></div>
    <div id="fin-avista">
      <div class="linha"><label>Situação<select name="status"><option value="pendente">Pendente</option><option value="pago">Pago/recebido</option></select></label>
      <label>Pago/recebido em<input name="pagoEm" type="date"></label></div>
    </div>
    <div id="fin-parcelado" hidden>
      <div class="linha"><label>Entrada (R$)<input name="entradaValor" id="fin-entrada-valor" type="number" step="0.01" min="0" inputmode="decimal" value="0"></label>
      <label>Vencimento da entrada<input name="entradaVencimento" type="date"></label>
      <label class="check"><input name="entradaPaga" type="checkbox"> Entrada já paga/recebida</label></div>
      <div class="linha"><label>Quantidade de parcelas<input name="quantidadeParcelas" id="fin-qtd-parcelas" type="number" step="1" min="1" max="120" inputmode="numeric" value="2"></label>
      <label>Primeiro vencimento<input name="primeiroVencimento" id="fin-primeiro-vencimento" type="date"></label>
      <label>Intervalo<select name="intervaloMeses" id="fin-intervalo"><option value="1">Mensal</option><option value="2">A cada 2 meses</option><option value="3">Trimestral</option><option value="6">Semestral</option><option value="12">Anual</option></select></label></div>
      <button type="button" class="secundario" id="fin-gerar-parcelas">Gerar parcelas</button>
      <p class="muted" id="fin-parcelas-resumo">Confira valor e vencimento de cada parcela antes de salvar.</p>
      <div id="fin-parcelas-lista" class="fin-parcelas-lista"></div>
    </div>
    <div class="linha"><label>Categoria<input name="categoria" placeholder="Material, mão de obra, medição"></label>
    <label>Centro de custo<input name="centroCusto" placeholder="Obra, escritório, frota"></label></div>
    <div class="linha"><label>Conta bancária<select name="contaBancariaId"><option value="">Não vincular</option>${(resumo.contasBancarias || []).map((c) => `<option value="${esc(c.id)}">${esc(c.banco)}</option>`).join('')}</select></label>
    <label>Cliente<select name="clienteId"><option value="">Não vincular</option>${clientesFin.itens.map((c) => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select></label>
    <label>Fornecedor<select name="fornecedorId"><option value="">Não vincular</option>${fornecedoresFin.itens.map((c) => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select></label></div>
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
      abrirFinanceiro(financeiroTela);
    };
  });
  document.querySelectorAll('button[data-fin-voltar]').forEach((b) => {
    b.onclick = () => {
      financeiroTela = 'menu';
      financeiroLancamentoId = null;
      abrirFinanceiro('menu');
    };
  });
  document.querySelectorAll('button[data-fin-obra]').forEach((b) => { b.onclick = () => { if (b.dataset.finObra) abrirObra(b.dataset.finObra); }; });
  document.querySelectorAll('button[data-fin-lancamento]').forEach((b) => {
    b.onclick = () => {
      financeiroScrollLista = window.scrollY;
      financeiroVoltarPara = financeiroTela;
      financeiroLancamentoId = b.dataset.finLancamento;
      financeiroTela = 'lancamento';
      const lancamento = lanc.itens.find((x) => x.id === financeiroLancamentoId);
      abrirFinanceiro('lancamento', financeiroLancamentoId, lancamento && lancamento.descricao);
    };
  });
  document.querySelectorAll('button[data-fin-voltar-lista]').forEach((b) => {
    b.onclick = () => {
      financeiroTela = financeiroVoltarPara || 'lancamentos';
      financeiroLancamentoId = null;
      abrirFinanceiro(financeiroTela);
    };
  });
  document.querySelectorAll('button[data-fin-marcar-pago]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/lancamentos/${b.dataset.finMarcarPago}`, { method: 'PATCH', body: { status: 'pago' } }); vFinanceiro(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('button[data-fin-reabrir]').forEach((b) => {
    b.onclick = async () => { try { await api(`/api/lancamentos/${b.dataset.finReabrir}`, { method: 'PATCH', body: { status: 'pendente', pagoEm: '' } }); vFinanceiro(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('button[data-fin-filtro-vencidas]').forEach((b) => {
    b.onclick = () => {
      const [tela, filtro] = b.dataset.finFiltroVencidas.split(':');
      financeiroTela = tela;
      abrirFinanceiro(tela, null, '', filtro === 'vencidas' ? { vencidas: true } : {});
    };
  });
  document.querySelectorAll('form[data-fin-baixa-parcial]').forEach((formBaixa) => {
    formBaixa.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const dados = formData(formBaixa);
        await api(`/api/lancamentos/${formBaixa.dataset.finBaixaParcial}/baixa-parcial`, {
          method: 'POST', body: { valor: Number(dados.valor), pagoEm: dados.pagoEm },
        });
        showOk('Baixa parcial registrada. O restante continua pendente.');
        vFinanceiro();
      } catch (err) { showError(err); }
    };
  });
  document.querySelectorAll('form[data-fin-editar-grupo]').forEach((formGrupo) => {
    formGrupo.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api(`/api/lancamentos/parcelamento/${formGrupo.dataset.finEditarGrupo}`, { method: 'PATCH', body: formData(formGrupo) });
        showOk('Conjunto parcelado atualizado.');
        vFinanceiro();
      } catch (err) { showError(err); }
    };
  });
  document.querySelectorAll('button[data-fin-excluir-grupo]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Excluir todo o conjunto parcelado?')) return;
      try {
        const exclusao = await api(`/api/lancamentos/parcelamento/${b.dataset.finExcluirGrupo}`, { method: 'DELETE' });
        toast('Conjunto parcelado excluído.', 'ok', exclusao.desfazer ? { rotulo: 'Desfazer', executar: async () => { await api(exclusao.desfazer, { method: 'POST', body: {} }); vFinanceiro(); } } : null);
        financeiroTela = 'lancamentos'; financeiroLancamentoId = null;
        abrirFinanceiro('lancamentos');
        const abaLista = abaAtiva(); if (abaLista) renderizarAba(abaLista, true);
      } catch (err) { showError(err); }
    };
  });
  const f = document.getElementById('f');
  if (f && financeiroTela === 'novo') {
    const forma = document.getElementById('fin-forma');
    const blocoAvista = document.getElementById('fin-avista');
    const blocoParcelado = document.getElementById('fin-parcelado');
    const listaParcelas = document.getElementById('fin-parcelas-lista');
    const resumoParcelas = document.getElementById('fin-parcelas-resumo');
    const somarMeses = (iso, meses) => {
      const [ano, mes, dia] = iso.split('-').map(Number);
      const alvo = new Date(Date.UTC(ano, mes - 1 + meses, 1));
      const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
      alvo.setUTCDate(Math.min(dia, ultimoDia));
      return alvo.toISOString().slice(0, 10);
    };
    const atualizarResumoParcelas = () => {
      const total = Number(document.getElementById('fin-valor-total').value || 0);
      const entrada = Number(document.getElementById('fin-entrada-valor').value || 0);
      const soma = [...listaParcelas.querySelectorAll('[data-parcela-valor]')]
        .reduce((acc, input) => acc + Number(input.value || 0), entrada);
      resumoParcelas.textContent = `Entrada + parcelas: ${brl(soma)} de ${brl(total)}.`;
    };
    const gerarParcelas = (silencioso = false) => {
      const total = Number(document.getElementById('fin-valor-total').value || 0);
      const entrada = Number(document.getElementById('fin-entrada-valor').value || 0);
      const quantidade = Math.trunc(Number(document.getElementById('fin-qtd-parcelas').value || 0));
      const primeiro = document.getElementById('fin-primeiro-vencimento').value
        || document.getElementById('fin-vencimento').value;
      const intervalo = Number(document.getElementById('fin-intervalo').value || 1);
      if (!(total > 0) || quantidade < 1 || quantidade > 120 || entrada < 0 || entrada >= total || !primeiro) {
        listaParcelas.innerHTML = '<p class="muted">Informe o valor total para ver a prévia de cada parcela, com valor, vencimento e situação editáveis.</p>';
        resumoParcelas.textContent = 'Confira valor e vencimento de cada parcela antes de salvar.';
        if (!silencioso) showError(new Error('Informe valor total, entrada menor que o total, quantidade de parcelas e primeiro vencimento.'));
        return false;
      }
      const centavos = Math.round((total - entrada) * 100);
      const baseCentavos = Math.floor(centavos / quantidade);
      const resto = centavos - baseCentavos * quantidade;
      listaParcelas.innerHTML = Array.from({ length: quantidade }, (_, i) => {
        const valor = (baseCentavos + (i < resto ? 1 : 0)) / 100;
        return `<div class="fin-parcela-linha">
          <strong>Parcela ${i + 1}/${quantidade}</strong>
          <label>Valor (R$)<input data-parcela-valor type="number" step="0.01" min="0.01" inputmode="decimal" required value="${valor.toFixed(2)}"></label>
          <label>Vencimento<input data-parcela-vencimento type="date" required value="${somarMeses(primeiro, i * intervalo)}"></label>
          <label>Situação<select data-parcela-status><option value="pendente">Pendente</option><option value="pago">Pago/recebido</option></select></label>
        </div>`;
      }).join('');
      listaParcelas.querySelectorAll('[data-parcela-valor]').forEach((input) => { input.oninput = atualizarResumoParcelas; });
      atualizarResumoParcelas();
      return true;
    };
    const hojeLocal = new Date();
    const hojeIsoLocal = `${hojeLocal.getFullYear()}-${String(hojeLocal.getMonth() + 1).padStart(2, '0')}-${String(hojeLocal.getDate()).padStart(2, '0')}`;
    if (!document.getElementById('fin-vencimento').value) document.getElementById('fin-vencimento').value = hojeIsoLocal;
    if (!document.getElementById('fin-primeiro-vencimento').value) document.getElementById('fin-primeiro-vencimento').value = document.getElementById('fin-vencimento').value;
    const entradaVencimento = f.querySelector('[name="entradaVencimento"]');
    if (entradaVencimento && !entradaVencimento.value) entradaVencimento.value = hojeIsoLocal;
    const alternarForma = () => {
      const parcelado = forma.value === 'parcelado';
      blocoParcelado.hidden = !parcelado;
      blocoAvista.hidden = parcelado;
      document.querySelectorAll('[data-fin-forma-opcao]').forEach((botao) => {
        const ativo = botao.dataset.finFormaOpcao === forma.value;
        botao.classList.toggle('ativo', ativo);
        botao.setAttribute('aria-pressed', ativo ? 'true' : 'false');
      });
      if (parcelado) gerarParcelas(true);
    };
    forma.onchange = alternarForma;
    document.querySelectorAll('[data-fin-forma-opcao]').forEach((botao) => {
      botao.onclick = () => {
        forma.value = botao.dataset.finFormaOpcao;
        alternarForma();
        if (forma.value === 'parcelado') blocoParcelado.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });
    document.getElementById('fin-gerar-parcelas').onclick = () => gerarParcelas(false);
    ['fin-valor-total', 'fin-entrada-valor', 'fin-qtd-parcelas', 'fin-primeiro-vencimento', 'fin-intervalo'].forEach((id) => {
      const campo = document.getElementById(id);
      campo.addEventListener('change', () => { if (forma.value === 'parcelado') gerarParcelas(true); });
      campo.addEventListener('input', () => { if (forma.value === 'parcelado') gerarParcelas(true); });
    });
    alternarForma();
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const dados = formData(f);
        if (dados.forma === 'parcelado') {
          if (!listaParcelas.children.length && !gerarParcelas()) return;
          const parcelas = [...listaParcelas.querySelectorAll('.fin-parcela-linha')].map((linha) => ({
            valor: Number(linha.querySelector('[data-parcela-valor]').value),
            vencimento: linha.querySelector('[data-parcela-vencimento]').value,
            status: linha.querySelector('[data-parcela-status]').value,
          }));
          await api('/api/lancamentos/parcelado', { method: 'POST', body: {
            ...dados, valorTotal: Number(dados.valor), entradaValor: Number(dados.entradaValor || 0),
            quantidadeParcelas: Number(dados.quantidadeParcelas), intervaloMeses: Number(dados.intervaloMeses || 1),
            entradaPaga: !!f.querySelector('[name="entradaPaga"]').checked, parcelas,
          } });
          showOk('Lançamento parcelado salvo.');
        } else {
          await api('/api/lancamentos', { method: 'POST', body: dados });
        }
        financeiroTela = 'lancamentos'; buscaCache.em = 0;
        const abaNovo = abaAtiva(); if (abaNovo && abaNovo.chave === 'financeiro:novo') await fecharAba(abaNovo.id);
        abrirFinanceiro('lancamentos');
        const abaLista = abaAtiva(); if (abaLista) renderizarAba(abaLista, true);
      } catch (err) { showError(err); }
    };
  }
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
      try { const exclusao = await api(`/api/financeiro/extrato/${b.dataset.excluirExtrato}`, { method: 'DELETE' }); toast('Movimentação excluída.', 'ok', exclusao.desfazer ? { rotulo: 'Desfazer', executar: async () => { await api(exclusao.desfazer, { method: 'POST', body: {} }); vFinanceiro(); } } : null); financeiroTela = 'bancos'; vFinanceiro(); } catch (err) { showError(err); }
    };
  });
  document.querySelectorAll('button[data-salvar-extrato]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.salvarExtrato;
      try {
        await api(`/api/financeiro/extrato/${id}`, { method: 'PATCH', body: {
          descricao: document.querySelector(`[data-extrato-descricao="${id}"]`).value,
          valor: Number(document.querySelector(`[data-extrato-valor="${id}"]`).value),
          data: document.querySelector(`[data-extrato-data="${id}"]`).value,
        } });
        showOk('Movimentação atualizada.'); financeiroTela = 'bancos'; vFinanceiro();
      } catch (err) { showError(err); }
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
  ${can('estoque', 'create') ? `<form class="cartao" id="f"><h3>Novo insumo</h3>
    <label>Material<input name="nome" required placeholder="Ex.: cimento CP-II 50kg"></label>
    <div class="linha"><label>Quantidade<input name="quantidade" type="number" step="0.01" min="0"></label>
    <label>Unidade<input name="unidade" placeholder="sacos, m³, un"></label>
    <label>Estoque mínimo<input name="estoqueMinimo" type="number" step="0.01" min="0"></label>
    <label>Custo unitário (R$)<input name="custoUnitario" type="number" step="0.01" min="0" placeholder="Para o ciclo de caixa"></label></div>
    <div class="linha"><label>Categoria<input name="categoria" placeholder="Estrutura, acabamento"></label>
    <label>Obra<select name="obraId"><option value="">Estoque geral</option>${obraOptions()}</select></label></div>
    <label>Local<input name="local" placeholder="Almoxarifado, canteiro"></label>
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
    ${can('estoque', 'create') ? `<form class="ajustar-estoque linha" data-id="${i.id}">
      <input name="quantidade" type="number" step="0.01" min="0" value="${esc(i.quantidade)}" aria-label="Nova quantidade">
      <button class="secundario">Atualizar qtd.</button></form>` : ''}
    ${acoesRegistro('estoque', i)}
  </div>`; }).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhum insumo no estoque ainda.</div>'}</div>`);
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
    ${can('cotacoes', 'create') ? `<form class="cartao" id="f"><h3>Nova cotação</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <label>Item<input name="item" required placeholder="Ex.: cimento CP-II 50kg (100 sacos)"></label>
    <div class="linha"><label>Fornecedor<input name="fornecedorNome" list="fornecedoresLista" required>
      <datalist id="fornecedoresLista">${fornecedores.itens.map((x) => `<option value="${esc(x.nome)}">`).join('')}</datalist></label>
    <label>Valor total (R$)<input name="valor" type="number" step="0.01" min="0" required></label>
    <label>Prazo (dias)<input name="prazoDias" type="number" min="0"></label></div>
    <label>Condições<input name="condicoes" placeholder="Frete, pagamento, validade"></label>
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
        c.garantiaAte ? ['Garantia até', esc(fmtData(c.garantiaAte))] : (c.garantiaMeses ? ['Garantia', `${esc(c.garantiaMeses)} mês(es)`] : null),
      ])}
      ${(c.aditivos || []).map((a) => `<form class="aditivo-editar" data-contrato="${esc(c.id)}" data-aditivo="${esc(a.id || '')}">
      <h4>Aditivo · ${fmtData(a.data)}</h4>
      <label>Descrição<input name="descricao" value="${esc(a.descricao || '')}" ${can('contratos', 'edit') ? '' : 'disabled'}></label>
      <div class="linha"><label>Impacto no valor<input name="valorImpacto" type="number" step="0.01" value="${esc(a.valorImpacto ?? 0)}" ${can('contratos', 'edit') ? '' : 'disabled'}></label>
      <label>Prazo (dias)<input name="prazoDias" type="number" value="${esc(a.prazoDias ?? 0)}" ${can('contratos', 'edit') ? '' : 'disabled'}></label>
      <label>Data<input name="data" type="date" value="${esc(a.data || '')}" ${can('contratos', 'edit') ? '' : 'disabled'}></label></div>
      ${can('contratos', 'edit') ? '<button class="secundario">Salvar aditivo</button>' : ''}
      ${can('contratos', 'delete') ? `<button type="button" class="perigo" data-excluir-aditivo="${esc(c.id)}:${esc(a.id || '')}">Excluir aditivo</button>` : ''}
    </form>`).join('')}
      <div class="chips"><span class="selo ${esc(c.status)}">${esc(rotuloStatus(c.status))}</span></div>
      ${can('cotacoes', 'approve') && c.status !== 'escolhida' ? `<div style="margin-top:.6rem"><button data-escolher="${c.id}">Escolher esta</button></div>` : ''}
      ${acoesRegistro('cotacoes', c)}
    </div>`).join('')}</div>`; }).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma cotação ainda.</div>'}`);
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
  ${can('tarefas', 'create') ? `<form class="cartao" id="f"><h3>Nova tarefa</h3>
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
      ['Prazo', esc(fmtData(t.prazo || '—'))],
      ['Prioridade', esc(t.prioridade || 'normal')],
    ])}
    ${descricaoHtml(t.descricao, 'Detalhes')}
    <div class="chips"><span class="selo ${t.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(rotuloStatus(t.status))}</span></div>
    ${can('tarefas', 'edit') && t.status !== 'concluida' ? `<div class="linha" style="margin-top:.6rem">
      ${t.status === 'pendente' ? `<button class="secundario" data-tarefa="${t.id}" data-status="em andamento">Começar</button>` : ''}
      <button data-tarefa="${t.id}" data-status="concluida">Concluir</button></div>` : ''}
    ${acoesRegistro('tarefas', t)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma tarefa ainda.</div>'}</div>`);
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
    ${can('medicoes', 'create') ? `<form class="cartao" id="f"><h3>Nova medição</h3>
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
      m.garantiaAte ? ['Garantia até', esc(fmtData(m.garantiaAte))] : (m.garantiaMeses ? ['Garantia', `${esc(m.garantiaMeses)} mês(es)`] : null),
    ])}
    ${descricaoHtml(m.observacoes)}
    <div class="chips"><span class="selo ${m.status === 'aprovada' ? 'aprovada' : m.status === 'paga' ? 'pago' : 'pendente'}">${esc(rotuloStatus(m.status))}</span></div>
    ${can('medicoes', 'approve') && m.status === 'pendente' ? `<div style="margin-top:.6rem"><button data-aprovar="${m.id}">Aprovar e gerar a receber</button></div>` : ''}
    ${can('medicoes', 'approve') && m.status === 'aprovada' ? `<div style="margin-top:.6rem"><button class="secundario" data-paga="${m.id}">Marcar como paga</button></div>` : ''}
    ${acoesRegistro('medicoes', m)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma medição ainda.</div>'}</div>`);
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
  ${can('documentos', 'create') ? `<form class="cartao" id="f"><h3>Enviar documento</h3>
    <label>Obra<select name="obraId" required>${obraOptions()}</select></label>
    <div class="linha"><label>Título<input name="titulo" required placeholder="Ex.: alvará da obra"></label>
    <label>Tipo<select name="tipo">
      <option value="alvara">Alvará</option><option value="art_rrt">ART/RRT</option>
      <option value="habite_se">Habite-se</option><option value="memorial_descritivo">Memorial descritivo</option>
      <option value="projeto_executivo">Projeto executivo</option><option value="as_built">As Built</option>
      <option value="licenca_certificado">Licença/certificado</option><option value="contrato">Contrato</option>
      <option value="outro">Outro</option></select></label></div>
    <div class="linha"><label>Número<input name="numero" placeholder="Nº do alvará/ART"></label>
    <label>Responsável<input name="responsavel"></label>
    <label>Validade<input name="validade" type="date"></label></div>
    <div class="linha"><label>Status<select name="statusDocumento"><option value="vigente">Vigente</option><option value="em_analise">Em análise</option><option value="aprovado">Aprovado</option><option value="vencido">Vencido</option><option value="substituido">Substituído</option></select></label>
    <label>Revisão<input name="revisao" placeholder="R00, R01"></label></div>
    <label>Arquivo (PDF ou foto, até 5 MB)<input name="arquivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label>
    <label>Observações<textarea name="observacoes" rows="2"></textarea></label>
    <button>Enviar documento</button></form>` : ''}
  ${itens.some((d) => d.vencido || d.vencendo) ? `<div class="cartao alerta"><h3>Documentos legais vencendo/vencidos</h3>
    ${dadosLinhas(itens.filter((d) => d.vencido || d.vencendo).map((d) => [d.titulo, `${esc(fmtData(d.validade))}<small> · ${d.vencido ? 'vencido' : `em ${d.diasParaVencer} dia(s)`}</small>`]))}</div>` : ''}
  <div class="grade">${itens.map((d) => `<div class="cartao ${d.vencido || d.vencendo ? 'alerta' : ''}"><h3>${esc(d.titulo)}</h3>
    ${dadosLinhas([
      ['Obra', esc(d.obraId ? obraNome(d.obraId) : 'Empresa')],
      ['Tipo', esc(String(d.tipo || '').replaceAll('_', ' '))],
      d.valor ? ['Valor', brl(d.valor)] : null,
      d.numero ? ['Número', esc(d.numero)] : null,
      d.responsavel ? ['Responsável', esc(d.responsavel)] : null,
      d.validade ? ['Validade', `${esc(fmtData(d.validade))}${d.vencido ? '<small> · vencido</small>' : d.vencendo ? `<small> · vence em ${d.diasParaVencer} dia(s)</small>` : ''}`] : null,
      d.revisao ? ['Revisão', esc(d.revisao)] : null,
      d.criadoPor ? ['Enviado por', esc(d.criadoPor)] : null,
    ])}
    ${chipsHtml([{ texto: rotuloStatus(d.statusDocumento || 'vigente'), classe: d.vencido ? 'recusada' : d.vencendo ? 'pendente' : 'aprovada' }])}
    ${descricaoHtml(d.observacoes)}
    ${d.arquivo ? `<a class="btn" href="/uploads/${esc(d.arquivo)}" target="_blank" rel="noopener">Abrir arquivo</a>` : '<span class="muted">Sem arquivo anexado.</span>'}
    ${acoesRegistro('documentos', d)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhum documento ainda.</div>'}</div>`);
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
  const dados = await api('/api/orcamentos');
  const aba = abaAtiva();
  const params = (aba && aba.params) || {};
  const selecionadaId = params.obraId || (dados.obras.find((o) => /andamento/i.test(o.obra.status || '')) || dados.obras[0] || {}).obra?.id;
  const atual = dados.obras.find((o) => o.obra.id === selecionadaId) || dados.obras[0];
  if (!atual) { content('<h2>Orçamento</h2><div class="vazio">Nenhuma obra cadastrada.</div>'); return; }
  const vigente = atual.versaoVigente;
  const podeEditar = can('orcamento', 'edit') || can('orcamento', 'create');
  const comercial = me.cargo === 'comercial';
  let itens = JSON.parse(JSON.stringify((vigente && vigente.itens) || []));
  const itemHtml = (item, indice) => `<div class="orcamento-item" draggable="${podeEditar}" data-indice="${indice}">
    <div class="orcamento-item-topo"><strong>${indice + 1}</strong><span class="orcamento-subtotal">${brl(item.subtotal || 0)}</span></div>
    <label>Descrição<input data-campo="descricao" value="${esc(item.descricao || '')}" ${podeEditar ? '' : 'disabled'}></label>
    <div class="orcamento-campos">
      <label>Categoria<input data-campo="categoria" value="${esc(item.categoria || '')}" ${podeEditar ? '' : 'disabled'}></label>
      <label>Quantidade<input data-campo="quantidade" type="number" step="0.01" min="0" inputmode="decimal" value="${esc(item.quantidade ?? 1)}" ${podeEditar ? '' : 'disabled'}></label>
      <label>Unidade<input data-campo="unidade" value="${esc(item.unidade || 'un')}" ${podeEditar ? '' : 'disabled'}></label>
      ${comercial ? '' : `<label>Preço unitário<input data-campo="precoUnitario" type="number" step="0.01" min="0" inputmode="decimal" value="${esc(item.precoUnitario ?? 0)}" ${podeEditar ? '' : 'disabled'}></label>
      <label>BDI (%)<input data-campo="bdiPercentual" type="number" step="0.01" min="0" inputmode="decimal" value="${esc(item.bdiPercentual ?? 0)}" ${podeEditar ? '' : 'disabled'}></label>`}
    </div>
    ${podeEditar ? `<div class="linha acoes-registro">
      <button type="button" class="secundario" data-mover="-1" aria-label="Mover item para cima">Subir</button>
      <button type="button" class="secundario" data-mover="1" aria-label="Mover item para baixo">Descer</button>
      <button type="button" class="perigo" data-remover-item>Remover</button>
    </div>` : ''}
  </div>`;
  const valores = atual.valores || {};
  content(`<h2>Orçamento</h2>
  <label class="seletor-obra">Obra<select id="orcObra">${dados.obras.map((o) => `<option value="${esc(o.obra.id)}" ${o.obra.id === atual.obra.id ? 'selected' : ''}>${esc(o.obra.nome)}</option>`).join('')}</select></label>
  <section class="metricas orcamento-valores">
    <button type="button" class="metrica metrica-acionavel" data-orc-destino="orcamento"><span>Orçado</span><strong data-total-orcado>${brl(valores.orcado)}</strong><small>versão vigente</small></button>
    ${comercial ? '' : `<button type="button" class="metrica metrica-acionavel" data-orc-destino="contratos"><span>Contratado</span><strong>${brl(valores.contratado)}</strong><small>contratos e aditivos</small></button>
    <button type="button" class="metrica metrica-acionavel" data-orc-destino="medicoes"><span>Medido</span><strong>${brl(valores.medido)}</strong><small>medições aprovadas</small></button>
    <button type="button" class="metrica metrica-acionavel" data-orc-destino="financeiro"><span>Realizado</span><strong>${brl(valores.realizado)}</strong><small>despesas pagas</small></button>`}
  </section>
  ${podeEditar ? `<form class="cartao orcamento-valor-geral" id="orcValorGeralForm">
    <label>Valor geral do orçamento (R$)<input id="orcValorGeral" type="number" step="0.01" min="0" inputmode="decimal" required value="${Number(valores.orcado || 0).toFixed(2)}"></label>
    <button type="submit">Salvar valor geral</button>
    <p class="muted">Salvar cria uma nova versão do orçamento. Com vários itens, altere os itens abaixo.</p>
  </form>` : ''}
  ${atual.orcamento && atual.orcamento.divergenciaMigracao ? `<div class="cartao"><h3>Divergência de migração registrada</h3>${dadosLinhas([['Valor geral legado', brl(atual.orcamento.valorGeralLegado)], ['Diferença para itens', brl(atual.orcamento.divergenciaMigracao)]])}</div>` : ''}
  <section class="cartao orcamento-editor">
    <div class="item-resumo"><h3>Itens da versão vigente</h3>${vigente ? chipsHtml([{ texto: `Versão ${vigente.numero}`, classe: 'aprovada' }]) : chipsHtml([{ texto: 'Sem versão', classe: 'pendente' }])}</div>
    <div id="orcItens">${itens.map(itemHtml).join('') || '<div class="vazio">Nenhum item nesta versão.</div>'}</div>
    <div class="orcamento-totais" aria-live="polite">
      ${comercial ? '' : `<div class="barra-linha"><span>Custo</span><strong data-total-custo>${brl(vigente && vigente.totais ? vigente.totais.custo : 0)}</strong></div>
      <div class="barra-linha"><span>BDI</span><strong data-total-bdi>${brl(vigente && vigente.totais ? vigente.totais.bdi : 0)}</strong></div>`}
      <div class="barra-linha"><span>Preço final</span><strong data-total-preco>${brl(vigente && vigente.totais ? vigente.totais.preco : valores.orcado)}</strong></div>
      ${comercial ? '' : `<div class="barra-linha"><span>Saldo orçado menos realizado</span><strong data-total-saldo>${brl(valores.saldoOrcadoRealizado)}</strong></div>`}
    </div>
    ${podeEditar ? `<button type="button" class="secundario" id="orcAdicionar">${icon('adicionar')} Adicionar item</button>
    <label>Motivo da revisão<input id="orcMotivo" placeholder="Informe o motivo da alteração"></label>
    <label>Tipo<select id="orcTipo"><option value="revisao">Revisão</option><option value="aditivo">Aditivo</option></select></label>
    <div class="linha"><button type="button" id="orcSalvar">Salvar revisão</button>
    ${can('orcamento', 'export') ? '<a class="btn secundario" href="/api/orcamento/exportar.csv">Exportar CSV</a>' : ''}</div>
    <p class="muted" data-orc-estado>Alterações ainda não salvas aparecem nos totais acima.</p>` : ''}
  </section>
  <section class="cartao"><h3>Histórico de versões</h3>
    ${(atual.versoes || []).slice().reverse().map((v) => `<div class="versao-linha">
      <div class="item-resumo"><strong>Versão ${esc(v.numero)} · ${esc(rotuloStatus(v.tipo))}</strong>${chipsHtml([{ texto: rotuloStatus(v.status), classe: v.status === 'vigente' ? 'aprovada' : 'pendente' }])}</div>
      ${dadosLinhas([
        ['Autor', esc(v.autorNome || '—')],
        ['Data', fmtData(v.criadoEm)],
        v.motivo ? ['Motivo', esc(v.motivo)] : null,
        ['Preço', brl(v.totais && v.totais.preco)],
        v.diferenca ? ['Diferença para anterior', brl(v.diferenca.diferencaTotal)] : null,
        v.diferenca ? ['Itens adicionados / removidos / alterados', `${v.diferenca.adicionados.length} / ${v.diferenca.removidos.length} / ${v.diferenca.alterados.length}`] : null,
      ])}
      ${v.status === 'rascunho' && can('orcamento', 'approve') ? `<button type="button" data-aprovar-versao="${esc(v.id)}">Aprovar versão</button>` : ''}
    </div>`).join('') || '<p class="muted">Nenhuma versão registrada.</p>'}
  </section>`);
  const recalcular = () => {
    let custo = 0; let preco = 0;
    itens.forEach((item) => {
      const base = Number(item.quantidade || 0) * Number(item.precoUnitario || 0);
      item.subtotal = Math.round(base * (1 + Number(item.bdiPercentual || 0) / 100) * 100) / 100;
      custo += base; preco += item.subtotal;
    });
    document.querySelectorAll('.orcamento-item').forEach((el, i) => { const sub = el.querySelector('.orcamento-subtotal'); if (sub) sub.textContent = brl(itens[i].subtotal); });
    const set = (sel, valor) => { const el = document.querySelector(sel); if (el) el.textContent = brl(valor); };
    set('[data-total-custo]', custo); set('[data-total-bdi]', preco - custo); set('[data-total-preco]', preco); set('[data-total-orcado]', preco);
    set('[data-total-saldo]', preco - Number(valores.realizado || 0));
  };
  const ligarItens = () => {
    document.querySelectorAll('.orcamento-item').forEach((el) => {
      const indice = Number(el.dataset.indice);
      el.querySelectorAll('[data-campo]').forEach((campo) => {
        campo.oninput = () => {
          itens[indice][campo.dataset.campo] = ['quantidade', 'precoUnitario', 'bdiPercentual'].includes(campo.dataset.campo) ? Number(campo.value || 0) : campo.value;
          recalcular();
        };
      });
      el.querySelectorAll('[data-mover]').forEach((botao) => {
        botao.onclick = () => {
          const destino = indice + Number(botao.dataset.mover);
          if (destino < 0 || destino >= itens.length) return;
          [itens[indice], itens[destino]] = [itens[destino], itens[indice]];
          redesenharItens();
        };
      });
      const remover = el.querySelector('[data-remover-item]');
      if (remover) remover.onclick = () => { itens.splice(indice, 1); redesenharItens(); };
      el.ondragstart = (e) => e.dataTransfer.setData('text/plain', String(indice));
      el.ondragover = (e) => e.preventDefault();
      el.ondrop = (e) => {
        e.preventDefault();
        const origem = Number(e.dataTransfer.getData('text/plain'));
        if (Number.isNaN(origem) || origem === indice) return;
        const [movido] = itens.splice(origem, 1); itens.splice(indice, 0, movido); redesenharItens();
      };
    });
  };
  const redesenharItens = () => {
    document.getElementById('orcItens').innerHTML = itens.map(itemHtml).join('') || '<div class="vazio">Nenhum item nesta versão.</div>';
    ligarItens(); recalcular();
  };
  ligarItens(); recalcular();
  document.getElementById('orcObra').onchange = (e) => abrirSetor('orcamento', { obraId: e.target.value }, `Orçamento · ${obraNome(e.target.value)}`);
  document.querySelectorAll('[data-orc-destino]').forEach((botao) => {
    botao.onclick = () => {
      const destino = botao.dataset.orcDestino;
      if (destino === 'financeiro') abrirFinanceiro('lancamentos', null, '', { obraId: atual.obra.id, tipo: 'despesa', status: 'pago', titulo: `Realizado · ${atual.obra.nome}` });
      else if (destino !== 'orcamento') abrirSetor(destino, { filtro: { obraId: atual.obra.id } }, `${MODULE_LABELS[destino]} · ${atual.obra.nome}`);
    };
  });
  const formValorGeral = document.getElementById('orcValorGeralForm');
  if (formValorGeral) formValorGeral.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api(`/api/orcamentos/${atual.obra.id}/valor-geral`, { method: 'POST', body: { valor: Number(document.getElementById('orcValorGeral').value), motivo: 'Alteração do valor geral do orçamento.' } });
      showOk(r.versao.status === 'vigente' ? 'Orçamento atualizado.' : 'Orçamento salvo como rascunho para aprovação.');
      vOrcamento();
    } catch (err) { showError(err); }
  };
  const adicionar = document.getElementById('orcAdicionar');
  if (adicionar) adicionar.onclick = () => {
    itens.push({ itemId: `novo-${Date.now()}`, categoria: 'Geral', descricao: '', unidade: 'un', quantidade: 1, precoUnitario: 0, bdiPercentual: 0, subtotal: 0 });
    redesenharItens();
  };
  const salvar = document.getElementById('orcSalvar');
  if (salvar) salvar.onclick = async () => {
    const estado = document.querySelector('[data-orc-estado]');
    salvar.disabled = true; if (estado) estado.textContent = 'Salvando revisão.';
    try {
      const r = await api(`/api/orcamentos/${atual.obra.id}/revisao`, { method: 'POST', body: {
        itens, motivo: document.getElementById('orcMotivo').value, tipo: document.getElementById('orcTipo').value,
      } });
      showOk(r.versao.status === 'vigente' ? 'Revisão salva e vigente.' : 'Revisão salva como rascunho.');
      vOrcamento();
    } catch (err) { if (estado) estado.textContent = 'Erro ao salvar. Verifique os itens e tente novamente.'; showError(err); }
    finally { salvar.disabled = false; }
  };
  document.querySelectorAll('[data-aprovar-versao]').forEach((botao) => {
    botao.onclick = async () => {
      try { await api(`/api/orcamento-versoes/${botao.dataset.aprovarVersao}/aprovar`, { method: 'POST', body: {} }); showOk('Versão aprovada.'); vOrcamento(); }
      catch (err) { showError(err); }
    };
  });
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
  content(`<button class="secundario" id="voltar">${icon('voltar')} Obras</button>
  <div class="hero" style="margin-top:1rem"><h2>${esc(obra.nome)}</h2>
    ${dadosLinhas([
      ['Cliente', esc(obra.clienteNome || '—')],
      ['Endereço', esc(obra.endereco || '—')],
      obra.status ? ['Status', esc(obra.status)] : null,
      obra.responsavel ? ['Responsável', esc(obra.responsavel)] : null,
      obra.dataInicio ? ['Início', fmtData(obra.dataInicio)] : null,
    ])}
    ${linhaOrcamentoObra(obra, 'detalhe')}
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
      <div class="barra"><div style="width:${Number(e.percentual || 0)}%"></div></div>
      <div class="valor">${Number(e.percentual || 0)}%</div>
      ${dadosLinhas([
        e.responsavel ? ['Responsável', esc(e.responsavel)] : null,
        e.status ? ['Status', esc(rotuloStatus(e.status))] : null,
        ['Período', esc(periodoTexto(e.dataInicio, e.dataFim))],
      ])}${acoesEtapa(obra, e)}</div>`).join('')
      || '<div class="vazio">Nenhuma etapa cadastrada.</div>'}
  </div>
  ${orc.length ? `<h2>Orçamento previsto e realizado</h2>
    <table><tr><th>Categoria</th><th>Previsto</th><th>Realizado</th><th>Diferença</th></tr>
    ${orc.map((i) => `<tr><td>${esc(i.categoria)}</td><td>${brl(i.valorPrevisto)}</td><td>${brl(i.realizado)}</td><td>${brl(i.diferenca)}</td></tr>`).join('')}</table>` : ''}
  <h2>Diário e fotos</h2><div class="grade">
    ${diario.itens.map((x) => `<div class="cartao">${x.foto ? `<img class="foto" src="/uploads/${esc(x.foto)}" alt="Foto da obra">` : ''}
      ${dadosLinhas([['Data', fmtData(x.data)], ['Responsável', esc(x.autorNome)]])}${descricaoHtml(x.concluidoHoje, 'Concluído hoje')}${acoesRegistro('diario', x)}</div>`).join('')
      || '<div class="vazio">Nenhum diário ainda.</div>'}
  </div>
  <h2>Medições</h2><div class="grade">
    ${medicoes.itens.filter((m) => m.obraId === obra.id).map((m) => `<div class="cartao"><h3>${esc(m.titulo)}</h3>
      <div class="valor">${brl(m.valor)}</div><div class="chips"><span class="selo pendente">${esc(rotuloStatus(m.status))}</span></div>${acoesRegistro('medicoes', m)}</div>`).join('')
      || '<div class="vazio">Nenhuma medição ainda.</div>'}
  </div>
  <h2>Tarefas</h2><div class="grade">
    ${tarefas.itens.filter((t) => t.obraId === obra.id).map((t) => `<div class="cartao"><h3>${esc(t.titulo)}</h3>
      ${dadosLinhas([['Responsável', esc(t.responsavel || '—')], ['Prazo', esc(fmtData(t.prazo || '—'))]])}
      <div class="chips"><span class="selo ${t.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(rotuloStatus(t.status))}</span></div>${acoesRegistro('tarefas', t)}</div>`).join('')
      || '<div class="vazio">Nenhuma tarefa ainda.</div>'}
  </div>
  <h2>Documentos</h2><div class="grade">
    ${documentos.itens.filter((d) => d.obraId === obra.id).map((d) => `<div class="cartao"><h3>${esc(d.titulo)}</h3>
      ${dadosLinhas([['Tipo', esc(rotuloStatus(d.tipo || '—'))]])}
      ${d.arquivo ? `<a class="btn" href="/uploads/${esc(d.arquivo)}" target="_blank" rel="noopener">Abrir arquivo</a>` : ''}${acoesRegistro('documentos', d)}</div>`).join('')
      || '<div class="vazio">Nenhum documento ainda.</div>'}
  </div>`);
  ligarEdicaoOrcamentoObra();
  document.getElementById('voltar').onclick = () => abrirSetor('obras');
}

/* ---------- Expansão master: CRM, cronograma, qualidade, contratos, composições, BI ---------- */
const FUNIL = [['novo_lead', 'Novo lead'], ['contato', 'Contato'], ['visita', 'Visita'], ['proposta', 'Proposta enviada'], ['negociacao', 'Negociação'], ['ganha', 'Ganha'], ['perdida', 'Perdida']];
async function vCrm() {
  const { itens } = await api('/api/oportunidades');
  const hoje = new Date().toISOString().slice(0, 10);
  content(`<h2>Comercial / CRM — funil de oportunidades</h2>
  ${can('crm', 'create') ? `<form class="cartao" id="f"><h3>Nova oportunidade / lead</h3>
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
    </div>`).join('')}</div>`; }).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma oportunidade ainda.</div>'}`);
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
    ['Período', `${esc(fmtData(d.inicio))} a ${esc(fmtData(d.fim))}`],
    ['Hoje', esc(d.hoje)],
    ['Atrasadas', d.atrasadas || 0],
  ])}</div>
  <div class="cartao gantt">${d.itens.map((i) => {
    const ini = i.dataInicio || i.dataFim; const fim = i.dataFim || i.dataInicio;
    const left = ini ? pos(ini) : 0; const width = ini && fim ? Math.max(2, pos(fim) - left) : 2;
    return `<div class="gantt-linha"><div class="gantt-rotulo"><strong>${esc(i.nome)}</strong><br>
      <span class="muted">${esc(i.obraNome)}${i.responsavel ? `<br>Responsável: ${esc(i.responsavel)}` : ''}${i.dependeDeNome ? `<br>Depende de: ${esc(i.dependeDeNome)}` : ''}</span></div>
      <div class="gantt-trilho"><div class="gantt-barra ${i.atrasada ? 'atrasada' : ''}" style="left:${left}%;width:${width}%">
        <div class="gantt-feito" style="width:${Math.min(100, Number(i.percentual || 0))}%"></div></div>
        <div class="gantt-hoje" style="left:${pos(d.hoje)}%"></div></div>
      <div class="gantt-info">${i.nome.startsWith('Tarefa: ') ? `<strong>${esc(rotuloStatus(i.status))}</strong>` : `<strong>${Number(i.percentual || 0)}% feito</strong>`}${i.percentualPrevisto !== null && !i.nome.startsWith('Tarefa: ') ? `<br><span class="muted">${i.percentualPrevisto}% previsto</span>` : ''}
        ${i.atrasada ? `<br><span class="selo recusada">${i.atrasoDias} dia(s) de atraso</span>` : ''}
        <br><span class="muted">${esc(periodoTexto(i.dataInicio, i.dataFim))}</span>
        ${i.nome.startsWith('Tarefa: ') ? acoesRegistro('tarefas', { id: i.etapaId, titulo: i.nome.slice(8), responsavel: i.responsavel, obraId: i.obraId, prazo: i.dataFim, status: i.status })
          : acoesEtapa({ id: i.obraId }, { id: i.etapaId, nome: i.nome, percentual: i.percentual, responsavel: i.responsavel, status: i.status, dataInicio: i.dataInicio, dataFim: i.dataFim, dependeDeNome: i.dependeDeNome })}</div></div>`;
  }).join('') || '<p class="muted">Cadastre etapas com datas nas obras para ver o Gantt.</p>'}</div>`);
}

async function vQualidade() {
  await loadObras();
  const [checks, pend] = await Promise.all([api('/api/checklists'), api('/api/pendencias')]);
  const hoje = new Date().toISOString().slice(0, 10);
  content(`<h2>Qualidade e segurança — checklists e pendências</h2>
  ${can('qualidade', 'create') ? `<form class="cartao" id="f"><h3>Novo checklist de fiscalização</h3>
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
      ['Prazo', `${esc(fmtData(p.prazo || '—'))}${p.prazo && p.prazo < hoje ? '<small>Vencida</small>' : ''}`],
      ['Prioridade', esc(p.prioridade || 'normal')],
    ])}
    ${descricaoHtml(p.descricao, 'Detalhes')}
    <div class="chips"><span class="selo pendente">${esc(rotuloStatus(p.status))}</span></div>
    ${can('qualidade', 'edit') ? `<div style="margin-top:.6rem"><button data-pendencia="${p.id}">Concluir</button></div>` : ''}
    ${acoesRegistro('pendencias', p)}
  </div>`).join('') || '<div class="vazio">Nenhuma pendência aberta.</div>'}</div>
  <h2>Checklists realizados</h2><div class="grade">
  ${checks.itens.map((c) => { const nc = (c.itens || []).filter((i) => i.resultado === 'nao_conforme').length;
    return `<div class="cartao"><h3>${esc(c.titulo)}</h3>
    ${dadosGrade([
      ['Obra', esc(obraNome(c.obraId))],
      ['Tipo', esc(rotuloStatus(c.tipo))],
      ['Data', esc(fmtData(c.data))],
      ['Responsável', esc(c.responsavel || '—')],
    ])}
    ${detalhesHtml('Itens verificados', `<ul class="lista-alertas">${(c.itens || []).map((i) => `<li>${i.resultado === 'conforme' ? 'Conforme' : i.resultado === 'nao_conforme' ? 'Não conforme' : 'Não se aplica'} ${esc(i.descricao)}${i.observacao ? `<br><span class="muted">${esc(i.observacao)}</span>` : ''}</li>`).join('')}</ul>`)}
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
    ${can('contratos', 'create') ? `<form class="cartao" id="f"><h3>Novo contrato</h3>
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
      ['Vigência', `${esc(fmtData(c.dataInicio || '—'))} a ${esc(fmtData(c.dataFim || '—'))}${vencido ? '<small> · vencido</small>' : vencendo ? '<small> · vence em até 30 dias</small>' : ''}`],
      ['Valor original', brl(c.valorOriginal ?? c.valor)],
      (c.aditivos || []).length ? ['Aditivos', c.aditivos.length] : null,
      c.garantiaAte ? ['Garantia até', esc(fmtData(c.garantiaAte))] : (c.garantiaMeses ? ['Garantia', `${esc(c.garantiaMeses)} mês(es)`] : null),
    ])}
    ${(c.aditivos || []).map((a) => `<form class="aditivo-editar" data-contrato="${esc(c.id)}" data-aditivo="${esc(a.id || '')}">
      <h4>Aditivo · ${fmtData(a.data)}</h4>
      <label>Descrição<input name="descricao" value="${esc(a.descricao || '')}" ${can('contratos', 'edit') ? '' : 'disabled'}></label>
      <div class="linha"><label>Impacto no valor<input name="valorImpacto" type="number" step="0.01" value="${esc(a.valorImpacto ?? 0)}" ${can('contratos', 'edit') ? '' : 'disabled'}></label>
      <label>Prazo (dias)<input name="prazoDias" type="number" value="${esc(a.prazoDias ?? 0)}" ${can('contratos', 'edit') ? '' : 'disabled'}></label>
      <label>Data<input name="data" type="date" value="${esc(a.data || '')}" ${can('contratos', 'edit') ? '' : 'disabled'}></label></div>
      ${can('contratos', 'edit') ? '<button class="secundario">Salvar aditivo</button>' : ''}
      ${can('contratos', 'delete') ? `<button type="button" class="perigo" data-excluir-aditivo="${esc(c.id)}:${esc(a.id || '')}">Excluir aditivo</button>` : ''}
    </form>`).join('')}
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
  </div>`; }).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhum contrato ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/contratos', { method: 'POST', body: formData(f) }); vContratos(); };
  document.querySelectorAll('select[data-assinatura]').forEach((sel) => {
    sel.onchange = async () => { await api(`/api/contratos/${sel.dataset.assinatura}`, { method: 'PATCH', body: { statusAssinatura: sel.value } }); vContratos(); };
  });
  document.querySelectorAll('form.aditivo-editar').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); try { await api(`/api/contratos/${form.dataset.contrato}/aditivos/${form.dataset.aditivo}`, { method: 'PATCH', body: formData(form) }); showOk('Aditivo atualizado.'); vContratos(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('[data-excluir-aditivo]').forEach((botao) => {
    botao.onclick = async () => {
      if (!confirm('Excluir este aditivo?')) return;
      const [contratoId, aditivoId] = botao.dataset.excluirAditivo.split(':');
      try { await api(`/api/contratos/${contratoId}/aditivos/${aditivoId}`, { method: 'DELETE' }); showOk('Aditivo excluído.'); vContratos(); } catch (err) { showError(err); }
    };
  });
  document.querySelectorAll('form.aditivo').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); try { await api(`/api/contratos/${form.dataset.id}/aditivos`, { method: 'POST', body: formData(form) }); showOk('Aditivo registrado.'); vContratos(); } catch (err) { showError(err); } };
  });
}

async function vComposicoes() {
  const { itens } = await api('/api/composicoes');
  content(`<h2>Composições de custo unitário</h2>
    ${can('composicoes', 'create') ? `<form class="cartao" id="f"><h3>Nova composição</h3>
    <div class="linha"><label>Código<input name="codigo" placeholder="Ex.: 0001"></label>
    <label>Unidade<input name="unidade" placeholder="m², m³, un"></label>
    <label>Fonte<input name="fonte" placeholder="Própria, SINAPI importado"></label></div>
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
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma composição ainda.</div>'}</div>`);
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
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="financeiro:bancos">Saldo em conta</button></h3><div class="valor">${brl(emp.saldoBancario ? emp.saldoBancario.dinheiroEmContaHoje ?? emp.saldoBancario.saldoBancario : 0)}</div>
      ${dadosLinhas([['Recebido', brl(emp.saldoBancario ? emp.saldoBancario.recebidoHistorico : 0)], ['A receber', brl(emp.saldoBancario ? emp.saldoBancario.aReceber : 0)]])}</div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="financeiro:dre">Break-even mensal</button></h3><div class="valor">${emp.breakEven && emp.breakEven.mensal !== null ? brl(emp.breakEven.mensal) : '—'}</div>
      ${emp.breakEven && emp.breakEven.mensal !== null ? dadosLinhas([['Custos fixos mensais', brl(emp.breakEven.custoFixoMensal)], ['Custos variáveis', `${emp.breakEven.razaoVariavelPercentual}%`]]) : '<p class="muted">Sem base suficiente.</p>'}</div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="financeiro:fluxo">Burn rate / runway</button></h3><div class="valor">${emp.burnRateMensal === null || emp.burnRateMensal === undefined ? '—' : brl(emp.burnRateMensal) + '/mês'}</div>
      ${emp.burnRateMensal === null || emp.burnRateMensal === undefined ? '<p class="muted">Sem base suficiente.</p>' : emp.runwaySemQueima ? '<p class="muted">Sem queima líquida nos últimos 90 dias.</p>' : dadosLinhas([['Runway com o saldo', `${emp.runwayMeses} mês(es)`]])}</div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="setor:propostas:aprovada">Ticket médio</button></h3><div class="valor">${emp.ticketMedioPropostasAprovadas === null || emp.ticketMedioPropostasAprovadas === undefined ? '—' : brl(emp.ticketMedioPropostasAprovadas)}</div>
      <p class="valor-rotulo">Propostas aprovadas</p>${emp.ticketMedioObras ? dadosLinhas([['Ticket médio das obras', brl(emp.ticketMedioObras)]]) : ''}</div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="setor:posvenda">Pós-venda / NPS</button></h3><div class="valor">${emp.posvenda && emp.posvenda.npsMedio !== null ? emp.posvenda.npsMedio : '—'}</div>
      ${emp.posvenda ? dadosGrade([['Chamados abertos', emp.posvenda.abertas], ['Vencidos', emp.posvenda.vencidas], ['Respostas de NPS', emp.posvenda.npsRespostas]]) : ''}</div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="setor:rh">Turnover (12 meses)</button></h3><div class="valor">${emp.rh && emp.rh.turnover12MesesPercentual !== null ? emp.rh.turnover12MesesPercentual + '%' : '—'}</div>
      ${emp.rh ? dadosGrade([['Funcionários ativos', emp.rh.ativos], ['Desligamentos em 12 meses', emp.rh.desligados12Meses]]) : ''}</div>
    ${faturamentoHtml(d.faturamento || emp.faturamento)}
    ${emp.metas ? metasHtml(emp.metas) : ''}
  </div>
  ${can('financeiro', 'create') ? `<form class="cartao" id="fmeta" style="margin-top:1rem"><h3>Meta mensal simples</h3>
    <div class="linha"><label>Mês<input name="mes" type="month" value="${esc(emp.metas ? emp.metas.mes : '')}" required></label>
    <label>Receita recebida (R$)<input name="receitaMeta" type="number" step="0.01" min="0"></label>
    <label>Margem (%)<input name="margemMeta" type="number" step="0.01"></label></div>
    <div class="linha"><label>Caixa/saldo (R$)<input name="caixaMeta" type="number" step="0.01"></label>
    <label>Obras ativas<input name="obrasMeta" type="number" min="0"></label></div>
    <button>Salvar meta do mês</button></form>
  ${metasItens.length ? `<div class="grade">${metasItens.map((m) => `<div class="cartao"><h3>Meta de ${esc(mesLabel(m.mes))}</h3>
    ${dadosGrade([['Receita', brl(m.receitaMeta)], ['Margem', `${esc(m.margemMeta || 0)}%`], ['Caixa', brl(m.caixaMeta)], ['Obras ativas', esc(m.obrasMeta || 0)]])}
    ${acoesRegistro('metas', m)}</div>`).join('')}</div>` : ''}` : ''}
  <div class="grade" style="margin-top:1rem">
    <div class="cartao"><h3>Propostas</h3><div class="valor">${d.propostas.taxaConversaoPercentual === null ? '—' : d.propostas.taxaConversaoPercentual + '%'}</div>
      <p class="valor-rotulo">Taxa de conversão</p>${dadosGrade([['Ganhas', `${d.propostas.ganhas}<small>${brl(d.propostas.valorGanho)}</small>`], ['Perdidas', `${d.propostas.perdidas}<small>${brl(d.propostas.valorPerdido)}</small>`], ['Pendentes', d.propostas.pendentes]])}</div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="setor:cronograma">Cronograma</button></h3><div class="valor">${d.cronograma.etapasAtrasadas}</div>
      <p class="valor-rotulo">Etapas atrasadas</p>${dadosLinhas([['Atraso médio', `${esc(d.cronograma.atrasoMedioDias)} dia(s)`]])}</div>
    <div class="cartao ${d.contasVencidas.quantidade ? 'alerta' : ''}"><h3><button type="button" class="botao-texto" data-ind-acao="financeiro:pagar">Contas vencidas</button></h3><div class="valor">${brl(d.contasVencidas.valor)}</div>
      ${dadosLinhas([['Lançamentos vencidos', d.contasVencidas.quantidade]])}</div>
    <div class="cartao ${d.estoqueCritico ? 'alerta' : ''}"><h3>Estoque crítico</h3><div class="valor">${d.estoqueCritico}</div>
      <p class="valor-rotulo">Insumos no mínimo ou abaixo</p></div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="setor:crm">Funil comercial</button></h3><div class="valor">${brl(d.crm.valorFunil)}</div>
      ${dadosGrade([['Oportunidades abertas', d.crm.oportunidadesAbertas], ['Follow-ups vencidos', d.crm.followUpsVencidos]])}</div>
    <div class="cartao"><h3><button type="button" class="botao-texto" data-ind-acao="setor:qualidade:aberta">Contratos e pendências</button></h3><div class="valor">${d.contratosVencendo} / ${d.pendenciasAbertas}</div>
      ${dadosGrade([['Contratos vencendo em 30 dias', d.contratosVencendo], ['Pendências de qualidade', d.pendenciasAbertas]])}</div>
  </div>
  ${d.cicloCaixa ? `<div style="margin-top:1rem">${cicloCaixaHtml(d.cicloCaixa, true)}</div>` : ''}
  <h2>Margem e custo por obra</h2>
  ${detalhesHtml('Como ler', '<p class="texto-explicativo">Realizado usa só pago/recebido. Previsto inclui contas em aberto. Margem bruta desconta custo direto e impostos; líquida desconta tudo.</p>')}
  <div class="grade cartoes-mobile">${d.porObra.map((o) => `<div class="cartao">
    <div class="item-resumo"><h3><button type="button" class="botao-texto" data-obra-indicador="${esc(o.obraId || '')}">${esc(o.obraNome)}</button></h3>${o.obraStatus ? chipsHtml([{ texto: rotuloStatus(o.obraStatus) }]) : ''}</div>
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
  ${can('indicadores', 'export') ? '<p style="margin-top:1rem"><a class="btn" href="/api/indicadores/exportar.csv">Exportar indicadores (CSV)</a></p>' : ''}`);
  document.querySelectorAll('[data-ind-acao]').forEach((botao) => {
    botao.onclick = () => {
      const [tipo, destino, filtro] = botao.dataset.indAcao.split(':');
      if (tipo === 'financeiro') abrirFinanceiro(destino);
      else if (can(destino)) abrirSetor(destino, filtro ? { filtro: { status: filtro } } : {}, filtro ? `${MODULE_LABELS[destino]} · ${rotuloStatus(filtro)}` : '');
    };
  });
  document.querySelectorAll('[data-obra-indicador]').forEach((botao) => { botao.onclick = () => abrirObra(botao.dataset.obraIndicador); });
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
    ${tipo === 'fornecedores' ? '<label>Categoria<input name="categoria" placeholder="Material, locação, mão de obra"></label>' : '<label>Endereço<input name="endereco"></label>'}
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
    || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhum cadastro ainda.</div>'}</div>`);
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
  ${can('posvenda', 'create') ? `<form class="cartao" id="f"><h3>Novo chamado</h3>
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
      ['Prazo', `${fmtData(i.prazo || '—')}${i.status !== 'concluida' && i.prazo && i.prazo < hoje ? '<small>Vencido</small>' : ''}`],
      i.slaHoras ? ['SLA', `${esc(i.slaHoras)}h`] : null,
    ])}
    ${descricaoHtml(i.descricao, 'Descrição')}
    <div class="chips"><span class="selo ${i.status === 'concluida' ? 'aprovada' : 'pendente'}">${esc(rotuloStatus(i.status))}</span>
    ${i.nps !== '' && i.nps !== null && i.nps !== undefined ? `<span class="selo aprovada">NPS ${esc(i.nps)}</span>` : ''}</div>
    ${can('posvenda', 'edit') && i.status !== 'concluida' ? `<form class="concluir-assistencia" data-id="${i.id}">
      <label>NPS após entrega (0 a 10, opcional)<input name="nps" type="number" min="0" max="10"></label>
      <button>Concluir chamado</button></form>` : ''}
    ${acoesRegistro('assistencias', i)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhum chamado de pós-venda ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/assistencias', { method: 'POST', body: formData(f) }); vPosvenda(); };
  document.querySelectorAll('form.concluir-assistencia').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/assistencias/${form.dataset.id}`, { method: 'PATCH', body: { ...formData(form), status: 'concluida' } }); vPosvenda(); };
  });
}

async function vRh() {
  await loadObras();
  const [{ itens }, presencas, rhDocs, resumoDiarias] = await Promise.all([
    api('/api/rh'), api('/api/presencas').catch(() => ({ itens: [] })), api('/api/rhDocumentos').catch(() => ({ itens: [] })),
    api('/api/diarias/resumo').catch(() => null),
  ]);
  const hojeRh = new Date().toISOString().slice(0, 10);
  const em30Rh = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const diarias = presencas.itens.filter((x) => x.tipoRegistro === 'diaria');
  const fichasDiaria = itens.filter((i) => Number(i.diariaPadrao) > 0);
  const resumo = resumoDiarias || { pessoas: [], porObra: [], totalGeral: { dias: 0, total: 0, pago: 0, pendente: 0 }, cicloAConfirmar: false };
  const periodoHtml = (pessoa, periodo) => `<div class="cartao"><h3>${fmtData(periodo.inicio)} a ${fmtData(periodo.fim)}</h3>
    ${dadosLinhas([['Dias trabalhados', `${periodo.dias}`], ['Diárias', brl(periodo.totalDiarias)],
      ['Transporte', brl(periodo.totalTransporte)], ['Total do período', brl(periodo.total)],
      ['Pago', brl(periodo.pago)], ['Pendente', brl(periodo.pendente)],
      ['Pagamento', fmtData(periodo.pagamentoEm)],
      ...Object.entries(periodo.obras || {}).map(([obra, valor]) => [`Obra · ${obra}`, brl(valor)])])}
    ${periodo.pendente > 0 && can('rh', 'edit') ? `<button type="button" class="secundario" data-marcar-periodo-pago="${esc(pessoa.nome)}|${esc(periodo.inicio)}">Marcar período como pago</button>` : ''}
  </div>`;
  content(`<h2>RH / Controle de funcionários</h2>
  ${detalhesHtml('Como funciona', '<p class="texto-explicativo">A presença e a diária do dia são registradas pelo dono, não pelo funcionário. Aqui o RH mantém a ficha, a avaliação e a escala quinzenal da equipe.</p>')}
  <section class="cartao"><h3>Escala e diárias · quinzenal</h3>
    ${dadosLinhas([['Dias registrados', `${resumo.totalGeral.dias}`], ['Total acumulado', brl(resumo.totalGeral.total)],
      ['Pago', brl(resumo.totalGeral.pago)], ['Pendente', brl(resumo.totalGeral.pendente)]])}
    ${detalhesHtml('Regra do pagamento', '<p class="texto-explicativo">O registro do dia é feito pelo dono, não pelo funcionário. Pagamento após os primeiros 15 dias e depois a cada 15 dias. O início do ciclo fica na ficha de cada pessoa e aparece como a confirmar até o dono definir. Diárias não geram conta a pagar automática e não se misturam com dívidas antigas.</p>')}
    ${resumo.cicloAConfirmar ? '<p class="muted">Início do ciclo quinzenal a confirmar para pelo menos uma pessoa.</p>' : ''}
    ${resumo.pessoas.map((pessoa) => `<div class="cartao"><h3>${esc(pessoa.nome)}</h3>
      ${dadosLinhas([['Função', esc(pessoa.cargo || '—')], ['Diária padrão', pessoa.diariaPadrao ? brl(pessoa.diariaPadrao) : '—'],
        ['Transporte por dia', brl(pessoa.transportePadrao || 0)], ['Dias', `${pessoa.dias}`],
        ['Total', brl(pessoa.total)], ['Pago', brl(pessoa.pago)], ['Pendente', brl(pessoa.pendente)],
        ['Início do ciclo', pessoa.cicloInicio ? fmtData(pessoa.cicloInicio) : 'A confirmar'],
        ['Próximo pagamento', pessoa.proximoPagamento ? fmtData(pessoa.proximoPagamento) : (pessoa.cicloAConfirmar ? 'A confirmar' : '—')]])}
      ${pessoa.periodos.length ? `<div class="grade">${pessoa.periodos.map((periodo) => periodoHtml(pessoa, periodo)).join('')}</div>` : '<p class="muted">Nenhum dia registrado neste ciclo.</p>'}
    </div>`).join('') || '<p class="muted">Nenhuma pessoa com diária cadastrada.</p>'}
    ${resumo.porObra.length ? `<h3>Por obra</h3>${dadosLinhas(resumo.porObra.map((o) => [`${o.obra} · ${o.dias} dias`, `${brl(o.total)} · pendente ${brl(o.pendente)}`]))}` : ''}
  </section>
  ${can('rh', 'create') ? `<form class="cartao" id="fdiaria"><h3>Registrar dia trabalhado (diária)</h3>
    <div class="linha"><label>Funcionário<select name="rhId" id="diariaRhId" required>${fichasDiaria.map((i) => `<option value="${esc(i.id)}" data-diaria="${Number(i.diariaPadrao || 0)}" data-transporte="${Number(i.transportePadrao || 20)}">${esc(i.nome)} — ${esc(i.cargo || '')}</option>`).join('')}</select></label>
    <label>Data<input name="data" type="date" value="${hojeRh}" required></label></div>
    <div class="linha"><label>Obra<select name="obraId" required><option value="">Selecione</option>${obraOptions()}</select></label>
    <label>Função no dia<input name="funcao" placeholder="Ajudante, encanador, azulejista"></label></div>
    <label>Serviço executado<input name="servico" placeholder="O que foi feito no dia"></label>
    <div class="linha"><label>Diária (R$)<input name="diariaValor" id="diariaValor" type="number" step="0.01" min="0" inputmode="decimal" required></label>
    <label>Transporte (R$)<input name="transporteValor" id="diariaTransporte" type="number" step="0.01" min="0" inputmode="decimal" value="20"></label></div>
    <label>Registrado por<input name="registradoPor" value="${esc(me ? me.nome : 'dono')}" readonly></label>
    <p class="muted">Registro feito pelo dono. O funcionário não registra os próprios dias.</p>
    <button>Salvar diária</button></form>
  <form class="cartao" id="f"><h3>Novo funcionário (ficha)</h3>
    <label>Nome<input name="nome" required></label>
    <div class="linha"><label>Cargo/função<input name="cargo" placeholder="Pedreiro, ajudante"></label>
    <label>Obra atual<select name="obraId"><option value="">—</option>${obraOptions()}</select></label></div>
    <div class="linha"><label>Telefone<input name="telefone"></label>
    <label>Admissão<input name="admissao" type="date"></label></div>
    <div class="linha"><label>Desligamento<input name="desligamento" type="date"></label>
    <label>Motivo do desligamento<input name="motivoDesligamento" placeholder="Pedido, término de obra"></label></div>
    <div class="linha"><label>ASO vence em<input name="asoVencimento" type="date"></label>
    <label>Treinamento NR vence em<input name="nrVencimento" type="date"></label></div>
    <div class="linha"><label>Diária padrão (R$)<input name="diariaPadrao" type="number" step="0.01" min="0" inputmode="decimal"></label>
    <label>Transporte por dia (R$)<input name="transportePadrao" type="number" step="0.01" min="0" inputmode="decimal"></label></div>
    <div class="linha"><label>Início do ciclo quinzenal<input name="cicloInicio" type="date"></label>
    <label>Regime de pagamento<input name="regimePagamento" value="quinzenal"></label></div>
    <label>Avaliação<textarea name="avaliacao" rows="2" placeholder="Execução, entendimento das tarefas, pontualidade"></textarea></label>
    <button>Salvar ficha</button></form>
  <form class="cartao" id="fpresenca"><h3>Registrar presença / falta</h3>
    <div class="linha"><label>Funcionário<select name="rhId" id="presencaRhId" required>${itens.map((i) => `<option value="${esc(i.id)}" data-diaria="${Number(i.diariaPadrao || 0)}" data-transporte="${Number(i.transportePadrao || 20)}">${esc(i.nome)} — ${esc(i.cargo || '')}</option>`).join('') || '<option value="">Cadastre a ficha do funcionário acima</option>'}</select></label>
    <label>Data<input name="data" type="date" value="${hojeRh}" required></label>
    <label>Situação<select name="status" id="presencaStatus"><option value="presente">Presente</option><option value="falta">Falta</option><option value="atestado">Atestado</option><option value="folga">Folga</option></select></label></div>
    <div class="linha"><label>Obra<select name="obraId"><option value="">Selecione</option>${obraOptions()}</select></label>
    <label>Função no dia<input name="funcao" placeholder="Ajudante, encanador, azulejista"></label></div>
    <label>Serviço executado<input name="servico" placeholder="O que foi feito no dia"></label>
    <div class="linha"><label>Diária (R$)<input name="diariaValor" id="presencaDiaria" type="number" step="0.01" min="0" inputmode="decimal"></label>
    <label>Transporte (R$)<input name="transporteValor" id="presencaTransporte" type="number" step="0.01" min="0" inputmode="decimal" value="20"></label></div>
    <label>Registrado por<input name="registradoPor" value="${esc(me ? me.nome : 'dono')}" readonly></label>
    <p class="muted">Dia trabalhado (presente) entra na escala quinzenal com diária e transporte. Falta, atestado e folga não geram diária.</p>
    <button>Salvar presença</button></form>
  <form class="cartao" id="frhdoc"><h3>Documento do funcionário (ASO, NR, contrato)</h3>
    <div class="linha"><label>Funcionário<input name="nome" required list="rhNomes">
      <datalist id="rhNomes">${itens.map((i) => `<option value="${esc(i.nome)}">`).join('')}</datalist></label>
    <label>Tipo<input name="tipo" required placeholder="ASO, NR-35, contrato"></label>
    <label>Validade<input name="validade" type="date"></label></div>
    <button>Salvar documento</button></form>` : ''}
  ${rhDocs.itens.filter((d) => d.validade && d.validade <= em30Rh).length ? `<div class="cartao alerta"><h3>Documentos vencendo/vencidos</h3>
    ${dadosLinhas(rhDocs.itens.filter((d) => d.validade && d.validade <= em30Rh).map((d) => [`${d.nome} — ${d.tipo}`, esc(fmtData(d.validade))]))}</div>` : ''}
  ${diarias.length ? `<h2>Diárias registradas</h2><div class="grade">
    ${[...diarias].slice(-12).reverse().map((x) => `<div class="cartao"><h3>${esc(x.nome)}</h3>
      ${dadosLinhas([['Data', fmtData(x.data)], x.obraId ? ['Obra', esc(obraNome(x.obraId))] : null,
        x.funcao ? ['Função', esc(x.funcao)] : null, x.servico ? ['Serviço', esc(x.servico)] : null,
        ['Diária', brl(x.diariaValor)], ['Transporte', brl(x.transporteValor)], ['Total do dia', brl(x.valorTotal ?? (Number(x.diariaValor || 0) + Number(x.transporteValor || 0)))],
        x.registradoPor ? ['Registrado por', esc(x.registradoPor)] : null])}
      <div class="chips"><span class="selo ${x.pagamentoStatus === 'pago' ? 'aprovada' : 'pendente'}">${x.pagamentoStatus === 'pago' ? 'Pago' : 'Pagamento pendente'}</span></div>${acoesRegistro('presencas', x)}</div>`).join('')}</div>` : ''}
  ${presencas.itens.filter((x) => x.tipoRegistro !== 'diaria').length ? `<h2>Presenças recentes</h2><div class="grade">
    ${presencas.itens.filter((x) => x.tipoRegistro !== 'diaria').slice(-12).reverse().map((x) => `<div class="cartao"><h3>${esc(x.nome)}</h3>
      ${dadosLinhas([['Data', fmtData(x.data)], x.obraId ? ['Obra', esc(obraNome(x.obraId))] : null])}
      <div class="chips"><span class="selo ${x.status === 'presente' ? 'aprovada' : x.status === 'falta' ? 'recusada' : 'pendente'}">${esc(rotuloStatus(x.status))}</span></div>${acoesRegistro('presencas', x)}</div>`).join('')}</div>` : ''}
  ${rhDocs.itens.length ? `<h2>Documentos da equipe</h2><div class="grade">
    ${rhDocs.itens.map((d) => `<div class="cartao"><h3>${esc(d.nome)} — ${esc(d.tipo)}</h3>
      ${dadosLinhas([d.validade ? ['Validade', esc(fmtData(d.validade))] : null, d.status ? ['Status', esc(rotuloStatus(d.status))] : null])}
      ${descricaoHtml(d.observacoes)}${acoesRegistro('rhDocumentos', d)}</div>`).join('')}</div>` : ''}
  <h2>Fichas da equipe</h2>
  <div class="grade">${itens.map((i) => `<div class="cartao"><h3>${esc(i.nome)}</h3>
    ${dadosLinhas([
      ['Cargo', esc(i.cargo || '—')],
      ['Obra', esc(i.obraId ? obraNome(i.obraId) : 'Sem obra')],
      i.telefone ? ['Telefone', esc(i.telefone)] : null,
      i.admissao ? ['Admissão', esc(fmtData(i.admissao))] : null,
      i.desligamento ? ['Desligamento', esc(fmtData(i.desligamento))] : null,
      i.motivoDesligamento ? ['Motivo', esc(i.motivoDesligamento)] : null,
      i.asoVencimento ? ['ASO vence', esc(fmtData(i.asoVencimento))] : null,
      i.nrVencimento ? ['NR vence', esc(fmtData(i.nrVencimento))] : null,
      Number(i.diariaPadrao) > 0 ? ['Diária padrão', brl(i.diariaPadrao)] : null,
      Number(i.diariaMinima) > 0 || Number(i.diariaMaxima) > 0 ? ['Faixa da diária', `${i.diariaMinima ? brl(i.diariaMinima) : '—'} a ${i.diariaMaxima ? brl(i.diariaMaxima) : '—'}`] : null,
      Number(i.transportePadrao) > 0 ? ['Transporte por dia', brl(i.transportePadrao)] : null,
      i.cicloInicio ? ['Início do ciclo', fmtData(i.cicloInicio)] : (Number(i.diariaPadrao) > 0 ? ['Início do ciclo', 'A confirmar'] : null),
      i.regimePagamento ? ['Regime', esc(i.regimePagamento)] : null,
    ])}
    ${i.avaliacao ? descricaoHtml(i.avaliacao, 'Avaliação') : ''}
    ${i.observacoes ? descricaoHtml(i.observacoes, 'Observações') : ''}
    ${can('rh', 'create') ? `<form class="avaliar" data-id="${i.id}"><label>Atualizar avaliação<textarea name="avaliacao" rows="2">${esc(i.avaliacao || '')}</textarea></label>
      <div class="linha"><label>Desligamento<input name="desligamento" type="date" value="${esc(i.desligamento || '')}"></label>
      <label>Motivo<input name="motivoDesligamento" value="${esc(i.motivoDesligamento || '')}"></label></div>
      <button class="secundario">Salvar ficha</button></form>` : ''}
    ${acoesRegistro('rh', i)}
  </div>`).join('') || '<div class="vazio"><span class="vazio-icone" data-icon="vazio"></span>Nenhuma ficha ainda.</div>'}</div>`);
  const f = document.getElementById('f');
  if (f) f.onsubmit = async (e) => { e.preventDefault(); await api('/api/rh', { method: 'POST', body: formData(f) }); vRh(); };
  document.querySelectorAll('form.avaliar').forEach((form) => {
    form.onsubmit = async (e) => { e.preventDefault(); await api(`/api/rh/${form.dataset.id}`, { method: 'PATCH', body: formData(form) }); vRh(); };
  });
  const fdiaria = document.getElementById('fdiaria');
  if (fdiaria) {
    const selRh = fdiaria.querySelector('#diariaRhId');
    const inputDiaria = fdiaria.querySelector('#diariaValor');
    const inputTransporte = fdiaria.querySelector('#diariaTransporte');
    const aplicarValoresFicha = () => {
      const opt = selRh.options[selRh.selectedIndex];
      if (!opt) return;
      inputDiaria.value = opt.dataset.diaria || '';
      inputTransporte.value = opt.dataset.transporte || '20';
    };
    if (selRh) { aplicarValoresFicha(); selRh.onchange = aplicarValoresFicha; }
    fdiaria.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(fdiaria);
      const ficha = itens.find((i) => i.id === d.rhId);
      try {
        await api('/api/presencas', { method: 'POST', body: { ...d, nome: ficha ? ficha.nome : '', tipoRegistro: 'diaria', status: 'presente' } });
        showOk('Diária registrada.');
        vRh();
      } catch (err) { showError(err); }
    };
  }
  document.querySelectorAll('[data-marcar-periodo-pago]').forEach((botao) => {
    botao.onclick = async () => {
      const [nome, inicio] = botao.dataset.marcarPeriodoPago.split('|');
      const pessoa = (resumo.pessoas || []).find((p) => p.nome === nome);
      const periodo = pessoa && pessoa.periodos.find((x) => x.inicio === inicio);
      if (!periodo || !periodo.ids.length) return;
      if (!confirm(`Marcar ${periodo.dias} diárias de ${nome} (${fmtData(periodo.inicio)} a ${fmtData(periodo.fim)}) como pagas, total ${brl(periodo.total)}?`)) return;
      try {
        for (const id of periodo.ids) await api(`/api/presencas/${id}`, { method: 'PATCH', body: { pagamentoStatus: 'pago' } });
        showOk('Período marcado como pago.');
        vRh();
      } catch (err) { showError(err); }
    };
  });
  const fpresenca = document.getElementById('fpresenca');
  if (fpresenca) {
    const selPresenca = fpresenca.querySelector('#presencaRhId');
    const inputPresencaDiaria = fpresenca.querySelector('#presencaDiaria');
    const inputPresencaTransporte = fpresenca.querySelector('#presencaTransporte');
    const aplicarPresencaFicha = () => {
      const opt = selPresenca && selPresenca.options[selPresenca.selectedIndex];
      if (!opt) return;
      inputPresencaDiaria.value = opt.dataset.diaria || '';
      inputPresencaTransporte.value = opt.dataset.transporte || '20';
    };
    if (selPresenca) { aplicarPresencaFicha(); selPresenca.onchange = aplicarPresencaFicha; }
    fpresenca.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(fpresenca);
      const ficha = itens.find((i) => i.id === d.rhId);
      const presente = d.status === 'presente';
      try {
        await api('/api/presencas', { method: 'POST', body: { ...d, nome: ficha ? ficha.nome : '',
          tipoRegistro: presente ? 'diaria' : 'presenca',
          diariaValor: presente ? d.diariaValor : 0, transporteValor: presente ? d.transporteValor : 0 } });
        showOk(presente ? 'Dia trabalhado registrado na escala.' : 'Presença registrada.');
        vRh();
      } catch (err) { showError(err); }
    };
  }
  const frhdoc = document.getElementById('frhdoc');
  if (frhdoc) frhdoc.onsubmit = async (e) => { e.preventDefault(); await api('/api/rhDocumentos', { method: 'POST', body: formData(frhdoc) }); vRh(); };
}

const ACOES_PERMISSAO = [['view', 'Ver'], ['create', 'Criar'], ['edit', 'Editar'], ['delete', 'Excluir'], ['approve', 'Aprovar'], ['export', 'Exportar']];
function permCheckboxes(prefix, perms = {}) {
  return `<div class="perm-grade"><strong>Módulo</strong>${ACOES_PERMISSAO.map(([, rotulo]) => `<strong>${rotulo}</strong>`).join('')}
  ${meta.modules.map((m) => `<span>${MODULE_LABELS[m]}</span>${ACOES_PERMISSAO.map(([acao]) => `<input type="checkbox" aria-label="${MODULE_LABELS[m]}: ${acao}" name="${prefix}-${acao}-${m}" ${perms[m] && perms[m][acao] ? 'checked' : ''}>`).join('')}`).join('')}</div>`;
}
function readPerms(form, prefix) {
  const out = {};
  for (const m of meta.modules) {
    out[m] = {};
    for (const [acao] of ACOES_PERMISSAO) {
      const campo = form.querySelector(`[name="${prefix}-${acao}-${m}"]`);
      out[m][acao] = !!(campo && campo.checked);
    }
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
  const [{ itens }, matriz] = await Promise.all([api('/api/usuarios'), api('/api/permissoes-cargos').catch(() => null)]);
  const cargoMatriz = (abaAtiva() && abaAtiva().params && abaAtiva().params.cargoMatriz) || 'encarregado';
  content(`<h2>Funcionários e acessos</h2>
  ${matriz ? `<form class="cartao" id="fmatriz"><h3>Permissões por cargo</h3>
    <label>Cargo<select id="cargoMatriz">${matriz.cargos.filter((r) => r !== 'dono').map((r) => `<option value="${r}" ${r === cargoMatriz ? 'selected' : ''}>${ROLE_LABELS[r] || r}</option>`).join('')}</select></label>
    <div id="matrizPerms">${permCheckboxes('matriz', matriz.matriz[cargoMatriz] || {})}</div>
    ${me.cargo === 'dono' ? '<button>Salvar matriz do cargo</button>' : '<p class="muted">Somente a Diretoria altera a matriz.</p>'}</form>` : ''}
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
  const seletorMatriz = document.getElementById('cargoMatriz');
  if (seletorMatriz) seletorMatriz.onchange = () => abrirSetor('usuarios', { cargoMatriz: seletorMatriz.value }, `Acessos · ${ROLE_LABELS[seletorMatriz.value]}`);
  const formMatriz = document.getElementById('fmatriz');
  if (formMatriz && me.cargo === 'dono') formMatriz.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/permissoes-cargos', { method: 'PUT', body: { matriz: { [seletorMatriz.value]: readPerms(formMatriz, 'matriz') } } });
      showOk('Matriz do cargo atualizada.'); vUsuarios();
    } catch (err) { showError(err); }
  };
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
      me = null; minhaEmpresa = null; shellUsuarioChave = null; abas = []; abaAtivaId = null; renderCadastro();
    } catch (err) { showError(err); }
  };
}

async function vAuditoria() {
  const [{ itens }, lixeira] = await Promise.all([api('/api/auditoria'), api('/api/lixeira').catch(() => ({ itens: [] }))]);
  const alteracoes = (a) => (a.alteracoes || []).length
    ? detalhesHtml('Alterações', dadosLinhas(a.alteracoes.map((x) => [x.campo, `${esc(JSON.stringify(x.antes))} para ${esc(JSON.stringify(x.depois))}`])))
    : '';
  content(`<h2>Auditoria</h2>
  ${lixeira.itens.length ? `<section class="cartao"><h3>Lixeira</h3>${lixeira.itens.map((item) => `<div class="versao-linha">
    <strong>${esc(item.colecao)}</strong>${dadosLinhas([['Excluído por', esc(item.excluidoPorNome || '—')], ['Excluído em', esc(new Date(item.excluidoEm).toLocaleString('pt-BR'))], ['Purga após', fmtData(item.purgaApos)]])}
    <div class="linha"><button type="button" class="secundario" data-restaurar-lixeira="${esc(item.id)}">Restaurar</button>
    ${me.cargo === 'dono' ? `<button type="button" class="perigo" data-purgar-lixeira="${esc(item.id)}">Purgar</button>` : ''}</div></div>`).join('')}</section>` : ''}
  <div class="grade cartoes-mobile">${itens.map((a) => `<div class="cartao"><h3>${esc(a.usuarioNome)}</h3>
    ${dadosLinhas([['Quando', esc(new Date(a.em).toLocaleString('pt-BR'))], a.cargo ? ['Cargo', esc(ROLE_LABELS[a.cargo] || a.cargo)] : null, a.colecao ? ['Registro', esc(a.colecao)] : null])}
    ${descricaoHtml(a.detalhe, 'Detalhe')}${alteracoes(a)}</div>`).join('') || '<div class="vazio">Nenhum registro ainda.</div>'}</div>
  <div class="tabela-desktop"><table><tr><th>Quando</th><th>Quem</th><th>O quê</th></tr>
  ${itens.map((a) => `<tr><td>${esc(new Date(a.em).toLocaleString('pt-BR'))}</td><td>${esc(a.usuarioNome)}</td><td>${descricaoHtml(a.detalhe, 'Detalhe')}${alteracoes(a)}</td></tr>`).join('')}</table></div>`);
  document.querySelectorAll('[data-restaurar-lixeira]').forEach((botao) => {
    botao.onclick = async () => { try { await api(`/api/lixeira/${botao.dataset.restaurarLixeira}/restaurar`, { method: 'POST', body: {} }); showOk('Registro restaurado.'); vAuditoria(); } catch (err) { showError(err); } };
  });
  document.querySelectorAll('[data-purgar-lixeira]').forEach((botao) => {
    botao.onclick = async () => { if (!confirm('Purgar definitivamente este registro?')) return; try { await api(`/api/lixeira/${botao.dataset.purgarLixeira}`, { method: 'DELETE' }); showOk('Registro purgado.'); vAuditoria(); } catch (err) { showError(err); } };
  });
}

(async function init() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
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
    app.innerHTML = `<div class="auth-wrap"><div class="auth"><h1>Sistema indisponível</h1><p class="auth-intro">Não foi possível carregar o sistema. ${esc(e.message)}</p></div></div>`;
  }
})();
