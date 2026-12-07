// =====================================================================
// scripts/referentiel/trace.mjs — trace de décision normalisée, versée dans les journaux EXISTANTS (telegram_journal.details via journaliser()).
// Aucun nouveau journal, aucun contenu éditorial, aucune donnée personnelle : identifiants, codes, versions. PURE (lit seulement l'environnement CI).
//
//   objet · surface · composant + version (commit) · version de doctrine (registre) · règle(s) · résultat · motif(s) · preuve · action suivante · décision humaine
// =====================================================================
import { createHash } from 'node:crypto';
import { EVALUATIONS } from './evaluations.mjs';
import { expliquer } from '../lib/motifs.mjs';

/** Version de doctrine = empreinte des décisions évaluées du registre : change dès qu'une décision est réévaluée. */
export const VERSION_DOCTRINE = createHash('sha256').update(Object.entries(EVALUATIONS).sort().map(([id, e]) => `${id}:${e.empreinte}`).join('|')).digest('hex').slice(0, 10);

/**
 * @param {{objet:string, surface:string, composant:string, resultat:string, motifs?:string[], preuve?:string|null, decision_humaine?:string|null}} d
 * @returns {object} champ `details` du journal (les clés existantes de l'appelant sont conservées par celui-ci)
 */
export function trace({ objet, surface, composant, resultat, motifs = [], preuve = null, decision_humaine = null }) {
  const ex = [...new Set((motifs || []).filter(Boolean))].map(expliquer);
  return {
    trace: {
      objet, surface, composant,
      version_composant: (process.env.GITHUB_SHA || '').slice(0, 7) || null,
      version_doctrine: VERSION_DOCTRINE,
      regles: [...new Set(ex.map((x) => x.regle))],
      resultat,
      motifs: ex.map((x) => x.code),
      preuve,
      suite: ex[0]?.correction ?? null,
      decision_humaine,
    },
  };
}
