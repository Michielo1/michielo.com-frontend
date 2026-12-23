import routesJson from './routes.json';

export type TabKey = 'papers' | 'minecraft' | 'discord' | 'ai' | 'websites' | 'mods';

export interface SeoRoute {
  path: string;
  tab: TabKey;
  title: string;
  description: string;
}

export const routes: SeoRoute[] = routesJson as SeoRoute[];

export function getRouteByPath(path: string): SeoRoute | undefined {
  return routes.find((route) => route.path === path);
}

export function getPathByTab(tab: TabKey): string {
  const matches = routes.filter((route) => route.tab === tab);
  // The papers tab has two paths: '/' (the default) and '/papers'.
  // Prefer the dedicated section URL so the tab bar links to all six
  // section paths; '/' remains an alias rendered the same way.
  const sectionRoute = matches.find((route) => route.path !== '/');
  return (sectionRoute ?? matches[0])?.path ?? '/';
}
