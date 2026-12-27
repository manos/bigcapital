import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const hasIsInclusiveTax = await knex.schema.hasColumn(
    'sales_estimates',
    'is_inclusive_tax',
  );
  const hasTaxAmountWithheld = await knex.schema.hasColumn(
    'sales_estimates',
    'tax_amount_withheld',
  );

  if (!hasIsInclusiveTax || !hasTaxAmountWithheld) {
    await knex.schema.alterTable('sales_estimates', (table) => {
      if (!hasIsInclusiveTax) {
        table.boolean('is_inclusive_tax').defaultTo(false);
      }
      if (!hasTaxAmountWithheld) {
        table.decimal('tax_amount_withheld', 13, 2).defaultTo(0);
      }
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasIsInclusiveTax = await knex.schema.hasColumn(
    'sales_estimates',
    'is_inclusive_tax',
  );
  const hasTaxAmountWithheld = await knex.schema.hasColumn(
    'sales_estimates',
    'tax_amount_withheld',
  );

  if (hasIsInclusiveTax || hasTaxAmountWithheld) {
    await knex.schema.alterTable('sales_estimates', (table) => {
      if (hasIsInclusiveTax) {
        table.dropColumn('is_inclusive_tax');
      }
      if (hasTaxAmountWithheld) {
        table.dropColumn('tax_amount_withheld');
      }
    });
  }
}
