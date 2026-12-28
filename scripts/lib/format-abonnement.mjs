// =====================================================================
// scripts/lib/format-abonnement.mjs — FORMAT SOCIAL EXPÉRIMENTAL « ABONNEMENT » (15/12/2026, décision d'Adrien après le Reel Lamarck).
//
// Objectif : convertir des spectateurs non abonnés. Le titre éditorial passe AVANT le lieu, le visuel ne garde que deux ou trois jalons datés, un appel explicite à
// s'abonner promet le suivi ; la fiche reste l'espace de la documentation détaillée. N'est appliqué QU'AUX affaires listées dans data/social-format-abonnement.json
// (premier test : FR-2026-0154) — toute autre affaire garde le format standard (ig-v1), inchangé.
//
// Rien n'est rédigé librement. Chaque élément affiché vient :
//   · d'une TABLE FIXE (titre par type d'affaire × structure, libellé de jalon par type d'étape, en-tête, appel à s'abonner) ;
//   · de la carte publique (établissement, commune, département, type d'affaire, structure, statut) ;
//   · du DOSSIER APPROUVÉ (date écrite d'une étape, extrait EXACT d'une phrase approuvée, média de sa source) ;
//   · de la légende déjà contrôlée (réserves, lignes « Source »).
// Le contrôleur `verifierVisuelAbonnement` refait ces calculs depuis les données brutes et refuse tout ce qui n'en provient pas.
// =====================================================================
import { gardes, dateLongue, plat, etablissementPublic } from './social-editorial.mjs';
import { faces, LOGO, LARGEUR, HAUTEUR, ECHELLES, SIGNATURE, htmlVisuel, esc } from './instagram-visuel.mjs';

/** Version du gabarit expérimental : entre dans l'empreinte de la spécification et dans l'identité validée par le GO. */
export const GABARIT_ABONNEMENT = 'ig-abo-v1';
export const MAX_JALONS = 3;

/** En-tête : une NOUVELLE AFFAIRE RECENSÉE (entrée dans le recensement) n'est pas un fait récent — les jalons portent les dates des faits et de la procédure. */
export const ENTETE_ABONNEMENT = Object.freeze({ new_case: 'Nouvelle affaire recensée', case_update: 'Évolution documentée' });
/** Appel à s'abonner (visuel) : une promesse de suivi, jamais une garantie d'exhaustivité ni de notification. */
export const CTA_VISUEL = 'Abonnez-vous pour suivre les suites de cette affaire.';

// ---------------------------------------------------------------------
// TITRE ÉDITORIAL — table fixe. Seulement pour des faits ALLÉGUÉS (« présumé » est alors exact) ; sinon : pas de titre, format standard.
// ---------------------------------------------------------------------
const TYPES = Object.freeze({
  'agression sexuelle': ['Agression sexuelle', 'présumée'],
  'atteinte sexuelle': ['Atteinte sexuelle', 'présumée'],
  'viol': ['Viol', 'présumé'],
  'violences sexuelles': ['Violences sexuelles', 'présumées'],
});
const STRUCTURES = Object.freeze({
  'maternelle': 'en maternelle', 'élémentaire': 'à l’école élémentaire', 'périscolaire': 'dans le périscolaire', 'collège': 'au collège', 'lycée': 'au lycée',
  'crèche': 'en crèche', 'centre de loisirs': 'en centre de loisirs', 'internat': 'en internat',
});
/** « Atteinte sexuelle présumée en maternelle » ; null si le type, la structure ou l'état des faits ne s'y prête pas. PURE. */
export function titreEditorial(entree) {
  const t = TYPES[entree?.type_affaire], s = STRUCTURES[entree?.type_structure];
  if (!t || !s || entree?.statut_des_faits !== 'allégué') return null;
  return `${t[0]} ${t[1]} ${s}`;
}

/** Affaires du test (liste explicite, versionnée). */
export const affairesAbonnement = (config) => new Set((config?.affaires || []).filter((x) => /^(?:FR-\d{4}-\d{4}|POC-\d+)$/.test(x)));
/** Le format s'applique : affaire listée ET titre calculable. */
export const formatAbonnementPour = (case_id, entree, compo) => !!compo?.formatAbonnement?.has(case_id) && !!titreEditorial(entree);

