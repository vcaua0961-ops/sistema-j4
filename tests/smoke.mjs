// Roteiro automatizado de ponta a ponta (projetos separados). Uso:
//   APP_MODE=j4 PORT=34567 DATA_DIR=/tmp/j4-test ADMIN_TOKEN=admin-teste PASSWORD_RESET_DEV_RETURN=1 node server.js &
//   BASE=http://localhost:34567 DATA_DIR=/tmp/j4-test node tests/smoke.mjs
// O servidor principal é o modo J4; a seção de produto sobe um segundo
// servidor APP_MODE=produto com banco temporário próprio.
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
  return async (path, { method = 'GET', body, headers = {} } = {}) => {
    const resp = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', ...headers, ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookie = resp.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const text = await resp.text();
    let data = {};
    try { data = JSON.parse(text); } catch { /* CSV/texto */ }
    return { status: resp.status, data, text, headers: resp.headers };
  };
}
const dono = client();
const encarregado = client();

// 1) Setup do dono
let r = await dono('/api/status');
check('modo J4: status pede setup inicial e declara APP_MODE=j4', r.data.needsSetup === true && r.data.appMode === 'j4');
const raizJ4 = await (await fetch(`${BASE}/`)).text();
check('modo J4: raiz é o sistema J4, sem landing ObraClara', raizJ4.includes('Sistema J4') && !raizJ4.includes('Começar teste'));
r = await dono('/landing');
check('modo J4: /landing não existe', r.status === 404);
r = await dono('/api/empresas/cadastro', { method: 'POST', body: { empresaNome: 'X', nome: 'X', email: 'x@teste.local', senha: 'senha-x-123', aceiteTermos: true } });
check('modo J4: cadastro público de outra construtora é recusado', r.status === 404);
r = await dono('/api/legal/termos');
check('modo J4: termos do produto não são servidos', r.status === 404);
r = await dono('/api/setup', { method: 'POST', body: { nome: 'Dono Teste', email: 'dono@teste.local', senha: 'senha-dono-123' } });
check('setup cria dono e loga', r.status === 201 && r.data.user.cargo === 'dono', JSON.stringify(r.data));
r = await dono('/api/setup', { method: 'POST', body: { nome: 'Outro', email: 'outro@teste.local', senha: 'senha-outro-123' } });
check('segundo setup é recusado', r.status === 409);

// 1b) Carga inicial migrada do Painel da Construtora já está lá após o setup
r = await dono('/api/clientes');
const irinas = r.data.itens.filter((c) => c.nome === 'Irina');
check('seed: Irina cadastrada uma vez como contato/responsável do condomínio Spotlight',
  irinas.length === 1 && irinas[0].observacoes.includes('Contato/responsável do condomínio Edifício Spotlight')
  && !irinas[0].observacoes.includes('papel a confirmar'), JSON.stringify(irinas));
r = await dono('/api/obras');
const obrasSeed = r.data.itens.filter((o) => o.nome === 'Perdizes - Manutenção Predial');
check('seed: obra Perdizes cadastrada uma vez', obrasSeed.length === 1, JSON.stringify(r.data.itens.map((o) => o.nome)));
const obraSeed = obrasSeed[0];
check('seed: obra com cliente formal, endereço, orçamento, progresso e responsável',
  obraSeed.clienteNome === 'Edifício Spotlight Perdizes' && obraSeed.contatoNome === 'Irina'
  && obraSeed.contatoDescricao === 'Contato/responsável do condomínio Edifício Spotlight'
  && obraSeed.observacoes.includes('Irina é contato/responsável do condomínio Edifício Spotlight')
  && !obraSeed.observacoes.includes('papel a confirmar')
  && obraSeed.endereco === 'Rua Apinajés, 931 - Perdizes, São Paulo - SP, 05017-000'
  && obraSeed.dataInicio === '2026-10-01' && obraSeed.orcamento === 20000 && obraSeed.progresso === 60
  && obraSeed.responsavel === 'Breno' && obraSeed.status === 'em andamento'
  && obraSeed.observacoes.includes('Falta depósito, instalação de drenagem subsolo, pintura, grelha e pastilhas ducha.'),
  JSON.stringify(obraSeed));
const etapasSeed = (obraSeed.etapas || []).filter((e) => e.nome === 'Depósito');
check('seed: etapa Depósito com datas, progresso e status exatos',
  etapasSeed.length === 1 && etapasSeed[0].dataInicio === '2026-12-01' && etapasSeed[0].dataFim === '2026-12-11'
  && etapasSeed[0].percentual === 45 && etapasSeed[0].status === 'em andamento',
  JSON.stringify(obraSeed.etapas));
r = await dono('/api/lancamentos');
const lancSeed = r.data.itens.filter((l) => l.descricao === 'Weverton-Pintor')
  .sort((a, b) => a.parcelaNumero - b.parcelaNumero);
check('seed V16: Weverton corrigido para R$ 1.200 em 3x R$ 400, sem divergência ativa',
  lancSeed.length === 3
  && lancSeed.every((l) => l.tipo === 'despesa' && l.categoria === 'Mão de obra'
    && l.valor === 400 && l.competencia === '2026-10-28' && l.status === 'pendente'
    && !l.obraId && !!l.fornecedorId && l.valorConfessado === 1200
    && l.valorConfessadoDocumentoOriginal === 1800 && l.divergenciaAcordo === 0
    && l.divergenciaHistoricaResolvida === 600 && l.parcelaTotal === 3
    && l.valorTotalParcelamento === 1200
    && l.grupoParcelamentoId === 'grupo-confissao-weverton-v16'
    && l.parcelasDocumento.length === 3
    && l.parcelasDocumento.reduce((a, p) => a + p.valor, 0) === 1200
    && !l.observacoes.includes('DIVERGÊNCIA A CONFERIR ANTES DE PAGAR')
    && l.observacoes.includes('total correto R$ 1.200,00')
    && l.observacoes.includes('não é mais pendência ativa'))
  && lancSeed.reduce((a, l) => a + l.valor, 0) === 1200
  && lancSeed.map((l) => l.vencimento).join(',') === '2026-12-11,2027-01-05,2027-02-05',
  JSON.stringify(lancSeed));
const lancRenato = r.data.itens.filter((l) => l.seedId === 'lancamento-renato-pintor-divida');
check('seed V13: dívida Renato Pintor R$ 575 (825-250), divergência de R$ 50 da mensagem',
  lancRenato.length === 1 && lancRenato[0].tipo === 'despesa' && lancRenato[0].categoria === 'Mão de obra'
  && lancRenato[0].valor === 575 && lancRenato[0].vencimento === '2026-12-04'
  && lancRenato[0].status === 'pendente' && !lancRenato[0].pagoEm
  && !lancRenato[0].obraId && !!lancRenato[0].fornecedorId
  && lancRenato[0].valorOriginalMencionado === 825 && lancRenato[0].abatimentoMencionado === 250
  && lancRenato[0].saldoAlegadoMensagem === 625 && lancRenato[0].saldoCalculado === 575
  && lancRenato[0].divergenciaMensagem === 50
  && lancRenato[0].observacoes.includes('825 - 250 = 575')
  && lancRenato[0].observacoes.includes('nenhum vínculo de obra foi inventado'),
  JSON.stringify(lancRenato));
const lancGlobal = r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-confissao-global-'));
check('seed V36: global das confissões R$ 11.380 em lançamentos individuais, Gilmar só R$ 800',
  lancGlobal.length === 7
  && lancGlobal.reduce((a, l) => a + l.valor, 0) === 11380
  && lancGlobal.every((l) => l.tipo === 'despesa' && l.status === 'pendente'
    && !l.vencimento && !l.pagoEm && !!l.fornecedorId
    && l.grupoConfissoesGlobalId === 'grupo-confissoes-global-v36'
    && l.valorGlobalConfissoes === 11380 && l.parcelasDefinidas === false
    && l.dataDecisaoGlobal === '2026-12-22'
    && l.observacoes.includes('decisão do dono em 22/12/2026')
    && l.observacoes.includes('Ainda sem parcelas nem vencimento definidos'))
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-helio-v36').valor === 2050
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-ismael-v36').valor === 1000
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-mario-eletricista-v36').valor === 1550
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-felipe-filho-robson-v36').valor === 1180
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-jackson-v36').valor === 1800
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-robson-pedreiro-v36').valor === 3000
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-gilmar-v36').valor === 800
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-gilmar-v36').valorForaGlobal === 4000
  && lancGlobal.find((l) => l.seedId === 'lancamento-confissao-global-gilmar-v36')
    .observacoes.includes('R$ 4.000,00 de mão de obra do Gilmar pela empresa ficam fora'),
  JSON.stringify(lancGlobal));
check('seed V24: Cristiano sem lançamento/conta a pagar',
  !r.data.itens.some((l) => String(l.seedId || '').includes('cristiano')
    || String(l.descricao || '').toLowerCase().includes('cristiano')));
check('seed V25: Marketing sem lançamento/conta a pagar',
  !r.data.itens.some((l) => String(l.seedId || '').includes('marketing')
    || String(l.descricao || '').toLowerCase().includes('marketing')));
check('seed V26: Felipe advogado sem lançamento/conta a pagar',
  !r.data.itens.some((l) => String(l.seedId || '').includes('felipe-advogado')
    || String(l.descricao || '').toLowerCase().includes('felipe advogado')));
r = await dono('/api/tarefas');
check('seed V19+V20: pendências financeiras de Felipe e Robson marcada feita e somando no total a pagar (V36)',
  r.data.itens.filter((t) => t.seedId === 'tarefa-confirmar-divida-felipe'
    && t.titulo === 'Falta fazer confissão de pagamento parcelada — Felipe (filho do Robson)'
    && t.prioridade === 'alta' && t.status === 'concluida' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === 1180 && t.valorTotalConfirmado === 1180
    && t.componentesValorInformado.length === 2
    && t.componentesValorInformado[0].valor === 1000
    && t.componentesValorInformado[1].valor === 180
    && t.valorExatoConfirmado === true
    && t.confissaoDividaRegistrada === false
    && t.registrarComoDivida === true && t.somaTotalAPagar === true
    && t.descricao.includes('R$ 1.000,00 mais R$ 180,00 de passagem')
    && t.descricao.includes('Não somar como conta a pagar ainda')).length === 1
  && r.data.itens.filter((t) => t.seedId === 'tarefa-confirmar-divida-robson'
    && t.titulo === 'Falta fazer confissão de pagamento parcelada — Robson Pedreiro'
    && t.prioridade === 'alta' && t.status === 'concluida' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === 3000 && t.valorTotalAutorizado === 3000
    && t.diaria === 320 && t.diariaIncluiTransporte === true
    && t.obraDescricao === 'Santander'
    && t.obraEncerradaSemPagamentoIntegral === true
    && t.valorExatoConfirmado === true
    && t.confissaoDividaRegistrada === false
    && t.registrarComoDivida === true && t.somaTotalAPagar === true
    && t.descricao.includes('diária de R$ 320,00 incluindo transporte')
    && t.descricao.includes('Não somar como conta a pagar ainda')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').startsWith('tarefa-confirmar-divida-'))));
check('seed V17: pendência financeira do Mário eletricista marcada feita e somando no total a pagar (V36)',
  r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-mario-eletricista'
    && t.titulo === 'Falta registrar confissão do Mário eletricista'
    && t.prioridade === 'alta' && t.status === 'concluida' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === 1550 && t.periodoNaoPago === 'junho/julho de 2026'
    && t.semContatoAtual === true && t.confissaoDividaRegistrada === false
    && t.registrarComoDivida === true && t.somaTotalAPagar === true
    && t.descricao.includes('obra Santander ligada à MR')
    && t.descricao.includes('não registrar como dívida/conta a pagar neste momento')
    && t.descricao.includes('não soma no total a pagar')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('mario-eletricista'))));
check('seed V18: pendência financeira do Jackson marcada feita e somando no total a pagar (V36)',
  r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-jackson'
    && t.titulo === 'Falta fazer confissão de pagamento parcelada — Jackson'
    && t.prioridade === 'alta' && t.status === 'concluida' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === 1800
    && t.componentesValorInformado.length === 2
    && t.componentesValorInformado[0].valor === 1200
    && t.componentesValorInformado[1].valor === 600
    && t.componentesValorInformado.reduce((a, c) => a + c.valor, 0) === 1800
    && t.servicoSmartFitPagoNaoEntra === true
    && t.confissaoDividaRegistrada === false
    && t.registrarComoDivida === true && t.somaTotalAPagar === true
    && t.descricao.includes('serviço em farmácia não pago')
    && t.descricao.includes('pintura de forro no Calimério')
    && t.descricao.includes('Smart Fit foi pago e não entra')
    && t.descricao.includes('confissão de pagamento parcelada com modelo padrão')
    && t.descricao.includes('Não somar como conta a pagar ainda')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('jackson'))));
check('seed V21: pendência financeira urgente do Gilmar marcada feita e somando no total a pagar (V36)',
  r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-gilmar'
    && t.titulo === 'Falta fazer confissão/acerto — Gilmar'
    && t.prioridade === 'alta' && t.status === 'concluida' && !!t.fornecedorId
    && t.prazo === '2026-12-11' && t.urgente === false && t.valorGlobalAPagar === 800 && t.valorForaGlobal === 4000
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === 4800 && t.valorTotalAConsiderar === 4800
    && t.componentesValorInformado.length === 2
    && t.componentesValorInformado[0].valor === 800
    && t.componentesValorInformado[1].valor === 4000
    && t.componentesValorInformado.reduce((a, c) => a + c.valor, 0) === 4800
    && t.socioJ4 === true && t.eletricista === true
    && t.urgenciaPagamento === 'hoje/amanhã (10-11/12/2026)'
    && t.confissaoDividaRegistrada === false
    && t.registrarComoDivida === true && t.somaTotalAPagar === true
    && t.descricao.includes('sócio da J4 e eletricista')
    && t.descricao.includes('aluguel do Marcolino em 30/11/2026')
    && t.descricao.includes('promessa de pagar na terça seguinte não cumprida')
    && t.descricao.includes('empréstimos a funcionários durante a ausência do dono')
    && t.descricao.includes('Não somar como conta a pagar ainda')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('gilmar'))));
check('seed V22: pendência financeira do Hélio marcada feita e somando no total a pagar (V36)',
  r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-helio'
    && t.titulo === 'Falta fazer confissão de pagamento parcelada — Hélio'
    && t.prioridade === 'alta' && t.status === 'concluida' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === 2050 && t.valorTotalInformado === 2050
    && t.componentesValorInformado.length === 2
    && t.componentesValorInformado[0].valor === 1750
    && t.componentesValorInformado[1].valor === 300
    && t.componentesValorInformado[1].maisUrgente === true
    && t.componentesValorInformado.reduce((a, c) => a + c.valor, 0) === 2050
    && t.componenteMaisUrgenteValor === 300
    && t.confissaoDividaRegistrada === false
    && t.registrarComoDivida === true && t.somaTotalAPagar === true
    && t.descricao.includes('hidráulica finalizada no apartamento do Calimério, nada pago')
    && t.descricao.includes('mais urgentes que os R$ 1.750,00')
    && t.descricao.includes('Não somar como conta a pagar ainda')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('helio'))));
check('seed V23: pendência financeira do Ismael marcada feita e somando no total a pagar (V36)',
  r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-ismael'
    && t.titulo === 'Falta fazer confissão de pagamento — Ismael'
    && t.prioridade === 'alta' && t.status === 'concluida' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === 1000 && t.valorTotalRegistrado === 1000
    && t.diaria === 300 && t.quantidadeDiariasNaoPagas === 3
    && t.somaDiarias === 900 && t.diferencaTotalRegistrado === 100
    && t.periodo === 'fevereiro/2026'
    && t.confissaoDividaRegistrada === false
    && t.registrarComoDivida === true && t.somaTotalAPagar === true
    && t.descricao.includes('três diárias não pagas')
    && t.descricao.includes('diferença de R$ 100,00 explicitada')
    && t.descricao.includes('Não somar como conta a pagar ainda')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('ismael'))));
check('seed V30+V36: proposta das confissões aprovada e global em conta a pagar, sem acordo assinado',
  (() => {
    const porSeed = (id) => r.data.itens.find((t) => t.seedId === id);
    const casos = [
      ['tarefa-pendencia-financeira-helio', 2050, 7, '2027-02-05', '2027-08-05'],
      ['tarefa-pendencia-financeira-ismael', 1000, 5, '2027-02-05', '2027-06-05'],
      ['tarefa-pendencia-financeira-mario-eletricista', 1550, 8, '2027-02-05', '2027-09-05'],
      ['tarefa-confirmar-divida-felipe', 1180, 6, '2027-03-05', '2027-08-05'],
      ['tarefa-pendencia-financeira-jackson', 1800, 9, '2027-04-05', '2027-12-05'],
      ['tarefa-confirmar-divida-robson', 3000, 12, '2027-05-05', '2028-04-05'],
    ];
    const gilmar = porSeed('tarefa-pendencia-financeira-gilmar');
    return casos.every(([id, total, qtd, inicio, fim]) => {
      const t = porSeed(id); const prop = t && t.propostaParcelamentoConfissao;
      return !!prop && prop.status === 'aprovada_pelo_dono_aguardando_assinatura'
        && prop.dataProposta === '2026-12-10' && prop.total === total
        && prop.somaParcelas === total && prop.parcelas.length === qtd
        && prop.parcelas[0].vencimento === inicio
        && prop.parcelas[qtd - 1].vencimento === fim
        && prop.contaAPagar === true && prop.acordoFechado === false
        && prop.premissa.includes('R$ 9.086,50')
        && t.valorInformado === total && t.somaTotalAPagar === true
        && t.registrarComoDivida === true
        && t.descricao.includes('Proposta aprovada pelo Marcolino (10/12/2026), aguardando preenchimento/assinatura:');
    })
      && casos.reduce((a, c) => a + c[1], 0) === 10580
      && porSeed('tarefa-pendencia-financeira-helio').propostaParcelamentoConfissao.pagamentoUrgente.valor === 300
      && porSeed('tarefa-confirmar-divida-felipe').propostaParcelamentoConfissao.parcelas[5].valor === 196.65
      && !!gilmar && !gilmar.propostaParcelamentoConfissao
      && gilmar.valorInformado === 4800 && gilmar.somaTotalAPagar === true && gilmar.valorGlobalAPagar === 800 && gilmar.valorForaGlobal === 4000 && gilmar.status === 'concluida';
  })(),
  JSON.stringify(r.data.itens.filter((t) => t.propostaParcelamentoConfissao)
    .map((t) => [t.seedId, t.propostaParcelamentoConfissao.total])));
check('seed V24: pendência do Cristiano sem valor e fora do total a pagar',
  r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-cristiano'
    && t.titulo === 'Pedir total dos honorários ao Cristiano (contador)'
    && t.prioridade === 'alta' && t.status === 'pendente' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.valorInformado === null && t.valorAConfirmar === true
    && t.rateioPretendido === 'ex-sócios, principalmente Gilmar'
    && t.periodoAConfirmar === true
    && t.registrarComoDivida === false && t.somaTotalAPagar === false
    && t.descricao.includes('honorários ainda sem valor')
    && t.descricao.includes('pagou sozinho desde a saída dele')
    && t.descricao.includes('Sem valor/conta a pagar ainda')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('cristiano'))));
check('seed V25: Marketing planejado, não é dívida, fora do total a pagar',
  r.data.itens.filter((t) => t.seedId === 'tarefa-planejamento-marketing'
    && t.status === 'pendente' && !t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.planejamento === true && t.dividaAtual === false
    && t.valorInformado === 4290 && t.valorTotalPlanejado === 4290
    && t.componentes.length === 2
    && t.componentes[0].valor === 2290 && t.componentes[1].valor === 2000
    && t.componentes.reduce((a, c) => a + c.valor, 0) === 4290
    && t.registrarComoDivida === false && t.somaTotalAPagar === false
    && t.descricao.includes('não é dívida atual')
    && t.descricao.includes('Não registrar como conta a pagar/dívida até decisão')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('marketing'))));
check('seed V26: Felipe advogado planejado, contrato não assinado, fora do total a pagar',
  r.data.itens.filter((t) => t.seedId === 'tarefa-planejamento-felipe-advogado'
    && t.titulo === 'Felipe advogado: assinar contrato e planejar pagamento (não é dívida atual)'
    && t.prioridade === 'alta' && t.status === 'pendente' && !!t.fornecedorId
    && t.categoria === 'financeiro' && t.pendenciaFinanceira === true
    && t.planejamento === true && t.dividaAtual === false
    && t.contratoAssinado === false && t.contratoPago === false
    && t.valorInformado === 1600 && t.valorTotalPlanejado === 1600
    && t.quantidadeParcelas === 2 && t.valorParcela === 800
    && t.componentes.length === 2
    && t.componentes[0].valor === 800 && t.componentes[1].valor === 800
    && t.componentes.reduce((a, c) => a + c.valor, 0) === 1600
    && t.registrarComoDivida === false && t.somaTotalAPagar === false
    && t.descricao.includes('diferente do Felipe filho do Robson')
    && t.descricao.includes('ainda não assinado e não pago')
    && t.descricao.includes('Não registrar como conta a pagar/dívida até assinatura/decisão')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('felipe-advogado'))));
