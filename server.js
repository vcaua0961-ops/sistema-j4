'use strict';
/*
 * Dois projetos separados no mesmo código (Node.js, apenas biblioteca padrão):
 * APP_MODE=j4 (padrão, uso interno da J4) ou APP_MODE=produto (ObraClara).
 * Sem dependências: `node server.js` já roda.
 * Variáveis: PORT (padrão 3000), DATA_DIR (padrão ./data), COOKIE_SECURE=1 em produção HTTPS.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { AsyncLocalStorage } = require('node:async_hooks');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY = 8 * 1024 * 1024;
const MAX_PHOTO = 5 * 1024 * 1024;
const SESSION_DAYS = 7;
const APP_VERSION = process.env.APP_VERSION || '1.1.0';
const APP_MODE = process.env.APP_MODE === 'produto' ? 'produto' : 'j4';
const MODO_J4 = APP_MODE === 'j4';
const MODO_PRODUTO = APP_MODE === 'produto';
const PRODUCT = {
  nome: MODO_J4 ? 'Sistema J4' : (process.env.PRODUCT_NAME || 'ObraClara'),
  precoMensal: Number(process.env.PLAN_PRICE_BRL || 299),
  testeDias: Number(process.env.TRIAL_DAYS || 14),
  suporteEmail: process.env.SUPPORT_EMAIL || '',
  suporteUrl: process.env.SUPPORT_URL || '',
  versao: APP_VERSION,
};
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const tenantContext = new AsyncLocalStorage();

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

const MODULES = ['dashboard', 'crm', 'propostas', 'obras', 'cronograma', 'diario', 'qualidade', 'compras', 'cotacoes', 'estoque', 'tarefas', 'medicoes', 'documentos', 'contratos', 'composicoes', 'orcamento', 'financeiro', 'indicadores', 'clientes', 'fornecedores', 'posvenda', 'rh', 'usuarios', 'auditoria'];
const ROLES = ['dono', 'comercial', 'orcamentista', 'engenheiro', 'encarregado', 'financeiro', 'administrativo', 'compras', 'rh', 'campo'];
const ACOES = ['view', 'create', 'edit', 'delete', 'approve', 'export'];

function perms(spec) {
  const out = {};
  for (const m of MODULES) out[m] = Object.fromEntries(ACOES.map((a) => [a, false]));
  const letras = { V: 'view', C: 'create', E: 'edit', X: 'delete', A: 'approve', P: 'export' };
  for (const [m, level] of Object.entries(spec)) {
    if (!out[m]) continue;
    if (level === 'view') out[m].view = true;
    else if (level === 'edit') { out[m].view = true; out[m].create = true; out[m].edit = true; out[m].delete = true; }
    else for (const letra of String(level)) if (letras[letra]) out[m][letras[letra]] = true;
    if (ACOES.some((a) => a !== 'view' && out[m][a])) out[m].view = true;
  }
  return out;
}
const ROLE_PERMS = {
  dono: perms(Object.fromEntries(MODULES.map((m) => [m, 'VCEXAP']))),
  comercial: perms({ dashboard: 'V', crm: 'VCEAP', propostas: 'VCEAP', clientes: 'VCEAP', obras: 'V', cronograma: 'V', medicoes: 'V', orcamento: 'V', contratos: 'V', documentos: 'V', posvenda: 'VCE' }),
  orcamentista: perms({ dashboard: 'V', crm: 'V', propostas: 'V', clientes: 'V', obras: 'V', cronograma: 'V', compras: 'V', cotacoes: 'V', estoque: 'V', medicoes: 'V', composicoes: 'VCEP', orcamento: 'VCEP', contratos: 'V', documentos: 'V', fornecedores: 'V' }),
  engenheiro: perms({ dashboard: 'V', crm: 'VE', propostas: 'VCE', obras: 'VCEAP', cronograma: 'VCEAP', diario: 'VCEA', qualidade: 'VCEA', compras: 'VCEA', cotacoes: 'VCEA', estoque: 'V', tarefas: 'VCE', medicoes: 'VCEA', documentos: 'VE', contratos: 'VE', composicoes: 'VCE', orcamento: 'VCEA', financeiro: 'V', indicadores: 'V', clientes: 'VE', fornecedores: 'V', posvenda: 'VCE', rh: 'V' }),
  encarregado: perms({ dashboard: 'V', obras: 'VE', cronograma: 'V', diario: 'VCE', qualidade: 'VCE', compras: 'VC', estoque: 'V', tarefas: 'VCE', medicoes: 'V', documentos: 'V', contratos: 'V', posvenda: 'V', rh: 'V' }),
  financeiro: perms({ dashboard: 'V', crm: 'V', propostas: 'V', obras: 'V', cronograma: 'V', compras: 'V', cotacoes: 'V', estoque: 'V', tarefas: 'V', medicoes: 'VA', documentos: 'V', contratos: 'VCE', composicoes: 'V', orcamento: 'V', financeiro: 'VCEAP', indicadores: 'VP', clientes: 'VCE', fornecedores: 'VCE', posvenda: 'V', rh: 'V', auditoria: 'V' }),
  administrativo: perms({ dashboard: 'V', crm: 'VCE', propostas: 'VCE', clientes: 'VCE', obras: 'VCE', cronograma: 'V', diario: 'V', qualidade: 'V', compras: 'VCE', cotacoes: 'VCE', estoque: 'VCE', tarefas: 'VCE', medicoes: 'V', documentos: 'VCE', contratos: 'VCE', composicoes: 'V', orcamento: 'V', financeiro: 'V', indicadores: 'V', fornecedores: 'VCE', posvenda: 'VCE', rh: 'VCE', usuarios: 'V', auditoria: 'V' }),
  compras: perms({ dashboard: 'V', obras: 'V', cronograma: 'V', compras: 'VCEA', cotacoes: 'VCEA', estoque: 'VCE', tarefas: 'V', documentos: 'V', composicoes: 'V', orcamento: 'V', fornecedores: 'VCE', financeiro: 'V' }),
  rh: perms({ dashboard: 'V', obras: 'V', cronograma: 'V', diario: 'V', qualidade: 'V', tarefas: 'VCE', documentos: 'V', posvenda: 'V', rh: 'VCE' }),
  campo: perms({ dashboard: 'V', obras: 'V', cronograma: 'V', diario: 'VC', qualidade: 'V', estoque: 'V', tarefas: 'VE' }),
};

const TENANT_COLLECTIONS = ['propostas', 'obras', 'clientes', 'fornecedores', 'compras', 'cotacoes', 'estoque', 'tarefas', 'medicoes', 'documentos', 'orcamento', 'composicoes', 'oportunidades', 'contratos', 'checklists', 'pendencias', 'contasBancarias', 'presencas', 'rhDocumentos', 'assistencias', 'metas', 'lancamentos', 'diario', 'rh', 'transacoesBanco', 'auditoria', 'convites', 'orcamentos', 'orcamentoVersoes', 'lixeira'];
function emptyTenantData() {
  const dados = Object.fromEntries(TENANT_COLLECTIONS.map((c) => [c, []]));
  return {
    ...dados,
    seedPainelMuseV1: false,
    seedPropostasICloudV1: false,
    seedRegistrosReaisV2: false,
    seedConfirmacaoPixV3: false,
    seedConfirmacoesDonoV4: false,
    seedRealidadeFinanceiraV5: false,
    seedObraCarlosV6: false,
    seedMaterialDepositoPoliV7: false,
    seedCorrecaoEdicarlosV8: false,
    seedFinanceiroEdicarlosV9: false,
    seedPendenciaDepositoV10: false,
    seedSimplesNacionalV11: false,
    seedConfissaoWevertonV12: false,
    seedDividaRenatoPintorV13: false,
    seedPendenciasFelipeRobsonV14: false,
    seedDistratoCalimerioV15: false,
    seedCorrecaoWevertonV16: false,
    seedPendenciaMarioEletricistaV17: false,
    seedPendenciaJacksonV18: false,
    seedAtualizacaoPendenciaRobsonV19: false,
    seedAtualizacaoPendenciaFelipeV20: false,
    seedPendenciaGilmarV21: false,
    seedPendenciaHelioV22: false,
    seedPendenciaIsmaelV23: false,
    seedPendenciaCristianoV24: false,
    seedPlanejamentoMarketingV25: false,
    seedPlanejamentoFelipeAdvogadoV26: false,
    seedTarefaNotebookBrenoV27: false,
    seedLevantamentoDepositoV28: false,
    seedCorrecaoCoBrandingV29: false,
    seedPropostaConfissoesV30: false,
    seedPropostaRoberioTelhadoV31: false,
    seedEnderecoRoberioTelhadoV32: false,
    seedReclassificacaoRoberioExternoV33: false,
    seedControleEscalaDiariasV34: false,
    seedAzulejistaEdicarlosV35: false,
    seedConfissoesGlobalV36: false,
    realidadeFinanceira: null,
    permissoesCargos: null,
    idempotencia: {},
  };
}
function emptyDb() { return emptyTenantData(); }
function novaEmpresa({ id, nome, documento = '', plano = 'teste', statusAssinatura = 'teste', testeAte = null, assinaturaAte = null, dados = emptyTenantData(), onboarding = {} }) {
  return {
    id: id || crypto.randomUUID(), nome, documento, plano, statusAssinatura,
    testeAte, assinaturaAte, criadoEm: new Date().toISOString(),
    onboarding: { empresaCriada: true, primeiraObra: false, funcionarioConvidado: false, concluido: false, ...onboarding },
    dados,
  };
}
function empresaJ4(dados = emptyTenantData()) {
  return novaEmpresa({
    id: 'empresa-j4', nome: 'J4 Projetos & Construções LTDA', plano: 'interno',
    statusAssinatura: 'ativa', dados,
    onboarding: { primeiraObra: true, funcionarioConvidado: true, concluido: true },
  });
}
function normalizeStore(raw) {
  if (raw && raw.versao === 2 && Array.isArray(raw.empresas)) {
    raw.users = Array.isArray(raw.users) ? raw.users : [];
    raw.sessions = Array.isArray(raw.sessions) ? raw.sessions : [];
    raw.passwordResets = Array.isArray(raw.passwordResets) ? raw.passwordResets : [];
    for (const empresa of raw.empresas) {
      empresa.dados = { ...emptyTenantData(), ...(empresa.dados || {}) };
      for (const c of TENANT_COLLECTIONS) if (!Array.isArray(empresa.dados[c])) empresa.dados[c] = [];
      empresa.onboarding = { empresaCriada: true, primeiraObra: false, funcionarioConvidado: false, concluido: false, ...(empresa.onboarding || {}) };
    }
    if (MODO_J4) {
      if (!raw.empresas.some((e) => e.id === 'empresa-j4')) raw.empresas.unshift(empresaJ4());
      for (const u of raw.users) if (!u.empresaId) u.empresaId = 'empresa-j4';
      for (const sess of raw.sessions) {
        if (!sess.empresaId) {
          const u = raw.users.find((x) => x.id === sess.userId);
          sess.empresaId = u ? u.empresaId : 'empresa-j4';
        }
      }
    } else {
      // Produto nunca carrega a empresa interna J4, mesmo se apontarem
      // DATA_DIR para um banco copiado do serviço da J4.
      raw.empresas = raw.empresas.filter((e) => e.id !== 'empresa-j4');
      const ids = new Set(raw.empresas.map((e) => e.id));
      raw.users = raw.users.filter((u) => ids.has(u.empresaId));
      raw.sessions = raw.sessions.filter((sess) => ids.has(sess.empresaId));
      raw.passwordResets = raw.passwordResets.filter((r) => ids.has(r.empresaId));
    }
    return raw;
  }
  if (MODO_PRODUTO) return { versao: 2, empresas: [], users: [], sessions: [], passwordResets: [] };
  // Migração do banco single-tenant: tudo que já existia pertence à J4.
  const dados = { ...emptyTenantData(), ...(raw || {}) };
  const users = Array.isArray(dados.users) ? dados.users : [];
  const sessions = Array.isArray(dados.sessions) ? dados.sessions : [];
  delete dados.users; delete dados.sessions;
  for (const c of TENANT_COLLECTIONS) if (!Array.isArray(dados[c])) dados[c] = [];
  for (const u of users) u.empresaId = u.empresaId || 'empresa-j4';
  for (const sess of sessions) sess.empresaId = sess.empresaId || 'empresa-j4';
  return { versao: 2, empresas: [empresaJ4(dados)], users, sessions, passwordResets: [] };
}
let store = normalizeStore(null);
if (fs.existsSync(DB_FILE)) {
  try { store = normalizeStore(JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); }
  catch (e) { console.error('db.json inválido, começando vazio:', e.message); }
}
function empresaPorId(id) { return store.empresas.find((e) => e.id === id) || null; }
function empresaAtual() {
  const ctx = tenantContext.getStore();
  return (ctx && empresaPorId(ctx.empresaId)) || (MODO_J4 ? empresaPorId('empresa-j4') : store.empresas[0]) || null;
}
function comEmpresa(empresaId, fn) { return tenantContext.run({ empresaId }, fn); }
// Compatibilidade interna: `db.<coleção>` sempre aponta para a empresa do
// contexto da requisição. Usuários/sessões são globais, mas carregam empresaId
// e todas as rotas filtram pelo dono da sessão.
const db = new Proxy({}, {
  get(_target, prop) {
    if (prop === 'users' || prop === 'sessions' || prop === 'passwordResets' || prop === 'empresas') return store[prop];
    const empresa = empresaAtual();
    return empresa ? empresa.dados[prop] : undefined;
  },
  set(_target, prop, value) {
    if (prop === 'users' || prop === 'sessions' || prop === 'passwordResets' || prop === 'empresas') {
      store[prop] = value; return true;
    }
    const empresa = empresaAtual();
    if (!empresa) return false;
    empresa.dados[prop] = value; return true;
  },
});
let writeChain = Promise.resolve();
function save() {
  const snapshot = JSON.stringify(store, null, 2);
  writeChain = writeChain.then(() => new Promise((resolve, reject) => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFile(tmp, snapshot, (err) => {
      if (err) return reject(err);
      fs.rename(tmp, DB_FILE, (err2) => (err2 ? reject(err2) : resolve()));
    });
  })).catch((e) => console.error('Erro ao salvar dados:', e.message));
  return writeChain;
}
function criarBackup(motivo = 'manual') {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const nome = `backup-${stamp}-${String(motivo).replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'manual'}.json`;
  const arquivo = path.join(BACKUP_DIR, nome);
  fs.writeFileSync(arquivo, JSON.stringify(store, null, 2));
  const backups = fs.readdirSync(BACKUP_DIR).filter((f) => f.startsWith('backup-') && f.endsWith('.json')).sort();
  const retencao = Math.max(1, Number(process.env.BACKUP_RETENTION || 14));
  for (const antigo of backups.slice(0, Math.max(0, backups.length - retencao))) {
    try { fs.unlinkSync(path.join(BACKUP_DIR, antigo)); } catch { /* retenção é best-effort */ }
  }
  return { arquivo: nome, criadoEm: new Date().toISOString(), bytes: fs.statSync(arquivo).size };
}
function backupDiario() {
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    const existe = fs.existsSync(BACKUP_DIR) && fs.readdirSync(BACKUP_DIR).some((f) => f.startsWith(`backup-${hoje}`));
    if (!existe) criarBackup('diario');
  } catch (e) { console.error('Backup diário falhou:', e.message); }
}

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [, salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

function audit(user, acao, detalhe, extra = {}) {
  const empresa = empresaAtual();
  db.auditoria.unshift({ id: uid(), empresaId: empresa ? empresa.id : null, em: now(), usuarioId: user ? user.id : null, usuarioNome: user ? user.nome : 'sistema', cargo: user ? user.cargo : 'sistema', acao, detalhe, colecao: extra.colecao || null, registroId: extra.registroId || null, alteracoes: Array.isArray(extra.alteracoes) ? extra.alteracoes : [] });
  db.auditoria = db.auditoria.slice(0, 2000);
}
function diffRegistros(antes, depois) {
  const out = [];
  const chaves = new Set([...Object.keys(antes || {}), ...Object.keys(depois || {})]);
  for (const campo of chaves) {
    if (['senhaHash', 'tokenHash'].includes(campo)) continue;
    const a = antes ? antes[campo] : undefined; const b = depois ? depois[campo] : undefined;
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ campo, antes: a === undefined ? null : a, depois: b === undefined ? null : b });
  }
  return out.slice(0, 80);
}

/*
 * Carga inicial migrada do Painel da Construtora interno do Muse.
 * Roda uma única vez por banco (flag seedPainelMuseV1): no Render free o
 * banco é efêmero, então ao reiniciar/recriar a conta do dono os dados
 * voltam; com banco existente não duplica nem recria o que o dono excluir.
 */
function seedInitialData() {
  if (db.seedPainelMuseV1) return false;
  let cliente = db.clientes.find((c) => c.seedId === 'cliente-irina')
    || db.clientes.find((c) => String(c.nome || '').trim().toLowerCase() === 'irina');
  if (!cliente) {
    cliente = {
      id: uid(), seedId: 'cliente-irina', nome: 'Irina', documento: '', telefone: '', email: '',
      endereco: '', observacoes: '', criadoEm: now(), criadoPor: 'sistema',
    };
    db.clientes.push(cliente);
  }
  const etapaDeposito = () => ({
    id: uid(), seedId: 'etapa-deposito', nome: 'Depósito', percentual: 45, responsavel: '',
    dataInicio: '2026-12-01', dataFim: '2026-12-11', status: 'em andamento',
  });
  let obra = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial')
    || db.obras.find((o) => o.nome === 'Perdizes - Manutenção Predial');
  if (!obra) {
    obra = {
      id: uid(), seedId: 'obra-perdizes-manutencao-predial',
      nome: 'Perdizes - Manutenção Predial', clienteId: cliente.id, clienteNome: 'Irina',
      endereco: 'Rua Apinajés, 931 - Perdizes, São Paulo - SP, 05017-000',
      responsavel: 'Breno', status: 'em andamento', dataInicio: '2026-10-01', dataPrevisao: '',
      orcamento: 20000, progresso: 60,
      observacoes: 'Falta depósito, instalação de drenagem subsolo, pintura, grelha e pastilhas ducha.',
      etapas: [etapaDeposito()], criadoEm: now(), criadoPor: 'sistema',
    };
    db.obras.push(obra);
  } else {
    if (!obra.clienteId) obra.clienteId = cliente.id;
    obra.etapas = obra.etapas || [];
    if (!obra.etapas.some((e) => e.seedId === 'etapa-deposito' || e.nome === 'Depósito')) {
      obra.etapas.push(etapaDeposito());
    }
  }
  const lancamento = db.lancamentos.find((l) => l.seedId === 'lancamento-weverton-pintor')
    || db.lancamentos.find((l) => l.descricao === 'Weverton-Pintor' && Math.abs(Number(l.valor)) === 1800 && l.vencimento === '2026-10-20');
  if (!lancamento) {
    db.lancamentos.push({
      id: uid(), seedId: 'lancamento-weverton-pintor', obraId: '', tipo: 'despesa',
      descricao: 'Weverton-Pintor', categoria: 'Mão de obra', valor: 1800,
      vencimento: '2026-10-20', pagoEm: '', status: 'pendente', fornecedorId: '', clienteId: '',
      observacoes: 'Serviço no Santander de pintura\nOrçamento passado errado',
      conciliadoCom: null, criadoEm: now(), criadoPor: 'sistema',
    });
  }
  db.seedPainelMuseV1 = true;
  audit(null, 'seed.painel', 'Carga inicial do Painel da Construtora: obra "Perdizes - Manutenção Predial" (cliente Irina, etapa Depósito) e despesa "Weverton-Pintor".');
  return true;
}
/*
 * Propostas inventariadas no iCloud Drive do dono em 2026-12-08.
 * Roda uma única vez por banco (flag seedPropostasICloudV1), sem duplicar em
 * reinícios e sem recriar registros excluídos depois em banco existente.
 * Regra do dono: somente Perdizes está fechada/aprovada; todas as demais
 * propostas do iCloud entram como não aprovadas (status recusada).
 */
function seedPropostasICloud() {
  if (db.seedPropostasICloudV1) return false;
  const registros = [
    // [seedId, título, cliente, valor, data do arquivo, observação extra, validade]
    ['proposta-perdizes-manutencao-predial', 'Perdizes - Manutenção Predial', 'Irina', 20000, '', 'Única proposta realmente fechada, conforme o dono em 2026-12-08. Arquivo não localizado no iCloud Drive web; valor do orçamento da obra já migrada.', ''],
    ['proposta-icloud-vivaz-joao-de-lucca', 'VIVAZ João de Lucca Prime Executivo', 'VIVAZ João de Lucca Prime Executivo', 7909.80, '2026-10-29', '', ''],
    ['proposta-icloud-fusp', 'Fundação de Apoio à Universidade de São Paulo - FUSP', 'Fundação de Apoio à Universidade de São Paulo - FUSP', 0, '2026-05-29', '', ''],
    ['proposta-icloud-rua-helena', 'Rua Helena', '', 0, '2026-01-05', '', ''],
    ['proposta-icloud-sergio-halmarin', 'Sergio Halmarin', 'Sergio Halmarin', 0, '2026-01-07', '', ''],
    ['proposta-icloud-usp', 'Universidade de São Paulo - USP', 'Universidade de São Paulo - USP', 0, '2025-12-23', '', ''],
    ['proposta-icloud-anderson-oficina', 'Anderson Oficina', 'Anderson Oficina', 0, '2026-08-27', '', ''],
    ['proposta-icloud-cintia-barueri', 'Cintia - Barueri', 'Cintia', 0, '2026-04-12', '', ''],
    ['proposta-icloud-quantica-inovacao-saude', 'Quântica Inovação Saúde', 'Quântica Inovação Saúde', 0, '2026-04-12', '', ''],
    ['proposta-icloud-vanderlei-galpao-industrial', 'Vanderlei - Galpão Industrial', 'Vanderlei', 0, '2026-04-12', '', ''],
    ['proposta-icloud-nicolas-eletroduto', 'Nicolas - Instalação de Eletroduto', 'Nicolas', 0, '2026-04-29', 'Registro deduplicado das versões/cópias do mesmo cliente/escopo encontradas no iCloud.', ''],
    ['proposta-icloud-casacbh-manutencao', 'CasaCBH Manutenção', 'CasaCBH', 0, '2026-07-13', '', ''],
    ['proposta-icloud-eduardo-galpao', 'Eduardo Galpão', 'Eduardo', 0, '2026-04-29', '', ''],
    ['proposta-icloud-marcos-e-blas', 'Marcos e Blas', 'Marcos e Blas', 0, '2026-04-29', '', ''],
    ['proposta-icloud-piso-piratininga', 'Piso - Piratininga', '', 0, '2026-04-12', '', ''],
    ['proposta-icloud-rafael-girotto', 'Rafael Girotto', 'Rafael Girotto', 0, '2026-04-29', '', ''],
    ['proposta-icloud-felipe-valentim-lavador', 'Felipe Valentim - Lavador', 'Felipe Valentim', 0, '2026-01-22', '', ''],
    ['proposta-icloud-samantha', 'Samantha', 'Samantha', 0, '2026-04-29', '', ''],
    ['proposta-icloud-celebration-condominios', 'Celebration Condomínios', 'Celebration Condomínios', 10215212.80, '2026-07-13', 'Proposta de 23/04/2026. Valor do Celebration; consolidado dos 4 empreendimentos: R$ 23.781.969,41. Validade de 30 dias corridos da emissão; medição mensal.', '2026-05-23'],
    ['proposta-icloud-condominio-chrome-morumbi-cobertura', 'Condomínio Chrome Morumbi - Cobertura', 'Condomínio Chrome Morumbi', 0, '', 'Arquivo na pasta Arquivo do iCloud Drive; data não informada.', ''],
    ['proposta-icloud-shopee-hub-les-15-serra-es', 'Shopee HUB-LES-15-SERRA-ES', 'Shopee', 0, '', 'Arquivo na pasta Arquivo do iCloud Drive; data não informada.', ''],
    ['proposta-icloud-cyda', 'Cyda', 'Cyda', 0, '', 'Arquivo na pasta Arquivo do iCloud Drive; data não informada.', ''],
  ];
  const garantirCliente = (nome, seedId) => {
    if (!nome) return null;
    let cliente = db.clientes.find((c) => c.seedId === seedId)
      || db.clientes.find((c) => String(c.nome || '').trim().toLowerCase() === nome.toLowerCase());
    if (!cliente) {
      cliente = {
        id: uid(), seedId, nome, documento: '', telefone: '', email: '', endereco: '',
        observacoes: 'Cliente cadastrado a partir do inventário de propostas do iCloud Drive em 2026-12-08.',
        criadoEm: now(), criadoPor: 'sistema',
      };
      db.clientes.push(cliente);
    }
    return cliente;
  };
  let criadas = 0;
  for (const [seedId, titulo, clienteNome, valor, dataArquivo, extra, validade] of registros) {
    const existente = db.propostas.find((p) => p.seedId === seedId)
      || db.propostas.find((p) => String(p.titulo || '').trim().toLowerCase() === titulo.toLowerCase());
    if (existente) continue;
    const cliente = garantirCliente(clienteNome, seedId.replace('proposta-', 'cliente-'));
    const aprovada = seedId === 'proposta-perdizes-manutencao-predial';
    const partes = [
      aprovada
        ? 'Fonte: obra/proposta de Perdizes já migrada; arquivo não localizado no iCloud Drive web.'
        : `Fonte: arquivo de proposta no iCloud Drive${dataArquivo ? `, data do arquivo ${dataArquivo.split('-').reverse().join('/')}` : ''}.`,
      aprovada ? 'Status confirmado pelo dono: fechada/aprovada.' : 'Status confirmado pelo dono: não aprovada.',
    ];
    if (!aprovada && valor === 0) partes.push('Valor não extraído do PDF no iCloud; conferir no arquivo.');
    if (extra) partes.push(extra);
    const observacoes = partes.join(' ');
    db.propostas.push({
      id: uid(), seedId, clienteId: cliente ? cliente.id : '', clienteNome,
      titulo, descricao: observacoes, observacoes, valor,
      status: aprovada ? 'aprovada' : 'recusada', validade,
      dataArquivoICloud: dataArquivo, criadoEm: now(), criadoPor: 'sistema',
    });
    criadas += 1;
  }
  db.seedPropostasICloudV1 = true;
  audit(null, 'seed.propostas-icloud', `Inventário do iCloud Drive: ${criadas} proposta(s) cadastrada(s); somente Perdizes aprovada e as demais não aprovadas.`);
  return true;
}
/*
 * Registros reais conferidos em 2026-12-08: valores das propostas do
 * iCloud Drive, notas fiscais enviadas pelo dono, conciliação dos extratos
 * PJ e documentação/registros reutilizáveis da empresa.
 * Migração versionada (flag seedRegistrosReaisV2): atualiza registros do
 * seed anterior que estavam zerados, sem duplicar e sem recriar o que o
 * dono excluir depois que a migração rodar. Nenhum dado bancário sensível
 * (conta, CPF, chave) é gravado aqui.
 */
function seedRegistrosReaisV2() {
  if (db.seedRegistrosReaisV2) return false;
  const appendObs = (obj, texto) => {
    if (!obj || !texto) return;
    for (const campo of ['observacoes', 'descricao']) {
      if (obj[campo] === undefined && campo === 'descricao') continue;
      const atual = String(obj[campo] || '');
      if (!atual.includes(texto)) obj[campo] = atual ? `${atual} ${texto}` : texto;
    }
  };
  const garantirCliente = (nome, seedId, observacoes) => {
    let cliente = db.clientes.find((c) => c.seedId === seedId)
      || db.clientes.find((c) => String(c.nome || '').trim().toLowerCase() === nome.toLowerCase());
    if (!cliente) {
      cliente = { id: uid(), seedId, nome, documento: '', telefone: '', email: '', endereco: '',
        observacoes: observacoes || '', criadoEm: now(), criadoPor: 'sistema' };
      db.clientes.push(cliente);
    }
    return cliente;
  };
  const garantirDocumento = (doc) => {
    let existente = db.documentos.find((d) => d.seedId === doc.seedId);
    if (!existente) {
      existente = { id: uid(), obraId: '', numero: '', responsavel: '', validade: '',
        statusDocumento: 'inventariado', revisao: '', arquivo: null, arquivoNome: '',
        criadoEm: now(), criadoPor: 'sistema', ...doc };
      db.documentos.push(existente);
    }
    return existente;
  };
  const garantirContrato = (contrato) => {
    let existente = db.contratos.find((c) => c.seedId === contrato.seedId);
    if (!existente) {
      existente = { id: uid(), obraId: '', clienteId: '', fornecedorId: '', parteNome: '', tipo: 'prestacao_servicos',
        valor: 0, dataInicio: '', dataFim: '', statusAssinatura: 'a confirmar', status: 'inventariado',
        garantiaMeses: 0, garantiaAte: '', observacoes: '', aditivos: [],
        criadoEm: now(), criadoPor: 'sistema', ...contrato };
      existente.valorOriginal = Math.abs(Number(existente.valor) || 0);
      db.contratos.push(existente);
    }
    return existente;
  };
  const garantirLancamento = (lanc) => {
    let existente = db.lancamentos.find((l) => l.seedId === lanc.seedId);
    if (!existente) {
      existente = { id: uid(), obraId: '', centroCusto: '', contaBancariaId: '', competencia: '',
        vencimento: '', pagoEm: '', fornecedorId: '', clienteId: '', natureza: '', comportamento: 'variavel',
        recorrente: 'nao', observacoes: '', conciliadoCom: null, criadoEm: now(), criadoPor: 'sistema', ...lanc };
      db.lancamentos.push(existente);
    }
    return existente;
  };

  /* 1) Valores reais das propostas do iCloud (só Perdizes aprovada). */
  const valoresPropostas = {
    'proposta-icloud-fusp': { valor: 87500, nota: 'Escopo: gesso/alvenaria para abrigo/base de concreto.' },
    'proposta-icloud-rua-helena': { valor: 102112.50, clienteNome: 'Calimerio', nota: 'Responsabilidade técnica/gestão de reforma na Vila Olímpia. Recebimentos identificados no extrato PJ em nome de Calimerio Botos de Carvalho (R$ 28.515,50 no total, classificados como obra indireta/a identificar); proposta mantida como não aprovada até o dono confirmar o fechamento.' },
    'proposta-icloud-sergio-halmarin': { valor: 1500, nota: 'Avaliação técnica. Validade de 10 dias.' },
    'proposta-icloud-usp': { valor: 87500, nota: 'Escopo: serviços/adequações.' },
    'proposta-icloud-anderson-oficina': { valor: 469000, nota: 'Galpão/oficina de 200 m². Proposta de 17/06/2026, validade de 15 dias. Opção luxo: R$ 549.000,00.' },
    'proposta-icloud-cintia-barueri': { valor: 45400.54, nota: '' },
    'proposta-icloud-quantica-inovacao-saude': { valor: 189350.52, nota: '' },
    'proposta-icloud-vanderlei-galpao-industrial': { valor: 174550, nota: '' },
    'proposta-icloud-nicolas-eletroduto': { valor: 10750, nota: 'Somente mão de obra.' },
    'proposta-icloud-casacbh-manutencao': { valor: 38577.33, nota: 'Valor mensal. Vigência abr–dez/2025 conforme o PDF.' },
    'proposta-icloud-eduardo-galpao': { valor: 212186.10, nota: '' },
    'proposta-icloud-marcos-e-blas': { valor: 54902.36, nota: '' },
    'proposta-icloud-rafael-girotto': { valor: 260577.33, nota: '' },
    'proposta-icloud-felipe-valentim-lavador': { valor: 279761.31, nota: 'Validade de 15 dias.' },
    'proposta-icloud-samantha': { valor: 15424.50, nota: '' },
    'proposta-icloud-condominio-chrome-morumbi-cobertura': { valor: 35375, nota: 'Emissão em 03/07/2026.' },
    'proposta-icloud-shopee-hub-les-15-serra-es': { valor: 511974.98, nota: 'Proposta de 02/07/2026, validade de 15 dias, prazo de execução de 35–40 dias.' },
    'proposta-icloud-cyda': { valor: 5965.32, titulo: 'Cyda / Condomínio Charrua', nota: 'Valor em 2 parcelas.' },
  };
  for (const [seedId, dados] of Object.entries(valoresPropostas)) {
    const proposta = db.propostas.find((p) => p.seedId === seedId);
    if (!proposta) continue; // excluída pelo dono: não recriar
    const estavaZerada = !Number(proposta.valor)
      || String(proposta.descricao || '').includes('Valor não extraído')
      || String(proposta.observacoes || '').includes('Valor não extraído');
    if (estavaZerada) proposta.valor = dados.valor;
    proposta.status = 'recusada';
    if (dados.titulo && ['Cyda', ''].includes(String(proposta.titulo || '').trim())) proposta.titulo = dados.titulo;
    if (dados.clienteNome && !proposta.clienteNome) {
      const cliente = garantirCliente(dados.clienteNome, seedId.replace('proposta-', 'cliente-'),
        'Cliente identificado na proposta do iCloud Drive.');
      proposta.clienteNome = dados.clienteNome;
      if (!proposta.clienteId) proposta.clienteId = cliente.id;
    }
    for (const campo of ['descricao', 'observacoes']) {
      if (proposta[campo]) {
        proposta[campo] = String(proposta[campo])
          .replace(/\s*Valor não extraído do PDF no iCloud; conferir no arquivo\./g, '')
          .replace(/\s*Arquivo na pasta Arquivo do iCloud Drive; data não informada\./g, '');
      }
    }
    appendObs(proposta, 'Valor extraído do PDF da proposta no iCloud Drive.');
    if (dados.nota) appendObs(proposta, dados.nota);
  }
  // Nicolas: proposta técnica é registro separado da instalação de eletroduto.
  if (!db.propostas.some((p) => p.seedId === 'proposta-icloud-nicolas-tecnica')) {
    const clienteNicolas = garantirCliente('Nicolas', 'cliente-icloud-nicolas-eletroduto',
      'Cliente cadastrado a partir do inventário de propostas do iCloud Drive em 2026-12-08.');
    const obsNicolas = 'Fonte: arquivo de proposta técnica no iCloud Drive, data do arquivo 29/04/2026. '
      + 'Status confirmado pelo dono: não aprovada. Valor extraído do PDF da proposta no iCloud Drive.';
    db.propostas.push({ id: uid(), seedId: 'proposta-icloud-nicolas-tecnica', clienteId: clienteNicolas.id,
      clienteNome: 'Nicolas', titulo: 'Nicolas - Proposta Técnica', descricao: obsNicolas, observacoes: obsNicolas,
      valor: 17208, status: 'recusada', validade: '', dataArquivoICloud: '2026-04-29',
      criadoEm: now(), criadoPor: 'sistema' });
  }
  // Piso Piratininga é proposta de fornecedor, não proposta comercial da J4.
  db.propostas = db.propostas.filter((p) => p.seedId !== 'proposta-icloud-piso-piratininga');
  let fornecedorPiso = db.fornecedores.find((f) => f.seedId === 'fornecedor-piso-piratininga')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase().includes('piratininga'));
  if (!fornecedorPiso) {
    fornecedorPiso = { id: uid(), seedId: 'fornecedor-piso-piratininga',
      nome: 'Piso Piratininga (fornecedor de concreto/bomba)', documento: '', telefone: '', email: '',
      categoria: 'Concreto/bomba',
      observacoes: 'Proposta de fornecedor encontrada no iCloud Drive; não é proposta comercial da J4 a cliente.',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedorPiso);
  }
  if (!db.cotacoes.some((c) => c.seedId === 'cotacao-piso-piratininga')) {
    db.cotacoes.push({ id: uid(), seedId: 'cotacao-piso-piratininga', obraId: '', compraId: '',
      item: 'Concreto/bomba — Piso Piratininga', fornecedorId: fornecedorPiso.id,
      fornecedorNome: fornecedorPiso.nome, valor: 49000, prazoDias: 0,
      condicoes: 'R$ 49.000,00 à vista ou R$ 50.900,00 parcelado.',
      status: 'aberta',
      observacoes: 'Reclassificado de Propostas para Cotação/Fornecedor: é proposta de fornecedor de concreto/bomba (iCloud Drive, 12/04/2026), fora dos indicadores de propostas comerciais.',
      criadoEm: now(), criadoPor: 'sistema' });
  }

  /* 2) Perdizes: cliente formal, notas fiscais e recebimentos conciliados. */
  const clientePerdizes = garantirCliente('Edifício Spotlight Perdizes', 'cliente-edificio-spotlight-perdizes',
    'Cliente formal das notas fiscais de Perdizes. Contato registrado: Irina (papel a confirmar pelo dono).');
  const obraPerdizes = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial')
    || db.obras.find((o) => o.nome === 'Perdizes - Manutenção Predial');
  if (obraPerdizes) {
    if (!obraPerdizes.clienteNome || obraPerdizes.clienteNome === 'Irina') {
      obraPerdizes.clienteId = clientePerdizes.id;
      obraPerdizes.clienteNome = 'Edifício Spotlight Perdizes';
    }
    appendObs(obraPerdizes, 'Cliente formal: Edifício Spotlight Perdizes. Contato: Irina (papel a confirmar). '
      + 'Faturado e recebido por notas fiscais: R$ 14.601,50 de um orçamento de R$ 20.000,00. '
      + 'Saldo de R$ 5.398,50 a faturar/receber é pendência a confirmar com o dono, não conta a receber certa.');
  }
  const propostaPerdizes = db.propostas.find((p) => p.seedId === 'proposta-perdizes-manutencao-predial');
  if (propostaPerdizes) {
    propostaPerdizes.status = 'aprovada';
    if (!propostaPerdizes.clienteNome || propostaPerdizes.clienteNome === 'Irina') {
      propostaPerdizes.clienteId = clientePerdizes.id;
      propostaPerdizes.clienteNome = 'Edifício Spotlight Perdizes';
    }
    appendObs(propostaPerdizes, 'Cliente formal: Edifício Spotlight Perdizes; contato Irina. '
      + 'Notas fiscais emitidas e recebidas: R$ 14.601,50. Saldo de R$ 5.398,50 a confirmar.');
  }
  const notasPerdizes = [
    ['nota-perdizes-nfse-municipal-2', 'NFS-e municipal nº 2 — Perdizes', '2', '2026-10-10', 5949, '2026-10-19'],
    ['nota-perdizes-danfse-1', 'DANFSe nº 1 — Perdizes', '1', '2026-11-06', 3137.50, '2026-11-11'],
    ['nota-perdizes-danfse-2', 'DANFSe nº 2 — Perdizes', '2', '2026-11-06', 2770, '2026-11-10'],
    ['nota-perdizes-danfse-3', 'DANFSe nº 3 — Perdizes', '3', '2026-11-17', 2745, '2026-11-26'],
  ];
  for (const [seedId, titulo, numero, emissao, valor, recebidoEm] of notasPerdizes) {
    garantirDocumento({ seedId: `documento-${seedId}`, obraId: obraPerdizes ? obraPerdizes.id : '',
      titulo, tipo: 'nota_fiscal', numero, statusDocumento: 'emitida_e_recebida',
      valor, dataEmissao: emissao, recebidoEm, clienteNome: 'Edifício Spotlight Perdizes',
      faturamentoFormal: true,
      observacoes: `Nota fiscal de Perdizes emitida em ${emissao.split('-').reverse().join('/')} e recebida em ${recebidoEm.split('-').reverse().join('/')} (conciliado com extrato PJ). Sem retenções destacadas.` });
    garantirLancamento({ seedId: `lancamento-${seedId}`, obraId: obraPerdizes ? obraPerdizes.id : '',
      tipo: 'receita', descricao: titulo, categoria: 'Nota fiscal — faturamento formal',
      centroCusto: 'Perdizes - Manutenção Predial', valor, competencia: emissao,
      vencimento: recebidoEm, pagoEm: recebidoEm, status: 'pago', clienteId: clientePerdizes.id,
      observacoes: 'Recebimento conciliado com o extrato PJ. Faturamento formal por nota fiscal, sem retenções destacadas.' });
  }

  /* 3) COOPERPAC: faturado por nota, contrato divergente a conferir. */
  const clienteCooperpac = garantirCliente('COOPERPAC', 'cliente-cooperpac',
    'Cliente identificado por nota fiscal e contrato no iCloud Drive.');
  let obraCooperpac = db.obras.find((o) => o.seedId === 'obra-cooperpac')
    || db.obras.find((o) => String(o.nome || '').toUpperCase().startsWith('COOPERPAC'));
  if (!obraCooperpac) {
    obraCooperpac = { id: uid(), seedId: 'obra-cooperpac',
      nome: 'COOPERPAC — Readequação elétrica e hidráulica', clienteId: clienteCooperpac.id,
      clienteNome: 'COOPERPAC', endereco: '', responsavel: '',
      status: 'faturada — recebimento a confirmar', dataInicio: '2026-05-11', dataPrevisao: '',
      orcamento: 11680.50, progresso: 0,
      observacoes: 'Gestão/execução de readequação elétrica e hidráulica. Nota fiscal de R$ 14.556,00 emitida em 05/06/2026; '
        + 'contrato no iCloud de R$ 11.680,50 (prazo de 15 dias, início previsto em 11/05/2026). '
        + 'Divergência entre contrato e nota a conferir com o dono. Recebimento a confirmar.',
      etapas: [], criadoEm: now(), criadoPor: 'sistema' };
    db.obras.push(obraCooperpac);
  }
  garantirDocumento({ seedId: 'documento-nota-cooperpac-nfse-municipal-1', obraId: obraCooperpac.id,
    titulo: 'NFS-e municipal nº 1 — COOPERPAC', tipo: 'nota_fiscal', numero: '1',
    statusDocumento: 'emitida_recebimento_a_confirmar', valor: 14556, dataEmissao: '2026-06-05',
    recebidoEm: '', clienteNome: 'COOPERPAC', faturamentoFormal: true,
    observacoes: 'Gestão/execução de readequação elétrica e hidráulica. Emitida em 05/06/2026, sem retenções destacadas. Recebimento a confirmar.' });
  garantirLancamento({ seedId: 'lancamento-nota-cooperpac-nfse-municipal-1', obraId: obraCooperpac.id,
    tipo: 'receita', descricao: 'NFS-e municipal nº 1 — COOPERPAC (faturado, recebimento a confirmar)',
    categoria: 'Nota fiscal — faturamento formal', centroCusto: 'COOPERPAC', valor: 14556,
    competencia: '2026-06-05', vencimento: '', pagoEm: '', status: 'pendente', clienteId: clienteCooperpac.id,
    observacoes: 'Faturamento formal por nota fiscal. Recebimento a confirmar pelo dono; divergência com o contrato de R$ 11.680,50 a conferir.' });
  garantirContrato({ seedId: 'contrato-cooperpac', obraId: obraCooperpac.id, clienteId: clienteCooperpac.id,
    parteNome: 'COOPERPAC', titulo: 'Contrato COOPERPAC — readequação elétrica e hidráulica',
    valor: 11680.50, dataInicio: '2026-05-11', dataFim: '2026-05-26', status: 'faturado — recebimento a confirmar',
    observacoes: 'Contrato encontrado no iCloud Drive: R$ 11.680,50, prazo de 15 dias, início previsto em 11/05/2026. '
      + 'Nota fiscal emitida de R$ 14.556,00: divergência a conferir. Assinatura a confirmar.' });

  /* 4) Entradas PJ sem nota conciliada: indiretas/a identificar, não faturamento formal. */
  const entradasIndiretas = [
    ['entrada-indireta-mr-construcoes', 'Mr Construções', 37723.77],
    ['entrada-indireta-calimerio', 'Calimerio Botos de Carvalho', 28515.50],
    ['entrada-indireta-marielle', 'Marielle Gonçalves Paiva', 8000],
    ['entrada-indireta-aleff', 'Aleff Silva Sales', 885],
    ['entrada-indireta-nao-nomeados', 'Pagadores não nomeados no Santander', 9502.62],
  ];
  for (const [seedId, pagador, valor] of entradasIndiretas) {
    garantirLancamento({ seedId: `lancamento-${seedId}`, tipo: 'receita',
      descricao: `Obra indireta / a identificar — ${pagador}`,
      categoria: 'Obra indireta / a identificar', centroCusto: 'Empresa', valor,
      status: 'pago',
      observacoes: `Entrada no extrato PJ sem nota fiscal conciliada: não é faturamento formal. Pendência: dono identificar cliente/obra de ${pagador}.` });
  }
  garantirLancamento({ seedId: 'lancamento-aporte-caua-pj', tipo: 'aporte',
    descricao: 'Transferências de Cauã para a PJ — aporte/transferência a classificar',
    categoria: 'Aporte/transferência a classificar', centroCusto: 'Empresa', valor: 9294.32,
    status: 'pago',
    observacoes: 'Transferências do sócio para a conta PJ identificadas nos extratos. Não é receita nem faturamento formal; classificação final a confirmar pelo dono.' });

  /* 5) Contratos e documentação/registros reutilizáveis da empresa. */
  const clienteCbh = garantirCliente('CasaCBH', 'cliente-icloud-casacbh-manutencao',
    'Cliente cadastrado a partir do inventário de propostas do iCloud Drive em 2026-12-08.');
  garantirContrato({ seedId: 'contrato-cbh-hidraulico', clienteId: clienteCbh.id,
    parteNome: 'Confederação Brasileira de Hipismo (CBH)',
    titulo: 'Contrato CBH — sistema hidráulico', valor: 35300,
    dataInicio: '2026-04-29', dataFim: '2026-05-14', status: 'inventariado',
    observacoes: 'Contrato encontrado no iCloud Drive: sistema hidráulico, R$ 35.300,00, prazo de 15 dias, início previsto em 29/04/2026. Assinatura/vigência a confirmar.' });
  garantirContrato({ seedId: 'contrato-caua-inventariado', titulo: 'Contrato Cauã (inventariado)',
    status: 'inventariado', observacoes: 'Documento encontrado no iCloud Drive, apenas inventariado. Conteúdo restrito; valor/vigência/assinatura a confirmar.' });
  garantirContrato({ seedId: 'contrato-registrado-2026-10-30', titulo: 'Contrato registrado — 30/10/2026 (inventariado)',
    dataInicio: '2026-10-30', status: 'inventariado',
    observacoes: 'Contrato registrado encontrado no iCloud Drive, apenas inventariado. Valor/vigência/assinatura a confirmar.' });
  garantirContrato({ seedId: 'contrato-registrado-2026-11-14', titulo: 'Contrato registrado — 14/11/2026 (inventariado)',
    dataInicio: '2026-11-14', status: 'inventariado',
    observacoes: 'Contrato registrado encontrado no iCloud Drive, apenas inventariado. Valor/vigência/assinatura a confirmar.' });

  const documentosEmpresa = [
    ['documento-empresa-quadro-societario', 'Quadro societário da J4', 'societario', true],
    ['documento-empresa-rerratificacoes', 'Rerratificações societárias', 'societario', true],
    ['documento-empresa-comprovante-inscricao', 'Comprovante de inscrição da empresa', 'fiscal', true],
    ['documento-empresa-declaracoes-desimpedimento', 'Declarações e desimpedimento', 'fiscal', true],
    ['documento-empresa-autorizacao-endereco', 'Autorização de endereço comercial', 'fiscal', true],
    ['documento-empresa-inscricao-estadual', 'Inscrição estadual', 'fiscal', true],
    ['documento-empresa-inscricao-municipal', 'Inscrição municipal', 'fiscal', true],
    ['documento-empresa-apresentacao-tecnica', 'Apresentação técnica/comercial da J4', 'comercial', false],
    ['documento-empresa-cartao-visita', 'Cartão de visita da J4', 'comercial', false],
    ['documento-empresa-relatorios-modelos', 'Relatórios técnicos e modelos reutilizáveis', 'modelo_tecnico', false],
    ['documento-empresa-curriculos', 'Currículos da equipe/responsável (inventariado)', 'curriculo', true],
    ['documento-planilha-orcamento-quantica', 'Planilha de orçamento — Quântica Inovação Saúde', 'planilha_orcamento', false],
    ['documento-planilha-orcamento-nicolas', 'Planilha de orçamento — Nicolas', 'planilha_orcamento', false],
    ['documento-planilha-orcamento-samantha', 'Planilha de orçamento — Samantha', 'planilha_orcamento', false],
    ['documento-planilha-orcamento-lavador', 'Planilha de orçamento — Lavador / Canteiro Zona Sul', 'planilha_orcamento', false],
    ['documento-planilha-orcamento-marcos-blas', 'Planilha de orçamento — Marcos e Blas', 'planilha_orcamento', false],
    ['documento-planilha-orcamento-rafael-girotto', 'Planilha de orçamento — Rafael Girotto', 'planilha_orcamento', false],
    ['documento-planilha-orcamento-salas-comerciais', 'Planilha de orçamento — Salas Comerciais', 'planilha_orcamento', false],
    ['documento-planilha-j4-lpu-ups', 'Planilha J4-LPU-UPS', 'planilha_orcamento', false],
    ['documento-planilha-galpao-bdi25', 'Planilha Galpão Comercial BDI25', 'planilha_orcamento', false],
    ['documento-planilha-cronograma-medicao', 'Cronograma/medição de obra (planilha)', 'planilha_orcamento', false],
    ['documento-planilha-dados-obras-usp', 'Dados Obras USP (planilha)', 'planilha_orcamento', false],
    ['documento-acervo-listas-plantas-cbh', 'Listas e plantas CBH', 'acervo_tecnico', false],
    ['documento-acervo-hid-dwg', 'Biblioteca HID DWG — 39 arquivos de hidráulica', 'acervo_tecnico', false],
    ['documento-base-bdi-custos-glossarios', 'Referências de BDI, custos e glossários', 'base_tecnica', false],
  ];
  for (const [seedId, titulo, tipo, restrito] of documentosEmpresa) {
    garantirDocumento({ seedId, titulo, tipo, restrito: !!restrito,
      observacoes: `Registro reutilizável inventariado no iCloud Drive em 2026-12-08. Arquivo original permanece no iCloud; validade/status a confirmar.${restrito ? ' Acesso restrito (dono/financeiro).' : ''}` });
  }

  db.seedRegistrosReaisV2 = true;
  audit(null, 'seed.registros-reais-v2',
    'Valores reais das propostas do iCloud, notas fiscais/faturamento formal, entradas indiretas dos extratos e documentação da empresa cadastrados.');
  return true;
}

/*
 * Correção confirmada pelo dono em 2026-12-08 sobre os Pix dos extratos:
 * Calimerio = reforma geral de dois apartamentos (Rua Doutor Rodrigues
 * Alceu, 291 e Rua Inhambu, 666), não Rua Helena; MR Construções =
 * parceria empresarial "Co-Branding" (grafia corrigida pelo dono em 2026-12-10; ver V29), várias obras
 * diferentes. Migração versionada (flag seedConfirmacaoPixV3), idempotente e
 * sem duplicar lançamentos agregados já criados pela V2.
 */
function seedConfirmacaoPixV3() {
  if (db.seedConfirmacaoPixV3) return false;
  const appendObs = (obj, texto) => {
    if (!obj || !texto) return;
    const atual = String(obj.observacoes || '');
    if (!atual.includes(texto)) obj.observacoes = atual ? `${atual} ${texto}` : texto;
  };
  const garantirCliente = (nome, seedId, observacoes) => {
    let cliente = db.clientes.find((c) => c.seedId === seedId)
      || db.clientes.find((c) => String(c.nome || '').trim().toLowerCase() === nome.toLowerCase());
    if (!cliente) {
      cliente = { id: uid(), seedId, nome, documento: '', telefone: '', email: '', endereco: '',
        observacoes: observacoes || '', criadoEm: now(), criadoPor: 'sistema' };
      db.clientes.push(cliente);
    }
    return cliente;
  };
  const garantirObra = (seedId, dados) => {
    let obra = db.obras.find((o) => o.seedId === seedId)
      || db.obras.find((o) => String(o.nome || '').trim().toLowerCase() === dados.nome.toLowerCase());
    if (!obra) {
      obra = { id: uid(), seedId, responsavel: '', dataInicio: '', dataPrevisao: '',
        progresso: 0, etapas: [], criadoEm: now(), criadoPor: 'sistema', ...dados };
      db.obras.push(obra);
    }
    return obra;
  };
  const atualizarLancamento = (seedId, dados) => {
    let lanc = db.lancamentos.find((l) => l.seedId === seedId);
    if (!lanc) {
      lanc = { id: uid(), seedId, centroCusto: '', contaBancariaId: '', competencia: '',
        vencimento: '', pagoEm: '', fornecedorId: '', natureza: '', comportamento: 'variavel',
        recorrente: 'nao', conciliadoCom: null, criadoEm: now(), criadoPor: 'sistema' };
      db.lancamentos.push(lanc);
    }
    Object.assign(lanc, dados);
    return lanc;
  };

  /* Calimerio: cliente, obra dos dois apartamentos e proposta corrigida. */
  const clienteCalimerio = garantirCliente('Calimerio Botos de Carvalho', 'cliente-icloud-rua-helena',
    'Cliente confirmado pelo dono: reforma geral de dois apartamentos.');
  if (String(clienteCalimerio.nome || '').trim().toLowerCase() === 'calimerio') {
    clienteCalimerio.nome = 'Calimerio Botos de Carvalho';
  }
  clienteCalimerio.endereco = 'Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666';
  appendObs(clienteCalimerio, 'Obra confirmada pelo dono em 2026-12-08: reforma geral de dois apartamentos, '
    + 'Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666. Não é Rua Helena.');
  const obraCalimerio = garantirObra('obra-calimerio-reforma-dois-apartamentos', {
    nome: 'Calimerio - Reforma geral de dois apartamentos',
    clienteId: clienteCalimerio.id, clienteNome: 'Calimerio Botos de Carvalho',
    endereco: 'Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666',
    enderecos: ['Rua Doutor Rodrigues Alceu, 291', 'Rua Inhambu, 666'],
    status: 'em andamento', orcamento: 102112.50,
    observacoes: 'Reforma geral de dois apartamentos, confirmada pelo dono em 2026-12-08. '
      + 'Endereços: Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666. Não é Rua Helena. '
      + 'Valor proposto: R$ 102.112,50. Recebido por Pix identificados no extrato PJ: R$ 28.515,50. '
      + 'Diferença proposta × recebido de R$ 73.597,00 a confirmar (não é saldo a receber certo).',
  });
  // Se a obra já existia (criada manualmente), completa os vínculos sem apagar edições.
  obraCalimerio.clienteId = obraCalimerio.clienteId || clienteCalimerio.id;
  obraCalimerio.clienteNome = 'Calimerio Botos de Carvalho';
  if (!obraCalimerio.endereco) obraCalimerio.endereco = 'Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666';
  if (!Array.isArray(obraCalimerio.enderecos) || !obraCalimerio.enderecos.length) {
    obraCalimerio.enderecos = ['Rua Doutor Rodrigues Alceu, 291', 'Rua Inhambu, 666'];
  }
  if (!Number(obraCalimerio.orcamento)) obraCalimerio.orcamento = 102112.50;
  appendObs(obraCalimerio, 'Reforma geral de dois apartamentos: Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666. '
    + 'Recebido confirmado por Pix: R$ 28.515,50. Diferença proposta × recebido a confirmar.');

  const propostaCalimerio = db.propostas.find((p) => p.seedId === 'proposta-icloud-rua-helena');
  if (propostaCalimerio) {
    propostaCalimerio.titulo = 'Calimerio - Reforma geral de dois apartamentos';
    propostaCalimerio.clienteId = clienteCalimerio.id;
    propostaCalimerio.clienteNome = 'Calimerio Botos de Carvalho';
    propostaCalimerio.obraId = obraCalimerio.id;
    if (!Number(propostaCalimerio.valor)) propostaCalimerio.valor = 102112.50;
    propostaCalimerio.status = 'aprovada';
    const obs = 'Fonte: arquivo de proposta no iCloud Drive (nome original do arquivo: Rua Helena), data do arquivo 05/01/2026. '
      + 'Correção confirmada pelo dono em 2026-12-08: não é Rua Helena; são dois apartamentos, reforma geral, '
      + 'Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666. Proposta aprovada/fechada em execução. '
      + 'Valor proposto: R$ 102.112,50. Recebido por Pix identificados no extrato PJ: R$ 28.515,50. '
      + 'Diferença proposta × recebido de R$ 73.597,00 a confirmar (não é saldo a receber certo).';
    propostaCalimerio.descricao = obs;
    propostaCalimerio.observacoes = obs;
  }
  atualizarLancamento('lancamento-entrada-indireta-calimerio', {
    obraId: obraCalimerio.id, clienteId: clienteCalimerio.id, tipo: 'receita',
    descricao: 'Receita de obra sem nota (confirmada) — Calimerio Botos de Carvalho',
    categoria: 'Receita de obra sem nota — confirmada pelo dono',
    centroCusto: 'Calimerio - Reforma geral de dois apartamentos',
    valor: 28515.50, status: 'pago',
    observacoes: 'Pix recebidos identificados no extrato PJ, confirmados pelo dono em 2026-12-08 como pagamento '
      + 'da reforma geral de dois apartamentos (Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666). '
      + 'Receita de obra sem nota fiscal conciliada: não entra no faturamento formal.',
  });

  /* MR Construções: parceria empresarial Co-Branding, várias obras. */
  const clienteMr = garantirCliente('MR Construções Ltda', 'cliente-mr-construcoes',
    'Parceiro confirmado pelo dono: parceria empresarial Co-Branding, várias obras diferentes.');
  appendObs(clienteMr, 'Parceria empresarial Co-Branding com a MR Construções, várias obras diferentes a detalhar depois.');
  const obraMr = garantirObra('obra-mr-construcoes-subcontratacao', {
    nome: 'Parceria Co-Branding - MR Construções (várias obras)',
    clienteId: clienteMr.id, clienteNome: 'MR Construções Ltda',
    endereco: '', enderecos: [],
    status: 'parceria confirmada — várias obras a detalhar', orcamento: 0,
    observacoes: 'Parceria empresarial Co-Branding com a MR Construções, confirmada pelo dono em 2026-12-08. '
      + 'São várias obras diferentes, a detalhar depois; este é o registro guarda-chuva da parceria, não uma obra única. '
      + 'Recebido por Pix identificados no extrato PJ: R$ 37.723,77.',
  });
  obraMr.nome = 'Parceria Co-Branding - MR Construções (várias obras)';
  obraMr.status = 'parceria confirmada — várias obras a detalhar';
  obraMr.clienteId = obraMr.clienteId || clienteMr.id;
  obraMr.clienteNome = 'MR Construções Ltda';
  obraMr.observacoes = 'Parceria empresarial Co-Branding com a MR Construções, confirmada pelo dono em 2026-12-08. '
    + 'São várias obras diferentes, a detalhar depois; este é o registro guarda-chuva da parceria, não uma obra única. '
    + 'Recebido por Pix identificados no extrato PJ: R$ 37.723,77.';
  atualizarLancamento('lancamento-entrada-indireta-mr-construcoes', {
    obraId: obraMr.id, clienteId: clienteMr.id, tipo: 'receita',
    descricao: 'Receita sem nota (confirmada) — Parceria Co-Branding / MR Construções Ltda',
    categoria: 'Receita de obra sem nota — confirmada pelo dono',
    centroCusto: 'Parceria Co-Branding - MR Construções (várias obras)',
    valor: 37723.77, status: 'pago',
    observacoes: 'Pix recebidos identificados no extrato PJ, confirmados pelo dono em 2026-12-08 como receita '
      + 'da parceria empresarial Co-Branding com a MR Construções Ltda, referente a várias obras diferentes a detalhar depois. '
      + 'Sem nota fiscal conciliada: não entra no faturamento formal.',
  });

  db.seedConfirmacaoPixV3 = true;
  audit(null, 'seed.confirmacao-pix-v3',
    'Calimerio corrigido para reforma geral de dois apartamentos (Rodrigues Alceu, 291 e Inhambu, 666) '
    + 'com R$ 28.515,50 recebidos; MR Construções com R$ 37.723,77 como parceria empresarial Co-Branding, várias obras.');
  return true;
}

/*
 * Confirmações adicionais do dono em 2026-12-08:
 * - Marielle Gonçalves Paiva é esposa do Calimerio; os R$ 8.000,00 dela
 *   pertencem à mesma reforma geral dos dois apartamentos.
 * - COOPERPAC segue apenas como NF formal de R$ 14.556,00, sem recebimento
 *   inventado.
 * - Irina é contato/responsável do condomínio Edifício Spotlight na obra
 *   de Perdizes, mantendo o cliente formal.
 * Migração versionada (flag seedConfirmacoesDonoV4), idempotente.
 */
function seedConfirmacoesDonoV4() {
  if (db.seedConfirmacoesDonoV4) return false;
  const appendObs = (obj, texto) => {
    if (!obj || !texto) return;
    const atual = String(obj.observacoes || '');
    if (!atual.includes(texto)) obj.observacoes = atual ? `${atual} ${texto}` : texto;
  };
  const garantirCliente = (nome, seedId, observacoes) => {
    let cliente = db.clientes.find((c) => c.seedId === seedId)
      || db.clientes.find((c) => String(c.nome || '').trim().toLowerCase() === nome.toLowerCase());
    if (!cliente) {
      cliente = { id: uid(), seedId, nome, documento: '', telefone: '', email: '', endereco: '',
        observacoes: observacoes || '', criadoEm: now(), criadoPor: 'sistema' };
      db.clientes.push(cliente);
    }
    return cliente;
  };
  const atualizarTextoRecebidoCalimerio = (obj) => {
    if (!obj) return;
    for (const campo of ['descricao', 'observacoes']) {
      if (typeof obj[campo] !== 'string') continue;
      obj[campo] = obj[campo]
        .replaceAll('Recebido por Pix identificados no extrato PJ: R$ 28.515,50.',
          'Recebido vinculado à obra: R$ 36.515,50 (Calimerio R$ 28.515,50 + Marielle, esposa do Calimerio, R$ 8.000,00).')
        .replaceAll('Recebido confirmado por Pix: R$ 28.515,50.',
          'Recebido vinculado confirmado: R$ 36.515,50 (inclui Marielle, esposa do Calimerio, R$ 8.000,00).')
        .replaceAll('Diferença proposta × recebido de R$ 73.597,00',
          'Diferença proposta × recebido de R$ 65.597,00');
    }
  };

  /* Marielle vinculada ao Calimerio, sem duplicar o lançamento da V2. */
  const clienteCalimerio = garantirCliente('Calimerio Botos de Carvalho', 'cliente-icloud-rua-helena',
    'Cliente confirmado pelo dono: reforma geral de dois apartamentos.');
  const clienteMarielle = garantirCliente('Marielle Gonçalves Paiva', 'cliente-marielle-goncalves-paiva',
    'Esposa do Calimerio, conforme confirmação do dono em 2026-12-08. Pagamentos vinculados à reforma geral dos dois apartamentos.');
  clienteMarielle.nome = 'Marielle Gonçalves Paiva';
  appendObs(clienteMarielle, 'Esposa do Calimerio. R$ 8.000,00 recebidos vinculados à obra '
    + '“Calimerio - Reforma geral de dois apartamentos”.');
  appendObs(clienteCalimerio, 'Marielle Gonçalves Paiva é esposa do Calimerio; os R$ 8.000,00 dela '
    + 'foram incluídos junto aos recebimentos desta obra, totalizando R$ 36.515,50 vinculados.');
  let obraCalimerio = db.obras.find((o) => o.seedId === 'obra-calimerio-reforma-dois-apartamentos')
    || db.obras.find((o) => String(o.nome || '').trim().toLowerCase() === 'calimerio - reforma geral de dois apartamentos');
  if (!obraCalimerio) {
    obraCalimerio = { id: uid(), seedId: 'obra-calimerio-reforma-dois-apartamentos',
      nome: 'Calimerio - Reforma geral de dois apartamentos', clienteId: clienteCalimerio.id,
      clienteNome: 'Calimerio Botos de Carvalho',
      endereco: 'Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666',
      enderecos: ['Rua Doutor Rodrigues Alceu, 291', 'Rua Inhambu, 666'],
      responsavel: '', status: 'em andamento', dataInicio: '', dataPrevisao: '',
      orcamento: 102112.50, progresso: 0, etapas: [],
      observacoes: 'Reforma geral de dois apartamentos. Recebido vinculado: R$ 36.515,50 '
        + '(Calimerio R$ 28.515,50 + Marielle, esposa do Calimerio, R$ 8.000,00). '
        + 'Diferença proposta × recebido de R$ 65.597,00 a confirmar (não é saldo a receber certo).',
      criadoEm: now(), criadoPor: 'sistema' };
    db.obras.push(obraCalimerio);
  }
  atualizarTextoRecebidoCalimerio(obraCalimerio);
  appendObs(obraCalimerio, 'Marielle Gonçalves Paiva, esposa do Calimerio, incluída junto: '
    + 'R$ 8.000,00 dela vinculados a esta obra. Recebido vinculado total: R$ 36.515,50. '
    + 'Diferença proposta × recebido de R$ 65.597,00 a confirmar (não é saldo a receber certo).');
  const propostaCalimerio = db.propostas.find((p) => p.seedId === 'proposta-icloud-rua-helena');
  if (propostaCalimerio) {
    propostaCalimerio.obraId = obraCalimerio.id;
    atualizarTextoRecebidoCalimerio(propostaCalimerio);
    appendObs(propostaCalimerio, 'Marielle Gonçalves Paiva, esposa do Calimerio, incluída junto: '
      + 'R$ 8.000,00 dela vinculados a esta obra. Recebido vinculado total: R$ 36.515,50. '
      + 'Diferença proposta × recebido de R$ 65.597,00 a confirmar (não é saldo a receber certo).');
    if (typeof propostaCalimerio.descricao === 'string'
      && !propostaCalimerio.descricao.includes('Marielle Gonçalves Paiva, esposa do Calimerio')) {
      propostaCalimerio.descricao = `${propostaCalimerio.descricao} Marielle Gonçalves Paiva, esposa do Calimerio, `
        + 'incluída junto: R$ 8.000,00 dela vinculados a esta obra. Recebido vinculado total: R$ 36.515,50.';
    }
  }
  let lancMarielle = db.lancamentos.find((l) => l.seedId === 'lancamento-entrada-indireta-marielle');
  if (!lancMarielle) {
    lancMarielle = { id: uid(), seedId: 'lancamento-entrada-indireta-marielle', centroCusto: '',
      contaBancariaId: '', competencia: '', vencimento: '', pagoEm: '', fornecedorId: '',
      natureza: '', comportamento: 'variavel', recorrente: 'nao', conciliadoCom: null,
      criadoEm: now(), criadoPor: 'sistema' };
    db.lancamentos.push(lancMarielle);
  }
  Object.assign(lancMarielle, {
    obraId: obraCalimerio.id, clienteId: clienteMarielle.id, tipo: 'receita',
    descricao: 'Receita de obra sem nota (confirmada) — Calimerio / Marielle Gonçalves Paiva (esposa)',
    categoria: 'Receita de obra sem nota — confirmada pelo dono',
    centroCusto: 'Calimerio - Reforma geral de dois apartamentos',
    valor: 8000, status: 'pago',
    observacoes: 'Pix recebidos de Marielle Gonçalves Paiva identificados no extrato PJ. '
      + 'O dono confirmou em 2026-12-08 que Marielle é esposa do Calimerio e que os R$ 8.000,00 '
      + 'pertencem à reforma geral dos dois apartamentos (Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666). '
      + 'Receita de obra sem nota fiscal conciliada: não entra no faturamento formal.',
  });

  /* COOPERPAC: somente NF formal já registrada; nenhum recebimento inventado. */
  const documentoCooperpac = db.documentos.find((d) => d.seedId === 'documento-nota-cooperpac-nfse-municipal-1');
  if (documentoCooperpac) {
    documentoCooperpac.valor = 14556;
    documentoCooperpac.faturamentoFormal = true;
    if (!documentoCooperpac.recebidoEm) documentoCooperpac.statusDocumento = 'emitida_recebimento_a_confirmar';
    appendObs(documentoCooperpac, 'Confirmação do dono em 2026-12-08: COOPERPAC é esta NF de R$ 14.556,00, '
      + 'mantida como faturamento formal. Recebimento não evidenciado no extrato; não registrar como recebido sem evidência.');
  }
  const lancCooperpac = db.lancamentos.find((l) => l.seedId === 'lancamento-nota-cooperpac-nfse-municipal-1');
  if (lancCooperpac && lancCooperpac.status !== 'pago') {
    lancCooperpac.valor = 14556;
    lancCooperpac.categoria = 'Nota fiscal — faturamento formal';
    lancCooperpac.status = 'pendente';
    lancCooperpac.pagoEm = '';
    appendObs(lancCooperpac, 'NF formal de R$ 14.556,00 confirmada pelo dono; recebimento sem evidência no extrato.');
  }

  /* Irina: contato/responsável do condomínio, cliente formal preservado. */
  const clienteIrina = garantirCliente('Irina', 'cliente-irina',
    'Contato/responsável do condomínio Edifício Spotlight, na obra de Perdizes.');
  clienteIrina.nome = 'Irina';
  clienteIrina.observacoes = String(clienteIrina.observacoes || '')
    .replaceAll('papel a confirmar pelo dono', 'contato/responsável do condomínio Edifício Spotlight')
    .replaceAll('papel a confirmar', 'contato/responsável do condomínio Edifício Spotlight');
  appendObs(clienteIrina, 'Contato/responsável do condomínio Edifício Spotlight, na obra de Perdizes, '
    + 'conforme confirmação do dono em 2026-12-08. Cliente formal: Edifício Spotlight Perdizes.');
  const clienteSpotlight = garantirCliente('Edifício Spotlight Perdizes', 'cliente-edificio-spotlight-perdizes',
    'Cliente formal das notas fiscais de Perdizes. Contato/responsável do condomínio: Irina.');
  clienteSpotlight.observacoes = String(clienteSpotlight.observacoes || '')
    .replaceAll('Contato registrado: Irina (papel a confirmar pelo dono).',
      'Contato/responsável do condomínio: Irina.')
    .replaceAll('papel a confirmar pelo dono', 'contato/responsável do condomínio');
  appendObs(clienteSpotlight, 'Contato/responsável do condomínio: Irina, conforme confirmação do dono em 2026-12-08.');
  const obraPerdizes = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial')
    || db.obras.find((o) => o.nome === 'Perdizes - Manutenção Predial');
  if (obraPerdizes) {
    obraPerdizes.clienteId = clienteSpotlight.id;
    obraPerdizes.clienteNome = 'Edifício Spotlight Perdizes';
    obraPerdizes.contatoNome = 'Irina';
    obraPerdizes.contatoDescricao = 'Contato/responsável do condomínio Edifício Spotlight';
    obraPerdizes.observacoes = String(obraPerdizes.observacoes || '')
      .replaceAll('Contato: Irina (papel a confirmar).',
        'Contato/responsável do condomínio: Irina.')
      .replaceAll('papel a confirmar', 'contato/responsável do condomínio');
    appendObs(obraPerdizes, 'Irina é contato/responsável do condomínio Edifício Spotlight nesta obra, '
      + 'conforme confirmação do dono em 2026-12-08. Cliente formal mantido: Edifício Spotlight Perdizes.');
  }
  const propostaPerdizes = db.propostas.find((p) => p.seedId === 'proposta-perdizes-manutencao-predial');
  if (propostaPerdizes) {
    propostaPerdizes.clienteId = clienteSpotlight.id;
    propostaPerdizes.clienteNome = 'Edifício Spotlight Perdizes';
    propostaPerdizes.contatoNome = 'Irina';
    propostaPerdizes.contatoDescricao = 'Contato/responsável do condomínio Edifício Spotlight';
    for (const campo of ['descricao', 'observacoes']) {
      if (typeof propostaPerdizes[campo] === 'string') {
        propostaPerdizes[campo] = propostaPerdizes[campo]
          .replaceAll('contato Irina.', 'contato/responsável do condomínio: Irina.')
          .replaceAll('papel a confirmar', 'contato/responsável do condomínio');
      }
    }
    appendObs(propostaPerdizes, 'Irina é contato/responsável do condomínio Edifício Spotlight; '
      + 'cliente formal mantido: Edifício Spotlight Perdizes.');
  }

  db.seedConfirmacoesDonoV4 = true;
  audit(null, 'seed.confirmacoes-dono-v4',
    'Marielle (esposa do Calimerio) vinculada à reforma dos dois apartamentos, total recebido vinculado '
    + 'R$ 36.515,50; COOPERPAC mantida como NF formal de R$ 14.556,00 sem recebimento inventado; '
    + 'Irina registrada como contato/responsável do condomínio Edifício Spotlight em Perdizes.');
  return true;
}


/*
 * Realidade financeira/operacional confirmada pelo dono em 2026-12-08:
 * a empresa não tem R$ 1 em conta; recebido histórico não é dinheiro
 * disponível hoje. O único trabalho em andamento é Perdizes / Edifício
 * Spotlight, etapa Depósito. Das NF do Spotlight, só a impermeabilização
 * foi concluída (R$ 2.770,00 + R$ 2.745,00 = R$ 5.515,00); nas outras
 * atividades falta a outra metade no mesmo valor da NF emitida
 * (R$ 5.949,00 + R$ 3.137,50 = R$ 9.086,50 a receber ao concluir).
 * Calimerio, parceria Co-Branding/MR e COOPERPAC são histórico.
 * Migração versionada (flag seedRealidadeFinanceiraV5), idempotente.
 * O ajuste de saldo é um lançamento próprio (tipo ajuste_saldo): representa
 * as saídas históricas não detalhadas nos lançamentos agregados e zera o
 * saldo em conta sem apagar o recebido histórico nem virar despesa no DRE.
 */
function seedRealidadeFinanceiraV5() {
  if (db.seedRealidadeFinanceiraV5) return false;
  const appendObs = (obj, texto) => {
    if (!obj || !texto) return;
    const atual = String(obj.observacoes || '');
    if (!atual.includes(texto)) obj.observacoes = atual ? `${atual} ${texto}` : texto;
  };
  const substituir = (obj, pares) => {
    if (!obj) return;
    for (const campo of ['descricao', 'observacoes']) {
      if (typeof obj[campo] !== 'string') continue;
      for (const [de, para] of pares) obj[campo] = obj[campo].replaceAll(de, para);
    }
  };
  const textoOutraMetade = 'Única obra em andamento. Recebido histórico do Spotlight: R$ 14.601,50. '
    + 'A única atividade concluída é a impermeabilização/recuperação de piso externo '
    + '(NF de R$ 2.770,00 e R$ 2.745,00, total R$ 5.515,00). Nas outras atividades só a primeira '
    + 'metade foi faturada/recebida e falta a outra metade no mesmo valor de cada NF: '
    + 'umidade/mofo e repintura R$ 5.949,00 e recuperação de paredes da garagem/drenagem R$ 3.137,50. '
    + 'Total a receber do Spotlight ao concluir as atividades restantes/depósito: R$ 9.086,50. '
    + 'Esse valor é a receber condicionado à conclusão, não é dinheiro em conta.';
  const atividadesSpotlight = [
    { seedId: 'atividade-spotlight-impermeabilizacao', nome: 'Impermeabilização/recuperação de piso externo',
      status: 'concluída', valorRecebido: 5515, valorFaltaReceber: 0,
      notas: ['R$ 2.770,00', 'R$ 2.745,00'] },
    { seedId: 'atividade-spotlight-umidade-repintura', nome: 'Tratamento de umidade/mofo e repintura',
      status: 'em andamento — a concluir', valorRecebido: 5949, valorFaltaReceber: 5949,
      notas: ['R$ 5.949,00'] },
    { seedId: 'atividade-spotlight-garagem-drenagem', nome: 'Recuperação de paredes da garagem/drenagem',
      status: 'em andamento — a concluir', valorRecebido: 3137.50, valorFaltaReceber: 3137.50,
      notas: ['R$ 3.137,50'] },
  ];

  const obraPerdizes = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial')
    || db.obras.find((o) => o.nome === 'Perdizes - Manutenção Predial');
  if (obraPerdizes) {
    obraPerdizes.status = 'em andamento';
    obraPerdizes.unicaEmAndamento = true;
    obraPerdizes.recebimentoPendenteDescricao = 'A receber do Spotlight ao concluir as atividades restantes/depósito: R$ 9.086,50';
    obraPerdizes.valorOutraMetade = 9086.50;
    obraPerdizes.valorOutraMetadeAConfirmar = false;
    obraPerdizes.recebidoHistoricoSpotlight = 14601.50;
    obraPerdizes.aReceberSpotlight = 9086.50;
    obraPerdizes.atividadesSpotlight = atividadesSpotlight;
    obraPerdizes.etapas = obraPerdizes.etapas || [];
    for (const etapa of obraPerdizes.etapas) {
      if (etapa.seedId === 'etapa-deposito' || etapa.nome === 'Depósito') etapa.status = 'em andamento';
    }
    const etapasAtividades = [
      ['etapa-spotlight-impermeabilizacao', 'Impermeabilização/recuperação de piso externo', 100, 'concluída'],
      ['etapa-spotlight-umidade-repintura', 'Tratamento de umidade/mofo e repintura', 50, 'em andamento'],
      ['etapa-spotlight-garagem-drenagem', 'Recuperação de paredes da garagem/drenagem', 50, 'em andamento'],
    ];
    for (const [seedId, nome, percentual, status] of etapasAtividades) {
      let etapa = obraPerdizes.etapas.find((e) => e.seedId === seedId || e.nome === nome);
      if (!etapa) {
        etapa = { id: uid(), seedId, nome, percentual, responsavel: '', dataInicio: '', dataFim: '', status };
        obraPerdizes.etapas.push(etapa);
      } else {
        etapa.seedId = etapa.seedId || seedId;
        etapa.percentual = percentual;
        etapa.status = status;
      }
    }
    substituir(obraPerdizes, [[
      'Saldo de R$ 5.398,50 a faturar/receber é pendência a confirmar com o dono, não conta a receber certa.',
      'A receber ao concluir as atividades restantes/depósito: R$ 9.086,50 (outra metade das NF de R$ 5.949,00 e R$ 3.137,50).',
    ]]);
    appendObs(obraPerdizes, textoOutraMetade);
  }
  const propostaPerdizes = db.propostas.find((p) => p.seedId === 'proposta-perdizes-manutencao-predial');
  if (propostaPerdizes) {
    propostaPerdizes.status = 'aprovada';
    substituir(propostaPerdizes, [[
      'Saldo de R$ 5.398,50 a confirmar.',
      'A receber ao concluir as atividades restantes/depósito: R$ 9.086,50.',
    ]]);
    appendObs(propostaPerdizes, textoOutraMetade);
    if (typeof propostaPerdizes.descricao === 'string'
      && !propostaPerdizes.descricao.includes('Total a receber do Spotlight')) {
      propostaPerdizes.descricao = `${propostaPerdizes.descricao} ${textoOutraMetade}`;
    }
  }

  // NF do Spotlight por atividade e conta a receber condicionada.
  const notasSpotlight = [
    ['documento-nota-perdizes-nfse-municipal-2', 'Tratamento de umidade/mofo e repintura', 'em andamento — a concluir', 5949],
    ['documento-nota-perdizes-danfse-1', 'Recuperação de paredes da garagem/drenagem', 'em andamento — a concluir', 3137.50],
    ['documento-nota-perdizes-danfse-2', 'Impermeabilização/recuperação de piso externo', 'concluída', 0],
    ['documento-nota-perdizes-danfse-3', 'Impermeabilização/recuperação de piso externo', 'concluída', 0],
  ];
  for (const [seedId, atividade, statusAtividade, faltaReceber] of notasSpotlight) {
    const documento = db.documentos.find((d) => d.seedId === seedId);
    if (documento) {
      documento.atividadeSpotlight = atividade;
      documento.statusAtividade = statusAtividade;
      documento.valorFaltaReceber = faltaReceber;
      appendObs(documento, statusAtividade === 'concluída'
        ? 'Atividade concluída: impermeabilização com duas NF de valores praticamente iguais '
          + '(R$ 2.770,00 e R$ 2.745,00, total R$ 5.515,00).'
        : `Atividade em andamento/a concluir: esta NF é a primeira metade; falta receber `
          + `R$ ${faltaReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} ao concluir.`);
    }
  }
  const aReceberSpotlight = [
    ['lancamento-a-receber-spotlight-umidade-repintura',
      'A receber ao concluir — Spotlight: umidade/mofo e repintura (outra metade)', 5949],
    ['lancamento-a-receber-spotlight-garagem-drenagem',
      'A receber ao concluir — Spotlight: paredes da garagem/drenagem (outra metade)', 3137.50],
  ];
  for (const [seedId, descricao, valor] of aReceberSpotlight) {
    let lanc = db.lancamentos.find((l) => l.seedId === seedId);
    if (!lanc) {
      lanc = { id: uid(), seedId, centroCusto: 'Perdizes - Manutenção Predial',
        contaBancariaId: '', competencia: '', vencimento: '', pagoEm: '',
        fornecedorId: '', natureza: '', comportamento: 'variavel', recorrente: 'nao',
        conciliadoCom: null, criadoEm: now(), criadoPor: 'sistema' };
      db.lancamentos.push(lanc);
    }
    Object.assign(lanc, {
      obraId: obraPerdizes ? obraPerdizes.id : '',
      clienteId: obraPerdizes ? (obraPerdizes.clienteId || '') : '',
      tipo: 'receita', descricao,
      categoria: 'A receber ao concluir — Spotlight (outra metade)',
      centroCusto: 'Perdizes - Manutenção Predial',
      valor, vencimento: '', pagoEm: '', status: 'pendente',
      observacoes: 'Outra metade no mesmo valor da NF já emitida/recebida desta atividade. '
        + 'Recebimento condicionado à conclusão das atividades restantes/depósito do Spotlight. '
        + 'É a receber, não é dinheiro em conta hoje (saldo em conta: R$ 0,00).',
    });
  }

  const obraCalimerio = db.obras.find((o) => o.seedId === 'obra-calimerio-reforma-dois-apartamentos');
  if (obraCalimerio) {
    obraCalimerio.status = 'encerrada — histórico';
    obraCalimerio.unicaEmAndamento = false;
    appendObs(obraCalimerio, 'Obra encerrada/histórico, conforme o dono em 2026-12-08: não está em andamento. '
      + 'O recebido vinculado é histórico e não é dinheiro em conta hoje.');
  }
  const propostaCalimerio = db.propostas.find((p) => p.seedId === 'proposta-icloud-rua-helena');
  if (propostaCalimerio) {
    substituir(propostaCalimerio, [[
      'Proposta aprovada/fechada em execução.',
      'Proposta aprovada/fechada no histórico; obra encerrada, não está em andamento.',
    ]]);
    appendObs(propostaCalimerio, 'Histórico encerrado: recebido vinculado não é dinheiro em conta hoje.');
  }
  const obraMr = db.obras.find((o) => o.seedId === 'obra-mr-construcoes-subcontratacao');
  if (obraMr) {
    obraMr.status = 'parceria histórica — encerrada (várias obras)';
    obraMr.unicaEmAndamento = false;
    appendObs(obraMr, 'Parceria histórica/encerrada, conforme o dono em 2026-12-08: não é obra em andamento. '
      + 'O recebido da parceria é histórico e não é dinheiro em conta hoje.');
  }
  const obraCooperpac = db.obras.find((o) => o.seedId === 'obra-cooperpac');
  if (obraCooperpac) {
    obraCooperpac.status = 'encerrada — histórico (NF faturada; recebimento a confirmar)';
    obraCooperpac.unicaEmAndamento = false;
    appendObs(obraCooperpac, 'Histórico encerrado, conforme o dono em 2026-12-08: não está em andamento. '
      + 'NF formal de R$ 14.556,00 mantida; recebimento segue a confirmar, sem evidência no extrato.');
  }
  const contratoCooperpac = db.contratos.find((c) => c.seedId === 'contrato-cooperpac');
  if (contratoCooperpac) {
    contratoCooperpac.status = 'encerrado — histórico; recebimento a confirmar';
    appendObs(contratoCooperpac, 'Histórico encerrado; NF formal mantida e recebimento a confirmar.');
  }

  // Zera o saldo em conta sem apagar o histórico: os extratos PJ finais
  // estavam zerados e o dono confirmou que não há R$ 1 em conta. As saídas
  // históricas não foram detalhadas lançamento a lançamento, então o ajuste
  // compensa o movimento agregado. Calculado manualmente porque esta
  // migração roda na inicialização, antes das funções financeiras.
  const arred2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const saldoInicial = db.contasBancarias.reduce((a, c) => a + (Number(c.saldoInicial) || 0), 0);
  const movimentoSemAjuste = db.lancamentos
    .filter((l) => l.status === 'pago' && l.seedId !== 'lancamento-ajuste-realidade-saldo-v5')
    .reduce((a, l) => a + (['receita', 'aporte'].includes(l.tipo)
      ? Math.abs(Number(l.valor) || 0) : -Math.abs(Number(l.valor) || 0)), 0);
  const bancoSemLancamento = db.transacoesBanco
    .filter((t) => !t.lancamentoId)
    .reduce((a, t) => a + (Number(t.valor) || 0), 0);
  const saldoAntesDoAjuste = arred2(saldoInicial + movimentoSemAjuste + bancoSemLancamento);
  let ajuste = db.lancamentos.find((l) => l.seedId === 'lancamento-ajuste-realidade-saldo-v5');
  if (!ajuste) {
    ajuste = { id: uid(), seedId: 'lancamento-ajuste-realidade-saldo-v5', obraId: '',
      centroCusto: 'Empresa', contaBancariaId: '', competencia: '2026-12-08',
      vencimento: '2026-12-08', pagoEm: '2026-12-08', fornecedorId: '', clienteId: '',
      natureza: '', comportamento: '', recorrente: 'nao', conciliadoCom: null,
      criadoEm: now(), criadoPor: 'sistema' };
    db.lancamentos.push(ajuste);
  }
  Object.assign(ajuste, {
    tipo: 'ajuste_saldo',
    descricao: 'Ajuste de realidade — saldo em conta zerado (saídas históricas não detalhadas)',
    categoria: 'Ajuste de saldo',
    centroCusto: 'Empresa',
    valor: arred2(-saldoAntesDoAjuste),
    competencia: '2026-12-08', vencimento: '2026-12-08', pagoEm: '2026-12-08',
    status: 'pago',
    observacoes: 'O dono confirmou em 2026-12-08 que a empresa não tem R$ 1 em conta, coerente com os '
      + 'extratos PJ finais zerados. Recebido/faturamento histórico não é dinheiro disponível hoje. '
      + 'Este ajuste representa as saídas históricas não detalhadas nos lançamentos agregados e zera o '
      + 'saldo em conta; não é despesa nova, não entra no DRE e não apaga o histórico recebido.',
  });
  db.realidadeFinanceira = {
    saldoContaConfirmado: 0,
    confirmadoEm: '2026-12-08',
    unicaObraEmAndamento: 'Perdizes - Manutenção Predial (Edifício Spotlight), etapa Depósito',
    recebidoHistoricoSpotlight: 14601.50,
    aReceberSpotlight: 9086.50,
    observacao: 'Dinheiro em conta hoje: R$ 0,00. Recebido histórico do Spotlight de R$ 14.601,50 e '
      + 'a receber de R$ 9.086,50 ao concluir são valores separados e não representam saldo disponível.',
  };

  db.seedRealidadeFinanceiraV5 = true;
  audit(null, 'seed.realidade-financeira-v5',
    'Saldo em conta zerado por ajuste de realidade; única obra em andamento é Perdizes/Edifício Spotlight '
    + '(depósito; impermeabilização concluída; R$ 9.086,50 a receber ao concluir o restante); Calimerio, Co-Branding/MR e '
    + 'COOPERPAC marcados como histórico encerrado.');
  return true;
}

/*
 * Obra do Carlos informada pelo dono em 2026-12-10, já em andamento e ainda
 * não cadastrada. Serviço principal: assentamento de revestimento/piso
 * 90x90, 51 m² a R$ 70/m² = R$ 3.570,00. Extras (reboco de duas paredes e
 * contrapiso do banheiro) entraram sem valor informado: ficam como etapas/
 * observações, sem preço inventado. Medidas dos extras são aproximadas.
 * Endereço informado: Rua das Carpas, 180. O dono achou que fosse Vila
 * Prudente; a pesquisa indica Jardim Prudência/Vila Nova Caledônia,
 * São Paulo-SP, CEP 04648-125 — bairro a conferir.
 * Migração versionada (flag seedObraCarlosV6), idempotente, só no modo J4.
 */
function seedObraCarlosV6() {
  if (db.seedObraCarlosV6) return false;
  const appendObs = (obj, texto) => {
    if (!obj || !texto) return;
    const atual = String(obj.observacoes || '');
    if (!atual.includes(texto)) obj.observacoes = atual ? `${atual} ${texto}` : texto;
  };
  const endereco = 'Rua das Carpas, 180 - Jardim Prudência/Vila Nova Caledônia, São Paulo - SP, 04648-125';
  const obsEndereco = 'Endereço informado pelo dono em 2026-12-10: Rua das Carpas, 180. '
    + 'Ele achou que fosse Vila Prudente; a pesquisa indica Jardim Prudência/Vila Nova Caledônia, '
    + 'São Paulo-SP, CEP 04648-125. Conferir o bairro.';
  const obsObra = 'Obra em andamento informada pelo dono em 2026-12-10, ainda não cadastrada. '
    + 'Serviço principal: assentamento de revestimento/piso 90x90, 51 m² a R$ 70,00/m² = R$ 3.570,00. '
    + 'Demandas extras surgidas durante o piso, sem valor informado (não precificadas): reboco de duas '
    + 'paredes (medidas aproximadas: uma cerca de 2,00 x 2,00 m e outra cerca de 0,90 x 2,50 m) e '
    + 'contrapiso de banheiro cerca de 1,85 x 2,00 m, com recorte. '
    + 'Falta pouco: piso do banheiro e reboco da outra parede. ' + obsEndereco;

  let cliente = db.clientes.find((c) => c.seedId === 'cliente-carlos-rua-das-carpas')
    || db.clientes.find((c) => String(c.nome || '').trim().toLowerCase() === 'carlos'
      && String(c.endereco || '').toLowerCase().includes('carpas'));
  if (!cliente) {
    cliente = { id: uid(), seedId: 'cliente-carlos-rua-das-carpas', nome: 'Carlos',
      documento: '', telefone: '', email: '', endereco, observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.clientes.push(cliente);
  }
  cliente.seedId = cliente.seedId || 'cliente-carlos-rua-das-carpas';
  if (!cliente.endereco) cliente.endereco = endereco;
  appendObs(cliente, obsEndereco);

  let obra = db.obras.find((o) => o.seedId === 'obra-carlos-rua-das-carpas')
    || db.obras.find((o) => String(o.endereco || '').toLowerCase().includes('rua das carpas')
      && String(o.clienteNome || o.nome || '').toLowerCase().includes('carlos'));
  if (!obra) {
    obra = { id: uid(), seedId: 'obra-carlos-rua-das-carpas',
      nome: 'Carlos - Assentamento de piso 90x90', clienteId: cliente.id, clienteNome: 'Carlos',
      endereco, responsavel: '', status: 'em andamento', dataInicio: '', dataPrevisao: '',
      orcamento: 3570, progresso: 0, observacoes: '', etapas: [],
      criadoEm: now(), criadoPor: 'sistema' };
    db.obras.push(obra);
  }
  obra.seedId = obra.seedId || 'obra-carlos-rua-das-carpas';
  obra.clienteId = obra.clienteId || cliente.id;
  obra.clienteNome = obra.clienteNome || 'Carlos';
  if (!obra.endereco) obra.endereco = endereco;
  obra.status = 'em andamento';
  if (!Number(obra.orcamento)) obra.orcamento = 3570;
  appendObs(obra, obsObra);

  obra.etapas = obra.etapas || [];
  const etapas = [
    ['etapa-carlos-piso-90x90', 'Assentamento de revestimento/piso 90x90 (51 m²)'],
    ['etapa-carlos-reboco-paredes', 'Reboco de duas paredes (aprox. 2,00 x 2,00 m e 0,90 x 2,50 m) — extra sem valor informado'],
    ['etapa-carlos-contrapiso-banheiro', 'Contrapiso do banheiro (aprox. 1,85 x 2,00 m, com recorte) — extra sem valor informado'],
    ['etapa-carlos-piso-banheiro', 'Piso do banheiro — falta fazer'],
  ];
  for (const [seedId, nome] of etapas) {
    let etapa = obra.etapas.find((e) => e.seedId === seedId || e.nome === nome);
    if (!etapa) {
      etapa = { id: uid(), seedId, nome, percentual: 0, responsavel: '',
        dataInicio: '', dataFim: '', status: 'em andamento' };
      obra.etapas.push(etapa);
    } else {
      etapa.seedId = etapa.seedId || seedId;
    }
  }

  // Item principal do orçamento; extras ficam fora do orçamento por não
  // terem valor informado. A migração de orçamentos versionados cria a
  // versão vigente a partir deste item na inicialização.
  const itemSeedId = 'orcamento-carlos-piso-90x90';
  if (!db.orcamento.some((i) => i.seedId === itemSeedId || i.id === itemSeedId)
    && !db.orcamentoVersoes.some((v) => v.obraId === obra.id
      && (v.itens || []).some((i) => i.itemId === itemSeedId))) {
    db.orcamento.push({ id: itemSeedId, seedId: itemSeedId, obraId: obra.id,
      categoria: 'Revestimento', descricao: 'Assentamento de revestimento/piso 90x90',
      codigo: '', unidade: 'm²', quantidade: 51, precoUnitario: 70, bdiPercentual: 0,
      composicaoId: '', ordem: 0, valorPrevisto: 3570,
      criadoEm: now(), criadoPor: 'sistema' });
  }

  // Não é mais a única obra em andamento: Perdizes/Spotlight segue em
  // andamento e a do Carlos também.
  const obraPerdizes = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial');
  if (obraPerdizes) {
    obraPerdizes.unicaEmAndamento = false;
    if (typeof obraPerdizes.observacoes === 'string') {
      obraPerdizes.observacoes = obraPerdizes.observacoes.replace(
        'Única obra em andamento. ',
        'Obra em andamento (desde 2026-12-10, também a obra do Carlos, Rua das Carpas, 180). ');
    }
  }
  if (db.realidadeFinanceira && typeof db.realidadeFinanceira === 'object') {
    db.realidadeFinanceira.unicaObraEmAndamento = null;
    db.realidadeFinanceira.obrasEmAndamento = [
      'Perdizes - Manutenção Predial (Edifício Spotlight), etapa Depósito',
      'Carlos - Assentamento de piso 90x90 (Rua das Carpas, 180)',
    ];
  }

  db.seedObraCarlosV6 = true;
  audit(null, 'seed.obra-carlos-v6',
    'Obra do Carlos (Rua das Carpas, 180) cadastrada em andamento: piso 90x90, 51 m² a R$ 70/m² '
    + '= R$ 3.570,00; extras de reboco e contrapiso do banheiro como etapas sem valor informado; '
    + 'bairro a conferir (pesquisa indica Jardim Prudência/Vila Nova Caledônia, não Vila Prudente).');
  return true;
}

/*
 * Lista de material do Depósito (Perdizes/Edifício Spotlight) informada pelo
 * dono em 2026-12-10 e registro da Poli na equipe/RH.
 * Comprado em 2026-12-09: 1 Bianco, 1 cimento de 20 kg e 1 cola para piso
 * (tipo a confirmar — transcrição incerta). Falta comprar: 2 baldes de massa
 * corrida do maior tamanho, piso do depósito para cerca de 5 m² e 1 balde de
 * cimento queimado. Rodapé será cortado das próprias peças do piso.
 * Sem valores informados: nenhum preço é inventado.
 * Poli entra como registro de equipe/RH (auxiliar administrativa), sem login,
 * sem senha e sem acesso novo: os registros feitos por ela são a pedido do dono.
 * Migração versionada (flag seedMaterialDepositoPoliV7), idempotente, só J4.
 */
function seedMaterialDepositoPoliV7() {
  if (db.seedMaterialDepositoPoliV7) return false;
  const obra = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial')
    || db.obras.find((o) => o.nome === 'Perdizes - Manutenção Predial');
  const obraId = obra ? obra.id : '';
  const itens = [
    ['compra-deposito-bianco', 'Bianco', 1, 'un', 'comprada', '2026-12-09',
      'Comprado em 2026-12-09, conforme o dono. Material da etapa Depósito.'],
    ['compra-deposito-cimento-20kg', 'Cimento 20 kg', 1, 'saco', 'comprada', '2026-12-09',
      'Comprado em 2026-12-09, conforme o dono. Material da etapa Depósito.'],
    ['compra-deposito-cola-piso', 'Cola para piso (tipo a confirmar)', 1, 'un', 'comprada', '2026-12-09',
      'Comprada em 2026-12-09, conforme o dono. Tipo da cola a confirmar (transcrição incerta). Material da etapa Depósito.'],
    ['compra-deposito-massa-corrida', 'Massa corrida — balde do maior tamanho', 2, 'balde', 'solicitada', '',
      'Falta comprar, conforme o dono em 2026-12-10. Material da etapa Depósito.'],
    ['compra-deposito-piso-5m2', 'Piso do depósito (cerca de 5 m²)', 5, 'm²', 'solicitada', '',
      'Falta comprar, conforme o dono em 2026-12-10. Rodapé será cortado das próprias peças do piso: não comprar rodapé separado.'],
    ['compra-deposito-cimento-queimado', 'Cimento queimado', 1, 'balde', 'solicitada', '',
      'Falta comprar, conforme o dono em 2026-12-10. Material da etapa Depósito.'],
  ];
  for (const [seedId, item, quantidade, unidade, status, dataPedido, observacoes] of itens) {
    let compra = db.compras.find((c) => c.seedId === seedId);
    if (!compra) {
      compra = { id: uid(), seedId, obraId, etapa: 'Depósito', item, quantidade, unidade,
        urgencia: '', observacoes, status, fornecedorId: '', fornecedorNome: '',
        valorEstimado: 0, dataPedido, dataPrometida: '', dataEntrega: '',
        solicitadoPor: 'Poli (auxiliar administrativa), a pedido do dono',
        criadoEm: now(), criadoPor: 'sistema' };
      db.compras.push(compra);
    }
  }
  let poli = db.rh.find((p) => p.seedId === 'rh-poli-auxiliar-administrativa')
    || db.rh.find((p) => String(p.nome || '').trim().toLowerCase() === 'poli');
  if (!poli) {
    poli = { id: uid(), seedId: 'rh-poli-auxiliar-administrativa', nome: 'Poli',
      cargo: 'Auxiliar administrativa', obraId: '', telefone: '', documento: '',
      salario: 0, admissao: '2026-12-10', desligamento: '', motivoDesligamento: '',
      status: 'ativa', avaliacao: '', asoVencimento: '', nrVencimento: '',
      observacoes: '', criadoEm: now(), criadoPor: 'sistema' };
    db.rh.push(poli);
  }
  poli.seedId = poli.seedId || 'rh-poli-auxiliar-administrativa';
  poli.cargo = poli.cargo || 'Auxiliar administrativa';
  poli.status = poli.status || 'ativa';
  const obsPoli = 'Auxiliar administrativa da J4 registrada a pedido do dono em 2026-12-10. '
    + 'Os registros feitos pela Poli no sistema são a pedido do dono, para ele e os funcionários '
    + 'consultarem depois. Registro de equipe sem login, sem senha e sem acesso próprio.';
  if (!String(poli.observacoes || '').includes(obsPoli)) {
    poli.observacoes = poli.observacoes ? `${poli.observacoes} ${obsPoli}` : obsPoli;
  }
  db.seedMaterialDepositoPoliV7 = true;
  audit(null, 'seed.material-deposito-poli-v7',
    'Material do Depósito (Perdizes/Spotlight): comprados em 2026-12-09 Bianco, cimento 20 kg e cola '
    + 'para piso (tipo a confirmar); falta comprar 2 baldes de massa corrida do maior tamanho, piso '
    + 'para cerca de 5 m² (rodapé cortado das próprias peças) e 1 balde de cimento queimado. '
    + 'Poli registrada na equipe/RH como auxiliar administrativa, sem login/senha.');
  return true;
}

/*
 * Correção informada pelo dono em 2026-12-10 para a obra da Rua das Carpas,
 * 180: o cliente é Edicarlos (não Carlos) e o piso 90x90 de 51 m² foi
 * fechado por empreitada única de R$ 4.000,00 (equivalente a R$ 78,43/m²),
 * substituindo R$ 70/m² = R$ 3.570,00. Reboco e contrapiso continuam sem
 * preço fechado: valor pendente de acerto, sem valor inventado.
 * Migração versionada (flag seedCorrecaoEdicarlosV8), idempotente, só J4.
 * Se já houver orçamento versionado, cria nova revisão vigente e preserva a
 * versão anterior no histórico; em banco novo, corrige o item antes da
 * migração que cria a versão original.
 */
function seedCorrecaoEdicarlosV8() {
  if (db.seedCorrecaoEdicarlosV8) return false;
  const obra = db.obras.find((o) => o.seedId === 'obra-carlos-rua-das-carpas')
    || db.obras.find((o) => String(o.endereco || '').toLowerCase().includes('rua das carpas')
      && /(^|\b)(carlos|edicarlos)(\b|$)/i.test(String(o.clienteNome || o.nome || '')));
  if (!obra) { db.seedCorrecaoEdicarlosV8 = true; return true; }
  const cliente = db.clientes.find((c) => c.id === obra.clienteId)
    || db.clientes.find((c) => c.seedId === 'cliente-carlos-rua-das-carpas');
  if (cliente) cliente.nome = 'Edicarlos';
  obra.nome = 'Edicarlos - Assentamento de piso 90x90';
  obra.clienteNome = 'Edicarlos';
  if (cliente) obra.clienteId = cliente.id;
  const correcao = 'Correção do dono em 2026-12-10: cliente Edicarlos; piso 90x90 de 51 m² fechado '
    + 'por empreitada única de R$ 4.000,00 (equivalente a R$ 78,43/m²), substituindo '
    + 'R$ 70,00/m² = R$ 3.570,00. Reboco e contrapiso com valor pendente de acerto.';
  obra.observacoes = String(obra.observacoes || '')
    .replace('51 m² a R$ 70,00/m² = R$ 3.570,00',
      '51 m² fechado por empreitada única de R$ 4.000,00 (equivalente a R$ 78,43/m²)')
    .replace('Demandas extras surgidas durante o piso, sem valor informado (não precificadas):',
      'Demandas extras surgidas durante o piso, com valor pendente de acerto (não precificadas):');
  if (!obra.observacoes.includes(correcao)) {
    obra.observacoes = obra.observacoes ? `${obra.observacoes} ${correcao}` : correcao;
  }
  for (const etapa of obra.etapas || []) {
    if (['etapa-carlos-reboco-paredes', 'etapa-carlos-contrapiso-banheiro'].includes(etapa.seedId)) {
      etapa.nome = String(etapa.nome || '').replace('extra sem valor informado',
        'extra, valor pendente de acerto');
      if (!etapa.nome.includes('valor pendente de acerto')) etapa.nome += ' — valor pendente de acerto';
    }
  }
  const obraPerdizes = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial');
  if (obraPerdizes && typeof obraPerdizes.observacoes === 'string') {
    obraPerdizes.observacoes = obraPerdizes.observacoes.replace(
      'também a obra do Carlos, Rua das Carpas, 180',
      'também a obra do Edicarlos, Rua das Carpas, 180');
  }
  if (db.realidadeFinanceira && Array.isArray(db.realidadeFinanceira.obrasEmAndamento)) {
    db.realidadeFinanceira.obrasEmAndamento = db.realidadeFinanceira.obrasEmAndamento.map((nome) =>
      String(nome).replace('Carlos - Assentamento de piso 90x90',
        'Edicarlos - Assentamento de piso 90x90'));
  }

  const descricaoItem = 'Assentamento de revestimento/piso 90x90 — 51 m², empreitada única '
    + '(equivalente a R$ 78,43/m²)';
  // Helpers locais: esta migração roda na inicialização, antes das
  // definições de str/num/round2 usadas por normalizarItemOrcamento.
  const arred2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const valorItem = (i) => arred2((Number(i.quantidade) || 0) * (Number(i.precoUnitario) || 0)
    * (1 + (Number(i.bdiPercentual) || 0) / 100));
  const sincronizarLocal = (orcamentoLocal, versaoLocal) => {
    if (obra.orcamentoLegado === undefined) obra.orcamentoLegado = Number(obra.orcamento) || 0;
    obra.orcamento = versaoLocal.totais.preco;
    orcamentoLocal.versaoVigenteId = versaoLocal.id;
    db.orcamento = db.orcamento.filter((i) => i.obraId !== obra.id);
    for (const item of versaoLocal.itens) {
      db.orcamento.push({ id: item.itemId, obraId: obra.id, categoria: item.categoria,
        descricao: item.descricao, codigo: item.codigo || '', unidade: item.unidade,
        quantidade: item.quantidade, precoUnitario: item.precoUnitario,
        bdiPercentual: item.bdiPercentual || 0, composicaoId: item.composicaoId || '',
        ordem: item.ordem || 0, valorPrevisto: valorItem(item),
        criadoEm: versaoLocal.criadoEm, criadoPor: versaoLocal.autorNome });
    }
  };
  const orcamento = db.orcamentos.find((o) => o.obraId === obra.id);
  const versoes = orcamento
    ? db.orcamentoVersoes.filter((v) => v.orcamentoId === orcamento.id).sort((a, b) => a.numero - b.numero)
    : [];
  const versaoCorrecaoId = 'versao-edicarlos-empreitada-4000-v8';
  const versaoExistente = versoes.find((v) => v.seedId === versaoCorrecaoId);
  if (orcamento && versoes.length && !versaoExistente) {
    const vigente = versoes.find((v) => v.id === orcamento.versaoVigenteId)
      || versoes.filter((v) => v.status === 'vigente').at(-1) || versoes.at(-1);
    const itensBase = (vigente && vigente.itens && vigente.itens.length)
      ? vigente.itens
      : db.orcamento.filter((i) => i.obraId === obra.id);
    let trocouPiso = false;
    const itens = itensBase.map((item, idx) => {
      const ehPiso = item.itemId === 'orcamento-carlos-piso-90x90'
        || item.id === 'orcamento-carlos-piso-90x90'
        || /piso 90x90/i.test(String(item.descricao || ''));
      if (!ehPiso) return { ...item, itemId: item.itemId || item.id || uid(), ordem: idx, subtotal: valorItem(item) };
      trocouPiso = true;
      const corrigido = { ...item, itemId: item.itemId || item.id || 'orcamento-carlos-piso-90x90',
        categoria: item.categoria || 'Revestimento', descricao: descricaoItem, codigo: item.codigo || '',
        unidade: 'empreitada', quantidade: 1, precoUnitario: 4000, bdiPercentual: 0,
        composicaoId: '', ordem: idx };
      corrigido.subtotal = valorItem(corrigido);
      return corrigido;
    });
    if (!trocouPiso) {
      const novo = { itemId: 'orcamento-carlos-piso-90x90', categoria: 'Revestimento',
        descricao: descricaoItem, codigo: '', unidade: 'empreitada', quantidade: 1,
        precoUnitario: 4000, bdiPercentual: 0, composicaoId: '', ordem: itens.length };
      novo.subtotal = valorItem(novo);
      itens.push(novo);
    }
    const custo = arred2(itens.reduce((a, i) => a + (Number(i.quantidade) || 0) * (Number(i.precoUnitario) || 0), 0));
    const preco = arred2(itens.reduce((a, i) => a + valorItem(i), 0));
    const versao = {
      id: uid(), seedId: versaoCorrecaoId, orcamentoId: orcamento.id, obraId: obra.id,
      numero: Math.max(0, ...versoes.map((v) => v.numero)) + 1,
      tipo: 'revisao', status: 'vigente',
      motivo: 'Correção do dono em 2026-12-10: cliente Edicarlos e piso 90x90 de 51 m² '
        + 'por empreitada única de R$ 4.000,00 (equivalente a R$ 78,43/m²). '
        + 'Reboco e contrapiso com valor pendente de acerto.',
      autorId: null, autorNome: 'sistema', criadoEm: now(), aprovadoEm: now(),
      aprovadoPor: 'sistema', baseVersaoId: vigente ? vigente.id : null,
      itens, totais: { custo, bdi: arred2(preco - custo), preco },
    };
    for (const v of versoes) if (v.status === 'vigente') v.status = 'substituida';
    db.orcamentoVersoes.push(versao);
    sincronizarLocal(orcamento, versao);
  } else if (orcamento && versaoExistente) {
    const ultima = versoes.at(-1);
    if (ultima && ultima.id === versaoExistente.id) {
      for (const v of versoes) v.status = v.id === versaoExistente.id ? 'vigente' : 'substituida';
      sincronizarLocal(orcamento, versaoExistente);
    }
    obra.orcamento = versaoExistente.totais ? versaoExistente.totais.preco : 4000;
  } else {
    // Banco novo: a migração de orçamentos versionados roda depois dos seeds
    // e cria a versão original já corrigida a partir do item plano.
    let item = db.orcamento.find((i) => i.seedId === 'orcamento-carlos-piso-90x90'
      || i.id === 'orcamento-carlos-piso-90x90');
    if (!item) {
      item = { id: 'orcamento-carlos-piso-90x90', seedId: 'orcamento-carlos-piso-90x90',
        obraId: obra.id, criadoEm: now(), criadoPor: 'sistema' };
      db.orcamento.push(item);
    }
    Object.assign(item, { obraId: obra.id, categoria: 'Revestimento', descricao: descricaoItem,
      codigo: '', unidade: 'empreitada', quantidade: 1, precoUnitario: 4000,
      bdiPercentual: 0, composicaoId: '', ordem: 0, valorPrevisto: 4000 });
    obra.orcamento = 4000;
  }
  db.seedCorrecaoEdicarlosV8 = true;
  audit(null, 'seed.correcao-edicarlos-v8',
    'Obra da Rua das Carpas, 180 corrigida: cliente Edicarlos; piso 90x90 de 51 m² por '
    + 'empreitada única de R$ 4.000,00 (equivalente a R$ 78,43/m²), substituindo R$ 3.570,00; '
    + 'reboco e contrapiso com valor pendente de acerto.');
  return true;
}

/*
 * Financeiro da obra do Edicarlos informado pelo dono em 2026-12-10:
 * piso 90x90 por empreitada única de R$ 4.000,00; recebido R$ 1.500,00 em
 * semana anterior (data exata não informada — nenhum campo de data é
 * preenchido para esse recebimento) e R$ 1.400,00 em 2026-12-04.
 * Total recebido R$ 2.900,00; saldo a receber do piso R$ 1.100,00.
 * Reboco/contrapiso seguem com valor pendente de acerto, fora desse saldo.
 * Os recebidos são histórico: o dono confirmou saldo em conta R$ 0,00 em
 * 2026-12-08, então um ajuste_saldo compensatório de -R$ 2.900,00 mantém o
 * dinheiro em conta sem inflar, no mesmo padrão do ajuste de realidade V5
 * (não é despesa, não entra no DRE, não apaga o recebido histórico).
 * Migração versionada (flag seedFinanceiroEdicarlosV9), idempotente, só J4.
 */
function seedFinanceiroEdicarlosV9() {
  if (db.seedFinanceiroEdicarlosV9) return false;
  const obra = db.obras.find((o) => o.seedId === 'obra-carlos-rua-das-carpas')
    || db.obras.find((o) => String(o.endereco || '').toLowerCase().includes('rua das carpas')
      && /(^|\b)(carlos|edicarlos)(\b|$)/i.test(String(o.clienteNome || o.nome || '')));
  if (!obra) { db.seedFinanceiroEdicarlosV9 = true; return true; }
  const clienteId = obra.clienteId || '';
  const base = { obraId: obra.id, clienteId, centroCusto: obra.nome,
    contaBancariaId: '', fornecedorId: '', natureza: '', comportamento: 'variavel',
    recorrente: 'nao', conciliadoCom: null, criadoPor: 'sistema' };
  const lancamentos = [
    ['lancamento-edicarlos-recebido-1500', {
      tipo: 'receita', status: 'pago', valor: 1500,
      descricao: 'Recebido — Edicarlos: piso 90x90 (empreitada R$ 4.000,00), parcela de R$ 1.500,00',
      categoria: 'Receita de obra sem nota — confirmada pelo dono',
      competencia: '', vencimento: '', pagoEm: '',
      observacoes: 'Recebido em semana anterior, conforme o dono em 2026-12-10; data exata não '
        + 'informada, por isso nenhum campo de data foi preenchido. Recebido histórico do piso: '
        + 'não é dinheiro em conta hoje (saldo confirmado R$ 0,00 em 2026-12-08).',
    }],
    ['lancamento-edicarlos-recebido-1400-2026-12-04', {
      tipo: 'receita', status: 'pago', valor: 1400,
      descricao: 'Recebido — Edicarlos: piso 90x90 (empreitada R$ 4.000,00), parcela de R$ 1.400,00',
      categoria: 'Receita de obra sem nota — confirmada pelo dono',
      competencia: '', vencimento: '', pagoEm: '2026-12-04',
      observacoes: 'Recebido na sexta-feira 2026-12-04, conforme o dono em 2026-12-10. '
        + 'Recebido histórico do piso: não é dinheiro em conta hoje '
        + '(saldo confirmado R$ 0,00 em 2026-12-08).',
    }],
    ['lancamento-edicarlos-a-receber-1100', {
      tipo: 'receita', status: 'pendente', valor: 1100,
      descricao: 'A receber — Edicarlos: saldo do piso 90x90 (empreitada R$ 4.000,00)',
      categoria: 'A receber — Edicarlos (saldo do piso)',
      competencia: '', vencimento: '', pagoEm: '',
      observacoes: 'Saldo do piso: empreitada de R$ 4.000,00 menos R$ 2.900,00 já recebidos '
        + '(R$ 1.500,00 + R$ 1.400,00) = R$ 1.100,00 a receber. Reboco e contrapiso têm valor '
        + 'pendente de acerto e ficam fora deste saldo. É a receber, não é dinheiro em conta.',
    }],
    ['lancamento-ajuste-saldo-edicarlos-v9', {
      tipo: 'ajuste_saldo', status: 'pago', valor: -2900,
      descricao: 'Ajuste de realidade — recebido histórico do Edicarlos fora do saldo em conta',
      categoria: 'Ajuste de saldo',
      competencia: '2026-12-08', vencimento: '2026-12-08', pagoEm: '2026-12-08',
      observacoes: 'Compensa os R$ 2.900,00 recebidos historicamente do piso do Edicarlos para '
        + 'manter o saldo em conta confirmado pelo dono em 2026-12-08 (R$ 0,00), no mesmo padrão '
        + 'do ajuste de realidade V5. Não é despesa nova, não entra no DRE e não apaga o '
        + 'recebido histórico; apenas evita inflar o dinheiro em conta hoje.',
    }],
  ];
  for (const [seedId, dados] of lancamentos) {
    let lanc = db.lancamentos.find((l) => l.seedId === seedId);
    if (!lanc) {
      lanc = { id: uid(), seedId, criadoEm: now(), ...base };
      db.lancamentos.push(lanc);
    }
    Object.assign(lanc, base, dados);
  }
  obra.recebidoEdicarlos = 2900;
  obra.aReceberEdicarlos = 1100;
  const resumo = 'Financeiro do piso (empreitada R$ 4.000,00): recebido R$ 2.900,00 '
    + '(R$ 1.500,00 em semana anterior, data exata não informada, e R$ 1.400,00 em 2026-12-04); '
    + 'saldo a receber R$ 1.100,00. Reboco e contrapiso com valor pendente de acerto, fora desse saldo.';
  if (!String(obra.observacoes || '').includes(resumo)) {
    obra.observacoes = obra.observacoes ? `${obra.observacoes} ${resumo}` : resumo;
  }
  if (db.realidadeFinanceira && typeof db.realidadeFinanceira === 'object') {
    db.realidadeFinanceira.edicarlos = {
      empreitadaPiso: 4000, recebidoHistorico: 2900, aReceber: 1100,
      observacao: 'Recebido histórico do Edicarlos não é dinheiro em conta hoje; '
        + 'reboco/contrapiso com valor pendente de acerto, fora do saldo a receber do piso.',
    };
  }
  db.seedFinanceiroEdicarlosV9 = true;
  audit(null, 'seed.financeiro-edicarlos-v9',
    'Financeiro do Edicarlos: recebido histórico R$ 2.900,00 do piso '
    + '(R$ 1.500,00 sem data exata e R$ 1.400,00 em 2026-12-04), saldo a receber '
    + 'R$ 1.100,00 da empreitada de R$ 4.000,00; ajuste de saldo de -R$ 2.900,00 mantém '
    + 'o dinheiro em conta confirmado sem inflar; reboco/contrapiso fora do saldo.');
  return true;
}

/*
 * Pendência urgente de Qualidade/punch list informada pelo dono em
 * 2026-12-10: finalizar o depósito da obra Perdizes/Edifício Spotlight.
 * Deveria ter terminado na sexta-feira 2026-12-04 e ainda não finalizou
 * (atrasada); a etapa Depósito também aparece com previsão 2026-12-11 no
 * cronograma, mantida sem apagar histórico. Vinculada à obra/etapa e ao
 * material pendente já registrado em Compras (seed V7).
 * Migração versionada (flag seedPendenciaDepositoV10), idempotente, só J4.
 */
function seedPendenciaDepositoV10() {
  if (db.seedPendenciaDepositoV10) return false;
  const obra = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial')
    || db.obras.find((o) => o.nome === 'Perdizes - Manutenção Predial');
  if (!obra) { db.seedPendenciaDepositoV10 = true; return true; }
  const etapa = (obra.etapas || []).find((e) => e.seedId === 'etapa-deposito' || e.nome === 'Depósito');
  const comprasPendentes = db.compras.filter((c) => c.obraId === obra.id
    && c.etapa === 'Depósito' && c.status === 'solicitada');
  const descricao = 'URGENTE — atrasada: deveria ter terminado na sexta-feira 2026-12-04 e ainda '
    + 'não finalizou, conforme o dono em 2026-12-10. Etapa Depósito também aparece com previsão '
    + '2026-12-11 no cronograma (histórico mantido). Material pendente já registrado em Compras: '
    + '2 baldes de massa corrida do maior tamanho, piso do depósito para cerca de 5 m² '
    + '(rodapé cortado das próprias peças) e 1 balde de cimento queimado. '
    + 'Ao concluir as atividades restantes/depósito, há R$ 9.086,50 a receber do Spotlight '
    + '(outra metade das NF de umidade/repintura e garagem/drenagem); é a receber condicionado '
    + 'à conclusão, não é dinheiro em conta.';
  let pendencia = db.pendencias.find((x) => x.seedId === 'pendencia-finalizar-deposito-spotlight');
  if (!pendencia) {
    pendencia = { id: uid(), seedId: 'pendencia-finalizar-deposito-spotlight',
      criadoEm: now(), criadoPor: 'sistema' };
    db.pendencias.push(pendencia);
  }
  Object.assign(pendencia, {
    obraId: obra.id, checklistId: '', titulo: 'Finalizar depósito', descricao,
    responsavel: obra.responsavel || 'Breno', prazo: '2026-12-04',
    prioridade: 'alta', status: 'aberta',
    etapa: 'Depósito', etapaId: etapa ? etapa.id : '',
    dataPrevistaOriginal: '2026-12-04', previsaoEtapa: '2026-12-11',
    atrasada: true, urgente: true,
    comprasPendentesSeedIds: comprasPendentes.map((c) => c.seedId).filter(Boolean),
    valorAReceberAoConcluir: 9086.50,
  });
  db.seedPendenciaDepositoV10 = true;
  audit(null, 'seed.pendencia-deposito-v10',
    'Qualidade/punch list: pendência aberta urgente "Finalizar depósito" na obra '
    + 'Perdizes/Edifício Spotlight, atrasada desde 2026-12-04 (etapa com previsão 2026-12-11 '
    + 'mantida), vinculada ao material pendente de Compras e aos R$ 9.086,50 a receber ao concluir.');
  return true;
}

/*
 * Débitos do Simples Nacional informados pelo dono em 2026-12-10
 * (DAS de novembro/2026 e tela de débitos do e-CAC). Registrados como
 * contas a pagar de imposto, em aberto/vencidas, sem pagamento e sem
 * dados sensíveis de cobrança. Valores dos débitos anteriores são os
 * saldos exibidos em 2026-12-10 e podem atualizar com multa/juros.
 * Migração versionada (flag seedSimplesNacionalV11), idempotente, só J4.
 */
function seedSimplesNacionalV11() {
  if (db.seedSimplesNacionalV11) return false;
  const base = { obraId: '', clienteId: '', fornecedorId: '', contaBancariaId: '',
    centroCusto: 'Empresa', categoria: 'Impostos — Simples Nacional',
    natureza: 'opex', comportamento: 'variavel', recorrente: 'nao',
    conciliadoCom: null, criadoPor: 'sistema' };
  const debitos = [
    ['lancamento-simples-nacional-2026-06', {
      tipo: 'despesa', status: 'pendente', valor: 455.18,
      descricao: 'Simples Nacional — débito período 06/2026 (vencido)',
      competencia: '2026-06-01', vencimento: '2026-07-20', pagoEm: '',
      observacoes: 'Débito do Simples Nacional em aberto, período de apuração 06/2026, '
        + 'vencimento 20/07/2026. Saldo exibido no e-CAC em 10/12/2026: principal '
        + 'R$ 363,53 + multa R$ 72,71 + juros R$ 18,94 = R$ 455,18. Valor pode '
        + 'atualizar com multa/juros até o pagamento. Não pago.',
    }],
    ['lancamento-simples-nacional-2026-10', {
      tipo: 'despesa', status: 'pendente', valor: 285.40,
      descricao: 'Simples Nacional — débito período 10/2026 (vencido)',
      competencia: '2026-10-01', vencimento: '2026-11-23', pagoEm: '',
      observacoes: 'Débito do Simples Nacional em aberto, período de apuração 10/2026, '
        + 'vencimento 23/11/2026. Saldo exibido no e-CAC em 10/12/2026: principal '
        + 'R$ 267,70 + multa R$ 15,02 + juros R$ 2,68 = R$ 285,40. Valor pode '
        + 'atualizar com multa/juros até o pagamento. Não pago.',
    }],
    ['lancamento-simples-nacional-das-2026-11', {
      tipo: 'despesa', status: 'pendente', valor: 123.53,
      descricao: 'DAS Simples Nacional — novembro/2026',
      competencia: '2026-11-01', vencimento: '2026-12-21', pagoEm: '',
      observacoes: 'DAS do Simples Nacional de novembro/2026 em aberto, vencimento '
        + '21/12/2026, receita apurada R$ 2.745,00, declaração PGDAS-D retificadora. '
        + 'Não pago.',
    }],
  ];
  for (const [seedId, dados] of debitos) {
    let lanc = db.lancamentos.find((l) => l.seedId === seedId);
    if (!lanc) {
      lanc = { id: uid(), seedId, criadoEm: now(), ...base };
      db.lancamentos.push(lanc);
    }
    Object.assign(lanc, base, dados);
  }
  const documentos = [
    { seedId: 'documento-simples-nacional-das-2026-11',
      titulo: 'DAS Simples Nacional — novembro/2026', tipo: 'imposto',
      numero: 'PGDAS-D 11/2026', validade: '2026-12-21', statusDocumento: 'em aberto',
      restrito: true,
      observacoes: 'DAS de novembro/2026 de R$ 123,53, vencimento 21/12/2026, '
        + 'receita apurada R$ 2.745,00, declaração retificadora. Registro sem dados '
        + 'sensíveis de cobrança. Acesso restrito (dono/financeiro).' },
    { seedId: 'documento-simples-nacional-debitos-ecac-2026-12-10',
      titulo: 'Débitos Simples Nacional — e-CAC 10/12/2026', tipo: 'imposto',
      numero: 'PGDAS-D débitos 06/2026 e 10/2026', validade: '', statusDocumento: 'em aberto',
      restrito: true,
      observacoes: 'Saldos exibidos em 10/12/2026: 06/2026 R$ 455,18 '
        + '(vencimento 20/07/2026) e 10/2026 R$ 285,40 (vencimento 23/11/2026). '
        + 'Valores podem atualizar com multa/juros. Registro sem dados sensíveis. '
        + 'Acesso restrito (dono/financeiro).' },
  ];
  for (const doc of documentos) {
    let existente = db.documentos.find((d) => d.seedId === doc.seedId);
    if (!existente) {
      existente = { id: uid(), obraId: '', responsavel: '', revisao: '',
        arquivo: null, arquivoNome: '', criadoEm: now(), criadoPor: 'sistema' };
      db.documentos.push(existente);
    }
    Object.assign(existente, doc);
  }
  db.seedSimplesNacionalV11 = true;
  audit(null, 'seed.simples-nacional-v11',
    'Simples Nacional: contas a pagar de imposto registradas sem pagamento — '
    + '06/2026 R$ 455,18 vencida em 20/07/2026, 10/2026 R$ 285,40 vencida em '
    + '23/11/2026 e DAS 11/2026 R$ 123,53 com vencimento em 21/12/2026; '
    + 'documentos restritos vinculados, sem dados sensíveis de cobrança.');
  return true;
}

/*
 * Confissão de dívida do Weverton informada pelo dono em 2026-12-10:
 * pintura artística no rooftop do Farol Santander, total confessado
 * R$ 1.800,00, serviço entregue em 28/10/2026, vencimento original
 * 29/10/2026. A tabela do documento traz 3 parcelas de R$ 400,00
 * (11/12/2026, 05/01/2027 e 05/02/2027), somando R$ 1.200,00, com
 * saldos inconsistentes: divergência de R$ 600,00 a conferir antes de
 * pagar. Vincula à despesa antiga Weverton-Pintor de R$ 1.800,00 já
 * existente, sem duplicar e sem inventar parcela adicional.
 * Migração versionada (flag seedConfissaoWevertonV12), idempotente, só J4.
 */
function seedConfissaoWevertonV12() {
  if (db.seedConfissaoWevertonV12) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-weverton-luis-braga-rosa')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase().includes('weverton'));
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-weverton-luis-braga-rosa',
      nome: 'Weverton Luis Braga Rosa', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Pintura', observacoes: 'Pintor; confissão de dívida '
        + 'da pintura artística do rooftop do Farol Santander.',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  const divergencia = 'DIVERGÊNCIA A CONFERIR ANTES DE PAGAR: total confessado '
    + 'R$ 1.800,00, mas a tabela do documento traz 3 parcelas de R$ 400,00 '
    + '(11/12/2026, 05/01/2027 e 05/02/2027), somando R$ 1.200,00, com saldos '
    + 'inconsistentes. Diferença de R$ 600,00 sem parcela correspondente no '
    + 'documento; nenhuma parcela adicional foi inventada.';
  let lanc = db.lancamentos.find((l) => l.seedId === 'lancamento-weverton-pintor')
    || db.lancamentos.find((l) => l.descricao === 'Weverton-Pintor' && Math.abs(Number(l.valor)) === 1800);
  if (!lanc) {
    lanc = { id: uid(), seedId: 'lancamento-weverton-pintor', criadoEm: now(), criadoPor: 'sistema' };
    db.lancamentos.push(lanc);
  }
  Object.assign(lanc, {
    obraId: lanc.obraId || '', tipo: 'despesa', descricao: 'Weverton-Pintor',
    categoria: 'Mão de obra', valor: 1800, competencia: '2026-10-28',
    vencimento: '2026-10-29', pagoEm: '', status: 'pendente',
    fornecedorId: fornecedor.id, clienteId: lanc.clienteId || '',
    centroCusto: lanc.centroCusto || 'Empresa', contaBancariaId: lanc.contaBancariaId || '',
    natureza: 'opex', comportamento: 'variavel', recorrente: 'nao',
    conciliadoCom: lanc.conciliadoCom || null,
    acordoConfissaoDivida: true, valorConfessado: 1800,
    parcelasDocumento: [
      { valor: 400, vencimento: '2026-12-11' },
      { valor: 400, vencimento: '2027-01-05' },
      { valor: 400, vencimento: '2027-02-05' },
    ],
    divergenciaAcordo: 600,
    observacoes: 'Confissão de dívida: pintura artística no rooftop do Farol Santander, '
      + 'serviço entregue em 28/10/2026, vencimento original 29/10/2026, total '
      + 'confessado R$ 1.800,00. ' + divergencia,
  });
  let contrato = db.contratos.find((c) => c.seedId === 'contrato-confissao-weverton-farol-santander');
  if (!contrato) {
    contrato = { id: uid(), seedId: 'contrato-confissao-weverton-farol-santander',
      criadoEm: now(), criadoPor: 'sistema', aditivos: [] };
    db.contratos.push(contrato);
  }
  Object.assign(contrato, {
    obraId: '', clienteId: '', fornecedorId: fornecedor.id,
    parteNome: 'Weverton Luis Braga Rosa', tipo: 'confissao_divida',
    valor: 1800, valorOriginal: 1800, dataInicio: '2026-10-28', dataFim: '2027-02-05',
    statusAssinatura: 'a confirmar', status: 'em aberto', garantiaMeses: 0, garantiaAte: '',
    observacoes: 'Pintura artística no rooftop do Farol Santander, entregue em '
      + '28/10/2026, vencimento original 29/10/2026. ' + divergencia,
  });
  let documento = db.documentos.find((d) => d.seedId === 'documento-confissao-weverton-farol-santander');
  if (!documento) {
    documento = { id: uid(), seedId: 'documento-confissao-weverton-farol-santander',
      criadoEm: now(), criadoPor: 'sistema', arquivo: null, arquivoNome: '' };
    db.documentos.push(documento);
  }
  Object.assign(documento, {
    obraId: '', titulo: 'Confissão de dívida — Weverton (Farol Santander)',
    tipo: 'contrato', numero: '', responsavel: 'Weverton Luis Braga Rosa',
    validade: '2027-02-05', statusDocumento: 'em aberto', revisao: '', restrito: true,
    observacoes: 'Total confessado R$ 1.800,00. ' + divergencia
      + ' Registro sem dados pessoais sensíveis. Acesso restrito (dono/financeiro).',
  });
  db.seedConfissaoWevertonV12 = true;
  audit(null, 'seed.confissao-weverton-v12',
    'Confissão de dívida do Weverton vinculada à despesa antiga de R$ 1.800,00 '
    + 'sem duplicar: pintura artística do rooftop do Farol Santander, entregue em '
    + '28/10/2026, vencimento original 29/10/2026; tabela de 3x R$ 400,00 soma '
    + 'R$ 1.200,00, divergência de R$ 600,00 a conferir antes de pagar.');
  return true;
}

/*
 * Dívida com Renato Pintor informada pelo dono em 2026-12-10 a partir
 * da conversa de WhatsApp: cobrança de mão de obra/pintura ligada ao
 * Santander/Farol Santander, com menção também a Perdizes, sem obra
 * confirmada para vincular. Em 04/12/2026 Renato escreveu
 * "Era 825,00 - 250 625,00 ok": divergência matemática, pois
 * 825 - 250 = 575. Correção do dono: registrar R$ 575,00.
 * Pagamentos parciais mencionados na conversa (promessas e imagens
 * ocultadas) não comprovam todos os valores.
 * Migração versionada (flag seedDividaRenatoPintorV13), idempotente, só J4.
 */
function seedDividaRenatoPintorV13() {
  if (db.seedDividaRenatoPintorV13) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-renato-pintor')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'renato pintor');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-renato-pintor',
      nome: 'Renato Pintor', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Pintura', observacoes: 'Pintor; cobrança de '
        + 'mão de obra/pintura ligada ao Santander/Farol Santander, com menção '
        + 'também a Perdizes, sem obra confirmada para vincular.',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  const divergencia = 'DIVERGÊNCIA NA MENSAGEM A CONFERIR ANTES DE PAGAR: em '
    + '04/12/2026 Renato escreveu "Era 825,00 - 250 625,00 ok", mas '
    + '825 - 250 = 575. Diferença de R$ 50,00. Correção do dono: saldo '
    + 'registrado de R$ 575,00, não R$ 625,00. Pagamentos parciais '
    + 'mencionados na conversa (promessas e imagens ocultadas) não comprovam '
    + 'todos os valores.';
  let lanc = db.lancamentos.find((l) => l.seedId === 'lancamento-renato-pintor-divida');
  if (!lanc) {
    lanc = { id: uid(), seedId: 'lancamento-renato-pintor-divida',
      criadoEm: now(), criadoPor: 'sistema' };
    db.lancamentos.push(lanc);
  }
  Object.assign(lanc, {
    obraId: '', tipo: 'despesa', descricao: 'Renato Pintor — mão de obra/pintura',
    categoria: 'Mão de obra', valor: 575, competencia: '',
    vencimento: '2026-12-04', pagoEm: '', status: 'pendente',
    fornecedorId: fornecedor.id, clienteId: '',
    centroCusto: 'Empresa', contaBancariaId: '',
    natureza: 'opex', comportamento: 'variavel', recorrente: 'nao',
    conciliadoCom: null,
    valorOriginalMencionado: 825, abatimentoMencionado: 250,
    saldoAlegadoMensagem: 625, saldoCalculado: 575, divergenciaMensagem: 50,
    observacoes: 'Conta a pagar vencida/em aberto de mão de obra/pintura '
      + 'ligada ao Santander/Farol Santander, com menção também a Perdizes; '
      + 'sem obra confirmada, nenhum vínculo de obra foi inventado. Vencimento '
      + 'registrado pela data da cobrança do saldo (04/12/2026); vencimento '
      + 'original não informado. ' + divergencia,
  });
  db.seedDividaRenatoPintorV13 = true;
  audit(null, 'seed.divida-renato-pintor-v13',
    'Dívida do Renato Pintor registrada em contas a pagar por R$ 575,00 '
    + '(825 - 250), vencida/em aberto, sem obra vinculada por falta de '
    + 'confirmação; mensagem dele dizia R$ 625,00, divergência de R$ 50,00 '
    + 'a conferir antes de pagar.');
  return true;
}

/*
 * Pendências financeiras sem valor exato informadas pelo dono em
 * 2026-12-10: Felipe, filho do Robson, com dívida de "1000 e pouco"
 * mais R$ 180 de passagem (foto das contas não veio no zip, total
 * exato desconhecido), e o pai Robson Pedreiro, cujo arquivo só tinha
 * áudios ocultados, sem valor. Nenhum total é inventado e nenhuma
 * conta a pagar com valor falso é criada: ficam tarefas urgentes de
 * confirmação vinculadas aos fornecedores, fora do total a pagar.
 * O dono prometeu documento/confissão com parcelas e datas em
 * 07/12/2026.
 * Migração versionada (flag seedPendenciasFelipeRobsonV14), idempotente, só J4.
 */
function seedPendenciasFelipeRobsonV14() {
  if (db.seedPendenciasFelipeRobsonV14) return false;
  const fornecedorDe = (seedId, nome, categoria, observacoes) => {
    let f = db.fornecedores.find((x) => x.seedId === seedId)
      || db.fornecedores.find((x) => String(x.nome || '').toLowerCase() === nome.toLowerCase());
    if (!f) {
      f = { id: uid(), seedId, nome, documento: '', telefone: '', email: '',
        endereco: '', categoria, observacoes, criadoEm: now(), criadoPor: 'sistema' };
      db.fornecedores.push(f);
    }
    return f;
  };
  const felipe = fornecedorDe('fornecedor-felipe-filho-robson', 'Felipe (filho do Robson)',
    'Prestador', 'Filho do Robson Pedreiro; dívida com valor exato a confirmar '
      + '("1000 e pouco" mais R$ 180 de passagem, sem total inventado).');
  const robson = fornecedorDe('fornecedor-robson-pedreiro', 'Robson Pedreiro',
    'Pedreiro', 'Pai do Felipe; dívida com valor a confirmar '
      + '(conversa enviada só com áudios ocultados, sem valor).');
  const tarefaDe = (seedId, dados) => {
    let t = db.tarefas.find((x) => x.seedId === seedId);
    if (!t) {
      t = { id: uid(), seedId, criadoEm: now(), criadoPor: 'sistema' };
      db.tarefas.push(t);
    }
    Object.assign(t, dados);
    return t;
  };
  tarefaDe('tarefa-confirmar-divida-felipe', {
    titulo: 'Confirmar valor exato da dívida — Felipe (filho do Robson)',
    descricao: 'URGENTE — pendência financeira sem valor exato: conversa fala em '
      + 'dívida de "1000 e pouco" mais R$ 180 de passagem; a foto das contas '
      + 'não veio no zip e o total exato é desconhecido. Nenhum total foi '
      + 'inventado e nenhuma conta a pagar foi criada com valor falso; não '
      + 'soma no total a pagar até confirmar. Confirmar o valor exato com o '
      + 'Felipe e só então lançar em Contas a pagar. O dono prometeu '
      + 'documento/confissão com parcelas e datas em 07/12/2026.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: felipe.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    urgente: true, valorExatoConfirmado: false,
  });
  tarefaDe('tarefa-confirmar-divida-robson', {
    titulo: 'Confirmar valor da dívida — Robson Pedreiro',
    descricao: 'URGENTE — pendência financeira sem valor: o arquivo da conversa '
      + 'com o Robson Pedreiro só tinha áudios ocultados, sem valor da dívida. '
      + 'Nenhum valor foi inventado e nenhuma conta a pagar foi criada com '
      + 'valor falso; não soma no total a pagar até confirmar. Confirmar o '
      + 'valor e o serviço/obra com o Robson e só então lançar em Contas a '
      + 'pagar. O dono prometeu documento/confissão com parcelas e datas em '
      + '07/12/2026.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: robson.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    urgente: true, valorExatoConfirmado: false,
  });
  db.seedPendenciasFelipeRobsonV14 = true;
  audit(null, 'seed.pendencias-felipe-robson-v14',
    'Pendências financeiras urgentes de confirmação criadas sem valor inventado: '
    + 'Felipe (filho do Robson), "1000 e pouco" mais R$ 180 de passagem, total '
    + 'exato desconhecido; e Robson Pedreiro, conversa só com áudios ocultados, '
    + 'sem valor. Nenhuma conta a pagar com valor falso; fora do total a pagar.');
  return true;
}

/*
 * Distrato/confissão do Calimerio informado pelo dono em 2026-12-10:
 * principal confessado R$ 26.737,55 (devoluções de R$ 22.389,68 e
 * R$ 6.097,87, menos abatimento de R$ 1.750,00), pago em 12 parcelas
 * mensais com juros, total R$ 28.224,92 (11x R$ 2.352,08 e última de
 * R$ 2.352,04). Primeira parcela paga por Pix em 13/11/2026,
 * comprovada no extrato Santander PJ; saldo restante R$ 25.872,84. Vinculado ao cliente/obra Calimerio já existentes, sem
 * duplicar a receita histórica recebida; obra marcada como
 * distratada/encerrada sem apagar o histórico.
 * Migração versionada (flag seedDistratoCalimerioV15), idempotente, só J4.
 */
function seedDistratoCalimerioV15() {
  if (db.seedDistratoCalimerioV15) return false;
  let cliente = db.clientes.find((c) => c.seedId === 'cliente-icloud-rua-helena')
    || db.clientes.find((c) => String(c.nome || '').toLowerCase().includes('calimerio'));
  if (!cliente) {
    cliente = { id: uid(), seedId: 'cliente-icloud-rua-helena',
      nome: 'Calimerio Botos de Carvalho', documento: '', telefone: '', email: '',
      endereco: '', observacoes: '', criadoEm: now(), criadoPor: 'sistema' };
    db.clientes.push(cliente);
  }
  let obra = db.obras.find((o) => o.seedId === 'obra-calimerio-reforma-dois-apartamentos');
  if (!obra) {
    obra = { id: uid(), seedId: 'obra-calimerio-reforma-dois-apartamentos',
      nome: 'Calimerio - Reforma geral de dois apartamentos',
      clienteId: cliente.id, clienteNome: cliente.nome, endereco: '',
      status: 'distratada — encerrada (histórico)', orcamento: 102112.50,
      progresso: 0, responsavel: '', etapas: [], observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.obras.push(obra);
  }
  obra.status = 'distratada — encerrada (histórico)';
  obra.unicaEmAndamento = false;
  if (!String(obra.observacoes || '').includes('Distrato/confissão registrado')) {
    obra.observacoes = (`${obra.observacoes || ''} Distrato/confissão registrado em `
      + '2026-12-10: principal confessado R$ 26.737,55, pago em 12 parcelas '
      + 'mensais com juros, total R$ 28.224,92. Obra distratada/encerrada, '
      + 'histórico preservado.').trim();
  }
  const vencimentos = ['2026-11-13', '2026-12-18', '2027-01-22', '2027-02-19',
    '2027-03-19', '2027-04-23', '2027-05-21', '2027-06-18', '2027-07-23',
    '2027-08-20', '2027-09-17', '2027-10-22'];
  const grupoParcelamentoId = 'grupo-distrato-calimerio-v15';
  const observacoes = 'Distrato/confissão de dívida do Calimerio: principal '
    + 'confessado R$ 26.737,55 (devoluções de R$ 22.389,68 e R$ 6.097,87, '
    + 'menos abatimento de R$ 1.750,00), pago em 12 parcelas mensais com '
    + 'juros, total R$ 28.224,92. Primeira parcela paga por Pix em 13/11/2026, '
    + 'comprovada no extrato Santander PJ; saldo das parcelas restantes '
    + 'R$ 25.872,84. Não duplica a receita histórica recebida da obra.';
  vencimentos.forEach((vencimento, i) => {
    const seedId = `lancamento-distrato-calimerio-parcela-${i + 1}`;
    let lanc = db.lancamentos.find((l) => l.seedId === seedId);
    if (!lanc && i === 0) {
      /* Não duplicar saída histórica já registrada do Pix de 13/11/2026. */
      lanc = db.lancamentos.find((l) => l.tipo === 'despesa'
        && Math.abs(Number(l.valor)) === 2352.08
        && (l.pagoEm === '2026-11-13' || l.vencimento === '2026-11-13')
        && !String(l.seedId || '').startsWith('lancamento-distrato-calimerio-'));
      if (lanc) lanc.seedId = seedId;
    }
    if (!lanc) {
      lanc = { id: uid(), seedId, criadoEm: now(), criadoPor: 'sistema' };
      db.lancamentos.push(lanc);
    }
    const txPix = i === 0
      ? (db.transacoesBanco || []).find((t) => t.data === '2026-11-13'
        && Math.abs(Number(t.valor)) === 2352.08 && Number(t.valor) < 0)
      : null;
    if (txPix) { txPix.conciliada = true; txPix.lancamentoId = lanc.id; }
    Object.assign(lanc, {
      obraId: obra.id, tipo: 'despesa',
      descricao: 'Distrato Calimerio — devolução/confissão de dívida',
      categoria: 'Distrato — devolução ao cliente',
      valor: i < 11 ? 2352.08 : 2352.04, competencia: '',
      vencimento, pagoEm: i === 0 ? '2026-11-13' : '',
      status: i === 0 ? 'pago' : 'pendente',
      fornecedorId: '', clienteId: cliente.id,
      centroCusto: 'Calimerio - Reforma geral de dois apartamentos',
      contaBancariaId: lanc.contaBancariaId || '', natureza: 'opex',
      comportamento: 'variavel', recorrente: 'nao',
      conciliadoCom: txPix ? txPix.id : (lanc.conciliadoCom || null),
      grupoParcelamentoId, parcelaNumero: i + 1, parcelaTotal: 12,
      parcelaTipo: 'parcela', valorTotalParcelamento: 28224.92,
      principalConfessado: 26737.55, saldoParcelasRestantes: 25872.84,
      observacoes,
    });
  });
  /* A parcela 1 paga em 13/11/2026 já está refletida no saldo em conta
   * confirmado (R$ 0,00); ajuste compensatório evita saldo negativo
   * artificial, sem virar despesa no DRE e sem apagar a baixa. */
  let ajuste = db.lancamentos.find((l) => l.seedId === 'lancamento-ajuste-saldo-distrato-calimerio-v15');
  if (!ajuste) {
    ajuste = { id: uid(), seedId: 'lancamento-ajuste-saldo-distrato-calimerio-v15',
      criadoEm: now(), criadoPor: 'sistema' };
    db.lancamentos.push(ajuste);
  }
  Object.assign(ajuste, {
    obraId: obra.id, tipo: 'ajuste_saldo', status: 'pago', valor: 2352.08,
    descricao: 'Ajuste de realidade — parcela 1 do distrato Calimerio já refletida no saldo',
    categoria: 'Ajuste de saldo', competencia: '2026-12-08',
    vencimento: '2026-12-08', pagoEm: '2026-12-08', fornecedorId: '',
    clienteId: cliente.id, centroCusto: 'Calimerio - Reforma geral de dois apartamentos',
    contaBancariaId: '', natureza: '', comportamento: '', recorrente: 'nao',
    conciliadoCom: null,
    observacoes: 'Compensa a parcela 1 do distrato paga por Pix em 13/11/2026 '
      + '(R$ 2.352,08, extrato Santander PJ) para manter o saldo em conta '
      + 'confirmado pelo dono (R$ 0,00), no mesmo padrão do ajuste de '
      + 'realidade V5. Não é receita nova, não entra no DRE e não apaga a baixa.',
  });
  let contrato = db.contratos.find((c) => c.seedId === 'contrato-distrato-calimerio');
  if (!contrato) {
    contrato = { id: uid(), seedId: 'contrato-distrato-calimerio',
      criadoEm: now(), criadoPor: 'sistema', aditivos: [] };
    db.contratos.push(contrato);
  }
  Object.assign(contrato, {
    obraId: obra.id, clienteId: cliente.id, fornecedorId: '',
    parteNome: cliente.nome, tipo: 'distrato_confissao_divida',
    valor: 28224.92, valorOriginal: 26737.55,
    dataInicio: '2026-11-13', dataFim: '2027-10-22',
    statusAssinatura: 'a confirmar', status: 'distratado — em aberto',
    garantiaMeses: 0, garantiaAte: '', observacoes,
  });
  let documento = db.documentos.find((d) => d.seedId === 'documento-distrato-calimerio');
  if (!documento) {
    documento = { id: uid(), seedId: 'documento-distrato-calimerio',
      criadoEm: now(), criadoPor: 'sistema', arquivo: null, arquivoNome: '' };
    db.documentos.push(documento);
  }
  Object.assign(documento, {
    obraId: obra.id, titulo: 'Distrato/confissão de dívida — Calimerio',
    tipo: 'contrato', numero: '', responsavel: cliente.nome,
    validade: '2027-10-22', statusDocumento: 'em aberto', revisao: '',
    restrito: true,
    observacoes: observacoes + ' Registro sem dados pessoais sensíveis. '
      + 'Acesso restrito (dono/financeiro).',
  });
  db.seedDistratoCalimerioV15 = true;
  audit(null, 'seed.distrato-calimerio-v15',
    'Distrato/confissão do Calimerio registrado em contas a pagar parcelado: '
    + 'principal R$ 26.737,55, 12 parcelas com juros totalizando R$ 28.224,92, '
    + 'primeira paga em 13/11/2026 e saldo restante R$ 25.872,84; obra marcada '
    + 'distratada/encerrada sem apagar o histórico e sem duplicar receita recebida.');
  return true;
}

/*
 * Correção da confissão do Weverton confirmada pelo dono em
 * 2026-12-10: o total correto é R$ 1.200,00, nas 3 parcelas de
 * R$ 400,00 já constantes da tabela (11/12/2026, 05/01/2027 e
 * 05/02/2027). A divergência de R$ 600,00 em relação ao total de
 * R$ 1.800,00 registrado no documento deixa de ser pendência ativa;
 * o histórico da correção é preservado nas observações e no valor
 * original do contrato. O lançamento único anterior é convertido na
 * parcela 1, sem duplicar a dívida.
 * Migração versionada (flag seedCorrecaoWevertonV16), idempotente, só J4.
 */
function seedCorrecaoWevertonV16() {
  if (db.seedCorrecaoWevertonV16) return false;
  const fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-weverton-luis-braga-rosa')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase().includes('weverton'));
  const original = db.lancamentos.find((l) => l.seedId === 'lancamento-weverton-pintor')
    || db.lancamentos.find((l) => l.descricao === 'Weverton-Pintor'
      && [1800, 1200, 400].includes(Math.abs(Number(l.valor))));
  if (!original) { db.seedCorrecaoWevertonV16 = true; return true; }
  const historico = 'Correção confirmada pelo dono em 10/12/2026: total correto '
    + 'R$ 1.200,00, em 3 parcelas de R$ 400,00 (11/12/2026, 05/01/2027 e '
    + '05/02/2027). Histórico: o documento registrava total confessado de '
    + 'R$ 1.800,00, mas a tabela somava R$ 1.200,00; a diferença de R$ 600,00 '
    + 'foi resolvida pela confirmação do dono e não é mais pendência ativa.';
  const observacoes = 'Confissão de dívida: pintura artística no rooftop do Farol '
    + 'Santander, serviço entregue em 28/10/2026, vencimento original '
    + '29/10/2026. ' + historico;
  const vencimentos = ['2026-12-11', '2027-01-05', '2027-02-05'];
  const grupoParcelamentoId = 'grupo-confissao-weverton-v16';
  vencimentos.forEach((vencimento, i) => {
    const seedId = i === 0
      ? 'lancamento-weverton-pintor'
      : `lancamento-weverton-pintor-parcela-${i + 1}`;
    let lanc = i === 0 ? original : db.lancamentos.find((l) => l.seedId === seedId);
    if (!lanc) {
      lanc = { id: uid(), seedId, criadoEm: now(), criadoPor: 'sistema' };
      db.lancamentos.push(lanc);
    }
    Object.assign(lanc, {
      seedId,
      obraId: original.obraId || '', tipo: 'despesa', descricao: 'Weverton-Pintor',
      categoria: 'Mão de obra', valor: 400, competencia: '2026-10-28',
      vencimento, pagoEm: i === 0 ? (original.pagoEm || '') : (lanc.pagoEm || ''),
      status: i === 0 ? (original.status || 'pendente') : (lanc.status || 'pendente'),
      fornecedorId: fornecedor ? fornecedor.id : (original.fornecedorId || ''),
      clienteId: original.clienteId || '',
      centroCusto: original.centroCusto || 'Empresa',
      contaBancariaId: i === 0 ? (original.contaBancariaId || '') : (lanc.contaBancariaId || ''),
      natureza: 'opex', comportamento: 'variavel', recorrente: 'nao',
      conciliadoCom: i === 0 ? (original.conciliadoCom || null) : (lanc.conciliadoCom || null),
      acordoConfissaoDivida: true, valorConfessado: 1200,
      valorConfessadoDocumentoOriginal: 1800,
      parcelasDocumento: vencimentos.map((v) => ({ valor: 400, vencimento: v })),
      divergenciaAcordo: 0, divergenciaHistoricaResolvida: 600,
      grupoParcelamentoId, parcelaNumero: i + 1, parcelaTotal: 3,
      parcelaTipo: 'parcela', valorTotalParcelamento: 1200,
      observacoes,
    });
  });
  const contrato = db.contratos.find((c) => c.seedId === 'contrato-confissao-weverton-farol-santander');
  if (contrato) {
    Object.assign(contrato, {
      valor: 1200, valorOriginal: 1800, valorCorrigido: 1200,
      observacoes: 'Pintura artística no rooftop do Farol Santander, entregue em '
        + '28/10/2026, vencimento original 29/10/2026. ' + historico,
    });
  }
  const documento = db.documentos.find((d) => d.seedId === 'documento-confissao-weverton-farol-santander');
  if (documento) {
    Object.assign(documento, {
      observacoes: historico
        + ' Registro sem dados pessoais sensíveis. Acesso restrito (dono/financeiro).',
    });
  }
  db.seedCorrecaoWevertonV16 = true;
  audit(null, 'seed.correcao-weverton-v16',
    'Dívida do Weverton corrigida para total de R$ 1.200,00 em 3 parcelas de '
    + 'R$ 400,00 (11/12/2026, 05/01/2027 e 05/02/2027), sem duplicar o '
    + 'lançamento anterior; divergência histórica de R$ 600,00 resolvida e '
    + 'preservada no histórico, sem pendência ativa.');
  return true;
}

/*
 * Pendência financeira do Mário eletricista informada pelo dono em
 * 2026-12-10: serviço de elétrica na obra Santander ligada à MR,
 * valor informado de R$ 1.550,00 não pago desde junho/julho de 2026,
 * sem contato atual e ainda sem confissão de dívida. Por decisão do
 * dono, não é registrada como dívida/conta a pagar neste momento:
 * fica apenas a pendência/observação financeira vinculada ao
 * fornecedor e à tarefa, fora do total a pagar.
 * Migração versionada (flag seedPendenciaMarioEletricistaV17),
 * idempotente, só J4.
 */
function seedPendenciaMarioEletricistaV17() {
  if (db.seedPendenciaMarioEletricistaV17) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-mario-eletricista')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'mário eletricista');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-mario-eletricista',
      nome: 'Mário eletricista', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Elétrica',
      observacoes: 'Eletricista; serviço de elétrica na obra Santander ligada '
        + 'à MR. Sem contato atual. Falta registrar confissão do Mário '
        + 'eletricista; valor informado de R$ 1.550,00 não pago desde '
        + 'junho/julho de 2026, sem registro como dívida/conta a pagar '
        + 'neste momento.',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-mario-eletricista');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-pendencia-financeira-mario-eletricista',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Falta registrar confissão do Mário eletricista',
    descricao: 'Pendência/observação financeira: Mário eletricista, serviço de '
      + 'elétrica na obra Santander ligada à MR, valor informado de '
      + 'R$ 1.550,00 não pago desde junho/julho de 2026, sem contato atual '
      + 'e sem confissão de dívida ainda. Por decisão do dono, não registrar '
      + 'como dívida/conta a pagar neste momento; não soma no total a pagar. '
      + 'Registrar a confissão quando houver contato/documento.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    valorInformado: 1550, periodoNaoPago: 'junho/julho de 2026',
    semContatoAtual: true, confissaoDividaRegistrada: false,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPendenciaMarioEletricistaV17 = true;
  audit(null, 'seed.pendencia-mario-eletricista-v17',
    'Pendência financeira registrada sem conta a pagar: falta registrar '
    + 'confissão do Mário eletricista, serviço de elétrica na obra Santander '
    + 'ligada à MR, valor informado de R$ 1.550,00 não pago desde '
    + 'junho/julho de 2026, sem contato atual; fora do total a pagar.');
  return true;
}

/*
 * Pendência financeira do Jackson informada pelo dono em 2026-12-10:
 * R$ 1.200,00 de serviço em farmácia não pago mais R$ 600,00 do
 * pintor levado por ele para pintura de forro no Calimério, também
 * não pago, total informado de R$ 1.800,00. O serviço da Smart Fit
 * foi pago e não entra. Falta fazer confissão de pagamento parcelada
 * com o modelo padrão; por isso, neste momento fica apenas a
 * pendência/observação financeira vinculada ao fornecedor e à
 * tarefa, sem somar como conta a pagar.
 * Migração versionada (flag seedPendenciaJacksonV18), idempotente, só J4.
 */
function seedPendenciaJacksonV18() {
  if (db.seedPendenciaJacksonV18) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-jackson')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'jackson');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-jackson',
      nome: 'Jackson', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Prestador',
      observacoes: 'Pendência financeira: R$ 1.200,00 de serviço em farmácia '
        + 'não pago mais R$ 600,00 do pintor levado por ele para pintura de '
        + 'forro no Calimério, não pago; total informado de R$ 1.800,00. '
        + 'Serviço da Smart Fit foi pago e não entra. Falta fazer confissão '
        + 'de pagamento parcelada com modelo padrão; sem registro como '
        + 'conta a pagar neste momento.',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-jackson');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-pendencia-financeira-jackson',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Falta fazer confissão de pagamento parcelada — Jackson',
    descricao: 'Pendência/observação financeira: Jackson, R$ 1.200,00 de '
      + 'serviço em farmácia não pago mais R$ 600,00 do pintor levado por '
      + 'ele para pintura de forro no Calimério, não pago; total informado '
      + 'de R$ 1.800,00. Serviço da Smart Fit foi pago e não entra. Falta '
      + 'fazer confissão de pagamento parcelada com modelo padrão. Não '
      + 'somar como conta a pagar ainda.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    valorInformado: 1800,
    componentesValorInformado: [
      { descricao: 'Serviço em farmácia não pago', valor: 1200 },
      { descricao: 'Pintor levado pelo Jackson para pintura de forro no Calimério, não pago', valor: 600 },
    ],
    servicoSmartFitPagoNaoEntra: true,
    confissaoDividaRegistrada: false,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPendenciaJacksonV18 = true;
  audit(null, 'seed.pendencia-jackson-v18',
    'Pendência financeira registrada sem conta a pagar: Jackson, '
    + 'R$ 1.200,00 de serviço em farmácia não pago mais R$ 600,00 do pintor '
    + 'levado por ele para pintura de forro no Calimério, total informado '
    + 'de R$ 1.800,00; Smart Fit paga não entra. Falta confissão de '
    + 'pagamento parcelada com modelo padrão; fora do total a pagar.');
  return true;
}

/*
 * Atualização da pendência do Robson Pedreiro informada pelo dono em
 * 2026-12-10: obra Santander, diária de R$ 320,00 incluindo
 * transporte, obra encerrada sem pagamento integral. O dono autorizou
 * totalizar R$ 3.000,00. Mesmo esquema das demais pendências:
 * observação/pendência no Financeiro para confissão de pagamento
 * parcelada, sem somar como conta a pagar ainda até haver
 * modelo/acordo. Atualiza a tarefa criada na V14, sem duplicar.
 * Migração versionada (flag seedAtualizacaoPendenciaRobsonV19),
 * idempotente, só J4.
 */
function seedAtualizacaoPendenciaRobsonV19() {
  if (db.seedAtualizacaoPendenciaRobsonV19) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-robson-pedreiro')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'robson pedreiro');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-robson-pedreiro',
      nome: 'Robson Pedreiro', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Pedreiro', observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  fornecedor.observacoes = 'Pai do Felipe; obra Santander, diária de '
    + 'R$ 320,00 incluindo transporte, obra encerrada sem pagamento '
    + 'integral. Total autorizado pelo dono: R$ 3.000,00. Pendência '
    + 'financeira para confissão de pagamento parcelada, sem registro '
    + 'como conta a pagar até modelo/acordo.';
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-confirmar-divida-robson')
    || db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-robson-pedreiro');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-confirmar-divida-robson',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Falta fazer confissão de pagamento parcelada — Robson Pedreiro',
    descricao: 'Pendência/observação financeira: Robson Pedreiro, obra '
      + 'Santander, diária de R$ 320,00 incluindo transporte, obra '
      + 'encerrada sem pagamento integral. Total autorizado pelo dono: '
      + 'R$ 3.000,00. Falta fazer confissão de pagamento parcelada com '
      + 'modelo padrão. Não somar como conta a pagar ainda até '
      + 'modelo/acordo.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    valorInformado: 3000, valorTotalAutorizado: 3000,
    diaria: 320, diariaIncluiTransporte: true,
    obraDescricao: 'Santander', obraEncerradaSemPagamentoIntegral: true,
    valorExatoConfirmado: true,
    confissaoDividaRegistrada: false,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedAtualizacaoPendenciaRobsonV19 = true;
  audit(null, 'seed.atualizacao-pendencia-robson-v19',
    'Pendência do Robson Pedreiro atualizada sem conta a pagar: obra '
    + 'Santander, diária de R$ 320,00 incluindo transporte, obra encerrada '
    + 'sem pagamento integral, total autorizado de R$ 3.000,00; falta '
    + 'confissão de pagamento parcelada, fora do total a pagar até '
    + 'modelo/acordo.');
  return true;
}

/*
 * Atualização da pendência do Felipe, filho do Robson, informada pelo
 * dono em 2026-12-10: total confirmado de R$ 1.180,00, composto por
 * R$ 1.000,00 mais R$ 180,00 de passagem. Mesmo esquema das demais
 * pendências: observação/pendência no Financeiro para confissão de
 * pagamento parcelada, sem somar como conta a pagar ainda até
 * modelo/acordo. Atualiza a tarefa criada na V14, sem duplicar.
 * Migração versionada (flag seedAtualizacaoPendenciaFelipeV20),
 * idempotente, só J4.
 */
function seedAtualizacaoPendenciaFelipeV20() {
  if (db.seedAtualizacaoPendenciaFelipeV20) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-felipe-filho-robson')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'felipe (filho do robson)');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-felipe-filho-robson',
      nome: 'Felipe (filho do Robson)', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Prestador', observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  fornecedor.observacoes = 'Filho do Robson Pedreiro; total confirmado pelo '
    + 'dono de R$ 1.180,00 (R$ 1.000,00 mais R$ 180,00 de passagem). '
    + 'Pendência financeira para confissão de pagamento parcelada, sem '
    + 'registro como conta a pagar até modelo/acordo.';
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-confirmar-divida-felipe')
    || db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-felipe-filho-robson');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-confirmar-divida-felipe',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Falta fazer confissão de pagamento parcelada — Felipe (filho do Robson)',
    descricao: 'Pendência/observação financeira: Felipe, filho do Robson, '
      + 'total confirmado pelo dono de R$ 1.180,00, composto por '
      + 'R$ 1.000,00 mais R$ 180,00 de passagem. Falta fazer confissão de '
      + 'pagamento parcelada com modelo padrão. Não somar como conta a '
      + 'pagar ainda até modelo/acordo.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    valorInformado: 1180, valorTotalConfirmado: 1180,
    componentesValorInformado: [
      { descricao: 'Valor principal confirmado', valor: 1000 },
      { descricao: 'Passagem', valor: 180 },
    ],
    valorExatoConfirmado: true,
    confissaoDividaRegistrada: false,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedAtualizacaoPendenciaFelipeV20 = true;
  audit(null, 'seed.atualizacao-pendencia-felipe-v20',
    'Pendência do Felipe, filho do Robson, atualizada sem conta a pagar: '
    + 'total confirmado de R$ 1.180,00 (R$ 1.000,00 mais R$ 180,00 de '
    + 'passagem); falta confissão de pagamento parcelada, fora do total a '
    + 'pagar até modelo/acordo.');
  return true;
}

/*
 * Pendência financeira do Gilmar, sócio da J4 e eletricista,
 * informada pelo dono em 2026-12-10: total a considerar de
 * R$ 4.800,00, composto por R$ 800,00 emprestados para o aluguel do
 * Marcolino em 30/11/2026, com promessa de pagar na terça seguinte
 * não cumprida e urgência de pagar hoje/amanhã (10-11/12/2026), mais
 * R$ 4.000,00 de serviço de elétrica/mão de obra para a J4 e despesas
 * com ajudantes, alimentação e empréstimos a funcionários durante a
 * ausência do dono. Mesmo esquema de confissão/acerto: observação/
 * pendência no Financeiro, sem somar como conta a pagar ainda até
 * confirmação/modelo.
 * Migração versionada (flag seedPendenciaGilmarV21), idempotente, só J4.
 */
function seedPendenciaGilmarV21() {
  if (db.seedPendenciaGilmarV21) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-gilmar-socio-eletricista')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'gilmar');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-gilmar-socio-eletricista',
      nome: 'Gilmar', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Elétrica', observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  fornecedor.observacoes = 'Sócio da J4 e eletricista. Pendência financeira: '
    + 'total a considerar de R$ 4.800,00, sendo R$ 800,00 emprestados para '
    + 'o aluguel do Marcolino em 30/11/2026 e R$ 4.000,00 de serviço de '
    + 'elétrica/mão de obra para a J4 e despesas com ajudantes, alimentação '
    + 'e empréstimos a funcionários durante a ausência do dono. Falta '
    + 'confissão/acerto; sem registro como conta a pagar até '
    + 'confirmação/modelo.';
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-gilmar');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-pendencia-financeira-gilmar',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Falta fazer confissão/acerto — Gilmar',
    descricao: 'URGENTE — pendência/observação financeira: Gilmar, sócio da '
      + 'J4 e eletricista, total a considerar de R$ 4.800,00, composto por '
      + 'R$ 800,00 emprestados para o aluguel do Marcolino em 30/11/2026, '
      + 'com promessa de pagar na terça seguinte não cumprida e urgência de '
      + 'pagar hoje/amanhã (10-11/12/2026), mais R$ 4.000,00 de serviço de '
      + 'elétrica/mão de obra para a J4 e despesas com ajudantes, '
      + 'alimentação e empréstimos a funcionários durante a ausência do '
      + 'dono. Falta fazer confissão/acerto. Não somar como conta a pagar '
      + 'ainda até confirmação/modelo.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '2026-12-11', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true, urgente: true,
    valorInformado: 4800, valorTotalAConsiderar: 4800,
    componentesValorInformado: [
      { descricao: 'Empréstimo para aluguel do Marcolino em 30/11/2026', valor: 800 },
      { descricao: 'Serviço de elétrica/mão de obra para a J4 e despesas com ajudantes, alimentação e empréstimos a funcionários durante a ausência do dono', valor: 4000 },
    ],
    socioJ4: true, eletricista: true,
    urgenciaPagamento: 'hoje/amanhã (10-11/12/2026)',
    confissaoDividaRegistrada: false,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPendenciaGilmarV21 = true;
  audit(null, 'seed.pendencia-gilmar-v21',
    'Pendência financeira urgente registrada sem conta a pagar: Gilmar, '
    + 'sócio da J4 e eletricista, total a considerar de R$ 4.800,00 '
    + '(R$ 800,00 de empréstimo para aluguel em 30/11/2026, com urgência '
    + 'de pagar em 10-11/12/2026, mais R$ 4.000,00 de elétrica/mão de obra '
    + 'e despesas durante a ausência do dono); falta confissão/acerto, '
    + 'fora do total a pagar até confirmação/modelo.');
  return true;
}

/*
 * Pendência financeira do Hélio informada pelo dono em 2026-12-10:
 * R$ 1.750,00 de hidráulica finalizada no apartamento do Calimério,
 * nada pago, mais R$ 300,00 restantes da obra Santander, estes mais
 * urgentes que os R$ 1.750,00; total de R$ 2.050,00 para confissão de
 * pagamento parcelada. Observação/pendência no Financeiro, sem somar
 * como conta a pagar ainda até modelo/acordo.
 * Migração versionada (flag seedPendenciaHelioV22), idempotente, só J4.
 */
function seedPendenciaHelioV22() {
  if (db.seedPendenciaHelioV22) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-helio')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'hélio');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-helio',
      nome: 'Hélio', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Hidráulica', observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  fornecedor.observacoes = 'Pendência financeira: R$ 1.750,00 de hidráulica '
    + 'finalizada no apartamento do Calimério, nada pago, mais R$ 300,00 '
    + 'restantes da obra Santander, mais urgentes que os R$ 1.750,00; '
    + 'total de R$ 2.050,00 para confissão de pagamento parcelada, sem '
    + 'registro como conta a pagar até modelo/acordo.';
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-helio');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-pendencia-financeira-helio',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Falta fazer confissão de pagamento parcelada — Hélio',
    descricao: 'Pendência/observação financeira: Hélio, R$ 1.750,00 de '
      + 'hidráulica finalizada no apartamento do Calimério, nada pago; '
      + 'mais R$ 300,00 restantes da obra Santander, mais urgentes que os '
      + 'R$ 1.750,00; total de R$ 2.050,00 para confissão de pagamento '
      + 'parcelada. Não somar como conta a pagar ainda até modelo/acordo.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true, urgente: true,
    valorInformado: 2050, valorTotalInformado: 2050,
    componentesValorInformado: [
      { descricao: 'Hidráulica finalizada no apartamento do Calimério, nada pago', valor: 1750, maisUrgente: false },
      { descricao: 'Restante da obra Santander, mais urgente que os R$ 1.750,00', valor: 300, maisUrgente: true },
    ],
    componenteMaisUrgenteValor: 300,
    confissaoDividaRegistrada: false,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPendenciaHelioV22 = true;
  audit(null, 'seed.pendencia-helio-v22',
    'Pendência financeira registrada sem conta a pagar: Hélio, '
    + 'R$ 1.750,00 de hidráulica finalizada no apartamento do Calimério, '
    + 'nada pago, mais R$ 300,00 restantes da obra Santander, mais '
    + 'urgentes; total de R$ 2.050,00 para confissão de pagamento '
    + 'parcelada, fora do total a pagar até modelo/acordo.');
  return true;
}

/*
 * Pendência financeira do Ismael informada pelo dono em 2026-12-10:
 * diárias de R$ 300,00 no começo da empresa, em fevereiro/2026, três
 * diárias não pagas. O dono quer deixar registrado o total de
 * R$ 1.000,00 para confissão de pagamento, embora 3 x R$ 300,00
 * somem R$ 900,00; a diferença de R$ 100,00 fica explicitada, sem
 * componente inventado. Observação/pendência no Financeiro, sem
 * somar como conta a pagar ainda até modelo/acordo.
 * Migração versionada (flag seedPendenciaIsmaelV23), idempotente, só J4.
 */
function seedPendenciaIsmaelV23() {
  if (db.seedPendenciaIsmaelV23) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-ismael')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'ismael');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-ismael',
      nome: 'Ismael', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Prestador', observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  fornecedor.observacoes = 'Pendência financeira: diárias de R$ 300,00 no '
    + 'começo da empresa, em fevereiro/2026, três diárias não pagas. '
    + 'Total registrado a pedido do dono: R$ 1.000,00 para confissão de '
    + 'pagamento, embora as três diárias somem R$ 900,00; diferença de '
    + 'R$ 100,00 explicitada, sem componente inventado. Sem registro como '
    + 'conta a pagar até modelo/acordo.';
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-ismael');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-pendencia-financeira-ismael',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Falta fazer confissão de pagamento — Ismael',
    descricao: 'Pendência/observação financeira: Ismael, diárias de '
      + 'R$ 300,00 no começo da empresa, em fevereiro/2026, três diárias '
      + 'não pagas. Total registrado a pedido do dono: R$ 1.000,00 para '
      + 'confissão de pagamento, embora 3 x R$ 300,00 somem R$ 900,00; '
      + 'diferença de R$ 100,00 explicitada, sem componente inventado. '
      + 'Não somar como conta a pagar ainda até modelo/acordo.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    valorInformado: 1000, valorTotalRegistrado: 1000,
    diaria: 300, quantidadeDiariasNaoPagas: 3, somaDiarias: 900,
    diferencaTotalRegistrado: 100, periodo: 'fevereiro/2026',
    confissaoDividaRegistrada: false,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPendenciaIsmaelV23 = true;
  audit(null, 'seed.pendencia-ismael-v23',
    'Pendência financeira registrada sem conta a pagar: Ismael, três '
    + 'diárias não pagas de R$ 300,00 de fevereiro/2026, total registrado '
    + 'a pedido do dono de R$ 1.000,00 para confissão de pagamento, com '
    + 'diferença de R$ 100,00 explicitada; fora do total a pagar até '
    + 'modelo/acordo.');
  return true;
}

/*
 * Pendência financeira do Cristiano, contador da J4, informada pelo
 * dono em 2026-12-10: honorários ainda sem valor; é preciso pedir o
 * total a ele. Intenção de rachar com ex-sócios, principalmente
 * Gilmar, pois o dono pagou sozinho desde a saída dele, com período
 * exato a confirmar. Sem valor e sem conta a pagar ainda.
 * Migração versionada (flag seedPendenciaCristianoV24), idempotente, só J4.
 */
function seedPendenciaCristianoV24() {
  if (db.seedPendenciaCristianoV24) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-cristiano-contador')
    || db.fornecedores.find((f) => String(f.nome || '').toLowerCase() === 'cristiano');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-cristiano-contador',
      nome: 'Cristiano', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Contador', observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  fornecedor.categoria = fornecedor.categoria || 'Contador';
  fornecedor.observacoes = 'Contador da J4. Pendência financeira: '
    + 'honorários ainda sem valor; Marcolino precisa pedir o total a ele. '
    + 'Intenção de rachar com ex-sócios, principalmente Gilmar, pois '
    + 'Marcolino pagou sozinho desde a saída dele; período exato a '
    + 'confirmar. Sem valor/conta a pagar ainda.';
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-pendencia-financeira-cristiano');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-pendencia-financeira-cristiano',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Pedir total dos honorários ao Cristiano (contador)',
    descricao: 'Pendência/observação financeira: Cristiano, contador da '
      + 'J4, honorários ainda sem valor; Marcolino precisa pedir o total '
      + 'a ele. Intenção de rachar com ex-sócios, principalmente Gilmar, '
      + 'pois Marcolino pagou sozinho desde a saída dele; período exato a '
      + 'confirmar. Sem valor/conta a pagar ainda.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    valorInformado: null, valorAConfirmar: true,
    rateioPretendido: 'ex-sócios, principalmente Gilmar',
    periodoAConfirmar: true,
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPendenciaCristianoV24 = true;
  audit(null, 'seed.pendencia-cristiano-v24',
    'Pendência financeira registrada sem valor/conta a pagar: Cristiano, '
    + 'contador da J4, honorários a confirmar com ele e intenção de '
    + 'rateio com ex-sócios, principalmente Gilmar; período exato a '
    + 'confirmar.');
  return true;
}

/*
 * Planejamento de marketing informado pelo dono em 2026-12-10: não é
 * dívida atual. Mensalidade de R$ 2.290,00 e saldo de tráfego pago de
 * R$ 2.000,00 seriam necessários para retomar o marketing da empresa,
 * total planejado de R$ 4.290,00, sem registrar como conta a
 * pagar/dívida até decisão.
 * Migração versionada (flag seedPlanejamentoMarketingV25), idempotente, só J4.
 */
function seedPlanejamentoMarketingV25() {
  if (db.seedPlanejamentoMarketingV25) return false;
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-planejamento-marketing');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-planejamento-marketing',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Marketing: investimento planejado para retomar (não é dívida atual)',
    descricao: 'Observação/pendência financeira: marketing não é dívida '
      + 'atual. Mensalidade de R$ 2.290,00 e saldo de tráfego pago de '
      + 'R$ 2.000,00 seriam necessários para retomar o marketing da '
      + 'empresa; total planejado de R$ 4.290,00. Não registrar como '
      + 'conta a pagar/dívida até decisão.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: '',
    prazo: '', prioridade: 'media', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    planejamento: true, dividaAtual: false,
    valorInformado: 4290, valorTotalPlanejado: 4290,
    componentes: [
      { descricao: 'Mensalidade para retomar o marketing', valor: 2290 },
      { descricao: 'Saldo de tráfego pago', valor: 2000 },
    ],
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPlanejamentoMarketingV25 = true;
  audit(null, 'seed.planejamento-marketing-v25',
    'Planejamento de marketing registrado sem dívida/conta a pagar: '
    + 'mensalidade de R$ 2.290,00 mais saldo de tráfego pago de '
    + 'R$ 2.000,00, total planejado de R$ 4.290,00 para retomar o '
    + 'marketing, até decisão.');
  return true;
}

/*
 * Planejamento de assessoria jurídica do Felipe advogado (outro Felipe,
 * diferente do Felipe filho do Robson), informado pelo dono em
 * 2026-12-10: contrato feito por ele, ainda não assinado e não pago,
 * em 2 parcelas de R$ 800,00 (total R$ 1.600,00). Não é dívida atual;
 * entra para pagar/planejar como mensalidade/assessoria jurídica, ao
 * lado de Cristiano contador e marketing. Marcolino quer advogado
 * porque faz contrato a cada serviço fechado; Felipe quebrou galho
 * 2-3 vezes e não quer fazer mais nada sem assinatura do contrato e
 * posterior pagamento. Sem conta a pagar até assinatura/decisão.
 * Migração versionada (flag seedPlanejamentoFelipeAdvogadoV26),
 * idempotente, só J4.
 */
function seedPlanejamentoFelipeAdvogadoV26() {
  if (db.seedPlanejamentoFelipeAdvogadoV26) return false;
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-felipe-advogado');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-felipe-advogado',
      nome: 'Felipe (advogado)', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Advogado', observacoes: '',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  fornecedor.categoria = fornecedor.categoria || 'Advogado';
  fornecedor.observacoes = 'Advogado (outro Felipe, diferente do Felipe '
    + 'filho do Robson). Contrato de assessoria jurídica feito por ele, '
    + 'ainda não assinado e não pago, em 2 parcelas de R$ 800,00, total '
    + 'de R$ 1.600,00. Não é dívida atual; planejamento para '
    + 'pagar/mensalidade de assessoria jurídica, ao lado de Cristiano '
    + 'contador e marketing. Sem conta a pagar até assinatura/decisão.';
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-planejamento-felipe-advogado');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-planejamento-felipe-advogado',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Felipe advogado: assinar contrato e planejar pagamento (não é dívida atual)',
    descricao: 'Observação/pendência financeira: Felipe advogado (outro '
      + 'Felipe, diferente do Felipe filho do Robson) fez um contrato de '
      + 'assessoria jurídica ainda não assinado e não pago, em 2 parcelas '
      + 'de R$ 800,00, total de R$ 1.600,00. Não é dívida atual; entra '
      + 'para pagar/planejar como mensalidade/assessoria jurídica, ao '
      + 'lado de Cristiano contador e marketing. Marcolino quer advogado '
      + 'porque faz contrato a cada serviço fechado; Felipe quebrou '
      + 'galho 2-3 vezes e não quer fazer mais nada sem assinatura do '
      + 'contrato e posterior pagamento. Não registrar como conta a '
      + 'pagar/dívida até assinatura/decisão.',
    responsavel: 'Marcolino', obraId: '', fornecedorId: fornecedor.id,
    prazo: '', prioridade: 'alta', status: 'pendente',
    categoria: 'financeiro', pendenciaFinanceira: true,
    planejamento: true, dividaAtual: false,
    contratoAssinado: false, contratoPago: false,
    valorInformado: 1600, valorTotalPlanejado: 1600,
    quantidadeParcelas: 2, valorParcela: 800,
    componentes: [
      { descricao: 'Parcela 1 do contrato do Felipe advogado', valor: 800 },
      { descricao: 'Parcela 2 do contrato do Felipe advogado', valor: 800 },
    ],
    registrarComoDivida: false, somaTotalAPagar: false,
  });
  db.seedPlanejamentoFelipeAdvogadoV26 = true;
  audit(null, 'seed.planejamento-felipe-advogado-v26',
    'Planejamento de assessoria jurídica registrado sem dívida/conta a '
    + 'pagar: Felipe advogado, contrato ainda não assinado e não pago, '
    + 'em 2 parcelas de R$ 800,00, total planejado de R$ 1.600,00, até '
    + 'assinatura/decisão.');
  return true;
}

/*
 * Tarefa "Arrumar notebook", responsabilidade de Breno, registrada a
 * pedido do dono em 2026-12-10. Contexto: notebook Linux em emergency
 * mode, aguardando verificar se o SSD aparece na BIOS (checklist em
 * ~/workspace/linux-recovery-checklist.md). Sem prazo/custo inventados.
 * Migração versionada (flag seedTarefaNotebookBrenoV27), idempotente,
 * só J4.
 */
function seedTarefaNotebookBrenoV27() {
  if (db.seedTarefaNotebookBrenoV27) return false;
  const breno = db.rh.find((p) => String(p.nome || '').trim().toLowerCase() === 'breno');
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-arrumar-notebook-breno');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-arrumar-notebook-breno',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Arrumar notebook',
    descricao: 'Notebook Linux em emergency mode, aguardando verificar '
      + 'se o SSD aparece na BIOS. Checklist de recuperação em '
      + '~/workspace/linux-recovery-checklist.md. Responsabilidade: Breno.',
    responsavel: 'Breno', responsavelId: breno ? breno.id : '',
    rhId: breno ? breno.id : '', obraId: '',
    prazo: '', prioridade: 'normal', status: 'pendente',
    categoria: 'operacional',
  });
  db.seedTarefaNotebookBrenoV27 = true;
  audit(null, 'seed.tarefa-notebook-breno-v27',
    'Tarefa registrada: Arrumar notebook, responsabilidade de Breno. '
    + 'Notebook Linux em emergency mode, aguardando verificar se o SSD '
    + 'aparece na BIOS, sem prazo/custo definidos.');
  return true;
}


/*
 * Levantamento quantitativo/custo do que falta para a etapa Depósito da
 * obra Perdizes/Edifício Spotlight, feito em 2026-12-10, sem frete.
 * Interliga obra, etapa, Compras/Suprimentos, cotações e a pendência
 * "Finalizar depósito". É levantamento/estimativa: não gera conta a
 * pagar. Já comprado estimado em R$ 75,99 e total geral estimado em
 * R$ 306,64, com premissas registradas (valores pagos não informados;
 * tamanho do Bianco e tipo da cola a confirmar).
 * Migração versionada (flag seedLevantamentoDepositoV28), idempotente,
 * só J4.
 */
function seedLevantamentoDepositoV28() {
  if (db.seedLevantamentoDepositoV28) return false;
  const obra = db.obras.find((o) => o.seedId === 'obra-perdizes-manutencao-predial')
    || db.obras.find((o) => o.nome === 'Perdizes - Manutenção Predial');
  if (!obra) { db.seedLevantamentoDepositoV28 = true; return true; }
  const etapa = (obra.etapas || []).find((e) => e.seedId === 'etapa-deposito' || e.nome === 'Depósito');
  const garantirFornecedor = (seedId, nome) => {
    let f = db.fornecedores.find((x) => x.seedId === seedId)
      || db.fornecedores.find((x) => String(x.nome || '').trim().toLowerCase() === nome.toLowerCase());
    if (!f) {
      f = { id: uid(), seedId, nome, documento: '', telefone: '', email: '',
        categoria: 'Material de construção',
        observacoes: 'Fornecedor do levantamento de material da etapa Depósito '
          + '(Perdizes/Spotlight) em 2026-12-10, sem frete.',
        criadoEm: now(), criadoPor: 'sistema' };
      db.fornecedores.push(f);
    }
    f.seedId = f.seedId || seedId;
    return f;
  };
  const leroy = garantirFornecedor('fornecedor-leroy-merlin', 'Leroy Merlin');
  const telhanorte = garantirFornecedor('fornecedor-telhanorte', 'Telhanorte');
  const resumo = 'Levantamento quantitativo/custo em 2026-12-10, sem frete: falta comprar '
    + 'R$ 230,65 (2 baldes de massa corrida de 25 kg a R$ 49,90 = R$ 99,80 na Leroy Merlin; '
    + 'piso cerâmico para cerca de 5 m² = 3 caixas de 1,97 m² a R$ 13,65 = R$ 40,95 na '
    + 'Telhanorte, confirmar estoque das 3 caixas; 1 cimento queimado de 5 kg a R$ 89,90 na '
    + 'Telhanorte, R$ 71,92 no Pix). Já comprado estimado em R$ 75,99 e total geral estimado '
    + 'em R$ 306,64: estimativa, pois os valores pagos não foram informados e o tamanho do '
    + 'Bianco e o tipo da cola para piso estão a confirmar. Levantamento não gera conta a pagar.';
  const itens = [
    ['compra-deposito-massa-corrida', 'cotacao-deposito-massa-corrida-2026-12-10', leroy, {
      item: 'Massa corrida — balde de 25 kg', quantidade: 2, unidade: 'balde de 25 kg',
      precoUnitarioEstimado: 49.90, valorEstimado: 99.80,
      observacoes: 'Falta comprar. Levantamento em 2026-12-10, sem frete: 2 baldes de massa '
        + 'corrida de 25 kg a R$ 49,90 = R$ 99,80 na Leroy Merlin. Material da etapa Depósito.',
    }],
    ['compra-deposito-piso-5m2', 'cotacao-deposito-piso-2026-12-10', telhanorte, {
      item: 'Piso cerâmico do depósito (cerca de 5 m²)', quantidade: 3,
      unidade: 'caixa de 1,97 m²', areaNecessariaM2: 5, areaPorCaixaM2: 1.97,
      areaTotalCaixasM2: 5.91, precoUnitarioEstimado: 13.65, valorEstimado: 40.95,
      observacoes: 'Falta comprar. Levantamento em 2026-12-10, sem frete: piso cerâmico para '
        + 'cerca de 5 m² = 3 caixas de 1,97 m² (5,91 m²) a R$ 13,65 = R$ 40,95 na Telhanorte; '
        + 'confirmar estoque das 3 caixas antes de comprar. Rodapé será cortado das próprias '
        + 'peças do piso: não comprar rodapé separado.',
    }],
    ['compra-deposito-cimento-queimado', 'cotacao-deposito-cimento-queimado-2026-12-10', telhanorte, {
      item: 'Cimento queimado — balde de 5 kg', quantidade: 1, unidade: 'balde de 5 kg',
      precoUnitarioEstimado: 89.90, valorEstimado: 89.90, valorPixEstimado: 71.92,
      observacoes: 'Falta comprar. Levantamento em 2026-12-10, sem frete: 1 cimento queimado '
        + 'de 5 kg a R$ 89,90 na Telhanorte (R$ 71,92 no Pix). Material da etapa Depósito.',
    }],
  ];
  const cotacoesSeedIds = [];
  for (const [compraSeedId, cotacaoSeedId, fornecedor, dados] of itens) {
    let compra = db.compras.find((c) => c.seedId === compraSeedId);
    if (!compra) {
      compra = { id: uid(), seedId: compraSeedId, criadoEm: now(), criadoPor: 'sistema' };
      db.compras.push(compra);
    }
    Object.assign(compra, {
      obraId: obra.id, etapa: 'Depósito', etapaId: etapa ? etapa.id : '',
      status: 'solicitada', urgencia: compra.urgencia || '',
      fornecedorId: fornecedor.id, fornecedorNome: fornecedor.nome,
      dataPedido: compra.dataPedido || '', dataPrometida: compra.dataPrometida || '',
      dataEntrega: compra.dataEntrega || '',
      solicitadoPor: compra.solicitadoPor || 'Poli (auxiliar administrativa), a pedido do dono',
      levantamentoData: '2026-12-10', levantamentoSemFrete: true,
      cotacaoSeedId, pendenciaSeedId: 'pendencia-finalizar-deposito-spotlight',
      gerarContaPagar: false,
    }, dados);
    let cotacao = db.cotacoes.find((c) => c.seedId === cotacaoSeedId);
    if (!cotacao) {
      cotacao = { id: uid(), seedId: cotacaoSeedId, criadoEm: now(), criadoPor: 'sistema' };
      db.cotacoes.push(cotacao);
    }
    Object.assign(cotacao, {
      obraId: obra.id, compraId: compra.id, etapa: 'Depósito',
      etapaId: etapa ? etapa.id : '', item: dados.item,
      fornecedorId: fornecedor.id, fornecedorNome: fornecedor.nome,
      quantidade: dados.quantidade, unidade: dados.unidade,
      precoUnitario: dados.precoUnitarioEstimado, valor: dados.valorEstimado,
      valorPix: dados.valorPixEstimado || null, prazoDias: 0,
      condicoes: 'Levantamento em 2026-12-10, sem frete.'
        + (dados.valorPixEstimado ? ' Valor no Pix: R$ 71,92.' : '')
        + (compraSeedId === 'compra-deposito-piso-5m2'
          ? ' Confirmar estoque das 3 caixas antes de comprar.' : ''),
      status: 'aberta', observacoes: dados.observacoes + ' ' + resumo,
      levantamentoData: '2026-12-10', levantamentoSemFrete: true,
      compraSeedId, pendenciaSeedId: 'pendencia-finalizar-deposito-spotlight',
      gerarContaPagar: false,
    });
    compra.cotacaoId = cotacao.id;
    cotacoesSeedIds.push(cotacaoSeedId);
  }
  let pendencia = db.pendencias.find((x) => x.seedId === 'pendencia-finalizar-deposito-spotlight');
  if (!pendencia) {
    pendencia = { id: uid(), seedId: 'pendencia-finalizar-deposito-spotlight',
      obraId: obra.id, checklistId: '', titulo: 'Finalizar depósito',
      descricao: '', responsavel: obra.responsavel || 'Breno', prazo: '2026-12-04',
      prioridade: 'alta', status: 'aberta', etapa: 'Depósito',
      etapaId: etapa ? etapa.id : '', criadoEm: now(), criadoPor: 'sistema' };
    db.pendencias.push(pendencia);
  }
  if (!String(pendencia.descricao || '').includes(resumo)) {
    pendencia.descricao = pendencia.descricao ? `${pendencia.descricao} ${resumo}` : resumo;
  }
  Object.assign(pendencia, {
    obraId: obra.id, etapa: 'Depósito', etapaId: etapa ? etapa.id : (pendencia.etapaId || ''),
    comprasPendentesSeedIds: itens.map(([seedId]) => seedId),
    cotacoesSeedIds,
    levantamentoData: '2026-12-10', levantamentoSemFrete: true,
    valorMaterialFaltaEstimado: 230.65, valorJaCompradoEstimado: 75.99,
    valorTotalMaterialEstimado: 306.64, gerarContaPagar: false,
  });
  if (etapa) {
    etapa.levantamentoMaterial = {
      data: '2026-12-10', semFrete: true, valorFaltaEstimado: 230.65,
      valorJaCompradoEstimado: 75.99, valorTotalEstimado: 306.64,
      comprasSeedIds: itens.map(([seedId]) => seedId), cotacoesSeedIds,
      pendenciaSeedId: 'pendencia-finalizar-deposito-spotlight',
      observacoes: resumo,
    };
    if (!String(etapa.observacoes || '').includes(resumo)) {
      etapa.observacoes = etapa.observacoes ? `${etapa.observacoes} ${resumo}` : resumo;
    }
  }
  if (!String(obra.observacoes || '').includes(resumo)) {
    obra.observacoes = obra.observacoes ? `${obra.observacoes} ${resumo}` : resumo;
  }
  db.seedLevantamentoDepositoV28 = true;
  audit(null, 'seed.levantamento-deposito-v28',
    'Levantamento quantitativo/custo do que falta para a etapa Depósito '
    + '(Perdizes/Spotlight) em 2026-12-10, sem frete: R$ 230,65 em Compras/cotações '
    + 'interligadas à obra, etapa e pendência Finalizar depósito; já comprado estimado '
    + 'R$ 75,99 e total geral estimado R$ 306,64, sem gerar conta a pagar.');
  return true;
}

/*
 * Correção de grafia confirmada pelo dono em 2026-12-10: a parceria com a
 * MR Construções é "Co-Branding". Migração versionada
 * (flag seedCorrecaoCoBrandingV29), idempotente: substitui a grafia antiga
 * nos registros já gravados (a V3 já rodou em produção), preservando
 * valores, vínculos e ids. A auditoria histórica não é reescrita.
 */
function seedCorrecaoCoBrandingV29() {
  if (db.seedCorrecaoCoBrandingV29) return false;
  const antiga = 'Co-Braind';
  const nova = 'Co-Branding';
  let alteracoes = 0;
  const corrigir = (valor) => {
    if (typeof valor === 'string') {
      if (!valor.includes(antiga)) return valor;
      alteracoes += valor.split(antiga).length - 1;
      return valor.split(antiga).join(nova);
    }
    if (Array.isArray(valor)) {
      for (let i = 0; i < valor.length; i += 1) valor[i] = corrigir(valor[i]);
      return valor;
    }
    if (valor && typeof valor === 'object') {
      for (const chave of Object.keys(valor)) valor[chave] = corrigir(valor[chave]);
      return valor;
    }
    return valor;
  };
  for (const colecao of TENANT_COLLECTIONS) {
    if (colecao === 'auditoria') continue;
    if (Array.isArray(db[colecao])) corrigir(db[colecao]);
  }
  if (db.realidadeFinanceira) corrigir(db.realidadeFinanceira);
  db.seedCorrecaoCoBrandingV29 = true;
  audit(null, 'seed.correcao-co-branding-v29',
    `Grafia da parceria com a MR Construções corrigida para Co-Branding em ${alteracoes} ocorrência(s) dos registros, sem alterar valores nem vínculos.`);
  return true;
}


/*
 * Proposta de parcelamento das confissões preparada e aprovada pelo
 * Marcolino em 2026-12-10, aguardando preenchimento/assinatura de
 * cada confissão: ainda não é conta a pagar nem acordo assinado. Vinculada às pendências financeiras já existentes de
 * Hélio, Ismael, Mário, Felipe (filho do Robson), Jackson e Robson,
 * preservando os valores. Total da proposta: R$ 10.580,00. Gilmar
 * não entra: R$ 800,00 seguem urgentes separados e R$ 4.000,00
 * seguem pendência separada. Premissa: caixa apertado, compromissos
 * existentes com Calimério/Weverton/DAS, recebíveis Spotlight de
 * R$ 9.086,50 condicionados à conclusão e Edicarlos de R$ 1.100,00;
 * inícios escalonados para não empilhar tudo no mesmo mês.
 * Migração versionada (flag seedPropostaConfissoesV30), idempotente,
 * só J4.
 */
function seedPropostaConfissoesV30() {
  if (db.seedPropostaConfissoesV30) return false;
  const premissa = 'Caixa apertado; compromissos existentes com '
    + 'Calimério/Weverton/DAS; recebíveis Spotlight de R$ 9.086,50 '
    + 'condicionados à conclusão e Edicarlos de R$ 1.100,00; inícios '
    + 'escalonados para não empilhar tudo no mesmo mês.';
  const parcelasMensais = (inicio, valores) => {
    const [ano, mes, dia] = inicio.split('-').map(Number);
    return valores.map((valor, i) => {
      const d = new Date(Date.UTC(ano, mes - 1 + i, dia));
      return { numero: i + 1, valor, vencimento: d.toISOString().slice(0, 10) };
    });
  };
  const propostas = [
    { seedIds: ['tarefa-pendencia-financeira-helio'], nome: 'Hélio', total: 2050,
      resumo: 'R$ 300,00 mais urgente na aprovação/assinatura + 7 parcelas mensais de R$ 250,00 a partir de 05/02/2027',
      pagamentoUrgente: { valor: 300, momento: 'na aprovação/assinatura' },
      parcelas: parcelasMensais('2027-02-05', Array(7).fill(250)) },
    { seedIds: ['tarefa-pendencia-financeira-ismael'], nome: 'Ismael', total: 1000,
      resumo: '5 parcelas mensais de R$ 200,00 a partir de 05/02/2027',
      parcelas: parcelasMensais('2027-02-05', Array(5).fill(200)) },
    { seedIds: ['tarefa-pendencia-financeira-mario-eletricista'], nome: 'Mário eletricista', total: 1550,
      resumo: '8 parcelas mensais de R$ 193,75 a partir de 05/02/2027',
      parcelas: parcelasMensais('2027-02-05', Array(8).fill(193.75)) },
    { seedIds: ['tarefa-confirmar-divida-felipe', 'tarefa-pendencia-financeira-felipe-filho-robson'],
      nome: 'Felipe (filho do Robson)', total: 1180,
      resumo: '6 parcelas mensais, 5 de R$ 196,67 e última de R$ 196,65, a partir de 05/03/2027',
      parcelas: parcelasMensais('2027-03-05', [196.67, 196.67, 196.67, 196.67, 196.67, 196.65]) },
    { seedIds: ['tarefa-pendencia-financeira-jackson'], nome: 'Jackson', total: 1800,
      resumo: '9 parcelas mensais de R$ 200,00 a partir de 05/04/2027',
      parcelas: parcelasMensais('2027-04-05', Array(9).fill(200)) },
    { seedIds: ['tarefa-confirmar-divida-robson', 'tarefa-pendencia-financeira-robson-pedreiro'],
      nome: 'Robson Pedreiro', total: 3000,
      resumo: '12 parcelas mensais de R$ 250,00 a partir de 05/05/2027',
      parcelas: parcelasMensais('2027-05-05', Array(12).fill(250)) },
  ];
  let vinculadas = 0;
  for (const proposta of propostas) {
    const tarefa = db.tarefas.find((t) => proposta.seedIds.includes(t.seedId));
    if (!tarefa) continue;
    vinculadas += 1;
    const soma = Math.round(((proposta.pagamentoUrgente ? proposta.pagamentoUrgente.valor : 0)
      + proposta.parcelas.reduce((a, x) => a + x.valor, 0)) * 100) / 100;
    tarefa.propostaParcelamentoConfissao = {
      status: 'aprovada_pelo_dono_aguardando_assinatura',
      dataProposta: '2026-12-10',
      total: proposta.total,
      somaParcelas: soma,
      resumo: proposta.resumo,
      pagamentoUrgente: proposta.pagamentoUrgente || null,
      parcelas: proposta.parcelas,
      premissa,
      contaAPagar: false,
      acordoFechado: false,
    };
    tarefa.propostaConfissaoStatus = 'aprovada_pelo_dono_aguardando_assinatura';
    tarefa.propostaConfissaoData = '2026-12-10';
    tarefa.propostaConfissaoTotal = proposta.total;
    tarefa.propostaConfissaoResumo = proposta.resumo;
    tarefa.confissaoDividaRegistrada = false;
    tarefa.registrarComoDivida = false;
    tarefa.somaTotalAPagar = false;
    const linha = `Proposta aprovada pelo Marcolino (10/12/2026), aguardando preenchimento/assinatura: ${proposta.resumo}. Ainda não é conta a pagar nem acordo assinado.`;
    if (!String(tarefa.descricao || '').includes(linha)) {
      tarefa.descricao = `${linha} ${tarefa.descricao || ''}`.trim();
    }
  }
  db.seedPropostaConfissoesV30 = true;
  audit(null, 'seed.proposta-confissoes-v30',
    `Proposta de parcelamento das confissões registrada como pendente de aprovação do Marcolino em ${vinculadas} pendência(s) existente(s), total de R$ 10.580,00 (Hélio, Ismael, Mário, Felipe filho do Robson, Jackson e Robson), sem conta a pagar e sem acordo fechado. Gilmar fora da proposta: R$ 800,00 urgentes separados e R$ 4.000,00 em pendência separada. Premissa: ${premissa}`);
  return true;
}

/*
 * Proposta de telhado do Roberio Santos / Roberio reformas em geral
 * para Robson (identidade a confirmar; não presumir que seja o Robson
 * pedreiro já conhecido), informada em 2026-12-10. Rua Ouro Fino, número 538 — Parque Penha,
 * São Paulo/SP, CEP 03738-150 (endereço buscado/completado). Opção 1: telhado dos fundos da
 * laje com telha romana, mão de obra R$ 5.600,00 (40% = R$ 2.240,00;
 * 60% = R$ 3.360,00). Opção 2: todo o telhado e troca de todas as
 * telhas, R$ 7.500,00 (40% = R$ 3.000,00; 60% = R$ 4.500,00). Prazo
 * de 15 dias úteis. Materiais inclusos, garantia e validade não
 * especificados. Proposta pendente/não aprovada: não vira obra nem
 * conta a receber/pagar. Migração V31 idempotente, só J4.
 */
function seedPropostaRoberioTelhadoV31() {
  if (db.seedPropostaRoberioTelhadoV31) return false;
  let cliente = db.clientes.find((c) => c.seedId === 'cliente-robson-telhado-a-confirmar');
  if (!cliente) {
    cliente = { id: uid(), seedId: 'cliente-robson-telhado-a-confirmar',
      nome: 'Robson', documento: '', telefone: '', email: '',
      endereco: 'Rua Ouro Fino, número 538 — Parque Penha, São Paulo/SP, CEP 03738-150',
    bairro: 'Parque Penha', cidade: 'São Paulo', uf: 'SP', cep: '03738-150',
      observacoes: 'Cliente indicado na proposta de telhado do Roberio em '
        + '10/12/2026. Identidade a confirmar; não presumir que seja o '
        + 'Robson pedreiro já conhecido. Endereço: Parque Penha, '
        + 'São Paulo/SP, CEP 03738-150.',
      identidadeAConfirmar: true, criadoEm: now(), criadoPor: 'sistema' };
    db.clientes.push(cliente);
  }
  let fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-roberio-santos');
  if (!fornecedor) {
    fornecedor = { id: uid(), seedId: 'fornecedor-roberio-santos',
      nome: 'Roberio Santos', documento: '', telefone: '', email: '',
      endereco: '', categoria: 'Reformas em geral',
      observacoes: 'Prestador/responsável: Roberio Santos / Roberio reformas '
        + 'em geral. Proposta de telhado para Robson em 10/12/2026.',
      criadoEm: now(), criadoPor: 'sistema' };
    db.fornecedores.push(fornecedor);
  }
  const opcoes = [
    { numero: 1, descricao: 'Telhado dos fundos da laje, com telha romana. Mão de obra.',
      valor: 5600, entrada40: 2240, saldo60: 3360 },
    { numero: 2, descricao: 'Todo o telhado, com troca de todas as telhas.',
      valor: 7500, entrada40: 3000, saldo60: 4500 },
  ];
  const descricao = 'Proposta pendente/não aprovada de Roberio Santos / '
    + 'Roberio reformas em geral para Robson (identidade a confirmar), '
    + 'Rua Ouro Fino, número 538 — Parque Penha, São Paulo/SP, CEP 03738-150. '
    + 'Opção 1: telhado dos fundos da laje com telha romana, mão de obra '
    + 'R$ 5.600,00 (40% no início R$ 2.240,00; 60% no final R$ 3.360,00). '
    + 'Opção 2: todo o telhado e troca de todas as telhas, R$ 7.500,00 '
    + '(40% no início R$ 3.000,00; 60% no final R$ 4.500,00). Prazo de '
    + 'entrega: 15 dias úteis. Materiais inclusos, garantia e validade '
    + 'não especificados. Não vira obra aprovada nem conta a receber/pagar.';
  let proposta = db.propostas.find((x) => x.seedId === 'proposta-roberio-telhado-robson');
  if (!proposta) {
    proposta = { id: uid(), seedId: 'proposta-roberio-telhado-robson',
      criadoEm: now(), criadoPor: 'sistema' };
    db.propostas.push(proposta);
  }
  Object.assign(proposta, {
    clienteId: cliente.id, clienteNome: 'Robson',
    fornecedorId: fornecedor.id, prestadorNome: 'Roberio Santos',
    prestadorEmpresa: 'Roberio reformas em geral',
    titulo: 'Robson - Telhado com telha romana (Roberio)',
    descricao, observacoes: descricao,
    endereco: 'Rua Ouro Fino, número 538 — Parque Penha, São Paulo/SP, CEP 03738-150',
    bairro: 'Parque Penha', cidade: 'São Paulo', uf: 'SP', cep: '03738-150',
    valor: 5600, valorOpcao1: 5600, valorOpcao2: 7500, opcoes,
    formaPagamento: '40% no início e 60% no final',
    prazoEntregaDiasUteis: 15, dataProposta: '2026-12-10',
    status: 'pendente', validade: '',
    materiaisInclusos: 'não especificado', garantia: 'não especificada',
    obraAprovada: false, gerarContaReceber: false, gerarContaPagar: false,
  });
  let documento = db.documentos.find((d) => d.seedId === 'documento-proposta-roberio-telhado-robson');
  if (!documento) {
    documento = { id: uid(), seedId: 'documento-proposta-roberio-telhado-robson',
      criadoEm: now(), criadoPor: 'sistema', arquivo: null, arquivoNome: '' };
    db.documentos.push(documento);
  }
  Object.assign(documento, {
    obraId: '', propostaId: proposta.id, clienteId: cliente.id,
    fornecedorId: fornecedor.id,
    titulo: 'Proposta de serviço — Telhado — Roberio Santos para Robson',
    tipo: 'proposta', numero: '', responsavel: 'Roberio Santos',
    validade: '', statusDocumento: 'pendente', revisao: '',
    arquivoNome: 'proposta-roberio-telhado-robson.pdf',
    observacoes: descricao,
  });
  db.seedPropostaRoberioTelhadoV31 = true;
  audit(null, 'seed.proposta-roberio-telhado-v31',
    'Proposta de telhado do Roberio Santos para Robson (identidade a '
    + 'confirmar), Rua Ouro Fino, número 538 — Parque Penha, '
    + 'São Paulo/SP, CEP 03738-150, registrada como pendente/não '
    + 'aprovada: opção 1 R$ 5.600,00 (R$ 2.240,00 + R$ 3.360,00) e '
    + 'opção 2 R$ 7.500,00 (R$ 3.000,00 + R$ 4.500,00), 40/60, prazo '
    + 'de 15 dias úteis, sem obra aprovada nem conta a receber/pagar.');
  return true;
}


/*
 * Endereço buscado/completado da proposta Roberio telhado em
 * 2026-12-10: Rua Ouro Fino, número 538 — Parque Penha, São Paulo/SP,
 * CEP 03738-150. Atualiza cliente, proposta e documento já gravados
 * pela V31, sem alterar valores, status ou vínculos. Migração V32
 * idempotente, só J4.
 */
function seedEnderecoRoberioTelhadoV32() {
  if (db.seedEnderecoRoberioTelhadoV32) return false;
  const endereco = 'Rua Ouro Fino, número 538 — Parque Penha, São Paulo/SP, CEP 03738-150';
  const cliente = db.clientes.find((c) => c.seedId === 'cliente-robson-telhado-a-confirmar');
  if (cliente) {
    cliente.endereco = endereco;
    cliente.bairro = 'Parque Penha'; cliente.cidade = 'São Paulo';
    cliente.uf = 'SP'; cliente.cep = '03738-150';
    cliente.observacoes = String(cliente.observacoes || '')
      .replace('Bairro, cidade e CEP não informados.',
        'Endereço: Parque Penha, São Paulo/SP, CEP 03738-150.');
  }
  const proposta = db.propostas.find((x) => x.seedId === 'proposta-roberio-telhado-robson');
  if (proposta) {
    proposta.endereco = endereco;
    proposta.bairro = 'Parque Penha'; proposta.cidade = 'São Paulo';
    proposta.uf = 'SP'; proposta.cep = '03738-150';
    for (const campo of ['descricao', 'observacoes']) {
      proposta[campo] = String(proposta[campo] || '')
        .replace('Rua Ouro Fino, número 538 (bairro/cidade/CEP não informados)', endereco);
    }
  }
  const documento = db.documentos.find((d) => d.seedId === 'documento-proposta-roberio-telhado-robson');
  if (documento) {
    documento.endereco = endereco;
    documento.bairro = 'Parque Penha'; documento.cidade = 'São Paulo';
    documento.uf = 'SP'; documento.cep = '03738-150';
    documento.observacoes = String(documento.observacoes || '')
      .replace('Rua Ouro Fino, número 538 (bairro/cidade/CEP não informados)', endereco);
  }
  db.seedEnderecoRoberioTelhadoV32 = true;
  audit(null, 'seed.endereco-roberio-telhado-v32',
    'Endereço da proposta Roberio telhado completado: ' + endereco + '.');
  return true;
}


/*
 * Reclassificação esclarecida pelo dono em 2026-12-10: a obra/proposta
 * de telhado é do Roberio, não da J4 nem do Marcolino. Ele só fez a
 * documentação para o Roberio, sem cobrança. Portanto sai de Propostas,
 * Clientes e Fornecedores (setores comerciais/indicadores da J4), sem
 * gerar financeiro. Preserva o documento como documentação externa e
 * cria tarefa de acompanhamento para 17/12/2026: perguntar se fechou e
 * cobrar o café prometido em tom de brincadeira. Migração V33
 * idempotente, só J4. O PDF não é apagado.
 */
/*
 * Controle de escala/diárias (quinzenal), pedido pelo dono em 2026-12-11.
 * Quem registra é o dono (ou a Poli a pedido do dono): o funcionário não
 * registra os próprios dias, para não inflar a contagem. Pagamento após os
 * primeiros 15 dias e depois a cada 15 dias; o início do ciclo é
 * configurável na ficha de cada pessoa (cicloInicio) e fica pendente de
 * confirmação enquanto vazio — sem inventar data de início nem primeiro
 * pagamento. Diárias não geram conta a pagar automática nem se misturam
 * com dívidas antigas/confissões.
 */
const somarDiasIso = (iso, dias) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
function fichaDiariaDe(presenca) {
  return db.rh.find((p) => presenca.rhId && p.id === presenca.rhId)
    || db.rh.find((p) => String(p.nome || '').trim().toLowerCase() === String(presenca.nome || '').trim().toLowerCase())
    || null;
}
function validarDiaria(body, itemExistente) {
  const base = { ...(itemExistente || {}), ...body };
  if (base.tipoRegistro !== 'diaria') return null;
  if (!dataValida(base.data)) return 'Informe uma data válida para a diária.';
  if (!base.obraId) return 'Informe a obra do dia trabalhado.';
  if (!String(base.nome || '').trim()) return 'Informe: nome.';
  const ficha = fichaDiariaDe(base);
  const diaria = num(base.diariaValor);
  if (!(diaria > 0)) return 'Informe o valor da diária do dia.';
  if (ficha && num(ficha.diariaMinima) > 0 && diaria < num(ficha.diariaMinima)) return `Diária abaixo do mínimo da ficha (${ficha.diariaMinima}).`;
  if (ficha && num(ficha.diariaMaxima) > 0 && diaria > num(ficha.diariaMaxima)) return `Diária acima do máximo da ficha (${ficha.diariaMaxima}).`;
  if (num(base.transporteValor) < 0) return 'Transporte inválido.';
  const duplicada = db.presencas.some((x) => x.id !== (itemExistente && itemExistente.id)
    && x.tipoRegistro === 'diaria' && x.status === 'presente' && x.data === base.data
    && (String(x.nome || '').trim().toLowerCase() === String(base.nome || '').trim().toLowerCase()
      || (base.rhId && x.rhId === base.rhId)));
  if (duplicada) return 'Já existe diária registrada para essa pessoa nessa data.';
  return null;
}
function normalizarDiaria(body, user) {
  if (body.tipoRegistro !== 'diaria') return;
  const ficha = fichaDiariaDe(body);
  if (!num(body.diariaValor) && ficha && num(ficha.diariaPadrao) > 0) body.diariaValor = ficha.diariaPadrao;
  if (body.transporteValor === undefined || body.transporteValor === '' || body.transporteValor === null) {
    body.transporteValor = ficha && num(ficha.transportePadrao) > 0 ? ficha.transportePadrao : 20;
  }
  if (!body.registradoPor) body.registradoPor = user ? user.nome : 'dono';
  if (!body.pagamentoStatus) body.pagamentoStatus = 'pendente';
  if (!body.status) body.status = 'presente';
}
function resumoDiarias() {
  const diarias = db.presencas
    .filter((p) => p.tipoRegistro === 'diaria' && p.status === 'presente' && dataValida(p.data))
    .sort((a, b) => String(a.data).localeCompare(String(b.data)));
  const pessoas = new Map();
  const porObra = new Map();
  for (const d of diarias) {
    const ficha = fichaDiariaDe(d);
    const chave = d.rhId || String(d.nome || '').trim().toLowerCase();
    if (!pessoas.has(chave)) {
      pessoas.set(chave, { rhId: ficha ? ficha.id : (d.rhId || ''), nome: ficha ? ficha.nome : d.nome,
        cargo: ficha ? (ficha.cargo || '') : '', diariaPadrao: ficha ? num(ficha.diariaPadrao) : null,
        transportePadrao: ficha ? num(ficha.transportePadrao) : 20,
        cicloInicio: (ficha && ficha.cicloInicio) || '', cicloAConfirmar: !(ficha && ficha.cicloInicio),
        periodos: new Map(), dias: 0, totalDiarias: 0, totalTransporte: 0, total: 0, pago: 0, pendente: 0 });
    }
    const pessoa = pessoas.get(chave);
    const primeiraData = diarias.filter((x) => (x.rhId || String(x.nome || '').trim().toLowerCase()) === chave)
      .map((x) => x.data).sort()[0];
    const ancora = pessoa.cicloInicio || primeiraData;
    const indice = Math.max(0, Math.floor(diasEntre(ancora, d.data) / 15));
    const inicio = somarDiasIso(ancora, indice * 15);
    const fim = somarDiasIso(inicio, 14);
    if (!pessoa.periodos.has(inicio)) {
      pessoa.periodos.set(inicio, { inicio, fim, pagamentoEm: somarDiasIso(fim, 1), dias: 0,
        totalDiarias: 0, totalTransporte: 0, total: 0, pago: 0, pendente: 0, ids: [], obras: {} });
    }
    const periodo = pessoa.periodos.get(inicio);
    const valorDiaria = round2(num(d.diariaValor));
    const valorTransporte = round2(num(d.transporteValor));
    const totalDia = round2(valorDiaria + valorTransporte);
    periodo.dias += 1; periodo.totalDiarias = round2(periodo.totalDiarias + valorDiaria);
    periodo.totalTransporte = round2(periodo.totalTransporte + valorTransporte);
    periodo.total = round2(periodo.total + totalDia); periodo.ids.push(d.id);
    if (d.pagamentoStatus === 'pago') periodo.pago = round2(periodo.pago + totalDia);
    else periodo.pendente = round2(periodo.pendente + totalDia);
    const obraNomePeriodo = (db.obras.find((o) => o.id === d.obraId) || {}).nome || 'Sem obra';
    periodo.obras[obraNomePeriodo] = round2((periodo.obras[obraNomePeriodo] || 0) + totalDia);
    pessoa.dias += 1; pessoa.totalDiarias = round2(pessoa.totalDiarias + valorDiaria);
    pessoa.totalTransporte = round2(pessoa.totalTransporte + valorTransporte);
    pessoa.total = round2(pessoa.total + totalDia);
    if (d.pagamentoStatus === 'pago') pessoa.pago = round2(pessoa.pago + totalDia);
    else pessoa.pendente = round2(pessoa.pendente + totalDia);
    const chaveObra = d.obraId || '';
    if (!porObra.has(chaveObra)) porObra.set(chaveObra, { obraId: chaveObra,
      obra: (db.obras.find((o) => o.id === chaveObra) || {}).nome || 'Sem obra', dias: 0, total: 0, pendente: 0, pago: 0 });
    const obraResumo = porObra.get(chaveObra);
    obraResumo.dias += 1; obraResumo.total = round2(obraResumo.total + totalDia);
    if (d.pagamentoStatus === 'pago') obraResumo.pago = round2(obraResumo.pago + totalDia);
    else obraResumo.pendente = round2(obraResumo.pendente + totalDia);
  }
  const pessoasLista = [...pessoas.values()].map((pessoa) => {
    const periodos = [...pessoa.periodos.values()].sort((a, b) => a.inicio.localeCompare(b.inicio));
    const proximo = periodos.find((x) => x.pendente > 0);
    return { ...pessoa, periodos,
      proximoPagamento: proximo ? proximo.pagamentoEm : null,
      proximoPagamentoAConfirmar: pessoa.cicloAConfirmar };
  });
  for (const ficha of db.rh.filter((p) => num(p.diariaPadrao) > 0)) {
    if (pessoasLista.some((p) => p.rhId === ficha.id || String(p.nome || '').trim().toLowerCase() === String(ficha.nome || '').trim().toLowerCase())) continue;
    pessoasLista.push({ rhId: ficha.id, nome: ficha.nome, cargo: ficha.cargo || '', diariaPadrao: num(ficha.diariaPadrao),
      transportePadrao: num(ficha.transportePadrao) || 20, cicloInicio: ficha.cicloInicio || '',
      cicloAConfirmar: !ficha.cicloInicio, periodos: [], dias: 0, totalDiarias: 0, totalTransporte: 0,
      total: 0, pago: 0, pendente: 0, proximoPagamento: null, proximoPagamentoAConfirmar: !ficha.cicloInicio });
  }
  pessoasLista.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  const totalGeral = pessoasLista.reduce((a, p) => ({ dias: a.dias + p.dias,
    total: round2(a.total + p.total), pago: round2(a.pago + p.pago), pendente: round2(a.pendente + p.pendente) }),
    { dias: 0, total: 0, pago: 0, pendente: 0 });
  return { pessoas: pessoasLista, porObra: [...porObra.values()].sort((a, b) => b.total - a.total),
    totalGeral, regra: 'Pagamento após os primeiros 15 dias e depois a cada 15 dias. '
      + 'O registro é feito pelo dono, não pelo funcionário. Diárias não geram conta a pagar automática.',
    cicloAConfirmar: pessoasLista.some((p) => p.cicloAConfirmar) };
}

/*
 * Controle de escala/diárias pedido pelo dono em 2026-12-11 (migração V34,
 * idempotente, só J4). Erick (encanador/ajudante): diária R$ 150, podendo
 * ser R$ 200 ou R$ 250 conforme obra/serviço quando fizer mais que
 * ajudante. Breno (azulejista/pedreiro): diária R$ 300. Transporte
 * R$ 20 por dia para cada um, quando trabalhar. Pagamento após os
 * primeiros 15 dias e depois a cada 15 dias. Nenhuma presença passada é
 * inventada: não há diária registrada, e o início do ciclo fica pendente
 * de confirmação na ficha de cada um.
 */
function seedControleEscalaDiariasV34() {
  if (db.seedControleEscalaDiariasV34) return false;
  const fichas = [
    { seedId: 'rh-erick-encanador-ajudante', nome: 'Erick', cargo: 'Encanador/ajudante',
      diariaPadrao: 150, diariaMinima: 150, diariaMaxima: 250, transportePadrao: 20,
      observacoes: 'Diária R$ 150,00, podendo ser R$ 200,00 ou R$ 250,00 conforme a obra/serviço, quando fizer mais que ajudante. Transporte R$ 20,00 por dia trabalhado.' },
    { seedId: 'rh-breno-azulejista-pedreiro', nome: 'Breno', cargo: 'Azulejista/pedreiro',
      diariaPadrao: 300, diariaMinima: 300, diariaMaxima: 300, transportePadrao: 20,
      observacoes: 'Diária R$ 300,00. Transporte R$ 20,00 por dia trabalhado.' },
  ];
  for (const ficha of fichas) {
    let pessoa = db.rh.find((p) => p.seedId === ficha.seedId)
      || db.rh.find((p) => String(p.nome || '').trim().toLowerCase() === ficha.nome.toLowerCase());
    if (!pessoa) {
      pessoa = { id: uid(), seedId: ficha.seedId, nome: ficha.nome, obraId: '', telefone: '',
        documento: '', salario: 0, admissao: '', desligamento: '', motivoDesligamento: '',
        status: 'ativa', avaliacao: '', asoVencimento: '', nrVencimento: '',
        criadoEm: now(), criadoPor: 'sistema' };
      db.rh.push(pessoa);
    }
    Object.assign(pessoa, { seedId: pessoa.seedId || ficha.seedId, cargo: ficha.cargo,
      diariaPadrao: ficha.diariaPadrao, diariaMinima: ficha.diariaMinima,
      diariaMaxima: ficha.diariaMaxima, transportePadrao: ficha.transportePadrao,
      cicloInicio: pessoa.cicloInicio || '', regimePagamento: 'quinzenal',
      status: pessoa.status || 'ativa' });
    if (!String(pessoa.observacoes || '').includes('Diária R$')) {
      pessoa.observacoes = pessoa.observacoes
        ? `${pessoa.observacoes} ${ficha.observacoes}` : ficha.observacoes;
    }
    if (!String(pessoa.observacoes || '').includes('Pagamento após os primeiros 15 dias')) {
      pessoa.observacoes += ' Pagamento após os primeiros 15 dias e depois a cada 15 dias. '
        + 'Início do ciclo quinzenal a confirmar pelo dono. Registro feito pelo dono, não pelo funcionário.';
    }
  }
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-confirmar-ciclo-diarias');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-confirmar-ciclo-diarias', criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Confirmar início do ciclo quinzenal de diárias (Erick e Breno)',
    descricao: 'Sem data inventada: confirmar com o dono o dia de início do ciclo de 15 dias de cada um, '
      + 'para o sistema calcular os períodos e as próximas datas de pagamento. Até lá, o ciclo aparece como a confirmar.',
    responsavel: 'Marcolino', responsavelId: '', rhId: '', obraId: '',
    prazo: '', prioridade: 'alta', status: 'pendente', categoria: 'rh',
  });
  db.seedControleEscalaDiariasV34 = true;
  audit(null, 'seed.controle-escala-diarias-v34',
    'Controle de escala/diárias criado: Erick R$ 150 (R$ 200 ou R$ 250 conforme obra/serviço) e '
    + 'Breno R$ 300, transporte R$ 20 por dia, pagamento quinzenal após 15 dias. '
    + 'Nenhuma presença passada registrada; início do ciclo a confirmar.');
  return true;
}

/*
 * Azulejista das 14h de 11/12/2026 para a obra do Edicarlos (migração V35,
 * idempotente, só J4). Correção do dono em 2026-12-11: NÃO é para o
 * condomínio/Spotlight nem para a etapa Depósito. Obra: Edicarlos —
 * Assentamento de piso 90x90, Rua das Carpas, 180. Fernando não arranjou
 * nada; Marcolino correu atrás e arranjou o azulejista ele mesmo. Nome do
 * azulejista e valor não foram informados — não inventados. Sem conta a
 * pagar e sem diária a partir deste registro.
 */
function seedAzulejistaEdicarlosV35() {
  if (db.seedAzulejistaEdicarlosV35) return false;
  // Defesa: nunca deixar um registro errado desta mesma vinda vinculado
  // ao Spotlight/Depósito.
  db.tarefas = db.tarefas.filter((t) => t.seedId !== 'tarefa-azulejista-spotlight-2026-12-11-14h');
  const obra = db.obras.find((o) => o.seedId === 'obra-carlos-rua-das-carpas')
    || db.obras.find((o) => String(o.nome || '') === 'Edicarlos - Assentamento de piso 90x90')
    || db.obras.find((o) => String(o.endereco || '').toLowerCase().includes('rua das carpas'));
  if (!obra) { db.seedAzulejistaEdicarlosV35 = true; return true; }
  const etapa = (obra.etapas || []).find((e) => e.seedId === 'etapa-carlos-piso-90x90')
    || (obra.etapas || [])[0];
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-azulejista-edicarlos-2026-12-11-14h');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-azulejista-edicarlos-2026-12-11-14h',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Azulejista no piso 90x90 — 11/12/2026 às 14h',
    descricao: 'Azulejista confirmado para hoje, 11/12/2026, às 14h, na obra do Edicarlos — '
      + 'Assentamento de piso 90x90, Rua das Carpas, 180. Fernando não arranjou nada; '
      + 'Marcolino correu atrás e arranjou o azulejista ele mesmo. Nome do azulejista não '
      + 'informado — responsável a confirmar. Sem valor e sem diária informados; não criar '
      + 'conta a pagar nem diária a partir deste registro. Não é obra do condomínio/Spotlight '
      + 'nem etapa Depósito.',
    responsavel: 'A confirmar (azulejista arranjado por Marcolino)',
    responsavelId: '', rhId: '', obraId: obra.id,
    etapa: etapa ? etapa.nome : 'Assentamento de revestimento/piso 90x90 (51 m²)',
    etapaId: etapa ? etapa.id : '',
    prazo: '2026-12-11', dataHora: '2026-12-11T14:00:00-03:00', hora: '14:00',
    prioridade: 'alta', status: 'pendente', categoria: 'obra',
    gerarFinanceiro: false, gerarContaPagar: false,
  });
  db.seedAzulejistaEdicarlosV35 = true;
  audit(null, 'seed.azulejista-edicarlos-v35',
    'Azulejista confirmado para 11/12/2026 às 14h na obra do Edicarlos '
    + '(Rua das Carpas, 180, piso 90x90), arranjado pelo próprio Marcolino '
    + '— Fernando não arranjou nada. Nome e valor não informados; sem conta '
    + 'a pagar e sem diária. Sem vínculo com Spotlight/Depósito.');
  return true;
}

/*
 * Decisão do dono em 2026-12-22: as pendências/notas das confissões
 * que estavam só como pendência (fora do total a pagar) são marcadas
 * como feitas/concluídas e o valor global a ser pago entra em Contas
 * a pagar, em lançamentos individuais por pessoa somando
 * R$ 11.380,00: Hélio R$ 2.050,00, Ismael R$ 1.000,00, Mário
 * eletricista R$ 1.550,00, Felipe (filho do Robson) R$ 1.180,00,
 * Jackson R$ 1.800,00, Robson Pedreiro R$ 3.000,00 e Gilmar somente
 * R$ 800,00 (empréstimo para aluguel ainda não devolvido). Os outros
 * R$ 4.000,00 do Gilmar (mão de obra pela empresa) ficam fora desse
 * global por decisão do dono, registrados em observação/auditoria sem
 * apagar o histórico. Cristiano (sem valor), marketing (planejamento)
 * e Felipe advogado (não é dívida atual) não entram e suas pendências
 * não são marcadas como feitas. Sem parcelas nem vencimento definidos:
 * o dono parcela por pessoa depois, ao separar e fazer as confissões.
 * Migração versionada (flag seedConfissoesGlobalV36), idempotente, só J4.
 */
function seedConfissoesGlobalV36() {
  if (db.seedConfissoesGlobalV36) return false;
  const itens = [
    { slug: 'helio', nome: 'Hélio', valor: 2050, categoria: 'Mão de obra',
      tarefaSeedIds: ['tarefa-pendencia-financeira-helio'],
      fornecedorSeedId: 'fornecedor-helio' },
    { slug: 'ismael', nome: 'Ismael', valor: 1000, categoria: 'Mão de obra',
      tarefaSeedIds: ['tarefa-pendencia-financeira-ismael'],
      fornecedorSeedId: 'fornecedor-ismael' },
    { slug: 'mario-eletricista', nome: 'Mário eletricista', valor: 1550, categoria: 'Mão de obra',
      tarefaSeedIds: ['tarefa-pendencia-financeira-mario-eletricista'],
      fornecedorSeedId: 'fornecedor-mario-eletricista' },
    { slug: 'felipe-filho-robson', nome: 'Felipe (filho do Robson)', valor: 1180, categoria: 'Mão de obra',
      tarefaSeedIds: ['tarefa-confirmar-divida-felipe', 'tarefa-pendencia-financeira-felipe-filho-robson'],
      fornecedorSeedId: 'fornecedor-felipe-filho-robson' },
    { slug: 'jackson', nome: 'Jackson', valor: 1800, categoria: 'Mão de obra',
      tarefaSeedIds: ['tarefa-pendencia-financeira-jackson'],
      fornecedorSeedId: 'fornecedor-jackson' },
    { slug: 'robson-pedreiro', nome: 'Robson Pedreiro', valor: 3000, categoria: 'Mão de obra',
      tarefaSeedIds: ['tarefa-confirmar-divida-robson', 'tarefa-pendencia-financeira-robson-pedreiro'],
      fornecedorSeedId: 'fornecedor-robson-pedreiro' },
    { slug: 'gilmar', nome: 'Gilmar', valor: 800, categoria: 'Empréstimo a devolver',
      tarefaSeedIds: ['tarefa-pendencia-financeira-gilmar'],
      fornecedorSeedId: 'fornecedor-gilmar-socio-eletricista',
      valorForaGlobal: 4000,
      observacaoExtra: 'Somente os R$ 800,00 do empréstimo para o aluguel do '
        + 'Marcolino, ainda não devolvido, entram no global. Os outros '
        + 'R$ 4.000,00 de mão de obra do Gilmar pela empresa ficam fora '
        + 'desse global por decisão do dono em 22/12/2026, sem apagar o '
        + 'histórico registrado na pendência.' },
  ];
  const totalGlobal = itens.reduce((a, i) => a + i.valor, 0);
  let marcadas = 0;
  for (const item of itens) {
    const tarefa = db.tarefas.find((t) => item.tarefaSeedIds.includes(t.seedId));
    const fornecedor = db.fornecedores.find((f) => f.seedId === item.fornecedorSeedId)
      || (tarefa && tarefa.fornecedorId
        ? db.fornecedores.find((f) => f.id === tarefa.fornecedorId) : null);
    const lancSeedId = `lancamento-confissao-global-${item.slug}-v36`;
    let lanc = db.lancamentos.find((l) => l.seedId === lancSeedId);
    if (!lanc) {
      lanc = { id: uid(), seedId: lancSeedId, criadoEm: now(), criadoPor: 'sistema' };
      db.lancamentos.push(lanc);
    }
    Object.assign(lanc, {
      obraId: '', tipo: 'despesa',
      descricao: `Confissão — valor global a parcelar: ${item.nome}`,
      categoria: item.categoria, valor: item.valor, competencia: '',
      vencimento: '', pagoEm: '', status: 'pendente',
      fornecedorId: fornecedor ? fornecedor.id : '', clienteId: '',
      centroCusto: 'Empresa', contaBancariaId: '',
      natureza: 'opex', comportamento: 'variavel', recorrente: 'nao',
      conciliadoCom: null,
      grupoConfissoesGlobalId: 'grupo-confissoes-global-v36',
      valorGlobalConfissoes: totalGlobal,
      parcelasDefinidas: false,
      pendenciaTarefaId: tarefa ? tarefa.id : '',
      pendenciaTarefaSeedId: tarefa ? tarefa.seedId : item.tarefaSeedIds[0],
      dataDecisaoGlobal: '2026-12-22',
      observacoes: 'Valor global da confissão a parcelar depois, decisão do '
        + 'dono em 22/12/2026: a pendência/nota foi marcada como feita e o '
        + 'valor passou a somar no total a pagar. Ainda sem parcelas nem '
        + 'vencimento definidos; o dono separa, faz a confissão e parcela '
        + 'por pessoa depois. '
        + (item.observacaoExtra || ''),
    });
    if (item.valorForaGlobal) lanc.valorForaGlobal = item.valorForaGlobal;
    if (tarefa) {
      marcadas += 1;
      tarefa.status = 'concluida';
      tarefa.dataConclusao = '2026-12-22';
      tarefa.urgente = false;
      tarefa.somaTotalAPagar = true;
      tarefa.registrarComoDivida = true;
      tarefa.valorGlobalRegistrado = true;
      tarefa.valorGlobalAPagar = item.valor;
      tarefa.dataDecisaoGlobal = '2026-12-22';
      tarefa.lancamentoGlobalSeedId = lancSeedId;
      if (item.valorForaGlobal) tarefa.valorForaGlobal = item.valorForaGlobal;
      if (tarefa.propostaParcelamentoConfissao) {
        tarefa.propostaParcelamentoConfissao.contaAPagar = true;
      }
      const linha = 'Decisão do dono em 22/12/2026: pendência marcada como '
        + 'feita e valor global registrado em Contas a pagar para parcelar '
        + 'depois, ao separar e fazer a confissão.'
        + (item.observacaoExtra ? ` ${item.observacaoExtra}` : '');
      if (!String(tarefa.descricao || '').includes(linha)) {
        tarefa.descricao = `${linha} ${tarefa.descricao || ''}`.trim();
      }
    }
    if (fornecedor && item.observacaoExtra
      && !String(fornecedor.observacoes || '').includes(item.observacaoExtra)) {
      fornecedor.observacoes = `${fornecedor.observacoes || ''} ${item.observacaoExtra}`.trim();
    }
  }
  db.seedConfissoesGlobalV36 = true;
  audit(null, 'seed.confissoes-global-v36',
    'Decisão do dono em 22/12/2026: pendências das confissões marcadas '
    + `como feitas (${marcadas} registro(s)) e valor global de `
    + 'R$ 11.380,00 registrado em Contas a pagar em lançamentos '
    + 'individuais por pessoa (Hélio R$ 2.050,00, Ismael R$ 1.000,00, '
    + 'Mário eletricista R$ 1.550,00, Felipe filho do Robson '
    + 'R$ 1.180,00, Jackson R$ 1.800,00, Robson Pedreiro R$ 3.000,00 '
    + 'e Gilmar somente R$ 800,00 do empréstimo para aluguel ainda não '
    + 'devolvido), ainda sem parcelas nem vencimento definidos. Os '
    + 'outros R$ 4.000,00 do Gilmar (mão de obra pela empresa) ficam '
    + 'fora desse global por decisão do dono, sem apagar o histórico. '
    + 'Cristiano (sem valor), marketing (planejamento) e Felipe '
    + 'advogado (não é dívida atual) não entraram e suas pendências '
    + 'não foram marcadas como feitas.');
  return true;
}

function seedReclassificacaoRoberioExternoV33() {
  if (db.seedReclassificacaoRoberioExternoV33) return false;
  const proposta = db.propostas.find((x) => x.seedId === 'proposta-roberio-telhado-robson');
  const cliente = db.clientes.find((c) => c.seedId === 'cliente-robson-telhado-a-confirmar');
  const fornecedor = db.fornecedores.find((f) => f.seedId === 'fornecedor-roberio-santos');
  const endereco = (proposta && proposta.endereco)
    || 'Rua Ouro Fino, número 538 — Parque Penha, São Paulo/SP, CEP 03738-150';
  const opcoes = (proposta && Array.isArray(proposta.opcoes) && proposta.opcoes.length)
    ? proposta.opcoes
    : [
      { numero: 1, descricao: 'Telhado dos fundos da laje, com telha romana. Mão de obra.', valor: 5600, entrada40: 2240, saldo60: 3360 },
      { numero: 2, descricao: 'Todo o telhado, com troca de todas as telhas.', valor: 7500, entrada40: 3000, saldo60: 4500 },
    ];
  const observacoes = 'Documentação externa/favor para terceiro: a obra é do '
    + 'Roberio Santos / Roberio reformas em geral, para Robson, em ' + endereco + '. '
    + 'Não é proposta, oportunidade, obra ou receita da J4; Marcolino só fez a '
    + 'documentação e não vai cobrar nada. Opção 1: R$ 5.600,00 '
    + '(40% R$ 2.240,00; 60% R$ 3.360,00). Opção 2: R$ 7.500,00 '
    + '(40% R$ 3.000,00; 60% R$ 4.500,00). Prazo informado: 15 dias úteis. '
    + 'Fora dos indicadores e totais da J4, sem conta a receber/pagar. '
    + 'Acompanhamento em 17/12/2026: perguntar ao Roberio se fechou e cobrar o café.';
  let documento = db.documentos.find((d) => d.seedId === 'documento-proposta-roberio-telhado-robson');
  if (!documento) {
    documento = { id: uid(), seedId: 'documento-proposta-roberio-telhado-robson',
      criadoEm: now(), criadoPor: 'sistema', arquivo: null };
    db.documentos.push(documento);
  }
  Object.assign(documento, {
    obraId: '', propostaId: '', clienteId: '', fornecedorId: '',
    titulo: 'Documentação externa — Proposta de telhado do Roberio para Robson',
    tipo: 'documentacao_externa', numero: '', responsavel: 'Roberio Santos',
    validade: '', statusDocumento: 'externo', revisao: '',
    arquivoNome: documento.arquivoNome || 'proposta-roberio-telhado-robson.pdf',
    endereco, bairro: 'Parque Penha', cidade: 'São Paulo', uf: 'SP', cep: '03738-150',
    externo: true, documentacaoParaTerceiro: true,
    foraIndicadoresJ4: true, gerarFinanceiro: false,
    gerarContaReceber: false, gerarContaPagar: false,
    prestadorNome: 'Roberio Santos', prestadorEmpresa: 'Roberio reformas em geral',
    destinatarioNome: 'Robson', opcoes, observacoes,
  });
  // Remove dos setores comerciais da J4. Cliente/fornecedor criados só
  // para este registro só saem se nada mais os referenciar.
  db.propostas = db.propostas.filter((x) => x.seedId !== 'proposta-roberio-telhado-robson');
  const referenciado = (campo, id) => !!id && TENANT_COLLECTIONS.some((colecao) =>
    colecao !== 'clientes' && colecao !== 'fornecedores'
    && Array.isArray(db[colecao])
    && db[colecao].some((item) => item && item[campo] === id
      && item.seedId !== 'documento-proposta-roberio-telhado-robson'));
  if (cliente && !referenciado('clienteId', cliente.id)) {
    db.clientes = db.clientes.filter((c) => c.seedId !== 'cliente-robson-telhado-a-confirmar');
  } else if (cliente) {
    cliente.externo = true; cliente.foraIndicadoresJ4 = true;
    cliente.observacoes = observacoes;
  }
  if (fornecedor && !referenciado('fornecedorId', fornecedor.id)) {
    db.fornecedores = db.fornecedores.filter((f) => f.seedId !== 'fornecedor-roberio-santos');
  } else if (fornecedor) {
    fornecedor.externo = true; fornecedor.foraIndicadoresJ4 = true;
    fornecedor.observacoes = observacoes;
  }
  let tarefa = db.tarefas.find((t) => t.seedId === 'tarefa-acompanhar-roberio-cafe');
  if (!tarefa) {
    tarefa = { id: uid(), seedId: 'tarefa-acompanhar-roberio-cafe',
      criadoEm: now(), criadoPor: 'sistema' };
    db.tarefas.push(tarefa);
  }
  Object.assign(tarefa, {
    titulo: 'Perguntar ao Roberio se fechou o telhado e cobrar o café',
    descricao: 'Acompanhamento externo: a proposta de telhado é do Roberio '
      + 'para Robson (' + endereco + '); Marcolino só fez a documentação, '
      + 'sem cobrança e sem vínculo com a J4. Perguntar se fechou e cobrar '
      + 'o café combinado em tom de brincadeira.',
    responsavel: 'Marcolino', responsavelId: '', rhId: '', obraId: '',
    documentoId: documento.id,
    prazo: '2026-12-17', prioridade: 'normal', status: 'pendente',
    categoria: 'acompanhamento_externo', externo: true,
    foraIndicadoresJ4: true, gerarFinanceiro: false,
  });
  db.seedReclassificacaoRoberioExternoV33 = true;
  audit(null, 'seed.reclassificacao-roberio-externo-v33',
    'Proposta de telhado do Roberio reclassificada como documentação '
    + 'externa/favor para terceiro, fora de Propostas/Clientes/'
    + 'Fornecedores, indicadores, totais e financeiro da J4. Documento '
    + 'preservado e tarefa de acompanhamento criada para 17/12/2026: '
    + 'perguntar se fechou e cobrar o café.');
  return true;
}

const seedPainelAplicado = MODO_J4 && seedInitialData();
const seedPropostasAplicado = MODO_J4 && seedPropostasICloud();
const seedRegistrosAplicado = MODO_J4 && seedRegistrosReaisV2();
const seedPixAplicado = MODO_J4 && seedConfirmacaoPixV3();
const seedConfirmacoesAplicado = MODO_J4 && seedConfirmacoesDonoV4();
const seedRealidadeAplicado = MODO_J4 && seedRealidadeFinanceiraV5();
const seedCarlosAplicado = MODO_J4 && seedObraCarlosV6();
const seedMaterialPoliAplicado = MODO_J4 && seedMaterialDepositoPoliV7();
const seedEdicarlosAplicado = MODO_J4 && seedCorrecaoEdicarlosV8();
const seedFinanceiroEdicarlosAplicado = MODO_J4 && seedFinanceiroEdicarlosV9();
const seedPendenciaDepositoAplicado = MODO_J4 && seedPendenciaDepositoV10();
const seedSimplesNacionalAplicado = MODO_J4 && seedSimplesNacionalV11();
const seedConfissaoWevertonAplicado = MODO_J4 && seedConfissaoWevertonV12();
const seedDividaRenatoAplicado = MODO_J4 && seedDividaRenatoPintorV13();
const seedPendenciasFelipeRobsonAplicado = MODO_J4 && seedPendenciasFelipeRobsonV14();
const seedDistratoCalimerioAplicado = MODO_J4 && seedDistratoCalimerioV15();
const seedCorrecaoWevertonAplicado = MODO_J4 && seedCorrecaoWevertonV16();
const seedPendenciaMarioAplicado = MODO_J4 && seedPendenciaMarioEletricistaV17();
const seedPendenciaJacksonAplicado = MODO_J4 && seedPendenciaJacksonV18();
const seedAtualizacaoRobsonAplicado = MODO_J4 && seedAtualizacaoPendenciaRobsonV19();
const seedAtualizacaoFelipeAplicado = MODO_J4 && seedAtualizacaoPendenciaFelipeV20();
const seedPendenciaGilmarAplicado = MODO_J4 && seedPendenciaGilmarV21();
const seedPendenciaHelioAplicado = MODO_J4 && seedPendenciaHelioV22();
const seedPendenciaIsmaelAplicado = MODO_J4 && seedPendenciaIsmaelV23();
const seedPendenciaCristianoAplicado = MODO_J4 && seedPendenciaCristianoV24();
const seedPlanejamentoMarketingAplicado = MODO_J4 && seedPlanejamentoMarketingV25();
const seedPlanejamentoFelipeAdvogadoAplicado = MODO_J4 && seedPlanejamentoFelipeAdvogadoV26();
const seedTarefaNotebookBrenoAplicado = MODO_J4 && seedTarefaNotebookBrenoV27();
const seedLevantamentoDepositoAplicado = MODO_J4 && seedLevantamentoDepositoV28();
const seedCoBrandingAplicado = MODO_J4 && seedCorrecaoCoBrandingV29();
const seedPropostaConfissoesAplicado = MODO_J4 && seedPropostaConfissoesV30();
const seedPropostaRoberioTelhadoAplicado = MODO_J4 && seedPropostaRoberioTelhadoV31();
const seedEnderecoRoberioTelhadoAplicado = MODO_J4 && seedEnderecoRoberioTelhadoV32();
const seedReclassificacaoRoberioExternoAplicado = MODO_J4 && seedReclassificacaoRoberioExternoV33();
const seedControleEscalaDiariasAplicado = MODO_J4 && seedControleEscalaDiariasV34();
const seedAzulejistaEdicarlosAplicado = MODO_J4 && seedAzulejistaEdicarlosV35();
const seedConfissoesGlobalAplicado = MODO_J4 && seedConfissoesGlobalV36();
if (seedPainelAplicado || seedPropostasAplicado || seedRegistrosAplicado || seedPixAplicado || seedConfirmacoesAplicado || seedRealidadeAplicado || seedCarlosAplicado || seedMaterialPoliAplicado || seedEdicarlosAplicado || seedFinanceiroEdicarlosAplicado || seedPendenciaDepositoAplicado || seedSimplesNacionalAplicado || seedConfissaoWevertonAplicado || seedDividaRenatoAplicado || seedPendenciasFelipeRobsonAplicado || seedDistratoCalimerioAplicado || seedCorrecaoWevertonAplicado || seedPendenciaMarioAplicado || seedPendenciaJacksonAplicado || seedAtualizacaoRobsonAplicado || seedAtualizacaoFelipeAplicado || seedPendenciaGilmarAplicado || seedPendenciaHelioAplicado || seedPendenciaIsmaelAplicado || seedPendenciaCristianoAplicado || seedPlanejamentoMarketingAplicado || seedPlanejamentoFelipeAdvogadoAplicado || seedTarefaNotebookBrenoAplicado || seedLevantamentoDepositoAplicado || seedCoBrandingAplicado || seedPropostaConfissoesAplicado || seedPropostaRoberioTelhadoAplicado || seedEnderecoRoberioTelhadoAplicado || seedReclassificacaoRoberioExternoAplicado || seedControleEscalaDiariasAplicado || seedAzulejistaEdicarlosAplicado || seedConfissoesGlobalAplicado) save();

function publicUser(u) {
  if (!u) return null;
  const { senhaHash, ...rest } = u;
  return rest;
}
function publicEmpresa(empresa) {
  if (!empresa) return null;
  const { dados, ...rest } = empresa;
  return { ...rest, assinatura: assinaturaInfo(empresa) };
}
function assinaturaInfo(empresa) {
  const agora = Date.now();
  const testeAte = empresa.testeAte ? new Date(empresa.testeAte).getTime() : null;
  const assinaturaAte = empresa.assinaturaAte ? new Date(empresa.assinaturaAte).getTime() : null;
  let estado = empresa.statusAssinatura || 'teste';
  if (estado === 'teste' && testeAte && testeAte < agora) estado = 'teste_expirado';
  if (estado === 'ativa' && assinaturaAte && assinaturaAte < agora) estado = 'inadimplente';
  const liberado = ['ativa', 'teste'].includes(estado) || empresa.plano === 'interno';
  return {
    plano: empresa.plano || 'teste', estado, liberado,
    testeAte: empresa.testeAte || null, assinaturaAte: empresa.assinaturaAte || null,
    precoMensal: PRODUCT.precoMensal, testeDias: PRODUCT.testeDias,
    diasRestantesTeste: testeAte ? Math.max(0, Math.ceil((testeAte - agora) / 864e5)) : null,
  };
}
function empresaDoUsuario(user) { return user ? empresaPorId(user.empresaId) : null; }
function logErroSeguro(contexto, erro) {
  console.error(`[${contexto}]`, erro && erro.message ? erro.message : 'erro desconhecido');
}
function rolePermsEfetivas(empresa) {
  const base = JSON.parse(JSON.stringify(ROLE_PERMS));
  const custom = empresa && empresa.dados ? empresa.dados.permissoesCargos : null;
  if (custom && typeof custom === 'object') {
    for (const cargo of ROLES) {
      if (cargo === 'dono' || !custom[cargo]) continue;
      base[cargo] = normalizePerms(custom[cargo], cargo, base[cargo]);
    }
  }
  return base;
}
function normalizePerms(input, role, baseInput) {
  const base = JSON.parse(JSON.stringify(baseInput || ROLE_PERMS[role] || ROLE_PERMS.campo));
  if (!input || typeof input !== 'object') return base;
  for (const m of MODULES) {
    if (input[m] && typeof input[m] === 'object') {
      const bruto = input[m];
      const temAcoes = ACOES.some((a) => a in bruto);
      if (temAcoes) {
        base[m] = Object.fromEntries(ACOES.map((a) => [a, !!bruto[a]]));
        if (ACOES.some((a) => a !== 'view' && base[m][a])) base[m].view = true;
      } else {
        // Compatibilidade com o formato antigo { view, edit }.
        base[m] = { view: !!bruto.view || !!bruto.edit, create: !!bruto.edit, edit: !!bruto.edit, delete: !!bruto.edit, approve: !!(base[m] && base[m].approve && bruto.view), export: !!(base[m] && base[m].export && bruto.view) };
      }
    }
  }
  return base;
}
function permissoesUsuario(user) {
  if (!user) return perms({});
  if (user.cargo === 'dono') return JSON.parse(JSON.stringify(ROLE_PERMS.dono));
  const empresa = empresaPorId(user.empresaId) || empresaAtual();
  const matriz = rolePermsEfetivas(empresa)[user.cargo] || ROLE_PERMS.campo;
  if (user.permissoesPersonalizadas && user.permissoes) return normalizePerms(user.permissoes, user.cargo, matriz);
  if (user.permissoes && Object.values(user.permissoes).some((v) => v && ACOES.some((a) => a !== 'view' && a !== 'edit' && a in v))) {
    return normalizePerms(user.permissoes, user.cargo, matriz);
  }
  // Usuários antigos guardavam {view,edit}; a matriz aprovada passa a valer,
  // preservando exceções antigas de visualização/edição quando divergem do cargo.
  if (user.permissoes) {
    const legado = normalizePerms(user.permissoes, user.cargo, matriz);
    const resultado = JSON.parse(JSON.stringify(matriz));
    for (const m of MODULES) {
      const bruto = user.permissoes[m];
      if (bruto && !('create' in bruto)) {
        resultado[m].view = legado[m].view;
        resultado[m].create = legado[m].create && matriz[m].create !== false ? legado[m].create : resultado[m].create;
        resultado[m].edit = legado[m].edit;
        resultado[m].delete = legado[m].delete && matriz[m].delete ? true : resultado[m].delete;
        if (!legado[m].view) for (const a of ACOES) resultado[m][a] = false;
      }
    }
    return resultado;
  }
  return matriz;
}
function can(user, module, level = 'view') {
  if (!user || !user.ativo) return false;
  if (user.cargo === 'dono') return true;
  const p = permissoesUsuario(user)[module];
  return !!(p && p[level]);
}
const isRestricted = (user) => ['encarregado', 'campo'].includes(user.cargo);
function canAccessObra(user, obraId) {
  if (!obraId) return !isRestricted(user);
  if (!isRestricted(user)) return true;
  return Array.isArray(user.obraIds) && user.obraIds.includes(obraId);
}
function visibleObras(user) {
  return db.obras.filter((o) => canAccessObra(user, o.id));
}

function podeVerSensivel(user, tipo) {
  if (!user) return false;
  if (user.cargo === 'dono') return true;
  if (tipo === 'bancario') return user.cargo === 'financeiro';
  if (tipo === 'rh') return ['financeiro', 'administrativo', 'rh'].includes(user.cargo);
  if (tipo === 'custo') return ['engenheiro', 'orcamentista', 'financeiro', 'administrativo', 'compras'].includes(user.cargo);
  if (tipo === 'resultado') return ['engenheiro', 'financeiro', 'administrativo'].includes(user.cargo);
  return false;
}
function redigirRegistro(user, colecao, item) {
  if (!item || typeof item !== 'object') return item;
  const out = JSON.parse(JSON.stringify(item));
  const restrito = isRestricted(user);
  if (colecao === 'obras' && (restrito || user.cargo === 'comercial')) { delete out.orcamento; delete out.orcamentoLegado; delete out.valorContratado; delete out.margem; delete out.resultado; }
  if (colecao === 'orcamento' && !podeVerSensivel(user, 'custo')) { delete out.precoUnitario; delete out.bdiPercentual; delete out.custoUnitario; delete out.margem; }
  if (colecao === 'composicoes' && !podeVerSensivel(user, 'custo')) { delete out.custoUnitario; if (Array.isArray(out.itens)) out.itens = out.itens.map(({ precoUnitario, ...resto }) => resto); }
  if (colecao === 'estoque' && (restrito || user.cargo === 'comercial')) delete out.custoUnitario;
  if (colecao === 'contratos' && (restrito || user.cargo === 'comercial')) { delete out.valor; delete out.valorOriginal; if (Array.isArray(out.aditivos)) out.aditivos = out.aditivos.map(({ valorImpacto, ...resto }) => resto); }
  if (colecao === 'medicoes' && restrito) { delete out.valor; delete out.valorBruto; delete out.valorLiquido; delete out.retencaoValor; delete out.impostosValor; delete out.descontosValor; }
  if (colecao === 'rh' && !podeVerSensivel(user, 'rh')) { delete out.salario; delete out.documento; delete out.avaliacao; }
  if (colecao === 'presencas' && isRestricted(user)) { delete out.diariaValor; delete out.transporteValor; delete out.registradoPor; }
  if (colecao === 'rhDocumentos' && !podeVerSensivel(user, 'rh')) { delete out.numero; delete out.arquivo; }
  if (colecao === 'contasBancarias' && !podeVerSensivel(user, 'bancario')) { delete out.agencia; delete out.conta; delete out.saldoInicial; }
  if (colecao === 'lancamentos' && restrito) { delete out.valor; delete out.valorTotalParcelamento; }
  return out;
}
function moverParaLixeira(user, colecao, item, contexto = {}) {
  const registro = { id: uid(), colecao, registroId: item.id, item: JSON.parse(JSON.stringify(item)), contexto, excluidoEm: now(), excluidoPor: user ? user.nome : 'sistema', purgaApos: new Date(Date.now() + 30 * 864e5).toISOString() };
  db.lixeira.unshift(registro);
  return registro;
}
function purgarLixeiraVencida() {
  const limite = now();
  const antes = db.lixeira.length;
  db.lixeira = db.lixeira.filter((i) => !i.purgaApos || i.purgaApos > limite);
  return antes - db.lixeira.length;
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
const fail = (res, status, msg) => sendJson(res, status, { erro: msg });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Arquivo/corpo grande demais (limite 8 MB).'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(Object.assign(new Error('JSON inválido.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function currentUser(req) {
  const token = cookies(req).j4_sessao;
  if (!token) return null;
  const sess = db.sessions.find((s) => s.tokenHash === sha256(token) && s.expiraEm > now());
  if (!sess) return null;
  const user = db.users.find((u) => u.id === sess.userId);
  if (!user || !user.ativo) return null;
  if (MODO_J4 && user.empresaId !== 'empresa-j4') return null;
  if (MODO_PRODUTO && user.empresaId === 'empresa-j4') return null;
  return user;
}
function startSession(req, res, user) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions = db.sessions.filter((s) => s.expiraEm > now());
  db.sessions.push({ tokenHash: sha256(token), userId: user.id, empresaId: user.empresaId, criadoEm: now(), expiraEm: new Date(Date.now() + SESSION_DAYS * 864e5).toISOString() });
  const secure = process.env.COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', `j4_sessao=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? '; Secure' : ''}`);
}

const loginAttempts = new Map();
function loginBlocked(ip) {
  const a = loginAttempts.get(ip);
  return a && a.count >= 10 && Date.now() - a.since < 15 * 60 * 1000;
}
function loginFailed(ip) {
  const a = loginAttempts.get(ip) || { count: 0, since: Date.now() };
  if (Date.now() - a.since > 15 * 60 * 1000) { a.count = 0; a.since = Date.now(); }
  a.count += 1; loginAttempts.set(ip, a);
}

const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const COLLECTIONS = {
  propostas: { module: 'propostas', fields: ['clienteId', 'clienteNome', 'titulo', 'descricao', 'valor', 'status', 'validade', 'observacoes'], numbers: ['valor'] },
  clientes: { module: 'clientes', fields: ['nome', 'documento', 'telefone', 'email', 'endereco', 'observacoes'], numbers: [] },
  fornecedores: { module: 'fornecedores', fields: ['nome', 'documento', 'telefone', 'email', 'categoria', 'observacoes'], numbers: [] },
  obras: { module: 'obras', fields: ['nome', 'clienteId', 'clienteNome', 'endereco', 'responsavel', 'status', 'dataInicio', 'dataPrevisao', 'orcamento', 'progresso', 'areaM2', 'observacoes'], numbers: ['orcamento', 'progresso', 'areaM2'] },
  compras: { module: 'compras', fields: ['obraId', 'etapa', 'item', 'quantidade', 'unidade', 'urgencia', 'observacoes', 'status', 'fornecedorId', 'fornecedorNome', 'valorEstimado', 'dataPedido', 'dataPrometida', 'dataEntrega'], numbers: ['quantidade', 'valorEstimado'] },
  lancamentos: { module: 'financeiro', fields: ['obraId', 'tipo', 'descricao', 'categoria', 'centroCusto', 'contaBancariaId', 'valor', 'competencia', 'vencimento', 'pagoEm', 'status', 'fornecedorId', 'clienteId', 'natureza', 'comportamento', 'recorrente', 'observacoes'], numbers: ['valor'] },
  rh: { module: 'rh', fields: ['nome', 'cargo', 'obraId', 'telefone', 'documento', 'salario', 'admissao', 'desligamento', 'motivoDesligamento', 'status', 'avaliacao', 'asoVencimento', 'nrVencimento', 'diariaPadrao', 'diariaMinima', 'diariaMaxima', 'transportePadrao', 'cicloInicio', 'regimePagamento', 'observacoes'], numbers: ['salario', 'diariaPadrao', 'diariaMinima', 'diariaMaxima', 'transportePadrao'] },
  estoque: { module: 'estoque', fields: ['nome', 'categoria', 'unidade', 'quantidade', 'estoqueMinimo', 'custoUnitario', 'obraId', 'local', 'observacoes'], numbers: ['quantidade', 'estoqueMinimo', 'custoUnitario'] },
  cotacoes: { module: 'cotacoes', fields: ['obraId', 'compraId', 'item', 'fornecedorId', 'fornecedorNome', 'valor', 'prazoDias', 'condicoes', 'status', 'observacoes'], numbers: ['valor', 'prazoDias'] },
  tarefas: { module: 'tarefas', fields: ['titulo', 'descricao', 'responsavel', 'obraId', 'prazo', 'prioridade', 'status'], numbers: [] },
  medicoes: { module: 'medicoes', fields: ['obraId', 'titulo', 'periodo', 'data', 'percentual', 'valor', 'retencaoPercentual', 'retencaoValor', 'impostosValor', 'descontosValor', 'valorLiquido', 'garantiaMeses', 'garantiaAte', 'status', 'observacoes'], numbers: ['percentual', 'valor', 'retencaoPercentual', 'retencaoValor', 'impostosValor', 'descontosValor', 'valorLiquido', 'garantiaMeses'] },
  documentos: { module: 'documentos', fields: ['obraId', 'titulo', 'tipo', 'numero', 'responsavel', 'validade', 'statusDocumento', 'revisao', 'observacoes', 'valor', 'arquivoNome'], numbers: ['valor'] },
  orcamento: { module: 'orcamento', fields: ['obraId', 'categoria', 'descricao', 'composicaoId', 'codigo', 'unidade', 'quantidade', 'precoUnitario', 'bdiPercentual', 'valorPrevisto'], numbers: ['quantidade', 'precoUnitario', 'bdiPercentual', 'valorPrevisto'] },
  composicoes: { module: 'composicoes', fields: ['codigo', 'nome', 'unidade', 'fonte', 'observacoes'], numbers: [] },
  oportunidades: { module: 'crm', fields: ['nome', 'contato', 'email', 'telefone', 'origem', 'responsavel', 'valor', 'etapaFunil', 'proximoFollowUp', 'clienteId', 'propostaId', 'observacoes'], numbers: ['valor'] },
  contratos: { module: 'contratos', fields: ['obraId', 'clienteId', 'fornecedorId', 'parteNome', 'titulo', 'tipo', 'valor', 'dataInicio', 'dataFim', 'statusAssinatura', 'status', 'garantiaMeses', 'garantiaAte', 'observacoes'], numbers: ['valor', 'garantiaMeses'] },
  checklists: { module: 'qualidade', fields: ['obraId', 'titulo', 'tipo', 'data', 'responsavel', 'status', 'observacoes'], numbers: [] },
  pendencias: { module: 'qualidade', fields: ['obraId', 'checklistId', 'titulo', 'descricao', 'responsavel', 'prazo', 'prioridade', 'status'], numbers: [] },
  contasBancarias: { module: 'financeiro', fields: ['banco', 'agencia', 'conta', 'tipo', 'saldoInicial', 'observacoes'], numbers: ['saldoInicial'] },
  presencas: { module: 'rh', fields: ['rhId', 'nome', 'obraId', 'data', 'status', 'funcao', 'servico', 'tipoRegistro', 'diariaValor', 'transporteValor', 'registradoPor', 'pagamentoStatus', 'observacoes'], numbers: ['diariaValor', 'transporteValor'] },
  rhDocumentos: { module: 'rh', fields: ['rhId', 'nome', 'tipo', 'validade', 'status', 'observacoes'], numbers: [] },
  assistencias: { module: 'posvenda', fields: ['obraId', 'clienteId', 'clienteNome', 'titulo', 'descricao', 'tipo', 'status', 'responsavel', 'prazo', 'slaHoras', 'nps', 'dataAbertura', 'dataConclusao', 'observacoes'], numbers: ['slaHoras', 'nps'] },
  metas: { module: 'financeiro', fields: ['mes', 'receitaMeta', 'margemMeta', 'caixaMeta', 'obrasMeta', 'observacoes'], numbers: ['receitaMeta', 'margemMeta', 'caixaMeta', 'obrasMeta'] },
};
function pickFields(cfg, body) {
  const out = {};
  for (const f of cfg.fields) {
    if (body[f] !== undefined) out[f] = cfg.numbers.includes(f) ? num(body[f]) : str(body[f], f === 'descricao' || f === 'observacoes' ? 2000 : 300);
  }
  return out;
}
function filterByObra(user, items) {
  if (!isRestricted(user)) return items;
  return items.filter((i) => !!i.obraId && canAccessObra(user, i.obraId));
}

function savePhoto(dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw Object.assign(new Error('Foto inválida: envie JPG, PNG ou WebP.'), { status: 400 });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_PHOTO) throw Object.assign(new Error('Foto grande demais (limite 5 MB).'), { status: 413 });
  const magicOk =
    (m[1] === 'jpeg' && buf[0] === 0xff && buf[1] === 0xd8) ||
    (m[1] === 'png' && buf[0] === 0x89 && buf[1] === 0x50) ||
    (m[1] === 'webp' && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP');
  if (!magicOk) throw Object.assign(new Error('O arquivo não é uma imagem válida.'), { status: 400 });
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const empresa = empresaAtual(); const name = `${empresa ? empresa.id : 'empresa'}__${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return name;
}

function saveDocument(dataUrl) {
  const m = /^data:(application\/pdf|image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw Object.assign(new Error('Documento inválido: envie PDF, JPG, PNG ou WebP.'), { status: 400 });
  const buf = Buffer.from(m[3], 'base64');
  if (buf.length > MAX_PHOTO) throw Object.assign(new Error('Documento grande demais (limite 5 MB).'), { status: 413 });
  const tipo = m[1];
  const magicOk =
    (tipo === 'application/pdf' && buf.toString('ascii', 0, 4) === '%PDF') ||
    (tipo === 'image/jpeg' && buf[0] === 0xff && buf[1] === 0xd8) ||
    (tipo === 'image/png' && buf[0] === 0x89 && buf[1] === 0x50) ||
    (tipo === 'image/webp' && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP');
  if (!magicOk) throw Object.assign(new Error('O arquivo não é um documento válido.'), { status: 400 });
  const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[tipo];
  const empresa = empresaAtual(); const name = `${empresa ? empresa.id : 'empresa'}__doc-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return name;
}

/* ---------- OFX (extrato Santander Empresas exportado do internet banking) ---------- */
function parseOfx(content) {
  const text = String(content || '');
  const blocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) || [];
  const tag = (block, name) => {
    const m = new RegExp(`<${name}>([^<\\r\\n]+)`, 'i').exec(block);
    return m ? m[1].trim() : '';
  };
  return blocks.map((b) => {
    const rawDate = tag(b, 'DTPOSTED').replace(/\D/g, '').slice(0, 8);
    const data = rawDate.length === 8 ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}` : '';
    return {
      fitid: tag(b, 'FITID') || sha256(b).slice(0, 24),
      data,
      valor: num(tag(b, 'TRNAMT').replace(',', '.')),
      descricao: tag(b, 'NAME') || tag(b, 'MEMO') || 'Movimentação bancária',
      tipoBanco: tag(b, 'TRNTYPE'),
    };
  }).filter((t) => t.data && t.valor !== 0);
}
function tryAutoReconcile(tx) {
  const alvo = db.lancamentos.find((l) => {
    if (l.conciliadoCom || !['receita', 'despesa'].includes(l.tipo)) return false;
    const valorLanc = l.tipo === 'receita' ? Math.abs(l.valor) : -Math.abs(l.valor);
    if (Math.abs(valorLanc - tx.valor) > 0.005) return false;
    const ref = l.pagoEm || l.vencimento;
    if (!ref) return true;
    const diffDias = Math.abs((new Date(ref) - new Date(tx.data)) / 864e5);
    return diffDias <= 3;
  });
  if (!alvo) return false;
  alvo.conciliadoCom = tx.id;
  alvo.status = 'pago';
  if (!alvo.pagoEm) alvo.pagoEm = tx.data;
  tx.lancamentoId = alvo.id;
  tx.conciliada = true;
  return true;
}

function obraProgresso(o) {
  if (o.progresso !== undefined && o.progresso !== null && o.progresso !== '') {
    return Math.min(100, Math.max(0, Math.round(num(o.progresso))));
  }
  return o.etapas && o.etapas.length
    ? Math.round(o.etapas.reduce((a, e) => a + num(e.percentual), 0) / o.etapas.length)
    : 0;
}
function syncObraProgresso(obra) {
  if (obra.etapas && obra.etapas.length) {
    obra.progresso = Math.round(obra.etapas.reduce((a, e) => a + num(e.percentual), 0) / obra.etapas.length);
  }
}

/* ---------- Expansão master: composições, cronograma, CRM, BI, contratos ---------- */
const round2 = (v) => Math.round(num(v) * 100) / 100;
function normalizeComposicaoItens(itens) {
  if (!Array.isArray(itens)) return [];
  return itens.filter((i) => i && (i.descricao || i.nome)).slice(0, 200).map((i) => ({
    tipo: ['insumo', 'mao_obra', 'equipamento'].includes(i.tipo) ? i.tipo : 'insumo',
    descricao: str(i.descricao || i.nome, 300), unidade: str(i.unidade, 30),
    coeficiente: num(i.coeficiente), precoUnitario: num(i.precoUnitario),
  }));
}
function composicaoCusto(c) {
  return round2((c.itens || []).reduce((a, i) => a + num(i.coeficiente) * num(i.precoUnitario), 0));
}
function withComposicaoCusto(c) { return { ...c, custoUnitario: composicaoCusto(c) }; }
function orcamentoValor(i) {
  if (num(i.quantidade) > 0 && (num(i.precoUnitario) > 0 || i.composicaoId)) {
    let preco = num(i.precoUnitario);
    if (!preco && i.composicaoId) {
      const comp = db.composicoes.find((c) => c.id === i.composicaoId);
      if (comp) preco = composicaoCusto(comp);
    }
    return round2(num(i.quantidade) * preco * (1 + num(i.bdiPercentual) / 100));
  }
  return num(i.valorPrevisto);
}
function normalizarItemOrcamento(i, ordem = 0) {
  const item = {
    itemId: str(i.itemId || i.id || uid(), 80), categoria: str(i.categoria || 'Geral', 120),
    descricao: str(i.descricao || i.nome || '', 300), codigo: str(i.codigo, 60),
    unidade: str(i.unidade, 30), quantidade: Math.max(0, num(i.quantidade)),
    precoUnitario: Math.max(0, num(i.precoUnitario)), bdiPercentual: num(i.bdiPercentual),
    composicaoId: str(i.composicaoId, 80), ordem: Number.isFinite(Number(i.ordem)) ? Number(i.ordem) : ordem,
  };
  item.subtotal = orcamentoValor({ ...item, valorPrevisto: num(i.valorPrevisto) });
  return item;
}
function totaisVersao(itens) {
  const custo = round2((itens || []).reduce((a, i) => a + num(i.quantidade) * num(i.precoUnitario), 0));
  const preco = round2((itens || []).reduce((a, i) => a + orcamentoValor(i), 0));
  return { custo, bdi: round2(preco - custo), preco };
}
function diferencaVersoes(anterior, atual) {
  const mapaAntes = new Map(((anterior && anterior.itens) || []).map((i) => [i.itemId, i]));
  const mapaAtual = new Map(((atual && atual.itens) || []).map((i) => [i.itemId, i]));
  const adicionados = []; const removidos = []; const alterados = [];
  for (const [id, item] of mapaAtual) {
    if (!mapaAntes.has(id)) adicionados.push(item);
    else {
      const antes = mapaAntes.get(id);
      const alteracoes = diffRegistros(antes, item).filter((a) => a.campo !== 'subtotal');
      if (alteracoes.length) alterados.push({ itemId: id, descricao: item.descricao, alteracoes, diferencaValor: round2(orcamentoValor(item) - orcamentoValor(antes)) });
    }
  }
  for (const [id, item] of mapaAntes) if (!mapaAtual.has(id)) removidos.push(item);
  return { adicionados, removidos, alterados, diferencaTotal: round2(((atual && atual.totais && atual.totais.preco) || 0) - ((anterior && anterior.totais && anterior.totais.preco) || 0)) };
}
function sincronizarOrcamentoVigente(orcamento, versao) {
  const obra = db.obras.find((o) => o.id === orcamento.obraId);
  if (!obra || !versao) return;
  if (obra.orcamentoLegado === undefined) obra.orcamentoLegado = num(obra.orcamento);
  obra.orcamento = versao.totais.preco;
  orcamento.versaoVigenteId = versao.id;
  db.orcamento = db.orcamento.filter((i) => i.obraId !== obra.id);
  for (const item of versao.itens) {
    db.orcamento.push({ id: item.itemId, obraId: obra.id, categoria: item.categoria, descricao: item.descricao, codigo: item.codigo, unidade: item.unidade, quantidade: item.quantidade, precoUnitario: item.precoUnitario, bdiPercentual: item.bdiPercentual, composicaoId: item.composicaoId, ordem: item.ordem, valorPrevisto: orcamentoValor(item), criadoEm: versao.criadoEm, criadoPor: versao.autorNome });
  }
}
function migrarOrcamentos(user) {
  let criados = 0;
  for (const obra of db.obras) {
    if (db.orcamentos.some((o) => o.obraId === obra.id)) continue;
    const itensAtuais = db.orcamento.filter((i) => i.obraId === obra.id).sort((a, b) => num(a.ordem) - num(b.ordem));
    if (!itensAtuais.length && !num(obra.orcamento)) continue;
    const itens = itensAtuais.map((i, idx) => normalizarItemOrcamento(i, idx));
    const totais = totaisVersao(itens);
    const orcamento = { id: uid(), obraId: obra.id, status: 'vigente', versaoVigenteId: null, valorContratado: 0, criadoEm: now(), criadoPor: user ? user.nome : 'sistema', migracao: true };
    const versao = { id: uid(), orcamentoId: orcamento.id, obraId: obra.id, numero: 1, tipo: 'original', status: 'vigente', motivo: 'Versão original criada por migração dos itens existentes.', autorId: user ? user.id : null, autorNome: user ? user.nome : 'sistema', criadoEm: now(), aprovadoEm: now(), aprovadoPor: user ? user.nome : 'sistema', itens, totais, divergenciaMigracao: round2(num(obra.orcamento) - totais.preco), valorGeralLegado: num(obra.orcamento) };
    orcamento.versaoVigenteId = versao.id;
    db.orcamentos.push(orcamento); db.orcamentoVersoes.push(versao);
    if (itens.length) sincronizarOrcamentoVigente(orcamento, versao);
    else if (obra.orcamentoLegado === undefined) obra.orcamentoLegado = num(obra.orcamento);
    criados += 1;
  }
  return criados;
}
function valoresObraOrcamento(obraId) {
  migrarOrcamentos(null);
  const orcamento = db.orcamentos.find((o) => o.obraId === obraId) || null;
  const versoes = orcamento ? db.orcamentoVersoes.filter((v) => v.orcamentoId === orcamento.id).sort((a, b) => a.numero - b.numero) : [];
  const vigente = versoes.find((v) => v.id === (orcamento && orcamento.versaoVigenteId)) || versoes.filter((v) => v.status === 'vigente').at(-1) || null;
  const contratadoContratos = round2(db.contratos.filter((c) => c.obraId === obraId).reduce((a, c) => a + num(c.valor), 0));
  const medido = round2(db.medicoes.filter((m) => m.obraId === obraId && ['aprovada', 'paga'].includes(m.status)).reduce((a, m) => a + num(medicaoValores(m).valorBruto ?? m.valor), 0));
  const realizado = round2(db.lancamentos.filter((l) => l.obraId === obraId && l.tipo === 'despesa' && l.status === 'pago').reduce((a, l) => a + Math.abs(num(l.valor)), 0));
  const obra = db.obras.find((o) => o.id === obraId);
  const orcado = vigente && vigente.itens && vigente.itens.length ? vigente.totais.preco : num(obra && obra.orcamento);
  return { orcamento, versoes, vigente, valores: { orcado, contratado: contratadoContratos || num(orcamento && orcamento.valorContratado), medido, realizado, saldo: round2(orcado - realizado), saldoContratado: round2((contratadoContratos || num(orcamento && orcamento.valorContratado)) - medido) } };
}

function criarVersaoValorGeralOrcamento(user, obra, valorBruto, motivo) {
  const valor = round2(num(valorBruto));
  if (!Number.isFinite(valor) || valor < 0) return { status: 400, erro: 'Informe um valor de orçamento válido.' };
  let dados = valoresObraOrcamento(obra.id);
  const itensVigentes = (dados.vigente && dados.vigente.itens) || [];
  if (itensVigentes.length > 1 && valor !== round2(dados.vigente.totais.preco)) {
    return { status: 409, erro: 'Este orçamento tem vários itens. Altere os itens em Orçamento para o total continuar conferindo.' };
  }
  let orcamento = dados.orcamento;
  if (!orcamento) {
    orcamento = { id: uid(), obraId: obra.id, status: 'vigente', versaoVigenteId: null, valorContratado: 0, criadoEm: now(), criadoPor: user.nome };
    db.orcamentos.push(orcamento); dados = { ...dados, orcamento, versoes: [] };
  }
  const itemBase = itensVigentes[0] || {};
  const itens = [normalizarItemOrcamento({
    ...itemBase,
    itemId: itemBase.itemId || uid(),
    categoria: itemBase.categoria || 'Geral',
    descricao: itemBase.descricao || 'Orçamento geral da obra',
    unidade: itemBase.unidade || 'un',
    quantidade: 1, precoUnitario: valor, bdiPercentual: 0, valorPrevisto: valor,
  }, 0)];
  const numero = Math.max(0, ...dados.versoes.map((v) => v.numero)) + 1;
  const podeAprovar = can(user, 'orcamento', 'approve');
  const versao = {
    id: uid(), orcamentoId: orcamento.id, obraId: obra.id, numero,
    tipo: numero === 1 ? 'original' : 'revisao', status: podeAprovar ? 'vigente' : 'rascunho',
    motivo: str(motivo, 500) || 'Alteração do valor geral do orçamento.',
    autorId: user.id, autorNome: user.nome, criadoEm: now(),
    aprovadoEm: podeAprovar ? now() : null, aprovadoPor: podeAprovar ? user.nome : null,
    baseVersaoId: dados.vigente ? dados.vigente.id : null, itens, totais: totaisVersao(itens),
  };
  if (podeAprovar) for (const v of db.orcamentoVersoes.filter((x) => x.orcamentoId === orcamento.id && x.status === 'vigente')) v.status = 'substituida';
  db.orcamentoVersoes.push(versao);
  if (podeAprovar) sincronizarOrcamentoVigente(orcamento, versao);
  audit(user, 'orcamento.valor-geral', `${obra.nome}: valor geral do orçamento alterado para ${valor} (versão ${numero}, ${versao.status}).`, { colecao: 'orcamentoVersoes', registroId: versao.id, alteracoes: diferencaVersoes(dados.vigente, versao).alterados });
  return { versao, valores: valoresObraOrcamento(obra.id).valores };
}
function parseCsv(content) {
  const linhas = String(content || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!linhas.length) return [];
  const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ';' : ',';
  const split = (linha) => {
    const out = []; let atual = ''; let aspas = false;
    for (let i = 0; i < linha.length; i += 1) {
      const ch = linha[i];
      if (ch === '"') { if (aspas && linha[i + 1] === '"') { atual += '"'; i += 1; } else aspas = !aspas; }
      else if (ch === sep && !aspas) { out.push(atual.trim()); atual = ''; }
      else atual += ch;
    }
    out.push(atual.trim()); return out;
  };
  const cab = split(linhas[0]).map((h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''));
  return linhas.slice(1).map((linha) => {
    const vals = split(linha); const obj = {};
    cab.forEach((h, i) => { obj[h] = vals[i] || ''; });
    return obj;
  });
}
const csvNum = (v) => {
  let t = String(v ?? '').trim().replace(/[R$\s]/g, '');
  if (t.includes(',') && t.includes('.')) t = t.replace(/\./g, '').replace(',', '.');
  else if (t.includes(',')) t = t.replace(',', '.');
  return num(t);
};
const csvCell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
function sendCsv(res, filename, linhas) {
  const body = '\uFEFF' + linhas.map((l) => l.map(csvCell).join(';')).join('\r\n');
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store' });
  res.end(body);
}
const hojeIso = () => now().slice(0, 10);
const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
function cronogramaData(user) {
  const hoje = hojeIso();
  const itens = [];
  for (const obra of visibleObras(user)) {
    for (const e of obra.etapas || []) {
      const inicio = e.dataInicio || ''; const fim = e.dataFim || '';
      let previsto = null;
      if (inicio && fim && fim >= inicio) {
        if (hoje <= inicio) previsto = 0;
        else if (hoje >= fim) previsto = 100;
        else previsto = Math.round((diasEntre(inicio, hoje) / Math.max(1, diasEntre(inicio, fim))) * 100);
      }
      const atrasoDias = fim && hoje > fim && num(e.percentual) < 100 ? diasEntre(fim, hoje) : 0;
      itens.push({
        obraId: obra.id, obraNome: obra.nome, etapaId: e.id, nome: e.nome,
        responsavel: e.responsavel || '', status: e.status || '', dataInicio: inicio, dataFim: fim,
        percentual: num(e.percentual), percentualPrevisto: previsto,
        desvio: previsto === null ? null : num(e.percentual) - previsto,
        atrasoDias, atrasada: atrasoDias > 0, dependeDeId: e.dependeDeId || '', dependeDeNome: e.dependeDeNome || '',
      });
    }
    for (const t of db.tarefas.filter((x) => x.obraId === obra.id && x.prazo)) {
      const atrasoDias = hoje > t.prazo && t.status !== 'concluida' ? diasEntre(t.prazo, hoje) : 0;
      itens.push({
        obraId: obra.id, obraNome: obra.nome, etapaId: t.id, nome: `Tarefa: ${t.titulo}`,
        responsavel: t.responsavel || '', status: t.status || '', dataInicio: '', dataFim: t.prazo,
        percentual: t.status === 'concluida' ? 100 : 0, percentualPrevisto: null, desvio: null,
        atrasoDias, atrasada: atrasoDias > 0, dependeDeId: '', dependeDeNome: '',
      });
    }
  }
  itens.sort((a, b) => String(a.dataInicio || a.dataFim || '9999').localeCompare(String(b.dataInicio || b.dataFim || '9999')));
  const datas = itens.flatMap((i) => [i.dataInicio, i.dataFim]).filter(Boolean).sort();
  return { hoje, inicio: datas[0] || hoje, fim: datas[datas.length - 1] || hoje, itens, atrasadas: itens.filter((i) => i.atrasada).length };
}

/* ---------- Glossário: classificação, saldo bancário e indicadores empresariais ---------- */
const valorAbs = (l) => Math.abs(num(l && l.valor));
const somaLanc = (arr) => round2(arr.reduce((a, l) => a + valorAbs(l), 0));
const refCompetencia = (l) => l.competencia || l.vencimento || l.pagoEm || '';
const ehImposto = (l) => /imposto|tribut|iss\b|inss|fgts|simples nacional|taxa/i.test(String(l.categoria || ''));
const ehCustoDireto = (l) => l.tipo === 'despesa' && !ehImposto(l) && l.natureza !== 'capex'
  && ((!!l.obraId && !/admin|escritório|escritorio|contabil|marketing/i.test(String(l.categoria || ''))) || /material|insumo|mão de obra|mao de obra|empreiteiro|loca|equipamento|ferramenta|frete|combust/i.test(String(l.categoria || '')));
function normalizarLancamento(item) {
  item.natureza = ['opex', 'capex'].includes(item.natureza) ? item.natureza : (item.tipo === 'despesa' ? 'opex' : '');
  item.comportamento = ['fixo', 'variavel'].includes(item.comportamento) ? item.comportamento : '';
  item.recorrente = ['sim', 'nao'].includes(item.recorrente) ? item.recorrente : 'nao';
  return item;
}
/* Parcelamento: cada parcela é um lançamento próprio (valor, vencimento e
 * situação individuais), ligado pelo grupoParcelamentoId. Assim saldo, DRE,
 * fluxo projetado, ciclo de caixa e filtros contam cada parcela uma única
 * vez, na sua data, sem um lançamento "pai" duplicando o total. */
function dataIsoValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(valor || ''))) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}
function somarMesesIso(iso, meses) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  const alvo = new Date(Date.UTC(ano, mes - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimoDia));
  return alvo.toISOString().slice(0, 10);
}
function dividirCentavos(total, quantidade) {
  const centavos = Math.round(Math.abs(num(total)) * 100);
  const base = Math.floor(centavos / quantidade);
  const resto = centavos - base * quantidade;
  return Array.from({ length: quantidade }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}
function validarLancamentoFinanceiro(item) {
  if (!['receita', 'despesa', 'aporte', 'ajuste_saldo'].includes(item.tipo)) return 'Tipo de lançamento inválido.';
  if (!['pendente', 'pago'].includes(item.status)) return 'Situação inválida.';
  if (item.tipo === 'ajuste_saldo' ? round2(num(item.valor)) === 0 : !(Math.abs(num(item.valor)) > 0)) {
    return 'Informe um valor maior que zero.';
  }
  for (const campo of ['competencia', 'vencimento', 'pagoEm']) {
    if (item[campo] && !dataIsoValida(item[campo])) return `Data inválida em ${campo}.`;
  }
  return null;
}
function prepararLancamentoFinanceiro(item) {
  item.valor = item.tipo === 'ajuste_saldo' ? round2(num(item.valor)) : round2(Math.abs(num(item.valor)));
  if (item.status === 'pago' && !item.pagoEm) item.pagoEm = hojeIso();
  if (item.status === 'pendente') item.pagoEm = '';
  normalizarLancamento(item);
  return item;
}
const movimentoLancamento = (l) => (l.tipo === 'ajuste_saldo'
  ? num(l.valor)
  : (['receita', 'aporte'].includes(l.tipo) ? valorAbs(l) : -valorAbs(l)));
function saldoBancarioData() {
  const saldoInicial = round2(db.contasBancarias.reduce((a, c) => a + num(c.saldoInicial), 0));
  const pagos = db.lancamentos.filter((l) => l.status === 'pago');
  const movimentoLancamentos = round2(pagos.reduce((a, l) => a + movimentoLancamento(l), 0));
  // Movimentação do extrato ainda sem lançamento também já está no banco.
  const bancoSemLancamento = round2(db.transacoesBanco.filter((t) => !t.lancamentoId)
    .reduce((a, t) => a + num(t.valor), 0));
  const contas = db.contasBancarias.map((c) => {
    const mov = pagos.filter((l) => l.contaBancariaId === c.id)
      .reduce((a, l) => a + movimentoLancamento(l), 0);
    return { ...c, saldoAtual: round2(num(c.saldoInicial) + mov) };
  });
  const saldoBancario = round2(saldoInicial + movimentoLancamentos + bancoSemLancamento);
  return {
    saldoInicial, movimentoLancamentosPagos: movimentoLancamentos,
    bancoSemLancamento, saldoBancario,
    // Separação de realidade: dinheiro em conta hoje não é o recebido
    // histórico nem o que ainda está a receber.
    dinheiroEmContaHoje: saldoBancario,
    recebidoHistorico: somaLanc(pagos.filter((l) => l.tipo === 'receita')),
    aportesHistorico: somaLanc(pagos.filter((l) => l.tipo === 'aporte')),
    ajusteRealidade: round2(pagos.filter((l) => l.tipo === 'ajuste_saldo')
      .reduce((a, l) => a + num(l.valor), 0)),
    aReceber: somaLanc(db.lancamentos.filter((l) => l.tipo === 'receita' && l.status !== 'pago')),
    aPagar: somaLanc(db.lancamentos.filter((l) => l.tipo === 'despesa' && l.status !== 'pago')),
    notaRealidade: 'Dinheiro em conta hoje é o saldo bancário atual. Recebido historicamente '
      + 'e a receber são valores separados e não representam saldo disponível.',
    contas,
    semContaVinculada: round2(pagos.filter((l) => !l.contaBancariaId)
      .reduce((a, l) => a + movimentoLancamento(l), 0)),
  };
}
function medicaoValores(m) {
  const bruto = Math.abs(num(m.valor));
  const retencao = num(m.retencaoValor) > 0 ? Math.abs(num(m.retencaoValor))
    : round2(bruto * Math.abs(num(m.retencaoPercentual)) / 100);
  const impostos = Math.abs(num(m.impostosValor));
  const descontos = Math.abs(num(m.descontosValor));
  return { valorBruto: round2(bruto), retencaoValor: round2(retencao), impostosValor: round2(impostos),
    descontosValor: round2(descontos), valorLiquido: round2(Math.max(0, bruto - retencao - impostos - descontos)) };
}
function aplicarMedicaoValores(m) { Object.assign(m, medicaoValores(m)); return m; }
function compraLeadTime(c) {
  const lead = dataValida(c.dataPedido) && dataValida(c.dataEntrega) ? diasEntre(c.dataPedido, c.dataEntrega) : null;
  const atraso = dataValida(c.dataPrometida) && dataValida(c.dataEntrega) ? diasEntre(c.dataPrometida, c.dataEntrega) : null;
  return { ...c, leadTimeDias: lead, atrasoEntregaDias: atraso };
}
function desempenhoFornecedores() {
  const grupos = new Map();
  for (const c of db.compras.map(compraLeadTime)) {
    const nome = c.fornecedorNome || (db.fornecedores.find((f) => f.id === c.fornecedorId) || {}).nome || '';
    if (!nome) continue;
    if (!grupos.has(nome)) grupos.set(nome, []);
    grupos.get(nome).push(c);
  }
  return [...grupos.entries()].map(([nome, compras]) => {
    const entregues = compras.filter((c) => c.leadTimeDias !== null);
    const comPromessa = compras.filter((c) => c.atrasoEntregaDias !== null);
    return { nome, compras: compras.length, entregues: entregues.length,
      leadTimeMedioDias: entregues.length ? round1(entregues.reduce((a, c) => a + c.leadTimeDias, 0) / entregues.length) : null,
      atrasoMedioDias: comPromessa.length ? round1(comPromessa.reduce((a, c) => a + c.atrasoEntregaDias, 0) / comPromessa.length) : null,
      entregasNoPrazoPercentual: comPromessa.length ? round2((comPromessa.filter((c) => c.atrasoEntregaDias <= 0).length / comPromessa.length) * 100) : null };
  });
}
function documentoEnriquecido(d) {
  const dias = dataValida(d.validade) ? diasEntre(hojeIso(), d.validade) : null;
  return { ...d, diasParaVencer: dias, vencido: dias !== null && dias < 0, vencendo: dias !== null && dias >= 0 && dias <= 30 };
}
function metasData() {
  const mes = hojeIso().slice(0, 7);
  const meta = [...db.metas].filter((m) => m.mes === mes).sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)))[0] || null;
  const doMes = db.lancamentos.filter((l) => String(l.pagoEm || '').slice(0, 7) === mes && l.status === 'pago');
  const receita = somaLanc(doMes.filter((l) => l.tipo === 'receita'));
  const despesas = somaLanc(doMes.filter((l) => l.tipo === 'despesa'));
  const margem = receita > 0 ? round2(((receita - despesas) / receita) * 100) : null;
  const caixa = saldoBancarioData().saldoBancario;
  const obrasAtivas = db.obras.filter((o) => !/conclu|entregue|cancel|encerr|hist[oó]ric|faturada/i.test(String(o.status || ''))).length;
  const progresso = (atual, alvo) => (atual !== null && num(alvo) > 0 ? Math.min(100, Math.max(0, Math.round((atual / num(alvo)) * 100))) : null);
  return { mes, meta, atual: { receita, margemPercentual: margem, caixa, obrasAtivas },
    progresso: meta ? { receita: progresso(receita, meta.receitaMeta), margem: progresso(margem, meta.margemMeta),
      caixa: progresso(caixa, meta.caixaMeta), obras: progresso(obrasAtivas, meta.obrasMeta) } : null };
}

function faturamentoData() {
  if (!empresaAtual() || empresaAtual().id !== 'empresa-j4') {
    const notas = db.documentos.filter((d) => d.tipo === 'nota_fiscal' && d.faturamentoFormal);
    const saldo = saldoBancarioData();
    return {
      totalFormal: round2(notas.reduce((a, d) => a + Math.abs(Number(d.valor) || 0), 0)),
      notasQuantidade: notas.length,
      entradasIndiretas: 0,
      receitaObraSemNotaConfirmada: 0,
      aportes: round2(db.lancamentos.filter((l) => l.tipo === 'aporte').reduce((a, l) => a + valorAbs(l), 0)),
      dinheiroEmContaHoje: saldo.dinheiroEmContaHoje,
      recebidoHistorico: saldo.recebidoHistorico,
      aReceber: saldo.aReceber,
      nota: 'Faturamento formal considera notas fiscais registradas. Saldo em conta, recebido histórico e a receber são valores separados.',
    };
  }
  const notas = db.documentos.filter((d) => d.tipo === 'nota_fiscal' && d.faturamentoFormal);
  const totalFormal = round2(notas.reduce((a, d) => a + Math.abs(Number(d.valor) || 0), 0));
  const notasPerdizes = notas.filter((d) => String(d.clienteNome || '').includes('Perdizes'));
  const recebidoPerdizes = round2(db.lancamentos
    .filter((l) => String(l.seedId || '').startsWith('lancamento-nota-perdizes-') && l.status === 'pago')
    .reduce((a, l) => a + valorAbs(l), 0));
  const cooperpac = notas.filter((d) => String(d.clienteNome || '').toUpperCase().includes('COOPERPAC'));
  const indiretas = db.lancamentos.filter((l) => l.categoria === 'Obra indireta / a identificar');
  const semNotaConfirmadas = db.lancamentos.filter((l) => l.categoria === 'Receita de obra sem nota — confirmada pelo dono');
  const somaSemNota = (trecho) => round2(semNotaConfirmadas
    .filter((l) => String(l.descricao || '').toLowerCase().includes(trecho))
    .reduce((a, l) => a + valorAbs(l), 0));
  const aportes = db.lancamentos.filter((l) => l.tipo === 'aporte');
  return {
    totalFormal,
    notasQuantidade: notas.length,
    perdizes: { faturado: round2(notasPerdizes.reduce((a, d) => a + Math.abs(Number(d.valor) || 0), 0)),
      recebido: recebidoPerdizes, recebidoHistorico: recebidoPerdizes, orcamento: 20000,
      // Só a impermeabilização foi concluída (R$ 2.770,00 + R$ 2.745,00).
      // Nas outras atividades falta a outra metade no mesmo valor da NF:
      // R$ 5.949,00 + R$ 3.137,50 = R$ 9.086,50 ao concluir.
      aReceber: round2(db.lancamentos
        .filter((l) => String(l.seedId || '').startsWith('lancamento-a-receber-spotlight-') && l.status !== 'pago')
        .reduce((a, l) => a + valorAbs(l), 0)),
      saldoAReceberAoConcluir: 9086.50,
      atividades: [
        { nome: 'Impermeabilização/recuperação de piso externo', status: 'concluída',
          recebido: 5515, faltaReceber: 0 },
        { nome: 'Tratamento de umidade/mofo e repintura', status: 'em andamento — a concluir',
          recebido: 5949, faltaReceber: 5949 },
        { nome: 'Recuperação de paredes da garagem/drenagem', status: 'em andamento — a concluir',
          recebido: 3137.50, faltaReceber: 3137.50 },
      ],
      outraMetade: { descricao: 'A receber do Spotlight ao concluir as atividades restantes/depósito',
        valor: 9086.50, aConfirmar: false, condicionadoAConclusao: true } },
    cooperpac: { faturado: round2(cooperpac.reduce((a, d) => a + Math.abs(Number(d.valor) || 0), 0)),
      recebimento: 'a confirmar' },
    entradasIndiretas: round2(indiretas.reduce((a, l) => a + valorAbs(l), 0)),
    receitaObraSemNotaConfirmada: round2(semNotaConfirmadas.reduce((a, l) => a + valorAbs(l), 0)),
    receitaSemNotaCalimerio: somaSemNota('calimerio'),
    receitaSemNotaMr: somaSemNota('mr constru'),
    aportes: round2(aportes.reduce((a, l) => a + valorAbs(l), 0)),
    dinheiroEmContaHoje: saldoBancarioData().dinheiroEmContaHoje,
    recebidoHistorico: saldoBancarioData().recebidoHistorico,
    aReceber: saldoBancarioData().aReceber,
    nota: 'Faturamento formal histórico = notas fiscais emitidas. Receita de obra sem nota confirmada pelo dono (Calimerio/Marielle e parceria Co-Branding/MR Construções) é separada e não entra no faturamento formal; o restante sem identificação segue como obra indireta/a identificar. Nada disso é dinheiro em conta hoje: o saldo atual está separado acima.',
  };
}
function podeVerDocumentoRestrito(user) {
  return !!user && (user.cargo === 'dono' || can(user, 'financeiro', 'edit'));
}
function empresaIndicadores() {
  const hoje = hojeIso();
  const inicio90 = new Date(`${hoje}T00:00:00Z`); inicio90.setUTCDate(inicio90.getUTCDate() - 90);
  const inicio90Iso = inicio90.toISOString().slice(0, 10);
  const ultimos90 = db.lancamentos.filter((l) => { const r = refCompetencia(l); return r > inicio90Iso && r <= hoje; });
  const receitas90 = somaLanc(ultimos90.filter((l) => l.tipo === 'receita'));
  const fixos90 = somaLanc(ultimos90.filter((l) => l.tipo === 'despesa' && l.natureza !== 'capex' && (l.comportamento === 'fixo' || l.recorrente === 'sim')));
  const variaveis90 = somaLanc(ultimos90.filter((l) => l.tipo === 'despesa' && l.natureza !== 'capex' && l.comportamento === 'variavel'));
  const custoFixoMensal = round2(fixos90 / 3);
  const razaoVariavel = receitas90 > 0 && variaveis90 > 0 ? variaveis90 / receitas90 : null;
  const breakEvenMensal = custoFixoMensal > 0 && razaoVariavel !== null && razaoVariavel < 1
    ? round2(custoFixoMensal / (1 - razaoVariavel)) : null;
  const pagos90 = db.lancamentos.filter((l) => l.status === 'pago' && dataValida(l.pagoEm) && l.pagoEm > inicio90Iso && l.pagoEm <= hoje);
  const entradas90 = somaLanc(pagos90.filter((l) => l.tipo === 'receita'));
  const saidas90 = somaLanc(pagos90.filter((l) => l.tipo === 'despesa'));
  const burnRateMensal = pagos90.length ? round2(Math.max(0, (saidas90 - entradas90) / 3)) : null;
  const saldo = saldoBancarioData();
  const runwayMeses = burnRateMensal === null ? null
    : burnRateMensal <= 0 ? null : round1(Math.max(0, saldo.saldoBancario) / burnRateMensal);
  const aprovadas = db.propostas.filter((p) => p.status === 'aprovada' && num(p.valor) > 0);
  const obrasComValor = db.obras.filter((o) => num(o.orcamento) > 0);
  const clientesMap = new Map();
  const clienteDe = (id, nome) => {
    const chave = id || String(nome || '').trim().toLowerCase();
    if (!chave) return null;
    if (!clientesMap.has(chave)) clientesMap.set(chave, { clienteId: id || '', clienteNome: nome || 'Cliente', receitaRecebida: 0, despesasObras: 0, propostasAprovadas: 0, valorAprovado: 0 });
    return clientesMap.get(chave);
  };
  for (const c of db.clientes) clienteDe(c.id, c.nome);
  for (const p of aprovadas) { const c = clienteDe(p.clienteId, p.clienteNome); if (c) { c.propostasAprovadas += 1; c.valorAprovado += num(p.valor); } }
  for (const l of db.lancamentos.filter((x) => x.status === 'pago')) {
    const obra = db.obras.find((o) => o.id === l.obraId);
    const c = clienteDe(l.clienteId || (obra && obra.clienteId), obra && obra.clienteNome);
    if (!c) continue;
    if (l.tipo === 'receita') c.receitaRecebida += valorAbs(l);
    else if (l.obraId) c.despesasObras += valorAbs(l);
  }
  const porCliente = [...clientesMap.values()].map((c) => ({ ...c,
    receitaRecebida: round2(c.receitaRecebida), despesasObras: round2(c.despesasObras),
    margemAcumulada: round2(c.receitaRecebida - c.despesasObras),
    margemPercentual: c.receitaRecebida > 0 ? round2(((c.receitaRecebida - c.despesasObras) / c.receitaRecebida) * 100) : null,
    valorAprovado: round2(c.valorAprovado) }))
    .filter((c) => c.receitaRecebida || c.valorAprovado || c.despesasObras)
    .sort((a, b) => b.receitaRecebida - a.receitaRecebida);
  const npsItens = db.assistencias.filter((a) => a.nps !== '' && a.nps !== null && a.nps !== undefined && num(a.nps) >= 0 && num(a.nps) <= 10);
  const desligados12 = db.rh.filter((x) => dataValida(x.desligamento) && diasEntre(x.desligamento, hoje) >= 0 && diasEntre(x.desligamento, hoje) <= 365);
  const ativosRh = db.rh.filter((x) => !x.desligamento && !/deslig|inativ/i.test(String(x.status || ''))).length;
  const baseRh = ativosRh + desligados12.length;
  return {
    saldoBancario: saldo,
    faturamento: faturamentoData(),
    breakEven: { mensal: breakEvenMensal, custoFixoMensal, razaoVariavelPercentual: razaoVariavel === null ? null : round2(razaoVariavel * 100),
      semBase: breakEvenMensal === null, base: 'Últimos 90 dias: custos fixos/recorrentes e razão de custos variáveis sobre receitas (competência).' },
    burnRateMensal, runwayMeses, runwaySemQueima: burnRateMensal === 0,
    ticketMedioPropostasAprovadas: aprovadas.length ? round2(aprovadas.reduce((a, p) => a + num(p.valor), 0) / aprovadas.length) : null,
    ticketMedioObras: obrasComValor.length ? round2(obrasComValor.reduce((a, o) => a + num(o.orcamento), 0) / obrasComValor.length) : null,
    porCliente, metas: metasData(),
    posvenda: { abertas: db.assistencias.filter((a) => a.status !== 'concluida').length,
      vencidas: db.assistencias.filter((a) => a.status !== 'concluida' && dataValida(a.prazo) && a.prazo < hoje).length,
      npsMedio: npsItens.length ? round1(npsItens.reduce((a, x) => a + num(x.nps), 0) / npsItens.length) : null,
      npsRespostas: npsItens.length },
    rh: { ativos: ativosRh, desligados12Meses: desligados12.length,
      turnover12MesesPercentual: baseRh > 0 && desligados12.length ? round2((desligados12.length / baseRh) * 100) : (baseRh > 0 ? 0 : null) },
  };
}
function dreData(inicio, fim, obraId) {
  const lanc = db.lancamentos.filter((l) => {
    const ref = refCompetencia(l);
    if (inicio && ref < inicio) return false;
    if (fim && ref > fim) return false;
    if (obraId && l.obraId !== obraId) return false;
    return true;
  });
  const grupo = (arr) => {
    const porCategoria = {};
    for (const l of arr) {
      const cat = l.categoria || 'Sem categoria';
      porCategoria[cat] = (porCategoria[cat] || 0) + valorAbs(l);
    }
    return Object.entries(porCategoria).map(([categoria, valor]) => ({ categoria, valor: round2(valor) })).sort((a, b) => b.valor - a.valor);
  };
  const receitasArr = lanc.filter((l) => l.tipo === 'receita');
  const despesasArr = lanc.filter((l) => l.tipo === 'despesa');
  const impostosArr = despesasArr.filter(ehImposto);
  const custoDiretoArr = despesasArr.filter(ehCustoDireto);
  const capexArr = despesasArr.filter((l) => l.natureza === 'capex' && !ehImposto(l));
  const operacionaisArr = despesasArr.filter((l) => !ehImposto(l) && !ehCustoDireto(l) && l.natureza !== 'capex');
  const totalReceitas = somaLanc(receitasArr);
  const impostos = somaLanc(impostosArr);
  const custoDireto = somaLanc(custoDiretoArr);
  const despesasOperacionais = somaLanc(operacionaisArr);
  const capex = somaLanc(capexArr);
  const totalDespesas = somaLanc(despesasArr);
  const lucroBruto = round2(totalReceitas - impostos - custoDireto);
  const resultadoOperacional = round2(lucroBruto - despesasOperacionais);
  const resultado = round2(totalReceitas - totalDespesas);
  const centros = {};
  for (const l of lanc) {
    const cc = l.centroCusto || (l.obraId ? ((db.obras.find((o) => o.id === l.obraId) || {}).nome || 'Obra') : 'Empresa');
    centros[cc] = centros[cc] || { centroCusto: cc, receitas: 0, despesas: 0 };
    if (l.tipo === 'receita') centros[cc].receitas += valorAbs(l); else if (l.tipo === 'despesa') centros[cc].despesas += valorAbs(l);
  }
  const pagos = lanc.filter((l) => l.status === 'pago');
  const abertos = lanc.filter((l) => l.status !== 'pago');
  return {
    nome: 'DRE simplificado (por competência)',
    nota: 'Não é DRE contábil formal: usa lançamentos do sistema, competência quando houver e classificação OPEX/CAPEX/categoria. Resultado histórico não é dinheiro em conta hoje.',
    inicio: inicio || '', fim: fim || '', obraId: obraId || '',
    receitas: grupo(receitasArr), despesas: grupo(despesasArr),
    receitaBruta: totalReceitas, totalReceitas, impostos, custoDireto,
    lucroBruto, margemBrutaPercentual: totalReceitas > 0 ? round2((lucroBruto / totalReceitas) * 100) : null,
    despesasOperacionais, capex, resultadoOperacional, totalDespesas, resultado,
    margemLiquidaPercentual: totalReceitas > 0 ? round2((resultado / totalReceitas) * 100) : null,
    margemPercentual: totalReceitas > 0 ? round2((resultado / totalReceitas) * 100) : null,
    realizado: { receitas: somaLanc(pagos.filter((l) => l.tipo === 'receita')),
      despesas: somaLanc(pagos.filter((l) => l.tipo === 'despesa')) },
    previstoAberto: { receitas: somaLanc(abertos.filter((l) => l.tipo === 'receita')),
      despesas: somaLanc(abertos.filter((l) => l.tipo === 'despesa')) },
    centrosCusto: Object.values(centros).map((c) => ({ ...c, receitas: round2(c.receitas), despesas: round2(c.despesas), resultado: round2(c.receitas - c.despesas) })),
  };
}
function fluxoProjetado() {
  const meses = [];
  let acumulado = saldoBancarioData().saldoBancario;
  const mesAtual = hojeIso().slice(0, 7);
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i);
    const chave = d.toISOString().slice(0, 7);
    const pend = db.lancamentos.filter((l) => {
      if (l.status === 'pago') return false;
      const vencMes = String(l.vencimento || '').slice(0, 7);
      // Vencidos e sem vencimento entram já no primeiro mês: não somem do forecast.
      if (i === 0) return !vencMes || vencMes <= mesAtual;
      return vencMes === chave;
    });
    const entradas = somaLanc(pend.filter((l) => l.tipo === 'receita'));
    const saidas = somaLanc(pend.filter((l) => l.tipo === 'despesa'));
    const vencidos = i === 0 ? pend.filter((l) => !l.vencimento || l.vencimento < hojeIso()) : [];
    acumulado = round2(acumulado + entradas - saidas);
    meses.push({ mes: chave, entradas, saidas, saldoProjetado: acumulado,
      vencidosEntradas: somaLanc(vencidos.filter((l) => l.tipo === 'receita')),
      vencidosSaidas: somaLanc(vencidos.filter((l) => l.tipo === 'despesa')) });
  }
  return meses;
}
/* ---------- Ciclo de conversão de caixa ----------
 * Mostra por quantos dias a J4 financia a operação: paga material/equipe
 * antes de receber do cliente/medição. Sem inventar precisão:
 * - PMR/PMP usam média ponderada por valor dos lançamentos pagos
 *   (competência, ou vencimento quando não há competência, até pagoEm).
 *   Com menos de 3 pagos, o prazo exibido é estimativa das contas em aberto.
 * - Estoque só entra no ciclo quando todos os itens com saldo têm custo
 *   unitário e há despesas de material pagas nos últimos 90 dias para
 *   estimar o giro. Sem custo, aparece como "sem valor cadastrado".
 */
const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
  && !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime());
const round1 = (v) => Math.round(num(v) * 10) / 10;
function mediaPonderadaDias(itens) {
  const validos = itens.filter((i) => i.dias !== null && i.dias !== undefined && Math.abs(num(i.valor)) > 0);
  const valor = validos.reduce((a, i) => a + Math.abs(num(i.valor)), 0);
  return {
    dias: valor > 0 ? round1(validos.reduce((a, i) => a + i.dias * Math.abs(num(i.valor)), 0) / valor) : null,
    quantidade: validos.length,
    valor: round2(valor),
  };
}
function prazoLancamentos(lancamentos, tipo, hoje) {
  const doTipo = lancamentos.filter((l) => l.tipo === tipo);
  const historico = mediaPonderadaDias(doTipo
    .filter((l) => l.status === 'pago' && dataValida(l.pagoEm) && (dataValida(l.competencia) || dataValida(l.vencimento)))
    .map((l) => ({ valor: l.valor, dias: diasEntre(dataValida(l.competencia) ? l.competencia : l.vencimento, l.pagoEm) })));
  const abertos = doTipo.filter((l) => l.status !== 'pago');
  const estimativaAberto = mediaPonderadaDias(abertos.map((l) => {
    let dias = null;
    if (dataValida(l.competencia)) {
      const fim = dataValida(l.vencimento) && l.vencimento > hoje ? l.vencimento : hoje;
      dias = Math.max(0, diasEntre(l.competencia, fim));
    } else if (dataValida(l.vencimento)) {
      dias = Math.max(0, diasEntre(hoje, l.vencimento));
    }
    return { valor: l.valor, dias };
  }));
  let dias = null; let fonte = 'sem_dados';
  if (historico.quantidade >= 3) { dias = historico.dias; fonte = 'historico'; }
  else if (estimativaAberto.dias !== null) { dias = estimativaAberto.dias; fonte = 'estimativa_aberto'; }
  else if (historico.dias !== null) { dias = historico.dias; fonte = 'historico_pequeno'; }
  return {
    dias, fonte,
    historicoDias: historico.dias, historicoQuantidade: historico.quantidade, historicoValor: historico.valor,
    estimativaAbertoDias: estimativaAberto.dias,
    abertoQuantidade: abertos.length,
    abertoValor: round2(abertos.reduce((a, l) => a + Math.abs(num(l.valor)), 0)),
  };
}
function cicloCaixaData(user) {
  const hoje = hojeIso();
  const obras = visibleObras(user);
  const obraIds = new Set(obras.map((o) => o.id));
  const lancamentos = isRestricted(user)
    ? db.lancamentos.filter((l) => l.obraId && obraIds.has(l.obraId))
    : db.lancamentos;
  const medicoes = isRestricted(user)
    ? db.medicoes.filter((m) => m.obraId && obraIds.has(m.obraId))
    : db.medicoes;
  const estoqueItens = isRestricted(user)
    ? db.estoque.filter((i) => i.obraId && obraIds.has(i.obraId))
    : db.estoque;
  // Medição aprovada normalmente já vira lançamento; se alguma aprovada ainda
  // não tiver lançamento, ela conta como a receber (sem duplicar).
  const medicoesAReceber = medicoes.filter((m) => m.status === 'aprovada' && !m.lancamentoId && medicaoValores(m).valorLiquido > 0);
  const medicoesPendentes = medicoes.filter((m) => m.status === 'pendente' && medicaoValores(m).valorLiquido > 0);

  const valorEstoqueItem = (i) => (num(i.quantidade) > 0 && num(i.custoUnitario) > 0
    ? num(i.quantidade) * num(i.custoUnitario) : 0);
  const estoqueComSaldo = estoqueItens.filter((i) => num(i.quantidade) > 0);
  const estoqueComCusto = estoqueComSaldo.filter((i) => num(i.custoUnitario) > 0);
  const estoqueValor = round2(estoqueItens.reduce((a, i) => a + valorEstoqueItem(i), 0));
  const inicio90 = new Date(`${hoje}T00:00:00Z`); inicio90.setUTCDate(inicio90.getUTCDate() - 90);
  const inicio90Iso = inicio90.toISOString().slice(0, 10);
  const consumoMaterial90 = lancamentos
    .filter((l) => l.tipo === 'despesa' && l.status === 'pago' && dataValida(l.pagoEm)
      && l.pagoEm >= inicio90Iso && l.pagoEm <= hoje
      && /material|insumo|estoque|compra/i.test(String(l.categoria || '')))
    .reduce((a, l) => a + Math.abs(num(l.valor)), 0);
  const estoquePrazoDias = estoqueValor > 0 && consumoMaterial90 > 0
    ? round1(estoqueValor / (consumoMaterial90 / 90)) : null;
  const estoqueCompleto = estoqueComSaldo.length > 0 && estoqueComCusto.length === estoqueComSaldo.length;
  const incluiEstoque = estoqueCompleto && estoquePrazoDias !== null;
  const estoque = {
    valor: estoqueValor,
    prazoDias: incluiEstoque ? estoquePrazoDias : null,
    prazoEstimadoParcialDias: !incluiEstoque ? estoquePrazoDias : null,
    incluiNoCiclo: incluiEstoque,
    itensComSaldo: estoqueComSaldo.length,
    itensComCusto: estoqueComCusto.length,
    itensSemCusto: estoqueComSaldo.length - estoqueComCusto.length,
    semValorCadastrado: estoqueComSaldo.length > 0 && estoqueComCusto.length === 0,
    consumoMaterial90Dias: round2(consumoMaterial90),
  };

  const pmr = prazoLancamentos(lancamentos, 'receita', hoje);
  const pmp = prazoLancamentos(lancamentos, 'despesa', hoje);
  const cicloDias = pmr.dias !== null && pmp.dias !== null
    ? round1((incluiEstoque ? estoquePrazoDias : 0) + pmr.dias - pmp.dias) : null;

  const aReceberLancamentos = lancamentos
    .filter((l) => l.tipo === 'receita' && l.status !== 'pago')
    .reduce((a, l) => a + Math.abs(num(l.valor)), 0);
  const aReceberMedicoes = medicoesAReceber.reduce((a, m) => a + medicaoValores(m).valorLiquido, 0);
  const aPagar = lancamentos
    .filter((l) => l.tipo === 'despesa' && l.status !== 'pago')
    .reduce((a, l) => a + Math.abs(num(l.valor)), 0);
  const capitalPreso = round2(aReceberLancamentos + aReceberMedicoes + estoqueValor - aPagar);

  const saldoContaHoje = isRestricted(user) ? null : saldoBancarioData().dinheiroEmContaHoje;
  const buracoPeriodo = (lanc, meds, dias, saldoInicialPeriodo = 0) => {
    const limite = new Date(`${hoje}T00:00:00Z`); limite.setUTCDate(limite.getUTCDate() + dias);
    const limiteIso = limite.toISOString().slice(0, 10);
    const venceAte = (data) => !dataValida(data) || data <= limiteIso; // inclui vencidos e sem vencimento
    const receber = lanc.filter((l) => l.tipo === 'receita' && l.status !== 'pago' && venceAte(l.vencimento))
      .reduce((a, l) => a + Math.abs(num(l.valor)), 0)
      + meds.filter((m) => venceAte(m.data)).reduce((a, m) => a + medicaoValores(m).valorLiquido, 0);
    const pagar = lanc.filter((l) => l.tipo === 'despesa' && l.status !== 'pago' && venceAte(l.vencimento))
      .reduce((a, l) => a + Math.abs(num(l.valor)), 0);
    // O buraco considera o dinheiro que já está em conta hoje: com saldo
    // zerado, qualquer saída sem entrada correspondente é falta de caixa.
    const buraco = round2(pagar - receber - num(saldoInicialPeriodo));
    return {
      dias, aReceber: round2(receber), aPagar: round2(pagar),
      saldoContaHoje: round2(num(saldoInicialPeriodo)),
      buraco, faltaCaixa: buraco > 0,
    };
  };
  const buracos = [30, 60, 90].map((d) => buracoPeriodo(lancamentos, medicoesAReceber, d, saldoContaHoje || 0));

  const grupos = new Map();
  const grupoDe = (obraId) => {
    const chave = obraId || '';
    if (!grupos.has(chave)) {
      const obra = obras.find((o) => o.id === chave);
      grupos.set(chave, {
        obraId: chave, obraNome: obra ? obra.nome : 'Empresa',
        lancamentos: [], medicoes: [], estoqueValor: 0,
      });
    }
    return grupos.get(chave);
  };
  for (const o of obras) grupoDe(o.id);
  if (!isRestricted(user)) grupoDe('');
  for (const l of lancamentos) grupoDe(l.obraId || '').lancamentos.push(l);
  for (const m of medicoesAReceber) grupoDe(m.obraId || '').medicoes.push(m);
  for (const i of estoqueItens) grupoDe(i.obraId || '').estoqueValor += valorEstoqueItem(i);
  const porObra = [...grupos.values()].map((g) => {
    const rec = g.lancamentos.filter((l) => l.tipo === 'receita' && l.status !== 'pago')
      .reduce((a, l) => a + Math.abs(num(l.valor)), 0)
      + g.medicoes.reduce((a, m) => a + medicaoValores(m).valorLiquido, 0);
    const pag = g.lancamentos.filter((l) => l.tipo === 'despesa' && l.status !== 'pago')
      .reduce((a, l) => a + Math.abs(num(l.valor)), 0);
    const pmrObra = prazoLancamentos(g.lancamentos, 'receita', hoje);
    return {
      obraId: g.obraId, obraNome: g.obraNome,
      aReceber: round2(rec), aPagar: round2(pag), estoqueValor: round2(g.estoqueValor),
      capitalPreso: round2(rec + g.estoqueValor - pag),
      prazoRecebimentoDias: pmrObra.dias, prazoRecebimentoFonte: pmrObra.fonte,
      buracos: [30, 60, 90].map((d) => buracoPeriodo(g.lancamentos, g.medicoes, d)),
    };
  }).sort((a, b) => b.capitalPreso - a.capitalPreso || b.buracos[2].buraco - a.buracos[2].buraco);

  // Tendência: ciclo (sem estoque) dos pagos nos últimos 90 dias × 90 anteriores.
  const cicloJanela = (inicio, fim) => {
    const naJanela = lancamentos.filter((l) => l.status === 'pago' && dataValida(l.pagoEm)
      && l.pagoEm > inicio && l.pagoEm <= fim);
    const rec = mediaPonderadaDias(naJanela.filter((l) => l.tipo === 'receita'
      && (dataValida(l.competencia) || dataValida(l.vencimento)))
      .map((l) => ({ valor: l.valor, dias: diasEntre(dataValida(l.competencia) ? l.competencia : l.vencimento, l.pagoEm) })));
    const pag = mediaPonderadaDias(naJanela.filter((l) => l.tipo === 'despesa'
      && (dataValida(l.competencia) || dataValida(l.vencimento)))
      .map((l) => ({ valor: l.valor, dias: diasEntre(dataValida(l.competencia) ? l.competencia : l.vencimento, l.pagoEm) })));
    return rec.quantidade >= 2 && pag.quantidade >= 2 ? round1(rec.dias - pag.dias) : null;
  };
  const inicio180 = new Date(`${hoje}T00:00:00Z`); inicio180.setUTCDate(inicio180.getUTCDate() - 180);
  const cicloRecente = cicloJanela(inicio90Iso, hoje);
  const cicloAnterior = cicloJanela(inicio180.toISOString().slice(0, 10), inicio90Iso);
  const tendencia = cicloRecente !== null && cicloAnterior !== null
    ? { cicloRecenteDias: cicloRecente, cicloAnteriorDias: cicloAnterior, variacaoDias: round1(cicloRecente - cicloAnterior) }
    : null;

  const vencidasReceber = lancamentos.filter((l) => l.tipo === 'receita' && l.status !== 'pago' && dataValida(l.vencimento) && l.vencimento < hoje);
  const vencidasPagar = lancamentos.filter((l) => l.tipo === 'despesa' && l.status !== 'pago' && dataValida(l.vencimento) && l.vencimento < hoje);
  const alertas = [];
  if (cicloDias !== null && cicloDias >= 60) alertas.push({ tipo: 'ciclo_longo', mensagem: `Ciclo de caixa longo: ${cicloDias} dias com dinheiro preso na operação.` });
  else if (cicloDias !== null && cicloDias >= 45) alertas.push({ tipo: 'ciclo_longo', mensagem: `Ciclo de caixa de ${cicloDias} dias — vale encurtar recebimento ou alongar pagamento.` });
  if (tendencia && tendencia.variacaoDias >= 7) alertas.push({ tipo: 'ciclo_crescente', mensagem: `O ciclo cresceu ${tendencia.variacaoDias} dias nos últimos 90 dias (de ${tendencia.cicloAnteriorDias} para ${tendencia.cicloRecenteDias}).` });
  if (saldoContaHoje !== null && saldoContaHoje <= 0) alertas.push({ tipo: 'saldo_zero', mensagem: `Dinheiro em conta hoje: ${saldoContaHoje.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Recebido histórico não é saldo disponível.` });
  if (buracos[0].faltaCaixa) alertas.push({ tipo: 'buraco_30', mensagem: `Nos próximos 30 dias faltam ${buracos[0].buraco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} considerando o saldo em conta de hoje (inclui contas vencidas).` });
  if (vencidasReceber.length) alertas.push({ tipo: 'receber_vencido', mensagem: `${vencidasReceber.length} conta(s) a receber vencida(s), somando ${vencidasReceber.reduce((a, l) => a + Math.abs(num(l.valor)), 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` });
  if (vencidasPagar.length) alertas.push({ tipo: 'pagar_vencido', mensagem: `${vencidasPagar.length} conta(s) a pagar vencida(s), somando ${vencidasPagar.reduce((a, l) => a + Math.abs(num(l.valor)), 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` });
  const capitalPositivoTotal = porObra.filter((o) => o.capitalPreso > 0).reduce((a, o) => a + o.capitalPreso, 0);
  const maiorObra = porObra[0];
  if (maiorObra && maiorObra.capitalPreso > 0
    && (maiorObra.capitalPreso >= 50000 || (capitalPositivoTotal > 0 && maiorObra.capitalPreso / capitalPositivoTotal >= 0.5))) {
    alertas.push({ tipo: 'obra_capital_preso', mensagem: `${maiorObra.obraNome} concentra o maior capital preso: ${maiorObra.capitalPreso.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` });
  }
  if (estoque.semValorCadastrado) alertas.push({ tipo: 'estoque_sem_valor', mensagem: 'Estoque sem custo unitário cadastrado: ele não entrou no ciclo. Cadastre o custo no Estoque para incluir.' });
  else if (estoque.itensSemCusto > 0) alertas.push({ tipo: 'estoque_parcial', mensagem: `${estoque.itensSemCusto} item(ns) de estoque sem custo unitário: o prazo de estoque ficou fora do ciclo.` });
  if (pmr.fonte !== 'historico' || pmp.fonte !== 'historico') {
    alertas.push({ tipo: 'sem_historico', mensagem: 'Ainda falta histórico de contas pagas/recebidas: parte dos prazos é estimativa das contas em aberto.' });
  }

  return {
    hoje, pmr, pmp, estoque, cicloDias, incluiEstoque,
    saldoContaHoje,
    dinheiroEmContaHoje: saldoContaHoje,
    capitalPreso,
    componentes: {
      aReceber: round2(aReceberLancamentos + aReceberMedicoes),
      aReceberLancamentos: round2(aReceberLancamentos),
      aReceberMedicoes: round2(aReceberMedicoes),
      estoqueValor, aPagar: round2(aPagar),
    },
    medicoesPendentes: {
      quantidade: medicoesPendentes.length,
      valor: round2(medicoesPendentes.reduce((a, m) => a + medicaoValores(m).valorLiquido, 0)),
    },
    buracos, porObra, tendencia, alertas,
    contasVencidas: {
      receber: { quantidade: vencidasReceber.length, valor: round2(vencidasReceber.reduce((a, l) => a + Math.abs(num(l.valor)), 0)) },
      pagar: { quantidade: vencidasPagar.length, valor: round2(vencidasPagar.reduce((a, l) => a + Math.abs(num(l.valor)), 0)) },
    },
  };
}
function indicadoresData(user) {
  const obras = visibleObras(user); const hoje = hojeIso();
  const porObra = obras.map((o) => {
    const ls = db.lancamentos.filter((l) => l.obraId === o.id);
    const receitas = somaLanc(ls.filter((l) => l.tipo === 'receita'));
    const despesas = somaLanc(ls.filter((l) => l.tipo === 'despesa'));
    const receitasPagas = somaLanc(ls.filter((l) => l.tipo === 'receita' && l.status === 'pago'));
    const despesasPagas = somaLanc(ls.filter((l) => l.tipo === 'despesa' && l.status === 'pago'));
    const custoDireto = somaLanc(ls.filter(ehCustoDireto));
    const custoDiretoPago = somaLanc(ls.filter((l) => ehCustoDireto(l) && l.status === 'pago'));
    const impostos = somaLanc(ls.filter((l) => l.tipo === 'despesa' && ehImposto(l)));
    const resultado = round2(receitas - despesas);
    const resultadoRealizado = round2(receitasPagas - despesasPagas);
    const margem = (rec, custo) => (rec > 0 ? round2(((rec - custo) / rec) * 100) : null);
    return {
      obraId: o.id, obraNome: o.nome, obraStatus: o.status || '', progresso: obraProgresso(o), orcamento: num(o.orcamento), areaM2: num(o.areaM2),
      receitas, despesas, resultado, receitasPagas, despesasPagas, resultadoRealizado,
      receitasAbertas: round2(receitas - receitasPagas), despesasAbertas: round2(despesas - despesasPagas),
      custoDireto, custoDiretoPago, impostos,
      margemBrutaPercentual: margem(receitas, custoDireto + impostos),
      margemBrutaRealizadaPercentual: margem(receitasPagas, custoDiretoPago),
      margemLiquidaPercentual: margem(receitas, despesas),
      margemLiquidaRealizadaPercentual: margem(receitasPagas, despesasPagas),
      margemPercentual: margem(receitasPagas, despesasPagas),
      custoM2: num(o.areaM2) > 0 ? round2(despesasPagas / num(o.areaM2)) : null,
      custoM2Previsto: num(o.areaM2) > 0 ? round2(despesas / num(o.areaM2)) : null,
    };
  });
  const ganhas = db.propostas.filter((p) => p.status === 'aprovada');
  const perdidas = db.propostas.filter((p) => p.status === 'recusada');
  const cron = cronogramaData(user);
  const atrasadas = cron.itens.filter((i) => i.atrasada);
  const vencidas = db.lancamentos.filter((l) => l.status !== 'pago' && l.vencimento && l.vencimento < hoje);
  return {
    porObra,
    propostas: {
      ganhas: ganhas.length, perdidas: perdidas.length,
      pendentes: db.propostas.filter((p) => p.status === 'pendente').length,
      valorGanho: round2(ganhas.reduce((a, p) => a + num(p.valor), 0)),
      valorPerdido: round2(perdidas.reduce((a, p) => a + num(p.valor), 0)),
      taxaConversaoPercentual: (ganhas.length + perdidas.length) > 0 ? round2((ganhas.length / (ganhas.length + perdidas.length)) * 100) : null,
    },
    cronograma: {
      etapasAtrasadas: atrasadas.length,
      atrasoMedioDias: atrasadas.length ? round2(atrasadas.reduce((a, i) => a + i.atrasoDias, 0) / atrasadas.length) : 0,
    },
    cicloCaixa: cicloCaixaData(user),
    faturamento: faturamentoData(),
    empresa: empresaIndicadores(),
    fornecedoresDesempenho: desempenhoFornecedores(),
    estoqueCritico: filterByObra(user, db.estoque).filter((i) => num(i.quantidade) <= num(i.estoqueMinimo)).length,
    contasVencidas: { quantidade: vencidas.length, valor: round2(vencidas.reduce((a, l) => a + Math.abs(l.valor), 0)) },
    crm: {
      oportunidadesAbertas: db.oportunidades.filter((o) => !['ganha', 'perdida'].includes(o.etapaFunil)).length,
      valorFunil: round2(db.oportunidades.filter((o) => !['ganha', 'perdida'].includes(o.etapaFunil)).reduce((a, o) => a + num(o.valor), 0)),
      followUpsVencidos: db.oportunidades.filter((o) => o.proximoFollowUp && o.proximoFollowUp < hoje && !['ganha', 'perdida'].includes(o.etapaFunil)).length,
    },
    contratosVencendo: db.contratos.filter((c) => c.dataFim && diasEntre(hoje, c.dataFim) >= 0 && diasEntre(hoje, c.dataFim) <= 30).length,
    pendenciasAbertas: filterByObra(user, db.pendencias).filter((p) => p.status !== 'concluida').length,
  };
}
function curvaAbc(obraId) {
  const itens = db.orcamento.filter((i) => !obraId || i.obraId === obraId)
    .map((i) => ({ id: i.id, obraId: i.obraId, categoria: i.categoria, descricao: i.descricao || i.categoria, valor: orcamentoValor(i) }))
    .sort((a, b) => b.valor - a.valor);
  const total = itens.reduce((a, i) => a + i.valor, 0);
  let acumulado = 0;
  return itens.map((i) => {
    acumulado += i.valor;
    const percAcumulado = total > 0 ? (acumulado / total) * 100 : 0;
    return { ...i, percentual: total > 0 ? round2((i.valor / total) * 100) : 0,
      percentualAcumulado: round2(percAcumulado), classe: percAcumulado <= 80 ? 'A' : percAcumulado <= 95 ? 'B' : 'C' };
  });
}

function dashboardData(user) {
  const obras = visibleObras(user);
  const obraIds = new Set(obras.map((o) => o.id));
  const lanc = db.lancamentos.filter((l) => !l.obraId || obraIds.has(l.obraId) || !isRestricted(user));
  const sum = (arr) => arr.reduce((a, l) => a + Math.abs(l.valor), 0);
  const receitasPagas = sum(lanc.filter((l) => l.tipo === 'receita' && l.status === 'pago'));
  const despesasPagas = sum(lanc.filter((l) => l.tipo === 'despesa' && l.status === 'pago'));
  const aReceber = sum(lanc.filter((l) => l.tipo === 'receita' && l.status !== 'pago'));
  const aPagar = sum(lanc.filter((l) => l.tipo === 'despesa' && l.status !== 'pago'));
  const meses = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    const chave = d.toISOString().slice(0, 7);
    const doMes = lanc.filter((l) => l.status === 'pago' && String(l.pagoEm || l.vencimento || '').slice(0, 7) === chave);
    meses.push({
      mes: chave,
      receitas: sum(doMes.filter((l) => l.tipo === 'receita')),
      despesas: sum(doMes.filter((l) => l.tipo === 'despesa')),
    });
  }
  const despesasPorCategoria = {};
  for (const l of lanc.filter((x) => x.tipo === 'despesa')) {
    const cat = l.categoria || 'Sem categoria';
    despesasPorCategoria[cat] = (despesasPorCategoria[cat] || 0) + Math.abs(l.valor);
  }
  const estoqueVisivel = filterByObra(user, db.estoque);
  return {
    fluxo6Meses: meses,
    despesasPorCategoria: Object.entries(despesasPorCategoria).map(([categoria, valor]) => ({ categoria, valor })).sort((a, b) => b.valor - a.valor),
    despesasPorObra: obras.map((o) => ({
      obraId: o.id, obraNome: o.nome,
      despesas: sum(db.lancamentos.filter((l) => l.obraId === o.id && l.tipo === 'despesa')),
      receitas: sum(db.lancamentos.filter((l) => l.obraId === o.id && l.tipo === 'receita')),
      orcamento: num(o.orcamento),
    })).sort((a, b) => b.despesas - a.despesas),
    estoqueBaixo: estoqueVisivel.filter((i) => num(i.quantidade) <= num(i.estoqueMinimo)).map((i) => redigirRegistro(user, 'estoque', i)),
    tarefasPendentes: filterByObra(user, db.tarefas).filter((t) => t.status !== 'concluida').length,
    medicoesPendentes: filterByObra(user, db.medicoes).filter((m) => m.status === 'pendente').length,
    obras: obras.map((o) => ({
      ...redigirRegistro(user, 'obras', o),
      progresso: obraProgresso(o),
      ultimoDiario: db.diario.filter((d) => d.obraId === o.id).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0] || null,
    })),
    propostas: {
      aprovadas: db.propostas.filter((p) => p.status === 'aprovada').length,
      pendentes: db.propostas.filter((p) => p.status === 'pendente').length,
      recusadas: db.propostas.filter((p) => p.status === 'recusada').length,
      valorAprovado: db.propostas.filter((p) => p.status === 'aprovada').reduce((a, p) => a + num(p.valor), 0),
      valorPendente: db.propostas.filter((p) => p.status === 'pendente').reduce((a, p) => a + num(p.valor), 0),
      valorRecusado: db.propostas.filter((p) => p.status === 'recusada').reduce((a, p) => a + num(p.valor), 0),
    },
    fluxoCaixa: { receitasPagas, despesasPagas,
      recebidoHistorico: round2(receitasPagas),
      // Saldo realizado é o movimento pago total (inclui aporte e ajuste de
      // realidade), não receitas históricas menos despesas detalhadas.
      saldoRealizado: saldoBancarioData().movimentoLancamentosPagos,
      aReceber, aPagar,
      saldoPrevisto: round2(saldoBancarioData().saldoBancario + aReceber - aPagar),
      ...saldoBancarioData(),
      saldoPrevistoBancario: round2(saldoBancarioData().saldoBancario + aReceber - aPagar) },
    metas: (can(user, 'financeiro') || can(user, 'indicadores')) ? metasData() : null,
    cicloCaixa: (can(user, 'financeiro') || can(user, 'indicadores')) ? cicloCaixaData(user) : null,
    comprasPendentes: filterByObra(user, db.compras).filter((c) => c.status === 'solicitada').length,
    alertas: {
      cronogramaAtrasadas: cronogramaData(user).atrasadas,
      pendenciasAbertas: filterByObra(user, db.pendencias).filter((x) => x.status !== 'concluida').length,
      followUpsVencidos: db.oportunidades.filter((o) => o.proximoFollowUp && o.proximoFollowUp < hojeIso() && !['ganha', 'perdida'].includes(o.etapaFunil)).length,
      contratosVencendo: db.contratos.filter((c) => c.dataFim && diasEntre(hojeIso(), c.dataFim) >= 0 && diasEntre(hojeIso(), c.dataFim) <= 30).length,
      rhDocumentosVencendo: db.rhDocumentos.filter((d) => d.validade && diasEntre(hojeIso(), d.validade) <= 30).length,
      documentosVencendo: filterByObra(user, db.documentos).filter((d) => !d.restrito || podeVerDocumentoRestrito(user)).map(documentoEnriquecido).filter((d) => d.vencido || d.vencendo).length,
      assistenciasAbertas: filterByObra(user, db.assistencias).filter((a) => a.status !== 'concluida').length,
      assistenciasVencidas: filterByObra(user, db.assistencias).filter((a) => a.status !== 'concluida' && dataValida(a.prazo) && a.prazo < hojeIso()).length,
    },
    diarioRecente: filterByObra(user, [...db.diario].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))).slice(0, 10),
  };
}


/* ---------- Produto SaaS: empresas, assinatura, conta e suporte ---------- */
function origemPublica(req) {
  const proto = req.headers['x-forwarded-proto'] || 'http';
  return process.env.PUBLIC_URL || `${proto}://${req.headers.host || 'localhost'}`;
}
async function enviarEmailTransacional({ para, assunto, texto }) {
  const webhook = process.env.EMAIL_WEBHOOK_URL;
  if (!webhook) return { enviado: false, motivo: 'sem_provedor' };
  const resp = await fetch(webhook, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(process.env.EMAIL_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.EMAIL_WEBHOOK_TOKEN}` } : {}),
    },
    body: JSON.stringify({ para, assunto, texto, remetente: process.env.EMAIL_FROM || '' }),
  });
  if (!resp.ok) throw new Error(`Provedor de e-mail respondeu ${resp.status}`);
  return { enviado: true };
}
function criarTokenSenha(user) {
  const token = crypto.randomBytes(32).toString('hex');
  store.passwordResets = store.passwordResets.filter((r) => r.userId !== user.id && r.expiraEm > now());
  store.passwordResets.push({ tokenHash: sha256(token), userId: user.id, empresaId: user.empresaId, criadoEm: now(), expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
  return token;
}
function exportacaoEmpresa(empresa, user) {
  return {
    formato: MODO_J4 ? 'sistema-j4-export-v1' : 'obraclara-export-v1', exportadoEm: now(), versao: APP_VERSION,
    empresa: publicEmpresa(empresa),
    usuarios: store.users.filter((u) => u.empresaId === empresa.id).map(publicUser),
    dados: JSON.parse(JSON.stringify(empresa.dados)),
    exportadoPor: user ? user.nome : null,
  };
}
function validarReferenciasTenant(body) {
  const refs = [
    ['obraId', 'obras'], ['clienteId', 'clientes'], ['fornecedorId', 'fornecedores'],
    ['compraId', 'compras'], ['checklistId', 'checklists'], ['rhId', 'rh'],
    ['composicaoId', 'composicoes'], ['contaBancariaId', 'contasBancarias'],
  ];
  for (const [campo, colecao] of refs) {
    if (body && body[campo] && !db[colecao].some((i) => i.id === body[campo])) return campo;
  }
  return null;
}

async function handleApiInterno(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;
  const user = currentUser(req);

  if (method !== 'GET' && req.headers['x-requested-with'] !== 'fetch') {
    return fail(res, 403, 'Requisição recusada (proteção CSRF).');
  }
  const body = method === 'GET' ? {} : await readBody(req);

  if (parts[1] === 'health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, versao: APP_VERSION, appMode: APP_MODE, produto: PRODUCT.nome, empresas: store.empresas.length, suporteConfigurado: MODO_PRODUTO && !!(PRODUCT.suporteEmail || PRODUCT.suporteUrl) });
  }
  if (parts[1] === 'status' && method === 'GET') {
    const empresa = user ? empresaDoUsuario(user) : null;
    return sendJson(res, 200, {
      appMode: APP_MODE,
      needsSetup: MODO_J4 && !store.users.some((u) => u.empresaId === 'empresa-j4'),
      user: publicUser(user), empresa: publicEmpresa(empresa), produto: PRODUCT,
      modules: MODULES, roles: ROLES, rolePerms: rolePermsEfetivas(empresa), acoes: ACOES,
    });
  }
  if (parts[1] === 'legal' && method === 'GET' && ['termos', 'privacidade'].includes(parts[2])) {
    if (!MODO_PRODUTO) return fail(res, 404, 'Rota não encontrada.');
    const arquivo = parts[2] === 'termos' ? 'TERMOS.md' : 'PRIVACIDADE.md';
    const caminho = path.join(__dirname, arquivo);
    const texto = fs.existsSync(caminho) ? fs.readFileSync(caminho, 'utf8') : 'Documento em preparação.';
    return sendJson(res, 200, { titulo: parts[2] === 'termos' ? 'Termos de Uso' : 'Privacidade e LGPD', texto });
  }
  if (parts[1] === 'setup' && method === 'POST') {
    if (!MODO_J4) return fail(res, 404, 'Rota não encontrada.');
    if (store.users.some((u) => u.empresaId === 'empresa-j4')) return fail(res, 409, 'O dono da J4 já foi criado. Faça login.');
    const nome = str(body.nome, 120); const email = str(body.email, 160).toLowerCase(); const senha = String(body.senha || '');
    if (!nome || !validEmail(email)) return fail(res, 400, 'Informe nome e um e-mail válido.');
    if (senha.length < 8) return fail(res, 400, 'A senha precisa ter pelo menos 8 caracteres.');
    if (store.users.some((u) => u.email === email)) return fail(res, 409, 'Já existe usuário com esse e-mail.');
    const dono = { id: uid(), empresaId: 'empresa-j4', nome, email, senhaHash: hashPassword(senha), cargo: 'dono', permissoes: normalizePerms(null, 'dono'), obraIds: [], ativo: true, criadoEm: now() };
    store.users.push(dono);
    audit(dono, 'setup', 'Conta do dono criada na configuração inicial.');
    startSession(req, res, dono);
    await save();
    return sendJson(res, 201, { user: publicUser(dono), empresa: publicEmpresa(empresaPorId('empresa-j4')), produto: PRODUCT });
  }
  if (parts[1] === 'empresas' && parts[2] === 'cadastro' && method === 'POST') {
    if (!MODO_PRODUTO) return fail(res, 404, 'Rota não encontrada.');
    const empresaNome = str(body.empresaNome, 160);
    const nome = str(body.nome, 120); const email = str(body.email, 160).toLowerCase(); const senha = String(body.senha || '');
    if (!empresaNome || !nome || !validEmail(email)) return fail(res, 400, 'Informe empresa, seu nome e um e-mail válido.');
    if (senha.length < 8) return fail(res, 400, 'A senha precisa ter pelo menos 8 caracteres.');
    if (!body.aceiteTermos) return fail(res, 400, 'Aceite os Termos e a Privacidade para começar o teste.');
    if (store.users.some((u) => u.email === email)) return fail(res, 409, 'Já existe usuário com esse e-mail.');
    const funcionarioEmail = str(body.funcionarioEmail, 160).toLowerCase();
    if (funcionarioEmail && (!validEmail(funcionarioEmail) || funcionarioEmail === email || store.users.some((u) => u.email === funcionarioEmail))) {
      return fail(res, 409, 'Confira o e-mail do funcionário: ele já está em uso ou é inválido.');
    }
    if (funcionarioEmail && String(body.funcionarioSenha || '').length < 8) return fail(res, 400, 'Senha do funcionário com pelo menos 8 caracteres.');
    const empresa = novaEmpresa({
      nome: empresaNome, documento: str(body.documento, 40), plano: 'teste', statusAssinatura: 'teste',
      testeAte: new Date(Date.now() + PRODUCT.testeDias * 864e5).toISOString(),
    });
    store.empresas.push(empresa);
    const dono = { id: uid(), empresaId: empresa.id, nome, email, senhaHash: hashPassword(senha), cargo: 'dono', permissoes: normalizePerms(null, 'dono'), obraIds: [], ativo: true, criadoEm: now() };
    store.users.push(dono);
    let obra = null; let funcionario = null;
    await comEmpresa(empresa.id, async () => {
      if (str(body.obraNome, 160)) {
        obra = { id: uid(), nome: str(body.obraNome, 160), clienteId: '', clienteNome: str(body.obraCliente, 160), endereco: str(body.obraEndereco, 300), responsavel: nome, status: 'em andamento', dataInicio: hojeIso(), dataPrevisao: '', orcamento: Math.abs(num(body.obraOrcamento)), progresso: 0, areaM2: 0, observacoes: '', etapas: [], criadoEm: now(), criadoPor: nome };
        db.obras.push(obra);
        empresa.onboarding.primeiraObra = true;
      }
      if (funcionarioEmail) {
        const cargo = ROLES.includes(body.funcionarioCargo) && body.funcionarioCargo !== 'dono' ? body.funcionarioCargo : 'encarregado';
        funcionario = { id: uid(), empresaId: empresa.id, nome: str(body.funcionarioNome, 120) || 'Funcionário', email: funcionarioEmail, senhaHash: hashPassword(String(body.funcionarioSenha)), cargo, permissoes: normalizePerms(null, cargo), obraIds: obra ? [obra.id] : [], ativo: true, criadoEm: now() };
        store.users.push(funcionario);
        empresa.onboarding.funcionarioConvidado = true;
      }
      empresa.onboarding.concluido = !!(empresa.onboarding.primeiraObra && empresa.onboarding.funcionarioConvidado);
      audit(dono, 'empresa.cadastro', `Empresa "${empresaNome}" criada em teste de ${PRODUCT.testeDias} dias.`);
    });
    startSession(req, res, dono);
    await save();
    return sendJson(res, 201, { user: publicUser(dono), empresa: publicEmpresa(empresa), produto: PRODUCT, obra, funcionario: publicUser(funcionario) });
  }
  if (parts[1] === 'login' && method === 'POST') {
    const ip = req.socket.remoteAddress || 'local';
    if (loginBlocked(ip)) return fail(res, 429, 'Muitas tentativas. Aguarde 15 minutos.');
    const email = str(body.email, 160).toLowerCase();
    const found = store.users.find((u) => u.email === email && (MODO_J4 ? u.empresaId === 'empresa-j4' : u.empresaId !== 'empresa-j4'));
    if (!found || !found.ativo || !verifyPassword(String(body.senha || ''), found.senhaHash)) {
      loginFailed(ip);
      return fail(res, 401, 'E-mail ou senha incorretos, ou usuário desativado.');
    }
    loginAttempts.delete(ip);
    await comEmpresa(found.empresaId, async () => audit(found, 'login', 'Entrou no sistema.'));
    startSession(req, res, found);
    await save();
    return sendJson(res, 200, { user: publicUser(found), empresa: publicEmpresa(empresaDoUsuario(found)), produto: PRODUCT });
  }
  if (parts[1] === 'senha' && parts[2] === 'esqueci' && method === 'POST') {
    const email = str(body.email, 160).toLowerCase();
    const alvo = store.users.find((u) => u.email === email && u.ativo && (MODO_J4 ? u.empresaId === 'empresa-j4' : u.empresaId !== 'empresa-j4'));
    let tokenDev = null;
    if (alvo) {
      const token = criarTokenSenha(alvo);
      const link = `${origemPublica(req)}/app?redefinir=${encodeURIComponent(token)}`;
      try {
        await enviarEmailTransacional({ para: email, assunto: `Redefinir senha — ${PRODUCT.nome}`, texto: `Use este link em até 1 hora: ${link}` });
      } catch (e) { logErroSeguro('email-senha', e); }
      if (process.env.PASSWORD_RESET_DEV_RETURN === '1') tokenDev = token;
      await save();
    }
    return sendJson(res, 200, { ok: true, mensagem: 'Se o e-mail existir, enviaremos as instruções.', ...(tokenDev ? { tokenDev } : {}) });
  }
  if (parts[1] === 'senha' && parts[2] === 'redefinir' && method === 'POST') {
    const tokenHash = sha256(String(body.token || ''));
    const reset = store.passwordResets.find((r) => r.tokenHash === tokenHash && r.expiraEm > now());
    if (!reset) return fail(res, 400, 'Link inválido ou expirado. Peça um novo.');
    if (String(body.senha || '').length < 8) return fail(res, 400, 'A senha precisa ter pelo menos 8 caracteres.');
    const alvo = store.users.find((u) => u.id === reset.userId);
    if (!alvo) return fail(res, 404, 'Usuário não encontrado.');
    alvo.senhaHash = hashPassword(String(body.senha));
    store.passwordResets = store.passwordResets.filter((r) => r.userId !== alvo.id);
    store.sessions = store.sessions.filter((s) => s.userId !== alvo.id);
    await comEmpresa(alvo.empresaId, async () => audit(alvo, 'senha.redefinir', 'Senha redefinida por link seguro.'));
    await save();
    return sendJson(res, 200, { ok: true });
  }
  if (parts[1] === 'convites' && parts[2] === 'aceitar' && method === 'POST') {
    const tokenHash = sha256(String(body.token || ''));
    let empresaConvite = null; let convite = null;
    for (const empresa of store.empresas.filter((e) => MODO_J4 ? e.id === 'empresa-j4' : e.id !== 'empresa-j4')) {
      convite = (empresa.dados.convites || []).find((c) => c.tokenHash === tokenHash && !c.usadoEm && c.expiraEm > now());
      if (convite) { empresaConvite = empresa; break; }
    }
    if (!convite) return fail(res, 400, 'Convite inválido ou expirado.');
    if (String(body.senha || '').length < 8) return fail(res, 400, 'A senha precisa ter pelo menos 8 caracteres.');
    if (store.users.some((u) => u.email === convite.email)) return fail(res, 409, 'Já existe usuário com esse e-mail.');
    const novo = { id: uid(), empresaId: empresaConvite.id, nome: str(body.nome, 120) || convite.nome, email: convite.email, senhaHash: hashPassword(String(body.senha)), cargo: convite.cargo, permissoes: normalizePerms(convite.permissoes, convite.cargo), obraIds: convite.obraIds || [], ativo: true, criadoEm: now() };
    store.users.push(novo);
    convite.usadoEm = now();
    empresaConvite.onboarding.funcionarioConvidado = true;
    await comEmpresa(empresaConvite.id, async () => audit(novo, 'convite.aceitar', `${novo.nome} entrou por convite.`));
    startSession(req, res, novo);
    await save();
    return sendJson(res, 201, { user: publicUser(novo), empresa: publicEmpresa(empresaConvite), produto: PRODUCT });
  }
  if (parts[1] === 'admin' && parts[2] === 'assinatura' && method === 'POST') {
    if (!MODO_PRODUTO) return fail(res, 404, 'Rota não encontrada.');
    if (!process.env.ADMIN_TOKEN) return fail(res, 503, 'ADMIN_TOKEN não configurado no servidor.');
    if (req.headers['x-admin-token'] !== process.env.ADMIN_TOKEN) return fail(res, 403, 'Token administrativo inválido.');
    const empresa = empresaPorId(str(body.empresaId, 80))
      || store.empresas.find((e) => store.users.some((u) => u.empresaId === e.id && u.email === str(body.email, 160).toLowerCase()));
    if (!empresa) return fail(res, 404, 'Empresa não encontrada.');
    if (body.plano) empresa.plano = str(body.plano, 60);
    if (body.statusAssinatura) empresa.statusAssinatura = str(body.statusAssinatura, 60);
    if (body.assinaturaAte !== undefined) empresa.assinaturaAte = body.assinaturaAte || null;
    if (body.testeAte !== undefined) empresa.testeAte = body.testeAte || null;
    await save();
    return sendJson(res, 200, { empresa: publicEmpresa(empresa) });
  }
  if (!user) return fail(res, 401, 'Faça login para continuar.');
  const empresaUsuario = empresaDoUsuario(user);
  if (!empresaUsuario) return fail(res, 401, 'Empresa da sessão não encontrada.');
  const assinatura = assinaturaInfo(empresaUsuario);
  const rotaLiberadaSemAssinatura = method === 'GET'
    || parts[1] === 'logout'
    || (parts[1] === 'conta' && ['exportar.json', 'exportar.csv', 'backup', 'assinatura', 'empresa'].includes(parts[2]));
  if (!assinatura.liberado && !rotaLiberadaSemAssinatura) {
    return sendJson(res, 402, { erro: 'Teste ou assinatura vencida. Você ainda pode ver e exportar seus dados; regularize para voltar a editar.', assinatura });
  }
  if (parts[1] === 'logout' && method === 'POST') {
    const token = cookies(req).j4_sessao;
    store.sessions = store.sessions.filter((s) => s.tokenHash !== sha256(token || ''));
    res.setHeader('Set-Cookie', 'j4_sessao=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
    await save();
    return sendJson(res, 200, { ok: true });
  }
  if (parts[1] === 'me' && method === 'GET') return sendJson(res, 200, { user: publicUser(user), empresa: publicEmpresa(empresaUsuario), produto: PRODUCT });
  if (parts[1] === 'conta') {
    if (method === 'GET' && !parts[2]) {
      return sendJson(res, 200, { empresa: publicEmpresa(empresaUsuario), produto: PRODUCT, suporte: { email: PRODUCT.suporteEmail, url: PRODUCT.suporteUrl }, versao: APP_VERSION });
    }
    if (user.cargo !== 'dono') return fail(res, 403, 'Só o dono gerencia conta, assinatura e dados da empresa.');
    if (parts[2] === 'empresa' && method === 'PATCH') {
      if (body.nome !== undefined) empresaUsuario.nome = str(body.nome, 160) || empresaUsuario.nome;
      if (body.documento !== undefined) empresaUsuario.documento = str(body.documento, 40);
      audit(user, 'conta.empresa', 'Dados da empresa atualizados.');
      await save();
      return sendJson(res, 200, { empresa: publicEmpresa(empresaUsuario) });
    }
    if (parts[2] === 'assinatura' && method === 'POST') {
      if (!MODO_PRODUTO) return fail(res, 404, 'Rota de conta não encontrada.');
      empresaUsuario.plano = str(body.plano, 60) || 'mensal';
      if (empresaUsuario.statusAssinatura !== 'ativa') empresaUsuario.statusAssinatura = 'aguardando_pagamento';
      audit(user, 'conta.assinatura-intencao', `Interesse no plano ${empresaUsuario.plano}; pagamento ainda não integrado.`);
      await save();
      return sendJson(res, 200, {
        empresa: publicEmpresa(empresaUsuario),
        mensagem: 'Pedido registrado. O pagamento por Pix/cartão será concluído pelo canal de suporte até o gateway ser integrado; nenhum cartão é coletado aqui.',
        suporte: { email: PRODUCT.suporteEmail, url: PRODUCT.suporteUrl },
      });
    }
    if (parts[2] === 'exportar.json' && method === 'GET') {
      const bodyJson = JSON.stringify(exportacaoEmpresa(empresaUsuario, user), null, 2);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="dados-da-empresa.json"', 'Cache-Control': 'no-store' });
      return res.end(bodyJson);
    }
    if (parts[2] === 'exportar.csv' && method === 'GET') {
      const linhas = [['colecao', 'id', 'nome_ou_titulo', 'status', 'valor', 'criado_em']];
      for (const colecao of TENANT_COLLECTIONS) {
        for (const item of empresaUsuario.dados[colecao] || []) {
          linhas.push([colecao, item.id || '', item.nome || item.titulo || item.descricao || item.item || '', item.status || '', item.valor ?? '', item.criadoEm || item.em || '']);
        }
      }
      return sendCsv(res, 'dados-da-empresa.csv', linhas);
    }
    if (parts[2] === 'backup' && method === 'POST') {
      const backup = criarBackup('manual');
      audit(user, 'conta.backup', `Backup operacional criado (${backup.arquivo}).`);
      await save();
      return sendJson(res, 201, { backup });
    }
    if (parts[2] === 'restaurar' && method === 'POST') {
      if (body.confirmacao !== 'RESTAURAR') return fail(res, 400, 'Confirme digitando RESTAURAR.');
      const dados = body.exportacao && body.exportacao.dados;
      if (!dados || typeof dados !== 'object') return fail(res, 400, 'Arquivo de exportação inválido.');
      criarBackup('antes-restaurar');
      const restaurado = { ...emptyTenantData(), ...dados };
      for (const c of TENANT_COLLECTIONS) if (!Array.isArray(restaurado[c])) restaurado[c] = [];
      empresaUsuario.dados = restaurado;
      audit(user, 'conta.restaurar', 'Dados da empresa restaurados de exportação JSON.');
      await save();
      return sendJson(res, 200, { ok: true, empresa: publicEmpresa(empresaUsuario) });
    }
    if (parts[2] === 'empresa' && method === 'DELETE') {
      if (MODO_J4) return fail(res, 403, 'A empresa interna J4 não pode ser excluída por aqui.');
      if (body.confirmacao !== empresaUsuario.nome) return fail(res, 400, 'Digite o nome exato da empresa para excluir.');
      if (!verifyPassword(String(body.senha || ''), user.senhaHash)) return fail(res, 401, 'Senha incorreta.');
      criarBackup('antes-excluir-empresa');
      const arquivos = new Set();
      for (const d of empresaUsuario.dados.diario || []) if (d.foto) arquivos.add(d.foto);
      for (const d of empresaUsuario.dados.documentos || []) if (d.arquivo) arquivos.add(d.arquivo);
      for (const nomeArquivo of arquivos) {
        try { fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(nomeArquivo))); } catch { /* arquivo já ausente */ }
      }
      store.empresas = store.empresas.filter((e) => e.id !== empresaUsuario.id);
      store.users = store.users.filter((u) => u.empresaId !== empresaUsuario.id);
      store.sessions = store.sessions.filter((s) => s.empresaId !== empresaUsuario.id);
      store.passwordResets = store.passwordResets.filter((r) => r.empresaId !== empresaUsuario.id);
      res.setHeader('Set-Cookie', 'j4_sessao=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
      await save();
      return sendJson(res, 200, { ok: true, excluida: true });
    }
    return fail(res, 404, 'Rota de conta não encontrada.');
  }
  if (parts[1] === 'convites' && method === 'POST') {
    if (user.cargo !== 'dono') return fail(res, 403, 'Só o dono convida funcionários.');
    const nome = str(body.nome, 120); const email = str(body.email, 160).toLowerCase();
    const cargo = ROLES.includes(body.cargo) && body.cargo !== 'dono' ? body.cargo : 'encarregado';
    if (!nome || !validEmail(email)) return fail(res, 400, 'Informe nome e e-mail do funcionário.');
    if (store.users.some((u) => u.email === email)) return fail(res, 409, 'Já existe usuário com esse e-mail.');
    const token = crypto.randomBytes(32).toString('hex');
    const convite = { id: uid(), tokenHash: sha256(token), nome, email, cargo, permissoes: normalizePerms(body.permissoes, cargo), obraIds: Array.isArray(body.obraIds) ? body.obraIds.filter((id) => db.obras.some((o) => o.id === id)) : [], criadoEm: now(), expiraEm: new Date(Date.now() + 7 * 864e5).toISOString(), usadoEm: null };
    db.convites.push(convite);
    empresaUsuario.onboarding.funcionarioConvidado = true;
    audit(user, 'convite.criar', `Convidou ${nome} (${cargo}).`);
    await save();
    return sendJson(res, 201, { convite: { id: convite.id, nome, email, cargo, expiraEm: convite.expiraEm }, link: `${origemPublica(req)}/app?convite=${encodeURIComponent(token)}` });
  }
  if (parts[1] === 'dashboard' && method === 'GET') {
    if (!can(user, 'dashboard')) return fail(res, 403, 'Sem permissão para o painel.');
    const data = dashboardData(user);
    if (!can(user, 'financeiro')) { data.fluxoCaixa = null; data.fluxo6Meses = null; data.despesasPorCategoria = null; data.despesasPorObra = null; }
    if (!can(user, 'financeiro') && !can(user, 'indicadores')) { data.cicloCaixa = null; data.metas = null; }
    if (!can(user, 'propostas')) data.propostas = null;
    if (!can(user, 'estoque')) data.estoqueBaixo = null;
    if (!can(user, 'tarefas')) data.tarefasPendentes = null;
    if (!can(user, 'medicoes')) data.medicoesPendentes = null;
    if (data.alertas) {
      if (!can(user, 'cronograma')) data.alertas.cronogramaAtrasadas = null;
      if (!can(user, 'qualidade')) data.alertas.pendenciasAbertas = null;
      if (!can(user, 'crm')) data.alertas.followUpsVencidos = null;
      if (!can(user, 'contratos')) data.alertas.contratosVencendo = null;
      if (!can(user, 'rh')) data.alertas.rhDocumentosVencendo = null;
      if (!can(user, 'documentos')) data.alertas.documentosVencendo = null;
      if (!can(user, 'posvenda')) { data.alertas.assistenciasAbertas = null; data.alertas.assistenciasVencidas = null; }
    }
    return sendJson(res, 200, data);
  }
  if (parts[1] === 'auditoria' && method === 'GET') {
    if (!can(user, 'auditoria')) return fail(res, 403, 'Sem permissão para a auditoria.');
    return sendJson(res, 200, { itens: db.auditoria.slice(0, 300) });
  }

  if (parts[1] === 'permissoes-cargos') {
    if (method === 'GET') {
      if (!can(user, 'usuarios')) return fail(res, 403, 'Sem permissão para ver cargos e permissões.');
      return sendJson(res, 200, { cargos: ROLES, modulos: MODULES, acoes: ACOES, matriz: rolePermsEfetivas(empresaUsuario) });
    }
    if (method === 'PUT') {
      if (user.cargo !== 'dono') return fail(res, 403, 'Somente a Diretoria altera a matriz de permissões.');
      const entrada = body.matriz && typeof body.matriz === 'object' ? body.matriz : {};
      const nova = {};
      for (const cargo of ROLES) if (cargo !== 'dono' && entrada[cargo]) nova[cargo] = normalizePerms(entrada[cargo], cargo);
      const antes = JSON.parse(JSON.stringify(empresaUsuario.dados.permissoesCargos || {}));
      empresaUsuario.dados.permissoesCargos = nova;
      audit(user, 'permissoes-cargos.alterar', 'Alterou a matriz de permissões por cargo.', { colecao: 'permissoesCargos', alteracoes: diffRegistros(antes, nova) });
      await save();
      return sendJson(res, 200, { cargos: ROLES, modulos: MODULES, acoes: ACOES, matriz: rolePermsEfetivas(empresaUsuario) });
    }
  }
  if (parts[1] === 'lixeira') {
    purgarLixeiraVencida();
    if (method === 'GET') {
      if (!can(user, 'auditoria') && user.cargo !== 'dono') return fail(res, 403, 'Sem permissão para a lixeira.');
      return sendJson(res, 200, { itens: db.lixeira.map(({ item, ...resto }) => resto) });
    }
    const registro = db.lixeira.find((i) => i.id === parts[2]);
    if (!registro) return fail(res, 404, 'Registro excluído não encontrado.');
    if (parts[3] === 'restaurar' && method === 'POST') {
      const cfgLixeira = COLLECTIONS[registro.colecao];
      const modulo = cfgLixeira ? cfgLixeira.module : registro.colecao;
      if (user.cargo !== 'dono' && !can(user, modulo, 'delete')) return fail(res, 403, 'Sem permissão para restaurar este registro.');
      if (registro.colecao === 'etapas') {
        const obra = db.obras.find((o) => o.id === registro.contexto.obraId);
        if (!obra) return fail(res, 409, 'A obra da etapa não existe mais.');
        obra.etapas = obra.etapas || [];
        if (!obra.etapas.some((e) => e.id === registro.item.id)) obra.etapas.push(registro.item);
        syncObraProgresso(obra);
      } else if (Array.isArray(db[registro.colecao])) {
        const itensRestaurar = registro.contexto && Array.isArray(registro.contexto.itensGrupo)
          ? registro.contexto.itensGrupo : [registro.item];
        for (const itemRestaurar of itensRestaurar) {
          if (!db[registro.colecao].some((i) => i.id === itemRestaurar.id)) db[registro.colecao].push(itemRestaurar);
        }
      } else return fail(res, 409, 'Coleção não restaurável.');
      db.lixeira = db.lixeira.filter((i) => i.id !== registro.id);
      audit(user, 'lixeira.restaurar', `Restaurou registro de ${registro.colecao}.`, { colecao: registro.colecao, registroId: registro.registroId });
      await save();
      return sendJson(res, 200, { ok: true, restaurado: true, item: registro.item });
    }
    if (method === 'DELETE') {
      if (user.cargo !== 'dono') return fail(res, 403, 'Somente a Diretoria purga registros excluídos.');
      db.lixeira = db.lixeira.filter((i) => i.id !== registro.id);
      audit(user, 'lixeira.purgar', `Purgou registro de ${registro.colecao}.`, { colecao: registro.colecao, registroId: registro.registroId });
      await save();
      return sendJson(res, 200, { ok: true });
    }
  }

  /* Usuários / funcionários com login */
  if (parts[1] === 'usuarios') {
    if (!can(user, 'usuarios', method === 'GET' ? 'view' : method === 'POST' ? 'create' : method === 'DELETE' ? 'delete' : 'edit')) return fail(res, 403, 'Sem permissão para gerenciar usuários.');
    if (method === 'GET') return sendJson(res, 200, { itens: store.users.filter((u) => u.empresaId === user.empresaId).map(publicUser) });
    if (method === 'POST' && !parts[2]) {
      const nome = str(body.nome, 120); const email = str(body.email, 160).toLowerCase();
      const cargo = ROLES.includes(body.cargo) ? body.cargo : 'campo';
      if (!nome || !validEmail(email)) return fail(res, 400, 'Informe nome e um e-mail válido.');
      if (String(body.senha || '').length < 8) return fail(res, 400, 'Senha inicial com pelo menos 8 caracteres.');
      if (store.users.some((u) => u.email === email)) return fail(res, 409, 'Já existe usuário com esse e-mail.');
      const novo = {
        id: uid(), empresaId: user.empresaId, nome, email, senhaHash: hashPassword(String(body.senha)), cargo,
        permissoes: normalizePerms(body.permissoes, cargo), permissoesPersonalizadas: !!body.permissoes,
        obraIds: Array.isArray(body.obraIds) ? body.obraIds.filter((id) => db.obras.some((o) => o.id === id)) : [],
        ativo: true, criadoEm: now(),
      };
      store.users.push(novo);
      audit(user, 'usuario.criar', `Criou ${nome} (${cargo}).`);
      await save();
      return sendJson(res, 201, { item: publicUser(novo) });
    }
    const alvo = store.users.find((u) => u.id === parts[2] && u.empresaId === user.empresaId);
    if (!alvo) return fail(res, 404, 'Usuário não encontrado.');
    if (parts[3] === 'reset-senha' && method === 'POST') {
      const token = criarTokenSenha(alvo);
      audit(user, 'usuario.reset-senha', `Gerou link de redefinição para ${alvo.nome}.`);
      await save();
      return sendJson(res, 201, { link: `${origemPublica(req)}/app?redefinir=${encodeURIComponent(token)}`, expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
    }
    if (method === 'DELETE') {
      if (user.cargo !== 'dono') return fail(res, 403, 'Só o dono exclui login de funcionário.');
      if (alvo.id === user.id) return fail(res, 400, 'Você não pode excluir o próprio login.');
      store.users = store.users.filter((u) => u.id !== alvo.id);
      store.sessions = store.sessions.filter((sess) => sess.userId !== alvo.id);
      audit(user, 'usuario.excluir', `Excluiu o login de ${alvo.nome}.`);
      await save();
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'PATCH') {
      if (body.nome !== undefined) {
        if (!str(body.nome, 120)) return fail(res, 400, 'Informe o nome do funcionário.');
        alvo.nome = str(body.nome, 120);
      }
      if (body.email !== undefined) {
        const email = str(body.email, 160).toLowerCase();
        if (!validEmail(email)) return fail(res, 400, 'Informe um e-mail válido.');
        if (store.users.some((u) => u.id !== alvo.id && u.email === email)) return fail(res, 409, 'Já existe usuário com esse e-mail.');
        alvo.email = email;
      }
      if (body.cargo !== undefined && ROLES.includes(body.cargo)) alvo.cargo = body.cargo;
      if (body.permissoes !== undefined) { alvo.permissoes = normalizePerms(body.permissoes, alvo.cargo); alvo.permissoesPersonalizadas = true; }
      if (body.obraIds !== undefined) alvo.obraIds = Array.isArray(body.obraIds) ? body.obraIds.filter((id) => db.obras.some((o) => o.id === id)) : [];
      if (body.ativo !== undefined) {
        if (alvo.id === user.id && !body.ativo) return fail(res, 400, 'Você não pode desativar a si mesmo.');
        alvo.ativo = !!body.ativo;
        if (!alvo.ativo) store.sessions = store.sessions.filter((s) => s.userId !== alvo.id);
      }
      if (body.senha) {
        if (String(body.senha).length < 8) return fail(res, 400, 'Senha com pelo menos 8 caracteres.');
        alvo.senhaHash = hashPassword(String(body.senha));
      }
      audit(user, 'usuario.alterar', `Alterou ${alvo.nome} (${alvo.cargo}, ativo=${alvo.ativo}).`);
      await save();
      return sendJson(res, 200, { item: publicUser(alvo) });
    }
  }

  /* Etapas dentro da obra */
  if (parts[1] === 'obras' && parts[3] === 'etapas') {
    if (!can(user, 'obras', method === 'POST' ? 'create' : method === 'DELETE' ? 'delete' : 'edit')) return fail(res, 403, 'Sem permissão para editar obras/etapas.');
    const obra = db.obras.find((o) => o.id === parts[2]);
    if (!obra) return fail(res, 404, 'Obra não encontrada.');
    if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    obra.etapas = obra.etapas || [];
    if (method === 'POST') {
      const etapa = { id: uid(), nome: str(body.nome, 160), percentual: Math.min(100, Math.max(0, num(body.percentual))), responsavel: str(body.responsavel, 120), dataInicio: str(body.dataInicio, 10), dataFim: str(body.dataFim, 10), status: str(body.status, 60) || 'em andamento', dependeDeId: str(body.dependeDeId, 80), dependeDeNome: str(body.dependeDeNome, 160) };
      if (!etapa.nome) return fail(res, 400, 'Informe o nome da etapa/escopo.');
      obra.etapas.push(etapa);
      syncObraProgresso(obra);
      audit(user, 'obra.etapa.criar', `${obra.nome}: etapa "${etapa.nome}".`);
      await save();
      return sendJson(res, 201, { item: etapa, obra });
    }
    if (method === 'PATCH') {
      const etapa = obra.etapas.find((e) => e.id === parts[4]);
      if (!etapa) return fail(res, 404, 'Etapa não encontrada.');
      if (body.nome !== undefined) etapa.nome = str(body.nome, 160);
      if (body.percentual !== undefined) etapa.percentual = Math.min(100, Math.max(0, num(body.percentual)));
      if (body.responsavel !== undefined) etapa.responsavel = str(body.responsavel, 120);
      if (body.dataInicio !== undefined) etapa.dataInicio = str(body.dataInicio, 10);
      if (body.dataFim !== undefined) etapa.dataFim = str(body.dataFim, 10);
      if (body.status !== undefined) etapa.status = str(body.status, 60);
      if (body.dependeDeId !== undefined) etapa.dependeDeId = str(body.dependeDeId, 80);
      if (body.dependeDeNome !== undefined) etapa.dependeDeNome = str(body.dependeDeNome, 160);
      if (!etapa.nome) return fail(res, 400, 'Informe o nome da etapa/escopo.');
      syncObraProgresso(obra);
      audit(user, 'obra.etapa.alterar', `${obra.nome}: etapa "${etapa.nome}" em ${etapa.percentual}%.`);
      await save();
      return sendJson(res, 200, { item: etapa, obra });
    }
    if (method === 'DELETE') {
      const etapa = obra.etapas.find((e) => e.id === parts[4]);
      if (!etapa) return fail(res, 404, 'Etapa não encontrada.');
      obra.etapas = obra.etapas.filter((e) => e.id !== etapa.id);
      syncObraProgresso(obra);
      const excluido = moverParaLixeira(user, 'etapas', etapa, { obraId: obra.id });
      audit(user, 'obra.etapa.excluir', `${obra.nome}: excluiu a etapa "${etapa.nome}".`, { colecao: 'etapas', registroId: etapa.id, alteracoes: diffRegistros(etapa, {}) });
      await save();
      return sendJson(res, 200, { ok: true, obra, lixeiraId: excluido.id, desfazer: `/api/lixeira/${excluido.id}/restaurar` });
    }
  }

  /* Diário de obra (foto + andamento + concluído do dia) */
  if (parts[1] === 'diario') {
    if (method === 'GET') {
      if (!can(user, 'diario')) return fail(res, 403, 'Sem permissão para o diário de obra.');
      let itens = filterByObra(user, [...db.diario].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)));
      if (url.searchParams.get('obraId')) itens = itens.filter((d) => d.obraId === url.searchParams.get('obraId'));
      return sendJson(res, 200, { itens });
    }
    if (method === 'POST') {
      if (!can(user, 'diario', 'create')) return fail(res, 403, 'Sem permissão para lançar no diário.');
      const obra = db.obras.find((o) => o.id === body.obraId);
      if (!obra) return fail(res, 400, 'Selecione uma obra válida.');
      if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
      let foto = null;
      if (body.fotoDataUrl) foto = savePhoto(body.fotoDataUrl);
      const entrada = {
        id: uid(), obraId: obra.id, etapaId: str(body.etapaId, 80), etapaNome: str(body.etapaNome, 160),
        data: str(body.data, 10) || now().slice(0, 10),
        concluidoHoje: str(body.concluidoHoje, 2000), atividades: str(body.atividades, 2000), clima: str(body.clima, 120), equipePresente: str(body.equipePresente, 1000), equipePorFuncao: str(body.equipePorFuncao, 1000), equipamentos: str(body.equipamentos, 1000),
        ocorrencias: str(body.ocorrencias, 2000), percentualEtapa: body.percentualEtapa === undefined ? null : Math.min(100, Math.max(0, num(body.percentualEtapa))),
        foto, autorId: user.id, autorNome: user.nome, criadoEm: now(),
      };
      if (!entrada.concluidoHoje && !foto) return fail(res, 400, 'Descreva o concluído do dia ou envie uma foto.');
      if (entrada.etapaId && entrada.percentualEtapa !== null) {
        const etapa = (obra.etapas || []).find((e) => e.id === entrada.etapaId);
        if (etapa) { etapa.percentual = entrada.percentualEtapa; entrada.etapaNome = etapa.nome; syncObraProgresso(obra); }
      }
      db.diario.push(entrada);
      audit(user, 'diario.criar', `${obra.nome}: diário de ${entrada.data}${foto ? ' com foto' : ''}.`);
      await save();
      return sendJson(res, 201, { item: entrada });
    }
  }

  if (parts[1] === 'diario' && parts[2] && ['PATCH', 'DELETE'].includes(method)) {
    if (!can(user, 'diario', method === 'DELETE' ? 'delete' : 'edit')) return fail(res, 403, 'Sem permissão para editar o diário.');
    const entrada = db.diario.find((d) => d.id === parts[2]);
    if (!entrada) return fail(res, 404, 'Registro do diário não encontrado.');
    if (!canAccessObra(user, entrada.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (!(user.cargo === 'dono' || user.cargo === 'engenheiro' || entrada.autorId === user.id)) {
      return fail(res, 403, 'Só quem lançou, o engenheiro ou o dono editam este diário.');
    }
    if (method === 'DELETE') {
      db.diario = db.diario.filter((d) => d.id !== entrada.id);
      const excluido = moverParaLixeira(user, 'diario', entrada);
      audit(user, 'diario.excluir', `Excluiu diário de ${entrada.data}.`, { colecao: 'diario', registroId: entrada.id, alteracoes: diffRegistros(entrada, {}) });
      await save();
      return sendJson(res, 200, { ok: true, lixeiraId: excluido.id, desfazer: `/api/lixeira/${excluido.id}/restaurar` });
    }
    const obraDestino = body.obraId !== undefined ? db.obras.find((o) => o.id === body.obraId) : db.obras.find((o) => o.id === entrada.obraId);
    if (!obraDestino) return fail(res, 400, 'Selecione uma obra válida.');
    if (!canAccessObra(user, obraDestino.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    for (const campo of ['etapaId', 'etapaNome', 'data', 'concluidoHoje', 'atividades', 'clima', 'equipePresente', 'equipePorFuncao', 'equipamentos', 'ocorrencias']) {
      if (body[campo] !== undefined) entrada[campo] = str(body[campo], campo === 'data' || campo === 'etapaId' ? 80 : 2000);
    }
    entrada.obraId = obraDestino.id;
    if (body.percentualEtapa !== undefined) {
      entrada.percentualEtapa = body.percentualEtapa === '' || body.percentualEtapa === null ? null : Math.min(100, Math.max(0, num(body.percentualEtapa)));
    }
    if (body.fotoDataUrl) entrada.foto = savePhoto(body.fotoDataUrl);
    if (body.removerFoto) entrada.foto = null;
    if (!entrada.concluidoHoje && !entrada.foto) return fail(res, 400, 'Descreva o concluído do dia ou envie uma foto.');
    if (entrada.etapaId && entrada.percentualEtapa !== null && entrada.percentualEtapa !== undefined) {
      const etapa = (obraDestino.etapas || []).find((e) => e.id === entrada.etapaId);
      if (etapa) { etapa.percentual = entrada.percentualEtapa; entrada.etapaNome = etapa.nome; syncObraProgresso(obraDestino); }
    }
    entrada.alteradoEm = now(); entrada.alteradoPor = user.nome;
    audit(user, 'diario.alterar', `${obraDestino.nome}: alterou diário de ${entrada.data}.`);
    await save();
    return sendJson(res, 200, { item: entrada });
  }

  /* Financeiro: extrato OFX + conciliação */
  if (parts[1] === 'financeiro' && parts[2] === 'ofx' && method === 'POST') {
    if (!can(user, 'financeiro', 'create')) return fail(res, 403, 'Sem permissão para importar extrato.');
    const parsed = parseOfx(body.conteudo);
    if (!parsed.length) return fail(res, 400, 'Nenhuma movimentação encontrada. Confira se é um arquivo OFX do Santander Empresas.');
    let novas = 0; let conciliadas = 0; let duplicadas = 0;
    for (const t of parsed) {
      if (db.transacoesBanco.some((x) => x.fitid === t.fitid)) { duplicadas += 1; continue; }
      const tx = { id: uid(), ...t, conciliada: false, lancamentoId: null, importadoEm: now(), importadoPor: user.nome };
      db.transacoesBanco.push(tx);
      novas += 1;
      if (tryAutoReconcile(tx)) conciliadas += 1;
    }
    audit(user, 'financeiro.ofx', `Importou OFX: ${novas} novas, ${conciliadas} conciliadas automaticamente, ${duplicadas} duplicadas.`);
    await save();
    return sendJson(res, 200, { novas, conciliadas, duplicadas, total: parsed.length });
  }
  if (parts[1] === 'financeiro' && parts[2] === 'extrato' && method === 'GET') {
    if (!can(user, 'financeiro')) return fail(res, 403, 'Sem permissão para o financeiro.');
    return sendJson(res, 200, { itens: [...db.transacoesBanco].sort((a, b) => b.data.localeCompare(a.data)) });
  }
  if (parts[1] === 'financeiro' && parts[2] === 'conciliar' && method === 'POST') {
    if (!can(user, 'financeiro', 'edit')) return fail(res, 403, 'Sem permissão para conciliar.');
    const tx = db.transacoesBanco.find((x) => x.id === body.transacaoId);
    const lanc = db.lancamentos.find((x) => x.id === body.lancamentoId);
    if (!tx || !lanc) return fail(res, 404, 'Transação ou lançamento não encontrado.');
    const valorLancConciliar = lanc.tipo === 'receita' ? Math.abs(lanc.valor) : lanc.tipo === 'despesa' ? -Math.abs(lanc.valor) : null;
    if (valorLancConciliar === null || Math.abs(valorLancConciliar - num(tx.valor)) > 0.005) {
      return fail(res, 400, 'O valor/sinal da movimentação não confere com o lançamento selecionado.');
    }
    if (lanc.conciliadoCom && lanc.conciliadoCom !== tx.id) return fail(res, 409, 'Este lançamento já está conciliado com outra movimentação.');
    tx.conciliada = true; tx.lancamentoId = lanc.id;
    lanc.conciliadoCom = tx.id; lanc.status = 'pago'; if (!lanc.pagoEm) lanc.pagoEm = tx.data;
    audit(user, 'financeiro.conciliar', `Conciliou "${tx.descricao}" com "${lanc.descricao}".`);
    await save();
    return sendJson(res, 200, { ok: true });
  }
  if (parts[1] === 'financeiro' && parts[2] === 'desconciliar' && method === 'POST') {
    if (!can(user, 'financeiro', 'edit')) return fail(res, 403, 'Sem permissão para conciliar.');
    const tx = db.transacoesBanco.find((x) => x.id === body.transacaoId);
    if (!tx) return fail(res, 404, 'Transação não encontrada.');
    const lanc = tx.lancamentoId ? db.lancamentos.find((x) => x.id === tx.lancamentoId) : null;
    if (lanc && lanc.conciliadoCom === tx.id) lanc.conciliadoCom = null;
    tx.conciliada = false; tx.lancamentoId = null;
    audit(user, 'financeiro.desconciliar', `Desfez a conciliação de "${tx.descricao}".`);
    await save();
    return sendJson(res, 200, { ok: true });
  }
  if (parts[1] === 'financeiro' && parts[2] === 'extrato' && parts[3] && ['PATCH', 'DELETE'].includes(method)) {
    if (!can(user, 'financeiro', method === 'DELETE' ? 'delete' : 'edit')) return fail(res, 403, 'Sem permissão para editar o extrato.');
    const tx = db.transacoesBanco.find((x) => x.id === parts[3]);
    if (!tx) return fail(res, 404, 'Transação não encontrada.');
    if (method === 'DELETE') {
      const lanc = tx.lancamentoId ? db.lancamentos.find((x) => x.id === tx.lancamentoId) : null;
      if (lanc && lanc.conciliadoCom === tx.id) lanc.conciliadoCom = null;
      db.transacoesBanco = db.transacoesBanco.filter((x) => x.id !== tx.id);
      const excluido = moverParaLixeira(user, 'transacoesBanco', tx);
      audit(user, 'financeiro.extrato.excluir', `Excluiu movimentação do extrato "${tx.descricao}".`, { colecao: 'transacoesBanco', registroId: tx.id, alteracoes: diffRegistros(tx, {}) });
      await save();
      return sendJson(res, 200, { ok: true, lixeiraId: excluido.id, desfazer: `/api/lixeira/${excluido.id}/restaurar` });
    }
    const novaDescricaoTx = body.descricao !== undefined ? str(body.descricao, 300) : tx.descricao;
    const novaDataTx = body.data !== undefined ? str(body.data, 10) : tx.data;
    const novoValorTx = body.valor !== undefined ? round2(num(body.valor)) : tx.valor;
    if (!novaDescricaoTx) return fail(res, 400, 'Informe a descrição da movimentação.');
    if (!dataIsoValida(novaDataTx)) return fail(res, 400, 'Informe uma data válida para a movimentação.');
    if (!novoValorTx) return fail(res, 400, 'Informe um valor diferente de zero para a movimentação.');
    tx.descricao = novaDescricaoTx; tx.data = novaDataTx; tx.valor = novoValorTx;
    audit(user, 'financeiro.extrato.alterar', `Alterou movimentação do extrato "${tx.descricao}".`);
    await save();
    return sendJson(res, 200, { item: tx });
  }
  if (parts[1] === 'financeiro' && parts[2] === 'resumo' && method === 'GET') {
    if (!can(user, 'financeiro')) return fail(res, 403, 'Sem permissão para o financeiro.');
    const porObra = db.obras.map((o) => {
      const ls = db.lancamentos.filter((l) => l.obraId === o.id);
      const rec = ls.filter((l) => l.tipo === 'receita').reduce((a, l) => a + Math.abs(l.valor), 0);
      const des = ls.filter((l) => l.tipo === 'despesa').reduce((a, l) => a + Math.abs(l.valor), 0);
      const desPagas = ls.filter((l) => l.tipo === 'despesa' && l.status === 'pago').reduce((a, l) => a + Math.abs(l.valor), 0);
      const recPagas = ls.filter((l) => l.tipo === 'receita' && l.status === 'pago').reduce((a, l) => a + Math.abs(l.valor), 0);
      return { obraId: o.id, obraNome: o.nome, obraStatus: o.status || '', receitas: rec, despesas: des, resultado: rec - des,
        orcamento: num(o.orcamento), despesasPagas: desPagas, receitasPagas: recPagas,
        saldoOrcamento: num(o.orcamento) - des };
    });
    const dash = dashboardData(user);
    return sendJson(res, 200, { fluxoCaixa: dash.fluxoCaixa, saldoBancario: saldoBancarioData(), empresa: empresaIndicadores(), faturamento: faturamentoData(), cicloCaixa: cicloCaixaData(user), porObra,
      despesasPorCategoria: dash.despesasPorCategoria, fluxo6Meses: dash.fluxo6Meses,
      fluxoProjetado: fluxoProjetado(), dre: dreData('', '', ''), contasBancarias: saldoBancarioData().contas });
  }

  if (parts[1] === 'orcamentos') {
    if (!can(user, 'orcamento')) return fail(res, 403, 'Sem permissão para o orçamento.');
    migrarOrcamentos(user);
    if (method === 'GET' && !parts[2]) {
      const obraId = url.searchParams.get('obraId') || '';
      const obrasAlvo = visibleObras(user).filter((o) => !obraId || o.id === obraId);
      const itens = obrasAlvo.map((o) => {
        const dados = valoresObraOrcamento(o.id);
        const versoes = dados.versoes.map((v, idx) => ({ ...v, diferenca: diferencaVersoes(dados.versoes[idx - 1] || null, v) }));
        return { obra: redigirRegistro(user, 'obras', o), orcamento: dados.orcamento, versoes: user.cargo === 'comercial' ? versoes.map((v) => ({ ...v, itens: v.itens.map((i) => { const copia = { ...i }; delete copia.precoUnitario; delete copia.bdiPercentual; return copia; }), totais: { preco: v.totais.preco } })) : versoes, vigente: dados.vigente ? versoes.find((v) => v.id === dados.vigente.id) : null, versaoVigente: dados.vigente ? (user.cargo === 'comercial' ? (() => { const v = versoes.find((x) => x.id === dados.vigente.id); return v ? { ...v, itens: v.itens.map((i) => { const copia = { ...i }; delete copia.precoUnitario; delete copia.bdiPercentual; return copia; }), totais: { preco: v.totais.preco } } : null; })() : versoes.find((v) => v.id === dados.vigente.id)) : null, valores: user.cargo === 'comercial' ? { orcado: dados.valores.orcado } : dados.valores };
      }).filter((i) => i.orcamento || i.valores.orcado);
      return sendJson(res, 200, { itens, obras: itens });
    }
    const obra = db.obras.find((o) => o.id === parts[2]);
    if (!obra) return fail(res, 404, 'Obra não encontrada.');
    if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (parts[3] === 'valor-geral' && method === 'POST') {
      if (!can(user, 'orcamento', 'create') && !can(user, 'orcamento', 'edit')) return fail(res, 403, 'Sem permissão para alterar o orçamento.');
      const resultado = criarVersaoValorGeralOrcamento(user, obra, body.valor, body.motivo);
      if (resultado.erro) return fail(res, resultado.status || 400, resultado.erro);
      await save();
      return sendJson(res, 201, { item: resultado.versao, versao: resultado.versao, valores: resultado.valores, obra: redigirRegistro(user, 'obras', obra) });
    }
    if (parts[3] === 'revisao' && method === 'POST') {
      if (!can(user, 'orcamento', 'create') && !can(user, 'orcamento', 'edit')) return fail(res, 403, 'Sem permissão para revisar o orçamento.');
      if (!Array.isArray(body.itens)) return fail(res, 400, 'Informe os itens do orçamento.');
      let dados = valoresObraOrcamento(obra.id);
      let orcamento = dados.orcamento;
      if (!orcamento) {
        orcamento = { id: uid(), obraId: obra.id, status: 'vigente', versaoVigenteId: null, valorContratado: 0, criadoEm: now(), criadoPor: user.nome };
        db.orcamentos.push(orcamento); dados = { ...dados, orcamento, versoes: [] };
      }
      const itens = body.itens.slice(0, 500).map((i, idx) => normalizarItemOrcamento(i, idx)).filter((i) => i.descricao || i.categoria);
      const numero = Math.max(0, ...dados.versoes.map((v) => v.numero)) + 1;
      const tipo = ['original', 'revisao', 'aditivo'].includes(body.tipo) ? body.tipo : (numero === 1 ? 'original' : 'revisao');
      const podeAprovar = can(user, 'orcamento', 'approve');
      const versao = { id: uid(), orcamentoId: orcamento.id, obraId: obra.id, numero, tipo, status: podeAprovar ? 'vigente' : 'rascunho', motivo: str(body.motivo, 500) || 'Revisão do orçamento.', autorId: user.id, autorNome: user.nome, criadoEm: now(), aprovadoEm: podeAprovar ? now() : null, aprovadoPor: podeAprovar ? user.nome : null, baseVersaoId: dados.vigente ? dados.vigente.id : null, itens, totais: totaisVersao(itens) };
      if (podeAprovar) for (const v of db.orcamentoVersoes.filter((x) => x.orcamentoId === orcamento.id && x.status === 'vigente')) v.status = 'substituida';
      db.orcamentoVersoes.push(versao);
      if (podeAprovar) sincronizarOrcamentoVigente(orcamento, versao);
      audit(user, 'orcamento.revisao', `${obra.nome}: versão ${numero} (${tipo}, ${versao.status}) no valor de ${versao.totais.preco}.`, { colecao: 'orcamentoVersoes', registroId: versao.id, alteracoes: diferencaVersoes(dados.vigente, versao).alterados });
      await save();
      const atualizado = valoresObraOrcamento(obra.id);
      return sendJson(res, 201, { item: versao, versao, valores: atualizado.valores, diferenca: diferencaVersoes(dados.vigente, versao) });
    }
  }
  if (parts[1] === 'orcamento-versoes' && parts[3] === 'aprovar' && method === 'POST') {
    if (!can(user, 'orcamento', 'approve')) return fail(res, 403, 'Sem permissão para aprovar orçamento.');
    const versao = db.orcamentoVersoes.find((v) => v.id === parts[2]);
    if (!versao) return fail(res, 404, 'Versão não encontrada.');
    if (!canAccessObra(user, versao.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    const orcamento = db.orcamentos.find((o) => o.id === versao.orcamentoId);
    if (!orcamento) return fail(res, 404, 'Orçamento não encontrado.');
    for (const v of db.orcamentoVersoes.filter((x) => x.orcamentoId === orcamento.id && x.status === 'vigente')) v.status = 'substituida';
    versao.status = 'vigente'; versao.aprovadoEm = now(); versao.aprovadoPor = user.nome;
    sincronizarOrcamentoVigente(orcamento, versao);
    audit(user, 'orcamento.aprovar', `Aprovou a versão ${versao.numero} do orçamento.`, { colecao: 'orcamentoVersoes', registroId: versao.id });
    await save();
    return sendJson(res, 200, { item: versao, versao, valores: valoresObraOrcamento(versao.obraId).valores });
  }

  /* Orçamento: previsto × realizado por item/categoria da obra.
   * O realizado da categoria é rateado entre os itens da mesma categoria
   * (proporcional ao previsto), para a soma dos itens nunca duplicar a despesa. */
  if (parts[1] === 'orcamento' && method === 'GET' && !parts[2]) {
    if (!can(user, 'orcamento')) return fail(res, 403, 'Sem permissão para o orçamento.');
    const base = filterByObra(user, db.orcamento);
    const grupos = new Map();
    for (const i of base) {
      const chave = `${i.obraId}|${String(i.categoria || '').toLowerCase()}`;
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(i);
    }
    const itens = [];
    for (const lista of grupos.values()) {
      const ref = lista[0];
      const despesasCat = db.lancamentos.filter((l) => l.tipo === 'despesa' && l.obraId === ref.obraId
        && String(l.categoria || '').toLowerCase() === String(ref.categoria || '').toLowerCase());
      const realizadoCategoria = somaLanc(despesasCat);
      const realizadoPagoCategoria = somaLanc(despesasCat.filter((l) => l.status === 'pago'));
      const previstoTotal = lista.reduce((a, i) => a + orcamentoValor(i), 0);
      let restante = realizadoCategoria; let restantePago = realizadoPagoCategoria;
      lista.forEach((i, idx) => {
        const previsto = orcamentoValor(i);
        const peso = previstoTotal > 0 ? previsto / previstoTotal : 1 / lista.length;
        const realizado = idx === lista.length - 1 ? round2(restante) : round2(realizadoCategoria * peso);
        const realizadoPago = idx === lista.length - 1 ? round2(restantePago) : round2(realizadoPagoCategoria * peso);
        restante = round2(restante - realizado); restantePago = round2(restantePago - realizadoPago);
        itens.push({ ...i, valorPrevisto: previsto, realizado, realizadoPago,
          realizadoCategoria, rateado: lista.length > 1,
          diferenca: round2(previsto - realizado),
          percentualConsumido: previsto > 0 ? Math.round((realizado / previsto) * 100) : 0 });
      });
    }
    const resumoPorObra = visibleObras(user).map((o) => {
      const lista = itens.filter((i) => i.obraId === o.id);
      const somaItens = round2(lista.reduce((a, i) => a + i.valorPrevisto, 0));
      const realizado = round2(lista.reduce((a, i) => a + i.realizado, 0));
      return { obraId: o.id, obraNome: o.nome, orcamentoGeral: num(o.orcamento), somaItens,
        diferencaGeralItens: round2(num(o.orcamento) - somaItens), realizado,
        saldoItens: round2(somaItens - realizado), saldoGeral: round2(num(o.orcamento) - realizado) };
    }).filter((o) => o.somaItens || o.orcamentoGeral);
    return sendJson(res, 200, { itens: itens.map((i) => redigirRegistro(user, 'orcamento', i)), resumoPorObra: user.cargo === 'comercial' || isRestricted(user) ? resumoPorObra.map(({ realizado, saldoItens, saldoGeral, ...resto }) => resto) : resumoPorObra });
  }

  /* Cotação escolhida: marca as demais do mesmo item/obra como recusadas */
  if (parts[1] === 'cotacoes' && parts[3] === 'escolher' && method === 'POST') {
    if (!can(user, 'cotacoes', 'approve')) return fail(res, 403, 'Sem permissão para escolher cotação.');
    const alvo = db.cotacoes.find((c) => c.id === parts[2]);
    if (!alvo) return fail(res, 404, 'Cotação não encontrada.');
    if (alvo.obraId && !canAccessObra(user, alvo.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    for (const c of db.cotacoes) {
      if (c.obraId === alvo.obraId && String(c.item).toLowerCase() === String(alvo.item).toLowerCase()) {
        c.status = c.id === alvo.id ? 'escolhida' : 'recusada';
      }
    }
    audit(user, 'cotacoes.escolher', `Escolheu cotação de "${alvo.item}" (${alvo.fornecedorNome || 'fornecedor'}).`);
    await save();
    return sendJson(res, 200, { item: alvo });
  }

  /* Medição aprovada gera conta a receber pelo valor líquido (uma única vez).
   * Marcar como paga reflete no lançamento correspondente, sem duplicar. */
  if (parts[1] === 'medicoes' && parts[3] === 'aprovar' && method === 'POST') {
    if (!can(user, 'medicoes', 'approve')) return fail(res, 403, 'Sem permissão para aprovar medição.');
    const med = db.medicoes.find((m) => m.id === parts[2]);
    if (!med) return fail(res, 404, 'Medição não encontrada.');
    if (med.obraId && !canAccessObra(user, med.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    aplicarMedicaoValores(med);
    if (!med.lancamentoId && med.valorLiquido > 0) {
      const obra = db.obras.find((o) => o.id === med.obraId);
      const lanc = { id: uid(), obraId: med.obraId || '', tipo: 'receita',
        descricao: `Medição ${med.titulo || med.periodo || ''}${obra ? ' — ' + obra.nome : ''}`.trim(),
        categoria: 'Medição', centroCusto: obra ? obra.nome : '', valor: med.valorLiquido,
        competencia: med.data || '', vencimento: med.data || '',
        pagoEm: '', status: 'pendente', fornecedorId: '', clienteId: obra ? (obra.clienteId || '') : '',
        natureza: '', comportamento: 'variavel', recorrente: 'nao',
        observacoes: `Bruto ${med.valorBruto}; retenção ${med.retencaoValor}; impostos ${med.impostosValor}; descontos ${med.descontosValor}; líquido ${med.valorLiquido}.`,
        conciliadoCom: null, criadoEm: now(), criadoPor: user.nome };
      db.lancamentos.push(lanc);
      med.lancamentoId = lanc.id;
    } else if (med.lancamentoId) {
      const lanc = db.lancamentos.find((l) => l.id === med.lancamentoId);
      if (lanc && lanc.status !== 'pago') lanc.valor = med.valorLiquido;
    }
    if (med.status !== 'paga') med.status = 'aprovada';
    audit(user, 'medicoes.aprovar', `Aprovou medição "${med.titulo || med.periodo}" (bruto ${med.valorBruto}, líquido ${med.valorLiquido}).`);
    await save();
    return sendJson(res, 200, { item: med });
  }

  /* Aditivo de contrato/escopo: impacto em valor e prazo, com histórico */
  if (parts[1] === 'contratos' && parts[3] === 'aditivos' && method === 'POST') {
    if (!can(user, 'contratos', 'create')) return fail(res, 403, 'Sem permissão para aditivar contrato.');
    const contrato = db.contratos.find((c) => c.id === parts[2]);
    if (!contrato) return fail(res, 404, 'Contrato não encontrado.');
    if (contrato.obraId && !canAccessObra(user, contrato.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    const descricao = str(body.descricao, 500);
    if (!descricao) return fail(res, 400, 'Descreva o aditivo.');
    if (contrato.valorOriginal === undefined) contrato.valorOriginal = num(contrato.valor);
    contrato.aditivos = contrato.aditivos || [];
    const aditivo = { id: uid(), descricao, data: str(body.data, 10) || hojeIso(),
      valorImpacto: round2(num(body.valorImpacto)), prazoDias: Math.round(num(body.prazoDias)),
      criadoEm: now(), criadoPor: user.nome };
    contrato.aditivos.push(aditivo);
    contrato.valor = round2(num(contrato.valor) + aditivo.valorImpacto);
    if (aditivo.prazoDias && dataValida(contrato.dataFim)) {
      const d = new Date(`${contrato.dataFim}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + aditivo.prazoDias);
      contrato.dataFim = d.toISOString().slice(0, 10);
    }
    audit(user, 'contratos.aditivo', `${contrato.titulo}: aditivo "${descricao}" (${aditivo.valorImpacto}, ${aditivo.prazoDias} dias).`);
    await save();
    return sendJson(res, 201, { item: contrato, aditivo });
  }

  if (parts[1] === 'contratos' && parts[3] === 'aditivos' && parts[4] && ['PATCH', 'DELETE'].includes(method)) {
    if (!can(user, 'contratos', method === 'DELETE' ? 'delete' : 'edit')) return fail(res, 403, 'Sem permissão para alterar aditivo.');
    const contrato = db.contratos.find((c) => c.id === parts[2]);
    if (!contrato) return fail(res, 404, 'Contrato não encontrado.');
    if (contrato.obraId && !canAccessObra(user, contrato.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    contrato.aditivos = contrato.aditivos || [];
    const aditivo = contrato.aditivos.find((a) => a.id === parts[4]);
    if (!aditivo) return fail(res, 404, 'Aditivo não encontrado.');
    const antesAditivo = JSON.parse(JSON.stringify(aditivo));
    if (method === 'DELETE') {
      contrato.aditivos = contrato.aditivos.filter((a) => a.id !== aditivo.id);
      contrato.valor = round2(num(contrato.valorOriginal ?? contrato.valor) + contrato.aditivos.reduce((acc, a) => acc + num(a.valorImpacto), 0));
      audit(user, 'contratos.aditivo.excluir', `${contrato.titulo}: excluiu aditivo "${aditivo.descricao}".`, { colecao: 'contratos', registroId: contrato.id, alteracoes: diffRegistros(antesAditivo, {}) });
      await save();
      return sendJson(res, 200, { ok: true, item: redigirRegistro(user, 'contratos', contrato) });
    }
    if (body.descricao !== undefined) aditivo.descricao = str(body.descricao, 500);
    if (body.data !== undefined) aditivo.data = str(body.data, 10);
    if (body.valorImpacto !== undefined) aditivo.valorImpacto = round2(num(body.valorImpacto));
    if (body.prazoDias !== undefined) aditivo.prazoDias = Math.round(num(body.prazoDias));
    if (!aditivo.descricao) return fail(res, 400, 'Descreva o aditivo.');
    contrato.valor = round2(num(contrato.valorOriginal ?? contrato.valor) + contrato.aditivos.reduce((acc, a) => acc + num(a.valorImpacto), 0));
    aditivo.alteradoEm = now(); aditivo.alteradoPor = user.nome;
    audit(user, 'contratos.aditivo.alterar', `${contrato.titulo}: alterou aditivo "${aditivo.descricao}".`, { colecao: 'contratos', registroId: contrato.id, alteracoes: diffRegistros(antesAditivo, aditivo) });
    await save();
    return sendJson(res, 200, { item: redigirRegistro(user, 'contratos', contrato), aditivo });
  }

  /* Documentos da obra com arquivo (PDF/foto) */
  if (parts[1] === 'documentos' && method === 'POST') {
    if (!can(user, 'documentos', 'create')) return fail(res, 403, 'Sem permissão para enviar documentos.');
    const obra = db.obras.find((o) => o.id === body.obraId);
    if (!obra) return fail(res, 400, 'Selecione uma obra válida.');
    if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (!str(body.titulo, 200)) return fail(res, 400, 'Informe o título do documento.');
    const arquivo = body.arquivoDataUrl ? saveDocument(body.arquivoDataUrl) : null;
    const doc = { id: uid(), obraId: obra.id, titulo: str(body.titulo, 200), tipo: str(body.tipo, 80) || 'outro',
      numero: str(body.numero, 120), responsavel: str(body.responsavel, 160), validade: str(body.validade, 10),
      statusDocumento: str(body.statusDocumento, 60) || 'vigente', revisao: str(body.revisao, 60),
      observacoes: str(body.observacoes, 2000), arquivo,
      arquivoNome: str(body.arquivoNome, 200), criadoEm: now(), criadoPor: user.nome };
    db.documentos.push(doc);
    audit(user, 'documentos.criar', `${obra.nome}: documento "${doc.titulo}".`);
    await save();
    return sendJson(res, 201, { item: doc });
  }

  /* Cronograma avançado / Gantt */
  if (parts[1] === 'cronograma' && method === 'GET') {
    if (!can(user, 'cronograma')) return fail(res, 403, 'Sem permissão para o cronograma.');
    return sendJson(res, 200, cronogramaData(user));
  }

  /* Indicadores / BI */
  if (parts[1] === 'indicadores' && parts[2] === 'exportar.csv' && method === 'GET') {
    if (!can(user, 'indicadores', 'export')) return fail(res, 403, 'Sem permissão para indicadores.');
    const ind = indicadoresData(user);
    return sendCsv(res, 'indicadores-j4.csv', [
      ['Obra', 'Progresso %', 'Orçamento', 'Receitas', 'Despesas', 'Resultado', 'Margem %', 'Área m²', 'Custo por m²'],
      ...ind.porObra.map((o) => [o.obraNome, o.progresso, o.orcamento, o.receitas, o.despesas, o.resultado, o.margemPercentual ?? '', o.areaM2, o.custoM2 ?? '']),
      [], ['Propostas ganhas', ind.propostas.ganhas], ['Propostas perdidas', ind.propostas.perdidas],
      ['Taxa de conversão %', ind.propostas.taxaConversaoPercentual ?? ''],
      ['Ticket médio propostas aprovadas', ind.empresa.ticketMedioPropostasAprovadas ?? 'sem base suficiente'],
      ['Break-even mensal', ind.empresa.breakEven.mensal ?? 'sem base suficiente'],
      ['Burn rate mensal', ind.empresa.burnRateMensal ?? 'sem base suficiente'],
      ['Runway (meses)', ind.empresa.runwayMeses ?? ''],
      ['Dinheiro em conta hoje (saldo bancário)', ind.empresa.saldoBancario.dinheiroEmContaHoje],
      ['Recebido historicamente (não é saldo disponível)', ind.empresa.saldoBancario.recebidoHistorico],
      ['A receber', ind.empresa.saldoBancario.aReceber],
      ['Etapas atrasadas', ind.cronograma.etapasAtrasadas], ['Atraso médio (dias)', ind.cronograma.atrasoMedioDias],
      ['Estoque crítico', ind.estoqueCritico], ['Contas vencidas (qtd)', ind.contasVencidas.quantidade],
      ['Contas vencidas (valor)', ind.contasVencidas.valor],
      [], ['Ciclo de conversão de caixa (dias)', ind.cicloCaixa.cicloDias ?? ''],
      ['Prazo médio de recebimento (dias)', ind.cicloCaixa.pmr.dias ?? ''],
      ['Prazo médio de pagamento (dias)', ind.cicloCaixa.pmp.dias ?? ''],
      ['Prazo de estoque (dias)', ind.cicloCaixa.estoque.prazoDias ?? ''],
      ['Capital preso', ind.cicloCaixa.capitalPreso],
      ...ind.cicloCaixa.buracos.map((b) => [`Buraco projetado ${b.dias} dias`, b.buraco]),
      [], ['Capital preso por obra', 'A receber', 'Estoque', 'A pagar', 'Capital preso', 'Prazo recebimento (dias)'],
      ...ind.cicloCaixa.porObra.map((o) => [o.obraNome, o.aReceber, o.estoqueValor, o.aPagar, o.capitalPreso, o.prazoRecebimentoDias ?? '']),
    ]);
  }
  if (parts[1] === 'indicadores' && method === 'GET') {
    if (!can(user, 'indicadores')) return fail(res, 403, 'Sem permissão para indicadores.');
    return sendJson(res, 200, indicadoresData(user));
  }

  /* Financeiro avançado: DRE, projetado, contas, exportação */
  if (parts[1] === 'financeiro' && parts[2] === 'dre' && method === 'GET') {
    if (!can(user, 'financeiro')) return fail(res, 403, 'Sem permissão para o financeiro.');
    return sendJson(res, 200, dreData(url.searchParams.get('inicio') || '', url.searchParams.get('fim') || '', url.searchParams.get('obraId') || ''));
  }
  if (parts[1] === 'financeiro' && parts[2] === 'exportar.csv' && method === 'GET') {
    if (!can(user, 'financeiro', 'export')) return fail(res, 403, 'Sem permissão para o financeiro.');
    const obraNomeCsv = (id) => (db.obras.find((o) => o.id === id) || {}).nome || '';
    return sendCsv(res, 'lancamentos-j4.csv', [
      ['Descrição', 'Tipo', 'Categoria', 'Centro de custo', 'Obra', 'Valor', 'Competência', 'Vencimento', 'Pago em', 'Status', 'OPEX/CAPEX', 'Fixo/Variável', 'Recorrente', 'Parcela', 'Valor total parcelado', 'Observações'],
      ...db.lancamentos.map((l) => [l.descricao, l.tipo, l.categoria || '', l.centroCusto || '', obraNomeCsv(l.obraId), l.tipo === 'ajuste_saldo' ? num(l.valor) : Math.abs(l.valor), l.competencia || '', l.vencimento || '', l.pagoEm || '', l.status, l.natureza || '', l.comportamento || '', l.recorrente || '', l.grupoParcelamentoId ? (l.parcelaTipo === 'entrada' ? 'Entrada' : `Parcela ${l.parcelaNumero}/${l.parcelaTotal}`) : '', l.valorTotalParcelamento || '', l.observacoes || '']),
    ]);
  }

  /* Composições: custo calculado + importação CSV (tabelas do usuário) */
  if (parts[1] === 'composicoes' && parts[2] === 'importar-csv' && method === 'POST') {
    if (!can(user, 'composicoes', 'create')) return fail(res, 403, 'Sem permissão para importar composições.');
    const linhas = parseCsv(body.conteudo);
    if (!linhas.length) return fail(res, 400, 'CSV vazio ou sem cabeçalho. Use: codigo;nome;unidade;fonte;tipoItem;descricaoItem;unidadeItem;coeficiente;precoUnitario');
    const porChave = new Map();
    for (const l of linhas) {
      const nome = str(l.nome || l.composicao || l.descricao, 300);
      if (!nome) continue;
      const chave = `${l.codigo || ''}|${nome.toLowerCase()}`;
      if (!porChave.has(chave)) {
        porChave.set(chave, { id: uid(), codigo: str(l.codigo, 60), nome, unidade: str(l.unidade, 30),
          fonte: str(l.fonte || body.fonte || 'Importado por CSV', 120), observacoes: '', itens: [], criadoEm: now(), criadoPor: user.nome });
      }
      const descricaoItem = str(l.descricaoitem || l.item || '', 300);
      if (descricaoItem) {
        porChave.get(chave).itens.push({ tipo: ['insumo', 'mao_obra', 'equipamento'].includes(l.tipoitem) ? l.tipoitem : 'insumo',
          descricao: descricaoItem, unidade: str(l.unidadeitem, 30), coeficiente: csvNum(l.coeficiente), precoUnitario: csvNum(l.precounitario || l.preco) });
      } else if (l.precounitario || l.preco) {
        porChave.get(chave).itens.push({ tipo: 'insumo', descricao: nome, unidade: str(l.unidade, 30), coeficiente: 1, precoUnitario: csvNum(l.precounitario || l.preco) });
      }
    }
    const novas = [...porChave.values()];
    if (!novas.length) return fail(res, 400, 'Nenhuma composição válida no CSV.');
    db.composicoes.push(...novas);
    audit(user, 'composicoes.importar', `Importou ${novas.length} composições por CSV.`);
    await save();
    return sendJson(res, 201, { importadas: novas.length, itens: novas.map(withComposicaoCusto) });
  }
  if (parts[1] === 'composicoes' && method === 'GET' && !parts[2]) {
    if (!can(user, 'composicoes')) return fail(res, 403, 'Sem permissão para composições.');
    return sendJson(res, 200, { itens: db.composicoes.map(withComposicaoCusto).map((i) => redigirRegistro(user, 'composicoes', i)) });
  }

  /* Orçamento detalhado: curva ABC + importação CSV */
  if (parts[1] === 'orcamento' && parts[2] === 'curva-abc' && method === 'GET') {
    if (!can(user, 'orcamento')) return fail(res, 403, 'Sem permissão para o orçamento.');
    return sendJson(res, 200, { itens: curvaAbc(url.searchParams.get('obraId') || '') });
  }
  if (parts[1] === 'orcamento' && parts[2] === 'importar-csv' && method === 'POST') {
    if (!can(user, 'orcamento', 'create')) return fail(res, 403, 'Sem permissão para importar orçamento.');
    const obra = db.obras.find((o) => o.id === body.obraId);
    if (!obra) return fail(res, 400, 'Selecione uma obra válida.');
    if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    const linhas = parseCsv(body.conteudo);
    const novos = [];
    for (const l of linhas) {
      const descricao = str(l.descricao || l.nome || l.item, 300);
      const categoria = str(l.categoria || 'Importado', 120);
      if (!descricao && !l.categoria) continue;
      const item = { id: uid(), obraId: obra.id, categoria, descricao, codigo: str(l.codigo, 60),
        composicaoId: '', unidade: str(l.unidade, 30), quantidade: csvNum(l.quantidade || 1),
        precoUnitario: csvNum(l.precounitario || l.preco || l.valorunitario),
        bdiPercentual: csvNum(l.bdi || body.bdiPercentual || 0), valorPrevisto: csvNum(l.valorprevisto || l.valor || l.total),
        criadoEm: now(), criadoPor: user.nome };
      item.valorPrevisto = orcamentoValor(item);
      novos.push(item);
    }
    if (!novos.length) return fail(res, 400, 'Nenhum item válido. Use cabeçalho: categoria;descricao;unidade;quantidade;precoUnitario;bdi');
    db.orcamento.push(...novos);
    audit(user, 'orcamento.importar', `${obra.nome}: importou ${novos.length} itens de orçamento por CSV.`);
    await save();
    return sendJson(res, 201, { importados: novos.length, itens: novos });
  }

  /* CRM: converter oportunidade em cliente + proposta */
  if (parts[1] === 'oportunidades' && parts[3] === 'converter' && method === 'POST') {
    if (!can(user, 'crm', 'edit')) return fail(res, 403, 'Sem permissão para o comercial/CRM.');
    const op = db.oportunidades.find((o) => o.id === parts[2]);
    if (!op) return fail(res, 404, 'Oportunidade não encontrada.');
    let cliente = op.clienteId ? db.clientes.find((c) => c.id === op.clienteId) : null;
    if (!cliente) {
      cliente = { id: uid(), nome: op.contato || op.nome, documento: '', telefone: op.telefone || '', email: op.email || '',
        endereco: '', observacoes: `Origem CRM: ${op.origem || ''}`, criadoEm: now(), criadoPor: user.nome };
      db.clientes.push(cliente); op.clienteId = cliente.id;
    }
    let proposta = op.propostaId ? db.propostas.find((p) => p.id === op.propostaId) : null;
    if (!proposta) {
      proposta = { id: uid(), clienteId: cliente.id, clienteNome: cliente.nome, titulo: op.nome,
        descricao: op.observacoes || '', valor: Math.abs(num(op.valor)), status: 'pendente', validade: '',
        criadoEm: now(), criadoPor: user.nome };
      db.propostas.push(proposta); op.propostaId = proposta.id;
    }
    op.etapaFunil = 'proposta';
    audit(user, 'crm.converter', `Oportunidade "${op.nome}" virou cliente e proposta.`);
    await save();
    return sendJson(res, 200, { item: op, cliente, proposta });
  }

  /* Checklist com itens: concluir gera pendências dos não conformes */
  if (parts[1] === 'checklists' && method === 'POST' && !parts[2]) {
    if (!can(user, 'qualidade', 'create')) return fail(res, 403, 'Sem permissão para qualidade/segurança.');
    const obra = db.obras.find((o) => o.id === body.obraId);
    if (!obra) return fail(res, 400, 'Selecione uma obra válida.');
    if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    const itensCheck = Array.isArray(body.itens) ? body.itens.filter((i) => i && i.descricao).slice(0, 100).map((i) => ({
      descricao: str(i.descricao, 300),
      resultado: ['conforme', 'nao_conforme', 'na'].includes(i.resultado) ? i.resultado : 'conforme',
      observacao: str(i.observacao, 500),
    })) : [];
    const check = { id: uid(), obraId: obra.id, titulo: str(body.titulo, 200) || 'Checklist', tipo: str(body.tipo, 60) || 'qualidade',
      data: str(body.data, 10) || hojeIso(), responsavel: str(body.responsavel, 120), status: str(body.status, 60) || 'concluido',
      observacoes: str(body.observacoes, 2000), itens: itensCheck, criadoEm: now(), criadoPor: user.nome };
    db.checklists.push(check);
    let pendenciasCriadas = 0;
    for (const i of itensCheck.filter((x) => x.resultado === 'nao_conforme')) {
      db.pendencias.push({ id: uid(), obraId: obra.id, checklistId: check.id, titulo: i.descricao,
        descricao: i.observacao || `Não conformidade no checklist "${check.titulo}".`, responsavel: check.responsavel,
        prazo: str(body.prazoPendencias, 10), prioridade: 'alta', status: 'aberta', criadoEm: now(), criadoPor: user.nome });
      pendenciasCriadas += 1;
    }
    audit(user, 'qualidade.checklist', `${obra.nome}: checklist "${check.titulo}" (${pendenciasCriadas} pendências).`);
    await save();
    return sendJson(res, 201, { item: check, pendenciasCriadas });
  }

  /* Financeiro parcelado: entrada (opcional) + parcelas individuais. */
  if (parts[1] === 'lancamentos' && parts[2] === 'parcelado' && method === 'POST') {
    if (!can(user, 'financeiro', 'create')) return fail(res, 403, 'Sem permissão para criar lançamento parcelado.');
    const chaveIdempotencia = str(body.idempotencyKey || req.headers['idempotency-key'] || '', 120);
    if (chaveIdempotencia) {
      db.idempotencia = db.idempotencia || {};
      const grupoAnterior = db.idempotencia[`lancamentos-parcelado:${chaveIdempotencia}`];
      if (grupoAnterior) {
        const existentes = db.lancamentos.filter((l) => l.grupoParcelamentoId === grupoAnterior);
        if (existentes.length) return sendJson(res, 200, { grupoParcelamentoId: grupoAnterior, itens: existentes.map((l) => redigirRegistro(user, 'lancamentos', l)), idempotente: true });
      }
    }
    const refInvalida = validarReferenciasTenant(body);
    if (refInvalida) return fail(res, 400, `Referência não encontrada nesta empresa: ${refInvalida}.`);
    const base = pickFields(COLLECTIONS.lancamentos, body);
    base.tipo = ['receita', 'despesa'].includes(base.tipo) ? base.tipo : '';
    const valorTotal = round2(Math.abs(num(body.valorTotal !== undefined ? body.valorTotal : body.valor)));
    const entradaValor = round2(Math.abs(num(body.entradaValor)));
    const quantidade = Math.trunc(num(body.quantidadeParcelas));
    const intervaloMeses = Math.min(12, Math.max(1, Math.trunc(num(body.intervaloMeses) || 1)));
    const primeiroVencimento = str(body.primeiroVencimento || body.vencimento, 10);
    if (!base.descricao) return fail(res, 400, 'Informe a descrição.');
    if (!base.tipo) return fail(res, 400, 'Parcelamento é para conta a pagar ou a receber.');
    if (!(valorTotal > 0)) return fail(res, 400, 'Informe o valor total maior que zero.');
    if (quantidade < 1 || quantidade > 120) return fail(res, 400, 'Informe de 1 a 120 parcelas.');
    if (entradaValor >= valorTotal) return fail(res, 400, 'A entrada precisa ser menor que o valor total.');
    if (base.obraId && !canAccessObra(user, base.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    let parcelasEntrada = Array.isArray(body.parcelas) ? body.parcelas : null;
    if (parcelasEntrada && parcelasEntrada.length !== quantidade) return fail(res, 400, 'A lista de parcelas não confere com a quantidade informada.');
    if (!parcelasEntrada) {
      if (!dataIsoValida(primeiroVencimento)) return fail(res, 400, 'Informe o primeiro vencimento.');
      const valores = dividirCentavos(round2(valorTotal - entradaValor), quantidade);
      parcelasEntrada = valores.map((valor, i) => ({ valor, vencimento: somarMesesIso(primeiroVencimento, i * intervaloMeses), status: 'pendente', pagoEm: '' }));
    }
    const parcelasNormalizadas = parcelasEntrada.map((parcela, i) => ({
      valor: round2(Math.abs(num(parcela && parcela.valor))),
      vencimento: str(parcela && parcela.vencimento, 10),
      status: parcela && parcela.status === 'pago' ? 'pago' : 'pendente',
      pagoEm: str(parcela && parcela.pagoEm, 10),
      numero: i + 1,
    }));
    if (parcelasNormalizadas.some((parcela) => !(parcela.valor > 0) || !dataIsoValida(parcela.vencimento)
      || (parcela.pagoEm && !dataIsoValida(parcela.pagoEm)))) {
      return fail(res, 400, 'Cada parcela precisa de valor maior que zero e vencimento válido.');
    }
    const somaParcelas = round2(parcelasNormalizadas.reduce((a, parcela) => a + parcela.valor, 0) + entradaValor);
    if (Math.abs(somaParcelas - valorTotal) > 0.005) {
      return fail(res, 400, `Entrada + parcelas somam ${somaParcelas.toFixed(2)}, diferente do valor total ${valorTotal.toFixed(2)}.`);
    }
    const entradaVencimento = str(body.entradaVencimento || primeiroVencimento || parcelasNormalizadas[0].vencimento, 10);
    const entradaPagoEm = str(body.entradaPagoEm, 10);
    if (entradaValor > 0 && (!dataIsoValida(entradaVencimento) || (entradaPagoEm && !dataIsoValida(entradaPagoEm)))) {
      return fail(res, 400, 'Informe vencimento válido para a entrada.');
    }
    if (base.competencia && !dataIsoValida(base.competencia)) return fail(res, 400, 'Data inválida em competencia.');
    const grupoParcelamentoId = uid();
    const criarItem = (dados) => prepararLancamentoFinanceiro({
      id: uid(), ...base, valor: dados.valor, vencimento: dados.vencimento,
      status: dados.status, pagoEm: dados.pagoEm || '', conciliadoCom: null,
      grupoParcelamentoId, parcelaNumero: dados.numero, parcelaTotal: quantidade,
      parcelaTipo: dados.parcelaTipo, valorTotalParcelamento: valorTotal,
      criadoEm: now(), criadoPor: user.nome,
    });
    const itens = [];
    if (entradaValor > 0) {
      itens.push(criarItem({ valor: entradaValor, vencimento: entradaVencimento, numero: 0, parcelaTipo: 'entrada',
        status: body.entradaStatus === 'pago' || body.entradaPaga ? 'pago' : 'pendente', pagoEm: entradaPagoEm }));
    }
    for (const parcela of parcelasNormalizadas) itens.push(criarItem({ ...parcela, parcelaTipo: 'parcela' }));
    db.lancamentos.push(...itens);
    if (chaveIdempotencia) { db.idempotencia = db.idempotencia || {}; db.idempotencia[`lancamentos-parcelado:${chaveIdempotencia}`] = grupoParcelamentoId; }
    audit(user, 'lancamentos.parcelado.criar',
      `Criou "${base.descricao}" parcelado em ${quantidade}x${entradaValor > 0 ? ' com entrada' : ''}, total ${valorTotal.toFixed(2)}.`,
      { colecao: 'lancamentos', registroId: grupoParcelamentoId, alteracoes: diffRegistros({}, { descricao: base.descricao, tipo: base.tipo, valorTotal, entradaValor, quantidadeParcelas: quantidade, intervaloMeses, primeiroVencimento: parcelasNormalizadas[0].vencimento }) });
    await save();
    return sendJson(res, 201, { grupoParcelamentoId, itens: itens.map((l) => redigirRegistro(user, 'lancamentos', l)), valorTotal });
  }

  /* Editar/excluir o conjunto parcelado sem tocar valor/vencimento/status
   * individuais de cada parcela. */
  if (parts[1] === 'lancamentos' && parts[2] === 'parcelamento' && parts[3] && ['PATCH', 'DELETE'].includes(method)) {
    if (!can(user, 'financeiro', method === 'DELETE' ? 'delete' : 'edit')) return fail(res, 403, 'Sem permissão para esta ação no Financeiro.');
    const itensGrupo = db.lancamentos.filter((l) => l.grupoParcelamentoId === parts[3]);
    if (!itensGrupo.length) return fail(res, 404, 'Parcelamento não encontrado.');
    if (itensGrupo.some((l) => l.obraId && !canAccessObra(user, l.obraId))) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (method === 'DELETE') {
      for (const itemGrupo of itensGrupo) {
        if (itemGrupo.conciliadoCom) {
          const tx = db.transacoesBanco.find((x) => x.id === itemGrupo.conciliadoCom);
          if (tx) { tx.conciliada = false; tx.lancamentoId = null; }
        }
      }
      const idsGrupo = new Set(itensGrupo.map((l) => l.id));
      db.lancamentos = db.lancamentos.filter((l) => !idsGrupo.has(l.id));
      const excluido = moverParaLixeira(user, 'lancamentos', itensGrupo[0], { itensGrupo: JSON.parse(JSON.stringify(itensGrupo)) });
      audit(user, 'lancamentos.parcelado.excluir', `Excluiu o parcelamento "${itensGrupo[0].descricao}" (${itensGrupo.length} lançamentos).`,
        { colecao: 'lancamentos', registroId: parts[3], alteracoes: diffRegistros({ descricao: itensGrupo[0].descricao, quantidade: itensGrupo.length }, {}) });
      await save();
      return sendJson(res, 200, { ok: true, excluidos: itensGrupo.length, lixeiraId: excluido.id, desfazer: `/api/lixeira/${excluido.id}/restaurar` });
    }
    const refInvalida = validarReferenciasTenant(body);
    if (refInvalida) return fail(res, 400, `Referência não encontrada nesta empresa: ${refInvalida}.`);
    const camposComuns = ['obraId', 'descricao', 'categoria', 'centroCusto', 'contaBancariaId', 'competencia',
      'fornecedorId', 'clienteId', 'natureza', 'comportamento', 'recorrente', 'observacoes'];
    const changes = {};
    for (const campo of camposComuns) if (body[campo] !== undefined) changes[campo] = str(body[campo], campo === 'observacoes' ? 2000 : 300);
    if (changes.descricao !== undefined && !changes.descricao) return fail(res, 400, 'Informe a descrição.');
    if (changes.competencia && !dataIsoValida(changes.competencia)) return fail(res, 400, 'Data inválida em competencia.');
    if (changes.obraId && !canAccessObra(user, changes.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    const antesGrupo = { ...itensGrupo[0] };
    for (const itemGrupo of itensGrupo) {
      Object.assign(itemGrupo, changes);
      normalizarLancamento(itemGrupo);
      itemGrupo.alteradoEm = now(); itemGrupo.alteradoPor = user.nome;
    }
    audit(user, 'lancamentos.parcelado.alterar', `Alterou o conjunto parcelado "${itensGrupo[0].descricao}" (${itensGrupo.length} lançamentos).`,
      { colecao: 'lancamentos', registroId: parts[3], alteracoes: diffRegistros(antesGrupo, itensGrupo[0]) });
    await save();
    return sendJson(res, 200, { itens: itensGrupo.map((l) => redigirRegistro(user, 'lancamentos', l)) });
  }

  /* Baixa parcial: separa o valor baixado e mantém o restante pendente,
   * preservando o total (sem duplicar nem sumir centavos). */
  if (parts[1] === 'lancamentos' && parts[3] === 'baixa-parcial' && method === 'POST') {
    if (!can(user, 'financeiro', 'edit')) return fail(res, 403, 'Sem permissão para baixar lançamento.');
    const original = db.lancamentos.find((l) => l.id === parts[2]);
    if (!original) return fail(res, 404, 'Lançamento não encontrado.');
    if (original.obraId && !canAccessObra(user, original.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (!['receita', 'despesa'].includes(original.tipo) || original.status === 'pago') {
      return fail(res, 400, 'Baixa parcial é para conta a pagar/receber ainda pendente.');
    }
    const valorBaixa = round2(Math.abs(num(body.valor)));
    const pagoEm = str(body.pagoEm, 10) || hojeIso();
    if (!(valorBaixa > 0) || valorBaixa >= round2(Math.abs(num(original.valor)))) {
      return fail(res, 400, 'Informe um valor parcial maior que zero e menor que o saldo do lançamento.');
    }
    if (!dataIsoValida(pagoEm)) return fail(res, 400, 'Informe uma data válida para a baixa.');
    const antesBaixa = JSON.parse(JSON.stringify(original));
    const baixado = prepararLancamentoFinanceiro({
      ...JSON.parse(JSON.stringify(original)), id: uid(), valor: valorBaixa, status: 'pago', pagoEm,
      conciliadoCom: null, parcelaTipo: original.grupoParcelamentoId ? 'baixa_parcial' : original.parcelaTipo || '',
      observacoes: [original.observacoes, 'Baixa parcial registrada no sistema.'].filter(Boolean).join('\n'),
      criadoEm: now(), criadoPor: user.nome,
    });
    delete baixado.seedId;
    original.valor = round2(Math.abs(num(original.valor)) - valorBaixa);
    original.alteradoEm = now(); original.alteradoPor = user.nome;
    db.lancamentos.push(baixado);
    audit(user, 'lancamentos.baixa-parcial', `Baixa parcial de ${valorBaixa.toFixed(2)} em "${original.descricao}"; restante ${original.valor.toFixed(2)}.`,
      { colecao: 'lancamentos', registroId: original.id, alteracoes: diffRegistros(antesBaixa, original) });
    await save();
    return sendJson(res, 201, { item: redigirRegistro(user, 'lancamentos', original), baixado: redigirRegistro(user, 'lancamentos', baixado) });
  }

  /* Resumo quinzenal de escala/diárias: RH e Financeiro. */
  if (parts[1] === 'diarias' && parts[2] === 'resumo' && method === 'GET') {
    if (!podeVerSensivel(user, 'rh') && user.cargo !== 'dono') return fail(res, 403, 'Sem permissão para este módulo.');
    return sendJson(res, 200, resumoDiarias());
  }

  /* Coleções genéricas com permissão por módulo */
  const cfg = COLLECTIONS[parts[1]];
  if (cfg) {
    const collection = db[parts[1]];
    if (method === 'GET') {
      if (!can(user, cfg.module)) return fail(res, 403, 'Sem permissão para este módulo.');
      let itens = parts[1] === 'obras' ? visibleObras(user) : filterByObra(user, collection);
      if (parts[1] === 'compras') itens = itens.map(compraLeadTime);
      if (parts[1] === 'documentos') itens = itens.filter((d) => !d.restrito || podeVerDocumentoRestrito(user)).map(documentoEnriquecido);
      if (parts[1] === 'medicoes') itens = itens.map((m) => ({ ...m, ...medicaoValores(m) }));
      if (parts[1] === 'presencas') itens = itens.map((x) => ({ ...x, valorTotal: round2(num(x.diariaValor) + num(x.transporteValor)) }));
      if (parts[1] === 'fornecedores') {
        const desempenho = desempenhoFornecedores();
        itens = itens.map((f) => ({ ...f, desempenho: desempenho.find((d) => d.nome === f.nome) || null }));
      }
      if (parts[1] === 'contratos') itens = itens.map((c) => ({ ...c, valorOriginal: c.valorOriginal ?? c.valor, aditivos: c.aditivos || [] }));
      itens = itens.map((i) => redigirRegistro(user, parts[1], i));
      const limite = Math.min(500, Math.max(0, Number(url.searchParams.get('limite') || 0)));
      const deslocamento = Math.max(0, Number(url.searchParams.get('deslocamento') || 0));
      const total = itens.length;
      if (limite) itens = itens.slice(deslocamento, deslocamento + limite);
      return sendJson(res, 200, { itens, total, limite: limite || total, deslocamento });
    }
    if (!can(user, cfg.module, method === 'POST' ? 'create' : method === 'DELETE' ? 'delete' : 'edit')) return fail(res, 403, 'Sem permissão para esta ação neste módulo.');
    if (method === 'POST') {
      const chaveIdempotencia = str(body.idempotencyKey || req.headers['idempotency-key'] || '', 120);
      if (chaveIdempotencia) {
        db.idempotencia = db.idempotencia || {};
        const anterior = db.idempotencia[`${parts[1]}:${chaveIdempotencia}`];
        if (anterior) {
          const existente = collection.find((i) => i.id === anterior);
          if (existente) return sendJson(res, 200, { item: redigirRegistro(user, parts[1], existente), idempotente: true });
        }
      }
      const refInvalida = validarReferenciasTenant(body);
      if (refInvalida) return fail(res, 400, `Referência não encontrada nesta empresa: ${refInvalida}.`);
      if (parts[1] === 'metas') {
        const mesMeta = str(body.mes, 7) || hojeIso().slice(0, 7);
        const existente = db.metas.find((m) => m.mes === mesMeta);
        if (existente) {
          Object.assign(existente, pickFields(cfg, { ...body, mes: mesMeta }));
          existente.alteradoEm = now(); existente.alteradoPor = user.nome;
          audit(user, 'metas.alterar', `Atualizou a meta de ${mesMeta}.`);
          await save();
          return sendJson(res, 200, { item: existente });
        }
      }
      if (parts[1] === 'presencas') normalizarDiaria(body, user);
      const item = { id: uid(), ...pickFields(cfg, body), criadoEm: now(), criadoPor: user.nome };
      if (parts[1] === 'presencas') { const erroDiaria = validarDiaria(body, null); if (erroDiaria) return fail(res, 400, erroDiaria); }
      if (parts[1] === 'obras' && Array.isArray(body.enderecos)) item.enderecos = body.enderecos.map((e) => str(e, 300)).filter(Boolean);
      if (parts[1] === 'obras') item.etapas = Array.isArray(body.etapas)
        ? body.etapas.filter((e) => e && e.nome).map((e) => ({ id: uid(), nome: str(e.nome, 160), percentual: Math.min(100, Math.max(0, num(e.percentual))), responsavel: str(e.responsavel, 120), dataInicio: str(e.dataInicio, 10), dataFim: str(e.dataFim, 10), status: str(e.status, 60) || 'em andamento', dependeDeId: str(e.dependeDeId, 80), dependeDeNome: str(e.dependeDeNome, 160) }))
        : [];
      if (item.obraId && !canAccessObra(user, item.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
      if (parts[1] === 'compras') { item.status = 'solicitada'; item.solicitadoPor = user.nome; }
      if (parts[1] === 'cotacoes' && !item.status) item.status = 'aberta';
      if (parts[1] === 'tarefas' && !item.status) item.status = 'pendente';
      if (parts[1] === 'medicoes' && !item.status) item.status = 'pendente';
      if (parts[1] === 'composicoes') item.itens = normalizeComposicaoItens(body.itens);
      if (parts[1] === 'oportunidades' && !item.etapaFunil) item.etapaFunil = 'novo_lead';
      if (parts[1] === 'contratos') { if (!item.statusAssinatura) item.statusAssinatura = 'pendente'; if (!item.status) item.status = 'vigente'; item.valor = Math.abs(num(item.valor)); }
      if (parts[1] === 'pendencias' && !item.status) item.status = 'aberta';
      if (parts[1] === 'assistencias') { if (!item.status) item.status = 'aberta'; if (!item.dataAbertura) item.dataAbertura = hojeIso(); if (item.nps === 0 && body.nps === '') item.nps = ''; }
      if (parts[1] === 'metas' && !item.mes) item.mes = hojeIso().slice(0, 7);
      if (parts[1] === 'contratos') { item.valorOriginal = Math.abs(num(item.valor)); item.aditivos = []; }
      if (parts[1] === 'medicoes') aplicarMedicaoValores(item);
      if (parts[1] === 'rh' && item.desligamento && !item.status) item.status = 'desligado';
      if (parts[1] === 'presencas' && !item.status) item.status = 'presente';
      if (parts[1] === 'orcamento') item.valorPrevisto = orcamentoValor(item);
      if (parts[1] === 'estoque') { item.quantidade = num(item.quantidade); item.estoqueMinimo = num(item.estoqueMinimo); item.custoUnitario = Math.abs(num(item.custoUnitario)); }
      if (parts[1] === 'obras' && item.progresso !== undefined) item.progresso = Math.min(100, Math.max(0, num(item.progresso)));
      if (parts[1] === 'lancamentos') {
        item.tipo = ['receita', 'despesa', 'aporte', 'ajuste_saldo'].includes(item.tipo) ? item.tipo : 'despesa';
        item.status = item.status === 'pago' ? 'pago' : 'pendente';
        const erroLancamento = validarLancamentoFinanceiro(item);
        if (erroLancamento) return fail(res, 400, erroLancamento);
        prepararLancamentoFinanceiro(item);
        item.conciliadoCom = null;
      }
      const required = { propostas: 'titulo', clientes: 'nome', fornecedores: 'nome', obras: 'nome', compras: 'item', lancamentos: 'descricao', rh: 'nome', estoque: 'nome', cotacoes: 'item', tarefas: 'titulo', medicoes: 'titulo', documentos: 'titulo', orcamento: 'categoria', composicoes: 'nome', oportunidades: 'nome', contratos: 'titulo', checklists: 'titulo', pendencias: 'titulo', contasBancarias: 'banco', presencas: 'nome', rhDocumentos: 'tipo', assistencias: 'titulo', metas: 'mes' }[parts[1]];
      if (required && !item[required]) return fail(res, 400, `Informe: ${required}.`);
      collection.push(item);
      if (chaveIdempotencia) { db.idempotencia = db.idempotencia || {}; db.idempotencia[`${parts[1]}:${chaveIdempotencia}`] = item.id; }
      if (parts[1] === 'obras') {
        const empresa = empresaAtual();
        if (empresa) empresa.onboarding.primeiraObra = true;
      }
      audit(user, `${parts[1]}.criar`, `Criou "${item.nome || item.titulo || item.item || item.descricao || item.id}".`, { colecao: parts[1], registroId: item.id, alteracoes: diffRegistros({}, item) });
      await save();
      return sendJson(res, 201, { item: redigirRegistro(user, parts[1], item) });
    }
    const item = collection.find((i) => i.id === parts[2]);
    if (!item) return fail(res, 404, 'Registro não encontrado.');
    if (item.obraId && !canAccessObra(user, item.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (parts[1] === 'documentos' && item.restrito && !podeVerDocumentoRestrito(user)) return fail(res, 403, 'Documento restrito.');
    if (method === 'PATCH') {
      const refInvalida = validarReferenciasTenant(body);
      if (refInvalida) return fail(res, 400, `Referência não encontrada nesta empresa: ${refInvalida}.`);
      const changes = pickFields(cfg, body);
      if (parts[1] === 'presencas') { const erroDiaria = validarDiaria({ ...item, ...changes }, item); if (erroDiaria) return fail(res, 400, erroDiaria); if (changes.tipoRegistro === 'diaria' || item.tipoRegistro === 'diaria') { if (!changes.registradoPor && !item.registradoPor) changes.registradoPor = user.nome; if (!changes.pagamentoStatus && !item.pagamentoStatus) changes.pagamentoStatus = 'pendente'; } }
      const obrigatorio = { propostas: 'titulo', clientes: 'nome', fornecedores: 'nome', obras: 'nome', compras: 'item', lancamentos: 'descricao', rh: 'nome', estoque: 'nome', cotacoes: 'item', tarefas: 'titulo', medicoes: 'titulo', documentos: 'titulo', orcamento: 'categoria', composicoes: 'nome', oportunidades: 'nome', contratos: 'titulo', checklists: 'titulo', pendencias: 'titulo', contasBancarias: 'banco', presencas: 'nome', rhDocumentos: 'tipo', assistencias: 'titulo', metas: 'mes' }[parts[1]];
      if (obrigatorio && changes[obrigatorio] !== undefined && !String(changes[obrigatorio]).trim()) return fail(res, 400, `Informe: ${obrigatorio}.`);
      if (changes.obraId && !canAccessObra(user, changes.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
      if (parts[1] === 'lancamentos') {
        if (changes.tipo !== undefined && !['receita', 'despesa', 'aporte', 'ajuste_saldo'].includes(changes.tipo)) return fail(res, 400, 'Tipo de lançamento inválido.');
        if (changes.status !== undefined && !['pendente', 'pago'].includes(changes.status)) return fail(res, 400, 'Situação inválida.');
      }
      if (parts[1] === 'compras' && changes.status && ['aprovada', 'recusada', 'comprada'].includes(changes.status)
          && ['encarregado', 'campo'].includes(user.cargo)) {
        return fail(res, 403, 'Quem solicita não aprova a própria compra. Aguarde o dono/engenheiro/compras.');
      }
      const transicaoAprovacao = (parts[1] === 'compras' && ['aprovada', 'recusada'].includes(changes.status))
        || (parts[1] === 'propostas' && ['aprovada', 'recusada'].includes(changes.status))
        || (parts[1] === 'medicoes' && ['aprovada', 'paga'].includes(changes.status))
        || (parts[1] === 'cotacoes' && changes.status === 'escolhida');
      if (transicaoAprovacao && changes.status !== item.status && !can(user, cfg.module, 'approve')) {
        return fail(res, 403, 'Sem permissão para aprovar neste módulo.');
      }
      const antesPatch = JSON.parse(JSON.stringify(item));
      let novoOrcamentoObra;
      if (parts[1] === 'obras' && changes.orcamento !== undefined && round2(num(changes.orcamento)) !== round2(num(item.orcamento))) {
        if (!can(user, 'orcamento', 'create') && !can(user, 'orcamento', 'edit')) return fail(res, 403, 'Sem permissão para alterar o orçamento.');
        novoOrcamentoObra = changes.orcamento;
        delete changes.orcamento;
      }
      Object.assign(item, changes);
      if (novoOrcamentoObra !== undefined) {
        const resultadoOrcamento = criarVersaoValorGeralOrcamento(user, item, novoOrcamentoObra, body.motivoOrcamento);
        if (resultadoOrcamento.erro) { Object.assign(item, antesPatch); return fail(res, resultadoOrcamento.status || 400, resultadoOrcamento.erro); }
      }
      if (parts[1] === 'obras' && Array.isArray(body.enderecos)) item.enderecos = body.enderecos.map((e) => str(e, 300)).filter(Boolean);
      if (parts[1] === 'documentos') {
        if (body.arquivoDataUrl) { item.arquivo = saveDocument(body.arquivoDataUrl); if (body.arquivoNome) item.arquivoNome = str(body.arquivoNome, 200); }
        if (body.removerArquivo) { item.arquivo = null; item.arquivoNome = ''; }
      }
      if (parts[1] === 'checklists' && Array.isArray(body.itens)) {
        item.itens = body.itens.filter((i) => i && i.descricao).slice(0, 100).map((i) => ({
          descricao: str(i.descricao, 300),
          resultado: ['conforme', 'nao_conforme', 'na'].includes(i.resultado) ? i.resultado : 'conforme',
          observacao: str(i.observacao, 500),
        }));
      }
      if (parts[1] === 'compras') {
        if (item.status === 'comprada' && !item.dataPedido) item.dataPedido = hojeIso();
        if (item.status === 'entregue' && !item.dataEntrega) item.dataEntrega = hojeIso();
      }
      if (parts[1] === 'medicoes') {
        aplicarMedicaoValores(item);
        if (item.status === 'paga') {
          let lanc = item.lancamentoId ? db.lancamentos.find((l) => l.id === item.lancamentoId) : null;
          if (!lanc && item.valorLiquido > 0) {
            const obra = db.obras.find((o) => o.id === item.obraId);
            lanc = { id: uid(), obraId: item.obraId || '', tipo: 'receita',
              descricao: `Medição ${item.titulo || item.periodo || ''}${obra ? ' — ' + obra.nome : ''}`.trim(),
              categoria: 'Medição', centroCusto: obra ? obra.nome : '', valor: item.valorLiquido,
              competencia: item.data || '', vencimento: item.data || '', pagoEm: hojeIso(), status: 'pago',
              fornecedorId: '', clienteId: obra ? (obra.clienteId || '') : '', natureza: '', comportamento: 'variavel', recorrente: 'nao',
              observacoes: `Bruto ${item.valorBruto}; retenção ${item.retencaoValor}; impostos ${item.impostosValor}; descontos ${item.descontosValor}; líquido ${item.valorLiquido}.`,
              conciliadoCom: null, criadoEm: now(), criadoPor: user.nome };
            db.lancamentos.push(lanc); item.lancamentoId = lanc.id;
          }
          if (lanc) { lanc.valor = item.valorLiquido; lanc.status = 'pago'; if (!lanc.pagoEm) lanc.pagoEm = hojeIso(); }
        } else if (item.lancamentoId) {
          const lanc = db.lancamentos.find((l) => l.id === item.lancamentoId);
          if (lanc && lanc.status !== 'pago') lanc.valor = item.valorLiquido;
        }
      }
      if (parts[1] === 'assistencias') {
        if (item.status === 'concluida' && !item.dataConclusao) item.dataConclusao = hojeIso();
        if (body.nps === '') item.nps = '';
      }
      if (parts[1] === 'rh' && item.desligamento && !changes.status) item.status = 'desligado';
      if (parts[1] === 'composicoes' && body.itens !== undefined) item.itens = normalizeComposicaoItens(body.itens);
      if (parts[1] === 'orcamento') item.valorPrevisto = orcamentoValor(item);
      if (parts[1] === 'lancamentos') {
        const erroLancamento = validarLancamentoFinanceiro(item);
        if (erroLancamento) { Object.assign(item, antesPatch); return fail(res, 400, erroLancamento); }
        prepararLancamentoFinanceiro(item);
      }
      if (parts[1] === 'estoque') item.custoUnitario = Math.abs(num(item.custoUnitario));
      if (parts[1] === 'obras' && item.progresso !== undefined) item.progresso = Math.min(100, Math.max(0, num(item.progresso)));
      item.alteradoEm = now(); item.alteradoPor = user.nome;
      audit(user, `${parts[1]}.alterar`, `Alterou "${item.nome || item.titulo || item.item || item.descricao || item.id}"${changes.status ? ` para ${changes.status}` : ''}.`, { colecao: parts[1], registroId: item.id, alteracoes: diffRegistros(antesPatch, item) });
      await save();
      return sendJson(res, 200, { item: redigirRegistro(user, parts[1], item) });
    }
    if (method === 'DELETE') {
      if (parts[1] === 'obras' && user.cargo !== 'dono') return fail(res, 403, 'Só o dono exclui obra.');
      if (parts[1] === 'compras' && isRestricted(user) && item.solicitadoPor && item.solicitadoPor !== user.nome) {
        return fail(res, 403, 'Você só exclui solicitação feita por você.');
      }
      if (parts[1] === 'lancamentos' && item.conciliadoCom) {
        const tx = db.transacoesBanco.find((x) => x.id === item.conciliadoCom);
        if (tx) { tx.conciliada = false; tx.lancamentoId = null; }
      }
      if (parts[1] === 'contasBancarias') {
        for (const l of db.lancamentos) if (l.contaBancariaId === item.id) l.contaBancariaId = '';
      }
      db[parts[1]] = collection.filter((i) => i.id !== item.id);
      const excluido = moverParaLixeira(user, parts[1], item);
      audit(user, `${parts[1]}.excluir`, `Excluiu "${item.nome || item.titulo || item.item || item.descricao || item.id}".`, { colecao: parts[1], registroId: item.id, alteracoes: diffRegistros(item, {}) });
      await save();
      return sendJson(res, 200, { ok: true, lixeiraId: excluido.id, desfazer: `/api/lixeira/${excluido.id}/restaurar` });
    }
  }
  return fail(res, 404, 'Rota não encontrada.');
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.pdf': 'application/pdf' };

async function handleApi(req, res, url) {
  const user = currentUser(req);
  const empresaId = user ? user.empresaId : (MODO_J4 ? 'empresa-j4' : '');
  return comEmpresa(empresaId, () => handleApiInterno(req, res, url));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (url.pathname.startsWith('/uploads/')) {
      const user = currentUser(req);
      if (!user) { res.writeHead(401); return res.end('Faça login.'); }
      const name = path.basename(url.pathname);
      return comEmpresa(user.empresaId, async () => {
        const entrada = db.diario.find((d) => d.foto === name);
        const doc = db.documentos.find((d) => d.arquivo === name);
        if (!entrada && !doc) { res.writeHead(404); return res.end('Arquivo não encontrado nesta empresa.'); }
        const obraId = entrada ? entrada.obraId : doc.obraId;
        if (!canAccessObra(user, obraId)) { res.writeHead(403); return res.end('Sem acesso a esta obra.'); }
        if (doc && doc.restrito && !podeVerDocumentoRestrito(user)) { res.writeHead(403); return res.end('Documento restrito.'); }
        const file = path.join(UPLOAD_DIR, name);
        if (!fs.existsSync(file)) { res.writeHead(404); return res.end('Foto não encontrada.'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'private, max-age=3600' });
        return fs.createReadStream(file).pipe(res);
      });
    }
    const naoEncontrado = () => { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado.'); };
    // Separação dos projetos: J4 não serve landing/produto; produto não serve marca J4.
    if (MODO_J4 && ['/landing', '/landing.html', '/termos', '/privacidade'].includes(url.pathname)) return naoEncontrado();
    if (url.pathname === '/logo.js' && MODO_PRODUTO) {
      res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-cache' });
      return res.end('window.LOGO_J4 = null;');
    }
    if (url.pathname === '/manifest.webmanifest') {
      const manifest = MODO_J4
        ? { name: 'Sistema J4 — Projetos & Construções', short_name: 'J4 Obras', start_url: '/app', scope: '/', display: 'standalone', background_color: '#f4f5f7', theme_color: '#0a2a5e', description: 'Gestão de obras, financeiro, diário, compras e propostas.', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] }
        : { name: `${PRODUCT.nome} — gestão de obras`, short_name: PRODUCT.nome, start_url: '/app', scope: '/', display: 'standalone', background_color: '#f4f5f7', theme_color: '#0a2a5e', description: 'Gestão de obras, financeiro, diário, compras e propostas.', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] };
      res.writeHead(200, { 'Content-Type': MIME['.webmanifest'], 'Cache-Control': 'no-cache' });
      return res.end(JSON.stringify(manifest));
    }
    let filePath;
    if (MODO_PRODUTO && (url.pathname === '/' || url.pathname === '/landing')) {
      filePath = path.join(PUBLIC_DIR, 'landing.html');
    } else if (url.pathname === '/' || url.pathname === '/app' || url.pathname === '/index.html'
      || (MODO_PRODUTO && ['/termos', '/privacidade'].includes(url.pathname))) {
      const titulo = MODO_J4 ? 'Sistema J4 — Projetos & Construções' : `${PRODUCT.nome} — gestão de obras`;
      const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8')
        .replace(/<title>[^<]*<\/title>/, `<title>${titulo}</title>`);
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
      return res.end(html);
    } else {
      filePath = path.join(PUBLIC_DIR, url.pathname);
    }
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return naoEncontrado();
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
    fs.createReadStream(filePath).pipe(res);
  } catch (e) {
    logErroSeguro('http', e);
    if (!res.headersSent) {
      res.writeHead(e.status || 500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ erro: e.status ? e.message : 'Erro interno. Tente novamente.' }));
    }
  }
});
let orcamentosMigrados = 0;
for (const empresa of store.empresas) comEmpresa(empresa.id, () => { orcamentosMigrados += migrarOrcamentos(null); });
if (orcamentosMigrados) save();
backupDiario();
setInterval(backupDiario, 24 * 60 * 60 * 1000).unref();
server.listen(PORT, () => console.log(`${MODO_J4 ? 'Sistema J4 (interno)' : PRODUCT.nome + ' (produto)'} em http://localhost:${PORT} (APP_MODE=${APP_MODE}, dados em ${DATA_DIR})`));
