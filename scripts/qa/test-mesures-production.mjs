#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-mesures-production.mjs — mesures de production du rapport hebdomadaire (scripts/referentiel/mesures-production.mjs).
//   node scripts/qa/test-mesures-production.mjs
// Faux client `sql` (tagged template) routé par le marqueur `/* m:<nom> */` de chaque requête. Aucune base, aucun réseau.
// Vérifie : structure complète ; requête en échec ⇒ null + trou (jamais 0) ; GO échoués comptés ET listés ; aucune URL dans la sortie ;
// aucun identifiant avec espace ; lecture seule (SELECT) ; sortie JSON-sérialisable.
// =====================================================================
import { mesurer, propositionsDossiers } from '../referentiel/mesures-production.mjs';

let ok = 0, ko = 0;
const test = async (nom, fn) => {
  try { await fn(); ok++; console.log(`  ✔ ${nom}`); }
  catch (e) { ko++; console.log(`  ✘ ${nom}\n      ${String(e.message).split('\n').join('\n      ')}`); }
};
const vrai = (c, msg) => { if (!c) throw new Error(msg); };
console.log('\n  mesures de production — rapport hebdomadaire\n');

const TABLES = {
  discovery_signaux: ['statut', 'first_seen'],
  new_case_proposals: ['proposal_id', 'dedup_key', 'payload', 'decision', 'decided_by', 'decided_at', 'decision_comment', 'applied_at', 'created_at'],
  telegram_envois: ['kind', 'cle', 'message_id'],
  state_proposals: ['proposal_id', 'case_id', 'created_at', 'decision', 'decided_at', 'analysis_action', 'applied_event_id', 'payload'],
  telegram_journal: ['at', 'kind', 'update_id', 'cle', 'resultat', 'details'],
  cases: ['case_id', 'publication_status'],
  relais_social_propositions: ['proposal_id', 'case_id', 'canaux_proposes', 'canaux_autorises', 'decision', 'decided_at', 'resolution', 'resolved_at', 'expire_at', 'created_at', 'telegram_message_id'],
  diffusions_sociales: ['case_id', 'etat', 'envoye_at', 'updated_at', 'created_at'],
};
const D = '2026-12-01T10:00:00Z';
const LIGNES = {
  schema: Object.entries(TABLES).flatMap(([t, cs]) => cs.map((c) => ({ table_name: t, column_name: c }))),
  discovery_signaux: [{ detectees: 40, qualifiees: 3, ecartees: 30, attente: 7 }],
  discovery_propositions: [{ proposees: 3, approuvees: 1, refusees: 1, stock_ouvert: 2, ids: ['a1b2c3d4', 'deadbeef', 'pas un id', 'https://exemple.fr/article'] }],
  discovery_publication: [{ publiees: 1, ids: ['FR-2026-0150'] }],
  maintenance: [{ detectees: 12, qualifiees: 5, ecartees: 6, acces_bloque: 1, proposees: 4, approuvees: 2, refusees: 1, publiees: 2, stock_ouvert: 3, ids: ['FR-2026-0025', 'POC-09'] }],
  journal_fiches: [
    { famille: 'premiere-fiche', suffixe: 'FR-2026-0148', objet: 'FR-2026-0148', resultat: 'bloquee', at: D },
    { famille: 'premiere-fiche', suffixe: 'FR-2026-0144', objet: 'FR-2026-0144', resultat: 'proposee', at: D },
    { famille: 'maj-fiche', suffixe: 'concurrente:abc', objet: 'FR-2026-0012', resultat: 'sans_changement', at: D },
    { famille: 'maj-fiche', suffixe: 'k', objet: null, resultat: 'proposee', at: D },
  ],
  fiches_propositions: [
    { case_id: 'FR-2026-0144', maj: false, cree_fen: true, envoyee: true, decision: 'ACCEPT', decide_fen: true, machine: false },
    { case_id: 'FR-2026-0012', maj: true, cree_fen: false, envoyee: true, decision: null, decide_fen: false, machine: false },
  ],
  journal_hubs: [{ resultat: 'diagnostic', n: 40, d: 4 }, { resultat: 'hub_pret', n: 1 }, { resultat: 'hub_erreur', n: 1 }],
  hubs_propositions: [{ proposees: 1, approuvees: 1, refusees: 0, stock_ouvert: 0, ids: ['0badc0de'] }],
  social_propositions: [{ proposees: 4, approuvees: 2, refusees: 0, obsoletes: 1, expirees: 1, stock_propositions: 0, ids: ['FR-2026-0146'] }],
  social_diffusions: [{ publiees: 2, verifiees: 1, echecs: 1, stock_ouvert: 1, envoyes_non_verifies: 1, ids: ['FR-2026-0146'] }],
  contrainte_journal: [{ d: "CHECK ((kind = ANY (ARRAY['passage'::text, 'clic'::text, 'clic_echec'::text, 'clic_ignore'::text, 'test_envoye'::text, 'test_recu'::text, 'application'::text])))" }],
  go_journal: [
    { kind: 'clic', update_id: 101, cle: 'a1b2c3d4', resultat: 'enregistree', at: D },
    { kind: 'clic_echec', update_id: 102, cle: null, resultat: null, at: D },            // jamais repris : non abouti
    { kind: 'clic_echec', update_id: 103, cle: null, resultat: null, at: D },            // repris ensuite : abouti
    { kind: 'clic', update_id: 103, cle: 'deadbeef', resultat: 'enregistree', at: D },
    { kind: 'clic', update_id: 104, cle: 'cafebabe', resultat: 'introuvable', at: D },   // issue en échec
    { kind: 'clic', update_id: 105, cle: 'feedface', resultat: 'expiree', at: D },       // obsolète
    { kind: 'clic_abandonne', update_id: 106, cle: null, resultat: null, at: D },
  ],
  go_application: [{ nc_appliques: 2, nc_attente: 1, nc_ids: ['a1b2c3d4'], sp_appliques: 1, sp_attente: 0, sp_ids: null }],
  motifs_journal: [
    { tm: ['ETAT_NON_ETAYE'], codes: ['ETAT_NON_ETAYE'], qualif: null },
    { tm: null, codes: [], qualif: 'ERREUR DE GÉNÉRATION' },
    { tm: ['CODE_INCONNU_X'], codes: null, qualif: null },
  ],
  qualite: [{ regle: 'nombre exact d’enfants ou décompte de plaintes', n: 2 }, { regle: 'https://piege.example/x', n: 1 }],
};

