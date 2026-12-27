import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateManualJournalService } from './CreateManualJournal.service';
import { transformManualJournalToDuplicateDTO } from './DuplicateManualJournal.utils';
import { ManualJournal } from '../models/ManualJournal';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SettingsStore } from '@/modules/Settings/SettingsStore';
import { SETTINGS_PROVIDER } from '@/modules/Settings/Settings.types';
import { resolveDuplicateNumberFromSettings } from '@/utils/duplicate-transaction';

const MANUAL_JOURNALS_SETTINGS_GROUP = 'manual_journals';

@Injectable()
export class DuplicateManualJournal {
  constructor(
    private readonly createManualJournalService: CreateManualJournalService,

    @Inject(SETTINGS_PROVIDER)
    private readonly settingsStore: () => Promise<SettingsStore>,

    @Inject(ManualJournal.name)
    private readonly manualJournalModel: TenantModelProxy<typeof ManualJournal>,
  ) {}

  public async duplicateManualJournal(
    manualJournalId: number,
  ): Promise<ManualJournal> {
    const manualJournal = await this.manualJournalModel()
      .query()
      .findById(manualJournalId)
      .withGraphFetched('[entries.trackingCategories]');

    if (!manualJournal) {
      throw new NotFoundException('Manual journal not found.');
    }

    const { resolvedNumber: journalNumber } =
      await resolveDuplicateNumberFromSettings(
        this.settingsStore,
        MANUAL_JOURNALS_SETTINGS_GROUP,
        manualJournal.journalNumber,
        (candidate) => this.isJournalNumberTaken(candidate),
      );

    const manualJournalDTO = transformManualJournalToDuplicateDTO(
      manualJournal,
      { journalNumber },
    );

    return this.createManualJournalService.makeJournalEntries(manualJournalDTO);
  }

  private async isJournalNumberTaken(journalNumber: string): Promise<boolean> {
    const existing = await this.manualJournalModel()
      .query()
      .findOne('journal_number', journalNumber);

    return Boolean(existing);
  }
}
