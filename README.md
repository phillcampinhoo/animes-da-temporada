# Anime Season

Os animes de cada temporada, com sinopse em português, próximo episódio em horário de Brasília e onde assistir no Brasil.

Site: https://animeseason.com.br

## Arquivos

- `index.html` — estrutura da página
- `css/style.css` — visual
- `js/app.js` — filtros, Minha lista, painel de detalhes
- `js/anilist.js` — episódios, horários e notas ao vivo do AniList
- `js/data.js` — as temporadas (títulos, sinopses e streamings)

## Adicionar uma temporada

Em `js/data.js`, crie uma chave nova no fim (ex.: `"jan-2027"`) no mesmo formato das outras. A mais recente é a que abre primeiro.

## Rodar no computador

Os módulos JavaScript não abrem com duplo clique. Na pasta do projeto:

```
python3 -m http.server
```

e abra http://localhost:8000.