/** Faux client : enregistre chaque requête, renvoie les lignes du marqueur ; `panne` = marqueurs qui lèvent une erreur. */
function fauxSql({ panne = [], lignes = LIGNES } = {}) {
  const vues = [];
  const sql = async (strings, ...valeurs) => {
    const texte = strings.join('$');
    vues.push(texte);
    const m = /\/\* m:([a-z_]+) \*\//.exec(texte)?.[1];
    if (!m) throw new Error('requête sans marqueur');
    if (panne.includes(m) || panne.includes('*')) { const e = new Error(`relation absente « titre secret » https://fuite.example`); e.code = '42P01'; throw e; }
    void valeurs;
    return structuredClone(lignes[m] ?? []);
  };
  return { sql, vues };
}

const chaines = (o, acc = []) => { if (typeof o === 'string') acc.push(o); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { acc.push(k); chaines(v, acc); } return acc; };
const listesIds = (o, acc = []) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (/^ids/.test(k) && Array.isArray(v)) acc.push(...v); else listesIds(v, acc); } return acc; };

const { sql, vues } = fauxSql();
const m = await mesurer(sql);

await test('1. structure complète (fenêtre, 6 flux × 7 étapes + stock + ids + unité, go, motifs, qualite, trous)', () => {
  vrai(m.fenetre === '7 jours', 'fenetre');
  for (const f of ['discovery', 'maintenance', 'premieres_fiches', 'mises_a_jour', 'hubs', 'social']) {
    const x = m.flux[f];
    vrai(x, `flux ${f} absent`);
    for (const e of ['detectees', 'qualifiees', 'ecartees', 'proposees', 'approuvees', 'publiees', 'verifiees', 'stock_ouvert']) vrai(e in x, `${f}.${e} absent`);
    vrai(['proposition', 'affaire', 'post'].includes(x.unite), `${f}.unite`);
    vrai(Array.isArray(x.ids) && x.ids.length <= 10, `${f}.ids`);
  }
  for (const k of ['recus', 'appliques', 'en_attente', 'echoues', 'non_verifies', 'obsoletes', 'ids_echoues']) vrai(k in m.go, `go.${k} absent`);
  vrai(m.motifs.par_code && m.motifs.par_classe && m.qualite && Array.isArray(m.trous), 'motifs / qualite / trous');
});

