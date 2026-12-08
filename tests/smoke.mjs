// Roteiro automatizado de ponta a ponta. Uso:
//   PORT=34567 DATA_DIR=/tmp/j4-test node server.js &
//   BASE=http://localhost:34567 DATA_DIR=/tmp/j4-test node tests/smoke.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = process.env.BASE || 'http://localhost:34567';
let passed = 0;
function check(name, cond, extra = '') {
  if (!cond) throw new Error(`FALHOU: ${name} ${extra}`);
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}
function client(base = BASE) {
  let cookie = '';
  return async (path, { method = 'GET', body } = {}) => {
    const resp = await fetch(base + path, {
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

// 1b) Carga inicial migrada do Painel da Construtora já está lá após o setup
r = await dono('/api/clientes');
const irinas = r.data.itens.filter((c) => c.nome === 'Irina');
check('seed: cliente Irina cadastrada uma vez', irinas.length === 1, JSON.stringify(r.data.itens));
r = await dono('/api/obras');
const obrasSeed = r.data.itens.filter((o) => o.nome === 'Perdizes - Manutenção Predial');
check('seed: obra Perdizes cadastrada uma vez', obrasSeed.length === 1, JSON.stringify(r.data.itens.map((o) => o.nome)));
const obraSeed = obrasSeed[0];
check('seed: obra com cliente, endereço, orçamento, progresso, responsável e observações exatos',
  obraSeed.clienteId === irinas[0].id && obraSeed.clienteNome === 'Irina'
  && obraSeed.endereco === 'Rua Apinajés, 931 - Perdizes, São Paulo - SP, 05017-000'
  && obraSeed.dataInicio === '2026-10-01' && obraSeed.orcamento === 20000 && obraSeed.progresso === 60
  && obraSeed.responsavel === 'Breno' && obraSeed.status === 'em andamento'
  && obraSeed.observacoes === 'Falta depósito, instalação de drenagem subsolo, pintura, grelha e pastilhas ducha.',
  JSON.stringify(obraSeed));
const etapasSeed = (obraSeed.etapas || []).filter((e) => e.nome === 'Depósito');
check('seed: etapa Depósito com datas, progresso e status exatos',
  etapasSeed.length === 1 && etapasSeed[0].dataInicio === '2026-12-01' && etapasSeed[0].dataFim === '2026-12-11'
  && etapasSeed[0].percentual === 45 && etapasSeed[0].status === 'em andamento',
  JSON.stringify(obraSeed.etapas));
r = await dono('/api/lancamentos');
const lancSeed = r.data.itens.filter((l) => l.descricao === 'Weverton-Pintor');
check('seed: despesa Weverton-Pintor uma vez, exata e sem obra vinculada',
  lancSeed.length === 1 && lancSeed[0].tipo === 'despesa' && lancSeed[0].categoria === 'Mão de obra'
  && lancSeed[0].valor === 1800 && lancSeed[0].vencimento === '2026-10-20' && lancSeed[0].status === 'pendente'
  && !lancSeed[0].obraId
  && lancSeed[0].observacoes === 'Serviço no Santander de pintura\nOrçamento passado errado',
  JSON.stringify(lancSeed));
r = await dono('/api/dashboard');
const obraSeedDash = r.data.obras.find((o) => o.id === obraSeed.id);
check('seed: dashboard mostra a obra com progresso de 60%', !!obraSeedDash && obraSeedDash.progresso === 60);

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
check('fluxo de caixa calculado dos lançamentos', r.data.fluxoCaixa.despesasPagas === 1500 && r.data.porObra.find((o) => o.obraId === obraA.id).despesas === 1500, JSON.stringify(r.data.fluxoCaixa));

// 8b) Ciclo de conversão de caixa: prazos, capital preso, buraco e quebra por obra
const dataRel = (dias) => new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10);
r = await dono('/api/lancamentos');
const lancMaterial = r.data.itens.find((l) => l.descricao === 'Compra de material teste');
r = await dono(`/api/lancamentos/${lancMaterial.id}`, { method: 'PATCH', body: { competencia: dataRel(-15) } });
check('competência do lançamento salva para o ciclo', r.status === 200 && r.data.item.competencia === dataRel(-15));
for (let i = 0; i < 3; i += 1) {
  r = await dono('/api/lancamentos', { method: 'POST', body: { obraId: obraA.id, tipo: 'receita', descricao: `Recebimento ciclo ${i}`, categoria: 'Medição', valor: 10000, competencia: dataRel(-40), vencimento: dataRel(-10), pagoEm: hoje, status: 'pago' } });
  if (r.status !== 201) break;
}
check('receitas pagas do ciclo criadas', r.status === 201);
for (let i = 0; i < 3; i += 1) {
  r = await dono('/api/lancamentos', { method: 'POST', body: { obraId: obraA.id, tipo: 'despesa', descricao: `Pagamento material ciclo ${i}`, categoria: 'Material', valor: 10000, competencia: dataRel(-15), vencimento: dataRel(-5), pagoEm: hoje, status: 'pago' } });
  if (r.status !== 201) break;
}
check('despesas pagas do ciclo criadas', r.status === 201);
r = await dono('/api/lancamentos', { method: 'POST', body: { obraId: obraA.id, tipo: 'receita', descricao: 'A receber ciclo', categoria: 'Medição', valor: 20000, competencia: hoje, vencimento: dataRel(20), status: 'pendente' } });
check('conta a receber do ciclo criada', r.status === 201);
r = await dono('/api/lancamentos', { method: 'POST', body: { obraId: obraA.id, tipo: 'despesa', descricao: 'A pagar ciclo obra A', categoria: 'Material', valor: 5000, competencia: hoje, vencimento: dataRel(10), status: 'pendente' } });
check('conta a pagar da obra A criada', r.status === 201);
r = await dono('/api/lancamentos', { method: 'POST', body: { obraId: obraB.id, tipo: 'despesa', descricao: 'A pagar ciclo obra B', categoria: 'Material', valor: 30000, competencia: hoje, vencimento: dataRel(5), status: 'pendente' } });
check('conta a pagar da obra B criada', r.status === 201);
r = await dono('/api/lancamentos', { method: 'POST', body: { tipo: 'despesa', descricao: 'A pagar ciclo empresa', categoria: 'Escritório', valor: 7000, competencia: hoje, vencimento: dataRel(40), status: 'pendente' } });
check('conta a pagar da empresa criada', r.status === 201);
r = await dono('/api/estoque', { method: 'POST', body: { nome: 'Material ciclo', quantidade: 10, unidade: 'un', estoqueMinimo: 1, obraId: obraA.id, categoria: 'Estrutura' } });
check('estoque do ciclo criado sem custo', r.status === 201);
const estoqueCicloId = r.data.item.id;
r = await dono('/api/dashboard');
check('ciclo sem custo de estoque não inventa prazo de estoque',
  r.data.cicloCaixa && r.data.cicloCaixa.pmr.dias === 40 && r.data.cicloCaixa.pmr.fonte === 'historico'
  && r.data.cicloCaixa.pmp.dias === 15 && r.data.cicloCaixa.estoque.semValorCadastrado === true
  && r.data.cicloCaixa.estoque.prazoDias === null && r.data.cicloCaixa.cicloDias === 25,
  JSON.stringify(r.data.cicloCaixa));
r = await encarregado('/api/dashboard');
check('encarregado não vê ciclo de caixa no painel', r.status === 200 && r.data.cicloCaixa === null && r.data.fluxoCaixa === null);
r = await dono(`/api/estoque/${estoqueCicloId}`, { method: 'PATCH', body: { custoUnitario: 100 } });
check('custo unitário do estoque salvo', r.status === 200 && r.data.item.custoUnitario === 100);
r = await dono('/api/financeiro/resumo');
const ciclo = r.data.cicloCaixa;
check('ciclo com estoque: 2,9 + 40 - 15 = 27,9 dias',
  ciclo && ciclo.incluiEstoque === true && ciclo.estoque.valor === 1000 && ciclo.estoque.prazoDias === 2.9
  && ciclo.cicloDias === 27.9, JSON.stringify(ciclo));
check('capital preso = 20000 + 1000 - 43800 = -22800',
  ciclo.capitalPreso === -22800 && ciclo.componentes.aReceber === 20000
  && ciclo.componentes.aPagar === 43800, JSON.stringify(ciclo.componentes));
check('buraco projetado 30/60/90 inclui vencidos',
  ciclo.buracos[0].buraco === 16800 && ciclo.buracos[0].faltaCaixa === true
  && ciclo.buracos[1].buraco === 23800 && ciclo.buracos[2].buraco === 23800,
  JSON.stringify(ciclo.buracos));
const cicloObraA = ciclo.porObra.find((o) => o.obraId === obraA.id);
const cicloEmpresa = ciclo.porObra.find((o) => o.obraNome === 'Empresa');
check('quebra por obra e Empresa no ciclo',
  ciclo.porObra[0].obraId === obraA.id && cicloObraA.capitalPreso === 16000
  && cicloObraA.prazoRecebimentoDias === 40 && cicloObraA.buracos[0].buraco === -15000
  && cicloEmpresa.capitalPreso === -8800,
  JSON.stringify(ciclo.porObra));
check('alertas do ciclo trazem buraco e conta vencida',
  ciclo.alertas.some((a) => a.tipo === 'buraco_30') && ciclo.alertas.some((a) => a.tipo === 'pagar_vencido'),
  JSON.stringify(ciclo.alertas));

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
  r.data.fluxo6Meses.length === 6 && r.data.despesasPorCategoria.some((c) => c.categoria === 'Material' && c.valor === 66500));
r = await encarregado('/api/estoque');
check('encarregado vê estoque da obra atribuída', r.status === 200 && r.data.itens.length === 2 && r.data.itens.every((i) => i.obraId === obraA.id));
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
  r.data.itens.filter((l) => l.descricao.startsWith('Medição Medição teste')).length === 1);

const pdfTeste = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 teste').toString('base64');
r = await dono('/api/documentos', { method: 'POST', body: { obraId: obraA.id, titulo: 'Contrato teste', tipo: 'Contrato', arquivoDataUrl: pdfTeste, arquivoNome: 'contrato.pdf' } });
check('documento PDF da obra enviado', r.status === 201 && !!r.data.item.arquivo, JSON.stringify(r.data));
r = await dono('/api/documentos', { method: 'POST', body: { obraId: obraA.id, titulo: 'Arquivo falso', arquivoDataUrl: 'data:application/pdf;base64,' + Buffer.from('nao e pdf').toString('base64') } });
check('documento inválido é recusado', r.status === 400);

r = await dono('/api/orcamento', { method: 'POST', body: { obraId: obraA.id, categoria: 'Material', valorPrevisto: 10000, descricao: 'Materiais da estrutura' } });
check('item de orçamento criado', r.status === 201);
r = await dono('/api/orcamento');
const orcItem = r.data.itens[0];
check('orçamento previsto × realizado (despesas Material da obra A)',
  orcItem.realizado === 36500 && orcItem.diferenca === -26500 && orcItem.percentualConsumido === 365, JSON.stringify(orcItem));


// 9c) Expansão master: composições, orçamento detalhado, cronograma, RDO, qualidade,
// financeiro avançado, CRM, indicadores, contratos e RH
r = await dono('/api/composicoes', { method: 'POST', body: { codigo: 'ALV01', nome: 'Alvenaria teste', unidade: 'm2', fonte: 'Própria',
  itens: [
    { tipo: 'insumo', descricao: 'Bloco teste', unidade: 'un', coeficiente: 10, precoUnitario: 2 },
    { tipo: 'mao_obra', descricao: 'Pedreiro teste', unidade: 'h', coeficiente: 0.5, precoUnitario: 40 },
    { tipo: 'equipamento', descricao: 'Andaime teste', unidade: 'dia', coeficiente: 0.1, precoUnitario: 100 },
  ] } });
check('composição criada', r.status === 201);
const compId = r.data.item.id;
r = await dono('/api/composicoes');
check('custo unitário da composição = 20+20+10=50', r.data.itens.find((c) => c.id === compId).custoUnitario === 50, JSON.stringify(r.data.itens));
r = await dono('/api/composicoes/importar-csv', { method: 'POST', body: { conteudo: 'codigo;nome;unidade;fonte;tipoItem;descricaoItem;unidadeItem;coeficiente;precoUnitario\nSIN1;Serviço importado teste;m2;CSV do usuário;insumo;Material importado;kg;2;15,50' } });
check('importação CSV de composições', r.status === 201 && r.data.importadas === 1 && r.data.itens[0].custoUnitario === 31, JSON.stringify(r.data));

r = await dono('/api/orcamento', { method: 'POST', body: { obraId: obraA.id, categoria: 'Alvenaria', descricao: 'Parede teste', composicaoId: compId, quantidade: 100, unidade: 'm2', bdiPercentual: 20 } });
check('orçamento detalhado com composição e BDI (100×50×1,2=6000)', r.status === 201 && r.data.item.valorPrevisto === 6000, JSON.stringify(r.data));
r = await dono('/api/orcamento/curva-abc?obraId=' + obraA.id);
check('curva ABC ordena e classifica', r.data.itens.length >= 2 && r.data.itens[0].valor >= r.data.itens[1].valor && ['A', 'B', 'C'].includes(r.data.itens[0].classe), JSON.stringify(r.data.itens));
r = await dono('/api/orcamento/importar-csv', { method: 'POST', body: { obraId: obraA.id, conteudo: 'categoria;descricao;unidade;quantidade;precoUnitario;bdi\nPintura;Tinta teste;m2;50;20;10' } });
check('importação CSV de orçamento com BDI (50×20×1,1=1100)', r.status === 201 && r.data.itens[0].valorPrevisto === 1100, JSON.stringify(r.data));

const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const dezDiasAtras = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10);
r = await dono(`/api/obras/${obraA.id}/etapas`, { method: 'POST', body: { nome: 'Etapa atrasada teste', percentual: 30, dataInicio: dezDiasAtras, dataFim: ontem, dependeDeNome: 'Fundação' } });
check('etapa com dependência criada', r.status === 201 && r.data.item.dependeDeNome === 'Fundação');
r = await dono('/api/cronograma');
const etapaAtrasada = r.data.itens.find((i) => i.nome === 'Etapa atrasada teste');
check('cronograma marca atraso e % previsto', !!etapaAtrasada && etapaAtrasada.atrasada === true && etapaAtrasada.percentualPrevisto === 100 && r.data.atrasadas >= 1, JSON.stringify(etapaAtrasada));
r = await encarregado('/api/cronograma');
check('encarregado vê cronograma só da obra dele', r.status === 200 && r.data.itens.every((i) => i.obraId === obraA.id));

