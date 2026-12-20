// Articles éditoriaux publiés : seules les VERSIONS FIGÉES de docs/editorial/publies/<slug>/<empreinte>.md sont servies,
// selon data/articles-publies.json (empreinte du GO + historique). Les brouillons de travail ne sont jamais lus par le site.
// Empreinte différente, version figée absente ou historique altéré → le build échoue (échec fermé, scripts/lib/articles-publies.mjs).
import registre from '../../../data/articles-publies.json';
import { resoudreArticles } from '../../../scripts/lib/articles-publies.mjs';

const PREFIXE = '../../../docs/editorial/publies/';
const figees = import.meta.glob('../../../docs/editorial/publies/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export interface ArticlePublie { slug: string; titre: string; description: string; corps: string; go_le: string; publie_le: string; mis_a_jour_le: string | null; empreinte_go: string }

export function articlesPublies(): ArticlePublie[] {
  return resoudreArticles(registre, (rel: string) => figees[PREFIXE + rel]);
}

export const cheminArticle = (slug: string) => `/articles/${slug}/`;
