// Dados ao vivo do AniList: próximo episódio, nº de episódios, nota e link da página oficial.
// Os animes são encontrados pelo nome; quem não for encontrado fica sem esses dados.

export const TZ = "America/Sao_Paulo";
const API = "https://graphql.anilist.co";
export const SEASON = { jan: "WINTER", abr: "SPRING", jul: "SUMMER", out: "FALL" };
const QUERY = `query($p:Int,$s:MediaSeason,$y:Int,$st:MediaStatus){
  Page(page:$p,perPage:50){
    pageInfo{hasNextPage}
    media(type:ANIME,season:$s,seasonYear:$y,status:$st,isAdult:false,sort:POPULARITY_DESC){
      id siteUrl episodes status averageScore popularity synonyms
      title{romaji english}
      startDate{year month day}
      trailer{id site}
      nextAiringEpisode{airingAt episode}
    }
  }
}`;

export const norm = (x) =>
  String(x || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

async function page(vars) {
  const r = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: QUERY, variables: vars }),
  });
  if (!r.ok) throw new Error("AniList " + r.status);
  return (await r.json()).data.Page;
}

export async function all(vars, max) {
  let out = [];
  for (let p = 1; p <= max; p++) {
    const pg = await page({ ...vars, p });
    out = out.concat(pg.media);
    if (!pg.pageInfo.hasNextPage) break;
  }
  return out;
}

// Nome sem o sufixo de temporada: "kusuriyanohitorigoto3rdseason" → "kusuriyanohitorigoto".
const core = (x) => x.replace(/(\d+(st|nd|rd|th))?(season|part|cour)\d*$/, "").replace(/(season|part)?\d+$/, "");

// Pontuação: 3 = nome igual, 2 = um começa com o outro (ou mesmo nome sem a temporada), 1 = um contém o outro.
export function attach(list, media) {
  const names = media.map((m) => ({
    m,
    n: [m.title.romaji, m.title.english, ...(m.synonyms || [])].map(norm).filter((x) => x.length > 2),
  }));
  for (const a of list) {
    const ours = [a.o, a.t.split(" – ")[0], a.t].map(norm).filter((x) => x.length > 2);
    let best = null, score = 0;
    for (const { m, n } of names)
      for (const x of ours)
        for (const y of n) {
          const short = Math.min(x.length, y.length);
          const s = x === y ? 3
            : short >= 8 && (x.startsWith(y) || y.startsWith(x)) ? 2
            : core(x).length >= 4 && core(x) === core(y) ? 2
            : short >= 10 && (x.includes(y) || y.includes(x)) ? 1 : 0;
          if (s > score) { score = s; best = m; }
        }
    a.al = best;
  }
}

const loaded = new Map();

// key: "out-2026"; current: se é a temporada em exibição (busca também o que está no ar e guarda por 1 h).
export function loadLive(key, list, current) {
  if (loaded.has(key)) return loaded.get(key);
  const job = (async () => {
    const [mon, yr] = key.split("-");
    const cacheKey = "as-live2-" + key, ttl = current ? 3600e3 : 7 * 864e5;
    try {
      const c = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (c && Date.now() - c.t < ttl) { attach(list, c.m); return true; }
    } catch {}
    let media = await all({ s: SEASON[mon], y: +yr }, 4);
    if (current) media = media.concat(await all({ st: "RELEASING" }, 3));
    const seen = new Set();
    const slim = media.filter((m) => !seen.has(m.id) && seen.add(m.id))
      .map(({ id, siteUrl, episodes, status, averageScore, popularity, synonyms, title, startDate, trailer, nextAiringEpisode }) =>
        ({ id, siteUrl, episodes, status, averageScore, popularity, synonyms, title, startDate, trailer, nextAiringEpisode }));
    try { localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), m: slim })); } catch {}
    attach(list, slim);
    return true;
  })();
  job.catch(() => loaded.delete(key));
  loaded.set(key, job);
  return job;
}

// Datas e horários em Brasília
const dayKey = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(t * 1000));
const now = () => Date.now() / 1000;
export const isToday = (t) => dayKey(t) === dayKey(now());
export const clock = (t) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(t * 1000));

export function when(t) {
  if (isToday(t)) return "hoje";
  if (dayKey(t) === dayKey(now() + 86400)) return "amanhã";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short" }).format(new Date(t * 1000)).replace(".", "");
}

export function until(t) {
  const mins = Math.round((t - now()) / 60);
  if (mins <= 0) return "no ar";
  if (mins < 60) return `em ${mins} min`;
  if (mins < 1440) { const h = Math.floor(mins / 60), m = mins % 60; return m ? `em ${h} h ${m} min` : `em ${h} h`; }
  const days = Math.round(mins / 1440);
  return `em ${days} dia${days > 1 ? "s" : ""}`;
}
