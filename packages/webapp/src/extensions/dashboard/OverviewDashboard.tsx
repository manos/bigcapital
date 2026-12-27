import { Button, ButtonGroup, HTMLSelect, Spinner } from '@blueprintjs/core';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import {
  CashFlowAreaChart,
  IncomeExpenseBarChart,
  TopExpensesDonutChart,
} from './charts';
import {
  AccountingBasisOption,
  DashboardPeriodOption,
  formatCurrency,
  useDashboardData,
} from './useDashboardData';
import { useCurrentOrganizationName } from '@/hooks/query';

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function OverviewDashboard() {
  const organizationName = useCurrentOrganizationName();
  const [period, setPeriod] =
    useState<DashboardPeriodOption>('this_fiscal_year');
  const [basis, setBasis] = useState<AccountingBasisOption>('cash');

  const {
    baseCurrency,
    range,
    receivables,
    payables,
    cashFlow,
    totalIncome,
    totalExpenses,
    netIncome,
    monthlyIncomeExpense,
    topExpenses,
    bankAndCards,
    balanceSnapshot,
    updatedAt,
    isLoading,
    isRefreshing,
    refresh,
  } = useDashboardData(period, basis);

  const arCurrentPct =
    receivables.total > 0 ? (receivables.current / receivables.total) * 100 : 0;
  const apCurrentPct =
    payables.total > 0 ? (payables.current / payables.total) * 100 : 0;

  return (
    <PageRoot>
      <TopBar>
        <div>
          <OrgTitle>{organizationName || 'Financial Overview'}</OrgTitle>
          <OrgSubtitle>
            <span>
              {range.startLabel} to {range.endLabel}
            </span>
            {updatedAt && (
              <>
                <SubtitleDot>&middot;</SubtitleDot>
                <span title={new Date(updatedAt).toLocaleString()}>
                  Updated {formatUpdatedAt(updatedAt)}
                </span>
              </>
            )}
            <RefreshBtn
              icon="refresh"
              minimal
              small
              loading={isRefreshing}
              disabled={isLoading || isRefreshing}
              onClick={refresh}
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
              data-testId="dashboard-refresh-button"
            />
          </OrgSubtitle>
        </div>

        <TopControls>
          <HTMLSelect
            value={period}
            onChange={(e) => setPeriod(e.target.value as DashboardPeriodOption)}
            options={[
              { label: 'This Fiscal Year', value: 'this_fiscal_year' },
              { label: 'Last Fiscal Year', value: 'last_fiscal_year' },
            ]}
          />
          <Link to="/invoices/new" style={{ textDecoration: 'none' }}>
            <Button icon="plus" intent="primary" small>
              New Invoice
            </Button>
          </Link>
          <Link to="/expenses/new" style={{ textDecoration: 'none' }}>
            <Button icon="plus" small>
              New Expense
            </Button>
          </Link>
        </TopControls>
      </TopBar>

      {isLoading ? (
        <LoadingWrap>
          <Spinner size={28} />
        </LoadingWrap>
      ) : (
        <>
          {/* Row 1: Receivables & Payables */}
          <TwoColGrid>
            <Card>
              <CardHeader>
                <CardTitle>Total Receivables</CardTitle>
                <CardActionLink to="/invoices/new">+ New</CardActionLink>
              </CardHeader>
              <MutedLabel>Total Unpaid Invoices</MutedLabel>
              <BigMetric>
                {formatCurrency(receivables.total, baseCurrency)}
              </BigMetric>
              <ProgressTrack>
                <ProgressFill
                  style={{ width: `${arCurrentPct}%`, background: '#3b82f6' }}
                />
              </ProgressTrack>
              <SplitRow>
                <SplitItem>
                  <SplitLabel style={{ color: '#2563eb' }}>Current</SplitLabel>
                  <SplitValue>
                    {formatCurrency(receivables.current, baseCurrency)}
                  </SplitValue>
                </SplitItem>
                <SplitDivider />
                <SplitItem>
                  <SplitLabel style={{ color: '#dc2626' }}>Overdue</SplitLabel>
                  <SplitValue>
                    {formatCurrency(receivables.overdue, baseCurrency)}
                  </SplitValue>
                </SplitItem>
              </SplitRow>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Total Payables</CardTitle>
                <CardActionLink to="/bills/new">+ New</CardActionLink>
              </CardHeader>
              <MutedLabel>Total Unpaid Bills</MutedLabel>
              <BigMetric>
                {formatCurrency(payables.total, baseCurrency)}
              </BigMetric>
              <ProgressTrack>
                <ProgressFill
                  style={{ width: `${apCurrentPct}%`, background: '#f59e0b' }}
                />
              </ProgressTrack>
              <SplitRow>
                <SplitItem>
                  <SplitLabel style={{ color: '#2563eb' }}>Current</SplitLabel>
                  <SplitValue>
                    {formatCurrency(payables.current, baseCurrency)}
                  </SplitValue>
                </SplitItem>
                <SplitDivider />
                <SplitItem>
                  <SplitLabel style={{ color: '#dc2626' }}>Overdue</SplitLabel>
                  <SplitValue>
                    {formatCurrency(payables.overdue, baseCurrency)}
                  </SplitValue>
                </SplitItem>
              </SplitRow>
            </Card>
          </TwoColGrid>

          {/* Row 2: Cash Flow */}
          <Card>
            <CardHeader>
              <CardTitle>Cash Flow</CardTitle>
              <CardActionLink to="/financial-reports/cash-flow">
                Full Report
              </CardActionLink>
            </CardHeader>
            <CashFlowGrid>
              <CashFlowAreaChart
                data={cashFlow.monthly}
                currency={baseCurrency}
              />
              <CashSummaryCol>
                <CashStat>
                  <MutedLabel>Cash as on {range.startLabel}</MutedLabel>
                  <CashAmount>
                    {formatCurrency(cashFlow.opening, baseCurrency)}
                  </CashAmount>
                </CashStat>
                <CashStat>
                  <MutedLabel style={{ color: '#059669' }}>Incoming</MutedLabel>
                  <CashAmount>
                    {formatCurrency(cashFlow.incoming, baseCurrency)}{' '}
                    <SignBadge>(+)</SignBadge>
                  </CashAmount>
                </CashStat>
                <CashStat>
                  <MutedLabel style={{ color: '#dc2626' }}>Outgoing</MutedLabel>
                  <CashAmount>
                    {formatCurrency(cashFlow.outgoing, baseCurrency)}{' '}
                    <SignBadge>(-)</SignBadge>
                  </CashAmount>
                </CashStat>
                <CashStat $highlight>
                  <MutedLabel style={{ color: '#2563eb' }}>
                    Cash as on {range.endLabel}
                  </MutedLabel>
                  <CashAmount>
                    {formatCurrency(cashFlow.ending, baseCurrency)}{' '}
                    <SignBadge>(=)</SignBadge>
                  </CashAmount>
                </CashStat>
              </CashSummaryCol>
            </CashFlowGrid>
          </Card>

          {/* Row 3: Income & Expense + Top Expenses */}
          <TwoColGrid>
            <Card>
              <CardHeader>
                <CardTitle>Income and Expense</CardTitle>
                <ButtonGroup minimal>
                  <Button
                    small
                    active={basis === 'accrual'}
                    onClick={() => setBasis('accrual')}
                  >
                    Accrual
                  </Button>
                  <Button
                    small
                    active={basis === 'cash'}
                    onClick={() => setBasis('cash')}
                  >
                    Cash
                  </Button>
                </ButtonGroup>
              </CardHeader>

              <KpiInlineRow>
                <KpiBlock>
                  <KpiLabel>
                    <ColorSwatch style={{ background: '#10b981' }} />
                    Total Income
                  </KpiLabel>
                  <KpiValue>
                    {formatCurrency(totalIncome, baseCurrency)}
                  </KpiValue>
                </KpiBlock>
                <KpiBlock>
                  <KpiLabel>
                    <ColorSwatch style={{ background: '#ef4444' }} />
                    Total Expenses
                  </KpiLabel>
                  <KpiValue>
                    {formatCurrency(totalExpenses, baseCurrency)}
                  </KpiValue>
                </KpiBlock>
              </KpiInlineRow>

              <IncomeExpenseBarChart
                data={monthlyIncomeExpense}
                currency={baseCurrency}
              />
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top Expenses</CardTitle>
                <CardActionLink to="/financial-reports/profit-loss-sheet">
                  Profit &amp; Loss
                </CardActionLink>
              </CardHeader>
              <DonutPad>
                <TopExpensesDonutChart
                  slices={topExpenses}
                  total={totalExpenses}
                  currency={baseCurrency}
                />
              </DonutPad>
            </Card>
          </TwoColGrid>

          {/* Row 4: Bank and Credit Cards + Financial Snapshot */}
          <TwoColGrid>
            <Card>
              <CardHeader>
                <CardTitle>Bank and Credit Cards</CardTitle>
                <CardActionLink to="/accounts">
                  Chart of Accounts
                </CardActionLink>
              </CardHeader>
              <AccountList>
                {bankAndCards.length === 0 ? (
                  <MutedLabel>No active bank or card accounts.</MutedLabel>
                ) : (
                  bankAndCards.map((acct) => (
                    <AccountRow key={acct.id}>
                      <div>
                        <AccountName>{acct.name}</AccountName>
                        <AccountTypeTag>
                          {acct.accountType === 'credit-card'
                            ? 'Credit Card'
                            : acct.accountType === 'bank'
                              ? 'Bank'
                              : 'Cash'}
                        </AccountTypeTag>
                      </div>
                      <AccountBalance>
                        {formatCurrency(acct.balance, acct.currencyCode)}
                      </AccountBalance>
                    </AccountRow>
                  ))
                )}
              </AccountList>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Financial Snapshot</CardTitle>
                <CardActionLink to="/financial-reports/balance-sheet">
                  Balance Sheet
                </CardActionLink>
              </CardHeader>
              <SnapshotGrid>
                <SnapshotCell>
                  <MutedLabel>Net Profit ({range.year})</MutedLabel>
                  <SnapshotValue
                    style={{
                      color: netIncome >= 0 ? '#059669' : '#dc2626',
                    }}
                  >
                    {formatCurrency(netIncome, baseCurrency)}
                  </SnapshotValue>
                </SnapshotCell>
                <SnapshotCell>
                  <MutedLabel>Total Assets</MutedLabel>
                  <SnapshotValue>
                    {formatCurrency(balanceSnapshot.assets, baseCurrency)}
                  </SnapshotValue>
                </SnapshotCell>
                <SnapshotCell>
                  <MutedLabel>Total Liabilities</MutedLabel>
                  <SnapshotValue>
                    {formatCurrency(balanceSnapshot.liabilities, baseCurrency)}
                  </SnapshotValue>
                </SnapshotCell>
                <SnapshotCell>
                  <MutedLabel>Total Equity</MutedLabel>
                  <SnapshotValue>
                    {formatCurrency(balanceSnapshot.equity, baseCurrency)}
                  </SnapshotValue>
                </SnapshotCell>
              </SnapshotGrid>

              <QuickLinksRow>
                <QuickLink to="/financial-reports/profit-loss-sheet">
                  Profit &amp; Loss
                </QuickLink>
                <QuickLink to="/financial-reports/balance-sheet">
                  Balance Sheet
                </QuickLink>
                <QuickLink to="/financial-reports/trial-balance-sheet">
                  Trial Balance
                </QuickLink>
                <QuickLink to="/financial-reports/cash-flow">
                  Cash Flow
                </QuickLink>
              </QuickLinksRow>
            </Card>
          </TwoColGrid>
        </>
      )}
    </PageRoot>
  );
}

