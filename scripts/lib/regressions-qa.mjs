// =====================================================================
// scripts/lib/regressions-qa.mjs — rendre visibles les régressions introduites sur main (remontée RM-20261218-01, GO d'Adrien du 18/12/2026).
//
// Trois orientations, sans nouveau workflow ni nouveau type de notification :
//   1. les constats NON BLOQUANTS (banc social pilote, T3) rejoignent l'alerte existante de la porte sociale — dédoublonnée : un constat déjà
//      signalé n'est pas renvoyé tant que rien de nouveau n'apparaît ;
//   2. l'alerte situe les commits possibles, sur quatre niveaux (arbitrage d'Adrien du 18/12) : un seul commit dans l'intervalle n'est PAS une
//      preuve de causalité. ÉTABLI = reproduction avant/après démontrant la régression (jamais produit par cette lecture : constat humain, aucune
//      bisection automatique) ; SUSPECT PRINCIPAL = un seul commit dans l'intervalle ; HYPOTHÈSES = plusieurs commits ; CAUSE INDÉTERMINÉE =
//      éléments insuffisants (aucun passage de référence, ou aucun commit dans l'intervalle) ;
//   3. dans le check de PR, un échec est comparé à la base (main) : « hérité de main » ou « introduit par la PR ».
// Le banc pilote reste NON BLOQUANT (T3) : rien ici ne change une porte, ne désactive un test ni n'affaiblit un garde-fou.
// Fonctions pures, sauf chercherFenetre (lecture GitHub seule, fetch injectable). Testées par scripts/qa/test-regressions-qa.mjs.
// =====================================================================

