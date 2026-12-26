// =====================================================================
// scripts/lib/digest-ecartes.mjs — DIGEST DES ÉLÉMENTS ÉCARTÉS par la maintenance (GO d'Adrien du 26/12/2026).
//
// But : pouvoir CHALLENGER les décisions de la maintenance. Par motif d'écartement : un compteur et quelques exemples
// (titre court masqué + média + affaire), y compris les éléments institutionnels écartés. Fonctions PURES (aucune base, aucun réseau).
//
// Où il vit (aucun nouveau workflow, aucune nouvelle alerte) :
//   · maintenance-cycle.mjs le calcule à chaque passage, affiche les COMPTEURS dans son journal (public) et range le digest du jour
//     dans la table clé/valeur existante `discovery_etat` (clé `digest-ecartes:AAAA-MM-JJ`) ;
//   · le rapport éditorial du lundi (scripts/referentiel/rapport-hebdo.mjs, section C) agrège les 7 derniers jours.
//
// Dépôt PUBLIC : un titre de presse peut nommer une personne. Le titre court est donc MASQUÉ (fail closed) : toute suite de mots
// à majuscule hors début de titre, hors commune et hors nom d'établissement de l'affaire devient « […] ». Jamais d'URL, jamais d'extrait de corps.
// =====================================================================

const aplat = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const DIGEST_VERSION = 'digest-ecartes-0.1.0';
const EXEMPLES_PAR_MOTIF = 3;
const LONGUEUR_TITRE = 80;

// Réponse publique dans un titre (même lexique que la forme « institution » de routage-veille) : sert à compter à part les éléments institutionnels écartés.
const REPONSE = /\b(?:mairie|maire|ville|municipal\w*|conseil|elus?|parents?|familles?|reunion|mesures?|soutiens?|cellule|psycholog\w*|formation|controles?|inspection|collectif|rassembl\w*|mobilis\w*|rectorat|prefecture|ministre)\b/;
export const estInstitutionnel = (titre, via = null) => via === 'institution' || REPONSE.test(aplat(titre));

