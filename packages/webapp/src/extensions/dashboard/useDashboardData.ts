import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  useAuthOrganizationId,
  useAuthToken,
} from '@/hooks/state/authentication';
import { useCurrentOrganizationBaseCurrency } from '@/hooks/query';

export type AccountingBasisOption = 'accrual' | 'cash';
export type DashboardPeriodOption = 'this_fiscal_year' | 'last_fiscal_year';

export interface MonthlyPoint {
  key: string;
  label: string;
  value: number;
}

export interface MonthlyIncomeExpensePoint {
  key: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
}

export interface ExpenseSlice {
  name: string;
  amount: number;
  color: string;
}

export interface AgingSummary {
  total: number;
  current: number;
  overdue: number;
}

export interface CashFlowSummary {
  opening: number;
  incoming: number;
  outgoing: number;
  ending: number;
  monthly: MonthlyPoint[];
}

export interface BankCardAccount {
  id: number;
  name: string;
  accountType: string;
  balance: number;
  currencyCode: string;
}

export interface BalanceSnapshot {
  assets: number;
  liabilities: number;
  equity: number;
  netIncome: number;
}

interface RawAmountNode {
  amount?: number;
  formatted_amount?: string;
}

interface RawPeriodEntry {
  total?: RawAmountNode;
  from_date?: { date?: string; formatted_date?: string };
}

interface RawReportNode {
  id?: string | number;
  name?: string;
  label?: string;
  node_type?: string;
  total?: RawAmountNode;
  periods?: RawPeriodEntry[];
  horizontal_totals?: RawPeriodEntry[];
  children?: RawReportNode[];
}

interface RawAccount {
  id: number;
  name: string;
  slug?: string;
  account_type?: string;
  accountType?: string;
  amount?: number;
  active?: boolean;
  currency_code?: string;
  currencyCode?: string;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const EXPENSE_PALETTE = [
  '#10b981', // emerald
  '#f59e0b', // amber
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#64748b', // slate (Others)
];

async function fetchJson<T>(
  path: string,
  token: string | null,
  orgId: string | null,
  params?: Record<string, string | string[]>,
): Promise<T> {
  const qs = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (Array.isArray(v)) {
        v.forEach((item) => qs.append(k, item));
      } else {
        qs.set(k, v);
      }
    }
  }
  const url = qs.toString() ? `/api${path}?${qs.toString()}` : `/api${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
    headers['x-access-token'] = token;
  }
  if (orgId) {
    headers['organization-id'] = orgId;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}) for ${path}`);
  }
  return res.json() as Promise<T>;
}

