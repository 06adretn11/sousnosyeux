// scripts/lib/ancres-articles.mjs — ancres stables posées AU RENDU dans un article publié. Module PUR.
// La version figée et son empreinte ne sont jamais modifiées : on insère un repère vide devant un intertitre, sans toucher au texte.
// Intertitre absent ou en double (nouvelle version) : aucune ancre posée ; scripts/qa/test-acces-directs.mjs le signale.
export const ANCRES = Object.freeze({
  'apres-plainte-violences-enfant': [{ id: 'message-apres-plainte', intertitre: 'Un message à adapter' }],
});

export function poserAncres(slug, html) {
  let h = html;
  for (const { id, intertitre } of ANCRES[slug] ?? []) {
    if (h.includes(`id="${id}"`)) continue;
    const trouves = [...h.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/g)].filter((m) => m[1].trim() === intertitre);
    if (trouves.length !== 1) continue;
    const i = trouves[0].index;
    h = `${h.slice(0, i)}<span class="d-ancre" id="${id}"></span>\n${h.slice(i)}`;
  }
  return h;
}