check('seed V27: tarefa Arrumar notebook do Breno, sem prazo/custo inventados',
  r.data.itens.filter((t) => t.seedId === 'tarefa-arrumar-notebook-breno'
    && t.titulo === 'Arrumar notebook' && t.responsavel === 'Breno'
    && t.status === 'pendente' && !t.prazo && t.valorInformado === undefined
    && t.descricao.includes('emergency mode')
    && t.descricao.includes('SSD aparece na BIOS')).length === 1,
  JSON.stringify(r.data.itens.filter((t) => String(t.seedId || '').includes('notebook'))));
r = await dono('/api/fornecedores');
check('seed V17: fornecedor Mário eletricista vinculado à pendência',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-mario-eletricista'
    && f.nome === 'Mário eletricista' && f.categoria === 'Elétrica'
    && !f.telefone && f.observacoes.includes('Sem contato atual')).length === 1);
check('seed V18: fornecedor Jackson vinculado à pendência',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-jackson'
    && f.nome === 'Jackson'
    && f.observacoes.includes('Smart Fit foi pago e não entra')).length === 1);
check('seed V21: fornecedor Gilmar vinculado à pendência',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-gilmar-socio-eletricista'
    && f.nome === 'Gilmar' && f.categoria === 'Elétrica'
    && f.observacoes.includes('Sócio da J4 e eletricista')).length === 1);
check('seed V22: fornecedor Hélio vinculado à pendência',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-helio'
    && f.nome === 'Hélio' && f.categoria === 'Hidráulica'
    && f.observacoes.includes('total de R$ 2.050,00')).length === 1);
check('seed V23: fornecedor Ismael vinculado à pendência',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-ismael'
    && f.nome === 'Ismael'
    && f.observacoes.includes('Total registrado a pedido do dono: R$ 1.000,00')).length === 1);
check('seed V26: fornecedor Felipe advogado vinculado ao planejamento',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-felipe-advogado'
    && f.nome === 'Felipe (advogado)' && f.categoria === 'Advogado'
    && f.observacoes.includes('diferente do Felipe filho do Robson')
    && f.observacoes.includes('total de R$ 1.600,00')).length === 1);
check('seed V24: fornecedor Cristiano contador vinculado à pendência',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-cristiano-contador'
    && f.nome === 'Cristiano' && f.categoria === 'Contador'
    && f.observacoes.includes('honorários ainda sem valor')).length === 1);
check('seed V19+V20: fornecedores Robson e Felipe vinculados às pendências',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-robson-pedreiro'
    && f.nome === 'Robson Pedreiro'
    && f.observacoes.includes('Total autorizado pelo dono: R$ 3.000,00')).length === 1
  && r.data.itens.filter((f) => f.seedId === 'fornecedor-felipe-filho-robson'
    && f.nome === 'Felipe (filho do Robson)'
    && f.observacoes.includes('total confirmado pelo dono de R$ 1.180,00')).length === 1);
r = await dono('/api/lancamentos');
const parcelasCalimerio = r.data.itens
  .filter((l) => String(l.seedId || '').startsWith('lancamento-distrato-calimerio-parcela-'))
  .sort((a, b) => a.parcelaNumero - b.parcelaNumero);
check('seed V15: distrato Calimerio parcelado 12x total R$ 28.224,92, primeira paga, saldo R$ 25.872,84',
  parcelasCalimerio.length === 12
  && parcelasCalimerio[0].status === 'pago' && parcelasCalimerio[0].pagoEm === '2026-11-13'
  && parcelasCalimerio.slice(1).every((l) => l.status === 'pendente' && !l.pagoEm)
  && parcelasCalimerio.slice(1).reduce((a, l) => a + l.valor, 0).toFixed(2) === '25872.84'
  && parcelasCalimerio.every((l) => l.tipo === 'despesa'
    && !!l.obraId && !!l.clienteId && l.parcelaTotal === 12
    && l.valorTotalParcelamento === 28224.92 && l.principalConfessado === 26737.55
    && l.grupoParcelamentoId === 'grupo-distrato-calimerio-v15')
  && parcelasCalimerio.slice(0, 11).every((l) => l.valor === 2352.08)
  && parcelasCalimerio[11].valor === 2352.04
  && parcelasCalimerio.reduce((a, l) => a + l.valor, 0).toFixed(2) === '28224.92'
  && parcelasCalimerio[0].vencimento === '2026-11-13'
  && parcelasCalimerio[1].vencimento === '2026-12-18'
  && parcelasCalimerio[11].vencimento === '2027-10-22'
  && parcelasCalimerio[0].observacoes.includes('Primeira parcela paga por Pix em 13/11/2026')
  && parcelasCalimerio[0].observacoes.includes('Não duplica a receita histórica recebida'),
  JSON.stringify(parcelasCalimerio.map((l) => [l.parcelaNumero, l.valor, l.vencimento])));
r = await dono('/api/contratos');
check('seed V15: contrato de distrato do Calimerio vinculado à obra/cliente',
  r.data.itens.filter((c) => c.seedId === 'contrato-distrato-calimerio'
    && c.valor === 28224.92 && c.valorOriginal === 26737.55
    && !!c.obraId && !!c.clienteId && c.status === 'distratado — em aberto').length === 1);
check('seed V16: contrato do Weverton corrigido para R$ 1.200, histórico de R$ 1.800 preservado',
  r.data.itens.filter((c) => c.seedId === 'contrato-confissao-weverton-farol-santander'
    && c.valor === 1200 && c.valorOriginal === 1800 && c.valorCorrigido === 1200
    && c.parteNome === 'Weverton Luis Braga Rosa'
    && c.observacoes.includes('total correto R$ 1.200,00')
    && !c.observacoes.includes('A CONFERIR ANTES DE PAGAR')).length === 1);
r = await dono('/api/documentos');
check('seed V16: documento restrito do Weverton com correção e histórico',
  r.data.itens.filter((d) => d.seedId === 'documento-confissao-weverton-farol-santander'
    && d.restrito === true && d.observacoes.includes('total correto R$ 1.200,00')
    && d.observacoes.includes('não é mais pendência ativa')).length === 1);
check('seed V15: documento restrito do distrato do Calimerio',
  r.data.itens.filter((d) => d.seedId === 'documento-distrato-calimerio'
    && d.restrito === true && !!d.obraId).length === 1);
r = await dono('/api/dashboard');
const obraSeedDash = r.data.obras.find((o) => o.id === obraSeed.id);
check('seed: dashboard mostra a obra com progresso de 60%', !!obraSeedDash && obraSeedDash.progresso === 60);
r = await dono('/api/propostas');
const propostasSeed = r.data.itens.filter((p) => p.seedId && (p.seedId.startsWith('proposta-icloud-') || p.seedId === 'proposta-perdizes-manutencao-predial'));
const aprovadasSeed = propostasSeed.filter((p) => p.status === 'aprovada');
const naoAprovadasSeed = propostasSeed.filter((p) => p.status === 'recusada');
check('seed iCloud: 22 propostas comerciais uma vez (Piso fora, Nicolas técnica separada)', propostasSeed.length === 22 && new Set(propostasSeed.map((p) => p.seedId)).size === 22,
  JSON.stringify(propostasSeed.map((p) => [p.titulo, p.status, p.valor])));
check('seed iCloud: Perdizes e Calimerio aprovadas, com valores preservados',
  aprovadasSeed.length === 2
  && aprovadasSeed.some((p) => p.titulo === 'Perdizes - Manutenção Predial'
    && p.clienteNome === 'Edifício Spotlight Perdizes' && p.valor === 20000)
  && aprovadasSeed.some((p) => p.seedId === 'proposta-icloud-rua-helena'
    && p.titulo === 'Calimerio - Reforma geral de dois apartamentos'
    && p.clienteNome === 'Calimerio Botos de Carvalho' && p.valor === 102112.50
    && p.observacoes.includes('Rua Doutor Rodrigues Alceu, 291')
    && p.observacoes.includes('Rua Inhambu, 666')
    && p.observacoes.includes('não é Rua Helena')
    && p.observacoes.includes('Diferença proposta × recebido')),
  JSON.stringify(aprovadasSeed));
check('seed iCloud: as outras 20 propostas não aprovadas/recusadas',
  naoAprovadasSeed.length === 20,
  JSON.stringify(propostasSeed.map((p) => [p.titulo, p.status])));
check('seed V33: Roberio fora de Propostas da J4 (documentação externa)',
  r.data.itens.filter((x) => x.seedId === 'proposta-roberio-telhado-robson').length === 0);
r = await dono('/api/documentos');
check('seed V33: documento Roberio preservado como documentação externa, fora dos indicadores/financeiro',
  r.data.itens.filter((d) => d.seedId === 'documento-proposta-roberio-telhado-robson'
    && d.tipo === 'documentacao_externa' && d.statusDocumento === 'externo'
    && d.externo === true && d.foraIndicadoresJ4 === true && d.gerarFinanceiro === false
    && !d.propostaId && !d.clienteId && !d.fornecedorId
    && d.arquivoNome === 'proposta-roberio-telhado-robson.pdf'
    && d.endereco.includes('Parque Penha, São Paulo/SP, CEP 03738-150')
    && d.opcoes[0].valor === 5600 && d.opcoes[1].valor === 7500
    && d.observacoes.includes('Não é proposta, oportunidade, obra ou receita da J4')).length === 1);
r = await dono('/api/tarefas');
check('seed V33: tarefa de acompanhamento Roberio/café em 17/12/2026',
  r.data.itens.filter((t) => t.seedId === 'tarefa-acompanhar-roberio-cafe'
    && t.status === 'pendente' && t.prazo === '2026-12-17'
    && t.titulo.includes('cobrar o café') && t.externo === true
    && t.foraIndicadoresJ4 === true && t.gerarFinanceiro === false).length === 1);
r = await dono('/api/clientes');
check('seed V33: Robson do telhado fora de Clientes da J4',
  r.data.itens.filter((c) => c.seedId === 'cliente-robson-telhado-a-confirmar').length === 0);
r = await dono('/api/fornecedores');
check('seed V33: Roberio fora de Fornecedores da J4',
  r.data.itens.filter((f) => f.seedId === 'fornecedor-roberio-santos').length === 0);
r = await dono('/api/propostas');
const vivazSeed = propostasSeed.find((p) => p.titulo === 'VIVAZ João de Lucca Prime Executivo');
const celebrationSeed = propostasSeed.find((p) => p.titulo === 'Celebration Condomínios');
check('seed iCloud: valores conhecidos preservados',
  vivazSeed && vivazSeed.valor === 7909.80 && celebrationSeed && celebrationSeed.valor === 10215212.80
  && celebrationSeed.descricao.includes('R$ 23.781.969,41'),
  JSON.stringify([vivazSeed, celebrationSeed]));
const valorSeed = (titulo) => (propostasSeed.find((p) => p.titulo === titulo) || {}).valor;
check('seed iCloud: valores reais extraídos dos PDFs, sem proposta comercial zerada',
  propostasSeed.every((p) => p.valor > 0)
  && valorSeed('Fundação de Apoio à Universidade de São Paulo - FUSP') === 87500
  && valorSeed('Calimerio - Reforma geral de dois apartamentos') === 102112.50
  && valorSeed('Sergio Halmarin') === 1500
  && valorSeed('Anderson Oficina') === 469000
  && valorSeed('CasaCBH Manutenção') === 38577.33
  && valorSeed('Nicolas - Instalação de Eletroduto') === 10750
  && valorSeed('Nicolas - Proposta Técnica') === 17208
  && valorSeed('Shopee HUB-LES-15-SERRA-ES') === 511974.98
  && valorSeed('Cyda / Condomínio Charrua') === 5965.32
  && !propostasSeed.some((p) => p.titulo.includes('Piratininga')),
  JSON.stringify(propostasSeed.map((p) => [p.titulo, p.valor])));
r = await dono('/api/cotacoes');
check('Piso Piratininga reclassificado como cotação de fornecedor, fora das propostas',
  r.data.itens.some((c) => c.seedId === 'cotacao-piso-piratininga' && c.valor === 49000
    && c.condicoes.includes('50.900')));
r = await dono('/api/documentos');
const notasSeed = r.data.itens.filter((d) => d.tipo === 'nota_fiscal' && d.faturamentoFormal);
check('notas fiscais cadastradas: 4 de Perdizes + 1 COOPERPAC',
  notasSeed.length === 5
  && notasSeed.filter((d) => d.clienteNome === 'Edifício Spotlight Perdizes').length === 4
  && notasSeed.some((d) => d.clienteNome === 'COOPERPAC' && d.valor === 14556),
  JSON.stringify(notasSeed.map((d) => [d.titulo, d.valor])));
check('documentação da empresa e registros reutilizáveis cadastrados',
  ['documento-empresa-quadro-societario', 'documento-empresa-inscricao-municipal',
   'documento-planilha-galpao-bdi25', 'documento-acervo-hid-dwg',
   'documento-base-bdi-custos-glossarios'].every((id) => r.data.itens.some((d) => d.seedId === id)));
r = await dono('/api/contratos');
check('contratos COOPERPAC/CBH e inventariados cadastrados',
  r.data.itens.some((c) => c.seedId === 'contrato-cooperpac' && c.valor === 11680.50
    && c.observacoes.includes('divergência'))
  && r.data.itens.some((c) => c.seedId === 'contrato-cbh-hidraulico' && c.valor === 35300)
  && r.data.itens.some((c) => c.seedId === 'contrato-registrado-2026-11-14'));
r = await dono('/api/obras');
check('COOPERPAC como histórico encerrado, recebimento a confirmar, sem proposta aprovada',
  r.data.itens.some((o) => o.seedId === 'obra-cooperpac' && o.status.includes('histórico')
    && o.status.includes('recebimento a confirmar') && o.unicaEmAndamento === false));
const obraCalimerio = r.data.itens.find((o) => o.seedId === 'obra-calimerio-reforma-dois-apartamentos');
check('obra Calimerio com dois endereços e reforma geral',
  !!obraCalimerio && obraCalimerio.nome === 'Calimerio - Reforma geral de dois apartamentos'
  && obraCalimerio.clienteNome === 'Calimerio Botos de Carvalho'
  && obraCalimerio.endereco.includes('Rua Doutor Rodrigues Alceu, 291')
  && obraCalimerio.endereco.includes('Rua Inhambu, 666')
  && JSON.stringify(obraCalimerio.enderecos) === JSON.stringify(['Rua Doutor Rodrigues Alceu, 291', 'Rua Inhambu, 666'])
  && obraCalimerio.orcamento === 102112.50 && obraCalimerio.status === 'distratada — encerrada (histórico)'
  && obraCalimerio.observacoes.includes('Distrato/confissão registrado'),
  JSON.stringify(obraCalimerio));
check('MR como parceria Co-Branding guarda-chuva de várias obras',
  r.data.itens.some((o) => o.seedId === 'obra-mr-construcoes-subcontratacao'
    && o.nome === 'Parceria Co-Branding - MR Construções (várias obras)'
    && o.clienteNome === 'MR Construções Ltda'
    && o.status.includes('parceria histórica') && o.status.includes('encerrada')
    && o.observacoes.includes('não uma obra única')));
const obrasSemeadas = r.data.itens.filter((o) => ['obra-perdizes-manutencao-predial',
  'obra-calimerio-reforma-dois-apartamentos', 'obra-mr-construcoes-subcontratacao', 'obra-cooperpac'].includes(o.seedId));
check('realidade: Perdizes/Spotlight em andamento, sem ser a única (Edicarlos também)',
  obrasSemeadas.filter((o) => o.status === 'em andamento').length === 1
  && obrasSemeadas.find((o) => o.status === 'em andamento').seedId === 'obra-perdizes-manutencao-predial'
  && obraSeed.unicaEmAndamento === false && obraSeed.aReceberSpotlight === 9086.50
  && obraSeed.recebidoHistoricoSpotlight === 14601.50,
  JSON.stringify(obrasSemeadas.map((o) => [o.nome, o.status])));
check('Spotlight: impermeabilização concluída e demais atividades a concluir',
  obraSeed.etapas.some((e) => e.seedId === 'etapa-spotlight-impermeabilizacao' && e.status === 'concluída' && e.percentual === 100)
  && obraSeed.etapas.some((e) => e.seedId === 'etapa-spotlight-umidade-repintura' && e.status === 'em andamento')
  && obraSeed.etapas.some((e) => e.seedId === 'etapa-spotlight-garagem-drenagem' && e.status === 'em andamento')
  && obraSeed.atividadesSpotlight.find((a) => a.nome.includes('Impermeabilização')).valorRecebido === 5515
  && obraSeed.observacoes.includes('Total a receber do Spotlight ao concluir')
  && obraSeed.observacoes.includes('R$ 9.086,50'),
  JSON.stringify(obraSeed.etapas));
const obraCarlos = r.data.itens.find((o) => o.seedId === 'obra-carlos-rua-das-carpas');
check('seed V6+V8: obra do Edicarlos em andamento, piso 90x90 51m² empreitada R$4.000, extras pendentes',
  r.data.itens.filter((o) => o.seedId === 'obra-carlos-rua-das-carpas').length === 1
  && !!obraCarlos && obraCarlos.nome === 'Edicarlos - Assentamento de piso 90x90'
  && obraCarlos.clienteNome === 'Edicarlos' && obraCarlos.status === 'em andamento'
  && obraCarlos.orcamento === 4000
  && obraCarlos.endereco.includes('Rua das Carpas, 180') && obraCarlos.endereco.includes('04648-125')
  && obraCarlos.observacoes.includes('Conferir o bairro')
  && obraCarlos.observacoes.includes('empreitada única de R$ 4.000,00')
  && obraCarlos.observacoes.includes('equivalente a R$ 78,43/m²')
  && obraCarlos.observacoes.includes('valor pendente de acerto')
  && obraCarlos.observacoes.includes('Falta pouco: piso do banheiro e reboco da outra parede')
  && obraCarlos.etapas.some((e) => e.seedId === 'etapa-carlos-piso-90x90')
  && obraCarlos.etapas.some((e) => e.seedId === 'etapa-carlos-reboco-paredes' && e.nome.includes('valor pendente de acerto'))
  && obraCarlos.etapas.some((e) => e.seedId === 'etapa-carlos-contrapiso-banheiro' && e.nome.includes('1,85 x 2,00'))
  && obraCarlos.etapas.some((e) => e.seedId === 'etapa-carlos-piso-banheiro'),
  JSON.stringify(obraCarlos));
r = await dono(`/api/orcamentos?obraId=${obraCarlos.id}`); r.data = r.data.itens[0];
check('seed V8: orçamento versionado do Edicarlos confere empreitada R$4.000 (51m², equiv. R$78,43/m²)',
  r.data.valores.orcado === 4000 && r.data.vigente.itens.length === 1
  && r.data.vigente.itens[0].quantidade === 1 && r.data.vigente.itens[0].unidade === 'empreitada'
  && r.data.vigente.itens[0].precoUnitario === 4000
  && r.data.vigente.itens[0].descricao.includes('51 m²')
  && r.data.vigente.itens[0].descricao.includes('R$ 78,43/m²')
  && r.data.vigente.totais.preco === 4000, JSON.stringify(r.data));
