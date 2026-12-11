# Sistema J4 + ObraClara — projetos separados

Mesmo código, **dois projetos/serviços separados** por `APP_MODE`:

| Projeto | `APP_MODE` | Serviço Render | Raiz `/` | Dados |
|---|---|---|---|---|
| **Sistema J4** (uso interno) | `j4` (padrão) | `sistema-j4`, Starter pago + disco (`render.yaml`) | Só o sistema J4 (login/primeiro acesso) | Empresa interna J4 + seeds/dados reais |
| **ObraClara** (produto) | `produto` | `obraclara`, Free sem disco por enquanto (`render.obraclara.free.yaml`) | Landing de venda | Multi-empresa limpo, sem seed/dados/branding J4 |

No modo `j4` não há landing, cadastro público de outra construtora nem links
de produto (`/landing`, `/termos`, `/privacidade` e
`POST /api/empresas/cadastro` respondem 404). No modo `produto` não há setup
da J4, a empresa interna J4 é removida do banco carregado e o logo J4 não é
servido. Cada funcionário tem login próprio; o dono configura cargo,
permissões por módulo e obras de cada um.

## O que já funciona

- **Multi-empresa:** cadastro público de nova construtora com dono, teste de
  14 dias, primeira obra e funcionário opcionais. Dados, usuários, auditoria e
  uploads são isolados por empresa no servidor; seeds/dados da J4 não vazam
  para novas empresas.
- **Onboarding e convites:** checklist inicial, convite de funcionário por link
  de 7 dias e redefinição de senha por token de 1 hora. O envio automático do
  e-mail depende de `EMAIL_WEBHOOK_URL`; sem provedor, o dono gera e compartilha
  o link de nova senha pela tela de acessos.
- **Conta/assinatura:** plano mensal configurável (padrão R$ 299), teste,
  bloqueio suave após vencimento (leitura/exportação continuam), intenção de
  assinatura e ativação manual pelo operador via `ADMIN_TOKEN`. Gateway
  Pix/cartão ainda não está integrado e nenhum cartão é coletado no sistema.
- **Dados da empresa:** exportação JSON/CSV, restauração da exportação JSON,
  backup operacional diário/manual em `DATA_DIR/backups` com retenção e
  exclusão da empresa pelo dono com nome exato + senha.
- **Suporte/status:** canal configurável por `SUPPORT_EMAIL`/`SUPPORT_URL`,
  tela Conta com versão e `GET /api/health`.
- **Primeiro acesso da J4:** tela de configuração inicial cria a conta do dono
  da empresa interna J4.
- **Carga inicial:** os dados reais do Painel da Construtora interno (obra
  "Perdizes - Manutenção Predial", cliente formal Edifício Spotlight
  Perdizes com Irina como contato/responsável do condomínio Edifício Spotlight, etapa Depósito e a despesa
  "Weverton-Pintor") já vêm cadastrados. A carga roda uma vez por banco: se o
  banco reiniciar (Render free), os dados voltam ao recriar a conta do dono;
  com banco existente, não duplica nem recria o que o dono excluir.
- **Funcionários e acessos:** dono cria logins com cargo (dono, engenheiro,
  empreiteiro/encarregado geral, financeiro, compras, RH, equipe de campo),
  permissões ver/editar por módulo (checkboxes) e obras atribuídas. Pode desativar
  na hora (a sessão cai). Permissões são aplicadas **no servidor**, não só na tela.
  Encarregado/campo só acessam as obras atribuídas a eles.
- **Obras e escopo:** obra com etapas/percentual; o progresso alimenta o painel.
- **Diário da obra (RDO):** encarregado envia foto, andamento por etapa,
  concluído do dia, clima, equipe presente e por função, equipamentos,
  atividades e ocorrências pelo celular. Isso atualiza o dashboard.
- **Compras:** encarregado sobe solicitação/lista de compra; dono/engenheiro/
  compras aprova (quem solicita não aprova a própria).
- **Perto da obra (Suprimentos):** em Compras, mapa do Google Maps pelo
  endereço da obra selecionada (só obras visíveis/atribuídas), com categorias
  rápidas de depósito/loja de material, serralheria, vidraçaria, elétrica,
  hidráulica, locação de equipamentos e mão de obra/pedreiro, busca livre e
  abertura no Google Maps. Obra com vários endereços permite escolher; sem
  endereço, dá para digitar endereço/bairro só para a busca. O mapa localiza
  lojas/serviços; estoque e preço continuam sendo confirmados com a loja.
- **Propostas, clientes, fornecedores.**
- **Cotações:** comparar fornecedores/preços do mesmo item (menor preço
  destacado) e escolher a vencedora; as demais viram recusadas.
- **Estoque de insumos:** quantidade, unidade, estoque mínimo e custo
  unitário opcional, com alerta de estoque baixo no painel e no módulo.