await test('2. valeurs lues : discovery, maintenance, fiches, hubs, social', () => {
  vrai(m.flux.discovery.detectees === 40 && m.flux.discovery.publiees === 1, 'discovery');
  vrai(m.flux.maintenance.approuvees === 2 && m.flux.maintenance.stock_ouvert === 3, 'maintenance');
  vrai(m.flux.premieres_fiches.detectees === 2 && m.flux.premieres_fiches.ecartees === 1 && m.flux.premieres_fiches.approuvees === 1, 'premières fiches');
  vrai(m.flux.mises_a_jour.stock_ouvert === 1 && m.flux.mises_a_jour.detectees === 1, 'mises à jour (ligne sans objet non comptée)');
  vrai(m.trous.some((t) => /sans identifiant d’affaire/.test(t)), 'ligne de journal sans objet : trou attendu');
  vrai(m.flux.hubs.detectees === 4 && m.flux.hubs.incidents === 1, 'hubs');
  vrai(m.flux.social.publiees === 2 && m.flux.social.verifiees === 1 && m.go.non_verifies === 1, 'social');
});

await test('3. étapes non mesurables : null (pas 0) avec un trou', () => {
  vrai(m.flux.premieres_fiches.publiees === null && m.flux.hubs.publiees === null && m.flux.social.detectees === null, 'étapes non mesurables ≠ null');
  // social.detectees : table de qualification (033) absente de ce schéma ⇒ null + trou « absent en base » (jamais 0)
  vrai(m.trous.some((t) => /premieres_fiches\.publiees/.test(t)) && m.trous.some((t) => /absent en base : .*relais_social_qualifications/.test(t)), 'trous manquants');
  vrai(m.qualite.recidives === null && m.trous.some((t) => /recidives/.test(t)), 'récidives : null + trou');
});

await test('3 bis. social par matière (033) : détectées / qualifiées / écartées par classe, taux explicable, notifications par proposition', async () => {
  const schema = [...LIGNES.schema, ...['event_key', 'case_id', 'classe', 'motif', 'capte_at', 'maj_at'].map((c) => ({ table_name: 'relais_social_qualifications', column_name: c }))];
  const { sql: s2 } = fauxSql({ lignes: { ...LIGNES, schema,
    social_propositions: [{ ...LIGNES.social_propositions[0], creees: 4, notifiees: 3, expirees_non_notifiees: 1 }],
    social_qualifications: [{ classe: 'proposee', n: 2, expliquees: 2, non_datees: 4 }, { classe: 'documentaire', n: 5, expliquees: 5 }, { classe: 'technique', n: 2, expliquees: 1 }, { classe: 'attente', n: 1, expliquees: 1 }] } });
  const m2 = await mesurer(s2);
  const so = m2.flux.social;
  vrai(so.detectees === 10 && so.qualifiees === 2 && so.ecartees === 5 && so.par_classe.attente === 1 && so.par_classe.technique === 2, 'comptes par matière');
  vrai(so.taux_qualification_explicable === 0.9 && so.non_datees === 4, 'taux explicable ; stock non daté (arbitrage SOC-NON-DATE)');
  vrai(so.notifiees === 3 && so.expirees_non_notifiees === 1 && so.taux_notification === 0.75, 'notifications');
  vrai(/matière/.test(so.unite_amont) && /proposition/.test(so.unite_propositions) && so.unite === 'post', 'unités séparées');
  vrai(m2.trous.some((t) => /taux_capture/.test(t)) && !m2.trous.some((t) => /relais_social_qualifications/.test(t)), 'trous');
});

