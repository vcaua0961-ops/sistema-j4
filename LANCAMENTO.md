# Lançamento e operação — SaaS de gestão para pequenas construtoras

Checklist honesto do que falta para vender assinatura a terceiros.
Estado em 2026-12-08: projetos separados por `APP_MODE`. O **Sistema J4**
(uso interno, `APP_MODE=j4`) fica no serviço pago `sistema-j4` com disco. O
**ObraClara** (produto, `APP_MODE=produto`) é outro serviço (`obraclara`),
Free sem disco por enquanto, com dados efêmeros — ainda **não é um produto
SaaS pronto para cobrar**.

> Regra: só cobrar de cliente externo depois dos itens marcados **[bloqueante]**
> estarem feitos e testados. Vender antes disso é vender risco de perda de
> dados e de vazamento entre empresas.

## 0. Bloqueantes de produto (antes de qualquer venda)

- [x] **Multi-empresa (multi-tenancy) com isolamento real** implementado e testado (coleções, usuários, auditoria, referências e uploads).
  Hoje o sistema foi feito para uma empresa/dono. Para vender a várias
  construtoras é preciso: cadastro de empresa, separação de dados por
  empresa em **todas** as consultas/rotas/arquivos, e testes provando que
  a empresa A nunca enxerga obra, foto, proposta ou financeiro da B
  (inclusive trocando IDs na URL/API).
- [x] **Cadastro público + teste de 14 dias** funcionando:
  rota `/app?cadastro=1` (a landing já aponta para ela), criação da empresa,
  expiração do teste, tela de "teste encerrado" sem apagar dados de imediato.
- [x] **Rotas públicas servidas**: `/` → landing, `/app` → sistema, `/termos` e `/privacidade` → documentos.
  `public/landing.html`, `/termos` → `TERMOS.md`, `/privacidade` →
  `PRIVACIDADE.md` (renderizar como HTML), `/app` → sistema atual.
  Hoje esses arquivos existem, mas o `server.js` ainda não os expõe assim.
- [ ] **[bloqueante] Cobrança recorrente funcionando** (ver seção 4) com
  bloqueio/desbloqueio por inadimplência e período de tolerância definido.
- [x] **Backup/restauração da empresa testados** na suíte; falta cópia externa fora do Render (seção 3).
- [ ] **[bloqueante] Revisão jurídica** de `TERMOS.md`/`PRIVACIDADE.md`,
  preenchendo `[EMPRESA]`, `[CNPJ]`, `[E-MAIL]` (seção 7).
- [ ] Exportação de dados do cliente (CSV/JSON + fotos) e exclusão de conta
  implementadas — prometidas nos Termos/Privacidade.
- [ ] Limites do plano definidos e aplicados (usuários, obras, armazenamento
  de fotos) — ou declarar explicitamente que não há limite no preço vendido.
- [ ] Não prometer na venda: integração bancária automática, NF-e, BIM,
  assinatura jurídica, preço/estoque de lojas no mapa. A landing já é
  honesta nisso; manter o discurso comercial igual.

## 1. Infraestrutura — Render pago com disco

- [ ] Antes de vender, migrar o serviço `obraclara` para plano pago
  (Starter ou superior) com **disco persistente** e `DATA_DIR=/var/data`.
  Hoje ele usa `render.obraclara.free.yaml` (Free, sem disco, dados
  efêmeros). O serviço pago `sistema-j4` é só da J4 interna — não misturar.
- [ ] Confirmar que **todos** os dados (banco/JSON e fotos enviadas) vivem
  dentro de `DATA_DIR` no disco, nada no filesystem efêmero do serviço.
- [ ] Domínio próprio + HTTPS (certificado do Render) e redirecionamento
  do domínio antigo. Nome do produto/domínio ainda provisórios
  ("ObraClara" na landing é configurável).
- [ ] Health check (`healthCheckPath`) e alerta de queda (ex.: monitor
  externo gratuito) com aviso no celular do responsável.
- [ ] Avaliar teto do disco (5 GB) com fotos de obra: monitorar uso,
  comprimir/redimensionar foto no upload e planejar migração para
  armazenamento de objetos (S3/R2) quando passar de poucos clientes.
- [ ] Ambiente de homologação separado (outro serviço Render) para testar
  deploy sem derrubar cliente; nunca testar migração direto em produção.
- [ ] Processo de deploy: branch protegida, testes (`npm test`) antes do
  merge, deploy em horário de baixo uso, plano de rollback (reverter commit).

## 2. Variáveis de ambiente e segredos

