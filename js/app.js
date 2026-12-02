import { SEASONS } from "./data.js";
import { loadLive, norm, isToday, clock, when, until } from "./anilist.js";

/* ---------- Configuração ---------- */
const SERVICES = {
  cr: { name: "Crunchyroll", color: "var(--cr)", search: "https://www.crunchyroll.com/pt-br/search?q=" },
  nf: { name: "Netflix", color: "var(--nf)", search: "https://www.netflix.com/search?q=" },
  pv: { name: "Prime Video", color: "var(--pv)", search: "https://www.primevideo.com/search?phrase=" },
  dp: { name: "Disney+", color: "var(--dp)", search: "https://www.disneyplus.com/pt-br/search?q=" },
};
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const KEYS = Object.keys(SEASONS);
const LATEST = KEYS[KEYS.length - 1];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Utilidades ---------- */
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const date = (s) => new Date(s + "T12:00:00");
const fmtDate = (a) => { const d = date(a.d); return `${d.getDate()} ${MONTHS[d.getMonth()]} · ${DAYS[d.getDay()].toLowerCase()}`; };
const store = {
  get(k, fb) { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const icon = {
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z"/></svg>',
  bookmarkOn: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  share: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>',
  out: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
};

/* ---------- Dados ---------- */
for (const k of KEYS) {
  SEASONS[k].list.forEach((a, i) => {
    a.sk = k; a.i = i;
    a.id = norm(a.t).slice(0, 48);
    a.wd = date(a.d).getDay();
    a.text = norm([a.t, a.o, a.st, a.g].join(" "));
  });
}
const allAnime = () => KEYS.flatMap((k) => SEASONS[k].list);
const findAnime = (sk, id) => SEASONS[sk]?.list.find((a) => a.id === id);
const keyOf = (a) => `${a.sk}/${a.id}`;

/* ---------- Estado ---------- */
const saved = store.get("as-filters", {});
const state = {
  season: KEYS.includes(location.hash.slice(1).split("/")[0]) ? location.hash.slice(1).split("/")[0] : LATEST,
  q: "", day: null, today: false,
  svc: saved.svc ?? null, fresh: !!saved.fresh, dub: !!saved.dub, mine: !!saved.mine,
  live: "idle", // idle | loading | ok | error
};
let mine = store.get("as-mine", {}); // { "out-2026/id": "quero" | "vendo" }
const season = () => SEASONS[state.season];
const isCurrent = () => state.season === LATEST;
const persist = () => store.set("as-filters", { svc: state.svc, fresh: state.fresh, dub: state.dub, mine: state.mine });

/* ---------- Transições ---------- */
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
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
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
    `<button class="season" data-season="${k}" aria-current="${k === state.season}">${esc(SEASONS[k].nome)}</button>`).join("");
  $("seasons").querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function renderHero() {
  const S = season(), L = S.list;
  $("eyebrow").textContent = isCurrent() ? "Em exibição agora" : "Temporada passada";
  $("title").textContent = S.nome;
  $("lead").textContent = `Estreias e continuações de ${S.per}, com sinopse e onde assistir no Brasil.`;
  if (!$("stats").children.length) {
    $("stats").innerHTML = ["títulos", "novos", "com dublagem"].map((l, i) => `<div><dt>${l}</dt><dd id="st${i}">0</dd></div>`).join("");
  }
  [L.length, L.filter((a) => a.n).length, L.filter((a) => a.dub).length].forEach((v, i) => countUp($("st" + i), v));
  $("updated").textContent = `${S.nome}: lista de ${S.em}`;
  $("past-note").textContent = S.past ? " Nas temporadas passadas aparecem os principais destaques." : "";
  document.title = `${S.nome} · Anime Season`;
}

function renderWeek() {
  const L = season().list, order = Object.keys(SERVICES);
  $("week").innerHTML = DAYS.map((name, d) => {
    const day = L.filter((a) => a.wd === d).sort((x, y) => order.indexOf(x.w[0]?.[0]) - order.indexOf(y.w[0]?.[0]));
    const dots = day.map((a, i) => `<span class="dot" style="--c:${a.w[0] ? SERVICES[a.w[0][0]].color : "var(--faint)"};--i:${i}" title="${esc(a.t)}"></span>`).join("");
    return `<button class="day" data-day="${d}" aria-pressed="${state.day === d}" aria-label="${name}: ${day.length} estreias"><span class="dots">${dots}</span><b>${day.length}</b><small>${name}</small></button>`;
  }).join("");
  const count = (k) => L.filter((a) => a.w.some((w) => w[0] === k)).length;
  $("legend").innerHTML = Object.entries(SERVICES).filter(([k]) => count(k))
    .map(([k, s]) => `<span><i style="--c:${s.color}"></i>${s.name} ${count(k)}</span>`).join("");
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
  const pill = (attr, on, label, extra = "") => `<button class="pill" ${attr} aria-pressed="${on}">${extra}${label}</button>`;
  const total = Object.keys(mine).length;
  const showToday = isCurrent() && L.some((a) => a.al?.nextAiringEpisode);
  $("filters").innerHTML = [
    ...Object.entries(SERVICES).filter(([k]) => has(k) || state.svc === k)
      .map(([k, s]) => pill(`data-svc="${k}"`, state.svc === k, s.name, `<i class="svc-dot" style="--c:${s.color}"></i>`)),
    '<span class="sep" aria-hidden="true"></span>',
    pill('data-f="fresh"', state.fresh, "Novos"),
    pill('data-f="dub"', state.dub, "Dublados"),
    showToday ? pill('data-f="today"', state.today, "Sai hoje") : "",
    pill('data-f="mine"', state.mine, "Minha lista", "") .replace("</button>", total ? ` <span class="n">${total}</span></button>` : "</button>"),
  ].join("");
}

function visible() {
  const q = norm(state.q);
  const base = state.mine ? allAnime().filter((a) => mine[keyOf(a)]) : season().list;
  const list = base.filter((a) =>
    (!q || a.text.includes(q)) &&
    (!state.svc || a.w.some((w) => w[0] === state.svc)) &&
    (state.mine || state.day === null || a.wd === state.day) &&
    (!state.fresh || a.n) && (!state.dub || a.dub) &&
    (!state.today || (a.al?.nextAiringEpisode && isToday(a.al.nextAiringEpisode.airingAt))));
  if (state.today) return list.sort((x, y) => x.al.nextAiringEpisode.airingAt - y.al.nextAiringEpisode.airingAt);
  if (state.mine) return list.sort((x, y) => (mine[keyOf(x)] === "vendo" ? 0 : 1) - (mine[keyOf(y)] === "vendo" ? 0 : 1) || (x.d < y.d ? 1 : -1));
  return list.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : x.i - y.i));
}

