# Webapp Extensions

Drop a folder into `packages/webapp/src/extensions/<name>/` with an `index.ts` or `index.tsx` default-exporting a `WebappExtension` object.

Extensions are auto-discovered at build time via Vite's `import.meta.glob` without editing core routes, sidebar menus, or Homepage files.

## Supported Extension Hooks

- **`routes`**: Register new dashboard routes.
- **`homepage`**: Register a tab on Homepage (`/`). When no extensions register a homepage view, the stock Homepage renders unchanged.
- **`sidebarItems`**: Add standalone links (`placement: 'after-homepage' | 'top' | 'bottom'`) or append links into any existing overlay submenu (`placement: 'submenu'`, `parentOverlayId`).
- **`sidebarSubmenus`**: Add a new slide-out sidebar overlay submenu with grouped links.

## Example

```tsx
import type { WebappExtension } from '@/extensions/types';
import {
  ISidebarMenuItemType,
  ISidebarMenuOverlayIds,
} from '@/containers/Dashboard/Sidebar/interfaces';
import { MyPage } from './MyPage';

const extension: WebappExtension = {
  id: 'my-extension',
  name: 'My Extension',
  routes: [
    {
      path: '/my-page',
      component: MyPage,
      breadcrumb: 'My Page',
      pageTitle: 'My Page',
    },
  ],
  sidebarItems: [
    {
      placement: 'after-homepage',
      order: 10,
      item: {
        text: 'My Page',
        type: ISidebarMenuItemType.Link,
        href: '/my-page',
        matchExact: true,
      },
    },
    {
      placement: 'submenu',
      parentOverlayId: ISidebarMenuOverlayIds.Reports,
      submenuGroupTitle: 'Custom Reports',
      item: {
        text: 'My Report',
        type: ISidebarMenuItemType.Link,
        href: '/my-page',
      },
    },
  ],
  sidebarSubmenus: [
    {
      id: 'ext:workspace-tools',
      text: 'Tools',
      placement: 'after-homepage',
      order: 20,
      groups: [
        {
          text: 'Custom Views',
          items: [
            {
              text: 'My Page',
              type: ISidebarMenuItemType.Link,
              href: '/my-page',
            },
          ],
        },
      ],
    },
  ],
  homepage: {
    id: 'my-tab',
    label: 'My View',
    default: false,
    order: 20,
    component: MyPage,
  },
};

export default extension;
```
