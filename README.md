# Turno na Esteira — Linha Frigorífica e NR-36

**[Jogar agora no GitHub Pages](https://pedrocintra67.github.io/Trabalho_NovosModelos/)**

Abra o jogo no navegador e clique em **Iniciar turno**. Essa é a forma mais simples de jogar, sem instalar nada.

Turno na Esteira é um jogo educativo 2D em primeira pessoa sobre o trabalho em uma linha de produção frigorífica. Você prepara pedidos enquanto lida com a fadiga e o risco de acidentes.

## Fases do turno

1. **Inspeção.** Observe as peças inteiras na esteira e clique nas manchadas ou danificadas para descartá-las. As aprovadas seguem para o corte.
2. **Corte.** Arraste o ponteiro sobre as linhas pontilhadas e faça os cortes do pedido sorteado, como desossa de frango, filé de peito ou corte para assar.
3. **Embalagem.** Escolha a embalagem indicada, arraste os cortes para a balança até atingir a faixa de peso do pedido e sele o pacote para entrega.

Durante o turno, pressione `P` para fazer uma pausa e reduzir a fadiga. O relógio continua correndo. No fim, o relatório mostra a produção, as perdas, os acidentes e a remuneração líquida simulada.

## Jogar localmente

Com o Python 3 instalado e o repositório clonado ou baixado, abra o terminal na pasta que contém o `index.html` e execute:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Abra [http://127.0.0.1:8000/](http://127.0.0.1:8000/) no navegador. Para parar o servidor, pressione `Ctrl+C` no terminal.

Para rodar os testes automatizados do motor, execute `node --test`.
