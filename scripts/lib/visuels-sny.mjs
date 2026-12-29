// =====================================================================
// scripts/lib/visuels-sny.mjs — CHARTE SOCIALE SNY V2 (« sny-v2 ») : les familles de composition des vagues 1 à 3, en gabarits déterministes.
//
// Référence artistique : vagues 1 à 3 validées par Adrien (sujet 09 de la vague 3 pour la signature « FAIT »). Ce module ne rédige RIEN :
// chaque texte affiché est fourni par le composeur (copie de segments contrôlés) ou est un libellé fixe de la liste blanche ci-dessous.
//
//   Charte  : fond papier #FAF9F6 · encre #1A1A1A · rouge #E63946 · Playfair Display (titres) · DM Sans (contenus) · DM Mono (repères, sources)
//             en-tête « logo + sousnosyeux » / repère DM Mono · filet noir · pied « source · date » / « — sousnosyeux.org » · ruptures sur fond noir.
//   Familles : A illustration + question · B chiffre monumental · C annonce + question de vérification · D chronologie et suites
//              E ressource partageable · F citation exacte attribuée · G suivi d'une précédente publication · N actualité judiciaire (fiche affaire)
//   Formats  : portrait 1080 × 1350 (Instagram, Facebook) · paysage 1600 × 900 (X : composition propre, jamais un recadrage) · reel 1080 × 1920 (écrans)
//
//   htmlCarte(spec)            → page HTML autonome (polices et illustrations embarquées, aucun accès réseau) — PURE (hors lecture des actifs versionnés)
//   rendreCarte(spec, opts)    → PNG au format exact, par le navigateur sans interface du dépôt ; un texte qui ne tient pas est REFUSÉ, jamais coupé
//   textesAffiches(spec)       → tous les textes visibles (contrôleurs indépendants)
//   verifierCarte(spec, autorises) → chaque texte affiché provient de la liste fournie ou de la liste blanche — PURE
//
// Tampon de statut : un terme EXACT d'une liste fermée (FAIT, ANNONCÉ, EN COURS, ADOPTÉ, FINANCÉ, PROGRAMMÉ), toujours accompagné, SUR LE TAMPON, de son
// auteur et de sa date (« selon la Ville de Paris · 16.10.2026 ») : il reprend un statut déclaré par une source, il ne certifie rien.
// =====================================================================
import { readFileSync } from 'node:fs';
import { faces, esc, LOGO, rendreVisuel } from './instagram-visuel.mjs';

export const GABARIT_SNY = 'sny-v2';
export const MISES = Object.freeze({ portrait: { largeur: 1080, hauteur: 1350 }, paysage: { largeur: 1600, hauteur: 900 }, reel: { largeur: 1080, hauteur: 1920 } });
export const FAMILLES = Object.freeze({ A: 'illustration et question', B: 'chiffre monumental', C: 'annonce et question de vérification', D: 'chronologie et suites', E: 'ressource pratique', F: 'citation attribuée', G: 'suivi d’une publication', N: 'actualité judiciaire' });
export const TERMES_TAMPON = Object.freeze(['FAIT', 'ANNONCÉ', 'EN COURS', 'ADOPTÉ', 'FINANCÉ', 'PROGRAMMÉ']);
export const SIGNATURE = 'sousnosyeux.org';
/** Libellés fixes (liste blanche) que les gabarits peuvent afficher sans qu'ils figurent dans la matière. */
export const LIBELLES_FIXES = Object.freeze(['La question de SousNosYeux', 'Ce que dit le document', 'Ce qui reste à vérifier', 'Nous demandions', 'Ce qui a été publié depuis',
  'Suivez la vérification sur SousNosYeux.', 'Propos attribués, non vérifiés par SousNosYeux.', 'Fiche affaire SousNosYeux', SIGNATURE]);
const ECHELLES = [1, 0.95, 0.9, 0.85, 0.8, 0.76, 0.72];

