# Matriz de cobertura — Sistema J4 × plataformas de referência

Referências pedidas pelo dono (ideia master): Sienge, Obra Prima, Mais Controle
ERP, Gestor Obras, Globaltec, TOTVS, Mega, Autodesk Construction, Procore,
Buildertrend, Construcode, Vobi, SysObra, ObraFlow, MFObra, OrçaFascio, PINI,
Compor 90, SINAPI/Caixa, TCPO, Prevision, MS Project, Oracle Primavera,
ProjectLibre, ClickUp, Monday, Trello, Asana, Notion, Smartsheet, Mobuss,
ConstructIN, App Diário de Obra, Fieldwire, PlanRadar, Dalux, SafetyCulture,
MarketUP, Omie, Conta Azul, Bling, Nibo, Granatum, Odoo, ERPNext, Bitrix24,
Pipedrive, RD Station, HubSpot, Agendor, Moskit, Exact Sales, LinkedIn Sales,
Power BI, Looker Studio, Tableau, Metabase, Clicksign, ZapSign, Docusign,
Google Workspace e Microsoft 365.

Legenda: ✅ coberto no J4 · 🟡 preparado (cadastro/importação/status dentro do
J4, sem integração externa) · 🔌 depende de integração/base licenciada.

## 1. Gestão completa de construtoras e obras
(Sienge, Obra Prima, Mais Controle, Gestor Obras, Globaltec, TOTVS, Mega,
Autodesk Construction, Procore, Buildertrend, Construcode, Vobi, SysObra,
ObraFlow, MFObra)

- ✅ Obras com etapas/escopo, progresso, detalhe completo da obra
- ✅ Propostas comerciais (aprovada/recusada/pendente, valores)
- ✅ Clientes, fornecedores, equipe/RH
- ✅ Compras (solicitação do campo + aprovação) e cotações comparadas
- ✅ Mapa “Perto da obra” em Suprimentos/Compras: Google Maps incorporado
  pelo endereço da obra visível/atribuída, categorias de depósito/loja de
  material e serviços (serralheria, vidraçaria, elétrica, hidráulica,
  locação, mão de obra/pedreiro), busca livre e abertura no Google Maps;
  localização apenas, sem prometer estoque/preço da loja
- ✅ Estoque de insumos com alerta de estoque mínimo
- ✅ Medições que geram conta a receber
- ✅ Financeiro por obra e da empresa, fluxo de caixa
- ✅ Documentos e fotos por obra, diário de obra
- ✅ Usuários com login próprio, cargos, permissões por módulo e obras atribuídas
- ✅ Auditoria (quem fez o quê)
- 🔌 BIM/modelos 3D (Autodesk Construction/Procore): exige visualizador e
  arquivos de projeto; hoje o J4 guarda os arquivos em Documentos.
- 🔌 Portal do cliente/investidor com login externo: etapa futura.
- 🔌 Aplicativo nativo nas lojas: hoje é PWA instalável na tela inicial.

## 2. Orçamentos, custos e composições
(OrçaFascio, PINI, Compor 90, SINAPI/Caixa, TCPO)

- ✅ Composições de custo unitário: insumos, mão de obra e equipamentos com
  coeficiente × preço unitário e custo calculado
- ✅ Orçamento detalhado por obra a partir de composições/itens
  (quantidade × preço × (1 + BDI))
- ✅ BDI por item
- ✅ Curva ABC dos itens do orçamento
- ✅ Orçamento previsto × realizado por categoria/obra
- 🟡 Importação CSV de composições e de itens de orçamento — preparada para
  tabelas que o usuário exportar (ex.: SINAPI/TCPO)
- 🔌 Base SINAPI/TCPO/PINI oficial embutida e atualizada: é base licenciada;
  o J4 importa o arquivo que a J4 tiver direito de usar, sem fingir que a
  base vem dentro do sistema.

