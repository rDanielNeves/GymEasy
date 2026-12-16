# GymEasy — coach de regras (etapa 2b) — design curto

Data: 2026-12-16 · Status: desenho aprovado na conversa · Base: branch `feat/planos-prontos`

## Intenção

Um "coach" que lê o histórico e diz, em poucas linhas, o que fazer para continuar
evoluindo: avisa estagnação (sugerindo trocas do catálogo), sugere semana leve (deload) e
comemora evolução. Custo zero e offline: regras calculadas no aparelho, **sem IA paga**.

## Abordagens

- **A) Regras no aparelho — escolhida** (aprovada): grátis, offline, previsível.
- B) IA (Claude/GPT) lendo o histórico: paga por uso e não funciona offline; fica como
  etapa futura opcional.

## O que a pessoa vê

Cartão **"Seu coach"** na Início com até 3 observações, cada uma com "Entendi" (some até a
próxima semana, volta se continuar valendo) e "Não mostrar de novo" (some para sempre para
aquele tipo + exercício). Sem dados suficientes: "Registre mais treinos: com 4 sessões de
um exercício o coach começa a comentar."

## Regras (por exercício = mesmo `exerciseId` em qualquer treino)

Desempenho de uma sessão = melhor série por **1RM estimado (Epley)**:
`carga × (1 + reps/30)`; assim sobe com mais carga **ou** mais repetições. Séries com carga
0 não contam.

1. **Estagnação:** pelo menos 4 sessões; as 3 últimas não superam o melhor desempenho
   anterior a elas; última sessão nos últimos 21 dias. Texto: "{exercício} sem evoluir há
   {n} sessões ({carga} kg). Experimente trocar por {alt1} ou {alt2}, ou mudar as
   repetições (ex.: 3×6 com mais carga)." Alternativas = `alternativesFor`, sem as do
   mesmo treino, as 2 primeiras.
2. **Abaixo da meta:** as 2 últimas sessões do exercício não cumprem a meta
   (`isSessionMet`) e a última foi nos últimos 14 dias.
   - Em 2 ou mais exercícios → uma observação geral de **cansaço**: "Duas sessões abaixo
     da meta em {A} e {B}: pode ser cansaço. Considere uma semana leve."
   - Em 1 exercício → "{exercício}: duas sessões abaixo da meta. Reduza para {90% da
     meta, arredondado a 0,5} kg e suba de novo."
3. **Semana leve por tempo:** 7 ou mais semanas seguidas (segunda a domingo) com pelo menos
   1 treino, contando da semana atual (se já teve treino) ou da passada → "{n} semanas
   seguidas de treino. Considere uma semana leve, com cerca de 60% da carga."
4. **Evolução:** melhor desempenho dos últimos 28 dias vs. dos 28 anteriores, ganho ≥ 5% →
   "{exercício}: +{p}% em 4 semanas. Bom ritmo!" (só a maior evolução).

Prioridade (máx. 3): semana leve por tempo → cansaço → estagnações (mais sessões
primeiro) → abaixo da meta por exercício → evolução.

## Fora do escopo

IA, conversa/perguntas livres, notificações, aplicar a troca com um toque (a pessoa usa
"Trocar" no editor), periodização automática.

## Decisões minhas

- Epley como medida de evolução (padrão de academia, junta carga e repetições).
- Dispensas guardadas no aparelho (`gymeasy.coach.<userId>`), como a meta da semana.
- Limites (4 sessões, 21/14 dias, 7 semanas, 5%) são números iniciais; ajustáveis depois.

## Testes

Unitários para cada regra (inclusive limites e datas), prioridade e limite de 3,
dispensas (semana/para sempre, JSON quebrado); tela do cartão.
