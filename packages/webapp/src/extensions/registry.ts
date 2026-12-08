import type { SidebarMenuItem } from '@/constants/sidebarMenu';
import { ISidebarMenuItemType } from '@/containers/Dashboard/Sidebar/interfaces';
import type {
  ExtensionHomepageView,
  ExtensionRoute,
  ExtensionSidebarItem,
  ExtensionSidebarSubmenu,
  WebappExtension,
} from './types';

interface ExtensionModule {
  default?: WebappExtension;
}

const extensionModules = import.meta.glob<ExtensionModule>(
  './*/index.{ts,tsx}',
  {
    eager: true,
  },
);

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

function buildSubmenuOverlay(
  submenu: ExtensionSidebarSubmenu,
): SidebarMenuItem {
  return {
    text: submenu.text,
    type: ISidebarMenuItemType.Overlay,
    overlayId: submenu.id,
    children: submenu.groups.map((group) => ({
      text: group.text,
      type: ISidebarMenuItemType.Group,
      divider: group.divider,
      children: group.items,
    })),
  };
}

function appendToOverlayById(
  items: SidebarMenuItem[],
  overlayId: string,
  additions: ExtensionSidebarItem[],
): SidebarMenuItem[] {
  return items.map((item) => {
    if (
      item.type === ISidebarMenuItemType.Overlay &&
      item.overlayId === overlayId
    ) {
      const existingChildren = [...(item.children ?? [])];
      const byGroup = new Map<
        string,
        { label: React.ReactNode; items: SidebarMenuItem[] }
      >();

      for (const entry of additions) {
        const key = String(entry.submenuGroupTitle ?? '__default__');
        if (!byGroup.has(key)) {
          byGroup.set(key, {
            label: entry.submenuGroupTitle ?? 'Extensions',
            items: [],
          });
        }
        byGroup.get(key)!.items.push(entry.item);
      }

      for (const group of byGroup.values()) {
        existingChildren.push({
          text: group.label,
          type: ISidebarMenuItemType.Group,
          divider: existingChildren.length > 0,
          children: group.items,
        });
      }

      return { ...item, children: existingChildren };
    }

    if (item.children?.length) {
      return {
        ...item,
        children: appendToOverlayById(item.children, overlayId, additions),
      };
    }

    return item;
  });
}

interface PlacedItem {
  placement: 'after-homepage' | 'top' | 'bottom';
  order: number;
  item: SidebarMenuItem;
}

/**
 * Merges extension-provided sidebar links and slide-out submenus into the base sidebar menu.
 */
export function applyExtensionSidebarItems(
  baseMenu: SidebarMenuItem[],
): SidebarMenuItem[] {
  const allItems = loadedExtensions.flatMap((ext) => ext.sidebarItems ?? []);
  const allSubmenus = loadedExtensions.flatMap(
    (ext) => ext.sidebarSubmenus ?? [],
  );

  if (allItems.length === 0 && allSubmenus.length === 0) {
    return baseMenu;
  }

  const placed: PlacedItem[] = [
    ...allItems
      .filter((e) => e.placement !== 'submenu')
      .map((e) => ({
        placement: (e.placement ?? 'after-homepage') as
          | 'after-homepage'
          | 'top'
          | 'bottom',
        order: e.order ?? 100,
        item: e.item,
      })),
    ...allSubmenus.map((sub) => ({
      placement: sub.placement ?? 'after-homepage',
      order: sub.order ?? 100,
      item: buildSubmenuOverlay(sub),
    })),
  ];

  const byPlacement = (target: 'after-homepage' | 'top' | 'bottom') =>
    placed
      .filter((p) => p.placement === target)
      .sort((a, b) => a.order - b.order)
      .map((p) => p.item);

  const topItems = byPlacement('top');
  const afterHomepageItems = byPlacement('after-homepage');
  const bottomItems = byPlacement('bottom');

  let result = [...baseMenu];
  if (afterHomepageItems.length > 0) {
    const homepageIdx = result.findIndex((item) => item.href === '/');
    const insertAt = homepageIdx >= 0 ? homepageIdx + 1 : 0;
    result.splice(insertAt, 0, ...afterHomepageItems);
  }
  result = [...topItems, ...result, ...bottomItems];

  // Append items targeting existing (or extension-registered) overlay submenus
  const submenuTargets = new Map<string, ExtensionSidebarItem[]>();
  for (const entry of allItems) {
    if (entry.placement === 'submenu' && entry.parentOverlayId) {
      const id = String(entry.parentOverlayId);
      const list = submenuTargets.get(id) ?? [];
      list.push(entry);
      submenuTargets.set(id, list);
    }
  }
  for (const [overlayId, entries] of submenuTargets.entries()) {
    entries.sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
    result = appendToOverlayById(result, overlayId, entries);
  }

  return result;
}
