// Articles éditoriaux publiés : un brouillon de docs/editorial/brouillons/ n'est servi que s'il figure dans data/articles-publies.json
// avec l'empreinte exacte qui a reçu le GO. Empreinte différente ou en-tête incohérent → le build échoue (échec fermé, jamais de version non validée servie).
import registre from '../../../data/articles-publies.json';
import { empreinteBrouillon } from '../../../scripts/lib/opportunites.mjs';

const bruts = import.meta.glob('../../../docs/editorial/brouillons/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export interface ArticlePublie { slug: string; titre: string; description: string; corps: string; go_le: string; empreinte_go: string }

export function articlesPublies(): ArticlePublie[] {
  return registre.map((a) => {
    const cle = Object.keys(bruts).find((k) => k.endsWith('/' + a.fichier));
    if (!cle) throw new Error(`article ${a.slug} : brouillon ${a.fichier} introuvable`);
    const e = empreinteBrouillon(bruts[cle]);
    if (!e.coherente || e.calculee !== a.empreinte_go) {
      throw new Error(`article ${a.slug} : empreinte ${e.calculee} ≠ GO ${a.empreinte_go} — publication refusée`);
    }
    const t = bruts[cle].replace(/\r\n/g, '\n');
    const corps = t.slice(t.indexOf('\n---\n', 4) + 5);
    const chapo = (corps.split('\n\n').find((b) => b.trim() && !b.startsWith('#')) ?? '').trim();
    const description = chapo.split(/(?<=\.)\s/).slice(0, 2).join(' ');
    return { slug: a.slug, titre: e.titre, description, corps, go_le: a.go_le, empreinte_go: a.empreinte_go };
  });
}

export const cheminArticle = (slug: string) => `/articles/${slug}/`;
