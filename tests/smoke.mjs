// Roteiro automatizado de ponta a ponta. Uso:
//   PORT=34567 DATA_DIR=/tmp/j4-test node server.js &
//   BASE=http://localhost:34567 node tests/smoke.mjs
const BASE = process.env.BASE || 'http://localhost:34567';
let passed = 0;
function check(name, cond, extra = '') {
  if (!cond) throw new Error(`FALHOU: ${name} ${extra}`);
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}
function client() {
  let cookie = '';
  return async (path, { method = 'GET', body } = {}) => {
    const resp = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookie = resp.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const data = await resp.json().catch(() => ({}));
    return { status: resp.status, data };
  };
}
const dono = client();
const encarregado = client();

// 1) Setup do dono
let r = await dono('/api/status');
check('status pede setup inicial', r.data.needsSetup === true);
r = await dono('/api/setup', { method: 'POST', body: { nome: 'Dono Teste', email: 'dono@teste.local', senha: 'senha-dono-123' } });
check('setup cria dono e loga', r.status === 201 && r.data.user.cargo === 'dono', JSON.stringify(r.data));
r = await dono('/api/setup', { method: 'POST', body: { nome: 'Outro', email: 'outro@teste.local', senha: 'senha-outro-123' } });
check('segundo setup é recusado', r.status === 409);

// 2) Obra + etapa pelo dono; segunda obra sem atribuição
r = await dono('/api/obras', { method: 'POST', body: { nome: 'Obra Teste A', clienteNome: 'Cliente Teste', orcamento: 100000, etapas: [{ nome: 'Fundação', percentual: 0 }, { nome: 'Estrutura', percentual: 0 }] } });
check('dono cria obra com etapas', r.status === 201 && r.data.item.etapas.length === 2);
const obraA = r.data.item;
r = await dono('/api/obras', { method: 'POST', body: { nome: 'Obra Teste B (sem acesso)' } });
const obraB = r.data.item;

// 3) Dono cria funcionário encarregado atribuído só à obra A
r = await dono('/api/usuarios', { method: 'POST', body: { nome: 'Encarregado Teste', email: 'enc@teste.local', senha: 'senha-enc-123', cargo: 'encarregado', obraIds: [obraA.id] } });
check('dono cria encarregado', r.status === 201 && r.data.item.cargo === 'encarregado');
check('senha nunca volta na API', !JSON.stringify(r.data).includes('senha-enc') && !('senhaHash' in r.data.item));

// 4) Login do encarregado + limites de acesso
r = await encarregado('/api/login', { method: 'POST', body: { email: 'enc@teste.local', senha: 'errada-12345' } });
check('senha errada é recusada', r.status === 401);
r = await encarregado('/api/login', { method: 'POST', body: { email: 'enc@teste.local', senha: 'senha-enc-123' } });
check('encarregado loga com login próprio', r.status === 200);
r = await encarregado('/api/obras');
check('encarregado só vê a obra atribuída', r.data.itens.length === 1 && r.data.itens[0].id === obraA.id);
r = await encarregado('/api/financeiro/resumo');
check('encarregado sem acesso ao financeiro (403 no servidor)', r.status === 403);
r = await encarregado('/api/usuarios');
check('encarregado sem acesso a usuários (403)', r.status === 403);

// 5) Diário com foto pelo encarregado atualiza etapa e dashboard
const png1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
r = await encarregado('/api/diario', { method: 'POST', body: { obraId: obraA.id, etapaId: obraA.etapas[0].id, percentualEtapa: 80, concluidoHoje: 'Fundação quase pronta (teste)', equipePresente: 'Equipe teste presente', fotoDataUrl: png1x1 } });
check('encarregado envia diário com foto', r.status === 201 && !!r.data.item.foto, JSON.stringify(r.data));
r = await encarregado('/api/diario', { method: 'POST', body: { obraId: obraB.id, concluidoHoje: 'tentativa em obra alheia' } });
check('diário em obra não atribuída é recusado (403)', r.status === 403);
r = await dono('/api/dashboard');
const obraDash = r.data.obras.find((o) => o.id === obraA.id);
check('dashboard reflete andamento (80+0)/2=40%', obraDash.progresso === 40 && obraDash.ultimoDiario.concluidoHoje.includes('Fundação'));