// ---------------------------------------------------------------------
// JALONS — étapes du dossier approuvé, libellé FIXE par type, date ÉCRITE de l'étape (jamais inventée), extrait EXACT éventuel, média de la source.
// ---------------------------------------------------------------------
const RE_PLACE = /(?:a|ont) été (?:mise?s? en examen (?:et|puis) )?placée?s?|(?:et|puis) placée?s?|placement/i;
/** Libellé fixe d'une étape, ou null (étape non retenue sur le visuel). */
export function libelleJalon(e) {
  const t = String(e?.texte ?? '');
  if (/\b(?:requi|demand|refus|rejet|sollicit|réclam)/i.test(t)) return null; // une mesure demandée n'est pas une mesure prise
  switch (e?.type) {
    case 'signalement': return /parquet|procureur/i.test(t) ? 'Signalement au parquet' : 'Signalement';
    case 'plainte': return /plainte/i.test(t) ? 'Plainte déposée' : null;
    case 'enquete': return e.date && /enquête/i.test(t) ? 'Enquête ouverte' : null;
    case 'mise_en_examen': return /mis\w* en examen/i.test(t) ? 'Mise en examen' : null;
    case 'decision':
      if (RE_PLACE.test(t) && /contrôle judiciaire/i.test(t)) return 'Placement sous contrôle judiciaire';
      if (RE_PLACE.test(t) && /détention provisoire/i.test(t)) return 'Placement en détention provisoire';
      return null;
    default: return null;
  }
}
/** Extrait EXACT (sous-chaîne) qui précise une mesure : la première interdiction rapportée. */
export function detailJalon(e) {
  const m = /interdiction (?:de|d['’])[^,;.]+?(?= et | ainsi |[,;.]|$)/i.exec(String(e?.texte ?? ''));
  return m && m[0].length <= 90 ? m[0] : null;
}
const ACCES_LU = new Set(['libre', 'événement validé', 'information validée']);
/**
 * Jalons du visuel, PURE. Un par libellé ; quand plusieurs étapes portent le même libellé, celle du média qui porte le statut actuel (cohérence des sources), sinon la première.
 * Ordre chronologique (date écrite, sinon date de publication de la source — jamais affichée comme date de l'étape). Au plus MAX_JALONS.
 * @param {object|null} d dossier APPROUVÉ (M.d)  @param {Map} sources M.sources  @param {string|null} statut statut public
 * @returns {{libelle:string, date:string|null, detail:string|null, media:string, etape:number}[]}
 */
export function jalonsAbonnement(d, sources, statut) {
  const etapes = (d?.deroule || []).map((e, i) => ({ e, i, lib: libelleJalon(e), src: e.source?.url ? sources?.get(e.source.url) : null }))
    .filter((x) => x.lib && x.src && ACCES_LU.has(x.src.acces)); // les gardes portent sur ce qui est AFFICHÉ (contrôleur), pas sur la phrase source
  const RANG_STATUT = { 'mise en examen': 'Mise en examen', 'plainte': 'Plainte déposée', 'enquête': 'Enquête ouverte' };
  const mediaStatut = etapes.find((x) => x.lib === RANG_STATUT[statut])?.src.media ?? null;
  const parLib = new Map();
  for (const x of etapes) {
    const deja = parLib.get(x.lib);
    if (!deja || (mediaStatut && deja.src.media !== mediaStatut && x.src.media === mediaStatut)) parLib.set(x.lib, x);
  }
  const cle = (x) => `${/^\d{4}-\d{2}-\d{2}$/.test(String(x.e.date ?? '')) ? x.e.date : String(x.src.publie_le ?? '9999').slice(0, 10)}#${String(x.i).padStart(3, '0')}`;
  return [...parLib.values()].sort((a, b) => cle(a).localeCompare(cle(b))).slice(0, MAX_JALONS)
    .map((x) => ({ libelle: x.lib, date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.e.date ?? '')) ? dateLongue(x.e.date) : null, detail: detailJalon(x.e), media: x.src.media, etape: x.i }));
}

// ---------------------------------------------------------------------
// SPÉCIFICATION et CONTRÔLEUR. PURES.
// ---------------------------------------------------------------------
const COULEUR_STATUT = { 'plainte': '#D97706', 'condamnation définitive': '#E63946', 'condamnation non définitive': '#E63946', 'mise en examen': '#457B9D', 'enquête': '#457B9D', 'procès': '#457B9D' };
/** @param {{paragraphes:object[][]}} post légende Instagram (segments) @param {object} M matière approuvée (entree, d, sources) */
export function specAbonnement(type, post, M) {
  const e = M.entree, segs = post.paragraphes.flat();
  const libelle = segs.find((s) => s.role === 'accroche')?.champs?.libelle?.valeur ?? null;
  return {
    format: 'abonnement', gabarit: GABARIT_ABONNEMENT,
    kicker: ENTETE_ABONNEMENT[type] ?? null, titre: titreEditorial(e),
    etablissement: etablissementPublic(e), commune: e?.commune ?? null, departement: e?.departement ?? null,
    libelle: libelle != null ? String(libelle) : null, couleur: COULEUR_STATUT[e?.statut_judiciaire] ?? '#8B9BAD',
    jalons: jalonsAbonnement(M.d, M.sources, e?.statut_judiciaire ?? null),
    reserves: segs.filter((s) => s.role === 'reserve').map((s) => s.texte),
    cta: CTA_VISUEL,
    sources: segs.filter((s) => s.role === 'attribution').map((s) => s.texte),
    signature: SIGNATURE,
  };
}