r = await encarregado('/api/diario', { method: 'POST', body: { obraId: obraA.id, concluidoHoje: 'RDO teste', clima: 'Sol', equipePorFuncao: '2 pedreiros, 1 ajudante', equipamentos: 'Betoneira', atividades: 'Alvenaria do térreo' } });
check('RDO com clima, equipe por função e equipamentos', r.status === 201 && r.data.item.clima === 'Sol' && r.data.item.equipamentos === 'Betoneira');

r = await encarregado('/api/checklists', { method: 'POST', body: { obraId: obraA.id, titulo: 'Inspeção teste', tipo: 'seguranca', responsavel: 'Encarregado Teste',
  itens: [{ descricao: 'Uso de EPI teste', resultado: 'nao_conforme', observacao: 'Faltou capacete' }, { descricao: 'Prumo teste', resultado: 'conforme' }] } });
check('checklist gera pendência do não conforme', r.status === 201 && r.data.pendenciasCriadas === 1, JSON.stringify(r.data));
r = await dono('/api/pendencias');
check('pendência (punch list) aberta existe', r.data.itens.some((x) => x.titulo === 'Uso de EPI teste' && x.status === 'aberta'));

r = await dono('/api/contasBancarias', { method: 'POST', body: { banco: 'Santander Empresas', agencia: '0001', conta: '12345-6', saldoInicial: 5000 } });
check('conta bancária cadastrada', r.status === 201);
r = await dono('/api/lancamentos', { method: 'POST', body: { obraId: obraA.id, tipo: 'receita', descricao: 'Receita DRE teste', categoria: 'Medição', centroCusto: 'Obra Teste A', valor: 10000, vencimento: hoje, status: 'pago', pagoEm: hoje } });
check('lançamento com centro de custo', r.status === 201 && r.data.item.centroCusto === 'Obra Teste A');
r = await dono('/api/financeiro/dre?obraId=' + obraA.id);
check('DRE por obra com receitas e resultado', r.data.totalReceitas >= 10000 && r.data.centrosCusto.length >= 1, JSON.stringify(r.data));
r = await dono('/api/financeiro/resumo');
check('resumo traz fluxo projetado e contas', Array.isArray(r.data.fluxoProjetado) && r.data.fluxoProjetado.length === 6 && r.data.contasBancarias.length === 1);
r = await dono('/api/financeiro/exportar.csv');
check('exportação CSV de lançamentos responde 200', r.status === 200);

