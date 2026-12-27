exports.up = (knex) => {
  return knex.schema.table('cashflow_transaction_lines', (table) => {
    table.text('description').nullable();
  });
};

exports.down = (knex) => {
  return knex.schema.table('cashflow_transaction_lines', (table) => {
    table.dropColumn('description');
  });
};
