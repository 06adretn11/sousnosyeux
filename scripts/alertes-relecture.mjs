#!/usr/bin/env node
// scripts/alertes-relecture.mjs — liste les fiches approuvées dont un fait validé est plus récent que la synthèse (lib/alertes-relecture.mjs).
//   node scripts/alertes-relecture.mjs [--json] [CASE_ID …]
// LECTURE SEULE des fichiers versionnés : aucune base, aucun réseau, aucune écriture, aucun envoi.
import { readFileSync } from 'node:fs';
import { alerteRelecture } from './lib/alertes-relecture.mjs';
import { dossierFiche } from './lib/fiche-page.mjs';
import { dossiersPublies, cheminDossier } from './lib/qualification-hubs.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const args = process.argv.slice(2), json = args.includes('--json'), cibles = args.filter((a) => !a.startsWith('--'));
const cases = lire('cases.json').cases, ev = lire('evenements.json');
const lies = Object.entries(dossiersPublies((p) => { try { return lire(`hub-matiere/${p.split('/').pop()}`); } catch { return null; } }));

const alertes = cases.filter((c) => ev.fiches_approuvees?.[c.case_id] && (!cibles.length || cibles.includes(c.case_id))).map((c) => {
  const f = dossierFiche(c.case_id);
  return alerteRelecture({ c, dossier: f?.d ?? null, evenements: ev.affaires?.[c.case_id] ?? [], hub: f?.hub ? `/territoires/${f.hub}/` : null,
    dossiersLies: lies.filter(([, d]) => d.ids.includes(c.case_id)).map(([slug]) => cheminDossier(slug)) });
}).filter(Boolean).sort((a, b) => String(b.faits[0]?.fait_le ?? b.faits[0]?.source_le ?? '').localeCompare(String(a.faits[0]?.fait_le ?? a.faits[0]?.source_le ?? '')));

if (json) console.log(JSON.stringify(alertes, null, 1));
else {
  const n = (m) => alertes.filter((a) => a.motif === m).length;
  console.log(`${n('FAIT_POSTERIEUR_A_LA_SYNTHESE')} fiche(s) avec un fait postérieur à la synthèse, ${n('SYNTHESE_SANS_DATE')} synthèse(s) sans date comparable. ND = date non consignée.`);
  for (const a of alertes) {
    console.log(`\n${a.case_id} — ${a.etablissement} [${a.motif}]\n  synthèse : ${a.synthese_le ?? 'ND'} · relecture : ${a.relu_le ?? 'ND'} · changement substantiel : ${a.change_le ?? 'ND'}\n  pages : ${a.pages.join(' ')}`);
    for (const f of a.faits) console.log(`  - fait ${f.fait_le ?? 'ND'} · source ${f.source_le ?? 'ND'} (${f.media ?? 'ND'}) : ${String(f.libelle).slice(0, 180)}`);
  }
}
