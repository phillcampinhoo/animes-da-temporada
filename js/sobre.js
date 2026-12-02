// Página "Sobre e avisos legais": botão para apagar os dados guardados no navegador.
const btn = document.getElementById("wipe");
const msg = document.getElementById("wipe-msg");

btn?.addEventListener("click", () => {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith("as-")).forEach((k) => localStorage.removeItem(k));
    msg.textContent = "Pronto, seus dados deste site foram apagados.";
  } catch {
    msg.textContent = "Não foi possível apagar. Limpe os dados do site nas configurações do navegador.";
  }
});

addEventListener("scroll", () => document.querySelector(".top").classList.toggle("scrolled", scrollY > 8), { passive: true });