export function getPeriodRange(period: DashboardPeriodOption): {
  year: number;
  fromDate: string;
  toDate: string;
  asDate: string;
  startLabel: string;
  endLabel: string;
} {
  const now = new Date();
  const currentYear = now.getFullYear();
  const year = period === 'this_fiscal_year' ? currentYear : currentYear - 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayStr = `${currentYear}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const asDate =
    period === 'this_fiscal_year' ? todayStr : `${year}-12-31`;
  return {
    year,
    fromDate: `${year}-01-01`,
    toDate: `${year}-12-31`,
    asDate,
    startLabel: `01 Jan ${year}`,
    endLabel: `31 Dec ${year}`,
  };
}

function monthLabelFromPeriod(p: RawPeriodEntry, idx: number, year: number): string {
  const iso = p.from_date?.date;
  if (iso) {
    const m = parseInt(iso.slice(5, 7), 10) - 1;
    const y = iso.slice(0, 4);
    if (m >= 0 && m < 12) {
      return `${MONTH_SHORT[m]} ${y}`;
    }
  }
  return `${MONTH_SHORT[idx % 12]} ${year}`;
}

function extractMonthlySeries(
  node: RawReportNode | undefined,
  year: number,
): MonthlyPoint[] {
  if (!node) {
    return MONTH_SHORT.map((m, i) => ({
      key: `${year}-${String(i + 1).padStart(2, '0')}`,
      label: `${m} ${year}`,
      value: 0,
    }));
  }

  const direct = node.horizontal_totals ?? node.periods;
  if (direct && direct.length > 0) {
    return direct.map((p, idx) => ({
      key: `${year}-${String(idx + 1).padStart(2, '0')}`,
      label: monthLabelFromPeriod(p, idx, year),
      value: Number(p.total?.amount ?? 0),
    }));
  }

  // Fallback: sum leaf children's horizontal_totals
  const sums = new Array<number>(12).fill(0);
  const labels = MONTH_SHORT.map((m) => `${m} ${year}`);
  const walk = (n: RawReportNode) => {
    const arr = n.horizontal_totals ?? n.periods;
    if (n.node_type === 'ACCOUNT' && arr && arr.length > 0) {
      arr.forEach((p, idx) => {
        if (idx < sums.length) {
          sums[idx] += Number(p.total?.amount ?? 0);
          labels[idx] = monthLabelFromPeriod(p, idx, year);
        }
      });
      return;
    }
    (n.children ?? []).forEach(walk);
  };
  walk(node);

  return sums.map((value, idx) => ({
    key: `${year}-${String(idx + 1).padStart(2, '0')}`,
    label: labels[idx],
    value,
  }));
}

function findNode(nodes: RawReportNode[], id: string): RawReportNode | undefined {
  for (const n of nodes) {
    if (String(n.id) === id) {
      return n;
    }
    if (n.children?.length) {
      const found = findNode(n.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

function collectLeafAccounts(
  nodes: RawReportNode[],
  out: Array<{ name: string; amount: number }>,
) {
  for (const n of nodes) {
    if (n.node_type === 'ACCOUNT') {
      const amt = Number(n.total?.amount ?? 0);
      if (amt > 0.005 && n.name) {
        out.push({ name: n.name, amount: amt });
      }
    }
    if (n.children?.length) {
      collectLeafAccounts(n.children, out);
    }
  }
}

export function formatCurrency(
  amount: number,
  currencyCode = 'USD',
  compact = false,
): string {
  const safeAmount = Math.abs(amount) < 0.005 ? 0 : amount;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode || 'USD',
      notation: compact ? 'compact' : 'standard',
      maximumFractionDigits: compact ? 1 : 2,
      minimumFractionDigits: compact ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `$${safeAmount.toFixed(2)}`;
  }
}

export function useDashboardData(
  period: DashboardPeriodOption,
  basis: AccountingBasisOption,
) {
  const token = useAuthToken();
  const orgId = useAuthOrganizationId();
  const baseCurrency = useCurrentOrganizationBaseCurrency() || 'USD';
  const range = useMemo(() => getPeriodRange(period), [period]);
  const enabled = Boolean(token && orgId);

  const accountsQuery = useQuery({
    queryKey: ['ext-dashboard', 'accounts', orgId],
    enabled,
    queryFn: () =>
      fetchJson<{ accounts?: RawAccount[] }>('/accounts', token, orgId),
  });

  const arAgingQuery = useQuery({
    queryKey: ['ext-dashboard', 'ar-aging', orgId, range.asDate],
    enabled,
    queryFn: () =>
      fetchJson<{
        data?: {
          total?: {
            total?: RawAmountNode;
            current?: RawAmountNode;
            aging?: Array<{ total?: RawAmountNode }>;
          };
        };
      }>('/reports/receivable-aging-summary', token, orgId, {
        as_date: range.asDate,
      }),
  });

  const apAgingQuery = useQuery({
    queryKey: ['ext-dashboard', 'ap-aging', orgId, range.asDate],
    enabled,
    queryFn: () =>
      fetchJson<{
        data?: {
          total?: {
            total?: RawAmountNode;
            current?: RawAmountNode;
            aging?: Array<{ total?: RawAmountNode }>;
          };
        };
      }>('/reports/payable-aging-summary', token, orgId, {
        as_date: range.asDate,
      }),
  });

  const cashflowQuery = useQuery({
    queryKey: ['ext-dashboard', 'cashflow', orgId, range.fromDate, range.toDate],
    enabled,
    queryFn: () =>
      fetchJson<{ data?: RawReportNode[] }>(
        '/reports/cashflow-statement',
        token,
        orgId,
        {
          from_date: range.fromDate,
          to_date: range.toDate,
          display_columns_type: 'date_periods',
          display_columns_by: 'month',
        },
      ),
  });

  const pnlQuery = useQuery({
    queryKey: [
      'ext-dashboard',
      'pnl',
      orgId,
      range.fromDate,
      range.toDate,
      basis,
    ],
    enabled,
    queryFn: () =>
      fetchJson<{ data?: RawReportNode[] }>(
        '/reports/profit-loss-sheet',
        token,
        orgId,
        {
          from_date: range.fromDate,
          to_date: range.toDate,
          basis,
          display_columns_type: 'date_periods',
          display_columns_by: 'month',
        },
      ),
  });

  const balanceSheetQuery = useQuery({
    queryKey: ['ext-dashboard', 'bs', orgId, range.asDate, basis],
    enabled,
    queryFn: () =>
      fetchJson<{ data?: RawReportNode[] }>(
        '/reports/balance-sheet',
        token,
        orgId,
        {
          from_date: '2020-01-01',
          to_date: range.asDate,
          basis,
        },
      ),
  });

  const cashAccountIds = useMemo(() => {
    const list = accountsQuery.data?.accounts ?? [];
    return list
      .filter((a) => {
        const t = a.account_type || a.accountType;
        return t === 'bank' || t === 'cash';
      })
      .map((a) => String(a.id));
  }, [accountsQuery.data]);

  const cashGlQuery = useQuery({
    queryKey: [
      'ext-dashboard',
      'cash-gl',
      orgId,
      range.fromDate,
      range.toDate,
      cashAccountIds.join(','),
    ],
    enabled: enabled && cashAccountIds.length > 0,
    queryFn: () =>
      fetchJson<{
        data?: Array<{
          opening_balance?: RawAmountNode;
          closing_balance?: RawAmountNode;
          transactions?: Array<{ debit?: number; credit?: number }>;
        }>;
      }>('/reports/general-ledger', token, orgId, {
        from_date: range.fromDate,
        to_date: range.toDate,
        'accounts_ids[]': cashAccountIds,
      }),
  });

  const receivables: AgingSummary = useMemo(() => {
    const t = arAgingQuery.data?.data?.total;
    const total = Number(t?.total?.amount ?? 0);
    const current = Number(t?.current?.amount ?? 0);
    const overdue = (t?.aging ?? []).reduce(
      (sum, bucket) => sum + Number(bucket.total?.amount ?? 0),
      0,
    );
    return { total, current, overdue };
  }, [arAgingQuery.data]);

  const payables: AgingSummary = useMemo(() => {
    const t = apAgingQuery.data?.data?.total;
    const total = Number(t?.total?.amount ?? 0);
    const current = Number(t?.current?.amount ?? 0);
    const overdue = (t?.aging ?? []).reduce(
      (sum, bucket) => sum + Number(bucket.total?.amount ?? 0),
      0,
    );
    return { total, current, overdue };
  }, [apAgingQuery.data]);

  const cashFlow: CashFlowSummary = useMemo(() => {
    const cfNodes = cashflowQuery.data?.data ?? [];
    const endNode = findNode(cfNodes, 'CASH_END_PERIOD');
    const beginNode = findNode(cfNodes, 'CASH_BEGINNING_PERIOD');
    const monthly = extractMonthlySeries(endNode, range.year);

    const glAccounts = cashGlQuery.data?.data ?? [];
    let opening = Number(beginNode?.total?.amount ?? 0);
    let ending = Number(endNode?.total?.amount ?? 0);
    let incoming = 0;
    let outgoing = 0;

    if (glAccounts.length > 0) {
      opening = glAccounts.reduce(
        (s, a) => s + Number(a.opening_balance?.amount ?? 0),
        0,
      );
      ending = glAccounts.reduce(
        (s, a) => s + Number(a.closing_balance?.amount ?? 0),
        0,
      );
      for (const acct of glAccounts) {
        for (const tx of acct.transactions ?? []) {
          incoming += Number(tx.debit ?? 0);
          outgoing += Number(tx.credit ?? 0);
        }
      }
    }

    return { opening, incoming, outgoing, ending, monthly };
  }, [cashflowQuery.data, cashGlQuery.data, range.year]);

  const {
    totalIncome,
    totalExpenses,
    netIncome,
    monthlyIncomeExpense,
    topExpenses,
  } = useMemo(() => {
    const nodes = pnlQuery.data?.data ?? [];
    const incomeNode = findNode(nodes, 'INCOME');
    const otherIncomeNode = findNode(nodes, 'OTHER_INCOME');
    const cogsNode = findNode(nodes, 'COST_OF_GOODS_SOLD');
    const expensesNode = findNode(nodes, 'EXPENSES');
    const otherExpensesNode = findNode(nodes, 'OTHER_EXPENSES');

    const incSeries = extractMonthlySeries(incomeNode, range.year);
    const otherIncSeries = extractMonthlySeries(otherIncomeNode, range.year);
    const cogsSeries = extractMonthlySeries(cogsNode, range.year);
    const expSeries = extractMonthlySeries(expensesNode, range.year);
    const otherExpSeries = extractMonthlySeries(otherExpensesNode, range.year);

    const monthly: MonthlyIncomeExpensePoint[] = incSeries.map((pt, idx) => {
      const inc = pt.value + (otherIncSeries[idx]?.value ?? 0);
      const exp =
        (cogsSeries[idx]?.value ?? 0) +
        (expSeries[idx]?.value ?? 0) +
        (otherExpSeries[idx]?.value ?? 0);
      return {
        key: pt.key,
        label: pt.label,
        income: inc,
        expenses: exp,
        net: inc - exp,
      };
    });

    const tInc =
      Number(incomeNode?.total?.amount ?? 0) +
      Number(otherIncomeNode?.total?.amount ?? 0);
    const tExp =
      Number(cogsNode?.total?.amount ?? 0) +
      Number(expensesNode?.total?.amount ?? 0) +
      Number(otherExpensesNode?.total?.amount ?? 0);

    const rawExpenses: Array<{ name: string; amount: number }> = [];
    if (cogsNode) collectLeafAccounts([cogsNode], rawExpenses);
    if (expensesNode) collectLeafAccounts([expensesNode], rawExpenses);
    if (otherExpensesNode) collectLeafAccounts([otherExpensesNode], rawExpenses);

    rawExpenses.sort((a, b) => b.amount - a.amount);
    const slices: ExpenseSlice[] = [];
    const topFive = rawExpenses.slice(0, 5);
    topFive.forEach((item, idx) => {
      slices.push({
        name: item.name,
        amount: item.amount,
        color: EXPENSE_PALETTE[idx % (EXPENSE_PALETTE.length - 1)],
      });
    });
    if (rawExpenses.length > 5) {
      const othersAmt = rawExpenses
        .slice(5)
        .reduce((sum, item) => sum + item.amount, 0);
      if (othersAmt > 0.005) {
        slices.push({
          name: 'Others',
          amount: othersAmt,
          color: EXPENSE_PALETTE[EXPENSE_PALETTE.length - 1],
        });
      }
    }

    return {
      totalIncome: tInc,
      totalExpenses: tExp,
      netIncome: tInc - tExp,
      monthlyIncomeExpense: monthly,
      topExpenses: slices,
    };
  }, [pnlQuery.data, range.year]);

  const bankAndCards: BankCardAccount[] = useMemo(() => {
    const list = accountsQuery.data?.accounts ?? [];
    const defaultCashSlugs = new Set(['undeposited-funds', 'petty-cash']);
    return list
      .filter((a) => {
        if (a.active === false) return false;
        const t = a.account_type || a.accountType || '';
        const amt = Number(a.amount ?? 0);
        if (t === 'bank' || t === 'credit-card') {
          // Hide inactive/zero secondary cards unless active bank accounts
          if (t === 'credit-card' && Math.abs(amt) < 0.005) return false;
          return true;
        }
        if (t === 'cash') {
          if (defaultCashSlugs.has(a.slug ?? '') && Math.abs(amt) < 0.005) {
            return false;
          }
          return true;
        }
        return false;
      })
      .map((a) => ({
        id: a.id,
        name: a.name,
        accountType: a.account_type || a.accountType || '',
        balance: Number(a.amount ?? 0),
        currencyCode: a.currency_code || a.currencyCode || baseCurrency,
      }))
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
  }, [accountsQuery.data, baseCurrency]);

  const balanceSnapshot: BalanceSnapshot = useMemo(() => {
    const nodes = balanceSheetQuery.data?.data ?? [];
    const assetsNode = findNode(nodes, 'ASSETS');
    const liabNode = findNode(nodes, 'LIABILITIES');
    const equityNode = findNode(nodes, 'EQUITY');
    return {
      assets: Number(assetsNode?.total?.amount ?? 0),
      liabilities: Number(liabNode?.total?.amount ?? 0),
      equity: Number(equityNode?.total?.amount ?? 0),
      netIncome,
    };
  }, [balanceSheetQuery.data, netIncome]);

  const isLoading =
    accountsQuery.isLoading ||
    arAgingQuery.isLoading ||
    apAgingQuery.isLoading ||
    cashflowQuery.isLoading ||
    pnlQuery.isLoading;

  return {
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
    isLoading,
  };
}
