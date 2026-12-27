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

/**
 * Checks whether a split-enabled cashflow form has fewer than 2 valid lines
 * or a non-zero remaining amount to the cent.
 */
export function isSplitCashflowInvalid(
  values: Partial<SplitCashflowFormValues>,
): boolean {
  if (!values.isSplit) {
    return false;
  }
  const entries = values.entries ?? [];
  const validLines = entries.filter(
    (entry) => Boolean(entry.creditAccountId) && Number(entry.amount) > 0,
  );
  if (validLines.length < 2) {
    return true;
  }
  const transactionAmountCents = Math.round((Number(values.amount) || 0) * 100);
  if (transactionAmountCents <= 0) {
    return true;
  }
  const linesTotalCents = Math.round(
    entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0) * 100,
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
  const linesTotal = entries.reduce(
    (sum, entry) => sum + (Number(entry.amount) || 0),
    0,
  );
  const transactionAmountCents = Math.round(transactionAmount * 100);
  const linesTotalCents = Math.round(linesTotal * 100);
  const remainingCents = transactionAmountCents - linesTotalCents;
  const remaining = remainingCents / 100;
  const validLinesCount = entries.filter(
    (entry) => Boolean(entry.creditAccountId) && Number(entry.amount) > 0,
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

          {validLinesCount < 2 ? (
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
