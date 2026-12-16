# GymEasy — planos prontos, trocar exercício e meta da semana (etapa 2a)

Data: 2026-12-16 · Status: aguardando aprovação · Base: branch `feat/offline-academia`

## Intenção

Começar a treinar sem montar tudo do zero: o app oferece uma divisão pronta (AB, ABC,
ABCD, ABCDE) já preenchida, que a pessoa ajusta à vontade. Para não estagnar, qualquer
exercício pode ser trocado por várias alternativas do mesmo músculo. Para manter o
hábito, o app mostra a **meta da semana** e a **sequência de semanas cumpridas**.
Hoje só o dono usa; família depois. Custo zero; tudo funciona offline.

A etapa 2b (coach de regras: estagnação, deload, evolução — já aprovado) vem depois e
usa as alternativas daqui para sugerir trocas.

## Situação atual

- Catálogo com só 6 exercícios (`shared/src/catalog.ts`), lista única no editor.
- O servidor não valida `exerciseId` contra o catálogo: aumentar o catálogo **não muda
  backend nem banco**.
- A tela Início já mostra "Sessões na semana" e "Próximo treino sugerido".

## Objetivos

1. **Catálogo ampliado:** ~60 exercícios, 5–8 por grupo (Peito, Costas, Pernas,
   Glúteos, Ombros, Bíceps, Tríceps, Abdômen), mantendo os 6 ids atuais (histórico).
   Exercícios do mesmo grupo são alternativas entre si.
2. **Montar plano pronto:** botão na lista de treinos (e chamada na Início quando não há
   treinos). Pergunta "Quantos dias por semana você treina?" (2 a 5) → cria a divisão:
   - 2 = AB (superiores / inferiores)
   - 3 = ABC (peito+ombro+tríceps / costas+bíceps / pernas+glúteos)
   - 4 = ABCD (peito+tríceps / costas+bíceps / pernas+glúteos / ombros+abdômen)
   - 5 = ABCDE (peito / costas / pernas / ombros+abdômen / braços)
     Cada treino com 4–6 exercícios, séries e repetições preenchidas, carga 0 (a pessoa
     põe na primeira sessão). Nomes "Treino A — Peito e tríceps" etc. Mostra uma prévia
     antes de criar. Os treinos existentes **não** são apagados.
3. **Trocar exercício:**
   - No editor: botão "Trocar" em cada exercício abre as alternativas do mesmo grupo;
     a troca é permanente no treino (mantém séries e repetições; carga volta a 0).
   - Na sessão: "Trocar só hoje" (aparelho ocupado, vontade de variar); vale só para a
     sessão registrada, o treino não muda.
   - O seletor do editor passa a agrupar os exercícios por músculo.
4. **Meta da semana e sequência:** cartão na Início:
   "Meta da semana: 2 de 3 treinos" (barra de progresso) e
   "Sequência: 4 semanas cumprindo a meta".
   - Semana de segunda a domingo, horário do aparelho.
   - Conta sessões concluídas na semana.
   - Sequência = semanas seguidas, até a última completa, que bateram a meta; a semana
     atual entra na conta assim que a meta for batida.
   - Meta = dias escolhidos ao montar o plano; editável no próprio cartão.

## Fora do escopo / não-objetivos

Coach (etapa 2b), vídeos ou fotos de exercícios, periodização automática, o app trocar
exercícios sozinho, notificações, plano para várias pessoas.

## Anti-objetivos

- Plano pronto que a pessoa não consegue editar.
- Perder histórico ou progressão de exercícios existentes.
- Incentivo que culpa ("você falhou"): o tom é positivo e neutro.

## Abordagens consideradas

- **A) Gerador por dias/semana + troca por grupo — escolhida.** Adapta-se à rotina,
  dados todos no app, sem backend.
- B) Galeria de planos fixos: mais simples, não se adapta aos dias da pessoa.
- C) App troca exercícios sozinho periodicamente: tira o controle; descartada.

## Decisões minhas (o dono pode corrigir)

- **A meta da semana fica guardada no aparelho** (`gymeasy.weeklyGoal.<userId>`), sem
  mudar o banco. Em outro aparelho, vale o padrão: número de treinos do usuário, entre 2
  e 6. Guardar no servidor seria uma mudança de banco, que fica para depois.
- **Montar um plano não apaga os treinos que já existem**; a pessoa exclui os antigos
  se quiser.
- **Ao trocar um exercício, a carga volta a 0**, porque é outro exercício. A progressão
  de cada exercício continua separada.
- **Conteúdo dos planos e lista de exercícios:** segue o padrão de academia
  (compostos primeiro, 3–4 séries de 8–12 repetições).

## Deixado ao construtor

Lista exata de exercícios e alternativas, conteúdo de cada treino da divisão, layout
fino dos cartões e do seletor, textos.

## Testes

Unitários: gerador de plano (2–5 dias, ids válidos no catálogo, sem repetição dentro do
treino), alternativas (mesmo grupo, exclui o atual), meta e sequência (virada de
semana, semana atual, meta mudada). Tela: montar plano (prévia → criar), trocar no
editor, trocar só hoje na sessão, cartão da meta.

## Riscos

- Catálogo grande no código aumenta um pouco o app (texto; impacto pequeno).
- A meta guardada só no aparelho pode divergir entre aparelhos (aceito por ora).
