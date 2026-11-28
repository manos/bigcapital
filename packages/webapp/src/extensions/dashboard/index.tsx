import type { WebappExtension } from '@/extensions/types';
import { ISidebarMenuItemType } from '@/containers/Dashboard/Sidebar/interfaces';
import { DashboardPage } from './DashboardPage';
import { OverviewDashboard } from './OverviewDashboard';

const dashboardExtension: WebappExtension = {
  id: 'dashboard',
  name: 'Dashboard',
  routes: [
    {
      path: '/dashboard',
      component: DashboardPage,
      breadcrumb: 'Dashboard',
      pageTitle: 'Dashboard',
      exact: true,
    },
  ],
  sidebarItems: [
    {
      placement: 'after-homepage',
      order: 1,
      item: {
        text: 'Dashboard',
        type: ISidebarMenuItemType.Link,
        disabled: false,
        href: '/dashboard',
        matchExact: true,
      },
    },
  ],
  homepage: {
    id: 'overview',
    label: 'Overview',
    default: true,
    order: 1,
    component: OverviewDashboard,
  },
};

export default dashboardExtension;
