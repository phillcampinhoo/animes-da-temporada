#!/usr/bin/env python3
"""
Busca uma temporada na API oficial do MyAnimeList (v2) e gera o bloco
pronto para colar no objeto SEASONS do index.html do Animes da Temporada.

Uso:
    export MAL_CLIENT_ID="seu_client_id"
    python3 mal_temporada.py 2027 jan                 # imprime o bloco
    python3 mal_temporada.py 2027 jan --min 20000     # só animes com 20 mil+ membros
    python3 mal_temporada.py 2027 jan --novos         # marca n:1 (sem prequel) — mais lento
    python3 mal_temporada.py 2027 jan --json > t.json # dados crus em JSON

Temporadas: jan/abr/jul/out (ou inverno/primavera/verao/outono, ou winter/spring/summer/fall).

O que a API NÃO tem e você precisa preencher:
  - s: sinopse em português (a do MAL vem em inglês, num comentário acima de cada anime)
  - w: onde assistir no Brasil (cr, nf, pv, dp)
  - t: título em português, quando houver (o script usa o título em inglês)
  - dub:1, quando tiver dublagem
Só usa a biblioteca padrão do Python.
"""
import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

API = "https://api.myanimelist.net/v2"

SEASON_ALIAS = {
    "jan": "winter", "inverno": "winter", "winter": "winter",
    "abr": "spring", "primavera": "spring", "spring": "spring",
    "jul": "summer", "verao": "summer", "verão": "summer", "summer": "summer",
    "out": "fall", "outono": "fall", "fall": "fall",
}
SEASON_INFO = {  # chave do site, nome, período
    "winter": ("jan", "Janeiro", "janeiro a março"),
    "spring": ("abr", "Abril", "abril a junho"),
    "summer": ("jul", "Julho", "julho a setembro"),
    "fall": ("out", "Outubro", "outubro a dezembro"),
}
SEASON_ORDER = ["winter", "spring", "summer", "fall"]

GENRES_PT = {
    "Action": "Ação", "Adventure": "Aventura", "Comedy": "Comédia", "Drama": "Drama",
    "Fantasy": "Fantasia", "Romance": "Romance", "Sci-Fi": "Ficção científica",
    "Mystery": "Mistério", "Suspense": "Suspense", "Horror": "Terror",
    "Supernatural": "Sobrenatural", "Sports": "Esporte", "Slice of Life": "Slice of life",
    "School": "Escolar", "Historical": "Histórico", "Isekai": "Isekai", "Mecha": "Mecha",
    "Martial Arts": "Artes marciais", "Military": "Guerra", "Psychological": "Psicológico",
    "Gourmet": "Gastronomia", "Idols (Female)": "Idols", "Idols (Male)": "Idols",
    "Mahou Shoujo": "Mahou shoujo", "Shounen": "Shonen", "Seinen": "Seinen",
    "Shoujo": "Shoujo", "Josei": "Josei", "Time Travel": "Viagem no tempo",
    "Super Power": "Superpoderes", "Video Game": "Game", "Strategy Game": "Estratégia",
    "Music": "Música", "Award Winning": None, "Iyashikei": "Iyashikei",
    "Reincarnation": "Reencarnação", "Survival": "Sobrevivência", "Detective": "Detetive",
    "Workplace": "Trabalho", "Team Sports": "Esporte", "Combat Sports": "Artes marciais",
    "Romantic Subtext": None, "Love Polygon": "Romance", "Harem": "Harém",
    "Gore": None, "Ecchi": None, "Avant Garde": "Experimental", "Space": "Espaço",
    "Vampire": "Vampiros", "Mythology": "Mitologia", "Parody": "Paródia",
    "Anthropomorphic": None, "CGDCT": "Slice of life", "Adult Cast": None,
    "Otaku Culture": None, "Visual Arts": "Artes", "Performing Arts": "Artes",
    "Educational": None, "Racing": "Corrida", "Samurai": "Samurai",
    "Showbiz": "Showbiz", "Organized Crime": "Crime", "High Stakes Game": "Jogos mortais",
    "Delinquents": "Delinquentes", "Childcare": "Família", "Pets": "Pets",
    "Medical": "Medicina", "Villainess": "Vilã", "Urban Fantasy": "Fantasia urbana",
    "Magical Sex Shift": None, "Crossdressing": None, "Boys Love": "BL", "Girls Love": "Yuri",
    "Erotica": None, "Hentai": None, "Kids": "Infantil",
}
DAYS_PT = {"sunday": "Domingos", "monday": "Segundas", "tuesday": "Terças",
           "wednesday": "Quartas", "thursday": "Quintas", "friday": "Sextas",
           "saturday": "Sábados"}
MONTHS_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
             "agosto", "setembro", "outubro", "novembro", "dezembro"]

FIELDS = ("alternative_titles,start_date,start_season,studios,genres,media_type,"
          "num_list_users,synopsis,broadcast,rating")


def get(path, client_id, params=None):
    url = f"{API}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    return get_url(url, client_id)


