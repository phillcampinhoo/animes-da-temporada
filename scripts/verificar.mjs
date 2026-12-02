// Verificação semanal: compara js/data.js com o AniList e escreve um relatório em Markdown.
// Usado pela GitHub Action em .github/workflows/verificar.yml. Para rodar à mão: node scripts/verificar.mjs
import { writeFileSync } from "node:fs";
import { SEASONS } from "../js/data.js";
import { all, attach, norm, SEASON } from "../js/anilist.js";

const KEYS = Object.keys(SEASONS);
const CURRENT = KEYS.filter((k) => !SEASONS[k].upcoming).pop();
const check = KEYS.filter((k) => k === CURRENT || SEASONS[k].upcoming);
const iso = (s) => (s?.year && s?.month ? `${s.year}-${String(s.month).padStart(2, "0")}${s.day ? "-" + String(s.day).padStart(2, "0") : ""}` : null);
const days = (a, b) => Math.round((new Date(a + "T12:00:00Z") - new Date(b + "T12:00:00Z")) / 864e5);

let report = `# Verificação semanal dos animes\n\nGerado em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (horário de Brasília), comparando \`js/data.js\` com o AniList.\n`;
let problems = 0;

for (const k of check) {
  const S = SEASONS[k], [mon, yr] = k.split("-");
  const media = await all({ s: SEASON[mon], y: +yr }, 4);
  const list = S.list.map((a) => ({ ...a }));
  attach(list, media);

  const missing = list.filter((a) => !a.al);
  const dateDiff = list.filter((a) => {
    const start = iso(a.al?.startDate);
    return start && start.length === 10 && a.d.length === 10 && Math.abs(days(a.d, start)) > 3;
  });
  const dayNow = list.filter((a) => a.d.length === 7 && iso(a.al?.startDate)?.length === 10);
  const ours = new Set(list.filter((a) => a.al).map((a) => a.al.id));
  const notListed = media
    .filter((m) => !ours.has(m.id) && (m.popularity || 0) >= 15000)
    .slice(0, 15);

  report += `\n## ${S.nome}${S.upcoming ? " (em breve)" : ""}\n`;
  if (!missing.length && !dateDiff.length && !dayNow.length && !notListed.length) { report += "\nTudo certo. ✅\n"; continue; }
  if (dayNow.length) {
    problems += dayNow.length;
    report += `\n### Data anunciada no Japão (no site está só o mês)\n` + dayNow.map((a) => `- **${a.t}**: no AniList, estreia em ${iso(a.al.startDate)}. Confira a data no Brasil.`).join("\n") + "\n";
  }
  if (dateDiff.length) {
    problems += dateDiff.length;
    report += `\n### Datas diferentes (mais de 3 dias)\n` + dateDiff.map((a) => `- **${a.t}**: no site ${a.d}, no AniList ${iso(a.al.startDate)} (no Japão). Pode ser só a diferença do streaming.`).join("\n") + "\n";
  }
  if (missing.length) {
    problems += missing.length;
    report += `\n### Não encontrados no AniList\nPode ser só o nome diferente; esses ficam sem horário e nota no site.\n` + missing.map((a) => `- ${a.t}${a.o ? ` (${a.o})` : ""}`).join("\n") + "\n";
  }
  if (notListed.length) {
    problems += notListed.length;
    report += `\n### Populares no AniList que não estão no site\n` + notListed.map((m) => `- [${m.title.english || m.title.romaji}](${m.siteUrl}) · ${m.popularity.toLocaleString("pt-BR")} pessoas acompanham${iso(m.startDate) ? ` · estreia ${iso(m.startDate)}` : ""}`).join("\n") + "\n";
  }
}

report += `\n---\nEste aviso é atualizado automaticamente toda segunda-feira. Para rodar agora: aba **Actions → Verificação semanal → Run workflow**.\n`;
writeFileSync("relatorio.md", report);
writeFileSync(process.env.GITHUB_OUTPUT || "/dev/null", `problems=${problems}\n`, { flag: "a" });
console.log(report);
