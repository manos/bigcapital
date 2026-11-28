import type React from 'react';
import type { SidebarMenuItem } from '@/constants/sidebarMenu';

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
  | 'bottom';

export interface ExtensionSidebarItem {
  /** Where to insert the menu item in the sidebar. Defaults to 'after-homepage'. */
  placement?: ExtensionSidebarPlacementTarget;
  /** Sort order within the same placement (lower appears first). */
  order?: number;
  item: SidebarMenuItem;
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
  homepage?: ExtensionHomepageView;
}
