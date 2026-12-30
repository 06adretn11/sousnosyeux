// Contributions publiques rattachées à un contenu (data/contributions-editoriales.json). Seul le statut « publie » est servi.
// SNY_APERCU_CONTRIBUTIONS=1 : build de REVUE, montre aussi les « à valider » avec leur bandeau. Jamais défini en production.
import magasin from '../../../data/contributions-editoriales.json';
import { defautsMagasin, pourDestination } from '../../../scripts/lib/contributions-publiees.mjs';

const defauts = defautsMagasin(magasin);
if (defauts.length) throw new Error(`data/contributions-editoriales.json non conforme : ${defauts.join(' ; ')}`); // échec fermé
export const apercuContributions = process.env.SNY_APERCU_CONTRIBUTIONS === '1';
export const contributionsDe = (objet: string): any[] => pourDestination(magasin, objet, { apercu: apercuContributions });
