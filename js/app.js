import { SEASONS } from "./data.js";
import { loadLive, norm, isToday, clock, when, until, TZ } from "./anilist.js";
import { GOATCOUNTER } from "./config.js";
import { downloadICS, googleCalendarURL } from "./calendar.js";
import { exportLink, readImport } from "./share.js";

/* ---------- Configuração ---------- */
const SERVICES = {
  cr: { name: "Crunchyroll", color: "var(--cr)", search: "https://www.crunchyroll.com/pt-br/search?q=" },
  nf: { name: "Netflix", color: "var(--nf)", search: "https://www.netflix.com/search?q=" },
  pv: { name: "Prime Video", color: "var(--pv)", search: "https://www.primevideo.com/search?phrase=" },
  dp: { name: "Disney+", color: "var(--dp)", search: "https://www.disneyplus.com/pt-br/search?q=" },
};
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DAYS_LONG = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SORTS = { date: "Estreia", score: "Nota", pop: "Popularidade", az: "A–Z" };
const KEYS = Object.keys(SEASONS);
const CURRENT = KEYS.filter((k) => !SEASONS[k].upcoming).pop();
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Utilidades ---------- */
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, fb) { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const shortTitle = (a) => a.t.split(" – ")[0];
const searchName = (a) => (a.o && a.o.length < 40 ? a.o : shortTitle(a));
const icon = {
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z"/></svg>',
  bookmarkOn: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 12h14"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  link: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>',
  out: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
  cal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  film: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>',
};

/* ---------- Dados ---------- */
for (const k of KEYS) {
  SEASONS[k].list.forEach((a, i) => {
    a.sk = k; a.i = i;
    a.id = norm(a.t).slice(0, 48);
    a.dq = a.d.length === 7; // dia ainda não anunciado
    a.sortKey = a.dq ? a.d + "-32" : a.d;
    a.wd = a.dq ? null : new Date(a.d + "T12:00:00").getDay();
    a.genres = a.g.split(",").map((x) => x.trim()).filter(Boolean);
    a.dub = Array.isArray(a.dub) ? a.dub : a.dub ? [a.w[0]?.[0]] : [];
    a.text = norm([a.t, a.o, a.st, a.g].join(" "));
  });
}
const allAnime = () => KEYS.flatMap((k) => SEASONS[k].list);
const findAnime = (sk, id) => SEASONS[sk]?.list.find((a) => a.id === id);
const byKey = (k) => findAnime(...String(k).split("/"));
const keyOf = (a) => `${a.sk}/${a.id}`;
const fmtDate = (a) => {
  if (a.dq) return `${MONTHS[+a.d.slice(5, 7) - 1]} · dia a confirmar`;
  const d = new Date(a.d + "T12:00:00");
  return `${d.getDate()} ${MONTHS[d.getMonth()]} · ${DAYS[d.getDay()].toLowerCase()}`;
};

/* ---------- Estado ---------- */
const saved = store.get("as-filters", {});
const hashSeason = location.hash.slice(1).split("/")[0];
const state = {
  season: KEYS.includes(hashSeason) ? hashSeason : CURRENT,
  q: "", day: null, today: false, genre: "", mine: false,
  svc: saved.svc ?? null, fresh: !!saved.fresh, dub: !!saved.dub,
  sort: saved.sort || "date", view: saved.view || "list",
  live: "idle",
};
let mine = store.get("as-mine", {});      // { "out-2026/id": "quero" | "vendo" }
let progress = store.get("as-prog", {});  // { "out-2026/id": episódios assistidos }
const season = () => SEASONS[state.season];
const isCurrent = () => state.season === CURRENT;
const persist = () => store.set("as-filters", { svc: state.svc, fresh: state.fresh, dub: state.dub, sort: state.sort, view: state.view });
const aired = (a) => {
  const al = a.al;
  if (!al) return null;
  if (al.nextAiringEpisode) return al.nextAiringEpisode.episode - 1;
  if (al.status === "FINISHED" && al.episodes) return al.episodes;
  return null;
};

/* ---------- Animações ---------- */
function swap(fn) {
  const grid = $("grid");
  if (document.startViewTransition && !reduceMotion.matches) {
    grid.classList.add("vt");
    document.startViewTransition(fn).finished.finally(() => grid.classList.remove("vt"));
  } else fn();
}
function countUp(el, to) {
  const from = +el.dataset.v || 0;
  el.dataset.v = to;
  if (reduceMotion.matches || from === to) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 600;
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function toast(msg) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2300);
}