- **Tarefas da equipe:** responsável, obra, prazo, prioridade e status.
- **Medições da obra:** bruto, retenção técnica, impostos e descontos; ao
  aprovar, gera a conta a receber pelo **valor líquido** (uma única vez) e,
  ao marcar paga, sincroniza o lançamento sem duplicar.
- **Documentos da obra:** PDF/foto (até 5 MB) com tipo legal estruturado
  (alvará, ART/RRT, habite-se, memorial, projeto executivo, As Built,
  licença/certificado), número, responsável, validade, status, revisão e
  alerta de vencimento.
- **Orçamento previsto × realizado:** itens por obra/categoria; o realizado
  da categoria é **rateado** entre itens da mesma categoria, sem duplicar
  despesa, e a tela reconcilia orçamento geral da obra × soma dos itens.
- **Interface mobile-first:** visual corporativo sóbrio, sem emojis, com
  ícones SVG de traço fino, modo claro e escuro, busca global e barra inferior
  com Painel, Obras, Financeiro, Diário e Mais conforme as permissões.
  Setores, obras, áreas do Financeiro, lançamentos e editores abrem em abas de
  sessão sem duplicar, com fechamento individual, lista de abas, preservação de
  rolagem e rascunhos e restauração ao reabrir. No notebook, a mesma interface
  se adapta com menu lateral. Saldo e demais valores são apresentados de
  forma neutra.
- **RH:** ficha do funcionário, obra atual e avaliação da equipe (a presença do
  dia vem do diário do encarregado).
- **Escala e diárias (quinzenal):** registro do dia feito pelo dono, não pelo
  funcionário, com data, pessoa, obra, função/serviço, valor da diária e
  transporte; acúmulo por período de 15 dias por pessoa e obra, com dias,
  totais, pago/pendente e próxima data de pagamento. O início do ciclo é
  configurável na ficha e fica a confirmar até o dono definir. Diárias não
  geram conta a pagar automática.
- **Editar tudo no sistema:** praticamente todo registro (lançamento, obra,
  etapa, proposta, cliente, fornecedor, compra, estoque, cotação, tarefa,
  medição, documento, orçamento, composição, CRM, contrato, checklist,
  pendência, pós-venda, RH, presença, meta, conta bancária e diário) tem
  **Editar/Excluir** no cartão/detalhe, abrindo tela própria com Voltar.
  Quem só visualiza não vê os botões e o servidor recusa a edição; excluir
  obra/login continua só do dono.
- **Financeiro:** contas a pagar/receber por obra, à vista ou **parceladas**
  (entrada opcional e cada parcela com valor, vencimento e situação próprios,
  editáveis individualmente; baixa parcial mantém o restante pendente),
  fluxo de caixa calculado dos lançamentos (realizado e previsto) e
  **conciliação com extrato Santander
  Empresas via importação de arquivo OFX** (baixado do internet banking).
  Movimentações casam automaticamente por valor e data próxima; o resto pode ser
  conciliado manualmente. Reimportar o mesmo OFX não duplica.
- **Comercial / CRM:** funil de leads/oportunidades por etapa, origem,
  responsável, follow-up com alerta e conversão em cliente + proposta.
- **Cronograma (Gantt):** etapas/tarefas com datas, dependências, % físico ×
  previsto e alertas de atraso.
- **Qualidade e segurança:** checklists conforme/não conforme; não conformes
  viram pendências (punch list) com responsável e prazo.
- **Composições de custo:** insumos/mão de obra/equipamentos com coeficiente
  × preço; orçamento detalhado com quantidade, BDI e curva ABC; importação
  CSV de composições e itens (preparado para tabelas tipo SINAPI/TCPO que a
  J4 importar — a base licenciada não vem embutida).
- **Financeiro avançado:** lançamentos com **OPEX/CAPEX, fixo/variável e
  recorrente**; **DRE simplificado por competência** (não é DRE contábil
  formal) separando receita, impostos, custo direto, lucro/margem bruta,
  despesas operacionais, CAPEX e resultado/margem líquida; **dinheiro em
  conta hoje** separado de **recebido historicamente** e de **a receber**
  (recebido histórico não é saldo disponível); forecast de 6 meses
  incluindo contas vencidas no primeiro mês; centros de custo e CSV.
- **Ciclo de conversão de caixa:** destaque no painel e detalhe no
  Financeiro/Indicadores com prazo médio de recebimento/pagamento, prazo de
  estoque (quando há custo unitário), capital preso (não é dinheiro em
  conta), buraco projetado de 30/60/90 dias considerando o saldo em conta
  de hoje, quebra por obra/Empresa e alertas. Sem histórico ou sem
  custo de estoque, o sistema marca a estimativa em vez de inventar precisão.