/* ---------- Cards ---------- */
function nextText(a) {
  const nx = a.al?.nextAiringEpisode;
  return nx ? `Ep. ${nx.episode} · ${when(nx.airingAt)} ${clock(nx.airingAt)}` : "";
}
function card(a, i) {
  const k = keyOf(a), m = mine[k], nx = a.al?.nextAiringEpisode;
  const svcs = a.w.length
    ? a.w.map(([s]) => `<span><i class="svc-dot" style="--c:${SERVICES[s].color}"></i>${SERVICES[s].name}</span>`).join("")
    : "<span>Sem streaming no Brasil</span>";
  const label = state.mine && a.sk !== state.season ? `${SEASONS[a.sk].nome} · ${fmtDate(a)}` : fmtDate(a);
  return `<article class="card${m ? " mine" : ""}" data-open="${k}" tabindex="0" role="button" aria-label="${esc(a.t)}, ver detalhes" style="--i:${i};view-transition-name:v-${esc(a.sk)}-${esc(a.id)}">
    <div class="card-top"><span class="date">${label}</span>${a.n ? '<span class="badge new">Novo</span>' : '<span class="badge">Continuação</span>'}</div>
    <h3>${esc(a.t)}</h3>
    <p class="sub">${esc(a.g)}${a.st ? " · " + esc(a.st) : ""}</p>
    <p class="syn">${esc(a.s)}</p>
    <div class="card-foot"><span class="svcs">${svcs}</span>${nx ? `<span class="next${isToday(nx.airingAt) ? " today" : ""}" data-next="${k}">${esc(nextText(a))}</span>` : ""}</div>
    <button class="save" data-save="${k}" ${m ? `data-state="${m}"` : ""} aria-label="${m ? "Tirar da Minha lista" : "Guardar na Minha lista"}">${m ? icon.bookmarkOn : icon.bookmark}</button>
  </article>`;
}