r = await dono('/api/obras');
r = await dono('/api/compras');
const comprasDeposito = r.data.itens.filter((c) => String(c.seedId || '').startsWith('compra-deposito-'));
check('seed V7+V28: material do Depósito comprado x falta, com levantamento quantitativo/custo sem frete',
  comprasDeposito.length === 6
  && comprasDeposito.filter((c) => c.status === 'comprada' && c.dataPedido === '2026-12-09' && !c.valorEstimado).length === 3
  && comprasDeposito.some((c) => c.item === 'Bianco' && c.status === 'comprada')
  && comprasDeposito.some((c) => c.item === 'Cimento 20 kg' && c.status === 'comprada')
  && comprasDeposito.some((c) => c.item === 'Cola para piso (tipo a confirmar)' && c.status === 'comprada')
  && comprasDeposito.some((c) => c.seedId === 'compra-deposito-massa-corrida' && c.quantidade === 2
    && c.unidade === 'balde de 25 kg' && c.precoUnitarioEstimado === 49.90 && c.valorEstimado === 99.80
    && c.fornecedorNome === 'Leroy Merlin' && c.status === 'solicitada' && !!c.cotacaoId)
  && comprasDeposito.some((c) => c.seedId === 'compra-deposito-piso-5m2' && c.quantidade === 3
    && c.unidade === 'caixa de 1,97 m²' && c.areaNecessariaM2 === 5 && c.areaTotalCaixasM2 === 5.91
    && c.precoUnitarioEstimado === 13.65 && c.valorEstimado === 40.95
    && c.fornecedorNome === 'Telhanorte' && c.status === 'solicitada' && !!c.cotacaoId
    && c.observacoes.includes('confirmar estoque das 3 caixas')
    && c.observacoes.includes('não comprar rodapé separado'))
  && comprasDeposito.some((c) => c.seedId === 'compra-deposito-cimento-queimado' && c.quantidade === 1
    && c.unidade === 'balde de 5 kg' && c.precoUnitarioEstimado === 89.90 && c.valorEstimado === 89.90
    && c.valorPixEstimado === 71.92 && c.fornecedorNome === 'Telhanorte'
    && c.status === 'solicitada' && !!c.cotacaoId)
  && comprasDeposito.filter((c) => c.status === 'solicitada')
    .reduce((a, c) => Math.round((a + c.valorEstimado) * 100) / 100, 0) === 230.65
  && comprasDeposito.every((c) => c.etapa === 'Depósito' && c.obraId === obraSeed.id)
  && comprasDeposito.filter((c) => c.status === 'solicitada').every((c) =>
    c.levantamentoData === '2026-12-10' && c.levantamentoSemFrete === true
    && c.pendenciaSeedId === 'pendencia-finalizar-deposito-spotlight' && c.gerarContaPagar === false),
  JSON.stringify(comprasDeposito));
r = await dono('/api/cotacoes');
const cotacoesDeposito = r.data.itens.filter((c) => String(c.seedId || '').startsWith('cotacao-deposito-'));
check('seed V28: cotações do Depósito interligadas a obra/etapa/compras, total R$230,65 sem conta a pagar',
  cotacoesDeposito.length === 3
  && cotacoesDeposito.every((c) => c.obraId === obraSeed.id && c.etapa === 'Depósito' && !!c.compraId
    && !!c.fornecedorId && c.status === 'aberta' && c.levantamentoData === '2026-12-10'
    && c.levantamentoSemFrete === true && c.gerarContaPagar === false
    && c.pendenciaSeedId === 'pendencia-finalizar-deposito-spotlight'
    && c.observacoes.includes('Já comprado estimado em R$ 75,99')
    && c.observacoes.includes('total geral estimado em R$ 306,64')
    && c.observacoes.includes('não gera conta a pagar'))
  && cotacoesDeposito.reduce((a, c) => Math.round((a + c.valor) * 100) / 100, 0) === 230.65
  && cotacoesDeposito.some((c) => c.valor === 99.80 && c.fornecedorNome === 'Leroy Merlin')
  && cotacoesDeposito.some((c) => c.valor === 40.95 && c.condicoes.includes('Confirmar estoque das 3 caixas'))
  && cotacoesDeposito.some((c) => c.valor === 89.90 && c.valorPix === 71.92),
  JSON.stringify(cotacoesDeposito));
r = await dono('/api/rh');
check('seed V7: Poli na equipe/RH como auxiliar administrativa, sem login/senha',
  r.data.itens.filter((p) => p.seedId === 'rh-poli-auxiliar-administrativa').length === 1
  && r.data.itens.some((p) => p.nome === 'Poli' && p.cargo === 'Auxiliar administrativa'
    && p.status === 'ativa' && p.observacoes.includes('sem login, sem senha')),
  JSON.stringify(r.data.itens.filter((p) => p.nome === 'Poli')));
r = await dono('/api/pendencias');
check('seed V10: pendência urgente Finalizar depósito atrasada, vinculada a obra/etapa/material',
  r.data.itens.filter((x) => x.seedId === 'pendencia-finalizar-deposito-spotlight').length === 1
  && r.data.itens.some((x) => x.titulo === 'Finalizar depósito' && x.status === 'aberta'
    && x.prioridade === 'alta' && x.prazo === '2026-12-04' && x.obraId === obraSeed.id
    && x.etapa === 'Depósito' && x.atrasada === true && x.urgente === true
    && x.previsaoEtapa === '2026-12-11' && x.valorAReceberAoConcluir === 9086.50
    && x.comprasPendentesSeedIds.length === 3
    && x.cotacoesSeedIds.length === 3
    && x.valorMaterialFaltaEstimado === 230.65 && x.valorJaCompradoEstimado === 75.99
    && x.valorTotalMaterialEstimado === 306.64 && x.levantamentoSemFrete === true
    && x.gerarContaPagar === false
    && x.descricao.includes('falta comprar R$ 230,65')
    && x.descricao.includes('Já comprado estimado em R$ 75,99')
    && x.descricao.includes('R$ 9.086,50 a receber')),
  JSON.stringify(r.data.itens.filter((x) => x.titulo === 'Finalizar depósito')));
r = await dono('/api/lancamentos');
const debitosSimples = r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-simples-nacional-'));
check('seed V11: Simples Nacional em contas a pagar, sem pagamento e sem inflar saldo',
  debitosSimples.length === 3
  && debitosSimples.every((l) => l.tipo === 'despesa' && l.status === 'pendente' && !l.pagoEm
    && l.categoria === 'Impostos — Simples Nacional' && l.centroCusto === 'Empresa')
  && debitosSimples.some((l) => l.valor === 455.18 && l.vencimento === '2026-07-20'
    && l.observacoes.includes('principal R$ 363,53 + multa R$ 72,71 + juros R$ 18,94')
    && l.observacoes.includes('pode atualizar'))
  && debitosSimples.some((l) => l.valor === 285.40 && l.vencimento === '2026-11-23'
    && l.observacoes.includes('principal R$ 267,70 + multa R$ 15,02 + juros R$ 2,68'))
  && debitosSimples.some((l) => l.valor === 123.53 && l.vencimento === '2026-12-21'
    && l.observacoes.includes('receita apurada R$ 2.745,00')
    && l.observacoes.includes('declaração PGDAS-D retificadora')),
  JSON.stringify(debitosSimples));
r = await dono('/api/documentos');
check('seed V11: documentos restritos do Simples Nacional vinculados',
  r.data.itens.filter((d) => String(d.seedId || '').startsWith('documento-simples-nacional-')
    && d.restrito === true && d.tipo === 'imposto').length === 2);
r = await dono('/api/financeiro/resumo');
check('seed V11: a pagar inclui Simples Nacional e saldo em conta segue zerado',
  r.data.fluxoCaixa.aPagar >= 1800 + 455.18 + 285.40 + 123.53
  && r.data.fluxoCaixa.dinheiroEmContaHoje === 0,
  JSON.stringify(r.data.fluxoCaixa));
r = await dono('/api/clientes');
check('clientes Calimerio, Marielle e MR cadastrados uma vez',
  r.data.itens.filter((c) => c.nome === 'Calimerio Botos de Carvalho').length === 1
  && r.data.itens.filter((c) => c.nome === 'Marielle Gonçalves Paiva'
    && c.observacoes.includes('Esposa do Calimerio')).length === 1
  && r.data.itens.filter((c) => c.nome === 'MR Construções Ltda').length === 1);
r = await dono('/api/lancamentos');
const lancCalimerio = r.data.itens.filter((l) => l.seedId === 'lancamento-entrada-indireta-calimerio');
const lancMr = r.data.itens.filter((l) => l.seedId === 'lancamento-entrada-indireta-mr-construcoes');
const lancMarielle = r.data.itens.filter((l) => l.seedId === 'lancamento-entrada-indireta-marielle');
check('Pix Calimerio vinculados à obra como receita sem nota confirmada',
  lancCalimerio.length === 1 && lancCalimerio[0].valor === 28515.50
  && lancCalimerio[0].obraId === obraCalimerio.id
  && lancCalimerio[0].categoria === 'Receita de obra sem nota — confirmada pelo dono'
  && !lancCalimerio[0].descricao.includes('a identificar'),
  JSON.stringify(lancCalimerio));
check('Pix MR vinculados à parceria Co-Branding como receita confirmada',
  lancMr.length === 1 && lancMr[0].valor === 37723.77
  && !!lancMr[0].obraId
  && lancMr[0].categoria === 'Receita de obra sem nota — confirmada pelo dono'
  && lancMr[0].descricao.includes('Co-Branding')
  && lancMr[0].centroCusto === 'Parceria Co-Branding - MR Construções (várias obras)'
  && lancMr[0].observacoes.includes('várias obras diferentes'),
  JSON.stringify(lancMr));
check('Marielle, esposa do Calimerio, vinculada à obra dos dois apartamentos',
  lancMarielle.length === 1 && lancMarielle[0].valor === 8000
  && lancMarielle[0].obraId === obraCalimerio.id
  && lancMarielle[0].categoria === 'Receita de obra sem nota — confirmada pelo dono'
  && lancMarielle[0].descricao.includes('Calimerio / Marielle Gonçalves Paiva (esposa)')
  && lancMarielle[0].observacoes.includes('Marielle é esposa do Calimerio')
  && obraCalimerio.observacoes.includes('Recebido vinculado total: R$ 36.515,50'),
  JSON.stringify(lancMarielle));
r = await dono('/api/financeiro/resumo');
check('faturamento formal separado de receita sem nota confirmada, indiretas e aportes',
  r.data.faturamento.totalFormal === 29157.50
  && r.data.faturamento.perdizes.recebido === 14601.50
  && r.data.faturamento.perdizes.recebidoHistorico === 14601.50
  && r.data.faturamento.perdizes.aReceber === 9086.50
  && r.data.faturamento.perdizes.saldoAReceberAoConcluir === 9086.50
  && r.data.faturamento.perdizes.atividades.find((a) => a.nome.includes('Impermeabilização')).status === 'concluída'
  && r.data.faturamento.perdizes.atividades.find((a) => a.nome.includes('Impermeabilização')).recebido === 5515
  && r.data.faturamento.perdizes.atividades.find((a) => a.nome.includes('umidade')).faltaReceber === 5949
  && r.data.faturamento.perdizes.atividades.find((a) => a.nome.includes('garagem')).faltaReceber === 3137.50
  && r.data.faturamento.dinheiroEmContaHoje === 0
  && r.data.faturamento.recebidoHistorico === 102128.39
  && r.data.faturamento.aReceber === 24742.50
  && r.data.faturamento.cooperpac.faturado === 14556
  && r.data.faturamento.receitaObraSemNotaConfirmada === 77139.27
  && r.data.faturamento.receitaSemNotaCalimerio === 36515.50
  && r.data.faturamento.receitaSemNotaMr === 37723.77
  && r.data.faturamento.entradasIndiretas === 10387.62
  && r.data.faturamento.aportes === 9294.32,
  JSON.stringify(r.data.faturamento));
check('realidade: dinheiro em conta hoje zerado, separado de recebido histórico e a receber',
  r.data.fluxoCaixa.dinheiroEmContaHoje === 0 && r.data.fluxoCaixa.saldoBancario === 0
  && r.data.saldoBancario.dinheiroEmContaHoje === 0
  && r.data.saldoBancario.recebidoHistorico === 102128.39
  && r.data.saldoBancario.aReceber === 24742.50
  && r.data.cicloCaixa.dinheiroEmContaHoje === 0
  && r.data.cicloCaixa.alertas.some((a) => a.tipo === 'saldo_zero'),
  JSON.stringify({ fluxo: r.data.fluxoCaixa, saldo: r.data.saldoBancario }));
r = await dono('/api/lancamentos');
const ajustesRealidade = r.data.itens.filter((l) => l.seedId === 'lancamento-ajuste-realidade-saldo-v5');
const aReceberSpotlight = r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-a-receber-spotlight-'));
check('ajuste de realidade zera a conta sem apagar o histórico',
  ajustesRealidade.length === 1 && ajustesRealidade[0].tipo === 'ajuste_saldo'
  && ajustesRealidade[0].valor === -108522.71 && ajustesRealidade[0].status === 'pago'
  && ajustesRealidade[0].observacoes.includes('não tem R$ 1 em conta'),
  JSON.stringify(ajustesRealidade));
check('a receber Spotlight: outra metade das duas atividades, total R$ 9.086,50 condicionado',
  aReceberSpotlight.length === 2
  && aReceberSpotlight.reduce((a, l) => a + l.valor, 0) === 9086.50
  && aReceberSpotlight.every((l) => l.status === 'pendente' && l.obraId === obraSeed.id
    && l.observacoes.includes('condicionado à conclusão')
    && l.observacoes.includes('não é dinheiro em conta')),
  JSON.stringify(aReceberSpotlight));
const lancEdicarlos = r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-edicarlos-'));
const ajusteEdicarlos = r.data.itens.filter((l) => l.seedId === 'lancamento-ajuste-saldo-edicarlos-v9');
check('seed V9: Edicarlos recebido 1500 sem data + 1400 em 2026-12-04, a receber 1100, saldo não infla',
  lancEdicarlos.length === 3
  && lancEdicarlos.filter((l) => l.status === 'pago').reduce((a, l) => a + l.valor, 0) === 2900
  && lancEdicarlos.some((l) => l.valor === 1500 && l.status === 'pago' && !l.pagoEm && !l.competencia && !l.vencimento
    && l.observacoes.includes('data exata não informada'))
  && lancEdicarlos.some((l) => l.valor === 1400 && l.status === 'pago' && l.pagoEm === '2026-12-04')
  && lancEdicarlos.some((l) => l.valor === 1100 && l.status === 'pendente' && l.obraId === obraCarlos.id
    && l.clienteId === obraCarlos.clienteId && l.observacoes.includes('fora deste saldo'))
  && ajusteEdicarlos.length === 1 && ajusteEdicarlos[0].tipo === 'ajuste_saldo'
  && ajusteEdicarlos[0].valor === -2900 && ajusteEdicarlos[0].status === 'pago',
  JSON.stringify({ lancEdicarlos, ajusteEdicarlos }));
r = await dono('/api/dashboard');
check('painel separa dinheiro em conta hoje, recebido histórico e a receber',
  r.data.fluxoCaixa.dinheiroEmContaHoje === 0
  && r.data.fluxoCaixa.recebidoHistorico === 102128.39
  && r.data.fluxoCaixa.aReceber === 24742.50
  && r.data.cicloCaixa.dinheiroEmContaHoje === 0,
  JSON.stringify(r.data.fluxoCaixa));
r = await dono('/api/indicadores');
check('indicadores mostram faturamento formal e receita sem nota confirmada separados',
  r.data.faturamento.totalFormal === 29157.50 && r.data.faturamento.perdizes.recebido === 14601.50
  && r.data.faturamento.perdizes.aReceber === 9086.50
  && r.data.empresa.saldoBancario.dinheiroEmContaHoje === 0
  && r.data.empresa.saldoBancario.recebidoHistorico === 102128.39
  && r.data.faturamento.receitaObraSemNotaConfirmada === 77139.27);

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

// 6b) Mapa "Perto da obra" em Compras/Suprimentos
const appJsMapa = await (await fetch(`${BASE}/app.js`)).text();
const categoriasMapa = ['Depósito de construção', 'Loja de material de construção', 'Serralheria',
  'Vidraçaria', 'Elétrica', 'Hidráulica', 'Locação de equipamentos', 'Mão de obra/pedreiro'];
check('mapa perto da obra: bloco, seletor de obra/endereço e busca livre no front-end',
  appJsMapa.includes('Perto da obra') && appJsMapa.includes('id="mapa-obra"')
  && appJsMapa.includes('id="mapa-endereco"') && appJsMapa.includes('O que você procura perto da obra?')
  && appJsMapa.includes('Sem endereço cadastrado.'));
check('mapa perto da obra: categorias rápidas completas',
  categoriasMapa.every((categoria) => appJsMapa.includes(`'${categoria}'`)));
check('mapa perto da obra: embed e abertura externa do Google Maps com busca codificada',
  appJsMapa.includes('https://www.google.com/maps?q=${encodeURIComponent(mapaBusca(termo, endereco))}&output=embed')
  && appJsMapa.includes('https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapaBusca(termo, endereco))}')
  && appJsMapa.includes('perto de ${String(endereco'));
const stylesCss = await (await fetch(`${BASE}/styles.css`)).text();
check('visual mobile-first: painel enxuto, detalhe progressivo e saldo neutro',
  appJsMapa.includes("rotulo: 'Saldo em conta'") && appJsMapa.includes('Obra em andamento')
  && appJsMapa.includes('class="ver-mais"') && appJsMapa.includes('novo-details')
  && !appJsMapa.includes('Dinheiro em conta hoje') && !appJsMapa.includes('não é dinheiro em conta')
  && stylesCss.includes('@media(max-width:860px)') && stylesCss.includes('.barra-inferior')
  && stylesCss.includes('.gaveta') && stylesCss.includes('.barra-abas'));

check('apresentação mobile de dados: linhas, grade, chips e detalhes recolhidos',
  appJsMapa.includes('const dadosLinhas') && appJsMapa.includes('const dadosGrade')
  && appJsMapa.includes('const detalhesHtml') && appJsMapa.includes('const chipsHtml')
  && stylesCss.includes('.dados-lista') && stylesCss.includes('.dados-grade')
  && stylesCss.includes('.detalhes-bloco') && stylesCss.includes('.cartoes-mobile'));
check('texto longo escaneável: resumo, destaques, lista curta e completo atrás de toque', 
  appJsMapa.includes('texto-escaneavel') && appJsMapa.includes('resumo-texto')
  && appJsMapa.includes('lista-pontos') && appJsMapa.includes('Ver observação completa')
  && appJsMapa.includes('datasIsoParaBr') && appJsMapa.includes('camposLongos')
  && stylesCss.includes('.texto-escaneavel') && stylesCss.includes('.lista-pontos li'));
check('datas visíveis em dd/mm/aaaa, sem ISO cru nos detalhes principais',
  appJsMapa.includes("['Prazo', `${esc(fmtData(p.prazo || '—'))}")
  && appJsMapa.includes("['Data', esc(fmtData(c.data))]")
  && appJsMapa.includes("['Vigência', `${esc(fmtData(c.dataInicio || '—'))}")
  && !appJsMapa.includes("esc(p.prazo || '—')") && !appJsMapa.includes('esc(c.garantiaAte)')
  && !appJsMapa.includes('esc(d.validade)'));
check('indicadores/financeiro sem despejo em parágrafo corrido',
  !appJsMapa.includes('A receber ${brl(o.aReceber)} · Estoque')
  && !appJsMapa.includes('<strong>Saldo em conta: ${brl(f.dinheiroEmContaHoje')
  && appJsMapa.includes("detalhesHtml('Detalhes', composicao)")
  && appJsMapa.includes("['Capital em operação', brl(c.capitalPreso)]")
  && appJsMapa.includes("['Saldo em conta', brl(f.dinheiroEmContaHoje ?? 0)]"));

// Financeiro abrir/voltar: menu enxuto, telas próprias e voltar preservando scroll.
const finTrecho = appJsMapa.slice(appJsMapa.indexOf('async function vFinanceiro()'), appJsMapa.indexOf('async function vEstoque()'));
check('financeiro mobile: menu enxuto com números principais e áreas tocáveis',
  finTrecho.includes("menu: () =>") && finTrecho.includes('class="metricas fin-metricas"')
  && finTrecho.includes('Saldo em conta') && finTrecho.includes('A receber')
  && finTrecho.includes('A pagar') && finTrecho.includes('Recebido')
  && finTrecho.includes('class="fin-menu"') && finTrecho.includes('data-fin-tela')
  && ['Contas a receber', 'Contas a pagar', 'Lançamentos', 'Fluxo de caixa', 'Por obra', 'DRE', 'Contas e conciliação', 'Novo lançamento']
    .every((titulo) => finTrecho.includes(titulo)));
check('financeiro mobile: cada área abre tela própria com voltar ao menu',
  ['receber:', 'pagar:', 'lancamentos:', 'fluxo:', 'obras:', 'dre:', 'bancos:', 'novo:']
    .every((tela) => finTrecho.includes(tela))
  && finTrecho.includes('data-fin-voltar') && finTrecho.includes("icon('voltar')") && finTrecho.includes('Financeiro</button>')
  && finTrecho.includes("financeiroTela = 'menu'")
  && finTrecho.includes('financeiroScrollMenu = window.scrollY')
  && finTrecho.includes("abrirFinanceiro('menu')"));
check('financeiro mobile: lançamento tocável abre detalhe e volta à lista',
  finTrecho.includes('data-fin-lancamento') && finTrecho.includes('lancamento: () =>')
  && finTrecho.includes('data-fin-voltar-lista') && finTrecho.includes('Voltar</button>')
  && finTrecho.includes('financeiroVoltarPara = financeiroTela')
  && finTrecho.includes('abrirFinanceiro(financeiroTela)'));