## 3. Cronograma e planejamento
(Prevision, MS Project, Oracle Primavera, ProjectLibre, ClickUp, Monday,
Trello, Asana, Notion, Smartsheet)

- ✅ Etapas com datas de início/fim, responsável e % executado
- ✅ Visão Gantt das etapas e tarefas com linha de "hoje"
- ✅ Dependências entre etapas (campo "depende de")
- ✅ % físico × % previsto no tempo e desvio
- ✅ Alertas de atraso no cronograma e no painel
- ✅ Tarefas da equipe com responsável, prazo e prioridade
- 🟡 Linha de base/reprogramação automática por dependência (estilo
  MS Project/Primavera): dependência é registrada e exibida; o recálculo
  automático de datas em cadeia é etapa futura.

## 4. Diário de obras e fiscalização
(Mobuss, ConstructIN, App Diário de Obra, Fieldwire, PlanRadar, Dalux,
SafetyCulture)

- ✅ RDO completo: clima, equipe presente e por função, equipamentos,
  atividades, concluído do dia, ocorrências e fotos
- ✅ Andamento por etapa lançado pelo encarregado, alimentando o painel
- ✅ Checklists de qualidade/segurança (conforme / não conforme / N.A.)
- ✅ Pendências (punch list) geradas dos não conformes, com responsável e prazo
- 🔌 Marcação de pendência sobre planta/foto (Fieldwire/PlanRadar/Dalux):
  exige visualizador de planta; hoje a pendência é textual com foto no diário.

## 5. Gestão financeira e empresarial
(MarketUP, Omie, Conta Azul, Bling, Nibo, Granatum, Odoo, ERPNext, Bitrix24)

- ✅ Contas a pagar/receber por obra, fluxo de caixa realizado e previsto
- ✅ Ciclo de conversão de caixa: PMR/PMP ponderados, estoque com custo
  unitário, capital preso (não é dinheiro em conta), buraco 30/60/90 dias
  considerando o saldo em conta de hoje e quebra por obra/Empresa
- ✅ Fluxo de caixa projetado (6 meses) a partir do dinheiro em conta hoje,
  incluindo contas vencidas/sem vencimento no primeiro mês
- ✅ Lançamentos classificados em OPEX/CAPEX, fixo/variável e recorrente
- ✅ DRE simplificado por competência (não contábil formal): receita,
  impostos, custo direto, margem bruta, OPEX, CAPEX e margem líquida,
  separando realizado e em aberto
- ✅ Dinheiro em conta hoje separado de recebido historicamente e de
  a receber; ajuste de realidade zera o saldo sem apagar o histórico
- ✅ Orçamento realizado rateado por categoria, sem duplicar despesa;
  orçamento geral × soma dos itens reconciliados na tela
- ✅ Centros de custo nos lançamentos e no DRE
- ✅ Contas bancárias cadastradas (ex.: Santander Empresas)
- ✅ Conciliação com extrato Santander via arquivo OFX (automática por
  valor/data + manual, sem duplicar reimportação)
- ✅ Exportação CSV de lançamentos
- 🔌 Conexão bancária automática (Open Finance): etapa futura via agregador
  autorizado, com consentimento do dono no banco. O J4 nunca pede senha.
- 🔌 Emissão de nota fiscal/boleto e obrigações fiscais (Omie/Bling/TOTVS):
  exige certificado digital e integração com prefeitura/SEFAZ/banco.
- 🔌 Folha de pagamento completa: o J4 controla ficha, presença e documentos;
  cálculo de folha/eSocial é de sistema contábil.

## 6. Gestão comercial e captação / CRM
(Pipedrive, RD Station, HubSpot, Agendor, Moskit, Exact Sales, LinkedIn Sales)

