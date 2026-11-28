import type React from 'react';
import type { SidebarMenuItem } from '@/constants/sidebarMenu';
import type { ISidebarMenuOverlayIds } from '@/containers/Dashboard/Sidebar/interfaces';

export interface ExtensionRoute {
  path: string;
  component: React.ComponentType<any>;
  breadcrumb?: string;
  pageTitle?: string;
  exact?: boolean;
}

export type ExtensionSidebarPlacementTarget =
  | 'after-homepage'
  | 'top'
  | 'bottom'
  | 'submenu';

export interface ExtensionSidebarItem {
  /** Where to insert the menu item in the sidebar. Defaults to 'after-homepage'. */
  placement?: ExtensionSidebarPlacementTarget;
  /** Target overlay submenu ID when placement is 'submenu' (e.g. ISidebarMenuOverlayIds.Reports or a custom submenu id). */
  parentOverlayId?: ISidebarMenuOverlayIds | string;
  /** Optional group header label when appending into an existing submenu. */
  submenuGroupTitle?: React.ReactNode;
  /** Sort order within the same placement (lower appears first). */
  order?: number;
  item: SidebarMenuItem;
}

export interface ExtensionSidebarSubmenuGroup {
  text: React.ReactNode;
  divider?: boolean;
  items: SidebarMenuItem[];
}

export interface ExtensionSidebarSubmenu {
  /** Unique overlay ID for this custom submenu (e.g. 'ext:analytics'). */
  id: string;
  /** Sidebar menu item label. */
  text: React.ReactNode;
  /** Where to insert the submenu trigger in the main sidebar. Defaults to 'after-homepage'. */
  placement?: 'after-homepage' | 'top' | 'bottom';
  /** Sort order within the same placement (lower appears first). */
  order?: number;
  /** Groups rendered inside the slide-out sidebar overlay. */
  groups: ExtensionSidebarSubmenuGroup[];
}

export interface ExtensionHomepageView {
  /** Unique tab identifier on Homepage. */
  id: string;
  /** Tab label rendered on Homepage. */
  label: string;
  /** Select this tab by default when landing on '/'. */
  default?: boolean;
  /** Sort order among homepage tabs (lower appears first). */
  order?: number;
  component: React.ComponentType;
}

export interface WebappExtension {
  id: string;
  name: string;
  routes?: ExtensionRoute[];
  sidebarItems?: ExtensionSidebarItem[];
  sidebarSubmenus?: ExtensionSidebarSubmenu[];
  homepage?: ExtensionHomepageView;
}