/* ---------- Topo, hero e semana ---------- */
function renderSeasons() {
  $("seasons").innerHTML = KEYS.slice().reverse().map((k) =>
    `<button class="season${SEASONS[k].upcoming ? " soon" : ""}" data-season="${k}" aria-current="${k === state.season}">${esc(SEASONS[k].nome)}${SEASONS[k].upcoming ? "<em>em breve</em>" : ""}</button>`).join("");
  $("seasons").querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function renderHero() {
  const S = season(), L = S.list;
  $("eyebrow").textContent = S.upcoming ? "Em breve" : isCurrent() ? "Em exibição agora" : "Temporada passada";
  $("title").textContent = S.nome;
  $("lead").textContent = S.upcoming
    ? `O que já foi anunciado para ${S.per}. Datas e streamings no Brasil ainda podem mudar.`
    : `Estreias e continuações de ${S.per}, com sinopse e onde assistir no Brasil.`;
  if (!$("stats").children.length)
    $("stats").innerHTML = ["títulos", "novos", "com dublagem"].map((l, i) => `<div><dt>${l}</dt><dd id="st${i}">0</dd></div>`).join("");
  [L.length, L.filter((a) => a.n).length, L.filter((a) => a.dub.length).length].forEach((v, i) => countUp($("st" + i), v));
  $("updated").textContent = `${S.nome}: lista de ${S.em}`;
  $("past-note").textContent = S.past ? " Nas temporadas passadas aparecem os principais títulos." : "";
  document.title = `${S.nome} · Anime Season`;
}

function renderWeek() {
  const L = season().list, order = Object.keys(SERVICES);
  const undated = L.filter((a) => a.wd === null).length;
  $("week").innerHTML = DAYS.map((name, d) => {
    const day = L.filter((a) => a.wd === d).sort((x, y) => order.indexOf(x.w[0]?.[0]) - order.indexOf(y.w[0]?.[0]));
    const dots = day.map((a, i) => `<span class="dot" style="--c:${a.w[0] ? SERVICES[a.w[0][0]].color : "var(--faint)"};--i:${i}" title="${esc(a.t)}"></span>`).join("");
    return `<button class="day" data-day="${d}" aria-pressed="${state.day === d}" aria-label="${DAYS_LONG[d]}: ${day.length} estreias"><span class="dots">${dots}</span><b>${day.length}</b><small>${name}</small></button>`;
  }).join("");
  const count = (k) => L.filter((a) => a.w.some((w) => w[0] === k)).length;
  $("legend").innerHTML = Object.entries(SERVICES).filter(([k]) => count(k))
    .map(([k, s]) => `<span><i style="--c:${s.color}"></i>${s.name} ${count(k)}</span>`).join("")
    + (undated ? `<span>${undated} sem dia definido</span>` : "");
}

/* ---------- Próximas 24 h ---------- */
function upcoming() {
  const now = Date.now() / 1000;
  return season().list
    .filter((a) => a.al?.nextAiringEpisode && a.al.nextAiringEpisode.airingAt - now < 86400 && a.al.nextAiringEpisode.airingAt > now - 1800)
    .sort((x, y) => x.al.nextAiringEpisode.airingAt - y.al.nextAiringEpisode.airingAt);
}
function renderRail() {
  const list = isCurrent() ? upcoming() : [];
  $("upnext").hidden = !list.length;
  $("rail").innerHTML = list.map((a) => {
    const nx = a.al.nextAiringEpisode, soon = nx.airingAt - Date.now() / 1000 < 3600;
    return `<button class="ep${soon ? " soon" : ""}" data-open="${keyOf(a)}"><time>${clock(nx.airingAt)}</time><strong>${esc(a.t)}</strong><span>Ep. ${nx.episode} · ${when(nx.airingAt)} · ${until(nx.airingAt)}</span></button>`;
  }).join("");
}

/* ---------- Filtros ---------- */
function renderFilters() {
  const L = season().list, has = (k) => L.some((a) => a.w.some((w) => w[0] === k));
  const pill = (attr, on, label, pre = "", post = "") => `<button class="pill" ${attr} aria-pressed="${on}">${pre}${label}${post}</button>`;
  const total = Object.keys(mine).length;
  const showToday = isCurrent() && L.some((a) => a.al?.nextAiringEpisode);
  $("filters").innerHTML = [
    ...Object.entries(SERVICES).filter(([k]) => has(k) || state.svc === k)
      .map(([k, s]) => pill(`data-svc="${k}"`, state.svc === k, s.name, `<i class="svc-dot" style="--c:${s.color}"></i>`)),
    '<span class="sep" aria-hidden="true"></span>',
    pill('data-f="fresh"', state.fresh, "Novos"),
    pill('data-f="dub"', state.dub, "Dublados"),
    showToday ? pill('data-f="today"', state.today, "Sai hoje") : "",
    pill('data-f="mine"', state.mine, "Minha lista", "", total ? ` <span class="n">${total}</span>` : ""),
  ].join("");

  const pool = state.mine ? allAnime().filter((a) => mine[keyOf(a)]) : L;
  const genres = [...new Set(pool.flatMap((a) => a.genres))].sort((a, b) => a.localeCompare(b, "pt"));
  if (state.genre && !genres.includes(state.genre)) state.genre = "";
  $("genre").innerHTML = `<option value="">Todos os gêneros</option>` + genres.map((g) => `<option${g === state.genre ? " selected" : ""}>${esc(g)}</option>`).join("");
  const liveOk = state.live === "ok";
  if (!liveOk && (state.sort === "score" || state.sort === "pop") && state.live === "error") state.sort = "date";
  $("sort").innerHTML = Object.entries(SORTS).map(([v, l]) => {
    const off = (v === "score" || v === "pop") && !liveOk;
    return `<option value="${v}"${v === state.sort ? " selected" : ""}${off ? " disabled" : ""}>Ordenar: ${l}</option>`;
  }).join("");
  document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === state.view));
}