function renderGrid() {
  const list = visible();
  const S = season();
  $("count").innerHTML = state.mine ? `Minha lista <span>${list.length}</span>` : `Animes <span>${list.length}</span>`;
  const parts = [
    state.svc && SERVICES[state.svc].name,
    !state.mine && state.day !== null && "estreias de " + DAYS[state.day].toLowerCase(),
    state.fresh && "novos", state.dub && "dublados", state.today && "sai hoje",
    state.q && `“${state.q}”`, state.mine && "todas as temporadas",
  ].filter(Boolean);
  const active = parts.length && (state.svc || state.day !== null || state.fresh || state.dub || state.today || state.q || state.mine);
  $("summary").innerHTML = active ? `${esc(parts.join(" · "))} <button class="clear" data-clear>Limpar</button>`
    : state.today ? "" : "Por data de estreia";
  let empty = "";
  if (!list.length) {
    empty = state.mine && !Object.keys(mine).length
      ? "<strong>Sua lista está vazia</strong>Toque no marcador de um anime para guardar aqui."
      : state.today ? "<strong>Nada hoje</strong>Nenhum episódio desta temporada vai ao ar hoje."
      : "<strong>Nenhum anime encontrado</strong>Tente outro filtro ou outra busca.";
    empty = `<div class="empty">${empty}<br><button class="clear" data-clear>Limpar filtros</button></div>`;
  }
  $("grid").innerHTML = empty || list.map(card).join("");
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

function renderAll() {
  renderSeasons(); renderHero(); renderWeek(); renderRail(); renderFilters(); renderGrid(); renderStatus();
}

/* ---------- Painel de detalhes ---------- */
const sheet = $("sheet");
let sheetKey = null;

function sheetHTML(a) {
  const k = keyOf(a), m = mine[k], al = a.al, nx = al?.nextAiringEpisode;
  const facts = [
    ["Estreia", fmtDate(a)], ["Estúdio", a.st], ["Gênero", a.g],
    ["Episódios", al?.episodes ? String(al.episodes) : nx ? `${nx.episode - 1} no ar` : ""],
    ["Nota no AniList", al?.averageScore ? (al.averageScore / 10).toFixed(1).replace(".", ",") : ""],
    ["Tipo", a.n ? "Novo" : "Continuação"],
  ].filter(([, v]) => v);
  const q = (a.o && a.o.length < 40 ? a.o : a.t.split(" – ")[0]);
  const watch = a.w.length
    ? `<div class="watch">${a.w.map(([s, note]) => `<a href="${SERVICES[s].search}${encodeURIComponent(q)}" target="_blank" rel="noopener"><i style="--c:${SERVICES[s].color}"></i>${SERVICES[s].name}${note ? ` <em>· ${esc(note)}</em>` : ""}${icon.out}</a>`).join("")}</div>`
    : '<p class="none">Sem streaming confirmado no Brasil por enquanto.</p>';
  const ext = al?.siteUrl || `https://myanimelist.net/anime.php?cat=anime&q=${encodeURIComponent((a.o || a.t).split(" – ")[0].slice(0, 100))}`;
  return `
    <div class="sheet-bar">
      <button class="icon-btn" data-share="${k}" aria-label="Copiar link deste anime">${icon.share}</button>
      <button class="icon-btn" data-close aria-label="Fechar">${icon.close}</button>
    </div>
    <div>
      <h2 id="sheet-title" tabindex="-1" autofocus>${esc(a.t)}</h2>
      ${a.o && a.o !== a.t ? `<p class="orig">${esc(a.o)}</p>` : ""}
    </div>
    ${nx ? `<div class="countdown"><div><span>Episódio ${nx.episode} · ${when(nx.airingAt)}, ${clock(nx.airingAt)}</span></div><strong data-until="${nx.airingAt}">${until(nx.airingAt)}</strong></div>` : ""}
    <p class="syn">${esc(a.s)}</p>
    <dl class="facts">${facts.map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    <div class="block"><h3>Onde assistir no Brasil</h3>${watch}${a.dub ? '<span class="dub">Dublagem em português anunciada</span>' : ""}</div>
    <div class="block"><h3>Minha lista</h3>
      <div class="seg" role="group" aria-label="Minha lista">
        <button data-mark="quero" data-key="${k}" aria-pressed="${m === "quero"}">${icon.plus}Quero ver</button>
        <button data-mark="vendo" data-key="${k}" aria-pressed="${m === "vendo"}">${icon.play}Assistindo</button>
      </div>
    </div>
    <a class="ext" href="${esc(ext)}" target="_blank" rel="noopener">Ver pôster e página oficial${icon.out}</a>`;
}

function openSheet(k, { push = true } = {}) {
  const [sk, id] = k.split("/"), a = findAnime(sk, id);
  if (!a) return;
  sheetKey = k;
  $("sheet-body").innerHTML = sheetHTML(a);
  if (!sheet.open) { sheet.classList.remove("closing"); sheet.showModal(); }
  sheet.scrollTop = 0;
  if (push) history.replaceState(null, "", "#" + k);
}
function closeSheet() {
  if (!sheet.open) return;
  const done = () => { sheet.classList.remove("closing"); sheet.close(); };
  if (reduceMotion.matches) done();
  else { sheet.classList.add("closing"); setTimeout(done, 230); }
}
sheet.addEventListener("close", () => { sheetKey = null; history.replaceState(null, "", "#" + state.season); });
sheet.addEventListener("cancel", (e) => { e.preventDefault(); closeSheet(); });
sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });

