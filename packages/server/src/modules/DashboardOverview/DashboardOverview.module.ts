import { Module } from '@nestjs/common';
import { TenancyModule } from '@/modules/Tenancy/Tenancy.module';
import { AccountsModule } from '@/modules/Accounts/Accounts.module';
import { ARAgingSummaryModule } from '@/modules/FinancialStatements/modules/ARAgingSummary/ARAgingSummary.module';
import { APAgingSummaryModule } from '@/modules/FinancialStatements/modules/APAgingSummary/APAgingSummary.module';
import { CashflowStatementModule } from '@/modules/FinancialStatements/modules/CashFlowStatement/CashflowStatement.module';
import { ProfitLossSheetModule } from '@/modules/FinancialStatements/modules/ProfitLossSheet/ProfitLossSheet.module';
import { BalanceSheetModule } from '@/modules/FinancialStatements/modules/BalanceSheet/BalanceSheet.module';
import { GeneralLedgerModule } from '@/modules/FinancialStatements/modules/GeneralLedger/GeneralLedger.module';
import { DashboardOverviewController } from './DashboardOverview.controller';
import { DashboardOverviewService } from './DashboardOverview.service';

@Module({
  imports: [
    TenancyModule,
    AccountsModule,
    ARAgingSummaryModule,
    APAgingSummaryModule,
    CashflowStatementModule,
    ProfitLossSheetModule,
    BalanceSheetModule,
    GeneralLedgerModule,
  ],
  controllers: [DashboardOverviewController],
  providers: [DashboardOverviewService],
})
export class DashboardOverviewModule {}
