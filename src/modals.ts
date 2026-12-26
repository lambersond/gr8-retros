import { preloadable } from './utils/preloadable'

// Each from its own folder, so that opening one doesn't fetch the others.
export const MODALS = {
  ConfirmModal: preloadable(() =>
    import('./components/modals/confirm-modal').then(
      modal => modal.ConfirmModal,
    ),
  ),
  GoodRetroModal: preloadable(() =>
    import('./components/modals/good-retro-modal').then(
      modal => modal.GoodRetroModal,
    ),
  ),
  CreateBoardModal: preloadable(() =>
    import('./components/modals/create-board-modal').then(
      modal => modal.CreateBoardModal,
    ),
  ),
  CreateCardGroupModal: preloadable(() =>
    import('./components/modals/create-card-group-modal').then(
      modal => modal.CreateCardGroupModal,
    ),
  ),
  GroupUpvoteModal: preloadable(() =>
    import('./components/modals/group-upvote-modal').then(
      modal => modal.GroupUpvoteModal,
    ),
  ),
  DiceColorPickerModal: preloadable(() =>
    import('./components/modals/dice-color-picker-modal').then(
      modal => modal.DiceColorPickerModal,
    ),
  ),
  CustomizeBoardColumnsModal: preloadable(() =>
    import('./components/modals/customize-board-columns-modal').then(
      modal => modal.CustomizeBoardColumnsModal,
    ),
  ),
  ChooseFacilitatorModal: preloadable(() =>
    import('./components/modals/choose-facilitator-modal').then(
      modal => modal.ChooseFacilitatorModal,
    ),
  ),
  EditCardGroupModal: preloadable(() =>
    import('./components/modals/edit-card-group-modal').then(
      modal => modal.EditCardGroupModal,
    ),
  ),
  ManageUsersModal: preloadable(() =>
    import('./components/modals/manage-users-modal').then(
      modal => modal.ManageUsersModal,
    ),
  ),
  UpsertContentModal: preloadable(() =>
    import('./components/modals/upsert-content-modal').then(
      modal => modal.UpsertContentModal,
    ),
  ),
  UpsertActionItemModal: preloadable(() =>
    import('./components/modals/upsert-action-item-modal').then(
      modal => modal.UpsertActionItemModal,
    ),
  ),
  PDFPreviewerModal: preloadable(() =>
    import('./components/modals/pdf-previewer-modal').then(
      modal => modal.PDFPreviewerModal,
    ),
  ),
  ShareBoardModal: preloadable(() =>
    import('./components/modals/share-board-modal').then(
      modal => modal.ShareBoardModal,
    ),
  ),
  SignInModal: preloadable(() =>
    import('./components/modals/sign-in-modal').then(
      modal => modal.SignInModal,
    ),
  ),
  TransferBoardModal: preloadable(() =>
    import('./components/modals/transfer-board-modal').then(
      modal => modal.TransferBoardModal,
    ),
  ),
  StartGuidedVoteModal: preloadable(() =>
    import('./components/modals/start-guided-vote-modal').then(
      modal => modal.StartGuidedVoteModal,
    ),
  ),
}
