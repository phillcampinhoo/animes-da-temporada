import { GOATCOUNTER } from "./config.js";

// Página "Sobre e avisos legais": botão para apagar os dados guardados no navegador.
const btn = document.getElementById("wipe");
const msg = document.getElementById("wipe-msg");

btn?.addEventListener("click", () => {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith("as-")).forEach((k) => localStorage.removeItem(k));
    if ("caches" in window) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k)));
    msg.textContent = "Pronto, seus dados deste site foram apagados.";
  } catch {
    msg.textContent = "Não foi possível apagar. Limpe os dados do site nas configurações do navegador.";
  }
});

addEventListener("scroll", () => document.querySelector(".top").classList.toggle("scrolled", scrollY > 8), { passive: true });

// Mostra o aviso do contador de visitas só quando ele estiver ligado, e carrega o contador.
if (GOATCOUNTER) {
  document.getElementById("analytics").hidden = false;
  const s = document.createElement("script");
  s.async = true; s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = `https://${GOATCOUNTER}.goatcounter.com/count`;
  document.head.append(s);
}
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
