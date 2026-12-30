# Portfólio de Douglas Mota

Site estático em HTML, CSS e JavaScript, com uma maquete 3D em Three.js. Publicado em https://douglasslmota.github.io

## Pastas

| Caminho | Conteúdo |
| --- | --- |
| `index.html` | Textos e estrutura da página |
| `css/estilo.css` | Cores, tipografia e layout. As cores dos dois temas ficam no topo |
| `js/site.js` | Tema, projetos, controles da maquete, galerias e botão de copiar e-mail |
| `fonte/rede.js` | Código da maquete 3D e da simulação. É o arquivo para editar |
| `js/rede.js` | Maquete empacotada, gerada a partir de `fonte/rede.js` |
| `js/visitas.js` | Contador de visitantes e origem |
| `img/`, `fonts/` | Imagens e fontes Big Shoulders e Hanken Grotesk (licença OFL) |

## Ver no computador

Abra `index.html` no navegador. O contador só soma visitas no endereço publicado.

## Mudar a maquete 3D

Edite `fonte/rede.js` e gere o pacote de novo:

```
npm i three@0.188.0 esbuild
npx esbuild fonte/rede.js --bundle --minify --format=iife --global-name=Rede --outfile=js/rede.js
```

Não envie `node_modules` nem `package*.json`. Sem WebGL, o site mostra `img/rede-claro.webp` ou `img/rede-escuro.webp`.

## Contador

- Cada navegador conta uma vez.
- Para não contar as suas visitas, abra uma vez https://douglasslmota.github.io/?dono=1 em cada navegador seu.
- Usa dois serviços gratuitos de terceiros: `abacus.jasoncameron.dev` (totais) e `ipwho.is` (estado ou país). Se algum sair do ar, o restante do site continua funcionando.
- A seção de visitantes só aparece com 50 ou mais. Para ver antes, abra https://douglasslmota.github.io/?contador=1. O mínimo fica em `MINIMO`, no arquivo `js/visitas.js`.
- Os totais são públicos e podem ser inflados por alguém mal-intencionado. Não use como métrica oficial.