check('financeiro mobile: primeira tela sem despejo de blocos empilhados',
  !finTrecho.includes('class="ver-mais"')
  && finTrecho.indexOf('class="fin-menu"') < finTrecho.indexOf('receber: () =>')
  && stylesCss.includes('.fin-menu-item') && stylesCss.includes('.fin-voltar')
  && stylesCss.includes('.fin-item-valor'));

// Editar tudo: botão Editar/Excluir em todos os setores, tela própria com voltar.
check('editar tudo: editor abrir/voltar e ações em todos os setores no front-end',
  appJsMapa.includes('function acoesRegistro') && appJsMapa.includes('data-editar')
  && appJsMapa.includes('data-excluir-registro') && appJsMapa.includes('Editar ${esc(cfg.titulo')
  && appJsMapa.includes("id=\"editor-voltar\"") && appJsMapa.includes('data-fin-marcar-pago')
  && ['propostas', 'obras', 'diario', 'compras', 'lancamentos', 'contasBancarias', 'estoque', 'cotacoes',
    'tarefas', 'medicoes', 'documentos', 'composicoes', 'oportunidades', 'contratos',
    'checklists', 'pendencias', 'assistencias', 'rh', 'presencas', 'rhDocumentos', 'metas']
    .every((c) => appJsMapa.includes(`acoesRegistro('${c}'`))
  && appJsMapa.includes("acoesRegistro(tipo, i)") && appJsMapa.includes('acoesEtapa')
  && appJsMapa.includes('orcamento-item') && stylesCss.includes('.acoes-registro'));


// Redesenho aprovado: sem emojis/simbolos-icone, SVG consistente e abas de sessao.
const indexHtml = await (await fetch(`${BASE}/`)).text();
const landingHtml = await (await fetch(`${BASE}/landing.html`)).text().catch(() => '');
const swJs = await (await fetch(`${BASE}/sw.js`)).text();
const manifest = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
const emojiOuSimboloIcone = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
check('redesenho: zero emojis e simbolos usados como icone na interface',
  !emojiOuSimboloIcone.test(appJsMapa) && !emojiOuSimboloIcone.test(indexHtml)
  && !appJsMapa.includes('MODULE_ICONS') && !appJsMapa.includes('vazio-icone">')
  && appJsMapa.includes('const ICON_PATHS') && appJsMapa.includes('stroke-width="1.8"')
  && appJsMapa.includes('const moduleIcon'));
check('redesenho: abas de sessao sem duplicar, fechar, lista e restaurar',
  appJsMapa.includes('function criarAba') && appJsMapa.includes('abas.find((a) => a.chave === def.chave)')
  && appJsMapa.includes('function fecharAba') && appJsMapa.includes('function abrirListaAbas')
  && appJsMapa.includes('function restaurarAbas') && appJsMapa.includes('localStorage.setItem(chaveAbas()')
  && appJsMapa.includes('data-fechar-aba') && stylesCss.includes('.barra-abas') && stylesCss.includes('.aba.ativa'));
check('redesenho: estado da aba preservado com pane, rolagem e rascunhos',
  appJsMapa.includes('anterior.scroll = window.scrollY') && appJsMapa.includes('montarPane(aba)')
  && appJsMapa.includes('aba.drafts') && appJsMapa.includes('aplicarRascunhos')
  && appJsMapa.includes("campo.type === 'password'"));
check('redesenho: barra inferior Painel, Obras, Financeiro, Diario e Mais conforme permissoes',
  appJsMapa.includes("const preferidos = ['dashboard', 'obras', 'financeiro', 'diario']")
  && appJsMapa.includes("id=\"abrir-mais\"") && appJsMapa.includes('class="gaveta"')
  && stylesCss.includes('.barra-inferior') && stylesCss.includes('env(safe-area-inset-bottom)'));
check('redesenho: tema escuro persistente, busca global, skeleton, toast e offline',
  appJsMapa.includes("localStorage.setItem('j4-tema'") && appJsMapa.includes('data-tema-alternar')
  && stylesCss.includes('html[data-theme="escuro"]')
  && appJsMapa.includes('function abrirBuscaGlobal') && appJsMapa.includes('BUSCA_FONTES')
  && appJsMapa.includes('skeletonHtml') && !appJsMapa.includes('Carregando…')
  && appJsMapa.includes('function toast') && appJsMapa.includes("window.addEventListener('offline'")
  && appJsMapa.includes("'Sincronizando'") && appJsMapa.includes("'Sem conexão'"));
check('redesenho: teclado numerico, foco visivel e tabelas em cartoes no celular',
  appJsMapa.includes("setAttribute('inputmode', 'decimal')")
  && appJsMapa.includes("setAttribute('inputmode', 'tel')")
  && appJsMapa.includes('scrollIntoView({ behavior: \'smooth\', block: \'center\' })')
  && stylesCss.includes('table.tabela-cartoes') && stylesCss.includes('content:attr(data-label)')
  && stylesCss.includes('min-height:44px'));
check('redesenho: PWA e service worker atualizados',
  swJs.includes('app-shell-v20-orcamento-parcelado-mobile') && manifest.start_url === '/app'
  && manifest.display === 'standalone' && indexHtml.includes('skeleton-pagina'));

// Financeiro editável por quem tem editar; somente leitura é recusado no servidor.
r = await dono('/api/usuarios', { method: 'POST', body: { nome: 'Financeira Teste', email: 'fin@teste.local', senha: 'senha-fin-123', cargo: 'financeiro' } });
check('usuária financeiro criada para testar edição', r.status === 201);
const financeira = client();
r = await financeira('/api/login', { method: 'POST', body: { email: 'fin@teste.local', senha: 'senha-fin-123' } });
check('financeiro loga', r.status === 200);
r = await financeira('/api/lancamentos', { method: 'POST', body: { tipo: 'despesa', descricao: 'Lançamento editável', valor: 100, vencimento: '2026-12-20', status: 'pendente' } });
check('financeiro cria lançamento', r.status === 201);
const lancEditId = r.data.item.id;
r = await financeira(`/api/lancamentos/${lancEditId}`, { method: 'PATCH', body: { descricao: 'Lançamento editado', tipo: 'receita', valor: 250.5, obraId: obraA.id, categoria: 'Medição', competencia: '2026-12-01', vencimento: '2026-12-25', status: 'pago', pagoEm: '2026-12-09', natureza: 'opex', comportamento: 'variavel', recorrente: 'sim', observacoes: 'Editado no sistema' } });
check('financeiro edita lançamento completo (descrição/tipo/valor/obra/datas/situação/classificação)',
  r.status === 200 && r.data.item.descricao === 'Lançamento editado' && r.data.item.tipo === 'receita'
  && r.data.item.valor === 250.5 && r.data.item.obraId === obraA.id && r.data.item.status === 'pago'
  && r.data.item.pagoEm === '2026-12-09' && r.data.item.recorrente === 'sim', JSON.stringify(r.data));
r = await dono('/api/usuarios', { method: 'POST', body: { nome: 'Só Leitura', email: 'leitura@teste.local', senha: 'senha-leitura-123', cargo: 'financeiro',
  permissoes: { financeiro: { view: true, edit: false }, propostas: { view: true, edit: false } } } });
check('usuário somente leitura criado', r.status === 201);
const leitura = client();
r = await leitura('/api/login', { method: 'POST', body: { email: 'leitura@teste.local', senha: 'senha-leitura-123' } });
check('somente leitura loga', r.status === 200);
r = await leitura(`/api/lancamentos/${lancEditId}`, { method: 'PATCH', body: { valor: 1 } });
check('somente leitura não edita lançamento (403)', r.status === 403);
r = await leitura(`/api/lancamentos/${lancEditId}`, { method: 'DELETE' });
check('somente leitura não exclui lançamento (403)', r.status === 403);
r = await financeira(`/api/lancamentos/${lancEditId}`, { method: 'DELETE' });
check('matriz aprovada: Financeiro cria/edita/aprova/exporta, mas não exclui (403)', r.status === 403);
r = await dono(`/api/lancamentos/${lancEditId}`, { method: 'DELETE' });
check('exclusão lógica retorna desfazer', r.status === 200 && !!r.data.desfazer && !!r.data.lixeiraId);
const desfazerLanc = r.data.desfazer;
r = await financeira('/api/lancamentos');
check('lançamento excluído some da lista', !r.data.itens.some((l) => l.id === lancEditId));
r = await dono(desfazerLanc, { method: 'POST', body: {} });
check('desfazer restaura lançamento excluído', r.status === 200 && r.data.restaurado === true);
r = await dono(`/api/lancamentos/${lancEditId}`, { method: 'DELETE' });
check('exclusão definitiva posterior continua possível pela lixeira', r.status === 200 && !!r.data.lixeiraId);

// Amostras de edição em outros setores + especiais (diário, etapa, meta, login).
r = await dono('/api/clientes', { method: 'POST', body: { nome: 'Cliente Editável' } });
const clienteEditId = r.data.item.id;
r = await dono(`/api/clientes/${clienteEditId}`, { method: 'PATCH', body: { nome: 'Cliente Editado', telefone: '11999990000' } });
check('cliente editável', r.status === 200 && r.data.item.nome === 'Cliente Editado');
r = await dono(`/api/clientes/${clienteEditId}`, { method: 'DELETE' });
check('cliente excluível por quem edita', r.status === 200);
r = await dono('/api/diario');
const diarioEdit = r.data.itens.find((d) => d.obraId === obraA.id);
r = await encarregado(`/api/diario/${diarioEdit.id}`, { method: 'PATCH', body: { concluidoHoje: 'Fundação pronta (editado pelo autor)' } });
check('autor edita o próprio diário', r.status === 200 && r.data.item.concluidoHoje.includes('editado pelo autor'));
r = await dono(`/api/obras/${obraA.id}/etapas`, { method: 'POST', body: { nome: 'Etapa temporária', percentual: 10 } });
const etapaTempId = r.data.item.id;
r = await dono(`/api/obras/${obraA.id}/etapas/${etapaTempId}`, { method: 'PATCH', body: { nome: 'Etapa temporária editada', percentual: 55 } });
check('etapa editável', r.status === 200 && r.data.item.percentual === 55);
r = await dono('/api/obras');
const obraAposEtapa = r.data.itens.find((o) => o.id === obraA.id);
const etapasApos = obraAposEtapa.etapas || [];
const mediaEtapas = Math.round(etapasApos.reduce((a, e) => a + Number(e.percentual || 0), 0) / Math.max(1, etapasApos.length));
check('editar etapa atualiza o mesmo registro, sem duplicar, e recalcula o progresso da obra',
  etapasApos.filter((e) => e.id === etapaTempId).length === 1
  && etapasApos.find((e) => e.id === etapaTempId).nome === 'Etapa temporária editada'
  && etapasApos.find((e) => e.id === etapaTempId).percentual === 55
  && obraAposEtapa.progresso === mediaEtapas, JSON.stringify(obraAposEtapa));
r = await dono('/api/cronograma');
const itemCron = r.data.itens.find((i) => i.etapaId === etapaTempId);
check('cronograma mostra o percentual atualizado da etapa editada',
  !!itemCron && itemCron.percentual === 55 && itemCron.nome === 'Etapa temporária editada', JSON.stringify(r.data.itens.map((i) => [i.nome, i.percentual])));
r = await dono(`/api/obras/${obraA.id}/etapas/${etapaTempId}`, { method: 'DELETE' });
check('etapa excluível', r.status === 200);

// Auditoria de edição (capturas): salvar atualiza o mesmo registro, sem duplicar.
const edicaoSpecs = [
  ['tarefas', { titulo: 'Tarefa edição auditoria', obraId: obraA.id }, { titulo: 'Tarefa edição auditoria editada' }, 'titulo'],
  ['compras', { item: 'Compra edição auditoria', obraId: obraA.id }, { item: 'Compra edição auditoria editada' }, 'item'],
  ['propostas', { titulo: 'Proposta edição auditoria' }, { titulo: 'Proposta edição auditoria editada' }, 'titulo'],
  ['fornecedores', { nome: 'Fornecedor edição auditoria' }, { nome: 'Fornecedor edição auditoria editado' }, 'nome'],
  ['contratos', { titulo: 'Contrato edição auditoria', parteNome: 'Parte Teste', obraId: obraA.id }, { titulo: 'Contrato edição auditoria editado' }, 'titulo'],
  ['rh', { nome: 'Funcionário edição auditoria' }, { nome: 'Funcionário edição auditoria editado' }, 'nome'],
  ['documentos', { titulo: 'Documento edição auditoria', obraId: obraA.id }, { titulo: 'Documento edição auditoria editado' }, 'titulo'],
  ['lancamentos', { descricao: 'Lançamento edição auditoria', tipo: 'despesa', valor: 10, vencimento: new Date().toISOString().slice(0, 10), status: 'pendente' }, { descricao: 'Lançamento edição auditoria editado', valor: 12 }, 'descricao'],
];
for (const [colecao, criar, editar, campoChave] of edicaoSpecs) {
  r = await dono(`/api/${colecao}`, { method: 'POST', body: criar });
  check(`auditoria edição: ${colecao} criado para editar`, r.status === 201, JSON.stringify(r.data));
  const idEdit = r.data.item.id;
  r = await dono(`/api/${colecao}/${idEdit}`, { method: 'PATCH', body: editar });
  check(`auditoria edição: ${colecao} salva no mesmo registro`, r.status === 200 && r.data.item.id === idEdit && r.data.item[campoChave] === editar[campoChave], JSON.stringify(r.data));
  r = await dono(`/api/${colecao}`);
  check(`auditoria edição: ${colecao} sem duplicata após salvar`, r.data.itens.filter((x) => x.id === idEdit).length === 1 && r.data.itens.filter((x) => x[campoChave] === editar[campoChave]).length === 1, JSON.stringify(r.data.itens.map((x) => x[campoChave])));
  r = await dono(`/api/${colecao}/${idEdit}`, { method: 'DELETE' });
  check(`auditoria edição: ${colecao} de teste excluído`, r.status === 200, JSON.stringify(r.data));
}
r = await dono('/api/metas', { method: 'POST', body: { mes: '2099-01', receitaMeta: 1000 } });
const metaTempId = r.data.item.id;
r = await dono('/api/metas', { method: 'POST', body: { mes: '2099-01', receitaMeta: 2000 } });
check('meta do mesmo mês atualiza sem duplicar', r.status === 200 && r.data.item.id === metaTempId && r.data.item.receitaMeta === 2000);
r = await dono(`/api/metas/${metaTempId}`, { method: 'DELETE' });
check('meta excluível', r.status === 200);
r = await dono('/api/usuarios');
const leituraUser = r.data.itens.find((u) => u.email === 'leitura@teste.local');
r = await dono(`/api/usuarios/${leituraUser.id}`, { method: 'PATCH', body: { nome: 'Só Leitura Editado', email: 'leitura2@teste.local' } });
check('login editável (nome/e-mail)', r.status === 200 && r.data.item.email === 'leitura2@teste.local');
r = await dono(`/api/usuarios/${leituraUser.id}`, { method: 'DELETE' });
check('dono exclui login de funcionário', r.status === 200);

r = await encarregado('/api/obras');
check('mapa perto da obra: encarregado só recebe obra atribuída para o seletor',
  r.status === 200 && r.data.itens.length === 1 && r.data.itens[0].id === obraA.id
  && !r.data.itens.some((o) => o.id === obraB.id));
r = await dono('/api/usuarios', { method: 'POST', body: { nome: 'Campo Sem Compras', email: 'campo@teste.local', senha: 'senha-campo-123', cargo: 'campo', obraIds: [obraA.id] } });
check('usuário de campo sem Compras criado para testar permissão do mapa', r.status === 201);
const campoSemCompras = client();
r = await campoSemCompras('/api/login', { method: 'POST', body: { email: 'campo@teste.local', senha: 'senha-campo-123' } });
check('campo sem Compras loga', r.status === 200);
r = await campoSemCompras('/api/compras');
check('quem não tem Compras/Suprimentos não acessa a tela do mapa (403)', r.status === 403);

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
check('fluxo de caixa calculado dos lançamentos', r.data.fluxoCaixa.despesasPagas === 3852.08 && r.data.porObra.find((o) => o.obraId === obraA.id).despesas === 1500, JSON.stringify(r.data.fluxoCaixa));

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
check('ciclo sem custo de estoque não inventa prazo de estoque (PMR inclui notas de Perdizes)',
  r.data.cicloCaixa && r.data.cicloCaixa.pmr.dias === 29.3 && r.data.cicloCaixa.pmr.fonte === 'historico'
  && r.data.cicloCaixa.pmp.dias === 14 && r.data.cicloCaixa.estoque.semValorCadastrado === true
  && r.data.cicloCaixa.estoque.prazoDias === null && r.data.cicloCaixa.cicloDias === 15.3,
  JSON.stringify(r.data.cicloCaixa));
r = await encarregado('/api/dashboard');
check('encarregado não vê ciclo de caixa no painel', r.status === 200 && r.data.cicloCaixa === null && r.data.fluxoCaixa === null);
r = await dono(`/api/estoque/${estoqueCicloId}`, { method: 'PATCH', body: { custoUnitario: 100 } });
check('custo unitário do estoque salvo', r.status === 200 && r.data.item.custoUnitario === 100);
r = await dono('/api/financeiro/resumo');
const ciclo = r.data.cicloCaixa;
check('ciclo com estoque: 2,9 + 29,3 - 14 = 18,2 dias',
  ciclo && ciclo.incluiEstoque === true && ciclo.estoque.valor === 1000 && ciclo.estoque.prazoDias === 2.9
  && ciclo.cicloDias === 18.2, JSON.stringify(ciclo));
check('capital preso inclui a receber, estoque e a pagar com Renato/Calimerio/global V36: 44742,50 + 1000 - 81891,95 = -36149,45',
  ciclo.capitalPreso === -36149.45 && ciclo.componentes.aReceber === 44742.50
  && ciclo.componentes.aPagar === 81891.95, JSON.stringify(ciclo.componentes));
check('buraco projetado considera saldo em conta de hoje e inclui vencidos/sem vencimento',
  ciclo.dinheiroEmContaHoje === 500
  && ciclo.buracos[0].buraco === 5728.69 && ciclo.buracos[0].faltaCaixa === true
  && ciclo.buracos[1].buraco === 17832.85 && ciclo.buracos[2].buraco === 20184.93,
  JSON.stringify(ciclo.buracos));
const cicloObraA = ciclo.porObra.find((o) => o.obraId === obraA.id);
const cicloEmpresa = ciclo.porObra.find((o) => o.obraNome === 'Empresa');
check('quebra por obra e Empresa no ciclo',
  ciclo.porObra[0].obraId === obraA.id && cicloObraA.capitalPreso === 16000
  && cicloObraA.prazoRecebimentoDias === 40 && cicloObraA.buracos[0].buraco === -15000
  && cicloEmpresa.capitalPreso === -21019.11,
  JSON.stringify(ciclo.porObra));