/** CONTRÔLEUR INDÉPENDANT : recalcule chaque élément depuis la carte, le dossier approuvé et la légende ; refuse le reste. */
export function verifierVisuelAbonnement(spec, post, type, M) {
  const c = [];
  const ok = (nom, cond, detail = '') => c.push({ nom, ok: !!cond, detail: cond ? '' : detail });
  const e = M.entree, d = M.d, segs = post.paragraphes.flat();
  const parRole = (r) => segs.filter((s) => s.role === r).map((s) => s.texte);
  ok('format et gabarit expérimentaux déclarés', spec.format === 'abonnement' && spec.gabarit === GABARIT_ABONNEMENT);
  ok('en-tête et appel à s’abonner = libellés fixes', spec.kicker === ENTETE_ABONNEMENT[type] && spec.cta === CTA_VISUEL && spec.signature === SIGNATURE);
  ok('titre éditorial = table fixe appliquée à la carte (faits allégués)', !!spec.titre && spec.titre === titreEditorial(e), String(spec.titre));
  ok('lieu = champs de la carte publique', !!spec.commune && spec.commune === e?.commune && spec.etablissement === etablissementPublic(e) && (spec.departement ?? null) === (e?.departement ?? null));
  ok('statut affiché = libellé de l’accroche de la légende', !!spec.libelle && spec.libelle === String(segs.find((s) => s.role === 'accroche')?.champs?.libelle?.valeur ?? ''));
  // Jalons : nombre, puis chaque élément refait depuis l'étape APPROUVÉE qu'il désigne.
  ok(`1 à ${MAX_JALONS} jalons`, spec.jalons.length >= 1 && spec.jalons.length <= MAX_JALONS, String(spec.jalons.length));
  const faux = spec.jalons.filter((j) => {
    const et = d?.deroule?.[j.etape];
    const src = et?.source?.url ? M.sources.get(et.source.url) : null;
    return !et || libelleJalon(et) !== j.libelle || (j.date !== null && j.date !== dateLongue(et.date)) || (j.date === null && /^\d{4}-\d{2}-\d{2}$/.test(String(et.date ?? '')))
      || (j.detail !== null && !String(et.texte).includes(j.detail)) || !src || src.media !== j.media || !ACCES_LU.has(src.acces);
  });
  ok('chaque jalon = étape du dossier approuvé (libellé fixe, date écrite, extrait exact, média de sa source lue)', !faux.length, faux.map((j) => j.libelle).join(', '));
  ok('jalons identiques au recalcul indépendant', JSON.stringify(spec.jalons) === JSON.stringify(jalonsAbonnement(d, M.sources, e?.statut_judiciaire ?? null)));
  const dates = spec.jalons.filter((j) => j.date).map((j) => j.date);
  ok('aucune date répétée ni inventée (une date par jalon daté)', new Set(dates).size === dates.length);
  const res = new Set(parRole('reserve')), att = parRole('attribution');
  ok('réserve judiciaire visible = segments « réserve » de la légende, TOUS', spec.reserves.length >= 1 && spec.reserves.every((t) => res.has(t)) && spec.reserves.length === res.size);
  ok('sources affichées = TOUTES les lignes « Source » de la légende', spec.sources.length >= 1 && spec.sources.length <= 3 && spec.sources.length === att.length && spec.sources.every((t) => att.includes(t)));
  const medias = new Set(spec.jalons.map((j) => plat(j.media)));
  ok('chaque média cité par un jalon figure dans les lignes « Source »', [...medias].every((m) => spec.sources.some((s) => plat(s).includes(m))), [...medias].join(', '));
  const tout = [spec.titre, spec.etablissement, spec.commune, spec.departement, spec.libelle, ...spec.jalons.flatMap((j) => [j.libelle, j.date, j.detail, j.media]), ...spec.reserves, ...spec.sources, spec.cta].filter(Boolean).join(' \n ');
  ok('aucune adresse ni lien sur l’image', !/https?:\/\/|www\./i.test(tout));
  ok('aucun texte tronqué', !/\.\.\.|…/.test(tout));
  const g = gardes(tout, e);
  ok('gardes de sécurité des personnes', !g.bloquants.length, g.bloquants.join(', '));
  return { ok: c.every((x) => x.ok), controles: c };
}