await test('3 ter. réconciliation de captation : un acte Maintenance appliqué SANS changement de statut et jamais qualifié (défaut de Soyaux) est compté non capté et listé', async () => {
  const schema = [...LIGNES.schema, ...['event_key', 'case_id', 'classe', 'motif', 'capte_at', 'maj_at'].map((c) => ({ table_name: 'relais_social_qualifications', column_name: c })),
    ...['event_id', 'event_type', 'libelle_public'].map((c) => ({ table_name: 'case_events', column_name: c }))];
  const J = '2026-12-08T10:00:00Z', K = 'case_update|FR-2026-0137|';
  const { sql: s3, vues: v3 } = fauxSql({ lignes: { ...LIGNES, schema, social_captation: [
    // MÊME affaire, MÊME jour, deux matières approuvées : un changement de statut (qualifié) et un acte sans changement de statut (jamais qualifié — Soyaux).
    { case_id: 'FR-2026-0137', origine: 'maintenance', decided_at: J, avant: 'enquête', apres: 'mise en examen', event_id: 'aaaa1111-x', type: 'mesure_procédurale', libelle: 'Mise en examen.', cles: [`${K}mise-en-examen`] },
    { case_id: 'FR-2026-0137', origine: 'maintenance', decided_at: J, avant: 'mise en examen', apres: null, event_id: 'bd3c7a9e-a432', type: 'mesure_procédurale', libelle: 'Selon la presse, la personne mise en cause a été remise en liberté sous contrôle judiciaire.', cles: [`${K}mise-en-examen`] },
    // acte mineur (hors règle maîtresse) : jamais attendu, compté à part
    { case_id: 'FR-2026-0137', origine: 'maintenance', decided_at: J, avant: 'mise en examen', apres: null, event_id: 'cccc3333-x', type: 'mobilisation', libelle: 'Selon la presse, des parents ont tenu un rassemblement.', cles: [] },
    { case_id: 'FR-2026-0144', origine: 'publication', decided_at: J, cles: ['new_case|FR-2026-0144'] }] } });
  const m3 = await mesurer(s3);
  const so = m3.flux.social;
  vrai(so.captation_attendues === 3 && so.captation_manquantes === 1 && so.taux_capture === 0.667 && so.captation_hors_doctrine === 1, `comptes de captation ${JSON.stringify(so.captation_par_origine)}`);
  vrai(so.ids_non_captees.includes('FR-2026-0137') && so.captation_par_origine.maintenance.manquantes === 1 && so.captation_par_origine.maintenance.attendues === 2, 'la matière non captée est détectée malgré la matière captée de la même affaire le même jour');
  // Indépendance : l'attendu n'est pas filtré comme la sélection du relais (aucun filtre SQL sur le changement de statut ni sur le type d'acte) ; lecture bornée par la fenêtre.
  const q = v3.find((t) => /m:social_captation/.test(t)) || '';
  vrai(/state_proposals/.test(q) && /applied_event_id is not null/.test(q) && !/statut_avant is (not )?distinct/.test(q) && !/event_type\s*(=|in)/.test(q), 'attendu indépendant de la sélection du relais');
  vrai((q.match(/decided_at > now\(\) - \$::interval/g) || []).length === 3 && /^\s*\/\* m:social_captation \*\/ with/.test(q) && !/\b(insert|update|delete)\b/i.test(q), 'lecture seule, bornée par la fenêtre');
});