check('alertas do ciclo trazem conta vencida e buraco de 30 dias com o global V36 sem vencimento',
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
check('encarregado vê medições físicas da obra, sem valores monetários', r.status === 200 && r.data.itens.every((m) => m.obraId === obraA.id && m.valor === undefined));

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
const orcItem = r.data.itens.find((i) => i.obraId === obraA.id && i.categoria === 'Material');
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

// Escala/diárias quinzenais (V34): registro pelo dono, sem inventar presença
r = await dono('/api/rh');
const erick = r.data.itens.find((x) => x.nome === 'Erick');
const brenoRh = r.data.itens.find((x) => x.nome === 'Breno');
check('seed V34: fichas de diária de Erick e Breno, sem ciclo inventado',
  !!erick && erick.cargo === 'Encanador/ajudante' && erick.diariaPadrao === 150 && erick.diariaMinima === 150
  && erick.diariaMaxima === 250 && erick.transportePadrao === 20 && erick.regimePagamento === 'quinzenal'
  && !erick.cicloInicio
  && !!brenoRh && brenoRh.cargo === 'Azulejista/pedreiro' && brenoRh.diariaPadrao === 300
  && brenoRh.diariaMinima === 300 && brenoRh.diariaMaxima === 300 && brenoRh.transportePadrao === 20
  && !brenoRh.cicloInicio, JSON.stringify(r.data.itens.map((x) => [x.nome, x.diariaPadrao, x.cicloInicio])));
r = await dono('/api/diarias/resumo');
check('resumo de diárias: Erick e Breno sem dias, ciclo a confirmar, sem conta a pagar',
  r.data.cicloAConfirmar === true && r.data.totalGeral.dias === 0 && r.data.totalGeral.total === 0
  && r.data.pessoas.filter((x) => ['Erick', 'Breno'].includes(x.nome)).length === 2
  && r.data.pessoas.every((x) => x.cicloAConfirmar === true && x.proximoPagamento === null), JSON.stringify(r.data));
r = await dono('/api/presencas', { method: 'POST', body: { rhId: erick.id, nome: 'Erick', obraId: obraA.id, data: hoje, tipoRegistro: 'diaria', funcao: 'Ajudante', servico: 'Apoio na obra', diariaValor: 150, transporteValor: 20 } });
check('diária do Erick registrada pelo dono, com total do dia e pagamento pendente',
  r.status === 201 && r.data.item.tipoRegistro === 'diaria' && r.data.item.status === 'presente'
  && r.data.item.diariaValor === 150 && r.data.item.transporteValor === 20
  && r.data.item.registradoPor === 'Dono Teste' && r.data.item.pagamentoStatus === 'pendente', JSON.stringify(r.data));
const diariaErickId = r.data.item.id;
r = await dono('/api/presencas', { method: 'POST', body: { rhId: erick.id, nome: 'Erick', obraId: obraA.id, data: hoje, tipoRegistro: 'diaria', diariaValor: 150, transporteValor: 20 } });
check('diária duplicada no mesmo dia é recusada', r.status === 400, JSON.stringify(r.data));
r = await dono('/api/presencas', { method: 'POST', body: { rhId: erick.id, nome: 'Erick', obraId: obraA.id, data: hoje, tipoRegistro: 'diaria', diariaValor: 300, transporteValor: 20 } });
check('diária acima do máximo da ficha do Erick é recusada', r.status === 400, JSON.stringify(r.data));
r = await dono('/api/presencas', { method: 'POST', body: { rhId: brenoRh.id, nome: 'Breno', obraId: obraA.id, data: hoje, tipoRegistro: 'diaria', funcao: 'Azulejista', diariaValor: 300, transporteValor: 20 } });
check('diária do Breno registrada com valores da ficha', r.status === 201 && r.data.item.diariaValor === 300 && r.data.item.transporteValor === 20, JSON.stringify(r.data));
r = await dono('/api/diarias/resumo');
const resumoErick = r.data.pessoas.find((x) => x.nome === 'Erick');
const resumoBreno = r.data.pessoas.find((x) => x.nome === 'Breno');
check('resumo quinzenal: 1 dia cada, totais e pendente por pessoa e por obra',
  resumoErick && resumoErick.dias === 1 && resumoErick.total === 170 && resumoErick.pendente === 170 && resumoErick.pago === 0
  && resumoErick.periodos.length === 1 && resumoErick.periodos[0].dias === 1 && resumoErick.periodos[0].total === 170
  && resumoBreno && resumoBreno.dias === 1 && resumoBreno.total === 320 && resumoBreno.pendente === 320
  && r.data.totalGeral.dias === 2 && r.data.totalGeral.total === 490 && r.data.totalGeral.pendente === 490
  && r.data.porObra.length === 1 && r.data.porObra[0].dias === 2 && r.data.porObra[0].total === 490, JSON.stringify(r.data));
r = await dono('/api/lancamentos');
check('diárias não geram conta a pagar automática',
  !r.data.itens.some((l) => String(l.descricao || '').toLowerCase().includes('diária')
    || String(l.seedId || '').includes('diaria')), JSON.stringify(r.data.itens.map((l) => l.descricao)));
r = await dono(`/api/presencas/${diariaErickId}`, { method: 'PATCH', body: { pagamentoStatus: 'pago' } });
check('diária marcada como paga', r.status === 200 && r.data.item.pagamentoStatus === 'pago', JSON.stringify(r.data));
r = await dono('/api/diarias/resumo');
check('resumo após pagamento: Erick pago, Breno pendente',
  r.data.pessoas.find((x) => x.nome === 'Erick').pago === 170
  && r.data.pessoas.find((x) => x.nome === 'Erick').pendente === 0
  && r.data.totalGeral.pago === 170 && r.data.totalGeral.pendente === 320, JSON.stringify(r.data));

// Presença pelo seletor da ficha (capturas): falta com rhId/obra não vira diária nem conta a pagar.
const amanha = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
r = await dono('/api/presencas', { method: 'POST', body: { rhId: erick.id, nome: 'Erick', obraId: obraA.id, data: amanha, status: 'falta', tipoRegistro: 'presenca', diariaValor: 0, transporteValor: 0 } });
check('falta registrada pelo seletor da ficha, com obra e sem diária',
  r.status === 201 && r.data.item.tipoRegistro === 'presenca' && r.data.item.status === 'falta'
  && r.data.item.rhId === erick.id && r.data.item.obraId === obraA.id && Number(r.data.item.diariaValor || 0) === 0, JSON.stringify(r.data));
r = await dono('/api/diarias/resumo');
check('falta não entra no resumo quinzenal de diárias',
  r.data.totalGeral.dias === 2 && r.data.totalGeral.total === 490, JSON.stringify(r.data));
r = await dono('/api/presencas');
const faltaErick = r.data.itens.find((x) => x.rhId === erick.id && x.data === amanha && x.status === 'falta');
check('falta registrada com total do dia zerado, sem virar diária',
  !!faltaErick && faltaErick.tipoRegistro === 'presenca' && Number(faltaErick.valorTotal || 0) === 0, JSON.stringify(faltaErick));

// Auditoria de front-end (capturas): o editor abre preenchido e visível, o
// seletor de presença é um <select> da ficha e o cronograma não renderiza
// "a" solto nem "0% feito" para tarefa.
const appJs = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'app.js'), 'utf8');
check('front-end: editor não é recolhido como "Novo registro"',
  appJs.includes("if (form.id === 'form-editor') return;"));
check('front-end: presença usa seletor da ficha com diária e transporte',
  appJs.includes('<select name="rhId" id="presencaRhId"') && appJs.includes('id="presencaDiaria"') && appJs.includes('id="presencaTransporte"'));
check('front-end: cronograma sem "a" solto entre datas vazias',
  !appJs.includes("fmtData(i.dataInicio || '')} a ${esc(fmtData(i.dataFim"));
check('front-end: cronograma mostra status da tarefa, não "0% feito"',
  appJs.includes("rotuloStatus(i.status)") && !/strong>\$\{i\.percentual\}% feito/.test(appJs.split('vCronograma')[1].split('async function vQualidade')[0]));
check('front-end: reabrir Editar recarrega os valores atuais do servidor',
  appJs.includes("if (existente.tipo === 'editor') existente.rendered = false;"));
r = await encarregado('/api/diarias/resumo');
check('encarregado sem acesso ao resumo de diárias (403)', r.status === 403);
r = await dono('/api/tarefas');
check('tarefa de confirmação do início do ciclo criada uma vez',
  r.data.itens.filter((t) => t.seedId === 'tarefa-confirmar-ciclo-diarias' && t.status === 'pendente' && !t.prazo).length === 1);

// Azulejista das 14h de 11/12/2026 (V35): obra do Edicarlos, não Spotlight/Depósito.
r = await dono('/api/obras');
const obraEdicarlos = r.data.itens.find((o) => o.nome === 'Edicarlos - Assentamento de piso 90x90');
r = await dono('/api/tarefas');
const tarefaAzulejista = r.data.itens.find((t) => t.seedId === 'tarefa-azulejista-edicarlos-2026-12-11-14h');
check('seed V35: azulejista das 14h de 11/12 vinculado à obra do Edicarlos, não ao Spotlight',
  !!obraEdicarlos && !!tarefaAzulejista && tarefaAzulejista.obraId === obraEdicarlos.id
  && tarefaAzulejista.prazo === '2026-12-11' && tarefaAzulejista.hora === '14:00'
  && tarefaAzulejista.status === 'pendente' && tarefaAzulejista.prioridade === 'alta'
  && String(tarefaAzulejista.descricao || '').includes('Fernando não arranjou nada')
  && String(tarefaAzulejista.descricao || '').includes('Marcolino correu atrás')
  && String(tarefaAzulejista.descricao || '').includes('Não é obra do condomínio/Spotlight')
  && String(tarefaAzulejista.etapa || '').includes('piso 90x90')
  && !r.data.itens.some((t) => t.seedId === 'tarefa-azulejista-spotlight-2026-12-11-14h'),
  JSON.stringify(tarefaAzulejista));
r = await dono('/api/lancamentos');
check('V35 não gera conta a pagar nem diária do azulejista',
  !r.data.itens.some((l) => String(l.seedId || '').includes('azulejista-edicarlos')
    || (String(l.descricao || '').toLowerCase().includes('azulejista') && l.obraId === (obraEdicarlos && obraEdicarlos.id))));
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

for (const rota of ['/api/oportunidades', '/api/indicadores', '/api/composicoes']) {
  r = await encarregado(rota);
  check(`encarregado sem acesso a ${rota} (403)`, r.status === 403);
}
r = await encarregado('/api/contratos');
check('encarregado vê contratos só da obra própria, sem valores', r.status === 200 && r.data.itens.every((c) => c.obraId === obraA.id && c.valor === undefined));
r = await dono('/api/dashboard');
check('dashboard traz alertas da expansão', !!r.data.alertas && r.data.alertas.cronogramaAtrasadas >= 1 && r.data.alertas.pendenciasAbertas >= 1);

// 9d) Glossário: classificação, DRE honesto, saldo bancário, margem, orçamento sem duplicar,
// lead time, documentos legais, aditivos, medição líquida, pós-venda, turnover e metas
r = await dono('/api/clientes');
const clienteTeste = r.data.itens.find((c) => c.nome === 'Cliente Teste');
r = await dono('/api/obras', { method: 'POST', body: { nome: 'Obra Glossário', clienteId: clienteTeste.id, clienteNome: 'Cliente Teste', orcamento: 100000, areaM2: 100 } });
check('obra do glossário criada', r.status === 201);
const obraG = r.data.item;
const lancG = async (body) => dono('/api/lancamentos', { method: 'POST', body: { obraId: obraG.id, competencia: hoje, vencimento: hoje, pagoEm: hoje, status: 'pago', ...body } });
r = await lancG({ tipo: 'receita', descricao: 'Receita glossário', categoria: 'Medição', valor: 50000, clienteId: clienteTeste.id, comportamento: 'variavel' });
check('receita classificada criada', r.status === 201 && r.data.item.comportamento === 'variavel');
r = await lancG({ tipo: 'despesa', descricao: 'Material glossário', categoria: 'Material', valor: 20000, natureza: 'opex', comportamento: 'variavel' });
check('OPEX variável salvo', r.status === 201 && r.data.item.natureza === 'opex' && r.data.item.comportamento === 'variavel');
r = await lancG({ tipo: 'despesa', descricao: 'ISS glossário', categoria: 'Imposto ISS', valor: 5000, natureza: 'opex', comportamento: 'variavel' });
check('imposto classificado criado', r.status === 201);
r = await lancG({ tipo: 'despesa', descricao: 'Administração glossário', categoria: 'Administração', valor: 5000, natureza: 'opex', comportamento: 'fixo', recorrente: 'sim' });
check('custo fixo recorrente salvo', r.status === 201 && r.data.item.recorrente === 'sim');
r = await lancG({ tipo: 'despesa', descricao: 'Betoneira glossário', categoria: 'Equipamento', valor: 10000, natureza: 'capex', comportamento: 'fixo' });
check('CAPEX salvo', r.status === 201 && r.data.item.natureza === 'capex');
r = await dono('/api/financeiro/dre?obraId=' + obraG.id);
check('DRE simplificado separa imposto, custo direto, OPEX, CAPEX e margens',
  r.data.nome.includes('simplificado') && r.data.receitaBruta === 50000 && r.data.impostos === 5000
  && r.data.custoDireto === 20000 && r.data.lucroBruto === 25000 && r.data.margemBrutaPercentual === 50
  && r.data.despesasOperacionais === 5000 && r.data.capex === 10000 && r.data.resultado === 10000
  && r.data.margemLiquidaPercentual === 20 && r.data.realizado.receitas === 50000,
  JSON.stringify(r.data));
r = await dono('/api/indicadores');
const indG = r.data.porObra.find((o) => o.obraId === obraG.id);
check('margem bruta/líquida realizada da obra separadas',
  indG.margemBrutaRealizadaPercentual === 60 && indG.margemLiquidaRealizadaPercentual === 20
  && indG.resultadoRealizado === 10000 && indG.custoM2 === 400, JSON.stringify(indG));
check('indicadores empresariais com ticket, cliente e saldo bancário',
  r.data.empresa.ticketMedioPropostasAprovadas > 0
  && r.data.empresa.porCliente.some((c) => c.clienteNome === 'Cliente Teste' && c.receitaRecebida >= 50000)
  && typeof r.data.empresa.saldoBancario.saldoBancario === 'number'
  && 'breakEven' in r.data.empresa && 'burnRateMensal' in r.data.empresa && 'runwayMeses' in r.data.empresa,
  JSON.stringify(r.data.empresa));
r = await dono('/api/financeiro/resumo');
check('saldo bancário inclui saldo inicial e forecast inclui vencidos no 1º mês',
  r.data.saldoBancario.saldoInicial === 5000
  && r.data.fluxoCaixa.saldoBancario === r.data.saldoBancario.saldoBancario
  && r.data.fluxoProjetado[0].vencidosSaidas >= 1315.58, JSON.stringify(r.data.fluxoProjetado[0]));

r = await dono('/api/orcamento', { method: 'POST', body: { obraId: obraG.id, categoria: 'Material', descricao: 'Item material 1', valorPrevisto: 30000 } });
check('item orçamento glossário 1', r.status === 201);
r = await dono('/api/orcamento', { method: 'POST', body: { obraId: obraG.id, categoria: 'Material', descricao: 'Item material 2', valorPrevisto: 10000 } });
check('item orçamento glossário 2', r.status === 201);
r = await dono('/api/orcamento');
const itensG = r.data.itens.filter((i) => i.obraId === obraG.id);
check('orçamento realizado rateado sem duplicar despesa da categoria',
  itensG.length === 2 && itensG.reduce((a, i) => a + i.realizado, 0) === 20000
  && itensG[0].realizado === 15000 && itensG[1].realizado === 5000 && itensG.every((i) => i.rateado),
  JSON.stringify(itensG));
const resumoG = r.data.resumoPorObra.find((o) => o.obraId === obraG.id);
check('orçamento geral × soma dos itens reconciliado na tela',
  resumoG.orcamentoGeral === 100000 && resumoG.somaItens === 40000 && resumoG.diferencaGeralItens === 60000,
  JSON.stringify(resumoG));

r = await dono('/api/compras', { method: 'POST', body: { obraId: obraG.id, item: 'Esquadria glossário', quantidade: 1, fornecedorNome: 'Fornecedor Teste', dataPedido: dataRel(-10), dataPrometida: dataRel(-2) } });
check('compra com pedido/promessa criada', r.status === 201);
const compraG = r.data.item.id;
r = await dono(`/api/compras/${compraG}`, { method: 'PATCH', body: { status: 'entregue', dataEntrega: hoje } });
check('entrega registrada', r.status === 200 && r.data.item.status === 'entregue');
r = await dono('/api/compras');
const compraLead = r.data.itens.find((c) => c.id === compraG);
check('lead time real e atraso calculados', compraLead.leadTimeDias === 10 && compraLead.atrasoEntregaDias === 2, JSON.stringify(compraLead));
r = await dono('/api/fornecedores');
check('avaliação do fornecedor por prazo', r.data.itens.find((f) => f.nome === 'Fornecedor Teste').desempenho.leadTimeMedioDias === 10);

r = await dono('/api/documentos', { method: 'POST', body: { obraId: obraG.id, titulo: 'Alvará glossário', tipo: 'alvara', numero: 'ALV-123', responsavel: 'Engenheiro Teste', validade: em10dias, statusDocumento: 'vigente', revisao: 'R01' } });
check('documento legal tipado criado', r.status === 201 && r.data.item.tipo === 'alvara' && r.data.item.numero === 'ALV-123');
r = await dono('/api/documentos');
const docG = r.data.itens.find((d) => d.titulo === 'Alvará glossário');
check('alerta de vencimento do documento legal', docG.vencendo === true && docG.diasParaVencer === 10, JSON.stringify(docG));

r = await dono('/api/contratos', { method: 'POST', body: { obraId: obraG.id, titulo: 'Contrato glossário', parteNome: 'Cliente Teste', valor: 100000, dataInicio: hoje, dataFim: em10dias, garantiaMeses: 60, garantiaAte: dataRel(365) } });
check('contrato com garantia criado', r.status === 201 && r.data.item.valorOriginal === 100000);
const contratoG = r.data.item.id;
r = await dono(`/api/contratos/${contratoG}/aditivos`, { method: 'POST', body: { descricao: 'Escopo extra glossário', valorImpacto: 15000, prazoDias: 20, data: hoje } });
check('aditivo impacta valor e prazo', r.status === 201 && r.data.item.valor === 115000 && r.data.item.aditivos.length === 1
  && r.data.item.dataFim === dataRel(30), JSON.stringify(r.data.item));

r = await dono('/api/medicoes', { method: 'POST', body: { obraId: obraG.id, titulo: 'Medição glossário', valor: 10000, retencaoPercentual: 5, impostosValor: 300, descontosValor: 200, garantiaMeses: 12, data: hoje } });
check('medição calcula líquido com retenção/impostos/descontos',
  r.status === 201 && r.data.item.retencaoValor === 500 && r.data.item.valorLiquido === 9000, JSON.stringify(r.data.item));
const medG = r.data.item.id;
r = await dono(`/api/medicoes/${medG}/aprovar`, { method: 'POST', body: {} });
check('medição aprovada gera recebível líquido', r.status === 200 && !!r.data.item.lancamentoId);
r = await dono(`/api/medicoes/${medG}`, { method: 'PATCH', body: { status: 'paga' } });
check('medição paga sincroniza lançamento', r.status === 200 && r.data.item.status === 'paga');
r = await dono('/api/lancamentos');
const lancMedG = r.data.itens.filter((l) => l.descricao.startsWith('Medição Medição glossário'));
check('lançamento da medição líquida pago sem duplicar',
  lancMedG.length === 1 && lancMedG[0].valor === 9000 && lancMedG[0].status === 'pago' && !!lancMedG[0].pagoEm,
  JSON.stringify(lancMedG));

r = await dono('/api/assistencias', { method: 'POST', body: { obraId: obraG.id, clienteNome: 'Cliente Teste', titulo: 'Garantia glossário', tipo: 'garantia', responsavel: 'Equipe Teste', prazo: ontem, slaHoras: 48 } });
check('chamado de pós-venda criado', r.status === 201 && r.data.item.status === 'aberta');
const assistG = r.data.item.id;
r = await dono(`/api/assistencias/${assistG}`, { method: 'PATCH', body: { status: 'concluida', nps: 9 } });
check('pós-venda concluído com NPS', r.status === 200 && r.data.item.status === 'concluida' && r.data.item.nps === 9 && !!r.data.item.dataConclusao);
r = await encarregado('/api/assistencias');
check('encarregado só vê pós-venda das obras dele', r.status === 200 && r.data.itens.every((i) => !i.obraId || i.obraId === obraA.id));
r = await encarregado('/api/metas');
check('encarregado sem acesso a metas/financeiro (403)', r.status === 403);

r = await dono('/api/rh', { method: 'POST', body: { nome: 'Desligado Teste', cargo: 'Ajudante', admissao: dataRel(-300), desligamento: hoje, motivoDesligamento: 'Término de obra' } });
check('desligamento com motivo registrado', r.status === 201 && r.data.item.status === 'desligado');
r = await dono('/api/metas', { method: 'POST', body: { mes: hoje.slice(0, 7), receitaMeta: 100000, margemMeta: 20, caixaMeta: 50000, obrasMeta: 3 } });
check('meta mensal criada', r.status === 201);
r = await dono('/api/indicadores');
check('turnover, NPS e metas calculados',
  r.data.empresa.rh.desligados12Meses >= 1 && r.data.empresa.rh.turnover12MesesPercentual > 0
  && r.data.empresa.posvenda.npsMedio === 9
  && r.data.empresa.metas.meta.receitaMeta === 100000 && r.data.empresa.metas.progresso.receita !== null,
  JSON.stringify(r.data.empresa));
r = await dono('/api/dashboard');
check('dashboard traz metas e alertas legais/pós-venda sem expor ao encarregado',
  !!r.data.metas && r.data.alertas.documentosVencendo >= 1);
r = await encarregado('/api/dashboard');
check('encarregado não vê metas nem saldo no painel', r.data.metas === null && r.data.fluxoCaixa === null && r.data.cicloCaixa === null);



// Plano auditado: permissões por ação/campo, orçamento versionado e navegação.
r = await dono('/api/permissoes-cargos');
check('matriz por cargo inclui novos cargos e seis ações',
  r.status === 200 && ['comercial', 'orcamentista', 'administrativo'].every((cargo) => r.data.cargos.includes(cargo))
  && r.data.acoes.length === 6 && r.data.matriz.financeiro.financeiro.delete === false
  && r.data.matriz.comercial.orcamento.view === true && r.data.matriz.encarregado.financeiro.view === false);
