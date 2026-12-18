// Étape « Alerter si la porte sociale est fermée ou si le banc a des constats » (sny-telegram, sny-clics) — mandat du 10/12/2026, défaut A ;
// étendue le 18/12/2026 (RM-20261218-01, GO d'Adrien) : constats non bloquants rendus visibles et commits en cause nommés.
// La QA du composant social est une PORTE : son échec ferme le relais social (aucune proposition, aucune diffusion) sans jamais toucher la publication web
// (continue-on-error). Ce script le dit à l'éditeur, une fois par cause et par fenêtre de 6 h (même règle que alerte-clic).
// Porte OUVERTE mais constats du banc pilote (non bloquant, T3) : un message d'information, jamais répété sans constat nouveau (fenêtre de 30 jours).
// Le banc reste non bloquant : ce script ne ferme ni n'ouvre aucune porte ; il ne fait que prévenir.
// Usage : PORTE=<issue de l'étape QA : success|failure> node scripts/alerte-porte-sociale.mjs <journal de la QA sociale>   (PORTE absente ⇒ fermée)
// Dépôt public ⇒ journaux publics : rien n'est écrit dans la sortie hors un booléen. Aucun texte de post, aucun nom : intitulés des contrôles QA seulement.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { prevenir, esc } from './lib/prevenir.mjs';
import { lireRecap, composerAlerte, chercherFenetre } from './lib/regressions-qa.mjs';

const journal = (() => { try { return readFileSync(process.argv[2] ?? '', 'utf8'); } catch { return ''; } })();
const porteFermee = process.env.PORTE !== 'success';
const hash = (s) => createHash('sha256').update(s).digest('hex');
const alerte = composerAlerte(lireRecap(journal), { porteFermee, esc, hash });
if (!alerte) { console.log('porte sociale ouverte, aucun constat : rien à signaler'); process.exit(0); }

let sql = null, doublon = false;
try {
  if (process.env.NEON_DATABASE_URL) {
    const { connecter } = await import('./lib/neon.mjs'); sql = connecter().sql;
    doublon = (await sql`select 1 from telegram_journal where kind = 'alerte' and cle = ${alerte.cle} and at > now() - ${alerte.fenetreH}::int * interval '1 hour' limit 1`).length > 0;
  }
} catch { /* sans journal : on prévient (jamais de silence par défaut) */ }
if (doublon) { console.log(`${alerte.mode === 'fermee' ? 'porte sociale fermée' : 'constats du banc'} : même cause déjà signalée`); process.exit(0); }

// Commits en cause (lecture GitHub seule) : seulement quand le message part, jamais en cas de doublon.
const head = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim();
const fenetre = await chercherFenetre({ head, esc });
const envoye = await prevenir(fenetre ? `${alerte.texte}\n\n${fenetre.texte}` : alerte.texte);
console.log(`${alerte.mode === 'fermee' ? 'porte sociale fermée' : 'constats du banc'} : alerte envoyée = ${!!envoye}`);
if (envoye && sql) { try { const { journaliser } = await import('./lib/telegram-clics.mjs'); await journaliser(sql, { kind: 'alerte', cle: alerte.cle, resultat: 'envoyee' }); } catch { /* journal absent : tant pis */ } }
