// "Adicionar ao calendário": evento semanal com o horário do próximo episódio.
// Gera um arquivo .ics (iPhone, Mac, Outlook, Android) ou um link do Google Agenda.

const pad = (n) => String(n).padStart(2, "0");
const utc = (t) => {
  const d = new Date(t * 1000);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
};
const icsText = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
// Linhas do .ics têm no máximo 75 caracteres.
const fold = (line) => line.match(/.{1,73}/gu).join("\r\n ");

// Quantas semanas repetir: até o último episódio, ou 12 se o total não for conhecido.
const remaining = (nx, total) => Math.max(1, Math.min(52, total ? total - nx.episode + 1 : 12));
const services = (a) => a.w.map(([s]) => ({ cr: "Crunchyroll", nf: "Netflix", pv: "Prime Video", dp: "Disney+" }[s])).filter(Boolean).join(", ");
const title = (a) => `${a.t.split(" – ")[0]} · novo episódio`;
const details = (a, nx) =>
  `Episódio ${nx.episode} em diante. Horário da exibição no Japão; no streaming pode sair um pouco depois.` +
  (a.w.length ? `\nOnde assistir no Brasil: ${services(a)}.` : "") +
  `\nhttps://animeseason.com.br/#${a.sk}/${a.id}`;

export function downloadICS(a, nx, total) {
  const start = nx.airingAt, end = start + 30 * 60;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Anime Season//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${a.sk}-${a.id}@animeseason.com.br`,
    `DTSTAMP:${utc(Date.now() / 1000)}`,
    `DTSTART:${utc(start)}`, `DTEND:${utc(end)}`,
    `RRULE:FREQ=WEEKLY;COUNT=${remaining(nx, total)}`,
    fold(`SUMMARY:${icsText(title(a))}`),
    fold(`DESCRIPTION:${icsText(details(a, nx))}`),
    `URL:https://animeseason.com.br/#${a.sk}/${a.id}`,
    "BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", fold(`DESCRIPTION:${icsText(title(a))}`), "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: `${a.id}.ics` });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function googleCalendarURL(a, nx, total) {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: title(a),
    dates: `${utc(nx.airingAt)}/${utc(nx.airingAt + 30 * 60)}`,
    details: details(a, nx),
    recur: `RRULE:FREQ=WEEKLY;COUNT=${remaining(nx, total)}`,
    ctz: "America/Sao_Paulo",
  });
  return "https://calendar.google.com/calendar/render?" + p.toString();
}
