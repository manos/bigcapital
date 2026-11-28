# Webapp Extensions

Drop a folder into `packages/webapp/src/extensions/<name>/` with an `index.ts` or `index.tsx` default-exporting a `WebappExtension` object.

Extensions are auto-discovered at build time via Vite's `import.meta.glob` without editing core routes, sidebar menus, or Homepage files.

## Extension Manifest

```tsx
import type { WebappExtension } from '@/extensions/types';
import { ISidebarMenuItemType } from '@/containers/Dashboard/Sidebar/interfaces';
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
      placement: 'after-homepage', // 'after-homepage' | 'top' | 'bottom'
      order: 10,
      item: {
        text: 'My Page',
        type: ISidebarMenuItemType.Link,
        href: '/my-page',
        matchExact: true,
      },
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
