import { Button, Checkbox } from '@blueprintjs/core';
import classNames from 'classnames';
import { FieldArray, useFormikContext } from 'formik';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './SplitEntriesSection.module.scss';
import type { AccountsList } from '@bigcapital/sdk-ts';
import {
  FAccountsSuggestField,
  FInputGroup,
  FMoneyInputGroup,
  Icon,
} from '@/components';
import { formattedAmount } from '@/utils';

export interface SplitEntryFormItem {
  creditAccountId: string | number;
  amount: string | number;
  description: string;
}

export interface SplitCashflowFormValues {
  amount: string | number;
  creditAccountId: string | number;
  isSplit?: boolean;
  entries?: SplitEntryFormItem[];
}

export const createEmptySplitEntry = (): SplitEntryFormItem => ({
  creditAccountId: '',
  amount: '',
  description: '',
});

export const isSplitRowBlank = (entry?: Partial<SplitEntryFormItem>): boolean =>
  (entry?.creditAccountId === '' || entry?.creditAccountId == null) &&
  (entry?.amount === '' || entry?.amount == null) &&
  !String(entry?.description ?? '').trim();

const hasPositiveTwoDecimalAmount = (value: unknown): boolean => {
  const num = Number(value);
  return (
    value !== '' &&
    value != null &&
    Number.isFinite(num) &&
    num > 0 &&
    Number(num.toFixed(2)) === num
  );
};

export const isSplitRowPartial = (
  entry?: Partial<SplitEntryFormItem>,
): boolean => {
  if (!entry || isSplitRowBlank(entry)) {
    return false;
  }
  return !entry.creditAccountId || !hasPositiveTwoDecimalAmount(entry.amount);
};

/**
 * Checks whether a split-enabled cashflow form has partially filled lines,
 * fewer than 2 valid lines, or a non-zero remaining amount to the cent.
 */
export function isSplitCashflowInvalid(
  values: Partial<SplitCashflowFormValues>,
): boolean {
  if (!values.isSplit) {
    return false;
  }
  const entries = values.entries ?? [];
  const nonBlankLines = entries.filter((entry) => !isSplitRowBlank(entry));

  if (nonBlankLines.some((entry) => isSplitRowPartial(entry))) {
    return true;
  }
  if (nonBlankLines.length < 2) {
    return true;
  }
  if (!hasPositiveTwoDecimalAmount(values.amount)) {
    return true;
  }
  const transactionAmountCents = Math.round(Number(values.amount) * 100);
  const linesTotalCents = nonBlankLines.reduce(
    (sum, entry) => sum + Math.round(Number(entry.amount) * 100),
    0,
  );
  return linesTotalCents !== transactionAmountCents;
}

interface SplitEntriesSectionProps {
  accounts: AccountsList;
  filterByTypes: string[];
  currencyCode?: string;
}

/**
 * Renders the "Split across several accounts" toggle, multi-line grid, and
 * live balance summary for Money In and Money Out forms.
 */