/* ---------- Minha lista ---------- */
function mark(k, v) {
  if (!v || mine[k] === v) delete mine[k]; else mine[k] = v;
  store.set("as-mine", mine);
  const a = findAnime(...k.split("/"));
  toast(mine[k] ? `${mine[k] === "vendo" ? "Assistindo" : "Quero ver"}: ${a.t.split(" – ")[0]}` : "Removido da Minha lista");
  if (state.mine) swap(renderGrid);
  else {
    const el = document.querySelector(`.card[data-open="${CSS.escape(k)}"]`);
    if (el) {
      el.classList.toggle("mine", !!mine[k]);
      const b = el.querySelector(".save");
      if (mine[k]) b.dataset.state = mine[k]; else delete b.dataset.state;
      b.innerHTML = mine[k] ? icon.bookmarkOn : icon.bookmark;
      b.setAttribute("aria-label", mine[k] ? "Tirar da Minha lista" : "Guardar na Minha lista");
    }
  }
  renderFilters();
  if (sheetKey === k) $("sheet-body").querySelectorAll("[data-mark]").forEach((b) => b.setAttribute("aria-pressed", mine[k] === b.dataset.mark));
}

/* ---------- Ao vivo ---------- */
function live() {
  const k = state.season;
  state.live = "loading"; renderStatus();
  loadLive(k, SEASONS[k].list, k === LATEST)
    .then(() => { if (state.season !== k) return; state.live = "ok"; renderRail(); renderFilters(); swap(renderGrid); renderStatus();
      if (sheetKey) { const x = findAnime(...sheetKey.split("/")); if (x) $("sheet-body").innerHTML = sheetHTML(x); } })
    .catch(() => { if (state.season !== k) return; state.live = "error"; renderStatus(); });
}
setInterval(() => {
  document.querySelectorAll("[data-next]").forEach((el) => {
    const a = findAnime(...el.dataset.next.split("/"));
    if (a) { el.textContent = nextText(a); el.classList.toggle("today", isToday(a.al.nextAiringEpisode.airingAt)); }
  });
  document.querySelectorAll("[data-until]").forEach((el) => { el.textContent = until(+el.dataset.until); });
  if (isCurrent() && state.live === "ok") renderRail();
}, 30000);