- **Indicadores (BI):** margem bruta/líquida realizada e prevista por obra,
  custo por m², conversão, **break-even mensal, burn rate, runway, ticket
  médio, receita/margem acumuladas por cliente, metas mensais** (receita,
  margem, caixa e obras), atraso, estoque crítico, contas vencidas e CSV.
  Sem classificação/histórico suficiente, mostra “sem base suficiente”.
- **Compras/fornecedores:** data do pedido, entrega prometida e entrega real;
  lead time real, atraso e avaliação do fornecedor por prazo.
- **Contratos:** valor original, vigência, garantia, status de assinatura e
  **aditivos** com impacto em valor/prazo e histórico.
- **Pós-venda/garantia:** chamados de assistência com obra/cliente,
  responsável, prazo/SLA, status e NPS opcional após a entrega.
- **RH ampliado:** presença/faltas, documentos com validade (ASO, NR),
  desligamento/motivo e turnover de 12 meses.
- **Matriz de cobertura:** ver `COBERTURA.md` — o que o J4 cobre das
  plataformas de referência e o que depende de integração externa/base
  licenciada (SINAPI/TCPO, BIM, assinatura digital, fiscal, Open Finance).
- **Registros reais (iCloud/notas/extratos):** propostas do iCloud com
  valores extraídos dos PDFs (Perdizes e Calimerio aprovadas no histórico;
  demais não aprovadas; Piso Piratininga como cotação de fornecedor), notas
  fiscais de Perdizes/Spotlight (R$ 14.601,50 recebidos historicamente;
  impermeabilização concluída com R$ 2.770,00 + R$ 2.745,00; falta a outra
  metade das demais atividades, R$ 5.949,00 + R$ 3.137,50 =
  **R$ 9.086,50 a receber ao concluir**, que não é dinheiro em conta) e
  COOPERPAC (R$ 14.556,00 faturados, recebimento a confirmar), faturamento
  formal histórico de **R$ 29.157,50** no
  Financeiro/Indicadores, receita de obra sem nota confirmada pelo dono
  (Calimerio — reforma geral de dois apartamentos na Rua Doutor Rodrigues
  Alceu, 291 e Rua Inhambu, 666, R$ 36.515,50 recebidos vinculados
  (Calimerio R$ 28.515,50 + Marielle, esposa do Calimerio, R$ 8.000,00); parceria
  empresarial Co-Branding com a MR Construções, várias obras diferentes,
  R$ 37.723,77 recebidos) separada do faturamento
  formal, demais entradas sem identificação como “obra indireta / a
  identificar”, aportes do sócio separados de receita, **saldo em conta
  hoje de R$ 0,00** por ajuste de realidade (saídas históricas não
  detalhadas, sem apagar o histórico nem virar despesa no DRE), única obra
  em andamento Perdizes/Edifício Spotlight (depósito) e Calimerio,
  Co-Branding/MR e COOPERPAC como histórico encerrado, e documentação da
  empresa/planilhas/acervo técnico inventariados em Documentos/Contratos
  (arquivos originais no iCloud; documentos societários/fiscais restritos
  a dono/financeiro).
- **Auditoria:** quem criou/alterou o quê, com data e hora.
- **PWA:** instalável na tela inicial do celular (manifest + service worker).
- **Segurança:** senhas com scrypt+salt, sessão em cookie HttpOnly, limite de
  tentativas de login, fotos validadas por tipo/tamanho (máx. 5 MB).

> **Banco:** nesta versão **não há conexão automática com o Santander** e o sistema
> **nunca pede nem guarda senha do banco**. A conciliação é por arquivo OFX.
> A etapa futura é Open Finance via agregador autorizado (ex.: Pluggy/Belvo),
> com consentimento do dono na tela do próprio Santander Empresas, somente
> leitura de saldo/extrato.

## Rodar localmente (para testar)

Requer Node.js 18 ou mais novo. Não precisa `npm install` (só biblioteca padrão).

```bash
cd sistema-j4
APP_MODE=j4 node server.js        # Sistema J4 interno
# APP_MODE=produto node server.js  # ObraClara (landing + cadastro)
# abra http://localhost:3000
```

Variáveis de ambiente:

| Variável | Padrão | Uso |
|---|---|---|
| `APP_MODE` | `j4` | `j4` = Sistema J4 interno; `produto` = ObraClara. Qualquer outro valor cai em `j4`. |
| `PORT` | `3000` | Porta do servidor (a hospedagem define). |
| `DATA_DIR` | `./data` | Pasta dos dados (`db.json`) e fotos (`uploads/`). Em produção, aponte para o disco persistente. |
| `COOKIE_SECURE` | — | Defina `1` em produção com HTTPS. |
| `PRODUCT_NAME` | `ObraClara` | Nome comercial provisório. |
| `PLAN_PRICE_BRL` | `299` | Preço mensal exibido. |
| `TRIAL_DAYS` | `14` | Dias de teste de novas empresas. |
| `SUPPORT_EMAIL` / `SUPPORT_URL` | — | Canal oficial de suporte. |
| `PUBLIC_URL` | origem da requisição | Base dos links de convite/senha. |
| `ADMIN_TOKEN` | — | Token do operador para ativar assinatura manualmente. Nunca versionar. |
| `EMAIL_WEBHOOK_URL` / `EMAIL_WEBHOOK_TOKEN` / `EMAIL_FROM` | — | Provedor/webhook de e-mail transacional. |
| `BACKUP_RETENTION` | `14` | Quantidade de backups JSON mantidos em `DATA_DIR/backups`. |
| `PASSWORD_RESET_DEV_RETURN` | — | Só para teste local; nunca ativar em produção. |

## Testes

```bash
APP_MODE=j4 PORT=34567 DATA_DIR=/tmp/j4-test ADMIN_TOKEN=admin-teste PASSWORD_RESET_DEV_RETURN=1 node server.js &
BASE=http://localhost:34567 DATA_DIR=/tmp/j4-test ADMIN_TOKEN=admin-teste node tests/smoke.mjs
```

O roteiro cobre: setup do dono, criação de encarregado, login dele, obra/etapa,
diário com foto, solicitação e aprovação de compra, lançamento financeiro,
importação OFX com conciliação, acesso negado sem permissão, desativação e os
novos setores (estoque/alerta, cotações, tarefas, medições, documentos,
orçamento previsto × realizado, gráficos do painel e a expansão master:
composições/BDI/curva ABC/CSV, cronograma Gantt, RDO, checklists/pendências,
DRE simplificado/classificação/saldo/forecast, CRM, indicadores empresariais,
contratos/aditivos, pós-venda, RH/turnover, metas e registros reais
(valores do iCloud, notas/faturamento formal, COOPERPAC, documentos da
empresa, migração de banco anterior zerado e correção dos Pix
Calimerio/MR, Marielle vinculada ao Calimerio, Irina/Spotlight, realidade
financeira com saldo zerado e conta do Spotlight de R$ 9.086,50 a receber
ao concluir), com 403 nos módulos sem permissão) — ver total ao final da
suíte.

## Publicar para os funcionários (link compartilhável)

O sistema precisa de uma hospedagem com **disco persistente** (os dados e as
fotos ficam em `DATA_DIR`). Opções comuns:

- **VPS** (ex.: Hetzner, DigitalOcean, Contabo): instale Node.js, copie a pasta,
  rode com um gerenciador de processo (systemd ou pm2) atrás de um proxy HTTPS
  (Caddy ou Nginx + Let's Encrypt). Maior controle, custo fixo baixo.
- **Render / Railway / Fly.io**: deploy do repositório com volume/disco
  persistente montado e `DATA_DIR` apontando para ele. Confira se o plano tem
  disco persistente — sem isso, os dados somem a cada reinício.
- Evite hospedagem só de arquivos estáticos ou serverless sem volume: não serve,
  porque login, dados e uploads precisam persistir.

Checklist de produção:

1. Conta de hospedagem **no nome da empresa/dono** e domínio próprio
   (ex.: `sistema.j4...`) apontando para ela.
2. **HTTPS obrigatório** (certificado Let's Encrypt) e `COOKIE_SECURE=1`.
3. `DATA_DIR` em disco persistente.
4. **Backup** regular de `DATA_DIR` inteiro (`db.json` + `uploads/`), de
   preferência automático e fora do servidor. Testar a restauração.
5. Criar a conta do dono no primeiro acesso, depois os logins dos funcionários
   e mandar o link + e-mail + senha inicial para cada um (eles trocam depois
   pedindo ao dono, ou o dono redefine em “Funcionários e acessos”).

## Limitações honestas desta versão

- J4: `render.yaml` é Starter pago com disco persistente. ObraClara:
  `render.obraclara.free.yaml` é Free **sem disco** por enquanto — dados
  efêmeros, só para desenvolver/validar; vender exige plano pago com disco.
  Backup dentro do mesmo disco não substitui cópia externa.
- Dados em arquivo JSON multi-empresa: adequado para beta/pequenas
  construtoras; escala maior pede PostgreSQL e armazenamento de objetos.
- Recuperação de senha por link está pronta, mas o envio automático depende de
  provedor de e-mail transacional configurado.
- Cobrança recorrente depende de gateway Pix/cartão; hoje há teste, bloqueio
  suave, intenção de assinatura e ativação manual do operador.
- Termos/Privacidade são minuta operacional e exigem revisão jurídica e
  preenchimento dos dados da empresa vendedora antes da venda.
- Sem notificações push; o painel atualiza ao abrir/atualizar a página.
- Santander automático (Open Finance) é etapa futura, como explicado acima.