Hoje o código usa apenas: `PORT`, `DATA_DIR`, `COOKIE_SECURE` (+ `NODE_VERSION`
no blueprint). Para o SaaS, prever e guardar **só no painel do Render**
(nunca no Git):

- [ ] `DATA_DIR=/var/data` e `COOKIE_SECURE=1` em produção (já no blueprint pago).
- [ ] Segredo de sessão/assinatura de cookie forte e rotacionável
  (se/quando a sessão passar a ser assinada).
- [ ] Chaves do gateway de pagamento (seção 4) — produção e teste separadas.
- [ ] Chave do provedor de e-mail transacional (seção 5) e domínio verificado (SPF/DKIM/DMARC).
- [ ] Credenciais de backup externo (seção 3) com permissão mínima.
- [ ] Lista viva das variáveis documentada (nome e finalidade, sem valores)
  para reconstruir o serviço do zero.
- [ ] Rotacionar qualquer segredo que já tenha circulado em chat/print.

## 3. Backup e restauração

- [ ] Backup automático diário (no mínimo) de todo o `DATA_DIR` para fora
  do Render (ex.: bucket S3/R2/Backblaze) — disco do Render **não** é backup.
- [ ] Retenção definida (ex.: 30 diários + 6 mensais) e criptografia em repouso.
- [ ] **Teste de restauração** em ambiente separado, cronometrado, antes do
  primeiro cliente e depois trimestral. Backup não testado = backup inexistente.
- [ ] Procedimento escrito: quem restaura, em quanto tempo, o que se perde
  (janela entre último backup e incidente) — isso vira compromisso no suporte.
- [ ] Exportação por cliente (seção 0) não substitui backup da operação.

## 4. Pagamento — gateway Pix/cartão (a integrar)

Nada disso existe hoje; é dependência externa com contrato e homologação.

- [ ] Escolher gateway com assinatura recorrente, Pix e cartão
  (ex.: Asaas, Pagar.me, Stripe, Mercado Pago — comparar taxa, prazo de
  repasse, suporte a Pix recorrente/automático e nota fiscal do serviço).
- [ ] Conta PJ do gateway aprovada, dados fiscais e bancários conferidos.
- [ ] Fluxo completo: assinar → pagar → webhook confirma → conta ativa;
  falha de pagamento → aviso → tolerância (ex.: 5–7 dias) → bloqueio de
  escrita (leitura/exportação mantidas) → cancelamento após prazo definido.
- [ ] Webhooks com verificação de assinatura, idempotência e log; nunca
  confiar só no retorno do navegador.
- [ ] Nunca armazenar número de cartão no sistema (checkout do gateway).
- [ ] Emissão da nota fiscal do serviço de assinatura (processo manual ou
  integração) e conciliação mensal gateway × banco × assinantes ativos.
- [ ] Política de reembolso/cancelamento alinhada aos Termos (CDC: 7 dias
  em compra online, quando aplicável — validar com jurídico/contador).
- [ ] Preço final definido (landing usa R$ 299/mês provisório, configurável
  no topo de `public/landing.html`) com margem após taxas e impostos.

## 5. E-mail transacional

- [ ] Provedor dedicado (ex.: Resend, SES, Postmark) com domínio próprio,
  SPF/DKIM/DMARC configurados e testados (não cair em spam).
- [ ] E-mails mínimos: boas-vindas/confirmação, recuperação de senha
  (fluxo por token pronto; envio depende do provedor — **[bloqueante]** operacional),
  convite de funcionário, fim do teste, cobrança/falha de pagamento,
  confirmação de cancelamento/exportação.
- [ ] Remetente e caixa de resposta reais, monitorados; descadastro só para
  e-mail de marketing (transacional não se desinscreve).

## 6. Suporte e operação

- [ ] Canal oficial (e-mail e/ou WhatsApp comercial) com horário e prazo de
  resposta publicados — e cumpríveis por quem opera (hoje, equipe mínima).
- [ ] Base de ajuda curta: primeiros passos, cadastrar obra, convidar
  encarregado, lançar gasto, exportar dados. Vídeo de 2–3 min ajuda mais
  que manual longo para esse público.
- [ ] Rotina de incidentes: como avisar clientes em queda/perda, status,
  pós-mortem simples. Nunca prometer SLA que a infraestrutura não sustenta.
- [ ] Onboarding assistido nos primeiros clientes (ligação de 30 min,
  cadastrar a primeira obra junto) — é o que reduz cancelamento no teste.
- [ ] Registro de solicitações e bugs com prioridade; changelog simples
  para o cliente saber o que mudou.

## 7. LGPD e jurídico