const PageRoot = styled.div`
  max-width: 1240px;
  margin: 0 auto;
  padding: 20px 24px 40px;
  display: flex;
  flex-direction: column;
  gap: 18px;
`;

const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
`;

const OrgTitle = styled.h2`
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #111827;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const OrgSubtitle = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: #6b7280;
  margin-top: 2px;

  .bp6-dark & {
    color: #abb3bf;
  }
`;

const SubtitleDot = styled.span`
  opacity: 0.6;
`;

const RefreshBtn = styled(Button)`
  min-width: 20px;
  min-height: 20px;
  padding: 0 3px;
  opacity: 0.65;

  &:hover {
    opacity: 1;
  }

  .bp6-icon svg {
    width: 12px;
    height: 12px;
  }
`;

const TopControls = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const LoadingWrap = styled.div`
  padding: 64px 0;
  display: flex;
  justify-content: center;
`;

const TwoColGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 18px 20px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

  .bp6-dark & {
    background: #252a31;
    border-color: #383e47;
    box-shadow: none;
  }
`;

const CardHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f3f4f6;

  .bp6-dark & {
    border-bottom-color: #383e47;
  }
`;

const CardTitle = styled.h3`
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  color: #111827;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const CardActionLink = styled(Link)`
  font-size: 12.5px;
  font-weight: 500;
  color: #2563eb;
  text-decoration: none;

  .bp6-dark & {
    color: #8abbff;
  }

  &:hover {
    text-decoration: underline;
  }
