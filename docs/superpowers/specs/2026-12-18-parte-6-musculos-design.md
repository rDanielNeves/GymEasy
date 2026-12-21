# Parte 6 — do boneco para o treino: design

## Intenção

O boneco mostra quais músculos estão atrás; esta parte faz isso virar ação. Aprovado pelo
usuário em 18/12/2026: faixa por tamanho do músculo, dica do músculo mais atrás no plano e
"Adicionar ao treino" no painel e na dica.

## Faixa por tamanho

Cada músculo tem um tamanho, com meta e máximo de séries por semana:

| Tamanho | Faixa | Músculos                                                                                                                                      |
| ------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Grande  | 10–20 | peitoral (2 partes), dorsal, glúteo máximo, reto femoral, vasto lateral, vasto medial, bíceps femoral, semitendinoso                          |
| Médio   | 6–12  | deltoides (3), trapézio (3), bíceps, tríceps (2), gastrocnêmio, sóleo, reto abdominal, oblíquo, lombar, adutores, glúteo médio, redondo maior |
| Pequeno | 4–8   | infraespinhal, braquial, braquiorradial, flexores, extensores, tensor da fáscia lata, serrátil, sartório, esternocleidomastoideo, tibial      |

Níveis com a mesma lógica dos grupos: sem treino (0), muito pouco (< metade da meta), abaixo
(< meta), na faixa (≤ máximo), demais. O % é sobre a meta. O painel mostra "Faixa deste
músculo: A a B séries". Os 8 grupos seguem com 10–20; a dica do card passa a dizer "Faixa boa:
10 a 20 séries por grupo; cada músculo tem a sua."

## Dica do músculo mais atrás no plano

- Baseada no Ideal (o plano), nos dois modos: a ação é mudar o treino.
- Candidatos: músculos sem nota (com exercício próprio) e abaixo da faixa. Escolhe o de menor %;
  empate na ordem do desenho. Sem plano ou sem candidato: sem dica.
- Exercício sugerido: o primeiro principal do músculo, na ordem do catálogo, que não está em
  nenhum treino; se todos estiverem, o primeiro principal.
- Treino sugerido: entre os treinos que já têm exercício do grupo do exercício sugerido, o de
  menos séries; se nenhum tiver, o de menos séries de todos. Empate: ordem dos treinos.
- Um treino que já tem o exercício só é sugerido se todos tiverem. Nesse caso não há o que
  adicionar, e a dica passa para o próximo músculo mais atrás.
- Texto: "<Músculo> está abaixo no plano: X de Y séries. Experimente <exercício> no <treino>."
  Com X = 0: "<Músculo> não aparece no plano. Experimente <exercício> no <treino>."
- Botão "Adicionar ao <treino>": adiciona na hora.

## Adicionar ao treino (painel)

- Botão "Adicionar ao treino" no painel de músculos com exercício próprio, e com pelo menos um
  treino cadastrado.
- Abre dois campos: Exercício (principais do músculo; padrão como na dica) e Treino (todos;
  padrão como na dica) e o botão "Adicionar".
- Adiciona no fim do treino: 3 séries de 10, carga 0 (o padrão do editor). Salva pela mesma ação
  do editor, então sincroniza igual.
- Confirmação no painel: "Adicionado ao <treino>: 3 séries de 10. Ajuste a carga quando for
  treinar." Se o exercício já está no treino: "<exercício> já está no <treino>." e nada muda.

## Fora do escopo

Banco e API (nada muda); mudar séries ou repetições no próprio painel; desfazer (o editor já
permite tirar o exercício).
