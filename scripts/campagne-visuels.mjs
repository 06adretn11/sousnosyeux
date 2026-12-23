// =====================================================================
// scripts/campagne-visuels.mjs — VISUELS des publications pilotes de campagne (dossier docs/growth/DOSSIER_CAMPAGNE_PARIS_19_12.md).
//
// Rend des carrousels 1080 × 1350 avec LE gabarit Instagram de SNY (scripts/lib/instagram-visuel.mjs : htmlVisuel + rendreVisuel),
// sans nouvelle mise en page ni nouvelle chaîne. Chaque texte affiché est COPIÉ des pages éditoriales publiées
// (data/pages-editoriales/paris.json, ressources-parents.json) ou d'une liste fixe de libellés (titres de carrousel, signature) :
// rien n'est rédigé ici. Un texte qui ne tient pas est REFUSÉ par le gabarit (jamais coupé).
//
// AUCUNE PUBLICATION : ce script écrit des PNG dans docs/growth/visuels-campagne-paris/ pour relecture. Ni Buffer, ni Meta, ni Telegram, ni base.
//
//   node scripts/campagne-visuels.mjs            rend P1, P2, P3
//   node scripts/campagne-visuels.mjs --pilote P2
// =====================================================================
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { htmlVisuel, rendreVisuel, SIGNATURE } from './lib/instagram-visuel.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../data/pages-editoriales/${f}`, import.meta.url), 'utf8'));
const paris = lire('paris.json'), parents = lire('ressources-parents.json');
const SORTIE = new URL('../docs/growth/visuels-campagne-paris/', import.meta.url);
const COUL = { proposition: '#E63946', recommandation: '#457B9D', loi: '#2D6A4F', reste: '#D97706', parents: '#457B9D', urgence: '#E63946' };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const dateFr = (iso) => { const [a, m, j] = iso.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`; };
const NOTE_CAUSALITE = paris.suivi.note.split(' : ')[0] + '.';   // « Mettre côte à côte une demande et une décision ne signifie pas que l’une a causé l’autre. »

const vue = ({ kicker, titre, sousTitre = '', libelle, couleur, faits = [], contexte = [], reserves = [], sources = [] }) =>
  ({ kicker, commune: titre, departement: null, etablissement: sousTitre, libelle, qualif: null, faits, contexte, reserves, sources, signature: SIGNATURE, couleur });
const src = (s) => `${s.media}${s.publie_le ? ` · ${dateFr(s.publie_le)}` : ''}`;

/** Une proposition suivie → 4 vues : proposition, suites (une par suite), ce qui reste. */
function carrouselSuivi(id, { kicker, titre }) {
  const it = paris.suivi.items.find((x) => x.id === id);
  if (!it) throw new Error(`item de suivi introuvable : ${id}`);
  const vues = [vue({ kicker, titre, sousTitre: it.theme, libelle: `Proposition · ${dateFr(it.proposition.date)}`, couleur: COUL.proposition,
    faits: [`${it.proposition.acteur}. ${it.proposition.texte}`], sources: it.proposition.sources.map(src) })];
  for (const s of it.suites) {
    const loi = s.nature === 'loi_adoptee';
    vues.push(vue({ kicker, titre, sousTitre: it.theme, libelle: `${loi ? 'Loi adoptée' : s.nature === 'recommandation' ? 'Recommandation' : 'Annonce'} · ${dateFr(s.date)}`,
      couleur: loi ? COUL.loi : COUL.recommandation, faits: [`${s.acteur}. ${s.texte}`], reserves: loi ? ['Non promulguée au 19 décembre 2026.'] : [], sources: s.sources.map(src) }));
  }
  vues.push(vue({ kicker, titre, sousTitre: it.theme, libelle: 'Ce qui reste à vérifier', couleur: COUL.reste, faits: [it.reste], reserves: [NOTE_CAUSALITE],
    sources: ['sousnosyeux.org/territoires/paris/#suivi'] }));
  return vues;
}

const PILOTES = {
  // P1 — valoriser un collectif : la priorité « fichier national transverse » de SOS Périscolaire, jusqu'au texte adopté.
  P1: () => carrouselSuivi('fichier', { kicker: 'Paris · des propositions aux suites', titre: 'Fichier national' }),
  // P2 — utilité immédiate pour les parents : les cinq sujets de la page Ressources parents, puis vers qui se tourner.
  P2: () => {
    const k = 'Ressources pour les parents', t = parents.themes;
    // Numéro + numéro alternatif quand la page l'écrit dans le détail (« ou le 112 ») : la vue dit « 17 ou 112 », comme la page.
    const numero = (c) => `${c.valeur}${/\b112\b/.test(c.detail ?? '') && c.valeur !== '112' ? ' ou 112' : ''}`;
    const urgence = parents.vers_qui.situations.slice(0, 2).map((s) => `${s.titre} : ${s.contacts.map(numero).join(' · ')}.`);
    return [
      vue({ kicker: k, titre: '5 sujets', sousTitre: t.titre, libelle: 'École · crèche · centre de loisirs', couleur: COUL.parents, faits: [parents.preparer.intro],
        sources: ['sousnosyeux.org/ressources/parents/', 'Grilles détaillées : protegernosenfants.fr'] }),
      ...t.items.map((x, i) => vue({ kicker: k, titre: `${i + 1} / 5`, sousTitre: x.titre, libelle: 'Une question à poser', couleur: COUL.parents, faits: [x.texte],
        sources: ['sousnosyeux.org/ressources/parents/'] })),
      vue({ kicker: k, titre: 'En cas d’inquiétude', sousTitre: parents.vers_qui.intro, libelle: 'Vers qui se tourner', couleur: COUL.urgence, faits: urgence, reserves: [t.limite],
        sources: ['sousnosyeux.org/ressources/parents/#vers-qui'] }),
    ];
  },
  // P3 — suivre une proposition jusqu'à ses suites : contrôle « permanent, quasi annuel » (Innocence en Danger) → recommandation → loi.
  P3: () => carrouselSuivi('controle-annuel', { kicker: 'Paris · des propositions aux suites', titre: 'Contrôle annuel' }),
};

const choix = process.argv.includes('--pilote') ? [process.argv[process.argv.indexOf('--pilote') + 1]] : Object.keys(PILOTES);
mkdirSync(SORTIE, { recursive: true });
const index = ['# Visuels des publications pilotes (relecture, non publiés)', '', 'Rendus par `node scripts/campagne-visuels.mjs` avec le gabarit Instagram de SNY (1080 × 1350). Textes copiés des pages publiées. **Aucune publication.**', ''];
let refus = 0;
for (const p of choix) {
  const vues = PILOTES[p]();
  index.push(`## ${p}`, '');
  for (const [i, spec] of vues.entries()) {
    const nom = `${p}-${String(i + 1).padStart(2, '0')}.png`;
    try {
      const { png, fit } = await rendreVisuel({ html: htmlVisuel(spec) });
      writeFileSync(new URL(nom, SORTIE), png);
      index.push(`- ![${p} vue ${i + 1}](${nom}) \`${nom}\` · ${spec.libelle} · corps ${fit.k} · empreinte ${createHash('sha256').update(png).digest('hex').slice(0, 12)}`);
      console.log(`✅ ${nom} (corps ${fit.k})`);
    } catch (e) { refus++; index.push(`- ❌ ${nom} REFUSÉ : ${e.message}`); console.log(`❌ ${nom} : ${e.message}`); }
  }
  index.push('');
}
writeFileSync(new URL('README.md', SORTIE), index.join('\n') + '\n');
if (refus) process.exit(1);