r = await dono('/api/oportunidades', { method: 'POST', body: { nome: 'Reforma teste CRM', contato: 'Lead Teste', origem: 'Instagram', valor: 80000, etapaFunil: 'visita', proximoFollowUp: ontem } });
check('oportunidade CRM criada', r.status === 201);
const opId = r.data.item.id;
r = await dono(`/api/oportunidades/${opId}/converter`, { method: 'POST', body: {} });
check('oportunidade converte em cliente + proposta', r.status === 200 && !!r.data.cliente && !!r.data.proposta && r.data.item.etapaFunil === 'proposta', JSON.stringify(r.data));
r = await dono(`/api/oportunidades/${opId}/converter`, { method: 'POST', body: {} });
r = await dono('/api/propostas');
check('reconverter não duplica proposta', r.data.itens.filter((x) => x.titulo === 'Reforma teste CRM').length === 1);

const em10dias = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
r = await dono('/api/contratos', { method: 'POST', body: { obraId: obraA.id, titulo: 'Contrato teste CRM', parteNome: 'Lead Teste', valor: 80000, dataInicio: hoje, dataFim: em10dias, statusAssinatura: 'enviado' } });
check('contrato com status de assinatura', r.status === 201 && r.data.item.statusAssinatura === 'enviado');

r = await dono('/api/presencas', { method: 'POST', body: { nome: 'Funcionário Teste', obraId: obraA.id, data: hoje, status: 'falta' } });
check('presença/falta registrada', r.status === 201 && r.data.item.status === 'falta');
r = await dono('/api/rhDocumentos', { method: 'POST', body: { nome: 'Funcionário Teste', tipo: 'ASO', validade: em10dias } });
check('documento RH com vencimento', r.status === 201);