- ✅ Funil de leads/oportunidades por etapa (novo lead → ganha/perdida)
- ✅ Valor estimado, origem, responsável e próximo follow-up com alerta
- ✅ Conversão de oportunidade em cliente + proposta (sem duplicar)
- ✅ Propostas com status e valores, taxa de conversão nos indicadores
- 🔌 Captação automática de leads (site, Instagram, LinkedIn, RD Station):
  exige integração com cada canal; hoje o lead é cadastrado no funil.
- 🔌 Automação de e-mail/WhatsApp marketing: exige provedor externo.

## 7. Indicadores e inteligência empresarial
(Power BI, Looker Studio, Tableau, Metabase)

- ✅ Tela de indicadores: margem bruta/líquida realizada e prevista por
  obra, custo por m², conversão, atraso médio, estoque crítico, contas
  vencidas, funil, contratos vencendo e pendências
- ✅ Break-even mensal, burn rate, runway, ticket médio, receita/margem
  acumuladas por cliente e metas mensais com progresso; sem classificação
  ou histórico suficiente, o indicador fica como “sem base suficiente”
- ✅ Lead time real de compra/fornecedor, atraso de entrega e avaliação
  por prazo; pós-venda/garantia com SLA e NPS; turnover de 12 meses
- ✅ Gráficos no painel: fluxo de 6 meses, propostas por status, despesas
  por categoria e por obra
- ✅ Exportação CSV de indicadores e de lançamentos (abre em Excel/Sheets e
  pode alimentar Power BI/Looker Studio)
- 🔌 BI arrastar-e-soltar com fontes externas: fora do escopo; o CSV é a ponte.

## 8. Gestão de documentos e contratos
(Clicksign, ZapSign, Docusign, Google Workspace, Microsoft 365)

- ✅ Documentos legais tipados por obra (alvará, ART/RRT, habite-se,
  memorial, projeto executivo, As Built, licença/certificado) com número,
  responsável, validade/status/revisão e alerta de vencimento
- ✅ Contratos com valor original, vigência, garantia, status de assinatura
  e aditivos de escopo com impacto em valor/prazo
- ✅ Medições com retenção técnica, impostos, descontos e valor líquido;
  pagamento sincronizado com o lançamento financeiro
- 🟡 Status de assinatura registrado no J4
- 🔌 Assinatura digital com validade jurídica (Clicksign/ZapSign/Docusign):
  é feita na plataforma externa; o J4 registra o status, sem fingir que
  assina. Integração via API é etapa futura com conta da J4 na plataforma.
- 🔌 Edição colaborativa de documentos (Google Workspace/Microsoft 365):
  os arquivos ficam guardados no J4; edição é nas ferramentas externas.

## Dados importados do iCloud Drive, notas e extratos

- ✅ Propostas do iCloud Drive cadastradas de forma idempotente com os
  valores reais extraídos dos PDFs. Perdizes e Calimerio constam como
  fechadas/aprovadas no histórico; as demais propostas comerciais constam como não
  aprovadas, conforme o dono. A proposta arquivada como “Rua Helena” foi
  corrigida: reforma geral de dois apartamentos do Calimerio Botos de
  Carvalho, Rua Doutor Rodrigues Alceu, 291 e Rua Inhambu, 666, valor
  proposto de R$ 102.112,50 e R$ 36.515,50 recebidos vinculados
  (Calimerio R$ 28.515,50 + Marielle, esposa do Calimerio, R$ 8.000,00; diferença
  proposta × recebido a confirmar). A proposta do Piso Piratininga foi
  reclassificada como cotação de fornecedor de concreto/bomba, fora dos
  indicadores de propostas comerciais.
