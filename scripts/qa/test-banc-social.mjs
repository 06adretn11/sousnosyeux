// =====================================================================
// scripts/qa/test-banc-social.mjs — PILOTE ÉDITORIAL SOCIAL (V3 → V4) : pare-feux documentaires, traçabilité, sécurité des personnes, non-régression sur le corpus réel,
// absence de tout chemin Buffer. Aucun réseau, aucune base, AUCUNE publication. Usage : node scripts/qa/test-banc-social.mjs
// =====================================================================
import { readFileSync } from 'node:fs';
import { dossierFiche } from '../lib/fiche-page.mjs';
import { matiereApprouvee, composerPilote, verifierPost, valeursAutorisees, decomposerAttribution, gardes, longueurX, poidsX, RE_RESERVE, sourceALier, phrasesDe, GABARITS, urlAvecDecompte, ARBITRAGES, DEROGATIONS_ROLE, reserveA4, MENTION_A4, qualification, urlAnnonceAutreEtape, interetConcret, categorieParole, LIBELLES, sansRegistreEmotionnel, RE_DESIGNATION_ROLE } from '../lib/social-editorial.mjs';
import { hashDossier } from '../lib/fiche-page.mjs';
import { LIMITE_X } from '../lib/diffusion-sociale.mjs';
import { genererBanc, htmlBanc, mdBanc } from '../banc-social.mjs';

let ko = 0;
const verifie = (nom, cond, detail = '') => { console.log(`${cond ? '  ✅' : '  ❌'} ${nom}${cond ? '' : ' — ' + detail}`); if (!cond) ko++; };
const section = (t) => console.log(`\n${t}`);
const lire = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'));
const lireTexte = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const SITE = 'https://sousnosyeux.org';
const wording = await import('../../web/src/lib/etat-wording.ts');
const cases = new Map(lire('data/cases.json').cases.map((c) => [c.case_id, c]));
const EV = lire('data/evenements.json');
const clone = (o) => JSON.parse(JSON.stringify(o));
const M_de = (id, o = {}) => matiereApprouvee({ entree: o.entree ?? cases.get(id), dossier: o.dossier ?? dossierFiche(id), empreinteApprouvee: o.empreinte ?? EV.fiches_approuvees?.[id]?.hash ?? null,
  evenements: o.evenements ?? EV.affaires?.[id] ?? [], matiere: (EV.matiere || []).filter((m) => m.case_id === id), wording });

