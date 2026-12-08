import React, { useEffect, useState } from 'react';
import { Tab, Tabs } from '@blueprintjs/core';
import styled from 'styled-components';
import { HomepageContent } from './HomepageContent.js';
import { HomepageProvider } from './HomepageProvider';
import type { WithDashboardActionsProps } from '@/containers/Dashboard/withDashboardActions';
import { DashboardInsider } from '@/components/Dashboard';
import { withDashboardActions } from '@/containers/Dashboard/withDashboardActions';
import { getExtensionHomepageViews } from '@/extensions/registry';
import { useCurrentOrganizationName } from '@/hooks/query';

type DashboardHomepageProps = WithDashboardActionsProps;

const QUICK_LINKS_TAB_ID = '__quick_links__';

/**
 * Dashboard homepage.
 */
function DashboardHomepage({
  // #withDashboardActions
  changePageTitle,
}: DashboardHomepageProps) {
  const organizationName = useCurrentOrganizationName();
  const extensionViews = getExtensionHomepageViews();
  const defaultTabId =
    extensionViews.find((v) => v.default)?.id ??
    extensionViews[0]?.id ??
    QUICK_LINKS_TAB_ID;
  const [selectedTab, setSelectedTab] = useState<string>(defaultTabId);

  useEffect(() => {
    changePageTitle(organizationName);
  }, [organizationName, changePageTitle]);

  if (extensionViews.length === 0) {
    return (
      <DashboardInsider name="homepage">
        <HomepageProvider>
          <HomepageContent />
        </HomepageProvider>
      </DashboardInsider>
    );
  }

  return (
    <DashboardInsider name="homepage">
      <HomepageTabsBar>
        <Tabs
          id="homepage-extension-tabs"
          selectedTabId={selectedTab}
          onChange={(tabId) => setSelectedTab(String(tabId))}
          large={false}
        >
          {extensionViews.map((view) => (
            <Tab key={view.id} id={view.id} title={view.label} />
          ))}
          <Tab id={QUICK_LINKS_TAB_ID} title="Dashboard" />
        </Tabs>
      </HomepageTabsBar>

      {selectedTab === QUICK_LINKS_TAB_ID ? (
        <HomepageProvider>
          <HomepageContent />
        </HomepageProvider>
      ) : (
        extensionViews
          .filter((v) => v.id === selectedTab)
          .map((view) => {
            const ViewComponent = view.component;
            return <ViewComponent key={view.id} />;
          })
      )}
    </DashboardInsider>
  );
}

const HomepageTabsBar = styled.div`
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  padding: 6px 24px 0;

  .bp6-dark & {
    background: #252a31;
    border-bottom-color: #383e47;
  }
`;

export const Homepage = withDashboardActions(DashboardHomepage);