- [ ] Revisão por advogado de `TERMOS.md` e `PRIVACIDADE.md`; preencher
  `[EMPRESA]`, `[CNPJ]`, `[E-MAIL]`, endereço e foro.
- [ ] Definir papéis: a construtora cliente é **controladora** dos dados que
  lança (funcionários, clientes dela); a operadora do SaaS é **operadora**.
  Para dados de cadastro/cobrança do assinante, a operadora é controladora.
- [ ] Encarregado/DPO ou canal de privacidade nomeado (pode ser o próprio
  sócio em empresa pequena, mas precisa existir e responder).
- [ ] Registro das operações de tratamento (art. 37), base legal por
  finalidade e lista de suboperadores (Render, gateway, e-mail, backup, mapa).
- [ ] Processo para direitos do titular: acesso, correção, exportação,
  exclusão — com prazo e responsável.
- [ ] Plano de resposta a incidente de segurança (comunicação à ANPD e aos
  afetados quando exigido).
- [ ] Contratos/termos dos suboperadores arquivados; verificar onde os dados
  ficam hospedados (transferência internacional, se houver).
- [ ] Contador: regime tributário do SaaS, ISS, nota fiscal, CNAE adequado.

## 8. Validação beta (antes de abrir venda)

- [ ] 3–5 construtoras reais (além da empresa de origem) usando por 30–60
  dias com obra de verdade, sem pagar ou pagando simbólico, com termo de beta.
- [ ] Critérios de saída do beta definidos antes: ex. encarregado registra
  diário sem ajuda, dono lança financeiro semanalmente, zero perda de dados,
  suporte responde no prazo prometido.
- [ ] Coletar: onde travam, o que pedem que não existe, quanto pagariam,
  por que cancelariam. Ajustar preço/escopo com base nisso, não em achismo.
- [ ] Testar nos celulares reais da equipe de campo (Android barato, internet
  fraca na obra) — upload de foto é o ponto crítico.
- [ ] Segurança mínima antes do beta externo: senhas com hash forte, limite
  de tentativas de login, cookies seguros, permissões por função testadas,
  dependências atualizadas, teste de isolamento entre empresas (seção 0).

## 9. Métricas

- [ ] Funil: visita na landing → cadastro → teste ativado (primeira obra
  criada) → pagante → renovação. Sem isso não dá para saber onde perde.
- [ ] Receita: MRR, ticket médio, inadimplência, churn mensal e motivo de
  cancelamento registrado.
- [ ] Uso: empresas ativas/semana, diários registrados, fotos enviadas,
  usuários por empresa — uso real prevê renovação melhor que cadastro.
- [ ] Operação: uptime, tempo de resposta do suporte, custo por cliente
  (Render + gateway + e-mail + backup) vs. preço.
- [ ] Privacidade: analytics só com base legal/consentimento conforme o
  caso; não instalar rastreador na landing sem atualizar a Privacidade.

## 10. Riscos conhecidos (assumir por escrito)

| Risco | Impacto | Mitigação |
|---|---|---|
| Multi-empresa novo | Vazamento entre clientes | Manter testes de isolamento a cada rota nova e revisar referências/uploads |
| Plano free do Render apaga dados | Perda total em reinício | Plano pago com disco + backup externo testado |
| Fotos enchem o disco de 5 GB | Sistema para de salvar | Compressão no upload, monitorar, migrar p/ objeto |
| Gateway/e-mail ainda não integrados | Não há como cobrar nem recuperar senha | Integrar e homologar antes da venda (seções 4–5) |
| Suporte de uma pessoa só | Cliente sem resposta cancela | Horário/prazo realistas, base de ajuda, onboarding |
| Prometer o que não existe (banco, NF-e, BIM…) | Cancelamento e reclamação | Landing e discurso honestos; roadmap sem data prometida |
| Preço provisório sem custo apurado | Vender no prejuízo | Apurar custo/cliente no beta antes de fixar preço |
| Dependência de um provedor (Render) | Queda/mudança de preço afeta todos | Backup fora, procedimento de reconstrução documentado |
| Dados pessoais de terceiros lançados pelo cliente | Responsabilidade LGPD compartilhada | Termos claros de controlador/operador + processo de direitos |

## Ordem sugerida

1. Render pago + backup externo/restauração →
2. E-mail transacional → 3. Gateway + cobrança → 4. Jurídico/LGPD →
6. Beta fechado → 7. Ajustar preço e abrir venda.

Enquanto os bloqueantes não estiverem prontos, a landing serve para validar
interesse (lista de espera/contato), **não** para cobrar assinatura.
