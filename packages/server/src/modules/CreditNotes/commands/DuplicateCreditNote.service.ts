import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateCreditNoteService } from './CreateCreditNote.service';
import { transformCreditNoteToDuplicateDTO } from './DuplicateCreditNote.utils';
import { CreditNote } from '../models/CreditNote';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SettingsStore } from '@/modules/Settings/SettingsStore';
import { SETTINGS_PROVIDER } from '@/modules/Settings/Settings.types';
import { resolveDuplicateNumberFromSettings } from '@/utils/duplicate-transaction';

const CREDIT_NOTE_SETTINGS_GROUP = 'credit_note';

@Injectable()
export class DuplicateCreditNote {
  constructor(
    private readonly createCreditNoteService: CreateCreditNoteService,

    @Inject(SETTINGS_PROVIDER)
    private readonly settingsStore: () => Promise<SettingsStore>,

    @Inject(CreditNote.name)
    private readonly creditNoteModel: TenantModelProxy<typeof CreditNote>,
  ) {}

  public async duplicateCreditNote(creditNoteId: number): Promise<CreditNote> {
    const creditNote = await this.creditNoteModel()
      .query()
      .findById(creditNoteId)
      .withGraphFetched('[entries]');

    if (!creditNote) {
      throw new NotFoundException('Credit note not found.');
    }

    const { resolvedNumber: creditNoteNumber } =
      await resolveDuplicateNumberFromSettings(
        this.settingsStore,
        CREDIT_NOTE_SETTINGS_GROUP,
        creditNote.creditNoteNumber,
        (candidate) => this.isCreditNoteNumberTaken(candidate),
      );

    const creditNoteDTO = transformCreditNoteToDuplicateDTO(creditNote, {
      creditNoteNumber,
    });

    return this.createCreditNoteService.creditCreditNote(creditNoteDTO);
  }

  private async isCreditNoteNumberTaken(
    creditNoteNumber: string,
  ): Promise<boolean> {
    const existing = await this.creditNoteModel()
      .query()
      .findOne('credit_note_number', creditNoteNumber);

    return Boolean(existing);
  }
}