/**
 * Illustrations originales des vagues (recadrées sans retouche ni redimensionnement, scripts/assets/illustrations/). Réutilisées SEULEMENT quand leur sens
 * correspond au sujet (`sens` : mots du thème) — jamais une photographie, jamais une représentation d'enfant ou de victime.
 */
export const ILLUSTRATIONS = Object.freeze({
  'loupe-ecole': { fichier: 'loupe-ecole.png', origine: 'Vague 3 · sujet 09 · A.png', sens: ['controle', 'inspection', 'audit', 'verification', 'ecole', 'evaluation'] },
  'tutorat': { fichier: 'tutorat.png', origine: 'Vague 3 · sujet 11 · A.png', sens: ['formation', 'tutorat', 'accompagnement', 'recrutement', 'effectif', 'animateur', 'remplacant'] },
  'message-ecole': { fichier: 'message-ecole.png', origine: 'Vague 3 · sujet 10 · A.png', sens: ['message', 'courrier', 'mail', 'modele', 'demande', 'conseil d ecole'] },
  'mairie-carte': { fichier: 'mairie-carte.png', origine: 'Vague 3 · sujet 12 · A.png', sens: ['mairie', 'commune', 'protocole', 'territoire', 'information des familles', 'restitution', 'familles'] },
  'livre-oiseaux': { fichier: 'livre-oiseaux.png', origine: 'Vague 2 · sujet 05 · A.png', sens: ['prevention', 'livret', 'lecture', 'organisation'] },
  'boite-lettres': { fichier: 'boite-lettres.png', origine: 'Vague 2 · sujet 06 · A.png', sens: ['boite', 'parole', 'ecrire', 'badge', 'trombinoscope'] },
  'telephone': { fichier: 'telephone.png', origine: 'Vague 2 · sujet 07 · A.png', sens: ['ecoute', 'appel', 'signalement', 'ligne', 'alerte', 'accompagnement'] },
});
const plat = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Illustration dont le sens correspond au thème (premier mot trouvé dans l'ordre du thème), sinon null : composition typographique. PURE. */
export function illustrationPour(theme) {
  const t = ` ${plat(theme)} `;
  let meilleure = null, pos = Infinity;
  for (const [id, il] of Object.entries(ILLUSTRATIONS)) for (const s of il.sens) { const i = t.indexOf(` ${s}`); if (i >= 0 && i < pos) { pos = i; meilleure = id; } }
  return meilleure;
}
const cacheIll = new Map();
const dataIllustration = (id) => {
  if (!ILLUSTRATIONS[id]) throw new Error(`illustration inconnue : ${id}`);
  if (!cacheIll.has(id)) cacheIll.set(id, `data:image/png;base64,${readFileSync(new URL(`../assets/illustrations/${ILLUSTRATIONS[id].fichier}`, import.meta.url)).toString('base64')}`);
  return cacheIll.get(id);
};

/** Tous les textes VISIBLES d'une carte (pour les contrôleurs et le texte alternatif). PURE. */
export function textesAffiches(s) {
  const t = [s.kicker, s.titre, s.titreAccent, s.chapo, s.question, s.pied, s.signature,
    s.tampon && s.tampon.terme, s.tampon && s.tampon.attribution,
    s.chiffre && s.chiffre.valeur, s.chiffre && s.chiffre.unite,
    s.bande && s.bande.label, s.bande && s.bande.valeur, s.bande && s.bande.sous,
    s.citation && s.citation.texte, s.citation && s.citation.auteur, s.citation && s.citation.note,
    s.commune, s.departement, s.etablissement, s.libelle, s.qualif,
    ...(s.lignes || []).flatMap((l) => [l.label, l.texte]), ...(s.contacts || []).flatMap((c) => [c.label, c.valeur]),
    ...(s.faits || []), ...(s.contexte || []), ...(s.reserves || []), ...(s.sources || [])];
  return t.filter((x) => x != null && String(x).trim() !== '').map(String);
}

/**
 * CONTRÔLEUR INDÉPENDANT d'une carte : chaque texte visible est soit dans `autorises` (segments contrôlés fournis par le composeur), soit un libellé fixe ;
 * tampon limité à la liste fermée et toujours attribué ; aucun lien ni « … » ; illustration connue. PURE.
 * @returns {{ok:boolean, controles:{nom:string, ok:boolean, detail:string}[]}}
 */
export function verifierCarte(spec, autorises = []) {
  const c = [];
  const ok = (nom, cond, detail = '') => c.push({ nom, ok: !!cond, detail: cond ? '' : detail });
  const permis = new Set([...autorises.map(String), ...LIBELLES_FIXES]);
  const hors = textesAffiches(spec).filter((t) => !permis.has(t));
  ok('gabarit sny-v2, famille et format connus', spec.gabarit === GABARIT_SNY && !!FAMILLES[spec.famille] && !!MISES[spec.mise], `${spec.gabarit}/${spec.famille}/${spec.mise}`);
  ok('chaque texte affiché provient de la matière contrôlée ou de la liste blanche', !hors.length, hors.map((t) => t.slice(0, 50)).join(' | '));
  ok('tampon : terme de la liste fermée, auteur et date affichés sur le tampon', !spec.tampon || (TERMES_TAMPON.includes(spec.tampon.terme) && /\S/.test(spec.tampon.attribution || '') && /\d/.test(spec.tampon.attribution || '')),
    spec.tampon ? `${spec.tampon.terme} / ${spec.tampon.attribution}` : '');
  ok('tampon jamais sur une actualité judiciaire, une citation ou une chronologie', !spec.tampon || !['N', 'F', 'D', 'G'].includes(spec.famille));
  ok('aucun lien ni texte tronqué sur l’image', !textesAffiches(spec).some((t) => /https?:\/\/|www\.|\.\.\.|…/.test(t)));
  ok('illustration connue (originale des vagues), sinon composition typographique', !spec.illustration || !!ILLUSTRATIONS[spec.illustration], String(spec.illustration));
  ok('pied de carte renseigné (source · date ou rubrique SNY)', /\S/.test(spec.pied || ''));
  return { ok: c.every((x) => x.ok), controles: c };
}

// ---------------------------------------------------------------------
// HTML. Une coquille commune (en-tête, filets, pied) et un corps par famille. Les tailles sont multipliées par --k (paliers) ; rien n'est jamais coupé.
// ---------------------------------------------------------------------
const COULEURS_STATUT = { 'plainte': '#D97706', 'condamnation définitive': '#E63946', 'condamnation non définitive': '#E63946', 'mise en examen': '#457B9D', 'enquête': '#457B9D', 'procès': '#457B9D' };
// Typographie française À L'AFFICHAGE (la spécification garde le texte exact) : insécables autour des guillemets, avant ? ! : ; , entre un nombre et son mot,
// et après les mots d'une ou deux lettres (« à Paris » ne se sépare pas).
const typo = (t) => esc(t).replace(/\s+·\s+/g, '\u00A0· ').replace(/«\s+/g, '«\u00A0').replace(/\s+»/g, '\u00A0»').replace(/\s+([?!:;])/g, '\u202F$1')
  .replace(/(\d)\s+(?=[A-Za-zÀ-ÿ])/g, '$1\u00A0').replace(/(?<=^|[\s\u00A0])([A-Za-zÀ-ÿ]{1,2})\s+/g, '$1\u00A0');
const px = (n) => `calc(${n}px*var(--k))`;
const tampon = (t, taille = 112) => {
  if (!t) return '';
  const long = [...t.terme].length;
  const corps = long <= 4 ? taille : long <= 7 ? Math.round(taille * 0.72) : Math.round(taille * 0.6);
  return `<div class="tampon"><b style="font-size:${px(corps)}">${esc(t.terme)}</b><small>${esc(t.attribution)}</small></div>`;
};
const ill = (id) => (id ? `<img class="ill" alt="" src="${dataIllustration(id)}">` : '');
const lignes = (ls) => (ls || []).map((l) => `<div class="ligne">${l.label ? `<p class="lab${l.accent === false ? ' sobre' : ''}">${typo(l.label)}</p>` : ''}<p class="txt">${typo(l.texte)}</p></div>`).join('');

function corps(s) {
  const P = s.mise === 'paysage';
  switch (s.famille) {
    case 'A': return P
      ? `<div class="col"><h1>${typo(s.titre)}</h1>${s.tampon ? `<div class="tamp-ligne">${tampon(s.tampon, 80)}</div>` : ''}${s.chapo ? `<p class="chapo">${typo(s.chapo)}</p>` : ''}</div><div class="illus">${ill(s.illustration)}</div>`
      : `<h1>${typo(s.titre)}</h1><div class="duo">${s.tampon ? `<div class="tamp-ligne">${tampon(s.tampon, 80)}</div>` : ''}<div class="illus">${ill(s.illustration)}</div></div>${s.chapo ? `<p class="chapo">${typo(s.chapo)}</p>` : ''}`;
    case 'B': return P
      ? `<div class="col"><p class="chiffre">${typo(s.chiffre.valeur)}</p><p class="unite">${typo(s.chiffre.unite)}</p></div><div class="col">${s.chapo ? `<p class="chapo">${typo(s.chapo)}</p>` : ''}${s.question ? `<p class="q">${typo(s.question)}</p>` : ''}</div>`
      : `<p class="chiffre">${typo(s.chiffre.valeur)}</p><p class="unite">${typo(s.chiffre.unite)}</p><div class="ressort"></div>${s.chapo ? `<p class="chapo">${typo(s.chapo)}</p>` : ''}${s.question ? `<p class="q">${typo(s.question)}</p>` : ''}`;
    case 'C': return P
      ? `<div class="col"><h1>${typo(s.titre)}</h1>${s.tampon ? `<div class="tamp-ligne">${tampon(s.tampon, 84)}</div>` : ''}</div><div class="col lignes">${lignes(s.lignes)}</div>`
      : `<h1>${typo(s.titre)}</h1>${s.tampon ? `<div class="tamp-ligne">${tampon(s.tampon, 96)}</div>` : ''}<div class="lignes">${lignes(s.lignes)}</div>`;
    case 'D': case 'G': return P
      ? `<div class="col"><h1>${typo(s.titre)}</h1>${s.chapo ? `<p class="chapo">${typo(s.chapo)}</p>` : ''}</div><div class="col lignes">${lignes(s.lignes)}</div>`
      : `<h1>${typo(s.titre)}</h1>${s.chapo ? `<p class="chapo">${typo(s.chapo)}</p>` : ''}<div class="lignes">${lignes(s.lignes)}</div>`;
    case 'E': {
      const bande = s.bande ? `<div class="bande"><p class="bl">${typo(s.bande.label)}</p><p class="bv">${typo(s.bande.valeur)}</p>${s.bande.sous ? `<p class="bs">${typo(s.bande.sous)}</p>` : ''}</div>` : '';
      const cts = (s.contacts || []).map((c) => `<div class="contact"><p class="cl">${typo(c.label)}</p><p class="cv">${typo(c.valeur)}</p></div>`).join('');
      return P ? `<div class="col"><h1>${typo(s.titre)}</h1>${bande}</div><div class="col">${cts}</div>` : `<h1>${typo(s.titre)}</h1>${bande}${cts}`;
    }
    case 'F': return `<p class="guil">«</p><p class="cit">${typo(s.citation.texte)}</p><p class="aut">${typo(s.citation.auteur)}</p>${s.citation.note ? `<p class="note">${typo(s.citation.note)}</p>` : ''}`;
    case 'N': {
      const statut = `<div class="statut" style="background:${/^#[0-9A-Fa-f]{6}$/.test(s.couleur || '') ? s.couleur : COULEURS_STATUT[s.statut] ?? '#64748B'}">${typo(s.libelle)}</div>${s.qualif ? `<p class="pour">pour ${typo(s.qualif)}</p>` : ''}`;
      const tete = `<h1>${typo(s.commune)}${s.departement ? `<small>(${typo(s.departement)})</small>` : ''}</h1>${s.etablissement ? `<p class="etab">${typo(s.etablissement)}</p>` : ''}${statut}`;
      const faits = `${(s.faits || []).map((t) => `<p class="fait">${typo(t)}</p>`).join('')}<div id="ctx">${(s.contexte || []).map((t) => `<p class="ctx">${typo(t)}</p>`).join('')}</div>${(s.reserves || []).map((t) => `<p class="res">${typo(t)}</p>`).join('')}`;
      const srcs = `<div class="srcs">${(s.sources || []).map((t) => `<p class="src">${typo(t)}</p>`).join('')}</div>`;
      return P ? `<div class="col">${tete}${srcs}</div><div class="col">${faits}</div>` : `${tete}${faits}${srcs}`;
    }
    default: throw new Error(`famille inconnue : ${s.famille}`);
  }
}

export function htmlCarte(s) {
  const m = MISES[s.mise];
  if (!m) throw new Error(`format inconnu : ${s.mise}`);
  const noir = s.theme === 'noir';
  const fond = noir ? '#1A1A1A' : '#FAF9F6', encre = noir ? '#FAF9F6' : '#1A1A1A';
  const R = s.mise === 'reel', P = s.mise === 'paysage';
  const padX = 64, haut = R ? 150 : 0, bas = R ? 170 : 0;
  return `<!doctype html><html lang="fr" data-fit="mesure"><head><meta charset="utf-8"><title>sousnosyeux</title><style>
${faces()}
:root{--k:1}
*{box-sizing:border-box}
html,body{margin:0;padding:0;width:${m.largeur}px;height:${m.hauteur}px;background:${fond};overflow:hidden}
.page{width:${m.largeur}px;height:${m.hauteur}px;padding:${haut}px ${padX}px ${bas}px;display:flex;flex-direction:column;font-family:'DM Sans',sans-serif;color:${encre}}
header{flex:none;height:126px;display:flex;align-items:center;justify-content:space-between;gap:32px}
.logo{display:flex;align-items:center;gap:18px}.logo svg{width:66px;height:66px}.logo b{font:700 36px 'DM Sans',sans-serif;letter-spacing:-.2px}
.kicker{font:500 26px/1.25 'DM Mono',monospace;letter-spacing:0;text-transform:uppercase;text-align:right;max-width:${P ? 900 : 560}px}
.filet{flex:none;height:3px;background:${encre}}
main{flex:1;min-height:0;padding:${px(P ? 44 : 38)} 0 ${px(30)};display:flex;${P ? 'flex-direction:row;gap:56px;align-items:center' : 'flex-direction:column;gap:' + px(30)};overflow:hidden}
.col{display:flex;flex-direction:column;gap:${px(26)};min-width:0;flex:1 1 0}
h1{margin:0;font:700 ${px(P ? 78 : R ? 104 : 100)}/1.08 'Playfair Display',serif;letter-spacing:-.5px;overflow-wrap:break-word}
h1 small{font:500 ${px(32)} 'DM Mono',monospace;color:${noir ? '#BFC5CC' : '#64748B'};letter-spacing:0;margin-left:14px;vertical-align:middle;white-space:nowrap;display:inline-block}
.chapo{margin:0;font:700 ${px(P ? 44 : 40)}/1.28 'DM Sans',sans-serif}
.q{margin:0;font:400 ${px(P ? 42 : 40)}/1.3 'DM Sans',sans-serif}
/* L'illustration est dessinée DANS sa boîte (réduite si besoin, jamais agrandie au-delà de l'original), jamais par-dessus les blocs voisins (collision constatée le 27/12). */
.illus{position:relative;flex:1 1 auto;min-height:${px(P ? 260 : 330)};overflow:hidden}
${P ? '.illus{flex:0 0 560px;height:100%}' : ''}
.ill{position:absolute;inset:0;width:100%;height:100%;object-fit:scale-down;mix-blend-mode:multiply;display:block}
.tampon{position:absolute;right:${P ? '-6px' : '0'};top:${P ? '8%' : '24%'};transform:rotate(-8deg);border:${px(8)} solid #E63946;padding:${px(10)} ${px(26)} ${px(12)};color:#E63946;background:rgba(250,249,246,.0);display:flex;flex-direction:column;align-items:center;gap:${px(4)}}
.tampon b{font-family:'DM Sans',sans-serif;font-weight:700;line-height:1;letter-spacing:.02em}
.tampon small{font:500 ${px(19)}/1.2 'DM Mono',monospace;letter-spacing:.04em;text-transform:uppercase;text-align:center;max-width:${px(330)}}
.tamp-ligne{position:relative;height:auto;display:flex}.tamp-ligne .tampon{position:static;transform:rotate(-4deg);margin:${px(6)} 0 ${px(6)} ${px(8)}}
.duo{flex:1 1 auto;min-height:0;display:flex;align-items:center;gap:${px(20)}}.duo .tamp-ligne{flex:0 0 auto;max-width:46%}.duo .illus{align-self:stretch}
main.fam-F,main.fam-D,main.fam-G{justify-content:center}
.lignes{display:flex;flex-direction:column}
.ligne{border-top:2px solid ${encre};padding:${px(22)} 0 ${px(24)}}.ligne:last-child{border-bottom:none}
.lab{margin:0 0 ${px(10)};font:700 ${px(P ? 36 : 44)}/1.15 'DM Sans',sans-serif;color:#E63946}.lab.sobre{color:${encre}}
.txt{margin:0;font:600 ${px(P ? 34 : 40)}/1.3 'DM Sans',sans-serif}
.chiffre{margin:0;font:700 ${px(P ? 300 : 360)}/.86 'DM Sans',sans-serif;color:#E63946;letter-spacing:-6px}
.unite{margin:0;font:700 ${px(P ? 72 : 104)}/1.05 'Playfair Display',serif;color:${noir ? '#FAF9F6' : '#1A1A1A'}}
.ressort{flex:1}
.bande{background:#1A1A1A;color:#FAF9F6;padding:${px(30)} ${px(40)} ${px(34)}}
.bl{margin:0;font:500 ${px(28)} 'DM Mono',monospace;letter-spacing:.04em;text-transform:uppercase}
.bv{margin:${px(8)} 0 0;font:700 ${px(P ? 100 : 116)}/1.05 'DM Sans',sans-serif;letter-spacing:-1px;white-space:nowrap}
.bs{margin:${px(14)} 0 0;font:700 ${px(34)}/1.25 'DM Sans',sans-serif;overflow-wrap:anywhere}
.contact{border-bottom:2px solid #DDD9D0;padding:${px(18)} 0}.contact:last-child{border-bottom:none}
.cl{margin:0;font:700 ${px(36)}/1.2 'DM Sans',sans-serif}.cv{margin:${px(6)} 0 0;font:700 ${px(76)}/1.05 'DM Sans',sans-serif}
.guil{margin:0;font:700 ${px(P ? 170 : 220)}/.7 'DM Sans',sans-serif;color:#E63946}
.cit{margin:0;font:700 ${px(P ? 56 : 58)}/1.25 'DM Sans',sans-serif}
.aut{margin:0;font:500 ${px(30)}/1.3 'DM Mono',monospace;letter-spacing:.02em}
.note{margin:0;font:400 ${px(28)}/1.3 'DM Sans',sans-serif;color:${noir ? '#BFC5CC' : '#475569'}}
.etab{margin:${px(-6)} 0 0;font:700 ${px(40)}/1.25 'DM Sans',sans-serif}
.statut{align-self:flex-start;color:#fff;font:700 ${px(27)} 'DM Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:${px(10)} ${px(22)};border-radius:6px}
.pour{margin:${px(-8)} 0 0;font:600 ${px(34)}/1.3 'DM Sans',sans-serif}
.fait{margin:0;font:500 ${px(P ? 38 : 42)}/1.36 'DM Sans',sans-serif;border-left:${px(8)} solid #E63946;padding-left:${px(26)}}
.ctx{margin:0;font:400 ${px(34)}/1.4 'DM Sans',sans-serif;color:#334155}
.res{margin:0;font:400 ${px(31)}/1.4 'DM Sans',sans-serif;border-left:${px(8)} solid ${encre};padding:${px(4)} 0 ${px(4)} ${px(26)}}
.srcs{margin-top:auto;display:flex;flex-direction:column;gap:${px(6)}}.src{margin:0;font:500 ${px(24)}/1.4 'DM Mono',monospace;color:${noir ? '#BFC5CC' : '#475569'}}
footer{flex:none;height:${P ? 96 : 104}px;display:flex;align-items:center;justify-content:space-between;gap:24px;font:500 25px/1.2 'DM Mono',monospace;letter-spacing:0}
footer .pied{white-space:nowrap;overflow:hidden;max-width:${m.largeur - 2 * padX - 340}px}
footer .sig{display:flex;align-items:center;gap:22px;white-space:nowrap}footer .sig i{width:36px;height:6px;background:#E63946;display:block}
</style></head><body><div class="page">
<header><div class="logo">${LOGO}<b>sousnosyeux</b></div><div class="kicker">${esc(s.kicker)}</div></header>
<div class="filet"></div>
<main id="corps" class="fam-${s.famille}">${corps(s)}</main>
<div class="filet"></div>
<footer><span class="pied" id="pied">${esc(s.pied)}</span><span class="sig"><i></i>${esc(s.signature ?? SIGNATURE)}</span></footer>
</div>
<script>
// Paliers de corps (jamais de coupe) : le contexte facultatif est retiré le premier. Une carte ne « tient » que si aucun texte ne déborde ET qu'aucun bloc visible (titre, tampon,
// illustration telle que dessinée, textes, bande, en-tête) n'en chevauche un autre ni ne sort de sa zone. Si rien ne tient avec l'illustration, disposition de secours
// typographique (illustration retirée, signalée dans data-secours) ; si rien ne tient encore au plus petit corps, la carte est REFUSÉE.
(async () => {
  const D = document.documentElement, corps = document.getElementById('corps'), ctx = document.getElementById('ctx'), pied = document.getElementById('pied');
  try { await document.fonts.ready; } catch (e) {}
  await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));
  // Largeur : seuls les blocs de texte comptent (un tampon pivoté ou l'approche d'une capitale Playfair ne sont pas des débordements de texte).
  const deborde = (el) => el.scrollWidth > el.clientWidth + 3;
  const visible = (el) => el.offsetParent !== null;
  // Zone réellement dessinée d'une illustration (object-fit: scale-down dans sa boîte : jamais plus grande que l'original).
  const vue = (i) => { const b = i.getBoundingClientRect(); if (!i.naturalWidth || !i.naturalHeight || !b.width || !b.height) return null; const r = i.naturalWidth / i.naturalHeight, w = Math.min(b.width, b.height * r, i.naturalWidth), h = w / r;
    return { left: b.left + (b.width - w) / 2, right: b.left + (b.width + w) / 2, top: b.top + (b.height - h) / 2, bottom: b.top + (b.height + h) / 2 }; };
  // Tampon : boîte non pivotée (la rotation de quelques degrés est absorbée par ses marges).
  const boite = (el) => { if (!el.classList.contains('tampon')) return el.getBoundingClientRect(); const t = el.style.transform; el.style.transform = 'none'; const r = el.getBoundingClientRect(); el.style.transform = t; return r; };
  const SEL = 'h1, p, .tampon, .bande, .statut';
  const blocs = () => [...[...corps.querySelectorAll(SEL)].filter((el) => visible(el) && !el.parentElement.closest(SEL)).map((el) => ({ n: el.tagName.toLowerCase() + (el.className ? '.' + el.className : ''), r: boite(el) })),
    ...[...corps.querySelectorAll('.ill')].filter(visible).map((i) => ({ n: 'illustration', r: vue(i) }))].filter((b) => b.r && b.r.right > b.r.left && b.r.bottom > b.r.top);
  const recoupe = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const dehors = (r, z) => r.top < z.top - 1 || r.bottom > z.bottom + 1 || r.left < z.left - 1 || r.right > z.right + 1;
  const collision = () => {
    const z = corps.getBoundingClientRect(), bs = blocs(), tete = document.querySelector('header'), kicker = document.querySelector('.kicker'), logo = document.querySelector('.logo');
    if (dehors(kicker.getBoundingClientRect(), tete.getBoundingClientRect()) || recoupe(kicker.getBoundingClientRect(), logo.getBoundingClientRect())) return 'en-tête';
    for (const b of bs) if (dehors(b.r, z)) return b.n + ' hors zone';
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (recoupe(bs[i].r, bs[j].r)) return bs[i].n + ' / ' + bs[j].n;
    return null;
  };
  const illustrationLisible = () => [...corps.querySelectorAll('.ill')].filter(visible).every((i) => { const v = vue(i); return !!v && v.bottom - v.top >= Math.min(i.naturalHeight, ${P ? 240 : 300}) * 0.92; });
  let cause = null;
  const tiens = () => { if (corps.scrollHeight > corps.clientHeight + 1) { cause = 'hauteur'; return false; } if ([...corps.querySelectorAll('p, h1, .tampon small')].some(deborde) || deborde(pied)) { cause = 'largeur'; return false; }
    if (!illustrationLisible()) { cause = 'illustration trop petite'; return false; } cause = collision(); return !cause; };
  const echelles = ${JSON.stringify(['F', 'D', 'G'].includes(s.famille) ? [1.3, 1.2, 1.1, ...ECHELLES] : ECHELLES)};
  for (const secours of ['non', 'sans-illustration']) {
    if (secours !== 'non') { const ils = [...corps.querySelectorAll('.illus')]; if (!ils.length) break; for (const e of ils) e.style.display = 'none'; }
    for (const avecCtx of [true, false]) {
      if (ctx) ctx.style.display = avecCtx ? '' : 'none';
      if (!avecCtx && !ctx) break;
      for (const k of echelles) { D.style.setProperty('--k', String(k)); if (tiens()) { D.dataset.fit = 'ok'; D.dataset.k = String(k); D.dataset.ctx = avecCtx && ctx && ctx.children.length ? 'oui' : 'non'; D.dataset.secours = secours; return; } }
    }
  }
  D.dataset.fit = 'debordement'; D.dataset.cause = String(cause || '').replace(/[^a-zà-ÿ0-9 ./-]/gi, '');
})();
</script></body></html>`;
}

/** Rend une carte au format exact. throws Error si le texte ne tient pas au plus petit corps toléré (aucune carte plutôt qu'un texte coupé). */
export async function rendreCarte(spec, opts = {}) {
  const { largeur, hauteur } = MISES[spec.mise];
  return (opts.rendre ?? rendreVisuel)({ html: htmlCarte(spec), largeur, hauteur, ...(opts.chrome ? { chrome: opts.chrome } : {}) });
}

/** Texte alternatif dérivé des seuls textes affichés (jamais d'appel de modèle). null s'il dépasse `max` (aucun texte coupé). PURE. */
export function texteAlternatifCarte(spec, max = 1000) {
  const t = `Carte SousNosYeux — ${textesAffiches(spec).filter((x) => x !== SIGNATURE).join(' — ')}`;
  return [...t].length <= max ? t : null;
}