function visible() {
  const q = norm(state.q);
  const base = state.mine ? allAnime().filter((a) => mine[keyOf(a)]) : season().list;
  const list = base.filter((a) =>
    (!q || a.text.includes(q)) &&
    (!state.svc || a.w.some((w) => w[0] === state.svc)) &&
    (state.mine || state.day === null || a.wd === state.day) &&
    (!state.fresh || a.n) &&
    (!state.dub || (state.svc ? a.dub.includes(state.svc) : a.dub.length)) &&
    (!state.genre || a.genres.includes(state.genre)) &&
    (!state.today || (a.al?.nextAiringEpisode && isToday(a.al.nextAiringEpisode.airingAt))));
  const byDate = (x, y) => (x.sortKey < y.sortKey ? -1 : x.sortKey > y.sortKey ? 1 : x.i - y.i);
  if (state.today) return list.sort((x, y) => x.al.nextAiringEpisode.airingAt - y.al.nextAiringEpisode.airingAt);
  if (state.sort === "score" && state.live === "ok") return list.sort((x, y) => (y.al?.averageScore || 0) - (x.al?.averageScore || 0) || byDate(x, y));
  if (state.sort === "pop" && state.live === "ok") return list.sort((x, y) => (y.al?.popularity || 0) - (x.al?.popularity || 0) || byDate(x, y));
  if (state.sort === "az") return list.sort((x, y) => x.t.localeCompare(y.t, "pt"));
  if (state.mine) return list.sort((x, y) => (mine[keyOf(x)] === "vendo" ? 0 : 1) - (mine[keyOf(y)] === "vendo" ? 0 : 1) || -byDate(x, y));
  return list.sort(byDate);
}

