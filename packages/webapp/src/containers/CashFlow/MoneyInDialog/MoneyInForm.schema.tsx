import intl from 'react-intl-universal';
import * as Yup from 'yup';
import { isSplitRowBlank } from '../SplitEntriesSection';
import { DATATYPES_LENGTH } from '@/constants/dataTypes';

const emptyToUndefined = (value: unknown, originalValue: unknown) =>
  originalValue === '' ? undefined : value;

const splitEntrySchema = Yup.object().shape({
  creditAccountId: Yup.mixed().when(['amount', 'description'], {
    is: (amount: unknown, description: unknown) =>
      (amount !== '' && amount != null) ||
      Boolean(String(description ?? '').trim()),
    then: Yup.number().transform(emptyToUndefined).required(),
    otherwise: Yup.mixed().notRequired(),
  }),
  amount: Yup.mixed().when(['creditAccountId', 'description'], {
    is: (creditAccountId: unknown, description: unknown) =>
      (creditAccountId !== '' && creditAccountId != null) ||
      Boolean(String(description ?? '').trim()),
    then: Yup.number().transform(emptyToUndefined).moreThan(0).required(),
    otherwise: Yup.mixed().notRequired(),
  }),
  description: Yup.string().nullable(),
});

const Schema = Yup.object().shape({
  date: Yup.date().required().label(intl.get('date')),
  amount: Yup.number().required().label(intl.get('amount')),
  transactionNumber: Yup.string(),
  transactionType: Yup.string().required(),
  referenceNo: Yup.string(),
  creditAccountId: Yup.mixed().when('isSplit', {
    is: true,
    then: Yup.mixed().notRequired(),
    otherwise: Yup.number().transform(emptyToUndefined).required(),
  }),
  isSplit: Yup.boolean(),
  entries: Yup.array().when('isSplit', {
    is: true,
    then: Yup.array()
      .of(splitEntrySchema)
      .test('min-two-non-empty-lines', 'At least 2 lines required', (rows) => {
        const nonEmpty = (rows ?? []).filter((row) => !isSplitRowBlank(row));
        return nonEmpty.length >= 2;
      })
      .required(),
    otherwise: Yup.mixed().notRequired(),
  }),
  cashflowAccountId: Yup.string().required(),
  branchId: Yup.string(),
  exchangeRate: Yup.number(),

  description: Yup.string()
    .min(3)
    .max(DATATYPES_LENGTH.TEXT)
    .label(intl.get('description')),
  publish: Yup.boolean(),
});

export const CreateMoneyInFormSchema = Schema;
