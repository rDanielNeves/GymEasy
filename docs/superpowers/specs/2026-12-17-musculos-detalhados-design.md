# Músculos detalhados — design

## Intenção

O boneco da Início passa de 8 regiões (os grupos) para um boneco anatômico, no estilo da estátua
que o usuário mostrou, com 36 músculos de frente e de costas. Dois objetivos, nas palavras do
usuário: ver "várias possibilidades de treinos" e ser **educativo**: tocar num músculo mostra o
nome dele. O visual foi aprovado no esboço (braços afastados do corpo, 12°).

## Metas

- Boneco com 36 músculos (lista abaixo), cada um pintado pelo nível de séries da semana, no Real e
  no Ideal, com a mesma régua de hoje (meta 10, faixa 10–20 séries).
- Tocar num músculo (no boneco ou na lista de nomes) mostra: nome, o que ele faz, séries e % da
  semana com o nível, e exercícios do catálogo que o treinam.
- Cada exercício do catálogo diz quais músculos trabalha: **principais** (contam 1 série) e
  **secundários** (contam ½ série).
- Exercícios novos no catálogo para músculos que hoje não têm nenhum.

## Fora do escopo

- Banco de dados e API: nada muda. Os 8 grupos continuam organizando os treinos, o editor, a
  lista de grupos do card, o resumo e a retrospectiva.
- Ilustração médica precisa: o desenho é estilizado.
- Meta por músculo diferente de 10–20 (ver Decisões).

## Os 36 músculos

Pescoço e ombro: esternocleidomastoideo; trapézio (parte de cima, do meio, de baixo); deltoide
anterior, lateral, posterior; infraespinhal; redondo maior.
Tronco: peitoral maior (parte de cima; do meio e de baixo); serrátil anterior; latíssimo do dorso
(dorsal); eretores da espinha (lombar); reto abdominal; oblíquo externo.
Braço: bíceps braquial; braquial; tríceps (cabeça longa, cabeça lateral); braquiorradial; flexores
do antebraço; extensores do antebraço.
Quadril e perna: glúteo médio; glúteo máximo; tensor da fáscia lata; sartório; adutores; reto
femoral; vasto lateral; vasto medial; bíceps femoral; semitendinoso; tibial anterior;
gastrocnêmio; sóleo.

Nome e função de cada um vêm do esboço aprovado
(https://claude.ai/artifact/16ph9kMtcWJ4GMMWc5Zah4).

## Exercícios novos (9)

| Exercício                | Grupo   | Principais                              |
| ------------------------ | ------- | --------------------------------------- |
| Panturrilha sentada      | Pernas  | sóleo                                   |
| Panturrilha no leg press | Pernas  | gastrocnêmio                            |
| Cadeira adutora          | Pernas  | adutores                                |
| Agachamento sumô         | Pernas  | adutores, glúteo máximo, quadríceps     |
| Hiperextensão lombar     | Costas  | lombar                                  |
| Rosca de punho           | Bíceps  | flexores do antebraço                   |
| Rosca inversa            | Bíceps  | braquiorradial, extensores do antebraço |
| Rotação externa na polia | Ombros  | infraespinhal                           |
| Prancha lateral          | Abdômen | oblíquo                                 |

## Decisões

- **Mesma régua para todo músculo (10–20).** Simples e coerente com os grupos. Custo: músculos
  pequenos, como infraespinhal e tibial, quase sempre aparecem cinza ("sem treino") ou vermelhos.
  Cinza é neutro; o painel explica o que treina o músculo. Revisável depois.
- **Esternocleidomastoideo e tibial anterior** ficam no boneco pelo lado educativo, sem exercício
  próprio no catálogo; o painel diz "Não costuma ter exercício próprio na academia".
- **Contagem:** principal 1, secundário ½, arredondado para o inteiro mais próximo só na exibição
  e no nível (como os grupos hoje). O Ideal usa o mesmo fator meta ÷ número de treinos.
- **Onde ficam os dados:** os músculos e o mapa exercício → músculos ficam em `@gymeasy/shared`,
  num arquivo próprio, sem mudar o tipo `Exercise`. Um teste garante que todo exercício do
  catálogo tem mapa e que todo músculo citado existe.
- **Acessibilidade:** só o lado esquerdo do desenho recebe foco de teclado e nome para leitor de
  tela; o lado espelhado é clicável e escondido do leitor. O painel do músculo é `aria-live`.
  Tocar de novo no mesmo músculo tira a seleção.
- **Lista "Todos os músculos":** fica num bloco recolhível, fechado por padrão, para a Início não
  crescer 36 botões. Chamada da minha parte; no esboço ela estava aberta.

## Card resultante (de cima para baixo)

Título, Real/Ideal, dica, boneco (frente e costas), painel do músculo tocado ("Toque num músculo"
quando nada está selecionado), "Todos os músculos" recolhível, lista dos 8 grupos (como hoje),
frase de resumo, botão "Mude seu treino se precisar".

## Riscos

- Desenho pequeno no celular: músculos como sóleo e braquial são difíceis de tocar; a lista de
  nomes cobre isso.
- O mapa principal/secundário é uma simplificação; erros pontuais são corrigíveis só no shared.
