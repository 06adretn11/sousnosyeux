// Étape « Alerter si la porte sociale est fermée » (sny-telegram, sny-clics) — mandat du 10/12/2026, défaut A.
// La QA du composant social est une PORTE : son échec ferme le relais social (aucune proposition, aucune diffusion) sans jamais toucher la publication web
// (continue-on-error). Jusqu'ici cette fermeture était muette. Ce script la dit à l'éditeur, une fois par cause et par fenêtre de 6 h (même règle que alerte-clic).
// Usage : node scripts/alerte-porte-sociale.mjs <journal de la QA sociale>
// Dépôt public ⇒ journaux publics : rien n'est écrit dans la sortie hors un booléen. Aucun texte de post, aucun nom : intitulés des contrôles QA seulement.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { prevenir, esc } from './lib/prevenir.mjs';

const lignes = (() => { try { return readFileSync(process.argv[2] ?? '', 'utf8').split(/\r?\n/); } catch { return []; } })();
const nettoie = (s) => s.replace(/\u001b\[[0-9;]*m/g, '').replace(/^\s*(?:❌\s*)?FAILED\s*/u, '').trim();
const echecs = lignes.filter((l) => /❌\s*FAILED/u.test(l)).map(nettoie).map((l) => l.slice(0, 140));

const texte = ['⚠️ <b>Porte sociale fermée</b> : la QA du composant social a échoué. Aucune proposition sociale ni diffusion n’est faite tant qu’elle échoue ; la publication web n’est pas affectée.',
  echecs.length ? `Contrôles en échec :\n${echecs.slice(0, 3).map((e) => `• ${esc(e)}`).join('\n')}` : 'Contrôles en échec : journal de la QA illisible (voir le run).'].join('\n\n');

const signature = createHash('sha256').update(JSON.stringify(echecs)).digest('hex').slice(0, 16);
let sql = null, doublon = false;
try {
  if (process.env.NEON_DATABASE_URL) {
    const { connecter } = await import('./lib/neon.mjs'); sql = connecter().sql;
    doublon = (await sql`select 1 from telegram_journal where kind = 'alerte' and cle = ${'porte-sociale:' + signature} and at > now() - interval '6 hours' limit 1`).length > 0;
  }
} catch { /* sans journal : on prévient (jamais de silence par défaut) */ }
if (doublon) console.log('porte sociale fermée : même cause déjà signalée dans les 6 dernières heures');
else {
  const envoye = await prevenir(texte);
  console.log(`porte sociale fermée : alerte envoyée = ${!!envoye}`);
  if (envoye && sql) { try { const { journaliser } = await import('./lib/telegram-clics.mjs'); await journaliser(sql, { kind: 'alerte', cle: 'porte-sociale:' + signature, resultat: 'envoyee' }); } catch { /* journal absent : tant pis */ } }
}
