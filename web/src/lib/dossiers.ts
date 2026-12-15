// =====================================================================
// web/src/lib/dossiers.ts — garde commune des routes qui servent un dossier éditorial PUBLIÉ :
//   /territoires/<slug>/ (territoires/[hub].astro) et les routes dédiées déclarées par `chemin` (territoires/paris/[dossier].astro).
// =====================================================================
import { chargerHub } from './hub-matiere';
import { idsAffichables } from './territoires';
import { fichePubliee } from './fiche';
import { dossierARouteDediee } from '../../../scripts/lib/qualification-hubs.mjs';

/** Le dossier porte-t-il un GO consigné (`dossier_editorial.statut === 'publie'`) ? */
export const dossierPublie = (slug: string): boolean => { try { return chargerHub(slug).matiere.dossier_editorial?.statut === 'publie'; } catch { return false; } };

/**
 * Aucune disparition silencieuse : une affaire « hors périmètre » qui n'était lisible que sur l'ancienne page (sans fiche approuvée) bloque le build
 * tant que sa fiche n'est pas publique — publier le dossier sans elle retirerait sa matière du site (échec fermé, message explicite).
 */
export function gardeDossierPublie(slug: string): any {
  const de = chargerHub(slug).matiere.dossier_editorial;
  // Un dossier à route dédiée (`chemin`) ne remplace plus la page du territoire de même slug : celle-ci reste servie avec sa matière (ex. Lagon,
  // FR-2026-0016, sur /territoires/paris-11e/). Rien ne disparaît, donc rien ne bloque. Sans route dédiée, la garde s'applique comme avant.
  if (dossierARouteDediee(slug)) return de;
  const orphelines = (de.hors_perimetre ?? []).map((h: any) => h.case_id).filter((id: string) => idsAffichables([id]).length && !fichePubliee(id));
  if (orphelines.length) throw new Error(`[territoires] dossier « ${slug} » publié alors que ${orphelines.join(', ')} (hors périmètre) n'a pas de fiche publique : approuver d'abord sa fiche (scripts/proposer-fiche.mjs), sinon sa matière disparaîtrait du site`);
  return de;
}