def get_url(url, client_id):
    req = urllib.request.Request(url, headers={"X-MAL-CLIENT-ID": client_id})
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and tentativa < 3:
                time.sleep(2 ** tentativa * 2)
                continue
            if e.code in (401, 403):
                sys.exit("Erro de autenticação: confira a variável MAL_CLIENT_ID.")
            raise


def fetch_season(year, season, client_id):
    items = []
    data = get(f"/anime/season/{year}/{season}", client_id,
               {"limit": 500, "fields": FIELDS, "nsfw": "false", "sort": "anime_num_list_users"})
    while True:
        items += [d["node"] for d in data.get("data", [])]
        nxt = data.get("paging", {}).get("next")
        if not nxt:
            break
        time.sleep(0.5)
        data = get_url(nxt, client_id)
    return items


def has_prequel(anime_id, client_id):
    d = get(f"/anime/{anime_id}", client_id, {"fields": "related_anime"})
    return any(r.get("relation_type") in ("prequel", "parent_story", "full_story")
               for r in d.get("related_anime", []))


def js(s):
    return json.dumps(s, ensure_ascii=False)


def genres_pt(genres, limite=3):
    out = []
    for g in genres or []:
        pt = GENRES_PT.get(g["name"], g["name"])
        if pt and pt not in out:
            out.append(pt)
    return ", ".join(out[:limite])


def is_same_season(a, year, season):
    s = a.get("start_season") or {}
    return s.get("year") == year and s.get("season") == season


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("ano", type=int)
    p.add_argument("temporada")
    p.add_argument("--min", type=int, default=10000,
                   help="mínimo de membros no MAL para entrar na lista (padrão 10000)")
    p.add_argument("--tipos", default="tv,ona",
                   help="tipos aceitos, separados por vírgula (padrão tv,ona)")
    p.add_argument("--novos", action="store_true",
                   help="consulta cada anime para marcar n:1 quando não há prequel")
    p.add_argument("--json", action="store_true", help="imprime os dados crus em JSON")
    a = p.parse_args()

    client_id = os.environ.get("MAL_CLIENT_ID")
    if not client_id:
        sys.exit("Defina MAL_CLIENT_ID (myanimelist.net > Preferences > API).")
    season = SEASON_ALIAS.get(a.temporada.lower())
    if not season:
        sys.exit("Temporada inválida. Use jan, abr, jul ou out.")

    tipos = set(a.tipos.split(","))
    todos = fetch_season(a.ano, season, client_id)
    todos = [x for x in todos if x.get("media_type") in tipos
             and x.get("num_list_users", 0) >= a.min
             and x.get("rating") not in ("rx",)]
    novos = [x for x in todos if is_same_season(x, a.ano, season)]
    cont = [x for x in todos if not is_same_season(x, a.ano, season)]
    novos.sort(key=lambda x: x.get("start_date") or "9999")
    cont.sort(key=lambda x: -x.get("num_list_users", 0))

    if a.novos:
        for x in novos:
            x["_novo"] = not has_prequel(x["id"], client_id)
            time.sleep(0.4)

    if a.json:
        print(json.dumps({"novos": novos, "continuando": cont}, ensure_ascii=False, indent=2))
        return

    key, nome, per = SEASON_INFO[season]
    hoje = dt.date.today()
    em = f"{'1º' if hoje.day == 1 else hoje.day} de {MONTHS_PT[hoje.month - 1]} de {hoje.year}"

    linhas = [f'"{key}-{a.ano}":{{nome:{js(f"{nome} {a.ano}")},per:{js(f"{per} de {a.ano}")},em:{js(em)},list:[']
    entradas = []
    for x in novos:
        en = (x.get("alternative_titles") or {}).get("en") or ""
        orig = x.get("title", "")
        campos = [f"t:{js(en or orig)}"]
        if en and en != orig:
            campos.append(f"o:{js(orig)}")
        if x.get("start_date"):
            d = x["start_date"]
            if len(d) == 7:
                d += "-01"
            campos.append(f"d:{js(d)}")
        studios = ", ".join(s["name"] for s in x.get("studios") or [])
        if studios:
            campos.append(f"st:{js(studios)}")
        campos.append(f"g:{js(genres_pt(x.get('genres')))}")
        if x.get("_novo"):
            campos.append("n:1")
        campos.append('s:""')
        campos.append("w:[]")
        sinopse = " ".join((x.get("synopsis") or "").split())
        sinopse = sinopse.replace("*/", "* /")[:400]
        entradas.append(f"/* MAL {x['id']} · {x.get('num_list_users', 0)} membros · EN: {sinopse} */\n"
                        "{" + ",".join(campos) + "}")
    linhas.append(",\n".join(entradas))
    cont_js = ",".join(
        f"[{js((c.get('alternative_titles') or {}).get('en') or c.get('title'))},"
        f"{js(DAYS_PT.get((c.get('broadcast') or {}).get('day_of_the_week', ''), '—'))}]"
        for c in cont)
    linhas.append(f"],cont:[{cont_js}]}}")
    print("\n".join(linhas))
    print(f"\n// {len(novos)} estreias e {len(cont)} continuando. "
          "Preencha s (sinopse PT) e w (streaming BR) antes de publicar.", file=sys.stderr)


if __name__ == "__main__":
    main()