/* ---------- Cards ---------- */
const nextText = (a) => { const nx = a.al?.nextAiringEpisode; return nx ? `Ep. ${nx.episode} · ${when(nx.airingAt)} ${clock(nx.airingAt)}` : ""; };
function progressText(a) {
  const seen = progress[keyOf(a)];
  if (seen == null) return "";
  const out = aired(a), total = a.al?.episodes;
  if (total && seen >= total) return "Terminado";
  if (out != null && out > seen) return `Faltam ${out - seen} ep. para ficar em dia`;
  if (out != null) return "Em dia";
  return `Visto até o ep. ${seen}`;
}
function card(a, i) {
  const k = keyOf(a), m = mine[k], nx = a.al?.nextAiringEpisode;
  const svcs = a.w.length
    ? a.w.map(([s]) => `<span><i class="svc-dot" style="--c:${SERVICES[s].color}"></i>${SERVICES[s].name}${a.dub.includes(s) ? '<abbr title="Dublado em português">DUB</abbr>' : ""}</span>`).join("")
    : "<span>Streaming a confirmar</span>";
  const label = state.mine && a.sk !== state.season ? `${SEASONS[a.sk].nome} · ${fmtDate(a)}` : fmtDate(a);
  const prog = progressText(a);
  const right = nx ? `<span class="next${isToday(nx.airingAt) ? " today" : ""}" data-next="${k}">${esc(nextText(a))}</span>` : "";
  return `<article class="card${m ? " mine" : ""}" data-open="${k}" tabindex="0" role="button" aria-label="${esc(a.t)}, ver detalhes" style="--i:${i};view-transition-name:v-${esc(a.sk)}-${esc(a.id)}">
    <div class="card-top"><span class="date">${label}</span>${a.n ? '<span class="badge new">Novo</span>' : '<span class="badge">Continuação</span>'}</div>
    <h3>${esc(a.t)}</h3>
    <p class="sub">${esc(a.g)}${a.st ? " · " + esc(a.st) : ""}</p>
    <p class="syn">${esc(a.s)}</p>
    ${prog ? `<p class="prog">${esc(prog)}</p>` : ""}
    <div class="card-foot"><span class="svcs">${svcs}</span>${right}</div>
    <button class="save" data-save="${k}" ${m ? `data-state="${m}"` : ""} aria-label="${m ? "Tirar da Minha lista" : "Guardar na Minha lista"}">${m ? icon.bookmarkOn : icon.bookmark}</button>
  </article>`;
}

/* ---------- Grade semanal ---------- */
const WD_EN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const weekdayBR = (t) => WD_EN[new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(new Date(t * 1000))];
function slotOf(a) {
  const nx = a.al?.nextAiringEpisode;
  if (nx) { const hm = clock(nx.airingAt); return { wd: weekdayBR(nx.airingAt), time: hm, order: +hm.replace(":", "") }; }
  return { wd: a.wd, time: "", order: 9999 };
}
function schedule(list) {
  const cols = DAYS.map(() => []);
  let undated = 0;
  for (const a of list) {
    const s = slotOf(a);
    if (s.wd == null) { undated++; continue; }
    cols[s.wd].push({ a, ...s });
  }
  const today = weekdayBR(Date.now() / 1000);
  return `<div class="sched">${cols.map((c, d) => `
    <section class="col${d === today && isCurrent() ? " is-today" : ""}" aria-label="${DAYS_LONG[d]}">
      <h3>${DAYS_LONG[d]}<span>${c.length}</span></h3>
      ${c.sort((x, y) => x.order - y.order).map(({ a, time }) => `
        <button class="slot${mine[keyOf(a)] ? " mine" : ""}" data-open="${keyOf(a)}">
          <time>${time || "estreia"}</time><strong>${esc(a.t)}</strong>
          <span>${a.w.map(([s]) => `<i class="svc-dot" style="--c:${SERVICES[s].color}"></i>`).join("")}${a.al?.nextAiringEpisode ? "Ep. " + a.al.nextAiringEpisode.episode : esc(fmtDate(a))}</span>
        </button>`).join("") || '<p class="none">—</p>'}
    </section>`).join("")}</div>
    <p class="sched-note">${isCurrent() && state.live === "ok" ? "Dia e hora do próximo episódio no Japão, em horário de Brasília. Sem horário: organizado pelo dia da estreia." : "Organizado pelo dia da estreia."}${undated ? ` ${undated} anime${undated > 1 ? "s" : ""} ainda sem dia definido.` : ""}</p>`;
}

