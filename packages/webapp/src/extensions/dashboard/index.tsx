import type { WebappExtension } from '@/extensions/types';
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
  homepage: {
    id: 'overview',
    label: 'Overview',
    default: true,
    order: 1,
    component: OverviewDashboard,
  },
};

export default dashboardExtension;