await test('4. GO : échecs et abandons comptés ET listés, repris non comptés comme échec', () => {
  // 102 (échec non repris) + 104 (introuvable) + 106 (abandon) ; 103 repris ⇒ abouti
  vrai(m.go.echoues === 3, `echoues = ${m.go.echoues}, attendu 3`);
  vrai(m.go.ids_echoues.includes('u102') && m.go.ids_echoues.includes('cafebabe') && m.go.ids_echoues.includes('u106'), `ids_echoues = ${m.go.ids_echoues}`);
  vrai(!m.go.ids_echoues.includes('u103'), 'un clic repris avec succès ne doit pas être listé en échec');
  vrai(m.go.recus === 6 && m.go.enregistres === 2 && m.go.obsoletes === 1, `recus ${m.go.recus}, enregistres ${m.go.enregistres}`);
  vrai(m.go.appliques === 3 && m.go.en_attente === 1 && m.go.ids_en_attente.includes('a1b2c3d4'), 'application des décisions');
  // contrainte 019 sans clic_abandonne ⇒ abandonnes non mesurable (null + trou), mais l'abandon trouvé reste compté dans echoues
  vrai(m.go.abandonnes === null && m.trous.some((t) => /clic_abandonne/.test(t)), 'abandonnes : null + trou quand la contrainte refuse le kind');
});

await test('5. motifs : par code et par classe via expliquer(), refus éditeur et échecs de diffusion classés', () => {
  vrai(m.motifs.par_code.ETAT_NON_ETAYE === 1, 'codes dédoublonnés par ligne (trace + codes)');
  vrai(m.motifs.par_code.ERREUR_DE_GENERATION === 1 && m.motifs.par_classe.incident_technique >= 2, 'qualification → incident technique (+ SOURCE_ACCESS_BLOCKED)');
  vrai(m.motifs.par_classe.preuve_insuffisante >= 1 && m.motifs.par_classe.a_qualifier === 1, 'classes preuve / à qualifier');
  vrai(m.motifs.par_classe.refus_editorial === 2 && m.motifs.par_classe.echec_externe === 1, 'refus éditeur / échec externe');
});

await test('6. qualité : comptes par règle, URL masquée', () => {
  vrai(m.qualite.constats === 3, `constats ${m.qualite.constats}`);
  vrai(m.qualite.par_regle['nombre exact d’enfants ou décompte de plaintes'] === 2 && m.qualite.par_regle.regle_masquee === 1, 'par_regle');
});

await test('7. dépôt public : aucune URL, identifiants sans espace et au format attendu', () => {
  const s = chaines(m);
  vrai(!s.some((x) => /https?:/i.test(x)), `URL dans la sortie : ${s.find((x) => /https?:/i.test(x))}`);
  const ids = listesIds(m);
  vrai(ids.length > 0, 'aucun identifiant lu');
  vrai(ids.every((x) => !/\s/.test(x) && /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+|PARIS-\d+|[0-9a-f]{8}|u\d+)$/.test(x)), `identifiant suspect : ${ids.find((x) => /\s/.test(x))}`);
});