for (const [nome, email, cargo] of [
  ['Comercial Teste', 'comercial@teste.local', 'comercial'],
  ['Orçamentista Teste', 'orcamentista@teste.local', 'orcamentista'],
  ['Administrativo Teste', 'administrativo@teste.local', 'administrativo'],
]) {
  r = await dono('/api/usuarios', { method: 'POST', body: { nome, email, senha: 'senha-teste-123', cargo } });
  check(`cargo ${cargo} criado`, r.status === 201);
}
const comercial = client();
r = await comercial('/api/login', { method: 'POST', body: { email: 'comercial@teste.local', senha: 'senha-teste-123' } });
check('comercial loga', r.status === 200);
r = await comercial('/api/orcamentos');
const orcComercial = r.data.obras.find((o) => o.obra.id === obraA.id);
check('comercial vê só preço final do orçamento, sem BDI/custo/contratado',
  r.status === 200 && !!orcComercial && orcComercial.valores.contratado === undefined
  && (!orcComercial.versaoVigente || orcComercial.versaoVigente.itens.every((i) => i.bdiPercentual === undefined && i.precoUnitario === undefined)));
r = await comercial('/api/financeiro/resumo');
check('comercial não acessa Financeiro (403)', r.status === 403);
const orcamentista = client();
await orcamentista('/api/login', { method: 'POST', body: { email: 'orcamentista@teste.local', senha: 'senha-teste-123' } });
r = await orcamentista('/api/orcamentos');
check('orçamentista acessa orçamento versionado', r.status === 200 && Array.isArray(r.data.obras));
r = await orcamentista(`/api/orcamentos/${obraA.id}/revisao`, { method: 'POST', body: {
  motivo: 'Revisão de teste', tipo: 'revisao',
  itens: [{ itemId: 'item-teste-plano', categoria: 'Material', descricao: 'Item inline', unidade: 'un', quantidade: 2, precoUnitario: 100, bdiPercentual: 10 }],
} });
check('revisão inline recalcula subtotal/BDI e nasce rascunho sem aprovar',
  r.status === 201 && r.data.versao.status === 'rascunho' && r.data.versao.totais.custo === 200
  && r.data.versao.totais.bdi === 20 && r.data.versao.totais.preco === 220 && !!r.data.diferenca);
const versaoRascunhoId = r.data.versao.id;
r = await orcamentista(`/api/orcamento-versoes/${versaoRascunhoId}/aprovar`, { method: 'POST', body: {} });
check('orçamentista sem aprovar não aprova versão (403)', r.status === 403);
r = await dono(`/api/orcamento-versoes/${versaoRascunhoId}/aprovar`, { method: 'POST', body: {} });
check('Diretoria aprova versão e valores diferenciam orçado/contratado/medido/realizado',
  r.status === 200 && r.data.versao.status === 'vigente' && r.data.valores.orcado === 220
  && ['contratado', 'medido', 'realizado'].every((campo) => typeof r.data.valores[campo] === 'number'));
r = await dono('/api/orcamentos');
const orcObraA = r.data.obras.find((o) => o.obra.id === obraA.id);
check('migração/versionamento preserva histórico e não duplica versão original',
  !!orcObraA && orcObraA.versoes.filter((v) => v.tipo === 'original').length <= 1
  && orcObraA.versoes.some((v) => v.id === versaoRascunhoId && v.motivo === 'Revisão de teste'));
r = await comercial(`/api/orcamentos/${obraA.id}/valor-geral`, { method: 'POST', body: { valor: 999 } });
check('valor geral do orçamento: comercial sem editar não altera (403)', r.status === 403);
r = await dono(`/api/orcamentos/${obraA.id}/valor-geral`, { method: 'POST', body: { valor: 250, motivo: 'Ajuste do valor geral em teste' } });
check('valor geral do orçamento cria nova versão vigente e sincroniza a obra',
  r.status === 201 && r.data.versao.status === 'vigente' && r.data.versao.totais.preco === 250
  && r.data.valores.orcado === 250 && r.data.obra.orcamento === 250);
r = await dono('/api/orcamentos');
const orcValorGeral = r.data.obras.find((o) => o.obra.id === obraA.id);
check('valor geral preserva histórico de versões anteriores',
  !!orcValorGeral && orcValorGeral.versoes.length >= 2
  && orcValorGeral.versoes.some((v) => v.motivo === 'Ajuste do valor geral em teste'));
const administrativo = client();
await administrativo('/api/login', { method: 'POST', body: { email: 'administrativo@teste.local', senha: 'senha-teste-123' } });
r = await administrativo('/api/permissoes-cargos', { method: 'PUT', body: { matriz: { comercial: { propostas: { view: true } } } } });
check('administrativo vê acessos, mas não concede permissão (403)', r.status === 403);
r = await dono('/api/permissoes-cargos', { method: 'PUT', body: { matriz: { comercial: { propostas: { view: true, create: true, edit: true, delete: false, approve: true, export: true } } } } });
check('Diretoria configura matriz por cargo sem código', r.status === 200 && r.data.matriz.comercial.propostas.delete === false);
r = await dono('/api/auditoria');
check('auditoria estruturada registra quem/quando/campo/antes/depois',
  r.data.itens.some((a) => a.usuarioNome && a.em && Array.isArray(a.alteracoes) && a.alteracoes.length > 0));
r = await dono('/api/clientes', { method: 'POST', body: { nome: 'Cliente Idempotente', idempotencyKey: 'teste-idempotencia-plano' } });
const clienteIdempotenteId = r.data.item.id;
r = await dono('/api/clientes', { method: 'POST', body: { nome: 'Cliente Idempotente', idempotencyKey: 'teste-idempotencia-plano' } });
check('idempotência evita duplicar criação', r.status === 200 && r.data.idempotente === true && r.data.item.id === clienteIdempotenteId);
r = await dono('/api/clientes?limite=1&deslocamento=0');
check('paginação retorna total e limite', r.status === 200 && r.data.itens.length === 1 && r.data.total >= 1 && r.data.limite === 1);
const appJsPlano = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const stylesPlano = fs.readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
check('front: painel/indicadores acionáveis, detalhe de leitura e filtros persistidos',
  appJsPlano.includes('data-painel-acao') && appJsPlano.includes('data-ind-acao')
  && appJsPlano.includes('abrirRegistroDetalhe') && appJsPlano.includes('prepararListaInterativa')
  && appJsPlano.includes('filtroLista') && appJsPlano.includes('data-grafico-financeiro'));
check('front: orçamento inline, matriz seis ações, desfazer e layout responsivo',
  appJsPlano.includes('orcamento-item') && appJsPlano.includes('Salvar revisão')
  && appJsPlano.includes('ACOES_PERMISSAO') && appJsPlano.includes("rotulo: 'Desfazer'")
  && stylesPlano.includes('@media(min-width:1180px)') && stylesPlano.includes('.lista-ferramentas'));

// Financeiro parcelado: entrada + parcelas individuais sem duplicar total.
r = await dono('/api/financeiro/resumo');
const resumoAntesParcelado = r.data;
const mesSeguinte = (meses) => {
  const d = new Date(); d.setUTCDate(15); d.setUTCMonth(d.getUTCMonth() + meses);
  return d.toISOString().slice(0, 10);
};
r = await comercial('/api/lancamentos/parcelado', { method: 'POST', body: { tipo: 'despesa', descricao: 'Sem permissão', valorTotal: 100, quantidadeParcelas: 2, primeiroVencimento: hoje } });
check('parcelado: cargo sem Financeiro não cria (403 no servidor)', r.status === 403);
r = await financeira('/api/lancamentos/parcelado', { method: 'POST', body: {
  tipo: 'despesa', descricao: 'Material parcelado teste', obraId: obraA.id, categoria: 'Material parcelado',
  valorTotal: 1000, entradaValor: 100, entradaVencimento: hoje, entradaPaga: true,
  quantidadeParcelas: 3, primeiroVencimento: dataRel(-5), competencia: hoje,
  parcelas: [
    { valor: 300, vencimento: dataRel(-5), status: 'pendente' },
    { valor: 300, vencimento: mesSeguinte(1), status: 'pendente' },
    { valor: 300, vencimento: mesSeguinte(2), status: 'pendente' },
  ],
  idempotencyKey: 'teste-parcelado-1',
} });
check('parcelado: entrada paga + 3 parcelas com datas próprias criadas',
  r.status === 201 && r.data.itens.length === 4
  && r.data.itens[0].parcelaTipo === 'entrada' && r.data.itens[0].status === 'pago'
  && r.data.itens.slice(1).every((l, i) => l.parcelaNumero === i + 1 && l.parcelaTotal === 3 && l.valor === 300)
  && r.data.itens.reduce((a, l) => a + l.valor, 0) === 1000, JSON.stringify(r.data));
const grupoParceladoId = r.data.grupoParcelamentoId;
const parcelasTeste = r.data.itens;
r = await financeira('/api/lancamentos/parcelado', { method: 'POST', body: {
  tipo: 'despesa', descricao: 'Material parcelado teste', valorTotal: 1000, entradaValor: 100,
  quantidadeParcelas: 3, primeiroVencimento: dataRel(-5), idempotencyKey: 'teste-parcelado-1',
} });
check('parcelado: idempotência não duplica o conjunto', r.status === 200 && r.data.idempotente === true && r.data.grupoParcelamentoId === grupoParceladoId);
r = await financeira('/api/lancamentos/parcelado', { method: 'POST', body: {
  tipo: 'receita', descricao: 'Soma errada', valorTotal: 100, quantidadeParcelas: 2,
  parcelas: [{ valor: 40, vencimento: hoje }, { valor: 40, vencimento: mesSeguinte(1) }],
} });
check('parcelado: soma diferente do total é recusada', r.status === 400);
r = await dono('/api/financeiro/resumo');
check('parcelado: saldo só baixa entrada paga e A pagar soma parcelas pendentes',
  r.data.fluxoCaixa.dinheiroEmContaHoje === resumoAntesParcelado.fluxoCaixa.dinheiroEmContaHoje - 100
  && r.data.fluxoCaixa.aPagar === resumoAntesParcelado.fluxoCaixa.aPagar + 900,
  JSON.stringify({ antes: resumoAntesParcelado.fluxoCaixa, depois: r.data.fluxoCaixa }));
check('parcelado: DRE por competência conta o total uma vez e fluxo projeta por vencimento',
  r.data.dre.despesas.some((d) => d.categoria === 'Material parcelado' && d.valor === 1000)
  && r.data.fluxoProjetado[0].vencidosSaidas >= 300
  && r.data.fluxoProjetado[1].saidas >= 300 && r.data.fluxoProjetado[2].saidas >= 300,
  JSON.stringify({ dre: r.data.dre.despesas, fluxo: r.data.fluxoProjetado }));
r = await financeira(`/api/lancamentos/${parcelasTeste[2].id}`, { method: 'PATCH', body: { valor: 250, vencimento: mesSeguinte(1), status: 'pago', pagoEm: hoje } });
check('parcela individual editável e baixável sem tocar nas outras',
  r.status === 200 && r.data.item.valor === 250 && r.data.item.status === 'pago' && r.data.item.parcelaNumero === 2);
r = await financeira(`/api/lancamentos/${parcelasTeste[3].id}/baixa-parcial`, { method: 'POST', body: { valor: 100, pagoEm: hoje } });
check('baixa parcial separa valor baixado e mantém restante pendente',
  r.status === 201 && r.data.item.valor === 200 && r.data.item.status === 'pendente'
  && r.data.baixado.valor === 100 && r.data.baixado.status === 'pago', JSON.stringify(r.data));
r = await financeira(`/api/lancamentos/parcelamento/${grupoParceladoId}`, { method: 'PATCH', body: { descricao: 'Material parcelado editado', categoria: 'Material parcelado editado' } });
check('conjunto parcelado editável nos campos comuns, preservando parcelas',
  r.status === 200 && r.data.itens.length === 5 && r.data.itens.every((l) => l.descricao === 'Material parcelado editado'));
r = await dono('/api/financeiro/exportar.csv');
check('CSV exporta identificação da parcela', r.status === 200 && r.text.includes('Parcela 1/3') && r.text.includes('Entrada'));
r = await financeira(`/api/lancamentos/parcelamento/${grupoParceladoId}`, { method: 'DELETE' });
check('parcelado: Financeiro sem excluir não apaga conjunto (403)', r.status === 403);
r = await dono('/api/lancamentos', { method: 'POST', body: { tipo: 'aporte', descricao: 'Aporte teste parcelado', valor: 50, status: 'pago', pagoEm: hoje } });
check('lançamento à vista preserva tipo aporte', r.status === 201 && r.data.item.tipo === 'aporte');
const aporteTesteId = r.data.item.id;
r = await dono('/api/lancamentos', { method: 'POST', body: { tipo: 'despesa', descricao: 'Data inválida', valor: 10, vencimento: '2026-02-31' } });
check('lançamento com data inválida é recusado', r.status === 400);
r = await dono(`/api/lancamentos/${aporteTesteId}`, { method: 'DELETE' });
check('aporte de teste excluído', r.status === 200);
r = await dono(`/api/lancamentos/parcelamento/${grupoParceladoId}`, { method: 'DELETE' });
check('conjunto parcelado excluível com desfazer', r.status === 200 && r.data.excluidos === 5 && !!r.data.desfazer);
const desfazerGrupo = r.data.desfazer;
r = await dono('/api/lancamentos');
check('parcelas excluídas somem da lista', !r.data.itens.some((l) => l.grupoParcelamentoId === grupoParceladoId));
r = await dono(desfazerGrupo, { method: 'POST', body: {} });
check('desfazer restaura todo o conjunto parcelado', r.status === 200 && r.data.restaurado === true);
r = await dono('/api/lancamentos');
check('conjunto restaurado volta completo', r.data.itens.filter((l) => l.grupoParcelamentoId === grupoParceladoId).length === 5);
r = await dono(`/api/lancamentos/parcelamento/${grupoParceladoId}`, { method: 'DELETE' });
check('conjunto parcelado excluído ao fim do teste', r.status === 200 && r.data.excluidos === 5);
r = await dono('/api/auditoria');
check('auditoria registra criação, baixa parcial e exclusão do parcelamento',
  ['lancamentos.parcelado.criar', 'lancamentos.baixa-parcial', 'lancamentos.parcelado.excluir']
    .every((acao) => r.data.itens.some((a) => a.acao === acao)));
const appJsParcelado = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
check('front: parcelado com entrada, prévia editável, vencidas, baixa parcial e conjunto',
  ['fin-parcelado', 'fin-gerar-parcelas', 'data-parcela-vencimento', 'data-fin-filtro-vencidas',
    'data-fin-baixa-parcial', 'data-fin-editar-grupo', 'data-fin-excluir-grupo', 'rotuloParcela']
    .every((trecho) => appJsParcelado.includes(trecho)));
const stylesMobile = fs.readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
check('front: orçamento tocável, forma À vista/Parcelado visível e sem overflow horizontal',
  appJsParcelado.includes('data-editar-orcamento-obra')
  && appJsParcelado.includes('data-fin-forma-opcao="parcelado"')
  && appJsParcelado.includes('gerarParcelas(true)')
  && stylesMobile.includes('overflow-x:clip')
  && stylesMobile.includes('.fin-forma-opcoes'));


// 9e) Produto SaaS (servidor separado APP_MODE=produto, banco limpo):
// multi-empresa, onboarding, convite, senha, plano, backup/exportação
const portaProduto = Number(new URL(BASE).port || 34567) + 2;
const baseProduto = `http://localhost:${portaProduto}`;
const dirProduto = fs.mkdtempSync('/tmp/obraclara-test-');
const serverJsProduto = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.js');
const filhoProduto = spawn(process.execPath, [serverJsProduto], {
  env: { ...process.env, APP_MODE: 'produto', PORT: String(portaProduto), DATA_DIR: dirProduto, ADMIN_TOKEN: 'admin-teste', PASSWORD_RESET_DEV_RETURN: '1' },
  stdio: 'ignore',
});
let produtoPronto = false;
for (let i = 0; i < 50 && !produtoPronto; i += 1) {
  try { const resp = await fetch(`${baseProduto}/api/health`); produtoPronto = resp.ok; } catch { /* subindo */ }
  if (!produtoPronto) await new Promise((resolve) => setTimeout(resolve, 100));
}
check('modo produto: servidor separado sobe', produtoPronto);
const anonProduto = client(baseProduto);
r = await anonProduto('/api/status');
check('modo produto: sem setup J4 e sem empresa interna', r.data.appMode === 'produto' && r.data.needsSetup === false && !r.data.empresa);
r = await anonProduto('/api/setup', { method: 'POST', body: { nome: 'X', email: 'x2@teste.local', senha: 'senha-x-123' } });
check('modo produto: setup da J4 não existe', r.status === 404);
r = await anonProduto('/api/login', { method: 'POST', body: { email: 'dono@teste.local', senha: 'senha-dono-123' } });
check('modo produto: dono da J4 não entra (sem acesso à empresa interna)', r.status === 401);
const logoProduto = await (await fetch(`${baseProduto}/logo.js`)).text();
check('modo produto: sem logo/branding J4', logoProduto.includes('LOGO_J4 = null'));
const empresaA = client(baseProduto);
r = await empresaA('/api/empresas/cadastro', { method: 'POST', body: { empresaNome: 'Construtora A Teste', nome: 'Dono A', email: 'dono-a@teste.local', senha: 'senha-empresa-a', aceiteTermos: true, obraNome: 'Obra A' } });
check('modo produto: empresa A criada limpa', r.status === 201 && r.data.obra.nome === 'Obra A');
const obraEmpresaA = r.data.obra;
const empresaB = client(baseProduto);
r = await empresaB('/api/empresas/cadastro', { method: 'POST', body: {
  empresaNome: 'Construtora B Teste', documento: '00.000.000/0001-00', nome: 'Dona B',
  email: 'dona-b@teste.local', senha: 'senha-empresa-b', aceiteTermos: true,
  obraNome: 'Obra B', obraEndereco: 'Rua B, 100',
  funcionarioNome: 'Encarregado B', funcionarioEmail: 'enc-b@teste.local',
  funcionarioSenha: 'senha-enc-b-123', funcionarioCargo: 'encarregado',
} });
check('cadastro cria empresa limpa em teste com dono, obra e funcionário',
  r.status === 201 && r.data.empresa.nome === 'Construtora B Teste'
  && r.data.empresa.assinatura.estado === 'teste' && r.data.empresa.onboarding.concluido === true
  && r.data.obra.nome === 'Obra B' && r.data.funcionario.email === 'enc-b@teste.local', JSON.stringify(r.data));
const empresaBId = r.data.empresa.id;
const obraEmpresaB = r.data.obra;
r = await empresaB('/api/obras');
check('empresa nova não recebe seed/dados da J4', r.data.itens.length === 1 && r.data.itens[0].nome === 'Obra B');
r = await empresaB('/api/propostas');
check('empresa nova começa sem propostas da J4', r.data.itens.length === 0);
r = await empresaA('/api/obras');
check('modo produto: obra do Edicarlos/J4 não vaza para o ObraClara', !JSON.stringify(r.data).includes('Rua das Carpas') && !JSON.stringify(r.data).includes('Edicarlos'));
r = await empresaA('/api/compras');
check('modo produto: material do Depósito/J4 não vaza para o ObraClara', !JSON.stringify(r.data).includes('compra-deposito'));
r = await empresaA('/api/rh');
check('modo produto: registro da Poli/J4 não vaza para o ObraClara', !JSON.stringify(r.data).includes('rh-poli'));
r = await empresaA('/api/lancamentos');
check('modo produto: débitos Simples Nacional/J4 não vazam para o ObraClara', !JSON.stringify(r.data).includes('simples-nacional'));
check('modo produto: confissão do Weverton/J4 não vaza para o ObraClara', !JSON.stringify(r.data).includes('Weverton'));
check('modo produto: dívida Renato/Felipe/Robson/Calimerio J4 não vazam para o ObraClara',
  !JSON.stringify(r.data).includes('Renato Pintor')
  && !JSON.stringify(r.data).includes('distrato-calimerio'));
r = await empresaA('/api/tarefas');
check('modo produto: pendências Felipe/Robson J4 não vazam para o ObraClara',
  !JSON.stringify(r.data).includes('confirmar-divida'));
check('modo produto: pendência do Mário eletricista/J4 não vaza para o ObraClara',
  !JSON.stringify(r.data).includes('mario-eletricista'));
check('modo produto: pendência do Jackson/J4 não vaza para o ObraClara',
  !JSON.stringify(r.data).includes('pendencia-financeira-jackson'));