r = await dono(`/api/obras/${obraA.id}`, { method: 'PATCH', body: { areaM2: 200 } });
check('área da obra para custo/m²', r.status === 200 && r.data.item.areaM2 === 200);
r = await dono('/api/indicadores');
const indObra = r.data.porObra.find((o) => o.obraId === obraA.id);
check('indicadores: margem, custo/m², conversão e alertas',
  !!indObra && indObra.custoM2 !== null && r.data.propostas.ganhas >= 1
  && r.data.cronograma.etapasAtrasadas >= 1 && r.data.crm.followUpsVencidos >= 0
  && r.data.contratosVencendo >= 1 && !!r.data.cicloCaixa && r.data.cicloCaixa.porObra.length >= 3, JSON.stringify(r.data));
r = await dono('/api/indicadores/exportar.csv');
check('exportação CSV de indicadores responde 200', r.status === 200);

for (const rota of ['/api/oportunidades', '/api/indicadores', '/api/contratos', '/api/composicoes']) {
  r = await encarregado(rota);
  check(`encarregado sem acesso a ${rota} (403)`, r.status === 403);
}
r = await dono('/api/dashboard');
check('dashboard traz alertas da expansão', !!r.data.alertas && r.data.alertas.cronogramaAtrasadas >= 1 && r.data.alertas.pendenciasAbertas >= 1);

