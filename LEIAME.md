# Ferro

App pessoal de controle de peso para iPhone. A seção de treino existe, mas vem desligada (Ajustes, Início). É um PWA: instala pela Tela de Início, abre em tela cheia e funciona sem internet. Os dados ficam só no aparelho.

## Pastas

- `core/`: cálculos em Rust (médias, ritmo, previsão da meta, 1RM, volume semanal, anilhas), com testes.
- `app/`: código-fonte da interface, em HTML, CSS e JavaScript.
- `dist/`: versão compactada, a que vai para o ar. É refeita a cada build; não edite.
- `tools/`: servidor local, ícones, redução da fonte e o modelo do service worker.

## Desenvolver

- `npm install` uma vez, para ter o compactador (esbuild).
- `node tools/serve.mjs` abre o código-fonte em http://localhost:4173.
- `node build.mjs` testa e compila o Rust e monta `dist/`. Com `--web`, pula o Rust.
- `node tools/serve.mjs 4173 dist` mostra a versão final. Com `?sw=1` no endereço, liga o modo offline também no computador.

## Instalar no iPhone

1. Publique a pasta `dist/` em qualquer hospedagem com HTTPS.
2. Com iOS 17.5 ou mais novo, abra o endereço no Safari, toque em Compartilhar e em Adicionar à Tela de Início.
3. Só então comece a registrar: o Safari e o app instalado guardam dados separados.

## Trazer o histórico antigo

Em Ajustes, Importar:

- **app_peso.py**: escolha o `historico_peso.csv`.
- **Peso.html**: abra a página onde você usava, rode `copy(localStorage.weightData)` no console e cole.