// 6) Solicitação de compra pelo encarregado; ele não aprova a própria
r = await encarregado('/api/compras', { method: 'POST', body: { obraId: obraA.id, item: 'Cimento teste', quantidade: 10, unidade: 'sacos', urgencia: 'alta' } });
check('encarregado solicita compra', r.status === 201 && r.data.item.status === 'solicitada');
const compraId = r.data.item.id;
r = await encarregado(`/api/compras/${compraId}`, { method: 'PATCH', body: { status: 'aprovada' } });
check('encarregado não aprova a própria compra (403)', r.status === 403);
r = await dono(`/api/compras/${compraId}`, { method: 'PATCH', body: { status: 'aprovada' } });
check('dono aprova a compra', r.status === 200 && r.data.item.status === 'aprovada');

// 7) Proposta, cliente, fornecedor, RH
r = await dono('/api/propostas', { method: 'POST', body: { titulo: 'Proposta teste', clienteNome: 'Cliente Teste', valor: 50000, status: 'aprovada' } });
check('proposta criada', r.status === 201);
r = await dono('/api/clientes', { method: 'POST', body: { nome: 'Cliente Teste' } });
check('cliente criado', r.status === 201);
r = await dono('/api/fornecedores', { method: 'POST', body: { nome: 'Fornecedor Teste', categoria: 'Material' } });
check('fornecedor criado', r.status === 201);
r = await dono('/api/rh', { method: 'POST', body: { nome: 'Funcionário Teste', cargo: 'Pedreiro', obraId: obraA.id, avaliacao: 'Avaliação teste' } });
check('ficha de RH criada', r.status === 201);