/** Texte alternatif tiré de la spécification validée (jamais d'appel de modèle). */
export function texteAlternatifAbonnement(spec) {
  const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const lieu = maj(`${spec.etablissement ? `${spec.etablissement}, ` : ''}${spec.commune}${spec.departement ? ` (${spec.departement})` : ''}`);
  const jal = spec.jalons.map((j) => maj(`${j.date ? `${j.date} : ` : ''}${j.date ? j.libelle.toLowerCase() : j.libelle}${j.detail ? `, ${j.detail}` : ''}, selon ${j.media}.`));
  return [`Sous nos yeux — ${spec.kicker}. ${spec.titre}. ${lieu} : ${spec.libelle}.`, ...jal, ...spec.reserves, spec.cta, ...spec.sources].join(' ');
}

// ---------------------------------------------------------------------
// HTML : même identité (papier, rouge, DM Sans / Playfair / DM Mono, polices embarquées), même mesure du débordement (jamais de coupe).
// ---------------------------------------------------------------------
export function htmlAbonnement(spec) {
  const jal = spec.jalons.map((j) => `<div class="j">${j.date ? `<p class="jd">${esc(j.date)}</p>` : ''}<p class="jl">${esc(j.libelle)}.</p>${j.detail ? `<p class="jx">${esc(j.detail.charAt(0).toUpperCase() + j.detail.slice(1))}.</p>` : ''}<p class="js">Selon ${esc(j.media)}</p></div>`).join('\n');
  return `<!doctype html><html lang="fr" data-fit="mesure"><head><meta charset="utf-8"><title>sousnosyeux</title><style>
${faces()}
:root{--k:1;--c:${/^#[0-9A-Fa-f]{6}$/.test(spec.couleur) ? spec.couleur : '#8B9BAD'}}
*{box-sizing:border-box}
html,body{margin:0;padding:0;width:${LARGEUR}px;height:${HAUTEUR}px;background:#FAF9F6;overflow:hidden}
.page{width:${LARGEUR}px;height:${HAUTEUR}px;display:flex;flex-direction:column;font-family:'DM Sans',sans-serif;color:#1A1A1A}
header{flex:none;height:120px;padding:0 64px;display:flex;align-items:center;justify-content:space-between;background:#fff;border-bottom:6px solid #E63946}
.logo{display:flex;align-items:center;gap:20px}.logo b{font:700 34px 'DM Sans',sans-serif;letter-spacing:-.5px}
.kicker{font:700 22px/1.3 'DM Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#B42330;text-align:right;max-width:560px}
main{flex:1;min-height:0;padding:48px 64px 24px;display:flex;flex-direction:column;gap:calc(24px*var(--k));overflow:hidden}
h1{margin:0;font:700 calc(88px*var(--k))/1.04 'Playfair Display',serif;letter-spacing:-1px}
.lieu{margin:calc(-6px*var(--k)) 0 0;font:600 calc(32px*var(--k))/1.3 'DM Sans',sans-serif;color:#334155}
.lieu::first-letter{text-transform:uppercase}.nw{white-space:nowrap}
.chip{align-self:flex-start;background:var(--c);color:#fff;font:700 calc(27px*var(--k)) 'DM Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:calc(10px*var(--k)) calc(22px*var(--k));border-radius:6px}
.jals{display:flex;flex-direction:column;gap:calc(18px*var(--k))}
.j{border-left:8px solid #E63946;padding-left:26px}
.j p{margin:0}
.jd{font:500 calc(30px*var(--k))/1.3 'DM Mono',monospace;color:#B42330;text-transform:uppercase;letter-spacing:.02em}
.jl{font:700 calc(42px*var(--k))/1.2 'DM Sans',sans-serif}
.jx{font:400 calc(31px*var(--k))/1.35 'DM Sans',sans-serif;color:#1E293B}
.js{font:500 calc(24px*var(--k))/1.4 'DM Mono',monospace;color:#64748B}
.res{margin:0;font:400 calc(30px*var(--k))/1.4 'DM Sans',sans-serif;background:#EEF3FB;border-left:8px solid #457B9D;padding:calc(12px*var(--k)) 24px;color:#1E293B}
.cta{margin:0;font:700 calc(40px*var(--k))/1.2 'DM Sans',sans-serif;color:#B42330;border-top:3px solid #E63946;padding-top:calc(18px*var(--k))}
.srcs{margin-top:auto;display:flex;flex-direction:column;gap:calc(4px*var(--k))}
.src{margin:0;font:500 calc(23px*var(--k))/1.4 'DM Mono',monospace;color:#475569}
footer{flex:none;height:88px;padding:0 64px;background:#1A1A1A;color:#fff;display:flex;align-items:center;justify-content:space-between;font:500 30px 'DM Mono',monospace}
footer i{width:56px;height:6px;background:#E63946;display:block}
</style></head><body><div class="page">
<header><div class="logo">${LOGO}<b>sousnosyeux</b></div><div class="kicker">${esc(spec.kicker)}</div></header>
<main id="corps">
<h1>${esc(spec.titre)}</h1>
<p class="lieu">${spec.etablissement ? `${esc(spec.etablissement)} · ` : ''}<span class="nw">${esc(spec.commune)}${spec.departement ? ` (${esc(spec.departement)})` : ''}</span></p>
<div class="chip">${esc(spec.libelle)}</div>
<div class="jals">${jal}</div>
${spec.reserves.map((t) => `<p class="res">${esc(t)}</p>`).join('\n')}
<p class="cta">${esc(spec.cta)}</p>
<div class="srcs">${spec.sources.map((t) => `<p class="src">${esc(t)}</p>`).join('')}</div>
</main>
<footer><span>${esc(spec.signature)}</span><i></i></footer>
</div>
<script>
(async () => {
  const D = document.documentElement, corps = document.getElementById('corps');
  try { await document.fonts.ready; } catch (e) {}
  const tiens = () => corps.scrollHeight <= corps.clientHeight + 1;
  for (const k of ${JSON.stringify(ECHELLES)}) { D.style.setProperty('--k', String(k)); if (tiens()) { D.dataset.fit = 'ok'; D.dataset.k = String(k); D.dataset.ctx = 'non'; return; } }
  D.dataset.fit = 'debordement';
})();
</script></body></html>`;
}

