// scripts/lib/diagnostic-muse.mjs — DIAGNOSTIC du raccordement Muse (NO GO du 19/12/2026 : « pourquoi Muse n'a rien remonté ? »).
//
// Fonction PURE : reçoit la présence du jeton (booléen SEULEMENT, jamais sa valeur), le texte des workflows, le registre et,
// le cas échéant, le résultat de lireFichiersMuse. Ne lit rien, n'écrit rien, n'appelle aucun réseau.
// Ce diagnostic ne raccorde rien : brancher le jeton dans un workflow reste un GO humain (docs/industrialisation/CIRCUIT_EDITORIAL_18_12.md §7).

export const NOM_SECRET = 'SNY_MUSE_INBOX_TOKEN';
export const PROCEDURE = 'docs/industrialisation/CIRCUIT_EDITORIAL_18_12.md §7';

/**
 * @param {{ jetonPresent:boolean, workflows:{nom:string,texte:string}[], registre:{organismes:object[]}, lectures?:object[]|null }} o
 * @returns {{ verdict:string, constats:string[], jeton_local:boolean, appelants:string[], fournisseurs:string[], comptes:{instagram:number,verifies:number}, jours:object[] }}
 */
export function diagnostiquerMuse({ jetonPresent, workflows, registre, lectures = null }) {
  const appelle = (t) => /proposer-opportunites\.mjs/.test(t) || /maintenance-cycle\.mjs[^\n]*--muse-inbox/.test(t);
  const appelants = workflows.filter((w) => appelle(w.texte)).map((w) => w.nom);
  const fournisseurs = workflows.filter((w) => w.texte.includes(NOM_SECRET)).map((w) => w.nom);
  const orgsIG = (registre?.organismes || []).filter((o) => (o.suivi?.pages || []).some((p) => p.type === 'instagram')
    || (o.acces_testes || []).some((a) => a.reseau === 'instagram'));
  const comptes = { instagram: orgsIG.length, verifies: orgsIG.filter((o) => Boolean(o.verifie_le) && o.role !== 'identite_a_confirmer').length };
  // Le résultat d'une lecture ne garde QUE jour/résultat/motif/commit : ni texte, ni publications, ni jeton.
  const jours = (lectures || []).map((l) => ({ jour: l.jour, resultat: l.resultat, motif: l.motif ?? null, commit: l.commit ? String(l.commit).slice(0, 12) : null,
    publications: l.resultat === 'LU' ? (l.fichier?.publications?.length ?? 0) : null }));

  const constats = [];
  if (!appelants.length) constats.push('Aucun workflow n’appelle la lecture Muse (proposer-opportunites / maintenance-cycle --muse-inbox).');
  else constats.push(`Workflows qui lisent Muse SI le jeton est fourni : ${appelants.join(', ')}.`);
  if (!fournisseurs.length) constats.push(`Aucun workflow ne fournit ${NOM_SECRET} : en CI, Muse n’est JAMAIS lu (seules les sources officielles des sujets le sont).`);
  else constats.push(`Workflows qui fournissent ${NOM_SECRET} : ${fournisseurs.join(', ')} — à vérifier : ce raccordement exige un GO humain.`);
  constats.push(jetonPresent ? 'Jeton présent dans l’environnement local (valeur non affichée).' : 'Jeton absent de l’environnement local : aucune lecture tentée.');
  if (comptes.instagram === 0) constats.push('Registre : aucun compte Instagram déclaré — Muse ne pourrait rattacher aucun auteur.');
  else constats.push(`Registre : ${comptes.instagram} organisme(s) à compte Instagram, dont ${comptes.verifies} à identité vérifiée.`);
  for (const j of jours) constats.push(`Fichier du ${j.jour} : ${j.resultat}${j.motif ? ` (${j.motif})` : ''}${j.publications != null ? ` — ${j.publications} publication(s)` : ''}.`);

  let verdict;
  if (fournisseurs.length) verdict = 'RACCORDE_EN_CI';
  else if (jours.some((j) => j.resultat === 'LU')) verdict = 'LISIBLE_EN_LOCAL_NON_RACCORDE_EN_CI';
  else if (jetonPresent && jours.length) verdict = 'JETON_LOCAL_MAIS_LECTURE_EN_ECHEC';
  else verdict = 'NON_RACCORDE';
  return { verdict, constats, jeton_local: Boolean(jetonPresent), appelants, fournisseurs, comptes, jours, procedure: PROCEDURE };
}

export function rapportMuseDiagnostic(d) {
  return [`Diagnostic Muse — verdict : ${d.verdict}`, '', ...d.constats.map((c) => `- ${c}`), '',
    d.verdict === 'RACCORDE_EN_CI' ? 'Raccordement constaté.' : `Raccorder Muse = GO humain, procédure : ${d.procedure}. Ce diagnostic ne modifie rien.`].join('\n');
}