function renderGrid() {
  const list = visible(), S = season();
  $("count").innerHTML = (state.mine ? "Minha lista" : "Animes") + ` <span>${list.length}</span>`;
  const parts = [
    state.svc && SERVICES[state.svc].name, state.genre,
    !state.mine && state.day !== null && "estreias de " + DAYS[state.day].toLowerCase(),
    state.fresh && "novos", state.dub && "dublados", state.today && "sai hoje",
    state.q && `“${state.q}”`, state.mine && "todas as temporadas",
  ].filter(Boolean);
  $("summary").innerHTML = (parts.length ? `<span>${esc(parts.join(" · "))}</span><button class="clear" data-clear>Limpar</button>` : "")
    + (state.mine && Object.keys(mine).length ? `<button class="clear" data-export>Levar para outro aparelho</button>` : "");
  let html;
  if (!list.length) {
    const msg = state.mine && !Object.keys(mine).length
      ? "<strong>Sua lista está vazia</strong>Toque no marcador de um anime para guardar aqui."
      : state.today ? "<strong>Nada hoje</strong>Nenhum episódio desta temporada vai ao ar hoje."
      : "<strong>Nenhum anime encontrado</strong>Tente outro filtro ou outra busca.";
    html = `<div class="empty">${msg}<br><button class="clear" data-clear>Limpar filtros</button></div>`;
  } else html = state.view === "grade" ? schedule(list) : list.map(card).join("");
  $("grid").className = "grid" + (state.view === "grade" && list.length ? " as-sched" : "");
  $("grid").innerHTML = html;
  $("cont").hidden = state.mine || !S.cont?.length;
  $("cont-list").innerHTML = (S.cont || []).map(([t, d]) => `<li>${esc(t)}<span>${esc(d)}</span></li>`).join("");
}

function renderStatus() {
  const el = $("status");
  el.className = "status" + (state.live === "loading" ? " loading" : "");
  el.textContent = state.live === "loading" ? "Buscando episódios e horários…"
    : state.live === "error" ? "Não foi possível carregar os episódios agora. O resto do site funciona normalmente."
    : state.live === "ok" && isCurrent() ? "Horários de Brasília, conforme a exibição no Japão. No streaming o episódio pode sair um pouco depois."
    : "";
}
function renderAll() { renderSeasons(); renderHero(); renderWeek(); renderRail(); renderFilters(); renderGrid(); renderStatus(); }

/* ---------- Painel lateral ---------- */
const sheet = $("sheet");
let sheetKey = null;

function openPanel(html, key = null) {
  sheetKey = key;
  $("sheet-body").innerHTML = html;
  if (!sheet.open) { sheet.classList.remove("closing"); sheet.showModal(); }
  sheet.scrollTop = 0;
}
function closeSheet() {
  if (!sheet.open) return;
  const done = () => { sheet.classList.remove("closing"); sheet.close(); };
  if (reduceMotion.matches) done(); else { sheet.classList.add("closing"); setTimeout(done, 230); }
}
sheet.addEventListener("close", () => { sheetKey = null; delete sheet.dataset.import; history.replaceState(null, "", "#" + state.season); });
sheet.addEventListener("cancel", (e) => { e.preventDefault(); closeSheet(); });
sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });

const topBar = (k) => `<div class="sheet-bar">${k ? `<button class="icon-btn" data-share="${k}" aria-label="Copiar link deste anime">${icon.link}</button>` : "<span></span>"}<button class="icon-btn" data-close aria-label="Fechar">${icon.close}</button></div>`;