// ---------------------------------------------------------------------
// PREMIER COMMENTAIRE FACEBOOK (15/12, demande d'Adrien) — texte prêt à copier, DÉPOSÉ À LA MAIN après vérification du post. Aucune automatisation : il n'est
// ni publié par le circuit, ni couvert par le GO (il n'entre dans aucune empreinte). La fiche SNY d'abord (UTM « premier_commentaire »), puis les articles :
// uniquement des sources de la matière APPROUVÉE, lues en accès libre, non payantes ; la source liée par le post Facebook en premier.
// ---------------------------------------------------------------------
export const MAX_SOURCES_COMMENTAIRE = 3;
/** @param {{lienFiche:string, sources:Map, sourceLiee:{url:string}|null, payants?:string[]}} p @returns {{texte:string, liens:string[]}|null} */
export function premierCommentaire({ lienFiche, sources, sourceLiee = null, payants = [] }) {
  if (!lienFiche || !/\/affaires\//.test(lienFiche)) return null;
  const u = new URL(lienFiche);
  u.searchParams.set('utm_content', `${u.searchParams.get('utm_content') ?? ''}_premier_commentaire`);
  const lues = [...(sources?.values() ?? [])].filter((s) => s.acces === 'libre' && /^https:\/\//.test(String(s.url)) && !payants.includes(s.media));
  const ordre = (s) => (s.url === sourceLiee?.url ? 0 : 1);
  const choisies = lues.sort((a, b) => ordre(a) - ordre(b) || String(b.publie_le ?? '').localeCompare(String(a.publie_le ?? '')) || String(a.media).localeCompare(String(b.media))).slice(0, MAX_SOURCES_COMMENTAIRE);
  if (!choisies.length) return null;
  const date = (s) => (dateLongue(s.publie_le) ? ` (${dateLongue(s.publie_le)})` : '');
  const texte = ['Retrouvez la fiche de cette affaire, sa chronologie, les sources et les suites documentées :', u.toString(), '', 'Articles sources :',
    ...choisies.flatMap((s) => [`${s.media}${date(s)} :`, s.url])].join('\n');
  return { texte, liens: [u.toString(), ...choisies.map((s) => s.url)] };
}

/** HTML d'une spécification, quel que soit son format (standard ig-v1 ou expérimental). */
export const htmlDe = (spec) => (spec?.format === 'abonnement' ? htmlAbonnement(spec) : htmlVisuel(spec));
