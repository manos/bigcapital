import {
  Button,
  Classes,
  NavbarGroup,
  Intent,
  NavbarDivider,
} from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import React from 'react';
import { useHistory } from 'react-router-dom';
import { useManualJournalDrawerContext } from './ManualJournalDrawerProvider';
import {
  Icon,
  DrawerActionsBar,
  Can,
  FormattedMessage as T,
} from '@/components';
import { ManualJournalAction, AbilitySubject } from '@/constants/abilityOption';
import { DRAWERS } from '@/constants/drawers';
import {
  withAlertActions,
  WithAlertActionsProps,
} from '@/containers/Alert/withAlertActions';
import {
  withDrawerActions,
  WithDrawerActionsProps,
} from '@/containers/Drawer/withDrawerActions';
import { useDuplicateJournalAction } from '@/hooks/utils';

interface ManualJournalDrawerActionBarInnerProps
  extends WithAlertActionsProps,
    WithDrawerActionsProps {}

/**
 * Manual journal action bar.
 */
function ManualJournalDrawerActionBarInner({
  // #withAlertsDialog
  openAlert,

  // #withDrawerActions
  closeDrawer,
}: ManualJournalDrawerActionBarInnerProps) {
  const history = useHistory();
  const { manualJournalId } = useManualJournalDrawerContext();

  const { duplicateJournal, isDuplicating } = useDuplicateJournalAction();

  // Handle edit manual journal action.
  const handleEditManualJournal = () => {
    history.push(`/manual-journals/${manualJournalId}/edit`);
    closeDrawer(DRAWERS.JOURNAL_DETAILS);
  };

  // Handle duplicate manual journal action.
  const handleDuplicateManualJournal = () => {
    if (!manualJournalId) return;
    duplicateJournal(manualJournalId, () =>
      closeDrawer(DRAWERS.JOURNAL_DETAILS),
    );
  };

  // Handle manual journal delete action.
  const handleDeleteManualJournal = () => {
    openAlert('journal-delete', { manualJournalId });
  };

  return (
    <DrawerActionsBar>
      <NavbarGroup>
        <Can I={ManualJournalAction.Edit} a={AbilitySubject.ManualJournal}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="pen-18" />}
            text={<T id={'edit_journal'} />}
            onClick={handleEditManualJournal}
          />
        </Can>
        <Can I={ManualJournalAction.Create} a={AbilitySubject.ManualJournal}>
          <NavbarDivider />
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="content-copy" iconSize={16} />}
            text={<T id={'duplicate'} />}
            onClick={handleDuplicateManualJournal}
            disabled={isDuplicating}
          />
        </Can>
        <Can I={ManualJournalAction.Delete} a={AbilitySubject.ManualJournal}>
          <NavbarDivider />
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="trash-16" iconSize={16} />}
            text={<T id={'delete'} />}
            intent={Intent.DANGER}
            onClick={handleDeleteManualJournal}
          />
        </Can>
      </NavbarGroup>
    </DrawerActionsBar>
  );
}

export const ManualJournalDrawerActionBar = FF.pipe(
  ManualJournalDrawerActionBarInner,
  withDrawerActions,
  withAlertActions,
);