await test('8. lecture seule : uniquement des SELECT', () => {
  vrai(vues.length >= 12, `${vues.length} requête(s)`);
  for (const v of vues) {
    const corps = v.replace(/\/\*[\s\S]*?\*\//g, '').trim().toLowerCase();
    vrai(/^select\b/.test(corps), `requête non SELECT : ${corps.slice(0, 40)}`);
    vrai(!/\b(insert|update|delete|truncate|drop|alter|create)\b/.test(corps), `écriture dans : ${corps.slice(0, 60)}`);
  }
});

await test('9. sortie JSON-sérialisable (aller-retour identique)', () => {
  const j = JSON.stringify(m);
  vrai(JSON.stringify(JSON.parse(j)) === j, 'aller-retour JSON différent');
});

await test('10. une requête en échec ⇒ null + trou, jamais 0 ; aucune fuite du message d’erreur', async () => {
  const { sql: s2 } = fauxSql({ panne: ['maintenance', 'go_journal', 'qualite'] });
  const x = await mesurer(s2);
  for (const e of ['detectees', 'qualifiees', 'proposees', 'approuvees', 'publiees', 'stock_ouvert']) vrai(x.flux.maintenance[e] === null, `maintenance.${e} = ${x.flux.maintenance[e]} (attendu null)`);
  vrai(x.go.recus === null && x.go.echoues === null && x.qualite.constats === null, 'GO / qualité doivent être null');
  vrai(x.trous.some((t) => /maintenance/.test(t) && /SQLSTATE 42P01/.test(t)), 'trou de la requête en échec absent');
  vrai(!chaines(x).some((t) => /titre secret|fuite\.example/.test(t)), 'le message d’erreur brut a fuité dans la sortie');
  vrai(x.flux.discovery.detectees === 40, 'les autres mesures restent lues');
});

await test('11. tout en panne (schéma compris) ⇒ aucune mesure à 0 inventée', async () => {
  const { sql: s3 } = fauxSql({ panne: ['*'] });
  const x = await mesurer(s3);
  const nombres = [];
  const parcourir = (o) => { if (typeof o === 'number') nombres.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(parcourir); };
  parcourir({ flux: x.flux, go: x.go, qualite: x.qualite });
  vrai(nombres.length === 0, `${nombres.length} nombre(s) produits sans lecture réelle : ${nombres.slice(0, 5)}`);
  vrai(x.trous.length >= 10 && JSON.stringify(x).length > 0, 'trous attendus');
});

await test('12. table absente du schéma ⇒ non interrogée, null + trou « migration non appliquée »', async () => {
  const lignes = { ...LIGNES, schema: LIGNES.schema.filter((r) => r.table_name !== 'diffusions_sociales') };
  const { sql: s4, vues: v4 } = fauxSql({ lignes });
  const x = await mesurer(s4);
  vrai(!v4.some((v) => /m:social_diffusions/.test(v)), 'la table absente a été interrogée');
  vrai(x.flux.social.publiees === null && x.go.non_verifies === null, 'mesures dépendantes ≠ null');
  vrai(x.trous.some((t) => /diffusions_sociales/.test(t) && /migration/.test(t)), 'trou absent');
});

await test('13. dossiers éditoriaux (§3 quater) : propositions de la semaine, sans suite > 14 j sauf rédaction commitée après', async () => {
  const rows = [{ cle: 'dossier:paris-11e:FR-2026-0001', le: '2026-12-05' }, { cle: 'dossier:paris-11e:FR-2026-0002', le: '2026-11-10' }, { cle: 'dossier:landes:FR-2026-0003', le: '2026-11-10' }, { cle: 'dossier:Hack/../x:Y', le: '2026-11-01' }];
  const r = propositionsDossiers(rows, (slug) => (slug === 'landes' ? '2026-11-20' : '2026-11-01'), new Date('2026-12-07T12:00:00Z'));
  vrai(Object.keys(r).join(',') === 'paris-11e,landes', 'slugs sûrs seulement');
  vrai(r['paris-11e'].semaine === 1 && r['paris-11e'].total === 2 && r['paris-11e'].sans_suite_14j === 1 && r['paris-11e'].ids_sans_suite[0] === 'FR-2026-0002', 'paris-11e');
  vrai(r.landes.sans_suite_14j === 0, 'rédaction commitée après la proposition = suite');
});

console.log(`\n  ${ok} réussi(s), ${ko} échec(s)\n`);
process.exit(ko ? 1 : 0);
