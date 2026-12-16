# GymEasy confiável na academia (offline + instalável) — design curto

Data: 2026-12-15 · Status: aguardando aprovação

## Intenção

Hoje só o dono usa o app; família virá depois. Na academia o sinal é ruim, e o app
não pode perder nem travar um treino por falta de internet. Custo: **zero** (só
bibliotecas open source; nada de serviço pago).

## Situação atual (o problema real)

- Toda ação é enviada na hora (`Root.tsx` → `persistAction`). Se o envio falha, o app
  mostra erro e **recarrega do servidor, descartando a mudança** — um treino
  terminado sem sinal é perdido.
- Ao abrir sem internet, o app cai na tela "offline" e não mostra os dados.
- Não há manifest nem service worker: não instala no celular nem abre sem rede.

## Abordagens consideradas

- **A) Instalável + fila de envio persistida** — escolhida. Reaproveita o envio por
  ação que já existe; mudança pequena/média.
- B) Banco local completo com sincronização em segundo plano — robusto para vários
  aparelhos, mas reescreve a estrutura; exagero para um usuário.
- C) Só instalável — não resolve a perda de treino.

## Design

1. **Fila persistida:** cada ação vai para uma fila salva no aparelho (localStorage)
   antes do envio. Enviada em ordem; sai da fila só após sucesso.
2. **Falha de rede (sem conexão / 5xx):** a mudança **fica na tela** e na fila; nova
   tentativa ao voltar a conexão (`online`), ao abrir o app e a cada ~30 s.
3. **Recusa do servidor (4xx de validação):** remove o item da fila e avisa
   ("Não foi possível salvar X") — não tenta para sempre.
4. **Sessão expirada (401):** mantém a fila e pede login; depois do login, envia.
5. **Abrir sem internet:** guarda um retrato local dos dados após cada carga bem
   sucedida; sem rede, abre com esse retrato + fila aplicada.
6. **Indicador:** discreto, "N alterações aguardando envio" / "Sem conexão".
7. **Instalável:** manifest + service worker via `vite-plugin-pwa` (MIT, gratuito),
   com ícones e cache dos arquivos do app.
8. **Reenvio seguro, sem mexer no servidor:** treino e decisão de carga já são
   "salvar ou atualizar"; sessão e medida repetidas recebem 409 e exclusão repetida
   recebe 404 — o app trata esses casos como "já salvo". Um 404 em outra ação
   (ex.: sessão de um treino já excluído) é recusa: descarta e avisa.

## Fora do escopo

Vários aparelhos editando ao mesmo tempo (vale a última alteração), conflitos,
notificações push, coach, segurança para família.

## Testes

Unitários da fila (ordem, retry, 4xx, 401, persistência); teste de UI do indicador;
teste da API reenviando o mesmo treino; teste manual no celular em modo avião.

## Riscos

- localStorage é limitado (~5 MB); suficiente para a fila e o retrato de um usuário.
- Cache do service worker pode servir versão antiga após deploy: usar atualização
  automática do plugin.
- Há mudanças não commitadas em `package.json`, `package-lock.json` e `.gitignore`
  no repositório: não serão tocadas sem combinar.