function sheetHTML(a) {
  const k = keyOf(a), m = mine[k], al = a.al, nx = al?.nextAiringEpisode, out = aired(a);
  const facts = [
    ["Estreia", fmtDate(a)], ["Estúdio", a.st], ["Gênero", a.g],
    ["Episódios", al?.episodes ? String(al.episodes) : nx ? `${nx.episode - 1} no ar` : ""],
    ["Nota no AniList", al?.averageScore ? (al.averageScore / 10).toFixed(1).replace(".", ",") : ""],
    ["Tipo", a.n ? "Novo" : "Continuação"],
  ].filter(([, v]) => v);
  const watch = a.w.length
    ? `<div class="watch">${a.w.map(([s, note]) => `<a href="${SERVICES[s].search}${encodeURIComponent(searchName(a))}" target="_blank" rel="noopener"><i style="--c:${SERVICES[s].color}"></i>${SERVICES[s].name}${a.dub.includes(s) ? ' <b class="dubtag">Dublado</b>' : ""}${note ? ` <em>· ${esc(note)}</em>` : ""}${icon.out}</a>`).join("")}</div>`
    : '<p class="none">Sem streaming confirmado no Brasil por enquanto.</p>';
  const trailer = al?.trailer?.site === "youtube" ? `https://www.youtube.com/watch?v=${encodeURIComponent(al.trailer.id)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(searchName(a) + " trailer oficial")}`;
  const ext = al?.siteUrl || `https://myanimelist.net/anime.php?cat=anime&q=${encodeURIComponent((a.o || a.t).split(" – ")[0].slice(0, 100))}`;
  const seen = progress[k] ?? 0, max = out ?? al?.episodes ?? null;
  return `${topBar(k)}
    <div><h2 id="sheet-title" tabindex="-1" autofocus>${esc(a.t)}</h2>${a.o && a.o !== a.t ? `<p class="orig">${esc(a.o)}</p>` : ""}</div>
    ${nx ? `<div class="countdown"><span>Episódio ${nx.episode} · ${when(nx.airingAt)}, ${clock(nx.airingAt)}</span><strong data-until="${nx.airingAt}">${until(nx.airingAt)}</strong></div>` : ""}
    <p class="syn">${esc(a.s)}</p>
    <div class="actions">
      <a class="act" href="${esc(trailer)}" target="_blank" rel="noopener">${icon.film}Ver trailer</a>
      ${nx ? `<button class="act" data-ics="${k}">${icon.cal}Adicionar ao calendário</button><a class="act" href="${esc(googleCalendarURL(a, nx, al.episodes))}" target="_blank" rel="noopener">${icon.cal}Google Agenda</a>` : ""}
    </div>
    <dl class="facts">${facts.map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    <div class="block"><h3>Onde assistir no Brasil</h3>${watch}${a.dub.length ? `<p class="dub">Dublagem em português anunciada: ${a.dub.map((s) => SERVICES[s]?.name).filter(Boolean).join(", ")}</p>` : ""}</div>
    <div class="block"><h3>Minha lista</h3>
      <div class="seg" role="group" aria-label="Minha lista">
        <button data-mark="quero" data-key="${k}" aria-pressed="${m === "quero"}">${icon.plus}Quero ver</button>
        <button data-mark="vendo" data-key="${k}" aria-pressed="${m === "vendo"}">${icon.play}Assistindo</button>
      </div>
      <div class="stepper">
        <span>Assisti até o episódio</span>
        <div class="stepper-ctl">
          <button class="icon-btn" data-prog="-1" data-key="${k}" aria-label="Menos um episódio"${seen <= 0 ? " disabled" : ""}>${icon.minus}</button>
          <output id="prog-n" aria-live="polite">${seen}</output>
          <button class="icon-btn" data-prog="1" data-key="${k}" aria-label="Mais um episódio"${max != null && seen >= max ? " disabled" : ""}>${icon.plus}</button>
        </div>
        <small id="prog-t">${esc(progressText(a) || (max != null ? `${max} episódio${max === 1 ? "" : "s"} no ar` : ""))}</small>
      </div>
    </div>
    <a class="ext" href="${esc(ext)}" target="_blank" rel="noopener">Ver pôster e página oficial${icon.out}</a>`;
}
function openSheet(k, { push = true } = {}) {
  const a = byKey(k);
  if (!a) return;
  openPanel(sheetHTML(a), k);
  if (push) history.replaceState(null, "", "#" + k);
}

/* ---------- Minha lista e progresso ---------- */
function refreshCard(k) {
  if (state.mine || state.view === "grade") return swap(renderGrid);
  const el = document.querySelector(`.card[data-open="${CSS.escape(k)}"]`);
  if (!el) return;
  el.outerHTML = card(byKey(k), 0);
  document.querySelector(`.card[data-open="${CSS.escape(k)}"]`)?.style.setProperty("animation", "none");
}
function mark(k, v) {
  if (!v || mine[k] === v) delete mine[k]; else mine[k] = v;
  store.set("as-mine", mine);
  toast(mine[k] ? `${mine[k] === "vendo" ? "Assistindo" : "Quero ver"}: ${shortTitle(byKey(k))}` : "Removido da Minha lista");
  refreshCard(k); renderFilters();
  if (sheetKey === k) $("sheet-body").querySelectorAll("[data-mark]").forEach((b) => b.setAttribute("aria-pressed", mine[k] === b.dataset.mark));
}
function step(k, d) {
  const a = byKey(k), max = aired(a) ?? a.al?.episodes ?? Infinity;
  const n = Math.max(0, Math.min(max, (progress[k] ?? 0) + d));
  if (n === 0) delete progress[k]; else progress[k] = n;
  store.set("as-prog", progress);
  if (n > 0 && !mine[k]) { mine[k] = "vendo"; store.set("as-mine", mine); renderFilters(); }
  const body = $("sheet-body");
  $("prog-n").textContent = n;
  $("prog-t").textContent = progressText(a);
  body.querySelector('[data-prog="-1"]').disabled = n <= 0;
  body.querySelector('[data-prog="1"]').disabled = n >= max;
  body.querySelectorAll("[data-mark]").forEach((b) => b.setAttribute("aria-pressed", mine[k] === b.dataset.mark));
  refreshCard(k);
}

