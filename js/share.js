// Levar a Minha lista para outro aparelho sem cadastro: a lista vai dentro do próprio link.
// Formato: https://animeseason.com.br/#lista=<base64url de {v:1, m:{...}, p:{...}}>

import { SITE } from "./config.js";

const toB64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function exportLink(mine, progress) {
  const base = location.protocol === "https:" ? location.origin + location.pathname : SITE;
  return `${base}#lista=${toB64(JSON.stringify({ v: 1, m: mine, p: progress }))}`;
}

export function readImport(hash) {
  const m = /^#lista=([\w-]+)$/.exec(hash || "");
  if (!m) return null;
  try {
    const data = JSON.parse(fromB64(m[1]));
    if (!data || typeof data.m !== "object") return null;
    const ok = (v) => v === "quero" || v === "vendo";
    const clean = { m: {}, p: {} };
    for (const [k, v] of Object.entries(data.m)) if (typeof k === "string" && k.length < 80 && ok(v)) clean.m[k] = v;
    for (const [k, v] of Object.entries(data.p || {})) if (Number.isInteger(v) && v > 0 && v < 5000) clean.p[k] = v;
    return Object.keys(clean.m).length ? clean : null;
  } catch {
    return null;
  }
}