/** Titre court, sans média ni nom propre non attendu (fail closed). */
export function titreCourt(titre, fiche = {}) {
  const t = String(titre || '').replace(/\s+-\s+[^-]{2,60}$/, '').replace(/\s+/g, ' ').trim();
  const permis = new Set(aplat(`${fiche.commune || ''} ${fiche.etablissement || ''} Paris Ville Mairie Conseil Sénat Etat État Education Éducation nationale`).split(/[^a-z0-9]+/).filter((x) => x.length > 1));
  let premier = true;
  const masque = t.split(/(\s+)/).map((m) => {
    if (/^\s+$/.test(m)) return m;
    const nu = m.replace(/^[«"“'(\[]+|[»"”',.:;!?)\]]+$/g, '');
    const estMaj = /^[A-ZÀ-Ý]/.test(nu) && !/^[A-ZÀ-Ý0-9]{2,}$/.test(nu);   // sigles (BPM, SDJES) conservés
    const garde = premier || !estMaj || nu.split(/[-']/).every((p) => !p || permis.has(aplat(p)));
    if (nu) premier = /[:.!?»]$/.test(m);   // après « : » un mot à majuscule peut commencer une phrase
    return garde ? m : '[…]';
  }).join('').replace(/(?:\[…\]\s*){2,}/g, '[…] ');
  return masque.length > LONGUEUR_TITRE ? `${masque.slice(0, LONGUEUR_TITRE - 1).trim()}…` : masque;
}

/**
 * Digest d'un passage à partir du `detail` du cycle par claim.
 * @param {Array} detail  [{ case_id, sorties: [{ ecartes: [{ route, regle, titre, media, published, via }] } | { claim: {...} }] }]
 * @param {Map|Array} fiches  case_id → fiche (commune, etablissement) — pour le masquage
 * @returns {{ version, motifs: Object<string,{n:number, institutionnels:number, exemples:Array}>, total:number, institutionnels:number }}
 */
export function digestEcartes(detail = [], fiches = []) {
  const parId = fiches instanceof Map ? fiches : new Map((fiches || []).map((f) => [f.case_id, f]));
  const motifs = {};
  const noter = (motif, { case_id, titre, media, published, via }) => {
    const m = (motifs[motif] ||= { n: 0, institutionnels: 0, exemples: [] });
    const inst = estInstitutionnel(titre, via);
    m.n++; if (inst) m.institutionnels++;
    // Les exemples institutionnels passent d'abord : ce sont eux que le digest doit rendre contestables.
    const ex = { affaire: case_id, media: media || null, date: published || null, titre: titreCourt(titre, parId.get(case_id) || {}), ...(inst ? { institutionnel: true } : {}) };
    if (m.exemples.length < EXEMPLES_PAR_MOTIF) m.exemples.push(ex);
    else if (inst) { const i = m.exemples.findIndex((x) => !x.institutionnel); if (i >= 0) m.exemples[i] = ex; }
  };
  for (const d of detail || []) {
    for (const s of d.sorties || []) {
      for (const e of s.ecartes || []) noter(`routage ${e.route}/${e.regle || '?'}`, { case_id: d.case_id, titre: e.titre, media: e.media, published: e.published, via: e.via });
      const c = s.claim;
      if (!c) continue;
      // Claim jamais lu : écarté par la mémoire ou par un événement déjà validé (son article n'est pas relu, ses réponses publiques non plus).
      const motif = c.statut ? `claim ${String(c.statut).replace(/^DEJA_VERIFIE_.*/, 'DEJA_VERIFIE')}`
        : c.verdict === 'SANS_PREUVE' || c.verdict === 'REVIEW_REQUIRED' ? `claim ${c.verdict} ${c.motif || ''}`.trim() : null;
      if (!motif) continue;
      const [date, ...mots] = String((c.titres || [])[0] || '').split(' ');
      noter(motif, { case_id: d.case_id, titre: mots.join(' '), media: c.media || null, published: date || c.debut || null, via: c.via_veille || null });
    }
  }
  const vals = Object.values(motifs);
  return { version: DIGEST_VERSION, total: vals.reduce((a, m) => a + m.n, 0), institutionnels: vals.reduce((a, m) => a + m.institutionnels, 0), motifs };
}

/** Agrège plusieurs digests (7 jours du rapport du lundi). */
export function agreger(digests = []) {
  const out = { version: DIGEST_VERSION, jours: 0, total: 0, institutionnels: 0, motifs: {} };
  for (const g of digests) {
    if (!g?.motifs) continue;
    out.jours++; out.total += g.total || 0; out.institutionnels += g.institutionnels || 0;
    for (const [k, m] of Object.entries(g.motifs)) {
      const o = (out.motifs[k] ||= { n: 0, institutionnels: 0, exemples: [] });
      o.n += m.n || 0; o.institutionnels += m.institutionnels || 0;
      for (const ex of m.exemples || []) {
        if (o.exemples.length < EXEMPLES_PAR_MOTIF) o.exemples.push(ex);
        else if (ex.institutionnel) { const i = o.exemples.findIndex((x) => !x.institutionnel); if (i >= 0) o.exemples[i] = ex; }
      }
    }
  }
  return out;
}

/** Lignes Markdown (rapport du lundi) : motifs par fréquence, exemples masqués. */
export function lignesDigest(g, { maxMotifs = 10 } = {}) {
  if (!g || !g.jours) return ['n/m — aucun digest consigné sur 7 jours (maintenance non passée, ou passage antérieur au digest).'];
  const L = [`- ${g.total} élément(s) écarté(s) sur ${g.jours} passage(s), dont **${g.institutionnels} institutionnel(s)** (réponse de mairie, parents, mesures…) — relire ceux-ci en priorité : la maintenance les manquait (audit du 23/12).`];
  for (const [k, m] of Object.entries(g.motifs).sort((a, b) => b[1].n - a[1].n).slice(0, maxMotifs)) {
    L.push(`- **${k}** : ${m.n}${m.institutionnels ? ` (dont ${m.institutionnels} institutionnel(s))` : ''} — ${m.exemples.map((x) => `${x.affaire} · ${x.media || 'média ?'} · ${x.date || 's.d.'} · « ${x.titre} »${x.institutionnel ? ' [inst.]' : ''}`).join(' ; ') || '—'}`);
  }
  return L;
}