check('modo produto: pendência do Gilmar/J4 não vaza para o ObraClara',
  !JSON.stringify(r.data).includes('pendencia-financeira-gilmar'));
check('modo produto: pendência do Hélio/J4 não vaza para o ObraClara',
  !JSON.stringify(r.data).includes('pendencia-financeira-helio'));
check('modo produto: pendências Ismael/Cristiano/Marketing J4 não vazam para o ObraClara',
  !JSON.stringify(r.data).includes('pendencia-financeira-ismael')
  && !JSON.stringify(r.data).includes('pendencia-financeira-cristiano')
  && !JSON.stringify(r.data).includes('planejamento-marketing')
  && !JSON.stringify(r.data).includes('felipe-advogado'));
check('modo produto: global das confissões V36/J4 não vaza para o ObraClara',
  !JSON.stringify(r.data).includes('confissao-global')
  && !JSON.stringify(r.data).includes('grupo-confissoes-global'));
check('modo produto: tarefa do notebook/Breno J4 não vaza para o ObraClara',
  !JSON.stringify(r.data).includes('arrumar-notebook'));
r = await empresaB('/api/usuarios');
check('empresa B só lista usuários dela', r.data.itens.length === 2 && r.data.itens.every((u) => u.empresaId === empresaBId));
r = await empresaB(`/api/obras/${obraEmpresaA.id}`, { method: 'PATCH', body: { nome: 'Invadida' } });
check('empresa B não altera obra da empresa A por ID', r.status === 404);
r = await empresaA(`/api/obras/${obraEmpresaB.id}`, { method: 'PATCH', body: { nome: 'Invadida' } });
check('empresa A não altera obra da empresa B por ID', r.status === 404);
r = await empresaB('/api/lancamentos', { method: 'POST', body: { obraId: obraEmpresaA.id, descricao: 'Referência cruzada', valor: 10, tipo: 'despesa' } });
check('referência a obra de outra empresa é recusada', r.status === 400);
r = await empresaB('/api/dashboard');
check('dashboard B isolado das outras empresas', r.data.obras.length === 1 && r.data.obras[0].id === obraEmpresaB.id && r.data.propostas.aprovadas === 0);
r = await empresaB('/api/auditoria');
check('auditoria B isolada', r.data.itens.length > 0 && r.data.itens.every((a) => a.empresaId === empresaBId));
const pngEmpresaB = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
r = await empresaB('/api/diario', { method: 'POST', body: { obraId: obraEmpresaB.id, concluidoHoje: 'Foto B', fotoDataUrl: pngEmpresaB } });
check('diário com foto na empresa B', r.status === 201 && !!r.data.item.foto, JSON.stringify(r.data));
const fotoB = r.data.item.foto;
r = await empresaA(`/uploads/${fotoB}`);
check('empresa A não baixa upload da empresa B', r.status === 404);
r = await empresaB(`/uploads/${fotoB}`);
check('empresa B baixa o próprio upload', r.status === 200);
r = await empresaB('/api/convites', { method: 'POST', body: { nome: 'Convidada B', email: 'convidada-b@teste.local', cargo: 'compras', obraIds: [obraEmpresaB.id] } });
check('dono gera convite de funcionário', r.status === 201 && r.data.link.includes('convite='));
const tokenConvite = new URL(r.data.link).searchParams.get('convite');
const convidadaB = client(baseProduto);
r = await convidadaB('/api/convites/aceitar', { method: 'POST', body: { token: tokenConvite, nome: 'Convidada B', senha: 'senha-convidada-b' } });
check('convite aceito cria usuário na empresa certa', r.status === 201 && r.data.user.empresaId === empresaBId);
r = await convidadaB('/api/obras');
check('convidada só vê obras da empresa B', r.data.itens.length === 1 && r.data.itens[0].id === obraEmpresaB.id);
r = await empresaB('/api/usuarios');
const encB = r.data.itens.find((u) => u.email === 'enc-b@teste.local');
r = await empresaB(`/api/usuarios/${encB.id}/reset-senha`, { method: 'POST', body: {} });
check('dono gera link seguro de nova senha', r.status === 201 && r.data.link.includes('redefinir='));
const tokenReset = new URL(r.data.link).searchParams.get('redefinir');
const anonimo = client(baseProduto);
r = await anonimo('/api/senha/redefinir', { method: 'POST', body: { token: tokenReset, senha: 'nova-senha-enc-b' } });
check('redefinição por token funciona uma vez', r.status === 200);
r = await anonimo('/api/senha/redefinir', { method: 'POST', body: { token: tokenReset, senha: 'outra-senha-enc-b' } });
check('token de senha não pode ser reutilizado', r.status === 400);
r = await empresaB('/api/conta/exportar.json');
check('exportação JSON contém só a empresa B', r.status === 200 && r.data.empresa.id === empresaBId
  && r.data.dados.obras.length === 1 && !JSON.stringify(r.data).includes('Perdizes - Manutenção Predial'));