const ANSI = /\u001b\[[0-9;]*m/g;
const coupe = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** Fenêtres de dédoublonnage (heures). Porte fermée : rappel toutes les 6 h tant que la même cause dure (règle d'origine, inchangée).
 *  Constats seuls (porte ouverte) : jamais répétés sans information nouvelle — une même signature n'est renvoyée qu'après 30 jours. */
export const FENETRE_PORTE_H = 6;
export const FENETRE_CONSTATS_H = 24 * 30;
/** Débuts des noms d'étapes des workflows qui portent la porte sociale (sny-clics, sny-telegram) : la fenêtre de commits se lit sur eux. */
export const ETAPE_QA_SOCIALE = 'QA du composant social';
export const ETAPE_ALERTE = 'Alerter si la porte sociale est fermée';

/**
 * Journal de `run-all.mjs` → ce qui a échoué. Seul le RÉCAPITULATIF fait foi pour les étapes ; les assertions sont les lignes « ❌ nom — détail »
 * des tests, dont on ne garde que le NOM (jamais le détail : il peut citer un texte de post).
 * @returns {{lisible:boolean, echecs:string[], constats:string[], assertions:string[]}}
 */
export function lireRecap(texte) {
  const lignes = String(texte ?? '').replace(ANSI, '').split(/\r?\n/);
  const i = lignes.findIndex((l) => /^RÉCAPITULATIF QA/u.test(l.trim()));
  const recap = i < 0 ? [] : lignes.slice(i + 1);
  const nom = (l) => coupe(l.replace(/^\s*(?:❌\s*FAILED|⚠️\s*CONSTATS)\s*/u, '').replace(/^\[[a-z]+\]\s*/, '').trim(), 140);
  const echecs = recap.filter((l) => /^\s*❌\s*FAILED/u.test(l)).map(nom);
  const constats = recap.filter((l) => /^\s*⚠️\s*CONSTATS/u.test(l)).map(nom);
  const assertions = (i < 0 ? lignes : lignes.slice(0, i))
    .filter((l) => /^\s+❌\s+\S/u.test(l) && !/❌\s*FAILED/u.test(l))   // une ligne de récapitulatif d'un passage antérieur n'est pas une assertion
    .map((l) => coupe(l.replace(/^\s+❌\s+/u, '').split(' — ')[0].trim(), 140));
  return { lisible: i >= 0, echecs, constats, assertions: [...new Set(assertions)] };
}

/** Signature d'une cause : mêmes étapes et mêmes assertions en échec ⇒ même signature (ordre indifférent). */
export function signature({ echecs = [], constats = [], assertions = [] }, hash) {
  return hash(JSON.stringify({ e: [...echecs].sort(), c: [...constats].sort(), a: [...assertions].sort() })).slice(0, 16);
}

/**
 * Message d'alerte (HTML Telegram, `esc` injecté) ou null s'il n'y a rien à dire.
 * @param {{lisible:boolean, echecs:string[], constats:string[], assertions:string[]}} lu
 * @param {{porteFermee:boolean, esc:(s:string)=>string, hash:(s:string)=>string}} o
 * @returns {null | {mode:'fermee'|'constats', cle:string, fenetreH:number, texte:string}}
 */
export function composerAlerte(lu, { porteFermee, esc, hash }) {
  if (!porteFermee && !lu.constats.length) return null;
  const puces = (xs, n) => xs.slice(0, n).map((e) => `• ${esc(e)}`).join('\n') + (xs.length > n ? `\n• … et ${xs.length - n} autre(s)` : '');
  const blocs = [];
  if (porteFermee) {
    blocs.push('⚠️ <b>Porte sociale fermée</b> : la QA du composant social a échoué. Aucune proposition sociale ni diffusion n’est faite tant qu’elle échoue ; la publication web n’est pas affectée.');
    blocs.push(lu.echecs.length ? `Contrôles en échec :\n${puces(lu.echecs, 3)}` : 'Contrôles en échec : journal de la QA illisible (voir le run).');
  } else {
    blocs.push('ℹ️ <b>Constats du banc social</b> (non bloquants : la porte sociale est ouverte, le relais fonctionne). À examiner : un constat non bloquant n’arrête rien, il signale une régression possible du composeur.');
  }
  if (lu.constats.length) blocs.push(`Constats non bloquants :\n${puces(lu.constats, 3)}`);
  if (lu.assertions.length) blocs.push(`Assertions en échec :\n${puces(lu.assertions, 5)}`);
  const mode = porteFermee ? 'fermee' : 'constats';
  return {
    mode,
    cle: `${mode === 'fermee' ? 'porte-sociale' : 'banc-constats'}:${signature(lu, hash)}`,
    fenetreH: mode === 'fermee' ? FENETRE_PORTE_H : FENETRE_CONSTATS_H,
    texte: blocs.join('\n\n'),
  };
}

/**
 * Commits écoulés depuis le dernier passage sans échec ni constat → ce qu'on peut en dire, sans jamais conclure à une causalité.
 * Niveaux (arbitrage du 18/12) : 'etabli' est RÉSERVÉ à une reproduction avant/après faite par un humain — cette fonction ne le rend jamais.
 * @param {{sha:string, sujet:string}[]} commits  du plus ancien au plus récent
 * @param {{trouve:boolean, esc?:(s:string)=>string}} o
 * @returns {{niveau:'suspect_principal'|'hypotheses'|'indeterminee', commits:string[], texte:string}}
 */
export const NIVEAUX_ATTRIBUTION = Object.freeze({
  etabli: 'commit responsable établi : reproduction avant/après démontrant la régression (constat humain, jamais automatique)',
  suspect_principal: 'un seul commit identifié dans l’intervalle',
  hypotheses: 'plusieurs commits possibles',
  indeterminee: 'éléments insuffisants',
});
export function qualifierFenetre(commits, { trouve, esc = (s) => s }) {
  const ligne = (c) => `<code>${esc(c.sha.slice(0, 8))}</code> ${esc(coupe(c.sujet, 90))}`;
  const rappel = 'Non établi : seule une reproduction avant/après prouve la cause.';
  if (!trouve) return { niveau: 'indeterminee', commits: [], texte: `<b>Cause indéterminée</b> : aucun passage sans échec ni constat parmi les derniers passages lus.` };
  if (!commits.length) return { niveau: 'indeterminee', commits: [], texte: `<b>Cause indéterminée</b> : aucun commit depuis le dernier passage sans échec ni constat (cause hors dépôt possible : date du jour, environnement, service externe).` };
  if (commits.length === 1) return { niveau: 'suspect_principal', commits: [commits[0].sha], texte: `<b>Suspect principal</b> (seul commit depuis le dernier passage sans échec ni constat). ${rappel}\n${ligne(commits[0])}` };
  const n = commits.length, vus = commits.slice(-5).reverse();
  return { niveau: 'hypotheses', commits: commits.map((c) => c.sha), texte: `<b>Hypothèses</b> : ${n} commits possibles depuis le dernier passage sans échec ni constat. ${rappel}\n${vus.map(ligne).join('\n')}${n > 5 ? `\n… et ${n - 5} plus ancien(s)` : ''}` };
}

/**
 * Lecture GitHub seule (aucune base, aucun état écrit) : dernier passage du même workflow où la QA sociale a tourné SANS que l'alerte parte
 * (ni échec ni constat), puis commits entre son SHA et `head`. Null si le contexte GitHub manque ; jamais d'exception (l'alerte part quand même).
 */
export async function chercherFenetre({ env = process.env, fetch = globalThis.fetch, head, esc, max = 30 } = {}) {
  const REPO = env.GITHUB_REPOSITORY, MOI = String(env.GITHUB_RUN_ID || ''), jeton = env.GH_TOKEN || env.GITHUB_TOKEN, tete = head || env.GITHUB_SHA;
  if (!REPO || !/^\d+$/.test(MOI) || !jeton || !/^[0-9a-f]{7,40}$/.test(String(tete || ''))) return null;
  const entetes = { Authorization: `Bearer ${jeton}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const api = async (chemin) => {
    const r = await fetch(`https://api.github.com/repos/${REPO}/${chemin}`, { headers: entetes, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    return r.json();
  };
  try {
    const moi = await api(`actions/runs/${MOI}`);
    const runs = (await api(`actions/workflows/${moi.workflow_id}/runs?per_page=${max}&status=completed`)).workflow_runs || [];
    let base = null;
    for (const r of runs) {
      if (String(r.id) === MOI) continue;
      const etapes = ((await api(`actions/runs/${r.id}/jobs?filter=latest`)).jobs || []).flatMap((j) => j.steps || []);
      const qa = etapes.find((s) => s.name.startsWith(ETAPE_QA_SOCIALE)), alerte = etapes.find((s) => s.name.startsWith(ETAPE_ALERTE));
      if (!qa || qa.conclusion === 'skipped' || !alerte) continue;   // passage sauté par sa garde : il ne dit rien
      if (alerte.conclusion === 'skipped') { base = r.head_sha; break; }
    }
    if (!base) return qualifierFenetre([], { trouve: false, esc });
    const cmp = await api(`compare/${base}...${tete}`);
    return qualifierFenetre((cmp.commits || []).map((c) => ({ sha: c.sha, sujet: String(c.commit?.message ?? '').split('\n')[0] })), { trouve: true, esc });
  } catch {
    return null;
  }
}

/**
 * Check de PR : la PR (ref de fusion) contre sa base (main). Une étape en échec des deux côtés est HÉRITÉE de main ; seulement côté PR,
 * INTRODUITE par la PR ; seulement côté base, CORRIGÉE par la PR. Comparé sur les étapes bloquantes et, à part, sur les constats.
 */
export function comparerEchecs(pr, base) {
  const cmp = (a, b) => ({ herites: a.filter((x) => b.includes(x)), introduits: a.filter((x) => !b.includes(x)), corriges: b.filter((x) => !a.includes(x)) });
  return { echecs: cmp(pr.echecs, base.echecs), constats: cmp(pr.constats, base.constats) };
}

/** Résumé Markdown (GITHUB_STEP_SUMMARY) de la comparaison. */
export function resumerComparaison(c, { baseLisible = true } = {}) {
  if (!baseLisible) return '### Échec hérité de main ?\n\nLa QA n’a pas pu être rejouée sur la base : origine de l’échec non déterminée.';
  const liste = (xs) => (xs.length ? xs.map((x) => `- ${x}`).join('\n') : '- aucune');
  const out = ['### Échec hérité de main ?', ''];
  const { herites, introduits, corriges } = c.echecs;
  out.push(introduits.length ? `**${introduits.length} échec(s) introduit(s) par la PR**` : herites.length ? '**Tous les échecs bloquants sont hérités de main** : la PR n’en introduit aucun.' : 'Aucun échec bloquant de la QA `run-all` (l’échec du check vient d’une autre étape).');
  out.push('', '**Introduits par la PR** (absents de main) :', liste(introduits), '', '**Hérités de main** (déjà en échec sur la base) :', liste(herites));
  if (corriges.length) out.push('', '**Corrigés par la PR** (en échec sur main) :', liste(corriges));
  if (c.constats.introduits.length || c.constats.herites.length) out.push('', '**Constats non bloquants** — introduits :', liste(c.constats.introduits), '', 'hérités :', liste(c.constats.herites));
  return out.join('\n');
}
