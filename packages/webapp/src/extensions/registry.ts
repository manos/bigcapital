import type { SidebarMenuItem } from '@/constants/sidebarMenu';
import type {
  ExtensionHomepageView,
  ExtensionRoute,
  ExtensionSidebarItem,
  WebappExtension,
} from './types';

interface ExtensionModule {
  default?: WebappExtension;
}

const extensionModules = import.meta.glob<ExtensionModule>('./*/index.{ts,tsx}', {
  eager: true,
});

const loadedExtensions: WebappExtension[] = Object.entries(extensionModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, mod]) => mod.default)
  .filter((ext): ext is WebappExtension => Boolean(ext && ext.id));

/**
 * Returns all discovered webapp extensions from `src/extensions/<name>/index.{ts,tsx}`.
 */
export function getWebappExtensions(): WebappExtension[] {
  return loadedExtensions;
}

/**
 * Returns all dashboard routes registered by extensions.
 */
export function getExtensionRoutes(): ExtensionRoute[] {
  return loadedExtensions.flatMap((ext) => ext.routes ?? []);
}

/**
 * Returns all homepage views registered by extensions, ordered by `order`.
 */
export function getExtensionHomepageViews(): ExtensionHomepageView[] {
  return loadedExtensions
    .map((ext) => ext.homepage)
    .filter((view): view is ExtensionHomepageView => Boolean(view))
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
}

function sortSidebarEntries(entries: ExtensionSidebarItem[]): SidebarMenuItem[] {
  return [...entries]
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
    .map((entry) => entry.item);
}

/**
 * Merges extension-provided sidebar items into the base sidebar menu.
 */
export function applyExtensionSidebarItems(
  baseMenu: SidebarMenuItem[],
): SidebarMenuItem[] {
  const allEntries = loadedExtensions.flatMap((ext) => ext.sidebarItems ?? []);
  if (allEntries.length === 0) {
    return baseMenu;
  }

  const topItems = sortSidebarEntries(
    allEntries.filter((e) => e.placement === 'top'),
  );
  const afterHomepageItems = sortSidebarEntries(
    allEntries.filter((e) => !e.placement || e.placement === 'after-homepage'),
  );
  const bottomItems = sortSidebarEntries(
    allEntries.filter((e) => e.placement === 'bottom'),
  );

  const result = [...baseMenu];
  if (afterHomepageItems.length > 0) {
    const homepageIdx = result.findIndex((item) => item.href === '/');
    const insertAt = homepageIdx >= 0 ? homepageIdx + 1 : 0;
    result.splice(insertAt, 0, ...afterHomepageItems);
  }

  return [...topItems, ...result, ...bottomItems];
}
