import { Module } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ClsService } from 'nestjs-cls';
import {
  STORAGE_PROVIDER,
  StorageModule,
  type StorageProvider,
} from '../Storage/Storage.module';
import { DeleteAttachment } from './DeleteAttachment';
import { GetAttachment } from './GetAttachment';
import { GetAttachmentLinks } from './GetAttachmentLinks';
import { GetAttachmentPresignedUrl } from './GetAttachmentPresignedUrl';
import { LinkAttachment } from './LinkAttachment';
import { UnlinkAttachment } from './UnlinkAttachment';
import { ValidateAttachments } from './ValidateAttachments';
import { AttachmentsOnBillPayments } from './events/AttachmentsOnPaymentsMade';
import { AttachmentsOnBills } from './events/AttachmentsOnBills';
import { AttachmentsOnCreditNote } from './events/AttachmentsOnCreditNote';
import { AttachmentsOnExpenses } from './events/AttachmentsOnExpenses';
import { AttachmentsOnPaymentsReceived } from './events/AttachmentsOnPaymentsReceived';
import { AttachmentsOnManualJournals } from './events/AttachmentsOnManualJournals';
import { AttachmentsOnVendorCredits } from './events/AttachmentsOnVendorCredits';
import { AttachmentsOnSaleInvoiceCreated } from './events/AttachmentsOnSaleInvoice';
import { AttachmentsOnSaleReceipt } from './events/AttachmentsOnSaleReceipts';
import { AttachmentsOnSaleEstimates } from './events/AttachmentsOnSaleEstimates';
import { AttachmentsController } from './Attachments.controller';
import { RegisterTenancyModel } from '../Tenancy/TenancyModels/Tenancy.module';
import { DocumentModel } from './models/Document.model';
import { DocumentLinkModel } from './models/DocumentLink.model';
import { AttachmentsApplication } from './AttachmentsApplication';
import { UploadDocument } from './UploadDocument';
import { MULTER_MODULE_OPTIONS } from '@/common/constants/files.constants';

const models = [
  RegisterTenancyModel(DocumentModel),
  RegisterTenancyModel(DocumentLinkModel),
];

@Module({
  imports: [StorageModule, ...models],
  exports: [...models, GetAttachmentPresignedUrl],
  controllers: [AttachmentsController],
  providers: [
    DeleteAttachment,
    GetAttachment,
    GetAttachmentLinks,
    GetAttachmentPresignedUrl,
    LinkAttachment,
    UnlinkAttachment,
    ValidateAttachments,
    AttachmentsOnBillPayments,
    AttachmentsOnBills,
    AttachmentsOnCreditNote,
    AttachmentsOnExpenses,
    AttachmentsOnPaymentsReceived,
    AttachmentsOnManualJournals,
    AttachmentsOnVendorCredits,
    AttachmentsOnSaleInvoiceCreated,
    AttachmentsOnSaleReceipt,
    AttachmentsOnSaleEstimates,
    AttachmentsApplication,
    UploadDocument,
    {
      provide: MULTER_MODULE_OPTIONS,
      inject: [STORAGE_PROVIDER, ClsService],
      useFactory: (storageProvider: StorageProvider, cls: ClsService) => ({
        storage: storageProvider.createMulterStorage({
          key: function (_req, _file, cb) {
            const organizationId = cls.get<string>('organizationId');
            if (!organizationId) {
              return cb(
                new Error('Tenant context required for upload.'),
                undefined,
              );
            }
            cb(null, `${organizationId}/${randomUUID()}`);
          },
        }),
      }),
    },
  ],
})
export class AttachmentsModule {}
