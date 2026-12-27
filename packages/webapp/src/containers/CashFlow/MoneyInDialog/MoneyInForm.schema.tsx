import intl from 'react-intl-universal';
import * as Yup from 'yup';
import { DATATYPES_LENGTH } from '@/constants/dataTypes';

const Schema = Yup.object().shape({
  date: Yup.date().required().label(intl.get('date')),
  amount: Yup.number().required().label(intl.get('amount')),
  transactionNumber: Yup.string(),
  transactionType: Yup.string().required(),
  referenceNo: Yup.string(),
  creditAccountId: Yup.number().when('isSplit', {
    is: true,
    then: Yup.number().notRequired(),
    otherwise: Yup.number().required(),
  }),
  isSplit: Yup.boolean(),
  entries: Yup.array().when('isSplit', {
    is: true,
    then: Yup.array()
      .of(
        Yup.object().shape({
          creditAccountId: Yup.number().required(),
          amount: Yup.number().moreThan(0).required(),
          description: Yup.string().nullable(),
        }),
      )
      .min(2)
      .required(),
    otherwise: Yup.array().notRequired(),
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
