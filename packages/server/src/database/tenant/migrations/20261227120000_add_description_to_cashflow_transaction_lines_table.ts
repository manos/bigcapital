exports.up = async (knex) => {
  const hasDescription = await knex.schema.hasColumn(
    'cashflow_transaction_lines',
    'description',
  );
  if (!hasDescription) {
    return knex.schema.table('cashflow_transaction_lines', (table) => {
      table.text('description').nullable();
    });
  }
};

exports.down = async (knex) => {
  const hasDescription = await knex.schema.hasColumn(
    'cashflow_transaction_lines',
    'description',
  );
  if (hasDescription) {
    return knex.schema.table('cashflow_transaction_lines', (table) => {
      table.dropColumn('description');
    });
  }
};