`;

const MutedLabel = styled.div`
  font-size: 12px;
  color: #6b7280;

  .bp6-dark & {
    color: #abb3bf;
  }
`;

const BigMetric = styled.div`
  font-size: 24px;
  font-weight: 600;
  color: #111827;
  margin: 4px 0 12px;
  font-variant-numeric: tabular-nums;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const ProgressTrack = styled.div`
  height: 7px;
  background: #f3f4f6;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 14px;

  .bp6-dark & {
    background: #383e47;
  }
`;

const ProgressFill = styled.div`
  height: 100%;
  border-radius: 999px;
`;

const SplitRow = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`;

const SplitItem = styled.div`
  flex: 1;
`;

const SplitLabel = styled.div`
  font-size: 11.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
`;

const SplitValue = styled.div`
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin-top: 2px;
  font-variant-numeric: tabular-nums;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const SplitDivider = styled.div`
  width: 1px;
  height: 32px;
  background: #e5e7eb;

  .bp6-dark & {
    background: #383e47;
  }
`;

const CashFlowGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 2.2fr) minmax(220px, 1fr);
  gap: 24px;
  align-items: center;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const CashSummaryCol = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  border-left: 1px solid #f3f4f6;
  padding-left: 20px;

  .bp6-dark & {
    border-left-color: #383e47;
  }

  @media (max-width: 900px) {
    border-left: none;
    border-top: 1px solid #f3f4f6;
    padding-left: 0;
    padding-top: 14px;

    .bp6-dark & {
      border-top-color: #383e47;
    }
  }
