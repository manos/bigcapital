import React, { useState } from 'react';
import styled from 'styled-components';
import {
  ExpenseSlice,
  MonthlyIncomeExpensePoint,
  MonthlyPoint,
  formatCurrency,
} from './useDashboardData';

function computeNiceMax(maxVal: number): number {
  if (maxVal <= 0) return 1000;
  const exp = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const frac = maxVal / exp;
  const niceFrac = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
  return niceFrac * exp;
}

function buildTicks(minVal: number, maxVal: number, count = 4): number[] {
  const top = computeNiceMax(Math.max(Math.abs(maxVal), Math.abs(minVal), 100));
  const floor = minVal < 0 ? -computeNiceMax(Math.abs(minVal)) : 0;
  const step = (top - floor) / count;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) {
    ticks.push(floor + step * i);
  }
  return ticks;
}

export function CashFlowAreaChart({
  data,
  currency,
}: {
  data: MonthlyPoint[];
  currency: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 620;
  const height = 225;
  const padL = 56;
  const padR = 18;
  const padT = 16;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const vals = data.map((d) => d.value);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(0, ...vals);
  const ticks = buildTicks(minVal, maxVal, 4);
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const ySpan = yMax - yMin || 1;

  const xFor = (i: number) =>
    padL + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const yFor = (v: number) => padT + innerH - ((v - yMin) / ySpan) * innerH;
  const zeroY = yFor(0);

  const points = data.map((d, i) => ({ x: xFor(i), y: yFor(d.value), ...d }));
  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${points[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`
      : '';

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <ChartWrap>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="100%"
        style={{ display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="bcCashflowGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((t, i) => {
          const y = yFor(t);
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.14"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#8f99a8"
              >
                {formatCurrency(t, currency, true)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#bcCashflowGrad)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2.25"
            strokeLinejoin="round"
          />
        )}

        {points.map((p, i) => {
          const isHov = hoveredIdx === i;
          const shortMonth = p.label.split(' ')[0];
          const year = p.label.split(' ')[1] ?? '';
          return (
            <g key={p.key}>
              {isHov && (
                <line
                  x1={p.x}
                  y1={padT}
                  x2={p.x}
                  y2={padT + innerH}
                  stroke="#93c5fd"
                  strokeDasharray="3 3"
                />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={isHov ? 5 : 3}
                fill={isHov ? '#1d4ed8' : '#3b82f6'}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <rect
                x={p.x - innerW / Math.max(data.length * 2, 2)}
                y={padT}
                width={innerW / Math.max(data.length, 1)}
                height={innerH + padB}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredIdx(i)}
              />
              <text
                x={p.x}
                y={height - 16}
                textAnchor="middle"
                fontSize="10.5"
                fill={isHov ? 'currentColor' : '#8f99a8'}
                fontWeight={isHov ? 600 : 400}
              >
                {shortMonth}
              </text>
              {(i === 0 || i === points.length - 1 || i % 3 === 0) && (
                <text
                  x={p.x}
                  y={height - 4}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#9ca3af"
                >
                  {year}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hovered && (
        <TooltipBar>
          <strong>{hovered.label}</strong>
          <span>Ending Cash: {formatCurrency(hovered.value, currency)}</span>
        </TooltipBar>
      )}
    </ChartWrap>
  );
}

export function IncomeExpenseBarChart({
  data,
  currency,
}: {
  data: MonthlyIncomeExpensePoint[];
  currency: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 460;
  const height = 215;
  const padL = 52;
  const padR = 12;
  const padT = 14;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(
    0,
    ...data.flatMap((d) => [Math.max(0, d.income), Math.max(0, d.expenses)]),
  );
  const ticks = buildTicks(0, maxVal, 4);
  const yMax = ticks[ticks.length - 1] || 1;

  const yFor = (v: number) => padT + innerH - (Math.max(0, v) / yMax) * innerH;
  const groupW = innerW / Math.max(data.length, 1);
  const barW = Math.min(11, Math.max(4, groupW * 0.34));

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <ChartWrap>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="100%"
        style={{ display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {ticks.map((t, i) => {
          const y = yFor(t);
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.14"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="#8f99a8"
              >
                {formatCurrency(t, currency, true)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = padL + i * groupW + groupW / 2;
          const incY = yFor(d.income);
          const incH = Math.max(0, padT + innerH - incY);
          const expY = yFor(d.expenses);
          const expH = Math.max(0, padT + innerH - expY);
          const isHov = hoveredIdx === i;
          const shortMonth = d.label.split(' ')[0];

          return (
            <g
              key={d.key}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredIdx(i)}
            >
              {isHov && (
                <rect
                  x={padL + i * groupW + 1}
                  y={padT}
                  width={groupW - 2}
                  height={innerH}
                  fill="currentColor"
                  fillOpacity="0.06"
                  rx="3"
                />
              )}
              <rect
                x={cx - barW - 1}
                y={incY}
                width={barW}
                height={incH}
                fill="#10b981"
                rx="2"
                opacity={hoveredIdx === null || isHov ? 1 : 0.6}
              />
              <rect
                x={cx + 1}
                y={expY}
                width={barW}
                height={expH}
                fill="#ef4444"
                rx="2"
                opacity={hoveredIdx === null || isHov ? 1 : 0.6}
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fill={isHov ? 'currentColor' : '#8f99a8'}
                fontWeight={isHov ? 600 : 400}
              >
                {shortMonth}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && (
        <TooltipBar>
          <strong>{hovered.label}</strong>
          <span style={{ color: '#059669' }}>
            In: {formatCurrency(hovered.income, currency)}
          </span>
          <span style={{ color: '#dc2626' }}>
            Out: {formatCurrency(hovered.expenses, currency)}
          </span>
        </TooltipBar>
      )}
    </ChartWrap>
  );
}

export function TopExpensesDonutChart({
  slices,
  total,
  currency,
}: {
  slices: ExpenseSlice[];
  total: number;
  currency: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const size = 186;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 68;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const effectiveTotal =
    total > 0 ? total : slices.reduce((s, x) => s + x.amount, 0);

  let cumulative = 0;
  const segments = slices.map((slice, idx) => {
    const pct = effectiveTotal > 0 ? slice.amount / effectiveTotal : 0;
    const dashLen = pct * circumference;
    const dashOffset = -cumulative * circumference;
    cumulative += pct;
    return {
      ...slice,
      idx,
      pct,
      dashArray: `${Math.max(0, dashLen - 1.5)} ${circumference}`,
      dashOffset,
    };
  });

  const activeSlice = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <DonutContainer>
      <div
        style={{
          position: 'relative',
          width: size,
          height: size,
          flexShrink: 0,
        }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth={strokeWidth}
          />
          <g transform={`rotate(-90 ${cx} ${cy})`}>
            {segments.map((seg) => (
              <circle
                key={seg.name}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={
                  hoveredIdx === seg.idx ? strokeWidth + 4 : strokeWidth
                }
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                style={{
                  cursor: 'pointer',
                  transition: 'stroke-width 0.15s ease',
                }}
                onMouseEnter={() => setHoveredIdx(seg.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            ))}
          </g>
        </svg>
        <DonutCenter>
          <span className="donut-label">
            {activeSlice ? activeSlice.name : 'All Expenses'}
          </span>
          <strong className="donut-amount">
            {formatCurrency(
              activeSlice ? activeSlice.amount : effectiveTotal,
              currency,
            )}
          </strong>
          {activeSlice && (
            <span className="donut-pct">
              {(activeSlice.pct * 100).toFixed(1)}%
            </span>
          )}
        </DonutCenter>
      </div>

      <DonutLegend>
        {segments.length === 0 ? (
          <EmptyLegend>No expenses recorded for this period.</EmptyLegend>
        ) : (
          segments.map((seg) => (
            <LegendRow
              key={seg.name}
              $active={hoveredIdx === seg.idx}
              onMouseEnter={() => setHoveredIdx(seg.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <LegendDot style={{ background: seg.color }} />
              <LegendName title={seg.name}>{seg.name}</LegendName>
              <LegendAmount>
                {formatCurrency(seg.amount, currency)}
              </LegendAmount>
            </LegendRow>
          ))
        )}
      </DonutLegend>
    </DonutContainer>
  );
}

const ChartWrap = styled.div`
  position: relative;
  width: 100%;
`;

const TooltipBar = styled.div`
  display: flex;
  gap: 14px;
  align-items: center;
  justify-content: flex-end;
  font-size: 12px;
  color: #374151;
  margin-top: 4px;
  min-height: 18px;

  .bp6-dark & {
    color: #dce0e5;
  }
`;

const DonutContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
`;

const DonutCenter = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
  pointer-events: none;

  .donut-label {
    font-size: 11px;
    color: #6b7280;
    max-width: 110px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    .bp6-dark & {
      color: #abb3bf;
    }
  }
  .donut-amount {
    font-size: 15px;
    color: #111827;
    margin-top: 2px;

    .bp6-dark & {
      color: #f6f7f9;
    }
  }
  .donut-pct {
    font-size: 11px;
    color: #6b7280;

    .bp6-dark & {
      color: #abb3bf;
    }
  }
`;

const DonutLegend = styled.div`
  flex: 1;
  min-width: 180px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const LegendRow = styled.div<{ $active?: boolean }>`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 4px 6px;
  border-radius: 4px;
  cursor: pointer;
  background: ${(p) => (p.$active ? '#f3f4f6' : 'transparent')};

  .bp6-dark & {
    background: ${(p) => (p.$active ? '#383e47' : 'transparent')};
  }
`;

const LegendDot = styled.span`
  width: 10px;
  height: 10px;
  border-radius: 2px;
  flex-shrink: 0;
`;

const LegendName = styled.span`
  flex: 1;
  color: #374151;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  .bp6-dark & {
    color: #dce0e5;
  }
`;

const LegendAmount = styled.span`
  font-weight: 600;
  color: #111827;
  font-variant-numeric: tabular-nums;

  .bp6-dark & {
    color: #f6f7f9;
  }
`;

const EmptyLegend = styled.div`
  font-size: 13px;
  color: #6b7280;

  .bp6-dark & {
    color: #abb3bf;
  }
`;