const exportacaoB = r.data;
r = await empresaB('/api/conta/exportar.csv');
check('exportação CSV da empresa responde', r.status === 200 && r.text.includes('Obra B') && !r.text.includes('Perdizes'));
r = await empresaB('/api/obras', { method: 'POST', body: { nome: 'Obra temporária B' } });
check('obra temporária para testar restauração', r.status === 201);
r = await empresaB('/api/conta/restaurar', { method: 'POST', body: { confirmacao: 'RESTAURAR', exportacao: exportacaoB } });
check('restauração da exportação funciona', r.status === 200);
r = await empresaB('/api/obras');
check('restauração remove obra criada depois da exportação', r.data.itens.length === 1 && r.data.itens[0].nome === 'Obra B');
r = await empresaB('/api/conta/backup', { method: 'POST', body: {} });
check('backup operacional criado', r.status === 201 && !!r.data.backup.arquivo);
r = await empresaB('/api/conta/assinatura', { method: 'POST', body: { plano: 'mensal' } });
check('intenção de assinatura não coleta cartão nem finge gateway', r.status === 200 && r.data.mensagem.includes('nenhum cartão'));
const adminToken = process.env.ADMIN_TOKEN || 'admin-teste';
r = await anonimo('/api/admin/assinatura', { method: 'POST', headers: { 'X-Admin-Token': adminToken }, body: { empresaId: empresaBId, statusAssinatura: 'teste', testeAte: new Date(Date.now() - 864e5).toISOString() } });
if (r.status === 200) {
  check('admin expira teste da empresa B', r.data.empresa.assinatura.estado === 'teste_expirado');
  r = await empresaB('/api/obras', { method: 'POST', body: { nome: 'Não deve criar' } });
  check('teste expirado bloqueia edição com 402', r.status === 402);
  r = await empresaB('/api/obras');
  check('teste expirado mantém leitura/exportação (bloqueio suave)', r.status === 200 && r.data.itens.length === 1);
  r = await anonimo('/api/admin/assinatura', { method: 'POST', headers: { 'X-Admin-Token': adminToken }, body: { empresaId: empresaBId, plano: 'mensal', statusAssinatura: 'ativa', assinaturaAte: new Date(Date.now() + 30 * 864e5).toISOString() } });
  check('admin ativa assinatura manualmente', r.status === 200 && r.data.empresa.assinatura.liberado === true);
} else {
  check('endpoint admin protegido sem token configurado', [403, 503].includes(r.status));
}
r = await anonimo('/api/senha/esqueci', { method: 'POST', body: { email: 'dona-b@teste.local' } });
check('esqueci senha responde sem revelar existência', r.status === 200 && !!r.data.mensagem);
if (r.data.tokenDev) {
  const tokenEsqueci = r.data.tokenDev;
  r = await anonimo('/api/senha/redefinir', { method: 'POST', body: { token: tokenEsqueci, senha: 'senha-empresa-b-2' } });
  check('recuperação por e-mail/token redefine senha', r.status === 200);
}
const empresaC = client(baseProduto);
r = await empresaC('/api/empresas/cadastro', { method: 'POST', body: { empresaNome: 'Construtora C Excluir', nome: 'Dono C', email: 'dono-c@teste.local', senha: 'senha-empresa-c', aceiteTermos: true } });
check('empresa C criada para testar exclusão', r.status === 201);
r = await empresaC('/api/conta/empresa', { method: 'DELETE', body: { confirmacao: 'Construtora C Excluir', senha: 'senha-empresa-c' } });
check('dono exclui empresa com confirmação forte', r.status === 200 && r.data.excluida === true);
r = await empresaC('/api/me');
check('sessão da empresa excluída cai', r.status === 401);
r = await anonimo('/api/health');
check('health público sem dados sensíveis', r.status === 200 && r.data.ok === true && !!r.data.versao);
const landing = await (await fetch(`${baseProduto}/`)).text();
check('landing pública de venda servida na raiz', landing.includes('ObraClara') && landing.includes('/app?cadastro=1'));
const termos = await anonimo('/api/legal/termos');
check('termos disponíveis no produto', termos.status === 200 && termos.data.texto.includes('Termos'));
filhoProduto.kill();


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
  // Simula banco anterior: V2 com valores zerados e V3 ainda não rodado
  // (Calimerio/MR ainda como indiretas, proposta ainda "Rua Helena" recusada).
  await new Promise((resolve) => setTimeout(resolve, 300));
  const dbAntigo = JSON.parse(fs.readFileSync(path.join(dataDir, 'db.json'), 'utf8'));
  const dadosAntigos = dbAntigo.empresas.find((e) => e.id === 'empresa-j4').dados;
  dadosAntigos.seedRegistrosReaisV2 = false;
  dadosAntigos.seedConfirmacaoPixV3 = false;
  dadosAntigos.seedConfirmacoesDonoV4 = false;
  dadosAntigos.seedRealidadeFinanceiraV5 = false;
  dadosAntigos.seedObraCarlosV6 = false;
  dadosAntigos.seedMaterialDepositoPoliV7 = false;
  dadosAntigos.seedCorrecaoEdicarlosV8 = false;
  dadosAntigos.seedFinanceiroEdicarlosV9 = false;
  dadosAntigos.seedPendenciaDepositoV10 = false;
  dadosAntigos.seedSimplesNacionalV11 = false;
  dadosAntigos.seedConfissaoWevertonV12 = false;
  dadosAntigos.seedDividaRenatoPintorV13 = false;
  dadosAntigos.seedPendenciasFelipeRobsonV14 = false;
  dadosAntigos.seedDistratoCalimerioV15 = false;
  dadosAntigos.seedCorrecaoWevertonV16 = false;
  dadosAntigos.seedPendenciaMarioEletricistaV17 = false;
  dadosAntigos.seedPendenciaJacksonV18 = false;
  dadosAntigos.seedAtualizacaoPendenciaRobsonV19 = false;
  dadosAntigos.seedAtualizacaoPendenciaFelipeV20 = false;
  dadosAntigos.seedPendenciaGilmarV21 = false;
  dadosAntigos.seedPendenciaHelioV22 = false;
  dadosAntigos.seedPendenciaIsmaelV23 = false;
  dadosAntigos.seedPendenciaCristianoV24 = false;
  dadosAntigos.seedPlanejamentoMarketingV25 = false;
  dadosAntigos.seedPlanejamentoFelipeAdvogadoV26 = false;
  dadosAntigos.seedTarefaNotebookBrenoV27 = false;
  dadosAntigos.seedLevantamentoDepositoV28 = false;
  dadosAntigos.seedCorrecaoCoBrandingV29 = false;
  dadosAntigos.seedPropostaConfissoesV30 = false;
  dadosAntigos.seedPropostaRoberioTelhadoV31 = false;
  dadosAntigos.seedEnderecoRoberioTelhadoV32 = false;
  dadosAntigos.seedReclassificacaoRoberioExternoV33 = false;
  dadosAntigos.seedConfissoesGlobalV36 = false;
  dadosAntigos.lancamentos = dadosAntigos.lancamentos.filter((l) => !String(l.seedId || '').startsWith('lancamento-confissao-global-'));
  dadosAntigos.tarefas = dadosAntigos.tarefas.filter((t) => t.seedId !== 'tarefa-acompanhar-roberio-cafe');
  dadosAntigos.propostas = dadosAntigos.propostas.filter((x) => x.seedId !== 'proposta-roberio-telhado-robson');
  dadosAntigos.documentos = dadosAntigos.documentos.filter((x) => x.seedId !== 'documento-proposta-roberio-telhado-robson');
  dadosAntigos.clientes = dadosAntigos.clientes.filter((x) => x.seedId !== 'cliente-robson-telhado-a-confirmar');
  dadosAntigos.fornecedores = dadosAntigos.fornecedores.filter((x) => x.seedId !== 'fornecedor-roberio-santos');
  for (const t of dadosAntigos.tarefas) { delete t.propostaParcelamentoConfissao; delete t.propostaConfissaoStatus; }
  // Banco anterior à correção de grafia: observação do cliente MR com a
  // grafia antiga, que a V3 não reescreve (só acrescenta) e a V29 corrige.
  const grafiaAntiga = 'Co-' + 'Braind';
  const clienteMrAntigo = dadosAntigos.clientes.find((c) => c.seedId === 'cliente-mr-construcoes');
  if (clienteMrAntigo) clienteMrAntigo.observacoes = `Parceria empresarial ${grafiaAntiga} com a MR Construções.`;
  dadosAntigos.tarefas = dadosAntigos.tarefas.filter((t) => t.seedId !== 'tarefa-arrumar-notebook-breno');
  dadosAntigos.lancamentos = dadosAntigos.lancamentos.filter((l) => l.seedId !== 'lancamento-renato-pintor-divida'
    && l.seedId !== 'lancamento-ajuste-saldo-distrato-calimerio-v15'
    && !String(l.seedId || '').startsWith('lancamento-distrato-calimerio-parcela-'));
  dadosAntigos.tarefas = dadosAntigos.tarefas.filter((t) => !String(t.seedId || '').startsWith('tarefa-confirmar-divida-'));
  dadosAntigos.contratos = dadosAntigos.contratos.filter((c) => c.seedId !== 'contrato-distrato-calimerio');
  dadosAntigos.documentos = dadosAntigos.documentos.filter((d) => d.seedId !== 'documento-distrato-calimerio');
  dadosAntigos.contratos = dadosAntigos.contratos.filter((c) => c.seedId !== 'contrato-confissao-weverton-farol-santander');
  dadosAntigos.documentos = dadosAntigos.documentos.filter((d) => d.seedId !== 'documento-confissao-weverton-farol-santander');
  dadosAntigos.lancamentos = dadosAntigos.lancamentos.filter((l) => !String(l.seedId || '').startsWith('lancamento-simples-nacional-'));
  dadosAntigos.documentos = dadosAntigos.documentos.filter((d) => !String(d.seedId || '').startsWith('documento-simples-nacional-'));
  dadosAntigos.pendencias = dadosAntigos.pendencias.filter((x) => x.seedId !== 'pendencia-finalizar-deposito-spotlight');
  dadosAntigos.lancamentos = dadosAntigos.lancamentos.filter((l) => !String(l.seedId || '').startsWith('lancamento-edicarlos-') && l.seedId !== 'lancamento-ajuste-saldo-edicarlos-v9');
  dadosAntigos.compras = dadosAntigos.compras.filter((c) => !String(c.seedId || '').startsWith('compra-deposito-'));
  dadosAntigos.cotacoes = dadosAntigos.cotacoes.filter((c) => !String(c.seedId || '').startsWith('cotacao-deposito-'));
  dadosAntigos.fornecedores = dadosAntigos.fornecedores.filter((f) => !['fornecedor-leroy-merlin', 'fornecedor-telhanorte'].includes(f.seedId));
  dadosAntigos.rh = dadosAntigos.rh.filter((p) => p.seedId !== 'rh-poli-auxiliar-administrativa');
  // Banco de produção antes da correção: Carlos, orçamento versionado
  // vigente de R$ 3.570 (51 x R$ 70), sem financeiro do Edicarlos.
  const obraCarlosAntiga = dadosAntigos.obras.find((o) => o.seedId === 'obra-carlos-rua-das-carpas');
  if (obraCarlosAntiga) {
    obraCarlosAntiga.nome = 'Carlos - Assentamento de piso 90x90';
    obraCarlosAntiga.clienteNome = 'Carlos';
    obraCarlosAntiga.orcamento = 3570;
    for (const c of dadosAntigos.clientes) if (c.id === obraCarlosAntiga.clienteId) c.nome = 'Carlos';
    const orcCarlosAntigo = dadosAntigos.orcamentos.find((o) => o.obraId === obraCarlosAntiga.id);
    const versoesCarlosAntigas = dadosAntigos.orcamentoVersoes
      .filter((v) => orcCarlosAntigo && v.orcamentoId === orcCarlosAntigo.id)
      .sort((a, b) => a.numero - b.numero);
    if (orcCarlosAntigo && versoesCarlosAntigas.length) {
      const vAntiga = versoesCarlosAntigas[0];
      delete vAntiga.seedId;
      vAntiga.numero = 1; vAntiga.tipo = 'original'; vAntiga.status = 'vigente';
      vAntiga.itens = [{ ...vAntiga.itens[0], descricao: 'Assentamento de revestimento/piso 90x90',
        unidade: 'm²', quantidade: 51, precoUnitario: 70, subtotal: 3570 }];
      vAntiga.totais = { custo: 3570, bdi: 0, preco: 3570 };
      orcCarlosAntigo.versaoVigenteId = vAntiga.id;
      dadosAntigos.orcamentoVersoes = dadosAntigos.orcamentoVersoes
        .filter((v) => v.orcamentoId !== orcCarlosAntigo.id).concat([vAntiga]);
    }
  }
  dadosAntigos.realidadeFinanceira = null;
  dadosAntigos.lancamentos = dadosAntigos.lancamentos.filter((l) => l.seedId !== 'lancamento-ajuste-realidade-saldo-v5'
    && !String(l.seedId || '').startsWith('lancamento-a-receber-spotlight-'));
  for (const o of dadosAntigos.obras) {
    if (o.seedId === 'obra-calimerio-reforma-dois-apartamentos') o.status = 'em andamento';
    if (o.seedId === 'obra-mr-construcoes-subcontratacao') o.status = 'parceria confirmada — várias obras a detalhar';
    if (o.seedId === 'obra-cooperpac') o.status = 'faturada — recebimento a confirmar';
    if (o.seedId === 'obra-perdizes-manutencao-predial') {
      o.etapas = (o.etapas || []).filter((e) => !String(e.seedId || '').startsWith('etapa-spotlight-'));
      delete o.atividadesSpotlight; delete o.aReceberSpotlight;
    }
  }
  dadosAntigos.obras = dadosAntigos.obras.filter((o) => !['obra-calimerio-reforma-dois-apartamentos', 'obra-mr-construcoes-subcontratacao'].includes(o.seedId));
  for (const p of dadosAntigos.propostas) {
    if (p.seedId === 'proposta-icloud-rua-helena') { p.titulo = 'Rua Helena'; p.status = 'recusada'; p.clienteNome = 'Calimerio'; }
  }
  for (const l of dadosAntigos.lancamentos) {
    if (['lancamento-entrada-indireta-calimerio', 'lancamento-entrada-indireta-mr-construcoes', 'lancamento-entrada-indireta-marielle'].includes(l.seedId)) {
      l.obraId = ''; l.categoria = 'Obra indireta / a identificar';
      l.descricao = 'Obra indireta / a identificar — pagador';
    }
  }
  dadosAntigos.clientes = dadosAntigos.clientes.filter((c) => c.seedId !== 'cliente-marielle-goncalves-paiva');
  for (const c of dadosAntigos.clientes) {
    if (c.seedId === 'cliente-irina') c.observacoes = 'Contato registrado: Irina (papel a confirmar pelo dono).';
  }
  for (const o of dadosAntigos.obras) {
    if (o.seedId === 'obra-perdizes-manutencao-predial') {
      delete o.contatoNome; delete o.contatoDescricao;
      o.observacoes = `${o.observacoes || ''} Contato: Irina (papel a confirmar).`;
    }
  }
  for (const p of dadosAntigos.propostas) {
    if (['proposta-icloud-fusp', 'proposta-icloud-rua-helena'].includes(p.seedId)) {
      p.valor = 0;
      p.descricao = `${p.descricao || ''} Valor não extraído do PDF no iCloud; conferir no arquivo.`;
      p.observacoes = p.descricao;
    }
  }
  fs.writeFileSync(path.join(dataDir, 'db.json'), JSON.stringify(dbAntigo, null, 2));
  const porta2 = Number(new URL(BASE).port || 34567) + 1;
  const serverJs = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.js');
  const filho = spawn(process.execPath, [serverJs], {
    env: { ...process.env, APP_MODE: 'j4', PORT: String(porta2), DATA_DIR: dataDir },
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
    check('migração V29 corrige grafia Co-Branding no banco anterior sem duplicar cliente',
      r.data.itens.filter((c) => c.seedId === 'cliente-mr-construcoes').length === 1
      && r.data.itens.find((c) => c.seedId === 'cliente-mr-construcoes').observacoes.includes('Co-Branding')
      && !r.data.itens.find((c) => c.seedId === 'cliente-mr-construcoes').observacoes.includes('Co-' + 'Braind'));
    r = await dono2('/api/lancamentos');
    check('reiniciar não duplica as parcelas Weverton-Pintor',
      r.data.itens.filter((l) => l.descricao === 'Weverton-Pintor').length === 3);
    r = await dono2('/api/propostas');
    const propostasReinicio = r.data.itens.filter((p) => p.seedId && (p.seedId.startsWith('proposta-icloud-') || p.seedId === 'proposta-perdizes-manutencao-predial'));
    check('migrações V2+V3 atualizam banco anterior sem duplicar; Perdizes e Calimerio aprovadas',
      propostasReinicio.length === 22
      && propostasReinicio.filter((p) => p.status === 'aprovada').length === 2
      && propostasReinicio.some((p) => p.titulo === 'Perdizes - Manutenção Predial' && p.status === 'aprovada')
      && propostasReinicio.some((p) => p.seedId === 'proposta-icloud-rua-helena'
        && p.titulo === 'Calimerio - Reforma geral de dois apartamentos' && p.status === 'aprovada')
      && propostasReinicio.filter((p) => p.status === 'recusada').length === 20
      && propostasReinicio.find((p) => p.seedId === 'proposta-icloud-fusp').valor === 87500
      && propostasReinicio.find((p) => p.seedId === 'proposta-icloud-rua-helena').valor === 102112.50
      && propostasReinicio.every((p) => p.valor > 0),
      JSON.stringify(propostasReinicio.map((p) => [p.titulo, p.status, p.valor])));
    check('migrações V31+V32+V33: Roberio reclassificado externo no banco anterior, sem duplicar e fora de Propostas',
      r.data.itens.filter((x) => x.seedId === 'proposta-roberio-telhado-robson').length === 0);
    r = await dono2('/api/documentos');
    check('migração V33: documento externo Roberio uma vez no banco anterior',
      r.data.itens.filter((d) => d.seedId === 'documento-proposta-roberio-telhado-robson'
        && d.tipo === 'documentacao_externa' && d.foraIndicadoresJ4 === true
        && d.endereco.includes('Parque Penha, São Paulo/SP, CEP 03738-150')).length === 1);
    r = await dono2('/api/tarefas');
    check('migração V33: tarefa café Roberio uma vez no banco anterior',
      r.data.itens.filter((t) => t.seedId === 'tarefa-acompanhar-roberio-cafe'
        && t.prazo === '2026-12-17' && t.status === 'pendente').length === 1);
    r = await dono2('/api/obras');
    check('migração V3 cria obras Calimerio/MR uma vez no banco anterior',
      r.data.itens.filter((o) => o.seedId === 'obra-calimerio-reforma-dois-apartamentos').length === 1
      && r.data.itens.filter((o) => o.seedId === 'obra-mr-construcoes-subcontratacao').length === 1);
    r = await dono2('/api/lancamentos');
    check('migrações V3+V4 vinculam Pix e Marielle sem duplicar lançamentos',
      r.data.itens.filter((l) => l.seedId === 'lancamento-entrada-indireta-calimerio').length === 1
      && r.data.itens.filter((l) => l.seedId === 'lancamento-entrada-indireta-mr-construcoes').length === 1
      && r.data.itens.filter((l) => l.seedId === 'lancamento-entrada-indireta-marielle'
        && l.categoria === 'Receita de obra sem nota — confirmada pelo dono'
        && l.descricao.includes('Marielle Gonçalves Paiva (esposa)')).length === 1
      && r.data.itens.filter((l) => l.categoria === 'Receita de obra sem nota — confirmada pelo dono').length === 5);
    r = await dono2('/api/obras');
    const perdizesReinicio = r.data.itens.find((o) => o.seedId === 'obra-perdizes-manutencao-predial');
    const calimerioReinicio = r.data.itens.find((o) => o.seedId === 'obra-calimerio-reforma-dois-apartamentos');
    check('migração V4 registra Irina/Spotlight e total Calimerio+Marielle sem duplicar',
      !!perdizesReinicio && perdizesReinicio.clienteNome === 'Edifício Spotlight Perdizes'
      && perdizesReinicio.contatoNome === 'Irina'
      && perdizesReinicio.contatoDescricao === 'Contato/responsável do condomínio Edifício Spotlight'
      && !perdizesReinicio.observacoes.includes('papel a confirmar')
      && !!calimerioReinicio && calimerioReinicio.observacoes.includes('Recebido vinculado total: R$ 36.515,50'));
    r = await dono2('/api/financeiro/resumo');
    check('reiniciar não duplica notas/faturamento formal nem receita sem nota',
      r.data.faturamento.totalFormal === 29157.50 && r.data.faturamento.perdizes.recebido === 14601.50
      && r.data.faturamento.receitaObraSemNotaConfirmada === 77139.27
      && r.data.faturamento.entradasIndiretas === 10387.62);
    check('migração V5 no banco anterior zera saldo e separa histórico/a receber sem duplicar',
      r.data.fluxoCaixa.dinheiroEmContaHoje === 0 && r.data.saldoBancario.saldoBancario === 0
      && r.data.faturamento.perdizes.recebidoHistorico === 14601.50
      && r.data.faturamento.perdizes.aReceber === 9086.50,
      JSON.stringify({ fluxo: r.data.fluxoCaixa, perdizes: r.data.faturamento.perdizes }));
    r = await dono2('/api/lancamentos');
    check('migração V5 cria ajuste e a receber Spotlight uma vez no banco anterior',
      r.data.itens.filter((l) => l.seedId === 'lancamento-ajuste-realidade-saldo-v5').length === 1
      && r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-a-receber-spotlight-')).length === 2
      && r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-a-receber-spotlight-'))
        .reduce((a, l) => a + l.valor, 0) === 9086.50);
    r = await dono2('/api/obras');
    const semeadasReinicio = r.data.itens.filter((o) => ['obra-perdizes-manutencao-predial',
      'obra-calimerio-reforma-dois-apartamentos', 'obra-mr-construcoes-subcontratacao', 'obra-cooperpac'].includes(o.seedId));
    r = await dono2('/api/lancamentos');
    check('migração V36 no banco anterior: global R$ 11.380 uma vez, Gilmar só R$ 800, sem duplicar existentes',
      r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-confissao-global-')).length === 7
      && r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-confissao-global-'))
        .reduce((a, l) => a + l.valor, 0) === 11380
      && r.data.itens.filter((l) => l.seedId === 'lancamento-confissao-global-gilmar-v36'
        && l.valor === 800 && l.valorForaGlobal === 4000).length === 1
      && r.data.itens.filter((l) => l.tipo === 'despesa' && l.status === 'pendente'
        && (String(l.seedId || '').startsWith('lancamento-confissao-global-')
          || String(l.seedId || '').startsWith('lancamento-distrato-calimerio-parcela-')
          || String(l.seedId || '').startsWith('lancamento-weverton')
          || l.seedId === 'lancamento-renato-pintor-divida'
          || String(l.seedId || '').startsWith('lancamento-simples-nacional-')))
        .reduce((a, l) => Math.round((a + l.valor) * 100) / 100, 0) === 39891.95,
      JSON.stringify(r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-confissao-global-'))));
    r = await dono2('/api/tarefas');
    check('migração V36 no banco anterior: Cristiano/marketing/advogado intactos, pendentes',
      ['tarefa-pendencia-financeira-cristiano', 'tarefa-planejamento-marketing', 'tarefa-planejamento-felipe-advogado']
        .every((id) => r.data.itens.filter((t) => t.seedId === id
          && t.status === 'pendente' && t.somaTotalAPagar === false).length === 1));
    r = await dono2('/api/compras');
    check('migração V7 cria material do Depósito uma vez no banco anterior',
      r.data.itens.filter((c) => String(c.seedId || '').startsWith('compra-deposito-')).length === 6);
    r = await dono2('/api/rh');
    check('migração V7 cria registro da Poli uma vez no banco anterior',
      r.data.itens.filter((p) => p.seedId === 'rh-poli-auxiliar-administrativa').length === 1);
    r = await dono2('/api/obras');
    check('migração V6+V8 cria/corrige obra do Edicarlos uma vez no banco anterior',
      r.data.itens.filter((o) => o.seedId === 'obra-carlos-rua-das-carpas'
        && o.nome === 'Edicarlos - Assentamento de piso 90x90' && o.clienteNome === 'Edicarlos'
        && o.status === 'em andamento' && o.orcamento === 4000).length === 1);
    r = await dono2('/api/lancamentos');
    check('migração V9 cria financeiro do Edicarlos uma vez no banco anterior, sem duplicar',
      r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-edicarlos-')).length === 3
      && r.data.itens.filter((l) => l.seedId === 'lancamento-edicarlos-a-receber-1100'
        && l.status === 'pendente' && l.valor === 1100).length === 1
      && r.data.itens.filter((l) => l.seedId === 'lancamento-ajuste-saldo-edicarlos-v9'
        && l.valor === -2900).length === 1);
    const obraEdicarlosReinicio = r.data.itens.find((o) => o.seedId === 'obra-carlos-rua-das-carpas')
      || (await dono2('/api/obras')).data.itens.find((o) => o.seedId === 'obra-carlos-rua-das-carpas');
    r = await dono2(`/api/orcamentos?obraId=${obraEdicarlosReinicio.id}`); r.data = r.data.itens[0];
    check('migração V8 em banco de produção preserva histórico: 3570 substituída, 4000 vigente',
      r.data.versoes.length === 2
      && r.data.versoes[0].status === 'substituida' && r.data.versoes[0].totais.preco === 3570
      && r.data.vigente.numero === 2 && r.data.vigente.tipo === 'revisao'
      && r.data.vigente.totais.preco === 4000 && r.data.valores.orcado === 4000,
      JSON.stringify(r.data.versoes.map((v) => [v.numero, v.status, v.totais.preco])));
    r = await dono2('/api/pendencias');
    check('migração V10 cria pendência Finalizar depósito uma vez no banco anterior',
      r.data.itens.filter((x) => x.seedId === 'pendencia-finalizar-deposito-spotlight'
        && x.status === 'aberta' && x.prazo === '2026-12-04').length === 1);
    r = await dono2('/api/lancamentos');
    check('migração V11 cria débitos Simples Nacional uma vez no banco anterior',
      r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-simples-nacional-')).length === 3
      && r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-simples-nacional-'))
        .reduce((a, l) => a + l.valor, 0).toFixed(2) === '864.11');
    check('migração V16 corrige Weverton para 3x R$ 400 no banco anterior, sem duplicar',
      r.data.itens.filter((l) => l.descricao === 'Weverton-Pintor').length === 3
      && r.data.itens.filter((l) => l.descricao === 'Weverton-Pintor')
        .reduce((a, l) => a + l.valor, 0) === 1200
      && r.data.itens.filter((l) => l.descricao === 'Weverton-Pintor')
        .every((l) => l.valor === 400 && l.valorConfessado === 1200
          && l.divergenciaAcordo === 0 && l.divergenciaHistoricaResolvida === 600));
    check('migração V13 cria dívida Renato R$ 575 uma vez no banco anterior',
      r.data.itens.filter((l) => l.seedId === 'lancamento-renato-pintor-divida'
        && l.valor === 575 && l.divergenciaMensagem === 50).length === 1);
    check('migração V15 cria distrato Calimerio 12 parcelas uma vez, primeira paga',
      r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-distrato-calimerio-parcela-')).length === 12
      && r.data.itens.filter((l) => l.seedId === 'lancamento-distrato-calimerio-parcela-1'
        && l.status === 'pago' && l.pagoEm === '2026-11-13').length === 1
      && r.data.itens.filter((l) => String(l.seedId || '').startsWith('lancamento-distrato-calimerio-parcela-')
        && l.status === 'pendente').reduce((a, l) => a + l.valor, 0).toFixed(2) === '25872.84');
    r = await dono2('/api/tarefas');
    check('migração V14 cria pendências Felipe/Robson uma vez no banco anterior',
      r.data.itens.filter((t) => String(t.seedId || '').startsWith('tarefa-confirmar-divida-')).length === 2);
    check('migração V17 cria pendência do Mário uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-mario-eletricista'
        && t.titulo === 'Falta registrar confissão do Mário eletricista'
        && t.valorInformado === 1550 && t.somaTotalAPagar === true && t.status === 'concluida').length === 1);
    check('migração V18 cria pendência do Jackson uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-jackson'
        && t.valorInformado === 1800 && t.somaTotalAPagar === true && t.status === 'concluida').length === 1);
    check('migração V19 atualiza pendência do Robson uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.seedId === 'tarefa-confirmar-divida-robson'
        && t.valorInformado === 3000 && t.diaria === 320
        && t.somaTotalAPagar === true && t.status === 'concluida').length === 1);
    check('migração V20 atualiza pendência do Felipe uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.seedId === 'tarefa-confirmar-divida-felipe'
        && t.valorInformado === 1180 && t.somaTotalAPagar === true && t.status === 'concluida').length === 1);
    check('migração V21 cria pendência do Gilmar uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-gilmar'
        && t.valorInformado === 4800 && t.somaTotalAPagar === true && t.status === 'concluida').length === 1);
    check('migração V22 cria pendência do Hélio uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-helio'
        && t.valorInformado === 2050 && t.somaTotalAPagar === true && t.status === 'concluida').length === 1);
    check('migração V23 cria pendência do Ismael uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-ismael'
        && t.valorInformado === 1000 && t.somaDiarias === 900
        && t.somaTotalAPagar === true && t.status === 'concluida').length === 1);
    check('migração V30 vincula proposta das confissões uma vez no banco anterior (V36 marca feita e soma no total)',
      r.data.itens.filter((t) => t.propostaParcelamentoConfissao
        && t.propostaParcelamentoConfissao.status === 'aprovada_pelo_dono_aguardando_assinatura'
        && t.propostaParcelamentoConfissao.contaAPagar === true
        && t.propostaParcelamentoConfissao.acordoFechado === false
        && t.somaTotalAPagar === true && t.status === 'concluida').length === 6
      && r.data.itens.filter((t) => t.propostaParcelamentoConfissao)
        .reduce((a, t) => a + t.propostaParcelamentoConfissao.total, 0) === 10580
      && !r.data.itens.find((t) => t.seedId === 'tarefa-pendencia-financeira-gilmar').propostaParcelamentoConfissao);
    check('migração V24 cria pendência do Cristiano uma vez no banco anterior, sem valor/conta a pagar',
      r.data.itens.filter((t) => t.seedId === 'tarefa-pendencia-financeira-cristiano'
        && t.valorInformado === null && t.somaTotalAPagar === false).length === 1);
    check('migração V25 cria planejamento de Marketing uma vez no banco anterior, sem dívida/conta a pagar',
      r.data.itens.filter((t) => t.seedId === 'tarefa-planejamento-marketing'
        && t.valorTotalPlanejado === 4290 && t.dividaAtual === false
        && t.somaTotalAPagar === false).length === 1);
    check('migração V26 cria planejamento do Felipe advogado uma vez no banco anterior, sem dívida/conta a pagar',
      r.data.itens.filter((t) => t.seedId === 'tarefa-planejamento-felipe-advogado'
        && t.valorTotalPlanejado === 1600 && t.quantidadeParcelas === 2
        && t.valorParcela === 800 && t.contratoAssinado === false
        && t.dividaAtual === false && t.somaTotalAPagar === false).length === 1);
    check('migração V27 cria tarefa do notebook do Breno uma vez no banco anterior',
      r.data.itens.filter((t) => t.seedId === 'tarefa-arrumar-notebook-breno'
        && t.titulo === 'Arrumar notebook' && t.responsavel === 'Breno'
        && t.status === 'pendente' && !t.prazo).length === 1);
    r = await dono2('/api/rh');
    check('migração V34 cria fichas de diária de Erick e Breno uma vez no banco anterior, sem dias inventados',
      r.data.itens.filter((x) => x.seedId === 'rh-erick-encanador-ajudante' && x.diariaPadrao === 150 && x.diariaMaxima === 250).length === 1
      && r.data.itens.filter((x) => x.seedId === 'rh-breno-azulejista-pedreiro' && x.diariaPadrao === 300).length === 1);
    r = await dono2('/api/diarias/resumo');
    check('migração V34 no banco anterior: fichas sem duplicar, diárias do teste preservadas e ciclo a confirmar',
      r.data.cicloAConfirmar === true && r.data.totalGeral.dias === 2 && r.data.totalGeral.total === 490
      && r.data.totalGeral.pago === 170 && r.data.totalGeral.pendente === 320
      && r.data.pessoas.filter((x) => ['Erick', 'Breno'].includes(x.nome)).length === 2);
    r = await dono2('/api/obras');
    const obraEdicarlosMigracao = r.data.itens.find((o) => o.nome === 'Edicarlos - Assentamento de piso 90x90');
    r = await dono2('/api/tarefas');
    check('migração V35 cria tarefa do azulejista das 14h na obra do Edicarlos uma vez, sem vínculo com Spotlight',
      !!obraEdicarlosMigracao
      && r.data.itens.filter((t) => t.seedId === 'tarefa-azulejista-edicarlos-2026-12-11-14h'
        && t.obraId === obraEdicarlosMigracao.id && t.prazo === '2026-12-11' && t.hora === '14:00'
        && t.status === 'pendente').length === 1
      && !r.data.itens.some((t) => t.seedId === 'tarefa-azulejista-spotlight-2026-12-11-14h'));
    r = await dono2('/api/compras');
    const comprasDepositoMigracao = r.data.itens.filter((c) => String(c.seedId || '').startsWith('compra-deposito-'));
    check('migração V28 quantifica/custa o que falta no Depósito uma vez, sem duplicar compras',
      comprasDepositoMigracao.length === 6
      && comprasDepositoMigracao.filter((c) => c.status === 'solicitada').length === 3
      && comprasDepositoMigracao.filter((c) => c.status === 'solicitada')
        .reduce((a, c) => Math.round((a + c.valorEstimado) * 100) / 100, 0) === 230.65
      && comprasDepositoMigracao.some((c) => c.seedId === 'compra-deposito-piso-5m2'
        && c.quantidade === 3 && c.valorEstimado === 40.95 && !!c.cotacaoId));
    r = await dono2('/api/cotacoes');
    check('migração V28 cria 3 cotações do Depósito uma vez no banco anterior',
      r.data.itens.filter((c) => String(c.seedId || '').startsWith('cotacao-deposito-')).length === 3
      && r.data.itens.filter((c) => String(c.seedId || '').startsWith('cotacao-deposito-'))
        .reduce((a, c) => Math.round((a + c.valor) * 100) / 100, 0) === 230.65);
    r = await dono2('/api/pendencias');
    check('migração V28 liga levantamento à pendência Finalizar depósito, sem conta a pagar',
      r.data.itens.filter((x) => x.seedId === 'pendencia-finalizar-deposito-spotlight'
        && x.valorMaterialFaltaEstimado === 230.65 && x.valorJaCompradoEstimado === 75.99
        && x.valorTotalMaterialEstimado === 306.64 && x.gerarContaPagar === false
        && x.cotacoesSeedIds.length === 3).length === 1);
    r = await dono2('/api/lancamentos');
    check('migração V28 não gera conta a pagar do levantamento do Depósito',
      !r.data.itens.some((l) => String(l.seedId || '').includes('levantamento-deposito')
        || (l.obraId && String(l.descricao || '').includes('levantamento quantitativo'))));
    r = await dono2('/api/obras');
    check('migração V5+V6+V8: Perdizes e Edicarlos em andamento, demais semeadas histórico',
      semeadasReinicio.filter((o) => o.status === 'em andamento').length === 1
      && semeadasReinicio.find((o) => o.status === 'em andamento').seedId === 'obra-perdizes-manutencao-predial'
      && semeadasReinicio.filter((o) => o.seedId !== 'obra-perdizes-manutencao-predial')
        .every((o) => /encerrad|histórico/.test(o.status)),
      JSON.stringify(semeadasReinicio.map((o) => [o.nome, o.status])));
    r = await dono2('/api/documentos');
    check('reiniciar não duplica documentos da empresa',
      r.data.itens.filter((d) => d.seedId === 'documento-empresa-quadro-societario').length === 1
      && r.data.itens.filter((d) => d.tipo === 'nota_fiscal' && d.faturamentoFormal).length === 5);
  } finally {
    filho.kill();
  }
} else {
  console.log(`(reinicialização não testada: ${dataDir}/db.json não encontrado; rode com DATA_DIR igual ao do servidor)`);
}

console.log(`\nTODOS OS ${passed} TESTES PASSARAM`);
