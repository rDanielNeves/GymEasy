# Equilíbrio do treino: treino longo, bonecos ideal/real e retrospectiva do mês

## Por quê

O Daniel quer ver de relance se a semana de treino está equilibrada e saber o que mudar, sem
personal. Hoje o app não mostra isso: o Treino A — Peito tem 8 exercícios e 29 séries (~65 min)
e treina peito, ombro e tríceps; ombro e tríceps se repetem nos treinos D e E. Nada avisa.

Três partes, construídas nesta ordem:

1. **Treino longo**: cada treino mostra exercícios, séries e minutos estimados; acima do limite,
   um aviso com uma dica concreta de como dividir.
2. **Dois bonecos na Início**: o **ideal** (o que o plano prevê na semana) e o **real** (o que foi
   feito e confirmado na semana). Cores e % por grupo muscular, e o botão "Mude seu treino se
   precisar".
3. **Retrospectiva do mês**: no início do mês, o resumo do mês anterior (mais treinado, menos
   treinado, o que melhorar). As antigas ficam no Histórico.

## Metas, não-metas, antimetas

- Metas: entender a semana em 5 segundos; dicas concretas com os exercícios do próprio usuário.
- Não-metas: prescrição médica ou de personal; IA paga; mudanças no banco ou no servidor.
- Antimetas: um boneco bonito que não dá para ler no celular; cores sem texto (inacessível);
  dicas genéricas ("treine mais"); recomendações que contradizem o coach existente.

## Restrições

- Custo zero: regras fixas no aparelho, como o coach (frontend/src/state/coach.ts).
- Funciona offline: só usa o estado local (treinos, sessões e a meta da semana).
- Sem dependências novas; o boneco é um SVG próprio.
- Tela pensada para 390px de largura (redesign mobile-first).

## Abordagens consideradas

- **Escolhida: tudo calculado no aparelho a partir dos treinos e sessões já guardados.** Zero
  migração, funciona offline, retrospectivas recalculáveis a qualquer momento.
- Guardar as retrospectivas no servidor: precisaria de migração e de mais código, sem ganho, já que
  tudo é recalculável a partir das sessões.
- Imagem pronta de anatomia: licença e peso, e é difícil pintar cada grupo. Descartada.

## Regras comuns

- **Grupos**: os 8 de `MUSCLE_GROUPS` (Peito, Costas, Pernas, Glúteos, Ombros, Bíceps, Tríceps,
  Abdômen). Cada exercício conta para o grupo dele no catálogo (`muscleGroup`).
- **Régua semanal** (a mesma nos dois bonecos): meta de **10 séries por grupo na semana**, com a
  faixa recomendada de 10 a 20. `% = séries ÷ 10`, arredondado.
  - 0 séries: cinza "sem treino"
  - de 1 a 4: vermelho "muito pouco"
  - de 5 a 9: amarelo "abaixo"
  - de 10 a 20: verde "na faixa"
  - mais de 20: laranja "demais"
- **Semana**: de segunda 00:00 a domingo 23:59, no horário do aparelho (a mesma de
  `state/weekly.ts`).
- Cor nunca sozinha: cada grupo tem também o texto (número, % e rótulo).

## Parte 1 — Treino longo

- **Estimativa**: `minutos = séries × (40 s de execução + 90 s de descanso) ÷ 60`, arredondado
  para 5 min. Os 90 s são o padrão do cronômetro de descanso.
- **Onde aparece**: no cartão de cada treino em Treinos ("8 exercícios · 29 séries · ~65 min") e
  no editor, ao vivo enquanto se monta o treino.
- **Aviso**: quando a estimativa passa de 60 min. Uma dica só, a primeira regra que se aplicar:
  1. O treino tem grupos que também estão em outro treino: "Ombros e Tríceps já estão nos treinos
     D e E. Sem eles, este treino cai para 12 séries, ~25 min."
  2. O treino tem 2 grupos ou mais: "Divida em dois: Peito num dia, Ombros e Tríceps em outro."
  3. Se 3 séries por exercício encurtar o treino: "Reduza para 3 séries por exercício: fica com N
     séries, ~M min."
  4. Caso contrário: "Tire N exercícios para ficar em ~M min." (revisão final: a regra 3 sozinha
     podia sugerir algo que não encurtava nada)
- É só um aviso; nada é mudado automaticamente.

## Parte 2 — Bonecos ideal e real (Início)

- **Ideal**: soma as séries planejadas de todos os treinos, por grupo, vezes
  `meta da semana ÷ número de treinos` (rodízio). Com 5 treinos e meta 5, cada treino conta uma
  vez. Sem treinos, mostra "Monte um treino para ver o ideal".
- **Real**: soma as séries registradas (com repetições > 0) nas sessões da semana atual. Zera na
  segunda-feira.
- **Tela**: um cartão "Seu corpo na semana" com **dois botões lado a lado, Real e Ideal** (o selecionado fica destacado; pedido do Daniel) (na largura de um
  celular, dois pares frente/costas lado a lado ficariam pequenos demais). Ele abre no Real; se
  ainda não houver sessão na semana, abre no Ideal.
  - Boneco de frente e de costas lado a lado (SVG próprio). Frente: Ombros, Peito, Bíceps,
    Abdômen, Pernas. Costas: Costas, Tríceps, Glúteos, Pernas.
  - Abaixo, a lista dos 8 grupos, do mais atrasado para o mais adiantado: "Ombros · 21 séries ·
    210% · demais". No Real, também "de 21 planejadas".
  - Tocar num grupo no boneco destaca a linha dele na lista.
  - Uma frase-resumo sobre o grupo mais fora da faixa e, embaixo, o botão **"Mude seu treino se
    precisar"**, que leva à tela Treinos.
- O cartão substitui o atual "volume por grupo" da Início, que fica redundante.

## Parte 3 — Retrospectiva do mês

- Calculada para cada mês do calendário que tenha pelo menos uma sessão.
- **Conteúdo**:
  - Treinos feitos ÷ esperados, sendo esperados = `meta da semana × dias do mês ÷ 7`, arredondado.
  - Para cada grupo, o real do mês ÷ o ideal do mês (ideal semanal × dias ÷ 7), em %.
  - Os 2 grupos mais acima e os 2 mais abaixo do plano.
  - Uma dica, a primeira regra que se aplicar:
    1. Menos de 70% dos treinos esperados: falar de frequência.
    2. Um grupo abaixo de 70% do plano: priorizá-lo, citando um exercício dele no plano.
    3. Um grupo acima de 130% do plano: aliviar.
    4. Caso contrário: elogio, com o melhor grupo.
- **Onde**: na Início, do dia 1 ao dia 7, um cartão "Seu mês de <mês>" com um botão para dispensar
  (guardado neste aparelho, como a dispensa do coach). No Histórico, uma seção "Retrospectivas"
  com todos os meses anteriores, do mais recente para o mais antigo.
- **Limitação aceita**: o ideal usa o plano e a meta de hoje, porque o histórico do plano não é
  guardado. Se o plano mudar no meio do mês, a comparação é aproximada.

## Decisões do construtor (chamadas minhas, marcadas como tal)

- Os botões Real e Ideal, um boneco por vez, no lugar de quatro silhuetas lado a lado, por legibilidade em 390px (aprovado).
- O cartão novo substitui o de volume por grupo.
- Cálculos em funções puras e testadas: `frontend/src/state/workload.ts` (treino longo),
  `bodymap.ts` (bonecos) e `retrospective.ts`; telas finas por cima.
- O desenho exato do SVG e as cores (dentro da paleta atual) ficam a cargo do construtor.
