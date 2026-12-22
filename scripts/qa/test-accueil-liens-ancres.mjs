// Accueil (lots B1/B2) — H1 visible, vrais liens <a href> vers les fiches, ancres stables /#affaire-<id> sans ouverture de popup.
// Contrôle sur le SOURCE de la page (le rendu réel est vérifié par le build + le site servi : voir la passation).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../web/src/pages/index.astro', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };

t('H1 visible unique, texte décidé', () => {
  assert.equal((src.match(/<h1\b/g) || []).length, 1);
  assert.ok(src.includes('<h1 class="info-h1">Affaires dans les lieux d\'accueil des mineurs : la carte et les sources</h1>'));
  assert.ok(!/\.info-h1\s*\{[^}]*display:\s*none/.test(src), 'jamais masqué');
});
t('hauteur au-dessus de la carte mesurée (H1 sur plusieurs lignes) et carte redimensionnée', () => {
  assert.ok(src.includes('ResizeObserver') && src.includes("--above-map-h") && src.includes('map.resize()'));
});
t('lien vers la fiche : vrai <a href>, jamais un role=link ni un lien dans un bouton', () => {
  assert.ok(/<a class="case-fiche" href=\{fichesRevue\[c\.case_id\]\}/.test(src));
  assert.ok(!src.includes('role="link"') && !src.includes('data-href'));
  assert.ok(/<\/button>\s*\n\s*\{fichesRevue\[c\.case_id\] && <a class="case-fiche"/.test(src), 'le lien est frère du bouton, pas son enfant');
});
t('ancre stable sur chaque entrée : id="affaire-<case_id>"', () => {
  assert.ok(src.includes('id={`affaire-${c.case_id.toLowerCase()}`}'), 'forme canonique en minuscules, comme les URL de fiches');
});
t('arrivée sur une ancre : défilement de la liste + surlignage ; aucune ouverture de popup ni zoom', () => {
  const i = src.indexOf('function allerAUneAffaire'), j = src.indexOf("window.addEventListener('load', allerAUneAffaire");
  assert.ok(i > 0 && j > i);
  const corps = src.slice(i, j);
  assert.ok(!/openPopupForCase|flyTo|easeTo|\.setLngLat|activePopup/.test(corps), 'popup réservée à une action du lecteur');
  assert.ok(/is-target/.test(corps) && /hashchange/.test(src) && /decodeURIComponent/.test(corps));
  assert.ok(/catch \{ return; \}/.test(corps) && /if \(!el \|\| !el\.classList\.contains\('case-item'\)\) return;/.test(corps), 'fragment inconnu ou mal encodé : sans effet');
});
t('ancre masquée : la recherche est levée avec les filtres, le masquage reste style.display (une seule fonction de rendu)', () => {
  const i = src.indexOf('function allerAUneAffaire'), j = src.indexOf("window.addEventListener('load', allerAUneAffaire");
  const corps = src.slice(i, j);
  assert.ok(/el\.style\.display === 'none'/.test(corps) && /champRecherche\.value = ''/.test(corps) && /data-filter="all"\]'\)\?\.click\(\)/.test(corps));
  assert.equal((src.match(/item\.style\.display = /g) || []).length, 1, 'filtre judiciaire et recherche : un seul rendu de la liste');
});
t('recherche : champ type=search étiqueté dans .sidebar-head, message « Aucune affaire trouvée », aucune donnée sérialisée en plus', () => {
  assert.ok(/<label for="recherche-affaire">Rechercher une affaire<\/label>/.test(src) && /<input type="search" id="recherche-affaire"/.test(src));
  assert.ok(src.includes('Aucune affaire trouvée') && src.includes('href="#recherche-affaire"'));
  assert.equal((src.match(/set:html=\{jsonPourScript\(/g) || []).length, 3, 'cases-data, redirections et fiches : aucun index de recherche sérialisé');
});
const layout = readFileSync(new URL('../../web/src/layouts/Layout.astro', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
t('menu mobile : bouton natif aria-expanded / aria-controls, panneau fermé = hidden, même tableau nav, Échap rend le focus', () => {
  assert.ok(/<button type="button" class="menu-toggle" id="menu-toggle" aria-expanded="false" aria-controls="menu-mobile">Menu<\/button>/.test(layout));
  assert.ok(/id="menu-mobile" hidden>/.test(layout) && (layout.match(/nav\.map\(/g) || []).length === 2, 'en-tête et panneau lisent le même tableau');
  assert.ok(/e\.key === 'Escape'/.test(layout) && /bouton\.focus\(\)/.test(layout));
});
t('navigation (22/12) : quatre parcours, secondaire dans le panneau, panneau borné et défilant, aucun bandeau social hors en-tête, aucun seuil dupliqué en JS', () => {
  const principal = layout.slice(layout.indexOf('const nav = ['), layout.indexOf('];', layout.indexOf('const nav = [')));
  assert.deepEqual([...principal.matchAll(/label: '([^']+)'/g)].map((m) => m[1]), ['Carte', 'Territoires', 'Parents', 'Comprendre']);
  assert.ok(/navSecondaire\.map\(/.test(layout) && /class="menu-cta">Nous contacter/.test(layout), 'projet, méthode, mentions et contact dans le panneau');
  assert.ok(/\.menu-mobile \{[^}]*max-height: calc\(100dvh[^}]*overflow-y: auto/.test(layout), 'panneau borné à l’écran, défilement interne');
  assert.ok(!/social-bar/.test(layout), 'plus de bandeau social de 41 px sous l’en-tête');
  assert.ok(!/matchMedia\(/.test(layout), 'le seuil compact/large vit seulement dans la CSS');
});
const fiche = readFileSync(new URL('../../web/src/components/FicheUnique.astro', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
t('fiche : le Déroulé précède « Paroles et réactions » (DOM et data-blocs)', () => {
  assert.ok(fiche.indexOf('aria-label="Déroulé"') < fiche.indexOf('aria-label="Paroles et réactions"'));
  assert.ok(fiche.indexOf("'deroule'") < fiche.indexOf("'paroles'"));
});
console.log(`\n${n} contrôles accueil (liens, ancres, recherche, menu, ordre des blocs) : OK`);