/* ---------- Levar a lista para outro aparelho ---------- */
function openExport() {
  const url = exportLink(mine, progress), n = Object.keys(mine).length;
  openPanel(`${topBar()}
    <div><h2 id="sheet-title" tabindex="-1" autofocus>Levar a Minha lista</h2>
    <p class="orig">Abra este link no outro aparelho para levar seus ${n} anime${n === 1 ? "" : "s"} e o progresso de episódios. Não precisa de cadastro.</p></div>
    <label class="field"><span>Link da sua lista</span><input id="exp-url" readonly value="${esc(url)}"></label>
    <div class="actions">
      <button class="act primary" data-copy>${icon.link}Copiar link</button>
      ${navigator.share ? `<button class="act" data-native-share>Compartilhar…</button>` : ""}
    </div>
    <p class="none">A lista vai dentro do próprio link; nada é enviado para servidor nenhum. No outro aparelho você escolhe se junta com a lista de lá ou se substitui.</p>`);
}
function openImport(data) {
  const keys = Object.keys(data.m), valid = keys.filter((k) => byKey(k)).length;
  openPanel(`${topBar()}
    <div><h2 id="sheet-title" tabindex="-1" autofocus>Importar Minha lista</h2>
    <p class="orig">Este link traz ${valid} anime${valid === 1 ? "" : "s"}${valid < keys.length ? ` (${keys.length - valid} não estão mais no site)` : ""}${Object.keys(data.p).length ? ", com o progresso de episódios" : ""}.</p></div>
    <div class="actions stack">
      <button class="act primary" data-import="merge">Juntar com a minha lista</button>
      <button class="act" data-import="replace">Substituir a minha lista</button>
      <button class="act" data-close>Cancelar</button>
    </div>`);
  sheet.dataset.import = JSON.stringify(data);
}
function checkImport() {
  const data = readImport(location.hash);
  if (!data) return false;
  history.replaceState(null, "", "#" + state.season);
  openImport(data);
  return true;
}

/* ---------- Dados ao vivo ---------- */
function live() {
  const k = state.season;
  state.live = "loading"; renderStatus(); renderFilters();
  loadLive(k, SEASONS[k].list, k === CURRENT)
    .then(() => {
      if (state.season !== k) return;
      state.live = "ok"; renderRail(); renderFilters(); swap(renderGrid); renderStatus();
      if (sheetKey && byKey(sheetKey)) $("sheet-body").innerHTML = sheetHTML(byKey(sheetKey));
    })
    .catch(() => { if (state.season !== k) return; state.live = "error"; renderStatus(); renderFilters(); });
}
setInterval(() => {
  document.querySelectorAll("[data-next]").forEach((el) => {
    const a = byKey(el.dataset.next);
    if (a?.al?.nextAiringEpisode) { el.textContent = nextText(a); el.classList.toggle("today", isToday(a.al.nextAiringEpisode.airingAt)); }
  });
  document.querySelectorAll("[data-until]").forEach((el) => { el.textContent = until(+el.dataset.until); });
  if (isCurrent() && state.live === "ok") renderRail();
}, 30000);

/* ---------- Eventos ---------- */
function setSeason(k) {
  if (k === state.season) return;
  Object.assign(state, { season: k, day: null, today: false, mine: false, genre: "" });
  history.replaceState(null, "", "#" + k);
  swap(renderAll);
  live();
}
const refilter = () => swap(() => { renderWeek(); renderFilters(); renderGrid(); });

