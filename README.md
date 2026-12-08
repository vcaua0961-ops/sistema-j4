# Sistema J4 — Projetos & Construções LTDA

Web app próprio da J4, compartilhável com os funcionários por link (ninguém precisa
baixar o Muse). Cada funcionário tem login próprio; o dono configura cargo,
permissões por módulo e obras de cada um.

## O que já funciona

- **Primeiro acesso:** tela de configuração inicial cria a conta do dono.
- **Carga inicial:** os dados reais do Painel da Construtora interno (obra
  "Perdizes - Manutenção Predial" da cliente Irina, etapa Depósito e a despesa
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
- **Propostas, clientes, fornecedores.**
- **Cotações:** comparar fornecedores/preços do mesmo item (menor preço
  destacado) e escolher a vencedora; as demais viram recusadas.
- **Estoque de insumos:** quantidade, unidade, estoque mínimo e custo
  unitário opcional, com alerta de estoque baixo no painel e no módulo.
- **Tarefas da equipe:** responsável, obra, prazo, prioridade e status.
- **Medições da obra:** valor e % executado; ao aprovar, gera a conta a
  receber no financeiro (uma única vez).
- **Documentos da obra:** envio de PDF/foto (até 5 MB) por obra, com acesso
  restrito às obras atribuídas.
- **Orçamento previsto × realizado:** itens por obra/categoria; o realizado
  soma as despesas do financeiro da mesma obra e categoria.
- **Painel visual:** gráfico de fluxo de caixa dos últimos 6 meses, propostas
  por status, despesas por categoria e por obra, alertas de estoque/tarefas/
  medições e detalhe da obra (etapas/cronograma, diário/fotos, documentos,
  medições, tarefas e financeiro da obra). Logo oficial da J4 na tela de
  entrada e no menu.
- **RH:** ficha do funcionário, obra atual e avaliação da equipe (a presença do
  dia vem do diário do encarregado).
- **Financeiro:** contas a pagar/receber por obra, fluxo de caixa calculado dos
  lançamentos (realizado e previsto) e **conciliação com extrato Santander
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
- **Financeiro avançado:** DRE por período/obra, centros de custo, contas
  bancárias cadastradas, fluxo projetado de 6 meses e exportação CSV.
- **Ciclo de conversão de caixa:** destaque no painel e detalhe no
  Financeiro/Indicadores com prazo médio de recebimento/pagamento, prazo de
  estoque (quando há custo unitário), capital preso, buraco projetado de
  30/60/90 dias, quebra por obra/Empresa e alertas. Sem histórico ou sem
  custo de estoque, o sistema marca a estimativa em vez de inventar precisão.
- **Indicadores (BI):** margem por obra, custo por m², conversão de
  propostas, atraso médio, estoque crítico, contas vencidas e exportação CSV.
- **Contratos:** valor, vigência com alerta de vencimento e status de
  assinatura (a assinatura jurídica é na plataforma externa; aqui fica o
  status).
- **RH ampliado:** presença/faltas, documentos do funcionário com validade
  (ASO, NR) e alerta de vencimento.
- **Matriz de cobertura:** ver `COBERTURA.md` — o que o J4 cobre das
  plataformas de referência e o que depende de integração externa/base
  licenciada (SINAPI/TCPO, BIM, assinatura digital, fiscal, Open Finance).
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
node server.js
# abra http://localhost:3000 e crie a conta do dono
```

Variáveis de ambiente:

| Variável | Padrão | Uso |
|---|---|---|
| `PORT` | `3000` | Porta do servidor (a hospedagem define). |
| `DATA_DIR` | `./data` | Pasta dos dados (`db.json`) e fotos (`uploads/`). Em produção, aponte para o disco persistente. |
| `COOKIE_SECURE` | — | Defina `1` em produção com HTTPS. |

## Testes

```bash
PORT=34567 DATA_DIR=/tmp/j4-test node server.js &
BASE=http://localhost:34567 node tests/smoke.mjs
```

O roteiro cobre: setup do dono, criação de encarregado, login dele, obra/etapa,
diário com foto, solicitação e aprovação de compra, lançamento financeiro,
importação OFX com conciliação, acesso negado sem permissão, desativação e os
novos setores (estoque/alerta, cotações, tarefas, medições, documentos,
orçamento previsto × realizado, gráficos do painel e a expansão master:
composições/BDI/curva ABC/CSV, cronograma Gantt, RDO, checklists/pendências,
DRE/centros de custo/contas/exportações, CRM, indicadores, contratos e RH
ampliado, com 403 nos novos módulos) — 88 testes.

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

- Publicado para teste no Render free (dados efêmeros); uso real pede plano
  pago com disco persistente e, se quiser, domínio próprio.
- Dados em arquivo JSON: ótimo para começar (uma empresa, poucos usuários
  simultâneos); se crescer muito, migrar para PostgreSQL.
- Sem recuperação de senha por e-mail (o dono redefine a senha do funcionário).
- Sem notificações push; o painel atualiza ao abrir/atualizar a página.
- Santander automático (Open Finance) é etapa futura, como explicado acima.