`;

const CashStat = styled.div<{ $highlight?: boolean }>`
  text-align: right;
  padding-top: ${(p) => (p.$highlight ? '10px' : '0')};
  border-top: ${(p) => (p.$highlight ? '1px solid #e5e7eb' : 'none')};

  .bp6-dark & {
    border-top-color: ${(p) => (p.$highlight ? '#383e47' : 'transparent')};
  }
`;

const CashAmount = styled.div`
  font-size: 18px;
  font-weight: 600;
  color: #111827;
  margin-top: 2px;
  font-variant-numeric: tabular-nums;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const SignBadge = styled.span`
  font-size: 12px;
  font-weight: 500;
  color: #6b7280;

  .bp6-dark & {
    color: #abb3bf;
  }
`;

const KpiInlineRow = styled.div`
  display: flex;
  gap: 28px;
  margin-bottom: 12px;
  flex-wrap: wrap;
`;

const KpiBlock = styled.div``;

const KpiLabel = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #6b7280;

  .bp6-dark & {
    color: #abb3bf;
  }
`;

const ColorSwatch = styled.span`
  width: 9px;
  height: 9px;
  border-radius: 2px;
  display: inline-block;
`;

const KpiValue = styled.div`
  font-size: 18px;
  font-weight: 600;
  color: #111827;
  margin-top: 2px;
  font-variant-numeric: tabular-nums;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const DonutPad = styled.div`
  padding: 12px 0 4px;
`;

const AccountList = styled.div`
  display: flex;
  flex-direction: column;
`;

const AccountRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid #f3f4f6;

  .bp6-dark & {
    border-bottom-color: #383e47;
  }

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }
`;

const AccountName = styled.div`
  font-size: 13.5px;
  font-weight: 500;
  color: #111827;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const AccountTypeTag = styled.div`
  font-size: 11.5px;
  color: #6b7280;
  margin-top: 1px;

  .bp6-dark & {
    color: #abb3bf;
  }
`;

const AccountBalance = styled.div`
  font-size: 14.5px;
  font-weight: 600;
  color: #111827;
  font-variant-numeric: tabular-nums;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const SnapshotGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
`;

const SnapshotCell = styled.div`
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 6px;
  padding: 12px 14px;

  .bp6-dark & {
    background: #2f343c;
    border-color: #383e47;
  }
`;

const SnapshotValue = styled.div`
  font-size: 17px;
  font-weight: 600;
  color: #111827;
  margin-top: 3px;
  font-variant-numeric: tabular-nums;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const QuickLinksRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #f3f4f6;

  .bp6-dark & {
    border-top-color: #383e47;
  }
`;

const QuickLink = styled(Link)`
  font-size: 12.5px;
  font-weight: 500;
  color: #2563eb;
  text-decoration: none;

  .bp6-dark & {
    color: #8abbff;
  }

  &:hover {
    text-decoration: underline;
  }
`;