// 10) Desativar funcionário corta o acesso
r = await dono('/api/usuarios');
const encId = r.data.itens.find((u) => u.email === 'enc@teste.local').id;
r = await dono(`/api/usuarios/${encId}`, { method: 'PATCH', body: { ativo: false } });
check('dono desativa funcionário', r.status === 200 && r.data.item.ativo === false);
r = await encarregado('/api/me');
check('sessão do desativado cai na hora', r.status === 401);

// 11) Reiniciar o servidor com o mesmo banco não duplica a carga inicial
const dataDir = process.env.DATA_DIR || '/tmp/j4-test';
if (fs.existsSync(path.join(dataDir, 'db.json'))) {
  const porta2 = Number(new URL(BASE).port || 34567) + 1;
  const serverJs = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.js');
  const filho = spawn(process.execPath, [serverJs], {
    env: { ...process.env, PORT: String(porta2), DATA_DIR: dataDir },
    stdio: 'ignore',
  });
  try {
    const dono2 = client(`http://localhost:${porta2}`);
    let pronto = false;
    for (let i = 0; i < 50 && !pronto; i += 1) {
      try { r = await dono2('/api/status'); pronto = r.status === 200; } catch { /* ainda subindo */ }
      if (!pronto) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    check('servidor reiniciado responde com o mesmo banco', pronto && r.data.needsSetup === false);
    r = await dono2('/api/login', { method: 'POST', body: { email: 'dono@teste.local', senha: 'senha-dono-123' } });
    check('dono loga após reiniciar', r.status === 200);
    r = await dono2('/api/obras');
    check('reiniciar não duplica a obra do seed',
      r.data.itens.filter((o) => o.nome === 'Perdizes - Manutenção Predial').length === 1);
    r = await dono2('/api/clientes');
    check('reiniciar não duplica a cliente Irina',
      r.data.itens.filter((c) => c.nome === 'Irina').length === 1);
    r = await dono2('/api/lancamentos');
    check('reiniciar não duplica a despesa Weverton-Pintor',
      r.data.itens.filter((l) => l.descricao === 'Weverton-Pintor').length === 1);
  } finally {
    filho.kill();
  }
} else {
  console.log(`(reinicialização não testada: ${dataDir}/db.json não encontrado; rode com DATA_DIR igual ao do servidor)`);
}

console.log(`\nTODOS OS ${passed} TESTES PASSARAM`);