export function SplitEntriesSection({
  accounts,
  filterByTypes,
  currencyCode,
}: SplitEntriesSectionProps) {
  const { values, setFieldValue } = useFormikContext<SplitCashflowFormValues>();

  const isSplit = Boolean(values.isSplit);
  const entries = values.entries ?? [];

  const handleToggleSplit = (event: React.ChangeEvent<HTMLInputElement>) => {
    const checked = event.currentTarget.checked;
    setFieldValue('isSplit', checked);

    if (checked && entries.length < 2) {
      const firstLine: SplitEntryFormItem = {
        creditAccountId: values.creditAccountId || '',
        amount: values.amount || '',
        description: '',
      };
      setFieldValue('entries', [firstLine, createEmptySplitEntry()]);
    } else if (
      !checked &&
      !values.creditAccountId &&
      entries[0]?.creditAccountId
    ) {
      setFieldValue('creditAccountId', entries[0].creditAccountId);
    }
  };

  const transactionAmount = Number(values.amount) || 0;
  const nonBlankLines = entries.filter((entry) => !isSplitRowBlank(entry));
  const linesTotal = nonBlankLines.reduce(
    (sum, entry) => sum + (Number(entry.amount) || 0),
    0,
  );
  const transactionAmountCents = Math.round(transactionAmount * 100);
  const linesTotalCents = nonBlankLines.reduce(
    (sum, entry) => sum + Math.round((Number(entry.amount) || 0) * 100),
    0,
  );
  const remainingCents = transactionAmountCents - linesTotalCents;
  const remaining = remainingCents / 100;
  const hasPartialLine = nonBlankLines.some((entry) =>
    isSplitRowPartial(entry),
  );
  const validLinesCount = nonBlankLines.filter(
    (entry) => !isSplitRowPartial(entry),
  ).length;

  return (
    <div className={styles.splitSection}>
      <Checkbox
        className={styles.splitToggle}
        label={intl.get('cash_flow_transaction.split_across_accounts')}
        checked={isSplit}
        onChange={handleToggleSplit}
      />

      {isSplit && (
        <div className={styles.linesContainer}>
          <div className={styles.linesHeader}>
            <span>{intl.get('account')}</span>
            <span>{intl.get('amount')}</span>
            <span>{intl.get('description')}</span>
            <span />
          </div>

          <FieldArray
            name="entries"
            render={({ push, remove }) => (
              <>
                {entries.map((_, index) => (
                  <div className={styles.lineRow} key={index}>
                    <FAccountsSuggestField
                      name={`entries.${index}.creditAccountId`}
                      items={accounts}
                      filterByTypes={filterByTypes}
                    />
                    <FMoneyInputGroup
                      name={`entries.${index}.amount`}
                      minimal={true}
                    />
                    <FInputGroup
                      name={`entries.${index}.description`}
                      placeholder={intl.get('description')}
                    />
                    <Button
                      minimal={true}
                      icon={<Icon icon="trash-16" iconSize={16} />}
                      disabled={entries.length <= 2}
                      onClick={() => remove(index)}
                      aria-label={intl.get('remove_the_line')}
                    />
                  </div>
                ))}

                <div className={styles.linesFooter}>
                  <Button
                    minimal={true}
                    icon={<Icon icon="plus" />}
                    text={intl.get('cash_flow_transaction.add_line')}
                    onClick={() => push(createEmptySplitEntry())}
                  />

                  <div className={styles.summaryBar}>
                    <span className={styles.summaryItem}>
                      <span className={styles.summaryLabel}>
                        {intl.get('cash_flow_transaction.split_lines_total')}:
                      </span>
                      <span className={styles.summaryValue}>
                        {formattedAmount(linesTotal, currencyCode)}
                      </span>
                    </span>
                    <span className={styles.summaryItem}>
                      <span className={styles.summaryLabel}>
                        {intl.get(
                          'cash_flow_transaction.split_transaction_amount',
                        )}
                        :
                      </span>
                      <span className={styles.summaryValue}>
                        {formattedAmount(transactionAmount, currencyCode)}
                      </span>
                    </span>
                    <span className={styles.summaryItem}>
                      <span className={styles.summaryLabel}>
                        {intl.get('cash_flow_transaction.split_remaining')}:
                      </span>
                      <span
                        className={classNames(
                          styles.summaryValue,
                          remainingCents === 0
                            ? styles.summaryBalanced
                            : styles.summaryMismatch,
                        )}
                      >
                        {formattedAmount(remaining, currencyCode)}
                      </span>
                    </span>
                  </div>
                </div>
              </>
            )}
          />

          {hasPartialLine ? (
            <div className={styles.validationError}>
              {intl.get('cash_flow_transaction.split_partial_line_error')}
            </div>
          ) : validLinesCount < 2 ? (
            <div className={styles.validationError}>
              {intl.get('cash_flow_transaction.split_min_lines_error')}
            </div>
          ) : remainingCents !== 0 ? (
            <div className={styles.validationError}>
              {intl.get('cash_flow_transaction.split_remaining_error')}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