- ✅ Notas fiscais cadastradas como documentos e lançamentos: Perdizes
  (cliente formal Edifício Spotlight Perdizes; Irina como contato/responsável do condomínio) com
  R$ 14.601,50 recebidos historicamente. Só a impermeabilização foi
  concluída (R$ 2.770,00 + R$ 2.745,00 = R$ 5.515,00); nas outras
  atividades falta a outra metade no mesmo valor da NF
  (R$ 5.949,00 + R$ 3.137,50 = **R$ 9.086,50 a receber ao concluir**,
  condicionado à conclusão e fora do dinheiro em conta). COOPERPAC com
  R$ 14.556,00 faturados e recebimento a confirmar. Faturamento formal
  histórico total das notas enviadas: **R$ 29.157,50**, sem retenções
  destacadas, exibido no Financeiro e nos Indicadores.
- ✅ Realidade financeira/operacional: **dinheiro em conta hoje
  R$ 0,00**, recebido histórico e a receber separados; única obra em
  andamento é Perdizes/Edifício Spotlight (depósito) e Calimerio,
  parceria Co-Branding/MR e COOPERPAC constam como histórico encerrado.
- ✅ Receita de obra sem nota confirmada pelo dono, separada do
  faturamento formal: Calimerio/Marielle R$ 36.515,50 vinculados à obra dos dois
  apartamentos e parceria empresarial Co-Branding com a MR Construções
  R$ 37.723,77, várias obras diferentes a detalhar depois (registro
  guarda-chuva da parceria, não obra única). Demais entradas
  PJ sem identificação seguem como “obra indireta / a identificar”
  e transferências do sócio como aporte a
  classificar.
- ✅ Documentação da empresa e registros reutilizáveis inventariados em
  Documentos/Contratos: societário/fiscal (acesso restrito a
  dono/financeiro), contratos COOPERPAC e CBH, contratos registrados,
  apresentação/cartão, modelos, currículos inventariados, planilhas de
  orçamento, listas/plantas CBH, biblioteca HID DWG (39 arquivos) e
  referências de BDI/custos/glossários. Os arquivos originais permanecem
  no iCloud Drive; o J4 guarda os metadados, sem inventar validade/status.
- 🟡 Fotos/vídeos de obra sem nome de cliente continuam sem importação,
  por falta de identificação da obra.

## Resumo honesto

O J4 cobre internamente o núcleo de gestão que essas plataformas oferecem
para uma construtora do porte da J4: obras, orçamento com composições e BDI,
cronograma Gantt, RDO, qualidade, compras/cotações, estoque, medições,
financeiro com DRE simplificado e conciliação OFX, CRM, indicadores
empresariais, contratos/aditivos, pós-venda, RH/turnover, metas e
permissões por funcionário. O que continua dependendo de fora está marcado
acima: bases de custo licenciadas (SINAPI/TCPO/PINI), BIM, assinatura digital
jurídica, emissão fiscal, folha/eSocial, Open Finance e captação automática
de leads. Para esses, o J4 já tem o cadastro/importação/status prontos para
receber a integração quando a J4 contratar o serviço.


## Produto SaaS para outras construtoras

- ✅ Projetos separados por `APP_MODE`: `j4` (interno, pago com disco, sem
  landing/cadastro público) e `produto`/ObraClara (serviço próprio, Free sem
  disco por enquanto, sem seed/dados/branding J4).
- ✅ Multi-empresa com isolamento de coleções, usuários, auditoria, dashboard,
  referências entre registros e uploads; novas empresas começam limpas.
- ✅ Landing pública, cadastro com teste, onboarding, convite de funcionário,
  recuperação de senha por token, conta/assinatura, suporte configurável,
  health/versão, Termos e Privacidade.
- ✅ Exportação JSON/CSV, restauração JSON, backup diário/manual com retenção
  e exclusão da empresa pelo dono.
- 🟡 Assinatura com teste/bloqueio suave e ativação manual do operador;
  gateway Pix/cartão, webhooks e cobrança recorrente dependem de provedor.
- 🟡 E-mail transacional depende de webhook/provedor configurado.
- 🟡 Persistência preparada para Render pago com disco; backup externo,
  domínio, revisão jurídica e validação com clientes beta são etapas de
  lançamento, não funcionalidades fingidas no código.