document.addEventListener("click", (e) => {
  const t = e.target.closest("button, [data-open], a");
  if (!t) return;
  const d = t.dataset;
  if (d.season) return setSeason(d.season);
  if (d.save !== undefined) { e.stopPropagation(); return mark(d.save, mine[d.save] ? null : "quero"); }
  if (d.mark) return mark(d.key, d.mark);
  if (d.prog) return step(d.key, +d.prog);
  if (d.close !== undefined) return closeSheet();
  if (d.ics) { const a = byKey(d.ics); downloadICS(a, a.al.nextAiringEpisode, a.al.episodes); return toast("Arquivo do calendário baixado"); }
  if (d.share) {
    const url = location.href.split("#")[0] + "#" + d.share;
    navigator.clipboard?.writeText(url).then(() => toast("Link copiado"), () => toast(url));
    return;
  }
  if (d.export !== undefined) return openExport();
  if (d.copy !== undefined) {
    const input = $("exp-url");
    navigator.clipboard?.writeText(input.value).then(() => toast("Link copiado"), () => input.select());
    return;
  }
  if (d.nativeShare !== undefined) { navigator.share({ title: "Minha lista · Anime Season", url: $("exp-url").value }).catch(() => {}); return; }
  if (d.import) {
    const data = JSON.parse(sheet.dataset.import || "{}");
    if (d.import === "replace") { mine = {}; progress = {}; }
    for (const [k, v] of Object.entries(data.m || {})) if (byKey(k)) mine[k] = v;
    for (const [k, v] of Object.entries(data.p || {})) if (byKey(k)) progress[k] = v;
    store.set("as-mine", mine); store.set("as-prog", progress);
    closeSheet();
    state.mine = true; refilter();
    return toast("Lista importada");
  }
  if (d.install !== undefined) return install();
  if (d.view) { state.view = d.view; persist(); return refilter(); }
  if (d.day) {
    const n = +d.day;
    state.day = state.day === n ? null : n; state.mine = false;
    refilter();
    $("bar").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth" });
    return;
  }
  if (d.svc) { state.svc = state.svc === d.svc ? null : d.svc; persist(); return refilter(); }
  if (d.f) {
    state[d.f] = !state[d.f];
    if (d.f === "mine" && state.mine) state.today = false;
    if (d.f === "today" && state.today) state.mine = false;
    persist(); return refilter();
  }
  if (d.clear !== undefined) {
    Object.assign(state, { q: "", day: null, today: false, svc: null, fresh: false, dub: false, mine: false, genre: "" });
    $("q").value = ""; persist(); return refilter();
  }
  if (d.open) return openSheet(d.open);
});

$("genre").addEventListener("change", (e) => { state.genre = e.target.value; swap(renderGrid); });
$("sort").addEventListener("change", (e) => { state.sort = e.target.value; persist(); swap(renderGrid); });
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName) && !sheet.open) { e.preventDefault(); $("q").focus(); }
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".card")) { e.preventDefault(); openSheet(e.target.dataset.open); }
});
let qTimer;
$("q").addEventListener("input", (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 120); });
$("q").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.target.value = ""; state.q = ""; renderGrid(); } });

addEventListener("hashchange", () => {
  const h = location.hash.slice(1);
  if (h.startsWith("lista=")) return void checkImport();
  const [k, id] = h.split("/");
  if (KEYS.includes(k) && k !== state.season) setSeason(k);
  if (id && `${k}/${id}` !== sheetKey) openSheet(`${k}/${id}`, { push: false });
});
addEventListener("scroll", () => document.querySelector(".top").classList.toggle("scrolled", scrollY > 8), { passive: true });

/* ---------- Instalar como app ---------- */
let installEvent = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; $("install").hidden = false; });
addEventListener("appinstalled", () => { $("install").hidden = true; $("install-foot").hidden = true; toast("App instalado"); });
async function install() {
  if (installEvent) { installEvent.prompt(); await installEvent.userChoice; installEvent = null; $("install").hidden = true; return; }
  openPanel(`${topBar()}<div><h2 id="sheet-title" tabindex="-1" autofocus>Instalar como app</h2>
    <p class="orig">O Anime Season funciona como um app: ícone na tela inicial, tela cheia e a lista disponível mesmo sem internet.</p></div>
    <dl class="facts how">
      <div><dt>iPhone e iPad</dt><dd>No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.</dd></div>
      <div><dt>Android</dt><dd>No Chrome, toque no menu ⋮ e depois em “Instalar app”.</dd></div>
      <div><dt>Computador</dt><dd>No Chrome ou no Edge, clique no ícone de instalar na barra de endereço.</dd></div>
    </dl>`);
}
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) $("install-foot").hidden = true;
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------- Contador de visitas (opcional, sem cookies) ---------- */
if (GOATCOUNTER) {
  const s = document.createElement("script");
  s.async = true; s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = `https://${GOATCOUNTER}.goatcounter.com/count`;
  document.head.append(s);
}

/* ---------- Início ---------- */
renderAll();
live();
if (!checkImport()) {
  const [k, id] = location.hash.slice(1).split("/");
  if (id && KEYS.includes(k)) openSheet(`${k}/${id}`, { push: false });
}
