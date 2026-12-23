// =====================================================================
// scripts/lib/couverture-fiches.mjs — COUVERTURE EN FICHES des affaires publiées sur la carte (23/12/2026).
//
// Constat du 23/12 : 92 affaires sur la carte, 77 pages /affaires/<id>/. Une première fiche n'était proposée que pendant la fenêtre de 7 jours d'une source
// (relais social) ou après un GO « création et publication » ; passé ce délai, rien ne la reproposait et rien ne le disait.
//
// Deux notions SÉPARÉES :
//   · FRAÎCHEUR d'une actualité (lib/diffusion-sociale FENETRE_SOURCE_JOURS) : justifie une mise à jour ou une diffusion sociale. Inchangée.
//   · ÉLIGIBILITÉ ÉDITORIALE d'une affaire à avoir une fiche : une affaire publiée sur la carte, ni HOLD de surface « fiche », ni réserve éditoriale écrite
//     (data/premieres-fiches-reserves.json), est éligible quel que soit l'âge de ses sources. Les exigences de génération et de validation sont les mêmes
//     (generer-fiche, ses gardes, proposition APPROUVER LA FICHE, clic humain) : ce module ne décide que QUI peut être proposé, jamais CE QUI est publié.
//
// Fonctions PURES (testées sans base ni réseau), sauf lireReserves (fichier) et datesEntreeCarte (git, facultatif : absent → « n/m », jamais 0).
// =====================================================================
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

/** Au-delà de ce délai sur la carte sans fiche servie, l'affaire est signalée dans le rapport hebdomadaire et proposée au rattrapage. */
export const SEUIL_SANS_FICHE_JOURS = 7;
/** Rattrapage automatique : au plus N premières fiches par 24 h (coût modèle et notifications bornés). Une relance explicite (--case) n'est pas comptée. */
export const RATTRAPAGE_PAR_JOUR = 1;
/** Codes de blocage qui disent un DÉSACCORD D'ÉTAT entre la carte et les sources : répétés, ils appellent un arbitrage, pas une nouvelle génération. */
export const ETATS_A_ARBITRER = Object.freeze(['ETAT_CARTE_PERIME_OU_CONTREDIT', 'ETAT_CARTE_EN_RETARD', 'ETAT_PLUS_HAUT_QUE_LES_SOURCES', 'ETAT_NON_ETAYE', 'ETAT_NON_ETAYE_PAR_LES_SOURCES']);
export const SEUIL_ARBITRAGE_ETAT = 2;

const ID = /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+)$/;

