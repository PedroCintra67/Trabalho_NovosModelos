# Turno na Esteira — Linha Frigorífica & NR-36

Serious game 2D em primeira pessoa sobre uma linha de produção frigorífica e a Norma Regulamentadora NR-36. O jogador fecha pedidos passando sequencialmente por 3 estações conectadas pela barra de **Fadiga / NR-36** e pelo **Relatório de Turno**.

## As 3 Estações do Turno

1. **Fase 1 — Inspeção:** Peças inteiras passam rápido na esteira; clique para descartar as defeituosas/manchadas antes que saiam da tela. Erros geram perda, desconto e aumentam a fadiga. Peças saudáveis seguem aprovadas para o corte.
2. **Fase 2 — Corte por Arrasto:** Peças aprovadas vão para a tábua; o jogador executa cortes por arrasto seguindo linhas pontilhadas dinâmicas conforme o pedido sorteado (*Desossa de Frango*, *Filé de Peito* ou *Corte para Assar*).
3. **Fase 3 — Embalagem com Pesagem:** O jogador seleciona a embalagem compatível (*Bandeja Selada*, *Saco a Vácuo* ou *Caixa Térmica*) e arrasta os cortes para a balança até atingir a faixa verde de peso do pedido, selando o pacote para entrega.

## Fadiga, Pausa NR-36 e Relatório Final

- **Impacto progressivo da Fadiga:** gera tremor na faca durante o corte por arrasto, aumenta o risco de acidente (com curativo obrigatório e desconto) e faz o visor da balança oscilar na pesagem.
- **Pausa NR-36 (`P`):** reduz a fadiga estrategicamente, mas o relógio do turno continua correndo.
- **Relatório de Turno:** exibe produção (pedidos entregues, descartes, cortes perfeitos), perdas, acidentes, pausas NR-36 e remuneração líquida simulada.

## Jogar localmente

Na raiz do projeto, execute `python -m http.server 8000 --bind 127.0.0.1` e abra `http://127.0.0.1:8000/` no navegador. O jogo usa módulos JavaScript nativos sem dependências externas.

## Verificar

Execute `node --test` para rodar a suíte automatizada do motor em `tests/engine.test.mjs`.
