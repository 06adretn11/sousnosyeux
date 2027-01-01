// =====================================================================
// scripts/qa/test-lexique.mjs — deux défauts du filtre déterministe, mesurés sur cas réels.
//
//   1. « agressée sexuellement » (forme du témoignage de la victime) n'était pas reconnu :
//      le signal France 3 / collège d'Amiens (01/10/2026) était rejeté STRUCTURE_SANS_FAIT.
//   2. « viol » était cherché en sous-chaîne : « violent », « violemment », « hyperviolent »
//      déclenchaient un fait grave (et, par accident, « violences sexuelles » n'était reconnu
//      que grâce à ce défaut — il est désormais nommé).
//
// Usage : node scripts/qa/test-lexique.mjs
// =====================================================================
import { readFileSync } from 'node:fs';
import { filtrer } from '../lib/capteurs.mjs';
import { GRILLE, STRUCTURES, FAITS, COMPLEMENTS } from '../lib/discovery-presse.mjs';

let ko = 0;
const verifie = (nom, cond, detail = '') => {
  console.log(`${cond ? '  ✅' : '  ❌'} ${nom}${cond ? '' : ' — ' + detail}`);
  if (!cond) ko++;
};

// ── Cas réel : France 3 Hauts-de-France, 1er octobre 2026 ───────────────
const amiens = {
  title: 'TÉMOIGNAGE. Agressée sexuellement dans son collège par un professeur, une adolescente et sa mère se confient sur leur combat',
  excerpt: "Alors que sa fille de 14 ans aurait été agressée sexuellement par un professeur de son collège à Amiens, une mère de famille tente tout pour qu'elle puisse continuer à étudier.",
};
verifie('Amiens (titre + extrait) → CANDIDATE', filtrer(amiens).decision === 'CANDIDATE', JSON.stringify(filtrer(amiens)));
verifie('Amiens (titre seul, comme discovery-quotidien) → CANDIDATE', filtrer({ title: amiens.title }).decision === 'CANDIDATE');

// ── 1. formes d'« agressée sexuellement » ──────────────────────────────
for (const t of ['une élève agressée sexuellement au collège', 'un enfant agressé sexuellement à la crèche', 'des fillettes agressées sexuellement à l’école']) {
  verifie(`reconnu : « ${t} »`, filtrer({ title: t }).faits.some((f) => f.startsWith('agress') && f.endsWith('sexuellement')));
}

// ── 2. « viol » = un mot, pas un préfixe ───────────────────────────────
verifie('« viol » reconnu comme mot', filtrer({ title: 'Un viol dans une école maternelle' }).faits.includes('viol'));
verifie('« viols » reconnu', filtrer({ title: 'Procès pour viols à la crèche' }).faits.includes('viols'));
verifie('« violée » reconnu (forme dérivée listée)', filtrer({ title: 'une élève violée par son professeur' }).faits.includes('violee'));
verifie('« violeur » reconnu', filtrer({ title: 'un violeur présumé arrêté près d’une école' }).faits.includes('violeur'));
for (const t of ['Un violent accident entre deux voitures', 'une rixe violente devant le lycée', 'des élèves frappent violemment un surveillant', 'blocage hyperviolent devant le collège']) {
  const f = filtrer({ title: t });
  verifie(`« ${t} » ne déclenche pas « viol »`, !f.faits.some((x) => /^viol/.test(x)), JSON.stringify(f.faits));
}

// ── Non-régression : ce qui était reconnu l'est toujours ───────────────
verifie('« violences sexuelles » reconnu comme fait grave (R2)', filtrer({ title: 'Violences sexuelles sur 22 enfants : un intervenant en maternelle accusé' }).decision === 'CANDIDATE');
verifie('« agression sexuelle » reconnu', filtrer({ title: 'agression sexuelle dans une crèche' }).faits.includes('agression sexuelle'));
verifie('« violences » restent un fait (R1 avec structure)', filtrer({ title: 'Violences dans une école maternelle' }).decision === 'CANDIDATE');
verifie('rejet inchangé : fait sans mineur ni structure', filtrer({ title: 'Une femme enceinte retrouvée morte' }).decision === 'REJECT');

// ── 3. couverture : chaque type de structure du périmètre officiel a au moins une requête (30/12/2026, Riaumont jamais ramené) ──
const schema = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');
const types = [...(/create type type_structure as enum \(([^)]*)\)/.exec(schema)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
const TERME = { 'élémentaire': 'école primaire', autre: 'village d\'enfants' };
verifie('types lus dans le schéma', types.length === 9, types.join());
for (const t of types) verifie(`type « ${t} » recherché`, GRILLE.some((q) => q.includes(TERME[t] ?? t)));
for (const t of ['colonie de vacances', "foyer de l'enfance", "aide sociale à l'enfance", 'IME', 'pensionnat']) verifie(`« ${t} » recherché`, GRILLE.some((q) => q.includes(t)));
verifie('les 15 requêtes historiques sont conservées, en tête ; grille sans doublon, au plus 30 requêtes', STRUCTURES.length * FAITS.length === 15 && GRILLE.slice(0, 15).every((q, i) => q === `${STRUCTURES[Math.floor(i / 3)]} ${FAITS[i % 3]}`) && new Set(GRILLE).size === GRILLE.length && GRILLE.length <= 30, String(GRILLE.length));
verifie('aucun nom de lieu ni d\'affaire dans les requêtes', !/riaumont|liévin|paris|bétharram/i.test(Object.values(COMPLEMENTS).flat().join(' ')));
// Titres de presse réels (décembre 2026) et formes voisines : l'établissement est reconnu comme structure, pas seulement par « mineurs ».
for (const t of ['Village d’enfants de Riaumont : six religieux jugés pour des violences', 'Un éducateur de la maison d’enfants suspendu après une plainte', 'Violences au pensionnat : une enquête ouverte', 'Un directeur de séjour de vacances condamné', 'Foyer éducatif : deux éducateurs mis en examen']) verifie(`structure reconnue : « ${t} »`, filtrer({ title: t }).regle === 'R1_STRUCTURE_x_FAIT', JSON.stringify(filtrer({ title: t })));
verifie('« violences aggravées sur mineurs » sans structure nommée → CANDIDATE', filtrer({ title: 'Six religieux jugés pour violences aggravées sur mineurs' }).decision === 'CANDIDATE');
// Périmètre inchangé : ces voisins restent dehors.
for (const t of ['Un foyer d’incendie dans un village', 'Le foyer rural fête ses 50 ans', 'Un village vacances ouvre ses portes', 'Violences conjugales : un homme condamné']) verifie(`toujours rejeté : « ${t} »`, filtrer({ title: t }).decision === 'REJECT', JSON.stringify(filtrer({ title: t })));

console.log(ko ? `\nLEXIQUE_FAILED — ${ko} échec(s)` : '\nLEXIQUE_OK');
process.exit(ko ? 1 : 0);