// 8) Financeiro: lançamento + OFX de exemplo com conciliação automática
const hoje = new Date().toISOString().slice(0, 10);
r = await dono('/api/lancamentos', { method: 'POST', body: { obraId: obraA.id, tipo: 'despesa', descricao: 'Compra de material teste', categoria: 'Material', valor: 1500, vencimento: hoje, status: 'pendente' } });
check('lançamento financeiro criado', r.status === 201);
const ofxDate = hoje.replaceAll('-', '');
const ofx = `OFXHEADER:100\nDATA:OFXSGML\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${ofxDate}120000[-3:BRT]<TRNAMT>-1500.00<FITID>TESTE-FITID-1<NAME>PAGAMENTO FORNECEDOR TESTE</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>${ofxDate}120000[-3:BRT]<TRNAMT>2000.00<FITID>TESTE-FITID-2<NAME>RECEBIMENTO TESTE SEM LANCAMENTO</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
r = await dono('/api/financeiro/ofx', { method: 'POST', body: { conteudo: ofx } });
check('OFX importado e 1 conciliada automaticamente', r.status === 200 && r.data.novas === 2 && r.data.conciliadas === 1, JSON.stringify(r.data));
r = await dono('/api/financeiro/ofx', { method: 'POST', body: { conteudo: ofx } });
check('reimportar mesmo OFX não duplica', r.data.novas === 0 && r.data.duplicadas === 2);
r = await dono('/api/financeiro/resumo');
check('fluxo de caixa calculado dos lançamentos', r.data.fluxoCaixa.despesasPagas === 1500 && r.data.porObra[0].despesas === 1500, JSON.stringify(r.data.fluxoCaixa));

// 9) Auditoria registra quem fez o quê
r = await dono('/api/auditoria');
check('auditoria tem registros do dono e do encarregado',
  r.data.itens.some((a) => a.usuarioNome === 'Encarregado Teste') && r.data.itens.some((a) => a.acao === 'financeiro.ofx'));


// 9b) Novos setores: estoque, cotações, tarefas, medições, documentos, orçamento, gráficos
r = await dono('/api/estoque', { method: 'POST', body: { nome: 'Cimento teste', quantidade: 5, unidade: 'sacos', estoqueMinimo: 20, obraId: obraA.id, categoria: 'Estrutura' } });
check('insumo de estoque criado', r.status === 201);
r = await dono('/api/dashboard');
check('dashboard alerta estoque baixo', Array.isArray(r.data.estoqueBaixo) && r.data.estoqueBaixo.some((i) => i.nome === 'Cimento teste'));
check('dashboard traz fluxo de 6 meses e despesas por categoria',
  r.data.fluxo6Meses.length === 6 && r.data.despesasPorCategoria.some((c) => c.categoria === 'Material' && c.valor === 1500));
r = await encarregado('/api/estoque');
check('encarregado vê estoque da obra atribuída', r.status === 200 && r.data.itens.length === 1);
r = await encarregado('/api/medicoes');
check('encarregado sem acesso a medições (403)', r.status === 403);

r = await dono('/api/cotacoes', { method: 'POST', body: { obraId: obraA.id, item: 'Cimento teste', fornecedorNome: 'Fornecedor Caro', valor: 4200, prazoDias: 5 } });
check('cotação 1 criada', r.status === 201);
r = await dono('/api/cotacoes', { method: 'POST', body: { obraId: obraA.id, item: 'Cimento teste', fornecedorNome: 'Fornecedor Barato', valor: 3900, prazoDias: 3 } });
check('cotação 2 criada', r.status === 201);
const cotBarata = r.data.item.id;
r = await dono(`/api/cotacoes/${cotBarata}/escolher`, { method: 'POST', body: {} });
check('cotação escolhida', r.status === 200 && r.data.item.status === 'escolhida');
r = await dono('/api/cotacoes');
check('outra cotação do item vira recusada', r.data.itens.find((c) => c.fornecedorNome === 'Fornecedor Caro').status === 'recusada');

r = await encarregado('/api/tarefas', { method: 'POST', body: { titulo: 'Conferir ferragem teste', obraId: obraA.id, responsavel: 'Equipe teste' } });
check('encarregado cria tarefa da obra dele', r.status === 201);
const tarefaId = r.data.item.id;
r = await encarregado(`/api/tarefas/${tarefaId}`, { method: 'PATCH', body: { status: 'concluida' } });
check('tarefa concluída', r.status === 200 && r.data.item.status === 'concluida');

r = await dono('/api/medicoes', { method: 'POST', body: { obraId: obraA.id, titulo: 'Medição teste 01', valor: 30000, percentual: 30, data: hoje } });
check('medição criada', r.status === 201);
const medId = r.data.item.id;
r = await dono(`/api/medicoes/${medId}/aprovar`, { method: 'POST', body: {} });
check('medição aprovada gera a receber', r.status === 200 && r.data.item.status === 'aprovada' && !!r.data.item.lancamentoId);
r = await dono(`/api/medicoes/${medId}/aprovar`, { method: 'POST', body: {} });
r = await dono('/api/lancamentos');
check('reaprovar medição não duplica lançamento',
  r.data.itens.filter((l) => l.categoria === 'Medição').length === 1);

const pdfTeste = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 teste').toString('base64');
r = await dono('/api/documentos', { method: 'POST', body: { obraId: obraA.id, titulo: 'Contrato teste', tipo: 'Contrato', arquivoDataUrl: pdfTeste, arquivoNome: 'contrato.pdf' } });
check('documento PDF da obra enviado', r.status === 201 && !!r.data.item.arquivo, JSON.stringify(r.data));
r = await dono('/api/documentos', { method: 'POST', body: { obraId: obraA.id, titulo: 'Arquivo falso', arquivoDataUrl: 'data:application/pdf;base64,' + Buffer.from('nao e pdf').toString('base64') } });
check('documento inválido é recusado', r.status === 400);

r = await dono('/api/orcamento', { method: 'POST', body: { obraId: obraA.id, categoria: 'Material', valorPrevisto: 10000, descricao: 'Materiais da estrutura' } });
check('item de orçamento criado', r.status === 201);
r = await dono('/api/orcamento');
const orcItem = r.data.itens[0];
check('orçamento previsto × realizado (despesa Material de 1500)',
  orcItem.realizado === 1500 && orcItem.diferenca === 8500 && orcItem.percentualConsumido === 15, JSON.stringify(orcItem));

// 10) Desativar funcionário corta o acesso
r = await dono('/api/usuarios');
const encId = r.data.itens.find((u) => u.email === 'enc@teste.local').id;
r = await dono(`/api/usuarios/${encId}`, { method: 'PATCH', body: { ativo: false } });
check('dono desativa funcionário', r.status === 200 && r.data.item.ativo === false);
r = await encarregado('/api/me');
check('sessão do desativado cai na hora', r.status === 401);

console.log(`\nTODOS OS ${passed} TESTES PASSARAM`);