/* ---------- Eventos ---------- */
function setSeason(k) {
  if (k === state.season) return;
  state.season = k; state.day = null; state.today = false;
  if (state.mine) state.mine = false;
  history.replaceState(null, "", "#" + k);
  swap(renderAll);
  persist();
  live();
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button, [data-open], a");
  if (!t) return;
  if (t.dataset.season) return setSeason(t.dataset.season);
  if (t.dataset.save !== undefined) { e.stopPropagation(); return mark(t.dataset.save, mine[t.dataset.save] ? null : "quero"); }
  if (t.dataset.mark) return mark(t.dataset.key, t.dataset.mark);
  if (t.dataset.close !== undefined) return closeSheet();
  if (t.dataset.share) {
    const url = location.href.split("#")[0] + "#" + t.dataset.share;
    navigator.clipboard?.writeText(url).then(() => toast("Link copiado"), () => toast(url));
    return;
  }
  if (t.dataset.day) {
    const d = +t.dataset.day;
    state.day = state.day === d ? null : d; state.mine = false;
    swap(() => { renderWeek(); renderFilters(); renderGrid(); });
    $("bar").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth" });
    return;
  }
  if (t.dataset.svc) { state.svc = state.svc === t.dataset.svc ? null : t.dataset.svc; persist(); return swap(() => { renderFilters(); renderGrid(); }); }
  if (t.dataset.f) {
    const f = t.dataset.f;
    state[f] = !state[f];
    if (f === "mine" && state.mine) state.today = false;
    if (f === "today" && state.today) state.mine = false;
    persist();
    return swap(() => { renderWeek(); renderFilters(); renderGrid(); });
  }
  if (t.dataset.clear !== undefined) {
    Object.assign(state, { q: "", day: null, today: false, svc: null, fresh: false, dub: false, mine: false });
    $("q").value = ""; persist();
    return swap(() => { renderWeek(); renderFilters(); renderGrid(); });
  }
  if (t.dataset.open) return openSheet(t.dataset.open);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName) && !sheet.open) { e.preventDefault(); $("q").focus(); }
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".card")) { e.preventDefault(); openSheet(e.target.dataset.open); }
});

let qTimer;
$("q").addEventListener("input", (e) => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 120);
});
$("q").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.target.value = ""; state.q = ""; renderGrid(); } });

addEventListener("hashchange", () => {
  const [k, id] = location.hash.slice(1).split("/");
  if (KEYS.includes(k) && k !== state.season) setSeason(k);
  if (id && keyOf({ sk: k, id }) !== sheetKey) openSheet(`${k}/${id}`, { push: false });
});

addEventListener("scroll", () => document.querySelector(".top").classList.toggle("scrolled", scrollY > 8), { passive: true });

/* ---------- Início ---------- */
renderAll();
live();
{
  const [k, id] = location.hash.slice(1).split("/");
  if (id && KEYS.includes(k)) openSheet(`${k}/${id}`, { push: false });
}