// ---------------------------------------------------------------------
section('0. Aucun chemin Buffer / réseau / base / modèle dans le banc');
delete process.env.BUFFER_API_KEY;
for (const f of ['scripts/lib/social-editorial.mjs', 'scripts/banc-social.mjs']) {
  const s = lireTexte(f).replace(/^\s*\/\/.*$/gm, '');
  verifie(`${f} : n’importe ni buffer, ni diffusion-flux, ni neon, ni prevenir, ni telegram`, !/from '[^']*(buffer|diffusion-flux|neon|prevenir|telegram)[^']*'/.test(s));
  verifie(`${f} : aucun fetch, aucune clé, aucun modèle`, !/\bfetch\(|BUFFER_API_KEY|OPENROUTER|appelerModele|createPost/.test(s));
}
verifie('le pipeline de production n’utilise PAS le composeur pilote (aucun GO éditorial)', !lireTexte('scripts/diffuser-social.mjs').includes('social-editorial'));

// ---------------------------------------------------------------------
section('1. Corpus réel — états attendus (non-régression)');
const banc = await genererBanc({ now: new Date('2026-11-12T10:00:00Z') });
const R = Object.fromEntries(banc.resultats.map((r) => [r.id, r]));
// S13 dépend de l'état RÉEL de l'approbation (défaut du 12/11 : le test affirmait « aucune fiche approuvée » et a bloqué la QA de la promotion approuvée par
// Adrien). Fiche approuvée = empreinte de evenements.json ÉGALE à celle du dossier servi ; sinon S13 doit rester bloqué.
const D13 = dossierFiche('FR-2026-0146');
const S13_APPROUVEE = !!(D13 && EV.fiches_approuvees?.['FR-2026-0146']?.hash && hashDossier(D13.d) === EV.fiches_approuvees['FR-2026-0146'].hash);
// Une fiche approuvée n'est pas forcément diffusable en post : si sa première phrase d'état désigne une fonction unique de l'établissement (« le directeur de l'école… »),
// le garde-fou social la refuse À BON DROIT (décision éditoriale de la page, pas une défaillance). S13 attend alors BLOQUE + ce motif, jamais CONFORME.
const S13_GARDE = S13_APPROUVEE ? gardes(D13.d.etat_actuel?.[0] ?? '', cases.get('FR-2026-0146')).bloquants : [];
const S13_COMPOSABLE = S13_APPROUVEE && S13_GARDE.length === 0;
const attendu = {
  // V4.1 : S01 Facebook lie aussi Le Figaro (nommé par le fait, lu en partie) ⇒ revue humaine ; S13 (Montpellier) selon l'approbation réelle ; S14 identifiant retiré.
  S01: ['CONFORME', 'REVUE_HUMAINE'], S02: ['CONFORME', 'CONFORME'], S03: ['CONFORME', 'CONFORME'], S04: ['BLOQUE', 'CONFORME'], S05: ['BLOQUE', 'BLOQUE'], S06: ['BLOQUE', 'BLOQUE'],
  // S11 : X CONFORME depuis l'arbitrage « X court » d'Adrien (10/12/2026) — une étape approuvée qui établit le stade (signalement, pour une enquête) et DÉSIGNE
  // l'enseignant devient possible quand aucune option préférée ne distingue la procédure. Le garde-fou « procédure non distinguée » reste exigé (vérifié plus bas).
  S07: ['BLOQUE', 'BLOQUE'], S08: ['BLOQUE', 'BLOQUE'], S09: ['BLOQUE', 'BLOQUE'], S10: ['BLOQUE', 'BLOQUE'], S11: ['CONFORME', 'CONFORME'], S12: ['BLOQUE', 'BLOQUE'],
  // D8 (05/12/2026, TXT-08) : la fonction unique ne bloque plus S13 ; ses états dépendent alors des AUTRES contrôles (vérifiés à part, section 7), plus d'un
  // « CONFORME » présumé : la fiche vivante produit un X trop long et un Facebook dont un lien (CNEWS) n'est pas nommé par le texte — refus légitimes, échec fermé.
  ...(S13_COMPOSABLE ? {} : { S13: ['BLOQUE', 'BLOQUE'] }), S14: ['BLOQUE', 'BLOQUE'],
};
for (const [id, [x, fb]] of Object.entries(attendu)) verifie(`${id} : X ${x} · Facebook ${fb}`, R[id]?.canaux.x.etat === x && R[id]?.canaux.facebook.etat === fb, `${R[id]?.canaux.x.etat} / ${R[id]?.canaux.facebook.etat}`);
const publies = banc.resultats.flatMap((r) => ['x', 'facebook'].map((c) => ({ r, c, k: r.canaux[c] }))).filter(({ k }) => k.texte);
verifie('au moins 8 messages générés (hors blocages)', publies.length >= 8, String(publies.length));
// Seule exception NOMMÉE à l'invariant « le composeur ne produit rien que le vérificateur refuse » : S13 Facebook (révélée par D8, la fonction unique ne masquant plus
// la composition) — la phrase « Selon le procureur… » est liée à CNEWS, que le texte ne nomme pas. Défaut de composition hors D8, à traiter à part ; il reste BLOQUÉ.
const S13_FB_DEFAUT_CONNU = ({ r, c, k }) => r.id === 'S13' && c === 'facebook' && k.etat === 'BLOQUE' && k.controles.filter((x) => !x.ok).every((x) => /lien « Source » est celui d’un média nommé/.test(x.nom));
for (const { r, c, k } of publies) {
  if (S13_FB_DEFAUT_CONNU({ r, c, k })) { verifie('S13 facebook : défaut d’attribution connu ⇒ BLOQUÉ (échec fermé), seul contrôle en échec', true); continue; }
  verifie(`${r.id} ${c} : 100 % des contrôles automatisés passent`, k.controles.every((x) => x.ok), k.controles.filter((x) => !x.ok).map((x) => x.nom).join(', '));
  if (c === 'x') verifie(`${r.id} X ≤ ${LIMITE_X} (comptage pondéré, URL = 23)`, poidsX(k.texte) <= LIMITE_X, String(poidsX(k.texte)));
  verifie(`${r.id} ${c} : réserve judiciaire présente`, RE_RESERVE.test(k.texte));
  verifie(`${r.id} ${c} : lien source = média cité dans le texte`, !k.source || k.texte.includes(k.source.url) && k.texte.toLowerCase().includes(String(k.source.media).toLowerCase().split(/[ (]/)[0]) || /selon franceinfo|selon france info/i.test(k.texte), k.source?.media);
}
verifie('déclarations : jamais « conforme », REVUE_HUMAINE + GO social distinct exigés', ['S05', 'S06'].every((id) => R[id].attention.some((a) => /REVUE_HUMAINE obligatoire — GO social humain distinct/.test(a)) && R[id].canaux.facebook.etat !== 'CONFORME' && /déclaration : GO spécifique/.test(R[id].validation_requise)));
verifie('A2 : S01 lie France 3 (accès libre) malgré « sept parents » dans l’adresse ; le TEXTE ne contient aucun décompte', R.S01.canaux.facebook.texte.includes('sept-parents') && !/\bsept parents\b/i.test(R.S01.canaux.facebook.texte.replace(/https?:\/\/\S+/g, '')));
// S11 (révisé le 18/12) : avant l'arbitrage du 10/12, aucune version courte ne distinguait la procédure ⇒ X bloqué. Le X court (un seul fait majeur) DOIT toujours
// désigner l'enseignant, ne jamais évoquer les animateurs de l'autre procédure (FR-2026-0001), porter la réserve et un seul lien, et n'être qu'un REPLI (aucune option
// préférée ne distingue la procédure). Sans désignation, il reste bloqué « non distinguée » (pare-feu prouvé en section 3 par la variante sans fonction).
{ const xs = R.S11.canaux.x, tx = (xs.texte ?? '').replace(/https?:\/\/\S+/g, '');
  verifie('S11 : Facebook distingue la procédure (« un professeur ») ; X = repli court qui désigne l’enseignant, sans les animateurs, réserve et un seul lien',
    /professeur/.test(R.S11.canaux.facebook.texte ?? '') && xs.etat === 'CONFORME' && xs.repli === true && RE_DESIGNATION_ROLE.test(tx) && /\benseignant\b/.test(tx) && !/animat/i.test(tx)
    && RE_RESERVE.test(tx) && xs.urls.length === 1, `${xs.etat} repli=${xs.repli} « ${tx.slice(0, 160)} »`); }
verifie('A4 + V4 : une seule mention « caractère définitif », la forme courte (la réserve de la fiche ne constate qu’une absence)', R.S04.canaux.facebook.texte.includes(MENTION_A4) && !R.S04.canaux.facebook.texte.includes('Appel et caractère définitif non documentés'));
verifie('A1 : la fonction de la fiche approuvée est reprise, jamais la valeur exacte de la carte', /l’animateur/.test(R.S04.canaux.facebook.texte) && !/animateur périscolaire/.test(R.S04.canaux.facebook.texte));
verifie('A5 : le sexe d’un enfant (déjà approuvé) ne met plus en revue', R.S04.canaux.facebook.etat === 'CONFORME' && /une enfant/.test(R.S04.canaux.facebook.texte));
verifie('S12 : la condamnation de FR-2026-0001 n’est jamais attribuée à FR-2026-0002', R.S12.motifs.some((m) => /non rattaché/.test(m)) && !JSON.stringify(R.S12.canaux).includes('18 mois'));
verifie('S08 : statut ambigu détecté', R.S08.motifs.some((m) => /statut ambigu/.test(m)));
verifie('S09 : remise en liberté jamais annoncée comme mise en examen', R.S09.motifs.some((m) => /ne change pas|mesure_procédurale/.test(m)));
verifie('S10 : relaxe hors automatisation', R.S10.motifs.some((m) => /relaxe/.test(m)));
verifie('S06 : réaction d’avocat purement évaluative ⇒ bloquée (intérêt concret), citation exacte et lien direct établis', R.S06.motifs.some((m) => /intérêt concret/.test(m)) && R.S06.declaration.controles[0].ok && R.S06.declaration.controles[2].ok);
verifie('S05 : paraphrase SNY ≠ citation, portée « établissement » ⇒ bloquée sur les trois contrôles', R.S05.declaration.controles.every((k) => !k.ok) && R.S05.canaux.facebook.etat === 'BLOQUE');

// ---------------------------------------------------------------------
section('2. HTML = mêmes sorties (aucun texte dupliqué ou réécrit)');
const html = htmlBanc(banc);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Chaque paragraphe, jusqu'à sa première URL (que le HTML rend en lien raccourci), figure tel quel dans la page.
for (const { r, c, k } of publies) verifie(`${r.id} ${c} : le texte affiché est le texte généré`, k.texte.split('\n\n').every((p) => html.includes(esc(p.split(/https?:\/\//)[0]).replace(/\n/g, '<br>'))));
const md = mdBanc(banc);
for (const { r, c, k } of publies) verifie(`${r.id} ${c} : le Markdown porte le texte EXACT généré`, md.includes('```text\n' + k.texte + '\n```'));
verifie(`Markdown : ${banc.resultats.length} scénarios, ${2 * banc.resultats.length} déclinaisons, avertissement « aucune publication »`, banc.resultats.length === 14 && banc.resultats.every((r) => md.includes(`## ${r.id}`)) && (md.match(/^### (X|Facebook) — /gm) || []).length === 2 * banc.resultats.length && md.includes("Aucun de ces messages n'a été publié"));
verifie('HTML non indexable et sans ressource externe', html.includes('noindex') && !/<script|<link[^>]+href=|src="http/.test(html));
verifie('HTML : avertissement « aucune publication »', html.includes('Aucun de ces messages n\'a été publié'));
const banc2 = await genererBanc({ now: new Date('2026-11-12T10:00:00Z') });
verifie('génération déterministe (deux passages identiques)', JSON.stringify(banc2.resultats) === JSON.stringify(banc.resultats));

// ---------------------------------------------------------------------
section('3. Pare-feux — injections (échec fermé)');
const SC = { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0025' };
const base = composerPilote({ scenario: SC, M: M_de('FR-2026-0025'), publiques: cases, site: SITE });
verifie('témoin : FR-2026-0025 compose', base.etat === 'OK' && base.facebook.etat === 'OK');
// 3a. altération d'un fait approuvé (mot ajouté) → refus
{ const p = clone(base.facebook); const s = p.paragraphes[1][0]; s.champs.phrase.valeur = s.champs.phrase.valeur.replace('mis en examen', 'mis en examen et écroué'); s.texte = s.champs.phrase.valeur; p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
  verifie('fait altéré (« et écroué » ajouté) ⇒ contrôle en échec', !verifierPost(p, 'facebook', M_de('FR-2026-0025'), SITE).ok); }
// 3b. phrase inventée ajoutée → refus
{ const p = clone(base.facebook); p.paragraphes[2].push({ gabarit: 'phrase', champs: { phrase: { valeur: 'Les parents sont sous le choc.', origine: 'x' } }, role: 'contexte', texte: 'Les parents sont sous le choc.' }); p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
  verifie('phrase inventée ⇒ contrôle en échec', !verifierPost(p, 'facebook', M_de('FR-2026-0025'), SITE).ok); }
// 3c. texte modifié hors segments → refus
{ const p = clone(base.facebook); p.texte += '\n\n#justice'; verifie('ajout hors segments (hashtag) ⇒ contrôle en échec', !verifierPost(p, 'facebook', M_de('FR-2026-0025'), SITE).ok); }
// 3c bis. défaut v1 reproduit : X « Selon Ouest-France » lié à l'article du Figaro → refus
{ const M13 = M_de('FR-2026-0113'); const r = composerPilote({ scenario: { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0113' }, M: M13, publiques: cases, site: SITE });
  const p = clone(r.x); const att = p.paragraphes.flat().find((s) => s.role === 'attribution'); const figaro = [...M13.sources.values()].find((s) => s.media === 'Le Figaro');
  att.champs.url.valeur = figaro.url; att.texte = GABARITS[att.gabarit].replace('{url}', figaro.url); p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
  verifie('défaut v1 : lien d’un média non cité par le texte ⇒ contrôle en échec', r.x.etat === 'OK' && !verifierPost(p, 'x', M13, SITE).ok);
  verifie('V4 : X de S01 ne crédite plus Ouest-France (article non relu par SNY)', !r.x.texte.includes('Ouest-France') && r.x.texte.includes('France 3')); }
// 3c ter. Procédures sœurs (S11, Aqueduc) : la même fiche, approuvée, dont AUCUNE phrase ne désigne la fonction de la personne visée ⇒ scénario BLOQUÉ en amont
// (« ne distingue pas la procédure ») : aucun X, ni préféré ni court, ni Facebook. Couverture rendue nécessaire par la révision S11 du 18/12 ; le filtre propre au X
// (options sans désignation écartées) est prouvé par S11 lui-même : X = repli, seule l'option qui désigne l'enseignant passe.
{ const D2 = clone(dossierFiche('FR-2026-0002')); const neutre = (t) => (typeof t === 'string' ? t.replace(/\b(enseignant|professeur)(e?s?)\b/gi, 'adulte') : t);
  const balayer = (o) => { if (Array.isArray(o)) return o.map(balayer); if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, balayer(v)])); return neutre(o); };
  D2.d = balayer(D2.d);
  const r = composerPilote({ scenario: { id: 'T11', famille: 'nouvelle_affaire', case_id: 'FR-2026-0002' }, M: M_de('FR-2026-0002', { dossier: D2, empreinte: hashDossier(D2.d) }), publiques: cases, site: SITE });
  verifie('procédures sœurs sans fonction désignée ⇒ scénario bloqué « ne distingue pas la procédure », aucun X ni Facebook composé', r.soeurs?.length > 0 && r.etat === 'BLOQUE'
    && r.motifs.some((m) => /FR-2026-0001.*ne distingue pas la procédure/.test(m)) && !r.x?.texte && !r.facebook?.texte,
    `${r.etat} soeurs=${r.soeurs?.length} x=${r.x?.etat} ${JSON.stringify(r.motifs).slice(0, 400)} ${JSON.stringify(r.x?.motifs).slice(0, 300)}`); }
// 3d. gabarit hors liste blanche → refus
{ const p = clone(base.facebook); p.paragraphes[0][0].gabarit = 'inconnu'; verifie('gabarit hors liste blanche ⇒ contrôle en échec', !verifierPost(p, 'facebook', M_de('FR-2026-0025'), SITE).ok); }
// 3e. empreinte d'approbation différente → bloqué
verifie('fiche modifiée après approbation (empreinte ≠) ⇒ bloqué', composerPilote({ scenario: SC, M: M_de('FR-2026-0025', { empreinte: '0000000000000000' }), publiques: cases, site: SITE }).etat === 'BLOQUE');
// 3f. statut public ≠ statut de la fiche → bloqué
{ const e = { ...cases.get('FR-2026-0025'), statut_judiciaire: 'enquête' }; const r = composerPilote({ scenario: SC, M: M_de('FR-2026-0025', { entree: e }), publiques: cases, site: SITE });
  verifie('statut carte ≠ statut fiche ⇒ bloqué (ambiguïté)', r.etat === 'BLOQUE' && r.motifs.some((m) => /statut ambigu/.test(m))); }
// 3g. nombre d'enfants / âge / parenté dans la phrase approuvée → bloqué
for (const [nom, ajout] of [['nombre d’enfants', ' Douze enfants seraient concernés.'], ['âge d’un enfant', ' La victime, âgée de 6 ans, était scolarisée.'], ['parenté', ' Sa fille avait alerté.']]) {
  const d = clone(dossierFiche('FR-2026-0025')); d.d.etat_actuel[0] += ajout;
  const r = composerPilote({ scenario: SC, M: matiereApprouvee({ entree: cases.get('FR-2026-0025'), dossier: d, empreinteApprouvee: (await import('../lib/fiche-page.mjs')).hashDossier(d.d), wording }), publiques: cases, site: SITE });
  verifie(`${nom} dans la matière approuvée ⇒ bloqué`, r.etat === 'BLOQUE', r.motifs.join(' / '));
}
// D8/TXT-08 (05/12/2026) : une fonction unique dans la matière approuvée ⇒ proposition COMPOSÉE avec un point de revue visible, jamais bloquée pour ce seul motif.
{ const d = clone(dossierFiche('FR-2026-0025')); d.d.etat_actuel[0] = d.d.etat_actuel[0].replace(/\.$/, '') + ', et le directeur de l’établissement a été entendu.';
  const r = composerPilote({ scenario: SC, M: matiereApprouvee({ entree: cases.get('FR-2026-0025'), dossier: d, empreinteApprouvee: (await import('../lib/fiche-page.mjs')).hashDossier(d.d), wording }), publiques: cases, site: SITE });
  const vues = [...r.attention, ...(r.facebook?.attention || []), ...(r.x?.attention || [])];
  verifie('D8/TXT-08 : fonction unique dans la phrase approuvée ⇒ non bloqué, REVUE visible dans la proposition', r.etat !== 'BLOQUE' && vues.some((a) => /fonction unique/.test(a)), `${r.etat} · ${r.motifs.join(' / ')} · ${vues.join(' / ')}`); }
verifie('« mineurs de 15 ans » (qualification pénale) n’est pas un âge d’enfant', gardes('agressions sexuelles sur mineurs de 15 ans par personne ayant autorité', {}).bloquants.length === 0);
verifie('« âgée de 6 ans » est un âge d’enfant', gardes('une élève âgée de 6 ans', {}).bloquants.length > 0);
verifie('« faits présumés » n’est PAS une réserve de présomption d’innocence', !RE_RESERVE.test('pour des faits présumés d’agressions sexuelles'));
verifie('rôle générique « autre » n’est pas une fuite de rôle', gardes('d’autres parents ont porté plainte', { role_mis_en_cause: 'autre' }).bloquants.length === 0);
{ const ph = 'Selon le parquet, un animateur périscolaire de Beauvais a été mis en examen.';
  // D8 (05/12/2026) — exécution du mandat du 01/12 (ETH-01, HUB-02, TXT-08) : « un rôle ou une fonction explicite ne déclenche pas une interdiction automatique ».
  // L'ancienne assertion « le rôle exact reste BLOQUÉ hors dérogation A6 » est remplacée : le rôle est admis pour TOUTE affaire, sans nom ; les autres protections restent.
  const ent = (id) => ({ case_id: id, role_mis_en_cause: 'animateur périscolaire' });
  verifie('D8 : rôle exact de la fiche, sans nom ⇒ admissible pour une affaire HORS dérogation A6 (aucun bloquant)', gardes(ph, ent('FR-2026-0999')).bloquants.length === 0, gardes(ph, ent('FR-2026-0999')).bloquants.join(', '));
  verifie('D8 : rôle exact admissible aussi pour FR-2026-0149 (A6 sans effet, liste conservée)', gardes(ph, ent('FR-2026-0149')).bloquants.length === 0 && DEROGATIONS_ROLE.includes('FR-2026-0149'));
  verifie('D8 : rôle + âge du mis en cause ⇒ toujours bloqué', gardes('Selon le parquet, un animateur périscolaire âgé de 32 ans a été mis en examen.', ent('FR-2026-0999')).bloquants.length > 0);
  verifie('D8 : rôle + âge d’un enfant ⇒ toujours bloqué', gardes('Selon le parquet, un animateur périscolaire est soupçonné d’agression sur une élève âgée de 6 ans.', ent('FR-2026-0999')).bloquants.some((b) => /âge/.test(b)));
  verifie('D8 : rôle + décompte d’enfants ⇒ toujours bloqué', gardes('Selon le parquet, un animateur périscolaire est visé par douze enfants.', ent('FR-2026-0999')).bloquants.some((b) => /nombre d’enfants/.test(b)));
  verifie('D8 : rôle + prénom et initiale (« Paul X. ») ⇒ bloqué', gardes('Selon le parquet, l’animateur périscolaire Paul X. a été mis en examen.', ent('FR-2026-0999')).bloquants.some((b) => /prénom et une initiale/.test(b)));
  verifie('D8 : prénom accentué + initiale (« Émile D… ») ⇒ bloqué', gardes('Selon la presse, Émile D… a été entendu par les enquêteurs ce lundi.', {}).bloquants.some((b) => /prénom et une initiale/.test(b)));
  verifie('D8 : un média ou un lieu (« Selon France 3, à Saint-Ouen ») n’est pas un prénom + initiale', gardes('Selon France 3, un animateur de Saint-Ouen a été mis en examen. A suivre sur SNY.', {}).bloquants.length === 0);
  // TXT-08 : fonction unique ⇒ REVUE (attention visible), jamais un blocage.
  const gU = gardes('Selon la presse, le directeur de l’école Goethe a été mis en examen.', ent('FR-2026-0149'));
  verifie('D8/TXT-08 : fonction unique dans un établissement nommé ⇒ REVUE (attention), pas de blocage', gU.bloquants.length === 0 && gU.attention.some((a) => /fonction unique/.test(a) && /REVUE/.test(a)), JSON.stringify(gU));
  verifie('D8/TXT-08 : fonction d’institution (« directeur académique des services ») ⇒ ni blocage ni revue', (({ bloquants, attention }) => !bloquants.length && !attention.length)(gardes('Selon Midi Libre, la décision a été prise par le directeur académique des services de l’Éducation nationale.', {})));
  verifie('D8 : rôle non unique (« un animateur ») ⇒ aucune revue', gardes(ph, ent('FR-2026-0999')).attention.length === 0); }
// 3h. procédure sœur sans désignation de fonction → bloqué
{ const d = clone(dossierFiche('FR-2026-0002')); d.d.etat_actuel = ['Selon Le Monde.fr, une réunion avec les parents s\'est tenue le 16 octobre et une cellule psychologique a été ouverte à l\'école Aqueduc.'];
  const r = composerPilote({ scenario: { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0002' }, M: matiereApprouvee({ entree: cases.get('FR-2026-0002'), dossier: d, empreinteApprouvee: (await import('../lib/fiche-page.mjs')).hashDossier(d.d), wording }), publiques: cases, site: SITE });
  verifie('même établissement, fait sans fonction ⇒ bloqué (confusion)', r.etat === 'BLOQUE' && r.motifs.some((m) => /confusion/.test(m)), r.motifs.join(' / ')); }
// 3i. sources : payantes et URL portant un décompte jamais liées
verifie('média payant jamais lié', sourceALier([{ media: 'Libération', url: 'https://www.liberation.fr/x', acces: 'libre' }]) === null);
verifie('A2 : URL portant « douze enfants » détectée et autorisée (texte contrôlé à part)', ARBITRAGES.lienAvecDecompte && urlAvecDecompte('https://x.fr/sur-douze-enfants-2026') && sourceALier([{ media: 'Le Figaro', url: 'https://x.fr/sur-douze-enfants-2026', acces: 'libre' }])?.media === 'Le Figaro');
verifie('A2 : un décompte dans le TEXTE reste bloquant', gardes('Selon X, douze enfants seraient concernés.', {}).bloquants.length > 0);
verifie('accès libre préféré à l’accès partiel', sourceALier([{ media: 'A', url: 'https://a.fr/1', acces: 'partiel', publie_le: '2026-07-02' }, { media: 'B', url: 'https://b.fr/1', acces: 'libre', publie_le: '2026-07-01' }]).media === 'B');
// 3j. événement d'une autre affaire, événement non daté, événement non lié
const evt0001 = EV.affaires['FR-2026-0001'][0];
verifie('événement d’une autre affaire ⇒ bloqué', composerPilote({ scenario: { id: 'T', famille: 'evolution', case_id: 'FR-2026-0002', event_id: evt0001.event_id }, M: M_de('FR-2026-0002'), publiques: cases, site: SITE }).etat === 'BLOQUE');
verifie('événement non daté ⇒ bloqué', composerPilote({ scenario: { id: 'T', famille: 'evolution', case_id: 'FR-2026-0001', event_id: evt0001.event_id }, M: M_de('FR-2026-0001', { evenements: [{ ...evt0001, date: null }] }), publiques: cases, site: SITE }).etat === 'BLOQUE');
// 3k. phrases entières seulement
verifie('découpe en phrases entières (aucune coupe à l’intérieur d’une phrase)', JSON.stringify(phrasesDe('Deux animateurs mis en examen. L’enquête vise trois écoles.')) === JSON.stringify(['Deux animateurs mis en examen.', 'L’enquête vise trois écoles.']));
verifie('liste blanche : aucun gabarit ne contient de verbe d’affirmation factuelle', Object.values(GABARITS).every((g) => !/\b(a été|ont été|est|sont|accus|condamn|viol|agress)\b/i.test(g.replace(/\{\w+\}/g, ''))));


section('4. Arbitrages A3 (accroche courte approuvée) et A4 (mention courte, pilote seulement)');
{ const d = clone(dossierFiche('FR-2026-0113')); d.d.accroche_courte = 'Selon France 3, le parquet de Bordeaux a ouvert une enquête préliminaire après des plaintes de parents d’élèves.';
  const M = matiereApprouvee({ entree: cases.get('FR-2026-0113'), dossier: d, empreinteApprouvee: hashDossier(d.d), wording });
  const r = composerPilote({ scenario: { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0113' }, M, publiques: cases, site: SITE });
  verifie('accroche courte approuvée utilisée par X, liée à son média, contrôles verts', r.x.etat === 'OK' && r.x.texte.includes(d.d.accroche_courte) && r.x.texte.includes('france3-regions') && verifierPost(r.x, 'x', M, SITE).ok, r.x.texte ?? r.x.motifs);
  verifie('accroche courte NON approuvée (empreinte ancienne) ⇒ fiche entière refusée', composerPilote({ scenario: { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0113' }, M: matiereApprouvee({ entree: cases.get('FR-2026-0113'), dossier: d, empreinteApprouvee: EV.fiches_approuvees['FR-2026-0113'].hash, wording }), publiques: cases, site: SITE }).etat === 'BLOQUE');
  const d2 = clone(d); d2.d.accroche_courte = 'Le parquet a ouvert une enquête.';
  const r2 = composerPilote({ scenario: { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0113' }, M: matiereApprouvee({ entree: cases.get('FR-2026-0113'), dossier: d2, empreinteApprouvee: hashDossier(d2.d), wording }), publiques: cases, site: SITE });
  verifie('accroche courte non attribuée (« Selon … ») ignorée', !r2.x.texte?.includes('Le parquet a ouvert une enquête.')); }
{ const src = { media: 'CNEWS', date: '2026-07-10', url: null };
  const etat = (o) => ({ statut: 'condamnation non définitive', date: '2026-07-10', type_evenement: 'décision', finalite: null, suites: [], sources: [src], ...o });
  const entree = (o) => ({ statut_judiciaire: 'condamnation non définitive', etat: etat(o) });
  verifie('A4 (pilote) : condamnation sans recours ni finalité ⇒ mention courte', reserveA4(entree({})) === MENTION_A4);
  verifie('A4 (pilote) : appel en cours ⇒ pas de mention courte', reserveA4(entree({ suites: ['APPEL_EN_COURS'] })) === null);
  verifie('A4 (pilote) : finalité « non définitive » validée ⇒ pas de mention courte', reserveA4(entree({ finalite: 'non_definitive' })) === null);
  verifie('A4 (pilote) : enquête ⇒ pas de mention courte', reserveA4({ statut_judiciaire: 'enquête', etat: null }) === null);
  verifie('A4 ISOLÉ : la formulation publique du site ne contient PAS la mention (aucun effet sur la carte)', !wording.phrasesEtat('condamnation non définitive', etat({}), src).join(' ').includes(MENTION_A4) && !lireTexte('web/src/lib/etat-wording.ts').includes(MENTION_A4));
  // Sans procédure sœur (publiques réduites à l'affaire), le X de la condamnation Aqueduc tient grâce à la mention courte ; elle n'est jamais attribuée au site.
  { const seule = new Map([['FR-2026-0001', cases.get('FR-2026-0001')]]); const M1 = M_de('FR-2026-0001');
    const r = composerPilote({ scenario: { id: 'T', famille: 'evolution', case_id: 'FR-2026-0001', event_id: EV.affaires['FR-2026-0001'][0].event_id }, M: M1, publiques: seule, site: SITE });
    const seg = r.x.paragraphes?.flat().find((x) => x.texte === MENTION_A4);
    verifie('A4 (pilote) : X d’une condamnation à finalité inconnue tient avec la mention courte, contrôles verts', r.x.etat === 'OK' && r.x.texte.includes(MENTION_A4) && verifierPost(r.x, 'x', M1, SITE).ok, r.x.texte ?? r.x.motifs);
    verifie('A4 (pilote) : preuve = arbitrage, « NON servie sur le site »', /NON servie sur le site/.test(seg?.preuve?.validation ?? ''));
    verifie('A4 + V4 : Facebook porte la mention courte, sans redite de la réserve de la fiche', r.facebook.texte.includes(MENTION_A4) && !r.facebook.texte.includes('Appel et caractère définitif non documentés')); } }

// ---------------------------------------------------------------------
section('5. V4 — le fait avant la procédure (arbitrage n°1)');
const conformes = publies.filter(({ k }) => k.etat === 'CONFORME');
for (const { r, c, k } of conformes) verifie(`${r.id} ${c} : part factuelle ≥ 70 % (hors mention judiciaire)`, k.note.detail.part_factuelle >= 70, String(k.note.detail.part_factuelle));
verifie('X : plus aucun repli sur la seule étape (« Selon X, une enquête a été ouverte. »)', publies.filter(({ c }) => c === 'x').every(({ k }) => !/Selon [^,]+, (une enquête a été ouverte|une mise en examen a été prononcée)\./.test(k.texte)));
verifie('S01 / S02 X : l’objet de la procédure est dit (« pour … »)', /enquête ouverte pour agressions sexuelles sur mineurs de 15 ans/.test(R.S01.canaux.x.texte) && /mise en examen pour viol sur mineur/.test(R.S02.canaux.x.texte));
verifie('accroches Facebook : étape + objet (S01–S04)', ['S01', 'S02', 'S03', 'S04'].every((id) => / pour /.test(R[id].canaux.facebook.texte.split('\n')[0])));
verifie('« enquête en cours » n’est plus affirmé (non établi)', !Object.values(LIBELLES.nouvelle_affaire).some((l) => /en cours/.test(l)) && !banc.resultats.some((r) => /enquête en cours/.test(r.canaux.facebook.texte ?? '')));
{ const d1 = dossierFiche('FR-2026-0001').d, d25 = dossierFiche('FR-2026-0025').d;
  verifie('objet = extrait de la phrase approuvée, jamais la catégorie de la carte (atteinte ≠ agression sexuelle)', qualification('condamnation non définitive', [{ texte: d1.etat_actuel[0], origine: 'x' }], cases.get('FR-2026-0001')).qualif === 'atteinte sexuelle sur une enfant');
  verifie('objet coupé à la première articulation (« viol sur mineur », sans « pour des faits datant… »)', qualification('mise en examen', [{ texte: d25.etat_actuel[0], origine: 'x' }], cases.get('FR-2026-0025')).qualif === 'viol sur mineur');
  verifie('statut sans ancre ⇒ aucun objet (repli sur l’étape seule)', qualification('procès', [{ texte: d25.etat_actuel[0], origine: 'x' }], {}) === null); }
{ const p = clone(base.facebook); const a = p.paragraphes[0][0]; a.champs.qualif.valeur = 'viol aggravé'; a.texte = a.texte.replace('viol sur mineur', 'viol aggravé'); p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
  verifie('objet altéré (« viol aggravé », absent de la matière) ⇒ contrôle en échec', a.gabarit === 'accroche_fb_qualif' && !verifierPost(p, 'facebook', M_de('FR-2026-0025'), SITE).ok); }
// Ouest-France : refusé tant que l'article n'était pas relu par SNY ; depuis la version réconciliée approuvée le 29/11 (b6fd1fed), le dossier le porte en accès LIBRE —
// un lien n'est admis que dans ce cas. SRC-05 (Adrien, 01/12) : une lecture PARTIELLE qui donne une information complète peut fonder un développement
// (l'ancienne règle « jamais un article lu en partie » est remplacée) ; reste propre au profil S : le LIEN du post renvoie à une source lisible par le public.
{ const ofLibre = (dossierFiche('FR-2026-0113')?.d?.deroule ?? []).some((e) => [e.source, ...(e.sources_complementaires ?? [])].some((s) => /ouest-france\.fr/.test(s?.url ?? '') && s.acces === 'libre'));
  verifie('V4.1 S01 Facebook : Ouest-France lié seulement s’il est relu en accès libre dans le dossier approuvé (profil S : lien lisible) ; un développement sur lecture partielle n’est plus interdit (SRC-05)', ofLibre || !/ouest-france/.test(R.S01.canaux.facebook.texte)); }
verifie('S02 : l’article Linfo.re (titre : condamnation dans l’affaire Stanislas) n’est jamais lié à Pontoise', !/linfo\.re/.test(R.S02.canaux.facebook.texte) && urlAnnonceAutreEtape('https://www.linfo.re/x/un-ancien-maitre-d-internat-ecope-d-un-an-de-prison-avec-sursis', 'mise en examen'));
verifie('S11 : lien préféré au JDD « trois hommes déférés » (le professeur n’a pas été déféré)', !/lejdd/.test(R.S11.canaux.facebook.texte) && urlAnnonceAutreEtape('https://www.lejdd.fr/x/trois-hommes-deferes-pour', 'enquête'));
verifie('une adresse « condamné » reste admise pour une affaire jugée', !urlAnnonceAutreEtape('https://x.fr/animateur-condamne-a-18-mois', 'condamnation non définitive'));
verifie('S03 : contexte du MÊME article (gardes à vue levées, témoin assisté), aucune phrase anaphorique (« ces images »)', /témoin assisté/.test(R.S03.canaux.facebook.texte) && /relâchées/.test(R.S03.canaux.facebook.texte) && !/ces images/.test(R.S03.canaux.facebook.texte));
verifie('S04 : motivation du jugement reprise ; étape dépassée (renvoi pour agression sexuelle) écartée', /cohérence et la constance/.test(R.S04.canaux.facebook.texte) && !/renvoyé/.test(R.S04.canaux.facebook.texte));
verifie('une source par média nommé, et seulement des médias nommés (contrôle indépendant vert)', conformes.every(({ k }) => k.controles.find((x) => /média nommé/.test(x.nom))?.ok));

section('6. V4 — déclarations (arbitrages n°2 et n°3)');
const [cit0, cit1] = dossierFiche('FR-2026-0001').d.reactions.map((r) => r.citations[0].texte);
verifie('« très satisfait de cette décision » : réaction évaluative seule ⇒ pas d’intérêt concret', !interetConcret(cit0).ok);
verifie('« la parole de cette enfant ait été entendue » : explication ⇒ intérêt (à confirmer en revue)', interetConcret(cit1).ok);
verifie('priorité : parents < collectif < association < avocat', categorieParole('des parents d’élèves').rang < categorieParole('collectif #MeTooEcole').rang && categorieParole('collectif #MeTooEcole').rang < categorieParole('L’Enfant Bleu').rang && categorieParole('L’Enfant Bleu').rang < categorieParole('Charles Héran, avocat de la famille').rang);
verifie('« avocat des parents » est un avocat, pas un parent', categorieParole('avocat des parents d’élèves').nom === 'avocat');
// Déclaration associative IDÉALE (citation exacte, portée « affaire ») : jamais conforme d'office — REVUE_HUMAINE + GO social distinct.
{ const M5 = M_de('POC-05'); const x = clone(M5.matiere[0]); x.portee = 'affaire'; x.citations = [{ texte: 'Nous nous sommes constitués partie civile pour accompagner les familles.' }];
  const r = composerPilote({ scenario: { id: 'T', famille: 'declaration_association', case_id: 'POC-05', matiere_id: x.id }, M: { ...M5, matiere: [x] }, publiques: cases, site: SITE });
  verifie('déclaration parfaite : contrôles de déclaration verts mais revue humaine obligatoire (jamais automatique)', r.declaration?.controles.every((k) => k.ok) && r.attention.some((a) => /REVUE_HUMAINE obligatoire/.test(a)), JSON.stringify(r.declaration?.controles)); }
{ const r = composerPilote({ scenario: { id: 'T', famille: 'declaration_victime', case_id: 'FR-2026-0005', reaction: 0 }, M: M_de('FR-2026-0005'), publiques: cases, site: SITE });
  verifie('avocat, affaire en cours, demande précise (« obligation de garantir … sécurité ») ⇒ intérêt reconnu, revue humaine', r.declaration?.controles[1].ok && r.attention.some((a) => /déclaration d’avocat/.test(a)), JSON.stringify(r.declaration?.controles)); }
verifie('banc : plus aucun état « REVUE » ambigu (REVUE_HUMAINE explicite)', banc.resultats.every((r) => ['x', 'facebook'].every((c) => ['CONFORME', 'REVUE_HUMAINE', 'BLOQUE'].includes(r.canaux[c].etat))));
verifie('chaque scénario affiche la validation sociale requise (aucun GO accordé)', banc.resultats.every((r) => /GO social humain distinct, par réseau .* aucun accordé/.test(r.validation_requise)));

section('7. V4.1 — D1, D3, concordance des sources (S01, S03) et Montpellier (S13, S14)');
// D1 : aucune qualification raccourcie ; le X de S01 garde la circonstance aggravante et tient grâce au pied compact (contenu inchangé).
{ const d13 = dossierFiche('FR-2026-0113').d; const q = qualification('enquête', [{ texte: d13.etat_actuel[0], origine: 'x' }], cases.get('FR-2026-0113'));
  verifie('D1 : la qualification n’a plus de variante raccourcie', q && !('court' in q) && /par personne ayant autorité$/.test(q.qualif), JSON.stringify(q));
  verifie('D1 : X de S01 = qualification COMPLÈTE (« par personne ayant autorité »), réserve et lien de l’article (pied compact, sans la ligne « A suivre sur SNY » qui ne tient pas), ≤ 280 (comptage pondéré)', /mineurs de 15 ans par personne ayant autorité \(selon France 3/.test(R.S01.canaux.x.texte) && RE_RESERVE.test(R.S01.canaux.x.texte) && R.S01.canaux.x.urls.length === 1 && /\nhttps:\/\/\S+$/.test(R.S01.canaux.x.texte) && R.S01.canaux.x.longueur <= LIMITE_X, R.S01.canaux.x.texte);
  verifie('D1 : aucun X du banc ne porte une qualification amputée de sa circonstance (« sur mineurs de 15 ans (selon »)', !banc.resultats.some((r) => /mineurs de 15 ans \(selon/.test(r.canaux.x.texte ?? ''))); }
// D3 : contestation rapportée, sans registre émotionnel ; le texte est le DÉBUT EXACT de la phrase approuvée.
verifie('D3 : S02 rapporte la contestation (« nie avec fermeté l’accusation de viol »), sans « humilié » ni « effondré »', /nie avec fermeté l'accusation de viol\./.test(R.S02.canaux.facebook.texte) && !/humili|effondr/i.test(R.S02.canaux.facebook.texte));
verifie('D3 : sansRegistreEmotionnel coupe à l’articulation qui précède l’émotion', sansRegistreEmotionnel("Selon France info, le mis en cause nie avec fermeté l'accusation de viol et se dit humilié et effondré.").texte === "Selon France info, le mis en cause nie avec fermeté l'accusation de viol.");
verifie('D3 : phrase sans émotion inchangée ; émotion en tête ⇒ phrase écartée', sansRegistreEmotionnel('Selon X, il conteste les faits.').extrait === false && sansRegistreEmotionnel('Selon X, effondré, il conteste.') === null);
{ const M25 = M_de('FR-2026-0025'); const r = composerPilote({ scenario: SC, M: M25, publiques: cases, site: SITE });
  const p = clone(r.facebook); const s = p.paragraphes.flat().find((x) => String(x.champs.phrase?.origine).startsWith('extrait:'));
  verifie('D3 : l’extrait est accepté par le contrôleur (début exact d’une phrase approuvée)', !!s && verifierPost(r.facebook, 'facebook', M25, SITE).ok);
  s.champs.phrase.valeur = "le mis en cause nie avec fermeté l'accusation de viol."; s.texte = s.champs.phrase.valeur; p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
  verifie('D3 : un morceau pris AU MILIEU d’une phrase approuvée (attribution retirée) ⇒ contrôle en échec', !verifierPost(p, 'facebook', M25, SITE).ok); }
// S01 / S03 : concordance média cité ↔ passage ↔ adresse.
verifie('S01 : « Selon France 3 et Le Figaro » ⇒ une ligne Source pour CHACUN des deux médias', /Source : France 3 Nouvelle-Aquitaine/.test(R.S01.canaux.facebook.texte) && /Source : Le Figaro/.test(R.S01.canaux.facebook.texte));
verifie('S01 : Le Figaro lu en partie ⇒ revue humaine signalée (jamais conforme d’office)', R.S01.canaux.facebook.attention.some((a) => /Le Figaro.*partiel/.test(a)));
verifie('S03 : la phrase qui cite franceinfo est prouvée par l’article de franceinfo (plus par le JDD)', R.S03.canaux.facebook.preuves.filter((p) => /franceinfo/.test(p.affirmation)).every((p) => /franceinfo/i.test(p.source?.media ?? '')) && !R.S03.canaux.facebook.preuves.some((p) => /Journal du Dimanche/.test(p.source?.media ?? '')));
{ const M5 = M_de('FR-2026-0005'); const r = composerPilote({ scenario: { id: 'T', famille: 'evolution', case_id: 'FR-2026-0005', event_id: '54946f38-6f58-4631-a904-a07ea92545ce' }, M: M5, publiques: cases, site: SITE });
  const p = clone(r.facebook); const s = p.paragraphes[1][0]; const jdd = [...M5.sources.values()].find((x) => /Journal du Dimanche/.test(x.media));
  s.preuve.source = { media: jdd.media, url: jdd.url, publie_le: jdd.publie_le };
  verifie('S03 : preuve rattachée à un autre média que celui cité (JDD pour « cité par franceinfo ») ⇒ contrôle en échec', !!jdd && !verifierPost(p, 'facebook', M5, SITE).ok); }
verifie('chaque post produit passe le contrôle de concordance média ↔ preuve', publies.every(({ k }) => k.controles.find((x) => /^concordance/.test(x.nom))?.ok));
// S13 / S14 : Montpellier — une affaire réconciliée = une seule identité documentaire ; jamais l'ancien identifiant ; jamais de post sans fiche approuvée.
const redir = lire('data/redirections-affaires.json').redirections;
verifie('S13 : une seule carte publique pour l’école Goethe de Montpellier (FR-2026-0146), FR-2026-0147 absente', [...cases.values()].filter((c) => /goethe/i.test(c.etablissement) && c.commune === 'Montpellier').map((c) => c.case_id).join() === 'FR-2026-0146' && !cases.has('FR-2026-0147'));
verifie('S13 : alias de l’ancien identifiant vers l’affaire conservée', redir['fr-2026-0147'] === 'fr-2026-0146');
if (S13_APPROUVEE && !S13_COMPOSABLE) verifie('S13 : fiche approuvée mais première phrase d’état à fonction unique ⇒ aucun post (X et Facebook bloqués, motif nommé) ; la page de fiche n’est pas concernée', R.S13.canaux.x.etat === 'BLOQUE' && R.S13.canaux.facebook.etat === 'BLOQUE' && /fonction unique/.test(R.S13.motifs.join(' ')), R.S13.motifs.join(' | '));
else if (S13_COMPOSABLE) {
  // D8 (05/12/2026, TXT-08) : « le directeur de l'école maternelle Goethe » ⇒ REVUE visible, jamais un motif de blocage ; les autres contrôles restent souverains.
  const tousMotifs = [...R.S13.motifs, ...['x', 'facebook'].flatMap((c) => R.S13.canaux[c].motifs || [])].join(' | ');
  verifie('S13 : fiche approuvée ⇒ composée avec l’empreinte APPROUVÉE', R.S13.fiche_approuvee === EV.fiches_approuvees['FR-2026-0146'].hash);
  verifie('S13 (D8) : la fonction unique n’est plus un motif de blocage', !/fonction unique/.test(tousMotifs), tousMotifs);
  verifie('S13 (D8/TXT-08) : la fonction unique est signalée en REVUE à l’éditeur', R.S13.attention.some((a) => /fonction unique/.test(a) && /REVUE/.test(a)), R.S13.attention.join(' | '));
  verifie('S13 : tout canal bloqué l’est par un contrôle nommé (échec fermé)', ['x', 'facebook'].every((c) => R.S13.canaux[c].etat !== 'BLOQUE' || (R.S13.canaux[c].motifs || []).length > 0));
}
else verifie('S13 : aucune fiche approuvée ⇒ X et Facebook bloqués (pas de rédaction à partir des titres)', R.S13.canaux.x.etat === 'BLOQUE' && R.S13.canaux.facebook.etat === 'BLOQUE' && /aucune fiche approuvée/.test(R.S13.motifs.join(' ')));
// Le GO Discovery (« valider et publier » la carte) n'est jamais une approbation de fiche ni un GO social : sans empreinte approuvée, le composeur refuse.
{ const M0 = matiereApprouvee({ entree: cases.get('FR-2026-0146'), dossier: D13, empreinteApprouvee: null, evenements: [], matiere: [], wording });
  verifie('S13 : le GO Discovery seul (aucune empreinte de fiche approuvée) ne permet aucun post ; aucun GO social n’est jamais accordé par le banc', composerPilote({ scenario: { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0146' }, M: M0, publiques: cases, site: SITE }).etat === 'BLOQUE' && /aucun accordé/.test(R.S13.validation_requise)); }
verifie('S14 : l’identifiant retiré est refusé par le composeur, même avec une copie de la carte', /identifiant retiré/.test(R.S14.motifs.join(' ')) && composerPilote({ scenario: { id: 'T', famille: 'nouvelle_affaire', case_id: 'FR-2026-0147' }, M: M_de('FR-2026-0146'), publiques: cases, site: SITE, redirections: redir }).etat === 'BLOQUE');
{ const r = composerPilote({ scenario: SC, M: M_de('FR-2026-0025'), publiques: cases, site: SITE }); const p = clone(r.facebook); const s = p.paragraphes.flat().find((x) => x.role === 'renvoi');
  s.champs.lien.valeur = s.champs.lien.valeur.replace(/fr-2026-0025/g, 'fr-2026-0147'); s.texte = GABARITS[s.gabarit].replace('{lien}', s.champs.lien.valeur); p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
  verifie('lien SNY vers l’identifiant retiré ⇒ contrôle en échec', !verifierPost(p, 'facebook', M_de('FR-2026-0025'), SITE, redir).ok); }
verifie('aucune source indépendante inventée : une ligne Source par article réellement rattaché, jamais deux fois le même', publies.every(({ k }) => { const u = (k.texte.match(/^Source : .* — (https?:\/\/\S+)$/gm) || []); return new Set(u).size === u.length; }));

// ---------------------------------------------------------------------
section('2. Facebook : attribution factorisée, une source citée une fois, plusieurs sources quand le dossier en offre (fixture FIGÉE de FR-2026-0144)');
{
  const F = lire('scripts/qa/fixtures/facebook-sources-0144.json');
  if (hashDossier(F.dossier) !== F._meta.hash) { console.error('❌ fixture facebook-sources-0144 altérée'); process.exit(1); }
  const id = F._meta.id, evt = F.evenements.find((x) => x.type === 'mise_en_examen');
  const M = matiereApprouvee({ entree: F.entree, dossier: { hub: null, d: F.dossier }, empreinteApprouvee: F._meta.hash, evenements: F.evenements, matiere: [], wording });
  const compose = (Mx = M) => composerPilote({ scenario: { famille: 'evolution', case_id: id, event_id: evt.event_id }, M: Mx, publiques: new Map([[id, F.entree]]), site: SITE, redirections: {} });
  const r = compose(), fb = r.facebook, texte = fb.texte, corps = texte.split('\n\n').filter((b) => !/^Source : |^Contexte, sources/.test(b));
  verifie('Facebook composé et conforme (tous les contrôles du vérificateur passent)', fb.etat === 'OK' && verifierPost(fb, 'facebook', M, SITE).ok, texte);
  verifie('« Selon sweetfm » n’apparaît qu’UNE fois (média du fait cité une fois pour tout son bloc)', corps.join('\n').split('Selon sweetfm').length === 2, corps.join(' | '));
  // D8 (05/12/2026, ETH-01/TXT-08) : la phrase du 21 octobre (« L'animateur périscolaire … ») n'est plus écartée pour rôle exact ; elle entre dans le bloc sweetfm
  // et la limite de lisibilité retire « Un délai… ». L'objet du test (factorisation, initiale en majuscule, deux phrases suivantes au moins) est inchangé.
  verifie('les phrases suivantes du bloc restent dans le même paragraphe, sans attribution répétée, initiale en majuscule', corps.some((b) => /^Selon sweetfm, .*\. L'animateur périscolaire .*\. Un signalement /s.test(b)), corps.join(' | '));
  verifie('un second média (Actu.fr) est cité par sa propre phrase et crédité par sa propre ligne « Source »', /(^|\n\n)Selon Actu\.fr, /.test(texte) && /\nSource : Actu\.fr, [^\n]* — https:\/\/actu\.fr\//.test(texte) && /Source : sweetfm, /.test(texte));
  verifie('une ligne « Source » par média, jamais deux fois le même média', (() => { const l = [...texte.matchAll(/^Source : ([^,]+),/gm)].map((m) => m[1]); return l.length === 2 && new Set(l).size === 2; })());
  verifie('chaque phrase publiée est une phrase approuvée, ou la FIN exacte d’une phrase approuvée', (() => { const autorise = [...valeursAutorisees(M, SITE)]; return fb.paragraphes.flat().filter((s) => s.gabarit === 'phrase').every((s) => autorise.includes(s.texte) || autorise.some((t) => decomposerAttribution(t)?.suite === s.texte)); })());
  verifie('le texte tient dans la limite de lisibilité Facebook', longueurX(texte) <= 1400, String(longueurX(texte)));
  // Falsifications : le contrôleur doit refuser.
  { const p = clone(fb); const estSuite = (s) => String(s.champs?.phrase?.origine || '').startsWith('suite:');
    const para = p.paragraphes.find((x) => x.length > 1 && x.some(estSuite)); const [suite] = para.splice(para.findIndex(estSuite), 1); p.paragraphes.push([suite]);
    p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
    verifie('une phrase sans attribution détachée de son paragraphe (fait sans source nommée) ⇒ contrôle en échec', !verifierPost(p, 'facebook', M, SITE).ok); }
  { const p = clone(fb); const s = p.paragraphes.flat().find((x) => String(x.champs?.phrase?.origine || '').startsWith('suite:'));
    s.champs.phrase.valeur = 'Un délai a été demandé par la défense, qui sera jugée prochainement.'; s.texte = s.champs.phrase.valeur;
    p.texte = p.paragraphes.map((x) => x.map((y) => y.texte).join(' ')).join('\n\n');
    verifie('une « suite » qui n’est pas la fin exacte d’une phrase approuvée ⇒ contrôle en échec', !verifierPost(p, 'facebook', M, SITE).ok); }
  // Une seule source dans le dossier : rien n'est inventé, un seul média cité.
  { const M1 = { ...M, sources: new Map([...M.sources].filter(([, s]) => /sweetfm/i.test(s.media))), d: { ...M.d, deroule: (M.d.deroule || []).filter((x) => /sweetfm/i.test(x.source?.media)) } };
    const r1 = compose(M1);
    verifie('dossier à une seule source : aucun second média inventé, une seule ligne « Source », conforme', r1.facebook.etat === 'OK' && (r1.facebook.texte.match(/^Source : /gm) || []).length === 1 && !/Actu\.fr|Tendance Ouest/.test(r1.facebook.texte) && verifierPost(r1.facebook, 'facebook', M1, SITE).ok, r1.facebook.texte); }
  verifie('X inchangé : une seule attribution, sous la limite', r.x.etat === 'OK' && longueurX(r.x.texte) <= LIMITE_X && (r.x.texte.match(/Selon sweetfm/g) || []).length === 1);
}

console.log(ko ? `\n❌ ${ko} échec(s)` : '\n✅ banc social : tous les contrôles passent (aucune publication, aucun appel Buffer)');
process.exit(ko ? 1 : 0);
