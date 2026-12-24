# Regras do projeto

## O seletor de tema não tem cor

`<VenixThemeSwitcher>` (`src/runtime/components/VenixThemeSwitcher.vue`) é por onde o visitante sai de um tema difícil de ler. Ele precisa ser o mais visível possível, quaisquer que sejam as cores do projeto.

- Só preto, branco e cinzas. Nunca cores do tema: nada de `--color-*`, `--jade-*` (tokens e escopo `bold`), `--v-theme-*` nem cor herdada da página, nem em temas com tokens.
- A única coisa que ele segue é o modo claro/escuro em vigor.
- Texto com contraste AA (4.5:1) nos dois modos; os contornos e as chaves com pelo menos 3:1, menos o contorno do botão que abre o menu, que é suave para não se destacar no site (pedido do usuário; o ícone garante o contraste) e volta a 3:1 quando o sistema pede mais contraste (`prefers-contrast: more`). Cinzas suaves, não preto puro sobre branco: isso parece o modo de alto contraste do sistema (AAA foi testado e ficou pesado demais).
- Sem texto desbotado por `opacity`.
- Uma mudança de tema, tokens ou superfícies na biblioteca **não** se aplica ao seletor. Não o inclua em migrações de cores.
- Só há três exceções, pedidas pelo usuário:
  - a prop `buttonColors` deixa quem usa o módulo escolher as cores do botão que abre o menu (sem ela o botão é neutro);
  - no menu, o nome e o ícone de cada tema usam a cor `primary` dele, ajustada até ficar em AA com folga, 5.5:1 também sobre o item selecionado (`src/shared/utils/switcher-color.ts`). Ícones sem fundo próprio, menos nos botões dos temas sazonais (a fileira da tela principal), que têm um fundo bem fraco dessa cor; os outros fundos, os contornos, a seleção e o resto continuam neutros;
  - no editor de cores aberto pelo lápis, um menu lateral à direita (`ThemeLabPanel.vue`, `color.lab`), só os campos de cor mostram as cores em edição. O resto do painel segue as regras acima, com as mesmas variáveis `--venix-switcher-*`.

`test/unit/switcher-neutral.test.ts` verifica essas regras. Se ele falhar, corrija o estilo; só mude o teste ou a regra se o usuário pedir.

## Antes de qualquer lançamento, nada pode ficar pendente

Publicar no npm não tem volta. Antes de criar a versão, a tag ou o push de um lançamento, mesmo que o usuário já tenha autorizado:

1. Rode `git fetch`, `git status` e `git stash list`, e veja se há commits que não estão na `master` ou no GitHub.
2. Se houver **qualquer** mudança sem commit, arquivo novo, stash ou commit fora da `master`, **pare e avise o usuário**: diga o que é, de qual sessão veio (se der para saber) e pergunte se entra na versão. Só continue depois da resposta dele.
3. Nunca lance deixando algo de fora por conta própria, nem avise só depois. O fato de a mudança ser de outra sessão, ou de não ter ordem de commit, é motivo para perguntar, não para seguir.

A regra existe porque a 1.9.0 (2026-12-24) saiu sem duas correções que estavam na pasta sem commit, e foi preciso lançar a 1.9.1.
