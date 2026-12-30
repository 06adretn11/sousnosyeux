// =====================================================================
// scripts/lib/lecture-muse.mjs — CE QUE MUSE A RÉELLEMENT LU d'une publication : légende, visuels du carrousel, son de la vidéo. Fonctions PURES.
//
// Champ FACULTATIF `lecture` d'une publication (schéma v1 inchangé : les lecteurs actuels ignorent un champ inconnu). Absent ou mal formé ⇒ couverture INCONNUE :
// la publication reste traitée comme aujourd'hui, avec son avertissement. PARTIELLE ⇒ jamais « prête » : l'éditeur ouvre l'original.
// Une lecture complète dit ce qui a été VU, pas que c'est vrai, ni que l'identité du compte est établie.
// Les textes lus (légende, visuels, transcription) sont de la matière PRIVÉE : jamais journalisés, jamais écrits en base, jamais publiés tels quels.
// =====================================================================
export const SUPPORTS = Object.freeze(['image', 'carrousel', 'video', 'mixte']);
const entier = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const texte = (v, max) => (typeof v === 'string' && v.trim() && v.length <= max ? v.normalize('NFC').trim() : null);
/** @returns {{ couverture:'COMPLETE'|'PARTIELLE'|'INCONNUE', manques:string[], textes:{ origine:string, texte:string }[] }} */
export function lireCouverture(l) {
  const inconnue = { couverture: 'INCONNUE', manques: [], textes: [] };
  if (!l || typeof l !== 'object' || Array.isArray(l) || !SUPPORTS.includes(l.support)) return inconnue;
  const manques = [], textes = [];
  if (l.legende?.presente !== false) { const t = texte(l.legende?.texte, 2500); if (t) textes.push({ origine: 'légende', texte: t }); else manques.push('légende non relevée'); }
  if (['image', 'carrousel', 'mixte'].includes(l.support)) {
    const v = l.visuels ?? {}; if (!entier(v.total, 40) || !v.total || !entier(v.lus, 40) || v.lus > v.total) return inconnue;
    if (v.lus < v.total) manques.push(`${v.lus} visuel(s) lu(s) sur ${v.total}`);
    for (const x of Array.isArray(v.textes) ? v.textes.slice(0, 40) : []) { const t = texte(x?.texte, 2500); if (t && entier(x.rang, v.total)) textes.push({ origine: `visuel ${x.rang}`, texte: t }); }
  }
  if (['video', 'mixte'].includes(l.support)) {
    const a = l.audio ?? {};
    if (a.parole === true) {
      // Extraits exacts et horodatés de préférence à la transcription intégrale (minimisation) : ils suffisent à vérifier une citation.
      const t = texte(a.transcription, 20000); if (t) textes.push({ origine: 'son', texte: t });
      for (const x of Array.isArray(a.extraits) ? a.extraits.slice(0, 5) : []) { const e = texte(x?.texte, 400); if (e) textes.push({ origine: 'son' + (/^\d{1,2}:\d{2}$/.test(x.debut ?? '') ? ' à ' + x.debut : ''), texte: e }); }
      if (!textes.some((x) => x.origine.startsWith('son'))) manques.push('paroles non relevées');
      if (a.complet !== true) manques.push('écoute complète non attestée');
      if (!['ecoute', 'sous_titres'].includes(a.methode)) manques.push('mode de lecture du son non précisé');
    }
    else if (a.parole !== false) manques.push('son non écouté');
  }
  return { couverture: manques.length ? 'PARTIELLE' : 'COMPLETE', manques, textes };
}
/** Passages entre guillemets d'un texte proposé. */
export const citationsDe = (t) => [...String(t ?? '').matchAll(/[«“"]\s*([^»”"]{2,600}?)\s*[»”"]/gu)].map((m) => m[1].replace(/[\s.,;:!?…]+$/u, ''));
/** Le relevé renvoie à une image ou à un propos filmé : ce contenu est NÉCESSAIRE à la proposition. */
const RENVOI = /\b(?:dans (?:la|sa|une|cette) vid[ée]o|sur (?:le visuel|l['’]image|l['’]affiche|une affiche|un visuel)|\u00e0 l['’]image|face cam[ée]ra|t[ée]moignage (?:vid[ée]o|film[ée])|(?:propos|intervention) film[ée]e?s?)\b/iu;
export const renvoieAuVisuel = (synthese) => RENVOI.test(String(synthese ?? '').replace(/\([^)]*\)/g, ' '));
/** Une citation n'est recevable que retrouvée MOT POUR MOT dans ce qui a été lu. @returns {string|null} son origine */
export function origineCitation(citation, lu) {
  const n = (s) => String(s).normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase(); const c = n(citation);
  return c.length < 3 ? null : lu.textes.find((t) => n(t.texte).includes(c))?.origine ?? null;
}
