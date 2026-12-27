import React, { useEffect } from 'react';
import { OverviewDashboard } from './OverviewDashboard';
import type { WithDashboardActionsProps } from '@/containers/Dashboard/withDashboardActions';
import { DashboardInsider } from '@/components/Dashboard';
import { withDashboardActions } from '@/containers/Dashboard/withDashboardActions';

type DashboardExtensionPageProps = WithDashboardActionsProps;

function DashboardExtensionPage({
  changePageTitle,
}: DashboardExtensionPageProps) {
  useEffect(() => {
    changePageTitle('Dashboard');
  }, [changePageTitle]);

  return (
    <DashboardInsider name="dashboard">
      <OverviewDashboard />
    </DashboardInsider>
  );
}

export const DashboardPage = withDashboardActions(DashboardExtensionPage);