/** Réserves éditoriales écrites (décision « pas de fiche », arbitrage en attente). Fichier absent → aucune réserve ; illisible → erreur (échec fermé). */
export function lireReserves(url = new URL('../../data/premieres-fiches-reserves.json', import.meta.url)) {
  try { return JSON.parse(readFileSync(url, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return { reserves: [] }; throw e; }
}

/** Ensemble des affaires réservées. Une entrée incomplète RESTE une réserve (échec fermé : jamais de proposition automatique par défaut). */
export function reservesPour(doc) {
  return new Map((doc?.reserves || []).filter((r) => ID.test(String(r?.case_id ?? ''))).map((r) => [r.case_id, { motif: String(r.motif || 'réserve sans motif écrit'), reference: r.reference ?? null, levee: r.levee ?? null }]));
}

/**
 * Affaires publiées sur la carte SANS fiche approuvée, classées :
 *   hold        — HOLD de surface « fiche » (lib/holds) : non destinée à une fiche tant que le HOLD tient ;
 *   reserve     — décision éditoriale écrite (pas de fiche / arbitrage en attente) : jamais proposée automatiquement ;
 *   a_rattraper — éligible : une première fiche peut être proposée par le circuit habituel.
 * @returns {{case_id:string, categorie:'hold'|'reserve'|'a_rattraper', motif:string|null, reference:string|null, derniere_source:string|null}[]}
 */
export function affairesSansFiche({ cases, evenements, holdsFiche = new Set(), reserves = new Map() }) {
  const approuvees = evenements?.fiches_approuvees ?? {};
  const liste = Array.isArray(cases) ? cases : cases?.cases ?? [];
  return liste.filter((c) => !approuvees[c.case_id]).map((c) => {
    const derniere = (c.sources || []).map((s) => String(s.publication_date || '').slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop() ?? null;
    if (holdsFiche.has(c.case_id)) return { case_id: c.case_id, categorie: 'hold', motif: 'HOLD (surface fiche)', reference: 'data/publication-holds.json', derniere_source: derniere };
    const r = reserves.get(c.case_id);
    if (r) return { case_id: c.case_id, categorie: 'reserve', motif: r.motif, reference: r.reference, derniere_source: derniere };
    return { case_id: c.case_id, categorie: 'a_rattraper', motif: null, reference: null, derniere_source: derniere };
  });
}

/** Ordre du rattrapage : matière validée sans destination d'abord (une décision humaine attend sa page), puis la source la plus récente. */
export function ordreRattrapage(liste, avecMatiere = new Set()) {
  return [...liste].sort((a, b) => Number(avecMatiere.has(b.case_id)) - Number(avecMatiere.has(a.case_id)) || String(b.derniere_source ?? '').localeCompare(String(a.derniere_source ?? '')) || a.case_id.localeCompare(b.case_id));
}

/**
 * Date d'entrée sur la carte (premier commit où data/cases.json porte l'identifiant). Historique absent (clone superficiel) ou git indisponible → date absente :
 * le rapport l'écrit « n/m », jamais « 0 jour ».
 * @returns {Map<string,string>}
 */
export function datesEntreeCarte(ids, { cwd } = {}) {
  const m = new Map();
  for (const id of ids) {
    if (!ID.test(id)) continue;
    try {
      const out = execFileSync('git', ['log', '--reverse', '--format=%ad', '--date=short', '-S', `"case_id": "${id}"`, '--', 'data/cases.json'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000 });
      const d = out.split('\n').find((l) => /^\d{4}-\d{2}-\d{2}$/.test(l.trim()));
      if (d) m.set(id, d.trim());
    } catch { /* historique indisponible : non mesuré */ }
  }
  return m;
}

const jours = (d, auj) => Math.floor((Date.parse(auj) - Date.parse(d)) / 864e5);

/** Constat chiffré : affaires publiées sur la carte sans fiche servie depuis plus de `seuil` jours (dates absentes : « non datées », jamais comptées à 0). */
export function constatSansFiche(liste, { dates = new Map(), aujourdhui = new Date().toISOString().slice(0, 10), seuil = SEUIL_SANS_FICHE_JOURS } = {}) {
  const par = (cat) => liste.filter((x) => x.categorie === cat).map((x) => x.case_id);
  const age = (id) => (dates.has(id) ? jours(dates.get(id), aujourdhui) : null);
  return {
    total: liste.length,
    au_dela: liste.filter((x) => age(x.case_id) !== null && age(x.case_id) > seuil).map((x) => x.case_id),
    non_datees: liste.filter((x) => age(x.case_id) === null).map((x) => x.case_id),
    hold: par('hold'), reserve: par('reserve'), a_rattraper: par('a_rattraper'), seuil,
  };
}

/** Ligne publiable (identifiants et comptes seulement : dépôt public). */
export function ligneConstat(k) {
  if (!k.total) return 'aucune affaire publiée sans fiche servie';
  return `**${k.total} affaire(s) publiée(s) sur la carte sans fiche servie** (URL /affaires/<id>/ en 404) — dont ${k.au_dela.length} depuis plus de ${k.seuil} j${k.non_datees.length ? `, ${k.non_datees.length} non datée(s) (historique git absent)` : ''} · `
    + `à rattraper ${k.a_rattraper.length}${k.a_rattraper.length ? ` (${k.a_rattraper.join(', ')})` : ''} · réserve éditoriale ${k.reserve.length}${k.reserve.length ? ` (${k.reserve.join(', ')})` : ''} · HOLD ${k.hold.length}${k.hold.length ? ` (${k.hold.join(', ')})` : ''}`;
}
