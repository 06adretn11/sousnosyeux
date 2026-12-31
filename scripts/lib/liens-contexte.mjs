// scripts/lib/liens-contexte.mjs — lien de contexte d'une fiche vers la page Paris. Module PUR.
// Règle générale (aucun identifiant d'affaire) : Paris intra-muros, et seulement si la fiche n'a encore ni accès territorial ni dossier lié.
//   animateur périscolaire → suivi des mesures du périscolaire, sujet même de cette page ;
//   autre rôle ou autre structure → liste neutre des affaires parisiennes : les mesures municipales du périscolaire ne sont jamais présentées comme les concernant.
import { estParisIntraMuros } from './pages-editoriales.mjs';

export function lienContexteParis(c, { dejaRelie = false, page = null, suivi = false } = {}) {
  if (!page || dejaRelie || !estParisIntraMuros(c)) return null;
  return c.role_mis_en_cause === 'animateur périscolaire' && suivi
    ? { type: 'suivi', href: `${page}#suivi`, libelle: 'Périscolaire à Paris : suivre les mesures annoncées et ce qui reste à vérifier' }
    : { type: 'liste', href: `${page}#affaires`, libelle: 'Voir les affaires documentées à Paris' };
}
