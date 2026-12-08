'use strict';
/*
 * Sistema J4 — web app compartilhável (Node.js, apenas biblioteca padrão).
 * Sem dependências: `node server.js` já roda.
 * Variáveis: PORT (padrão 3000), DATA_DIR (padrão ./data), COOKIE_SECURE=1 em produção HTTPS.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY = 8 * 1024 * 1024;
const MAX_PHOTO = 5 * 1024 * 1024;
const SESSION_DAYS = 7;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MODULES = ['dashboard', 'propostas', 'obras', 'diario', 'compras', 'cotacoes', 'estoque', 'tarefas', 'medicoes', 'documentos', 'orcamento', 'financeiro', 'clientes', 'fornecedores', 'rh', 'usuarios', 'auditoria'];
const ROLES = ['dono', 'engenheiro', 'encarregado', 'financeiro', 'compras', 'rh', 'campo'];

function perms(spec) {
  const out = {};
  for (const m of MODULES) out[m] = { view: false, edit: false };
  for (const [m, level] of Object.entries(spec)) {
    out[m] = { view: true, edit: level === 'edit' };
  }
  return out;
}
const ROLE_PERMS = {
  dono: perms(Object.fromEntries(MODULES.map((m) => [m, 'edit']))),
  engenheiro: perms({ dashboard: 'view', propostas: 'edit', obras: 'edit', diario: 'edit', compras: 'edit', cotacoes: 'edit', estoque: 'view', tarefas: 'edit', medicoes: 'edit', documentos: 'edit', orcamento: 'edit', financeiro: 'view', clientes: 'edit', fornecedores: 'view', rh: 'view' }),
  encarregado: perms({ dashboard: 'view', obras: 'view', diario: 'edit', compras: 'edit', estoque: 'view', tarefas: 'edit', documentos: 'view' }),
  financeiro: perms({ dashboard: 'view', propostas: 'view', obras: 'view', compras: 'view', cotacoes: 'view', estoque: 'view', tarefas: 'view', medicoes: 'view', documentos: 'view', orcamento: 'view', financeiro: 'edit', clientes: 'edit', fornecedores: 'edit' }),
  compras: perms({ dashboard: 'view', obras: 'view', compras: 'edit', cotacoes: 'edit', estoque: 'edit', tarefas: 'view', documentos: 'view', orcamento: 'view', fornecedores: 'edit', financeiro: 'view' }),
  rh: perms({ dashboard: 'view', obras: 'view', diario: 'view', tarefas: 'edit', documentos: 'view', rh: 'edit' }),
  campo: perms({ dashboard: 'view', obras: 'view', diario: 'edit', estoque: 'view', tarefas: 'view' }),
};

function emptyDb() {
  return {
    users: [], sessions: [], propostas: [], obras: [], clientes: [], fornecedores: [],
    compras: [], cotacoes: [], estoque: [], tarefas: [], medicoes: [], documentos: [], orcamento: [], lancamentos: [], diario: [], rh: [], transacoesBanco: [], auditoria: [],
    seedPainelMuseV1: false,
  };
}
let db = emptyDb();
if (fs.existsSync(DB_FILE)) {
  try { db = { ...emptyDb(), ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) }; }
  catch (e) { console.error('db.json inválido, começando vazio:', e.message); }
}
let writeChain = Promise.resolve();
function save() {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(() => new Promise((resolve, reject) => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFile(tmp, snapshot, (err) => {
      if (err) return reject(err);
      fs.rename(tmp, DB_FILE, (err2) => (err2 ? reject(err2) : resolve()));
    });
  })).catch((e) => console.error('Erro ao salvar dados:', e.message));
  return writeChain;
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

function audit(user, acao, detalhe) {
  db.auditoria.unshift({ id: uid(), em: now(), usuarioId: user ? user.id : null, usuarioNome: user ? user.nome : 'sistema', acao, detalhe });
  db.auditoria = db.auditoria.slice(0, 2000);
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
if (seedInitialData()) save();

function publicUser(u) {
  if (!u) return null;
  const { senhaHash, ...rest } = u;
  return rest;
}
function normalizePerms(input, role) {
  const base = JSON.parse(JSON.stringify(ROLE_PERMS[role] || ROLE_PERMS.campo));
  if (!input || typeof input !== 'object') return base;
  for (const m of MODULES) {
    if (input[m] && typeof input[m] === 'object') {
      base[m] = { view: !!input[m].view || !!input[m].edit, edit: !!input[m].edit };
    }
  }
  return base;
}
function can(user, module, level = 'view') {
  if (!user || !user.ativo) return false;
  if (user.cargo === 'dono') return true;
  const p = (user.permissoes && user.permissoes[module])
    || (ROLE_PERMS[user.cargo] && ROLE_PERMS[user.cargo][module]);
  return !!(p && p[level]);
}
const isRestricted = (user) => ['encarregado', 'campo'].includes(user.cargo);
function canAccessObra(user, obraId) {
  if (!obraId) return true;
  if (!isRestricted(user)) return true;
  return Array.isArray(user.obraIds) && user.obraIds.includes(obraId);
}
function visibleObras(user) {
  return db.obras.filter((o) => canAccessObra(user, o.id));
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
  return user && user.ativo ? user : null;
}
function startSession(req, res, user) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions = db.sessions.filter((s) => s.expiraEm > now());
  db.sessions.push({ tokenHash: sha256(token), userId: user.id, criadoEm: now(), expiraEm: new Date(Date.now() + SESSION_DAYS * 864e5).toISOString() });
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
  propostas: { module: 'propostas', fields: ['clienteId', 'clienteNome', 'titulo', 'descricao', 'valor', 'status', 'validade'], numbers: ['valor'] },
  clientes: { module: 'clientes', fields: ['nome', 'documento', 'telefone', 'email', 'endereco', 'observacoes'], numbers: [] },
  fornecedores: { module: 'fornecedores', fields: ['nome', 'documento', 'telefone', 'email', 'categoria', 'observacoes'], numbers: [] },
  obras: { module: 'obras', fields: ['nome', 'clienteId', 'clienteNome', 'endereco', 'responsavel', 'status', 'dataInicio', 'dataPrevisao', 'orcamento', 'progresso', 'observacoes'], numbers: ['orcamento', 'progresso'] },
  compras: { module: 'compras', fields: ['obraId', 'etapa', 'item', 'quantidade', 'unidade', 'urgencia', 'observacoes', 'status', 'fornecedorId', 'valorEstimado'], numbers: ['quantidade', 'valorEstimado'] },
  lancamentos: { module: 'financeiro', fields: ['obraId', 'tipo', 'descricao', 'categoria', 'valor', 'vencimento', 'pagoEm', 'status', 'fornecedorId', 'clienteId', 'observacoes'], numbers: ['valor'] },
  rh: { module: 'rh', fields: ['nome', 'cargo', 'obraId', 'telefone', 'documento', 'admissao', 'status', 'avaliacao', 'observacoes'], numbers: [] },
  estoque: { module: 'estoque', fields: ['nome', 'categoria', 'unidade', 'quantidade', 'estoqueMinimo', 'obraId', 'local', 'observacoes'], numbers: ['quantidade', 'estoqueMinimo'] },
  cotacoes: { module: 'cotacoes', fields: ['obraId', 'compraId', 'item', 'fornecedorId', 'fornecedorNome', 'valor', 'prazoDias', 'condicoes', 'status', 'observacoes'], numbers: ['valor', 'prazoDias'] },
  tarefas: { module: 'tarefas', fields: ['titulo', 'descricao', 'responsavel', 'obraId', 'prazo', 'prioridade', 'status'], numbers: [] },
  medicoes: { module: 'medicoes', fields: ['obraId', 'titulo', 'periodo', 'data', 'percentual', 'valor', 'status', 'observacoes'], numbers: ['percentual', 'valor'] },
  documentos: { module: 'documentos', fields: ['obraId', 'titulo', 'tipo', 'observacoes'], numbers: [] },
  orcamento: { module: 'orcamento', fields: ['obraId', 'categoria', 'descricao', 'valorPrevisto'], numbers: ['valorPrevisto'] },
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
  return items.filter((i) => !i.obraId || canAccessObra(user, i.obraId));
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
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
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
  const name = `doc-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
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
    if (l.conciliadoCom) return false;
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
    estoqueBaixo: estoqueVisivel.filter((i) => num(i.quantidade) <= num(i.estoqueMinimo)),
    tarefasPendentes: filterByObra(user, db.tarefas).filter((t) => t.status !== 'concluida').length,
    medicoesPendentes: filterByObra(user, db.medicoes).filter((m) => m.status === 'pendente').length,
    obras: obras.map((o) => ({
      ...o,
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
    fluxoCaixa: { receitasPagas, despesasPagas, saldoRealizado: receitasPagas - despesasPagas, aReceber, aPagar, saldoPrevisto: receitasPagas - despesasPagas + aReceber - aPagar },
    comprasPendentes: filterByObra(user, db.compras).filter((c) => c.status === 'solicitada').length,
    diarioRecente: filterByObra(user, [...db.diario].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))).slice(0, 10),
  };
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;
  const user = currentUser(req);

  if (method !== 'GET' && req.headers['x-requested-with'] !== 'fetch') {
    return fail(res, 403, 'Requisição recusada (proteção CSRF).');
  }
  const body = method === 'GET' ? {} : await readBody(req);

  if (parts[1] === 'status' && method === 'GET') {
    return sendJson(res, 200, { needsSetup: db.users.length === 0, user: publicUser(user), modules: MODULES, roles: ROLES, rolePerms: ROLE_PERMS });
  }
  if (parts[1] === 'setup' && method === 'POST') {
    if (db.users.length > 0) return fail(res, 409, 'O dono já foi criado. Faça login.');
    const nome = str(body.nome, 120); const email = str(body.email, 160).toLowerCase(); const senha = String(body.senha || '');
    if (!nome || !validEmail(email)) return fail(res, 400, 'Informe nome e um e-mail válido.');
    if (senha.length < 8) return fail(res, 400, 'A senha precisa ter pelo menos 8 caracteres.');
    seedInitialData();
    const dono = { id: uid(), nome, email, senhaHash: hashPassword(senha), cargo: 'dono', permissoes: normalizePerms(null, 'dono'), obraIds: [], ativo: true, criadoEm: now() };
    db.users.push(dono);
    audit(dono, 'setup', 'Conta do dono criada na configuração inicial.');
    startSession(req, res, dono);
    await save();
    return sendJson(res, 201, { user: publicUser(dono) });
  }
  if (parts[1] === 'login' && method === 'POST') {
    const ip = req.socket.remoteAddress || 'local';
    if (loginBlocked(ip)) return fail(res, 429, 'Muitas tentativas. Aguarde 15 minutos.');
    const email = str(body.email, 160).toLowerCase();
    const found = db.users.find((u) => u.email === email);
    if (!found || !found.ativo || !verifyPassword(String(body.senha || ''), found.senhaHash)) {
      loginFailed(ip);
      return fail(res, 401, 'E-mail ou senha incorretos, ou usuário desativado.');
    }
    loginAttempts.delete(ip);
    audit(found, 'login', 'Entrou no sistema.');
    startSession(req, res, found);
    await save();
    return sendJson(res, 200, { user: publicUser(found) });
  }
  if (!user) return fail(res, 401, 'Faça login para continuar.');
  if (parts[1] === 'logout' && method === 'POST') {
    const token = cookies(req).j4_sessao;
    db.sessions = db.sessions.filter((s) => s.tokenHash !== sha256(token || ''));
    res.setHeader('Set-Cookie', 'j4_sessao=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
    await save();
    return sendJson(res, 200, { ok: true });
  }
  if (parts[1] === 'me' && method === 'GET') return sendJson(res, 200, { user: publicUser(user) });
  if (parts[1] === 'dashboard' && method === 'GET') {
    if (!can(user, 'dashboard')) return fail(res, 403, 'Sem permissão para o painel.');
    const data = dashboardData(user);
    if (!can(user, 'financeiro')) { data.fluxoCaixa = null; data.fluxo6Meses = null; data.despesasPorCategoria = null; data.despesasPorObra = null; }
    if (!can(user, 'propostas')) data.propostas = null;
    if (!can(user, 'estoque')) data.estoqueBaixo = null;
    if (!can(user, 'tarefas')) data.tarefasPendentes = null;
    if (!can(user, 'medicoes')) data.medicoesPendentes = null;
    return sendJson(res, 200, data);
  }
  if (parts[1] === 'auditoria' && method === 'GET') {
    if (!can(user, 'auditoria')) return fail(res, 403, 'Sem permissão para a auditoria.');
    return sendJson(res, 200, { itens: db.auditoria.slice(0, 300) });
  }

  /* Usuários / funcionários com login */
  if (parts[1] === 'usuarios') {
    if (!can(user, 'usuarios', method === 'GET' ? 'view' : 'edit')) return fail(res, 403, 'Sem permissão para gerenciar usuários.');
    if (method === 'GET') return sendJson(res, 200, { itens: db.users.map(publicUser) });
    if (method === 'POST') {
      const nome = str(body.nome, 120); const email = str(body.email, 160).toLowerCase();
      const cargo = ROLES.includes(body.cargo) ? body.cargo : 'campo';
      if (!nome || !validEmail(email)) return fail(res, 400, 'Informe nome e um e-mail válido.');
      if (String(body.senha || '').length < 8) return fail(res, 400, 'Senha inicial com pelo menos 8 caracteres.');
      if (db.users.some((u) => u.email === email)) return fail(res, 409, 'Já existe usuário com esse e-mail.');
      const novo = {
        id: uid(), nome, email, senhaHash: hashPassword(String(body.senha)), cargo,
        permissoes: normalizePerms(body.permissoes, cargo),
        obraIds: Array.isArray(body.obraIds) ? body.obraIds.filter((id) => db.obras.some((o) => o.id === id)) : [],
        ativo: true, criadoEm: now(),
      };
      db.users.push(novo);
      audit(user, 'usuario.criar', `Criou ${nome} (${cargo}).`);
      await save();
      return sendJson(res, 201, { item: publicUser(novo) });
    }
    const alvo = db.users.find((u) => u.id === parts[2]);
    if (!alvo) return fail(res, 404, 'Usuário não encontrado.');
    if (method === 'PATCH') {
      if (body.nome !== undefined) alvo.nome = str(body.nome, 120);
      if (body.cargo !== undefined && ROLES.includes(body.cargo)) alvo.cargo = body.cargo;
      if (body.permissoes !== undefined) alvo.permissoes = normalizePerms(body.permissoes, alvo.cargo);
      if (body.obraIds !== undefined) alvo.obraIds = Array.isArray(body.obraIds) ? body.obraIds.filter((id) => db.obras.some((o) => o.id === id)) : [];
      if (body.ativo !== undefined) {
        if (alvo.id === user.id && !body.ativo) return fail(res, 400, 'Você não pode desativar a si mesmo.');
        alvo.ativo = !!body.ativo;
        if (!alvo.ativo) db.sessions = db.sessions.filter((s) => s.userId !== alvo.id);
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
    if (!can(user, 'obras', 'edit')) return fail(res, 403, 'Sem permissão para editar obras/etapas.');
    const obra = db.obras.find((o) => o.id === parts[2]);
    if (!obra) return fail(res, 404, 'Obra não encontrada.');
    obra.etapas = obra.etapas || [];
    if (method === 'POST') {
      const etapa = { id: uid(), nome: str(body.nome, 160), percentual: Math.min(100, Math.max(0, num(body.percentual))), responsavel: str(body.responsavel, 120), dataInicio: str(body.dataInicio, 10), dataFim: str(body.dataFim, 10), status: str(body.status, 60) || 'em andamento' };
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
      syncObraProgresso(obra);
      audit(user, 'obra.etapa.alterar', `${obra.nome}: etapa "${etapa.nome}" em ${etapa.percentual}%.`);
      await save();
      return sendJson(res, 200, { item: etapa, obra });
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
      if (!can(user, 'diario', 'edit')) return fail(res, 403, 'Sem permissão para lançar no diário.');
      const obra = db.obras.find((o) => o.id === body.obraId);
      if (!obra) return fail(res, 400, 'Selecione uma obra válida.');
      if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
      let foto = null;
      if (body.fotoDataUrl) foto = savePhoto(body.fotoDataUrl);
      const entrada = {
        id: uid(), obraId: obra.id, etapaId: str(body.etapaId, 80), etapaNome: str(body.etapaNome, 160),
        data: str(body.data, 10) || now().slice(0, 10),
        concluidoHoje: str(body.concluidoHoje, 2000), equipePresente: str(body.equipePresente, 1000),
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

  /* Financeiro: extrato OFX + conciliação */
  if (parts[1] === 'financeiro' && parts[2] === 'ofx' && method === 'POST') {
    if (!can(user, 'financeiro', 'edit')) return fail(res, 403, 'Sem permissão para importar extrato.');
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
    tx.conciliada = true; tx.lancamentoId = lanc.id;
    lanc.conciliadoCom = tx.id; lanc.status = 'pago'; if (!lanc.pagoEm) lanc.pagoEm = tx.data;
    audit(user, 'financeiro.conciliar', `Conciliou "${tx.descricao}" com "${lanc.descricao}".`);
    await save();
    return sendJson(res, 200, { ok: true });
  }
  if (parts[1] === 'financeiro' && parts[2] === 'resumo' && method === 'GET') {
    if (!can(user, 'financeiro')) return fail(res, 403, 'Sem permissão para o financeiro.');
    const porObra = db.obras.map((o) => {
      const ls = db.lancamentos.filter((l) => l.obraId === o.id);
      const rec = ls.filter((l) => l.tipo === 'receita').reduce((a, l) => a + Math.abs(l.valor), 0);
      const des = ls.filter((l) => l.tipo === 'despesa').reduce((a, l) => a + Math.abs(l.valor), 0);
      const desPagas = ls.filter((l) => l.tipo === 'despesa' && l.status === 'pago').reduce((a, l) => a + Math.abs(l.valor), 0);
      const recPagas = ls.filter((l) => l.tipo === 'receita' && l.status === 'pago').reduce((a, l) => a + Math.abs(l.valor), 0);
      return { obraId: o.id, obraNome: o.nome, receitas: rec, despesas: des, resultado: rec - des,
        orcamento: num(o.orcamento), despesasPagas: desPagas, receitasPagas: recPagas,
        saldoOrcamento: num(o.orcamento) - des };
    });
    const dash = dashboardData(user);
    return sendJson(res, 200, { fluxoCaixa: dash.fluxoCaixa, porObra,
      despesasPorCategoria: dash.despesasPorCategoria, fluxo6Meses: dash.fluxo6Meses });
  }

  /* Orçamento: previsto × realizado por item/categoria da obra */
  if (parts[1] === 'orcamento' && method === 'GET') {
    if (!can(user, 'orcamento')) return fail(res, 403, 'Sem permissão para o orçamento.');
    const itens = filterByObra(user, db.orcamento).map((i) => {
      const realizado = db.lancamentos
        .filter((l) => l.tipo === 'despesa' && l.obraId === i.obraId
          && String(l.categoria || '').toLowerCase() === String(i.categoria || '').toLowerCase())
        .reduce((a, l) => a + Math.abs(l.valor), 0);
      const realizadoPago = db.lancamentos
        .filter((l) => l.tipo === 'despesa' && l.status === 'pago' && l.obraId === i.obraId
          && String(l.categoria || '').toLowerCase() === String(i.categoria || '').toLowerCase())
        .reduce((a, l) => a + Math.abs(l.valor), 0);
      return { ...i, realizado, realizadoPago, diferenca: num(i.valorPrevisto) - realizado,
        percentualConsumido: num(i.valorPrevisto) > 0 ? Math.round((realizado / num(i.valorPrevisto)) * 100) : 0 };
    });
    return sendJson(res, 200, { itens });
  }

  /* Cotação escolhida: marca as demais do mesmo item/obra como recusadas */
  if (parts[1] === 'cotacoes' && parts[3] === 'escolher' && method === 'POST') {
    if (!can(user, 'cotacoes', 'edit')) return fail(res, 403, 'Sem permissão para escolher cotação.');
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

  /* Medição aprovada gera conta a receber (uma única vez) */
  if (parts[1] === 'medicoes' && parts[3] === 'aprovar' && method === 'POST') {
    if (!can(user, 'medicoes', 'edit')) return fail(res, 403, 'Sem permissão para aprovar medição.');
    const med = db.medicoes.find((m) => m.id === parts[2]);
    if (!med) return fail(res, 404, 'Medição não encontrada.');
    if (med.obraId && !canAccessObra(user, med.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (!med.lancamentoId && num(med.valor) > 0) {
      const obra = db.obras.find((o) => o.id === med.obraId);
      const lanc = { id: uid(), obraId: med.obraId || '', tipo: 'receita',
        descricao: `Medição ${med.titulo || med.periodo || ''}${obra ? ' — ' + obra.nome : ''}`.trim(),
        categoria: 'Medição', valor: Math.abs(num(med.valor)), vencimento: med.data || '',
        pagoEm: '', status: 'pendente', fornecedorId: '', clienteId: obra ? (obra.clienteId || '') : '',
        conciliadoCom: null, criadoEm: now(), criadoPor: user.nome };
      db.lancamentos.push(lanc);
      med.lancamentoId = lanc.id;
    }
    med.status = 'aprovada';
    audit(user, 'medicoes.aprovar', `Aprovou medição "${med.titulo || med.periodo}" (${med.valor}).`);
    await save();
    return sendJson(res, 200, { item: med });
  }

  /* Documentos da obra com arquivo (PDF/foto) */
  if (parts[1] === 'documentos' && method === 'POST') {
    if (!can(user, 'documentos', 'edit')) return fail(res, 403, 'Sem permissão para enviar documentos.');
    const obra = db.obras.find((o) => o.id === body.obraId);
    if (!obra) return fail(res, 400, 'Selecione uma obra válida.');
    if (!canAccessObra(user, obra.id)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (!str(body.titulo, 200)) return fail(res, 400, 'Informe o título do documento.');
    const arquivo = body.arquivoDataUrl ? saveDocument(body.arquivoDataUrl) : null;
    const doc = { id: uid(), obraId: obra.id, titulo: str(body.titulo, 200), tipo: str(body.tipo, 80),
      observacoes: str(body.observacoes, 2000), arquivo,
      arquivoNome: str(body.arquivoNome, 200), criadoEm: now(), criadoPor: user.nome };
    db.documentos.push(doc);
    audit(user, 'documentos.criar', `${obra.nome}: documento "${doc.titulo}".`);
    await save();
    return sendJson(res, 201, { item: doc });
  }

  /* Coleções genéricas com permissão por módulo */
  const cfg = COLLECTIONS[parts[1]];
  if (cfg) {
    const collection = db[parts[1]];
    if (method === 'GET') {
      if (!can(user, cfg.module)) return fail(res, 403, 'Sem permissão para este módulo.');
      let itens = parts[1] === 'obras' ? visibleObras(user) : filterByObra(user, collection);
      return sendJson(res, 200, { itens });
    }
    if (!can(user, cfg.module, 'edit')) return fail(res, 403, 'Sem permissão de edição neste módulo.');
    if (method === 'POST') {
      const item = { id: uid(), ...pickFields(cfg, body), criadoEm: now(), criadoPor: user.nome };
      if (parts[1] === 'obras') item.etapas = Array.isArray(body.etapas)
        ? body.etapas.filter((e) => e && e.nome).map((e) => ({ id: uid(), nome: str(e.nome, 160), percentual: Math.min(100, Math.max(0, num(e.percentual))), responsavel: str(e.responsavel, 120), dataInicio: str(e.dataInicio, 10), dataFim: str(e.dataFim, 10), status: str(e.status, 60) || 'em andamento' }))
        : [];
      if (item.obraId && !canAccessObra(user, item.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
      if (parts[1] === 'compras') { item.status = 'solicitada'; item.solicitadoPor = user.nome; }
      if (parts[1] === 'cotacoes' && !item.status) item.status = 'aberta';
      if (parts[1] === 'tarefas' && !item.status) item.status = 'pendente';
      if (parts[1] === 'medicoes' && !item.status) item.status = 'pendente';
      if (parts[1] === 'estoque') { item.quantidade = num(item.quantidade); item.estoqueMinimo = num(item.estoqueMinimo); }
      if (parts[1] === 'obras' && item.progresso !== undefined) item.progresso = Math.min(100, Math.max(0, num(item.progresso)));
      if (parts[1] === 'lancamentos') {
        item.tipo = item.tipo === 'receita' ? 'receita' : 'despesa';
        item.valor = Math.abs(num(item.valor));
        item.status = item.status === 'pago' ? 'pago' : 'pendente';
        item.conciliadoCom = null;
      }
      const required = { propostas: 'titulo', clientes: 'nome', fornecedores: 'nome', obras: 'nome', compras: 'item', lancamentos: 'descricao', rh: 'nome', estoque: 'nome', cotacoes: 'item', tarefas: 'titulo', medicoes: 'titulo', documentos: 'titulo', orcamento: 'categoria' }[parts[1]];
      if (required && !item[required]) return fail(res, 400, `Informe: ${required}.`);
      collection.push(item);
      audit(user, `${parts[1]}.criar`, `Criou "${item.nome || item.titulo || item.item || item.descricao || item.id}".`);
      await save();
      return sendJson(res, 201, { item });
    }
    const item = collection.find((i) => i.id === parts[2]);
    if (!item) return fail(res, 404, 'Registro não encontrado.');
    if (item.obraId && !canAccessObra(user, item.obraId)) return fail(res, 403, 'Você só acessa as obras atribuídas a você.');
    if (method === 'PATCH') {
      const changes = pickFields(cfg, body);
      if (parts[1] === 'compras' && changes.status && ['aprovada', 'recusada', 'comprada'].includes(changes.status)
          && ['encarregado', 'campo'].includes(user.cargo)) {
        return fail(res, 403, 'Quem solicita não aprova a própria compra. Aguarde o dono/engenheiro/compras.');
      }
      Object.assign(item, changes);
      if (parts[1] === 'lancamentos') item.valor = Math.abs(num(item.valor));
      if (parts[1] === 'obras' && item.progresso !== undefined) item.progresso = Math.min(100, Math.max(0, num(item.progresso)));
      item.alteradoEm = now(); item.alteradoPor = user.nome;
      audit(user, `${parts[1]}.alterar`, `Alterou "${item.nome || item.titulo || item.item || item.descricao || item.id}"${changes.status ? ` → ${changes.status}` : ''}.`);
      await save();
      return sendJson(res, 200, { item });
    }
    if (method === 'DELETE') {
      if (user.cargo !== 'dono') return fail(res, 403, 'Só o dono exclui registros.');
      db[parts[1]] = collection.filter((i) => i.id !== item.id);
      audit(user, `${parts[1]}.excluir`, `Excluiu "${item.nome || item.titulo || item.item || item.descricao || item.id}".`);
      await save();
      return sendJson(res, 200, { ok: true });
    }
  }
  return fail(res, 404, 'Rota não encontrada.');
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.pdf': 'application/pdf' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (url.pathname.startsWith('/uploads/')) {
      const user = currentUser(req);
      if (!user) { res.writeHead(401); return res.end('Faça login.'); }
      const name = path.basename(url.pathname);
      const entrada = db.diario.find((d) => d.foto === name);
      if (entrada && !canAccessObra(user, entrada.obraId)) { res.writeHead(403); return res.end('Sem acesso a esta obra.'); }
      const doc = db.documentos.find((d) => d.arquivo === name);
      if (doc && !canAccessObra(user, doc.obraId)) { res.writeHead(403); return res.end('Sem acesso a esta obra.'); }
      const file = path.join(UPLOAD_DIR, name);
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end('Foto não encontrada.'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'private, max-age=3600' });
      return fs.createReadStream(file).pipe(res);
    }
    let filePath = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
    fs.createReadStream(filePath).pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'Erro interno do servidor.');
  }
});

server.listen(PORT, () => {
  console.log(`Sistema J4 rodando em http://localhost:${PORT} (dados em ${DATA_DIR})`);
});
