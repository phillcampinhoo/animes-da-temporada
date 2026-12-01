# Scripts

## mal_temporada.py

Busca uma temporada na API oficial do MyAnimeList (v2) e gera o bloco no formato
do objeto `SEASONS` do `index.html`, pronto para colar.

```bash
export MAL_CLIENT_ID="seu_client_id"   # myanimelist.net > Preferences > API
python3 scripts/mal_temporada.py 2027 jan --novos > jan-2027.js
```

Opções: `--min 20000` (mínimo de membros no MAL, padrão 10000), `--tipos tv,ona`,
`--novos` (marca `n:1` em quem não tem prequel), `--json` (dados crus).

Depois de colar, preencha à mão o que o MAL não tem:
- `s`: sinopse em português (a em inglês vem num comentário acima de cada anime)
- `w`: onde assistir no Brasil (`cr`, `nf`, `pv`, `dp`) e `dub:1` se tiver dublagem
- `t`: título em português, quando houver

O Client ID fica só na sua máquina — nunca no site nem no repositório.
