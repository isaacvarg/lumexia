import { DiscrepancyItem, getDisrepancyItem } from "@/app/inventory/audit/discrepancy/conduct/_actions/getDiscrepancyItem";
import { handleDiscrepancyAuditAdjustment } from "@/app/inventory/audit/discrepancy/conduct/_actions/handleDiscrepencyAuditAdjustment";
import { getItemIdFromLot } from "@/app/purchasing/requests/new/_functions/getItemIdFromLot";
import { create } from "zustand"
import { AuditItemNoteType, getAuditItemNoteTypes } from "@/app/inventory/audit/discrepancy/conduct/_actions/getAuditItemNoteTypes";
import { AuditItemNote, getAuditItemNotes } from "@/app/inventory/audit/discrepancy/conduct/_actions/getAuditItemNotes";
import { DiscrepancyAudit, getDiscrepancyAudit } from "@/app/inventory/audit/discrepancy/conduct/_actions/getDiscrepancyAudit";
import { AuditWorklistItem, getAuditWorklist } from "@/app/inventory/audit/discrepancy/conduct/_actions/getAuditWorklist";
import { completeAuditItem } from "@/app/inventory/audit/discrepancy/conduct/_actions/completeItemAudit";
import { createNote } from "@/app/inventory/audit/discrepancy/conduct/_actions/createNote";
import { handleZeroDepletions } from "@/app/inventory/audit/discrepancy/conduct/_actions/handleZeroDepletions";
import { discrepancyAuditItemNoteTypes } from "@/configs/staticRecords/discrepancyAuditItemNoteTypes";
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses";
import lotActions from "@/actions/inventory/lotActions";
import { getUserId } from "@/actions/users/getUserId";
import { generateLotNumber } from "@/utils/lot/generateLotNumber";
import { parseScanPayload, SCAN_TYPES } from "@/lib/scan/scanPayload";
import { getAllDiscrepancyAuditItems } from "@/app/inventory/audit/discrepancy/conduct/_actions/getAllDiscrepancyAuditItems";

export type DiscrepancyAppMode = 'view' | 'item';

export type SelectItemResult = 'opened' | 'unknownLabel' | 'notInAudit' | 'failed';

type State = {
  auditId: string | null
  audit: DiscrepancyAudit | null
  auditItems: DiscrepancyItem[]
  item: DiscrepancyItem | null
  isItemLoading: boolean
  isAdjustmentLoading: boolean
  itemLots: DiscrepancyItem['lots']
  mode: DiscrepancyAppMode
  noteTypes: AuditItemNoteType[]
  notes: AuditItemNote[]
  isCompleting: boolean

  // tablet view
  worklist: AuditWorklistItem[] | null
  scannedLotId: string | null
  countedLotIds: string[]
}

type Actions = {
  actions: {
    setSelectedItem: (id: string, fromLot?: boolean) => Promise<SelectItemResult>;
    clearSelectedItem: () => void;
    setSeletedItemFromApp: (item: DiscrepancyItem) => void;
    adjustLotQuantity: (lotId: string, newQuantity: number, currentQuantity: number) => Promise<boolean>;
    getNoteTypes: () => void;
    getNotes: () => void;
    getDiscrepancyAudit: (auditId: string) => void;
    getAuditItems: () => void;
    zeroDepletions: (lots: string[]) => void;
    setDiscrepancyAppMode: (mode: DiscrepancyAppMode) => void;
    clearAuditItems: () => void;
    clearItem: () => void;
    completeItem: () => Promise<boolean>;
    reset: () => void;

    // tablet view
    getWorklist: () => Promise<boolean>;
    markLotCounted: (lotId: string) => void;
    setScannedLot: (lotId: string) => void;
    zeroNegativeLots: () => Promise<boolean>;
    addFoundLot: (quantity: number) => Promise<boolean>;
  }
}

const emptyItemState = {
  item: null,
  itemLots: [],
  notes: [],
  scannedLotId: null,
  countedLotIds: [],
}

export const useDiscrepancySelection = create<State & Actions>((set, get) => ({
  mode: 'item' as DiscrepancyAppMode,
  auditId: null,
  audit: null,
  auditItems: [],
  item: null,
  itemLots: [],
  isItemLoading: false,
  itemQuantityTotal: 0,
  isAdjustmentLoading: false,
  noteTypes: [],
  notes: [],
  isCompleting: false,
  worklist: null,
  scannedLotId: null,
  countedLotIds: [],

  actions: {
    clearSelectedItem: () => set(() => ({ item: null })),
    setSelectedItem: async (id, fromLot = true) => {

      const { auditId } = get();
      if (!auditId) return 'failed';

      set(() => ({ isItemLoading: true }));
      try {
        let itemId = id;
        let scannedLotId: string | null = null;

        if (fromLot) {
          const scan = parseScanPayload(id);
          if (scan.type !== SCAN_TYPES.lot) return 'unknownLabel';

          scannedLotId = scan.id;
          try {
            itemId = await getItemIdFromLot(scan.id);
          } catch {
            return 'unknownLabel';
          }
        }

        const itemData = await getDisrepancyItem(itemId, auditId);
        if (!itemData) return 'notInAudit';

        // the auditor left or opened another audit while this was loading
        if (get().auditId !== auditId) return 'failed';

        set((state) => ({
          item: itemData,
          itemLots: itemData.lots,
          scannedLotId,
          countedLotIds: state.item?.id === itemData.id ? state.countedLotIds : [],
        }));
        return 'opened';
      } catch (error) {
        console.error('Failed', error);
        return 'failed';
      } finally {
        set(() => ({ isItemLoading: false }))
      };
    },

    setSeletedItemFromApp: (item) => {
      set(() => ({ item: item, itemLots: item.lots }))
    },

    setDiscrepancyAppMode: (mode) => {
      set(() => ({ mode, }))
    },

    zeroDepletions: (lots) => {

      set((state) => ({
        itemLots: state.itemLots.map((lot) =>
          lots.includes(lot.id) ? { ...lot, totalQuantityOnHand: 0 } : lot
        ),
      }));

    },

    adjustLotQuantity: async (lotId, newQuantity, currentQuantity) => {

      set(() => ({ isAdjustmentLoading: true }))
      const { item } = get()

      if (!item) throw new Error('Cannot adjust quantity: Item not found');

      try {
        await handleDiscrepancyAuditAdjustment(item.id, newQuantity, currentQuantity, lotId);
        set((state) => ({
          itemLots: state.itemLots.map((lot) =>
            lot.id === lotId ? { ...lot, totalQuantityOnHand: newQuantity } : lot
          ),
          countedLotIds: [...state.countedLotIds, lotId],
        }));
        return true;
      } catch (error) {
        console.error('Failed', error)
        return false;
      } finally {
        set(() => ({ isAdjustmentLoading: false }))
      }
    },

    getNoteTypes: async () => {
      const noteTypes = await getAuditItemNoteTypes();
      set(() => ({ noteTypes, }))
    },

    getNotes: async () => {
      const { item } = get()
      if (!item) return;

      const notes = await getAuditItemNotes(item.id);
      set(() => ({ notes, }))
    },

    getDiscrepancyAudit: async (auditId) => {
      set(() => ({ auditId }))
      const audit = await getDiscrepancyAudit(auditId);
      if (get().auditId !== auditId) return;
      set(() => ({ audit, }))
    },

    getAuditItems: async () => {
      const { audit } = get()

      if (!audit) return;

      const auditItems = await getAllDiscrepancyAuditItems(audit.id);

      set(() => ({ auditItems, }))
    },

    clearAuditItems: () => {
      set(() => ({ auditItems: [] }))
    },
    clearItem: () => {
      set(() => (emptyItemState))
    },

    // marks the open item audited, then returns to the scan prompt
    completeItem: async () => {
      const { item, isCompleting } = get();
      if (!item || isCompleting) return false;

      set(() => ({ isCompleting: true }));
      try {
        await completeAuditItem(item.id);
        set((state) => ({
          ...emptyItemState,
          mode: 'item',
          worklist: state.worklist?.map((row) =>
            row.id === item.id ? { ...row, statusId: discrepancyAuditItemStatuses.audited } : row
          ) ?? null,
        }));
        return true;
      } catch (error) {
        console.error('Failed', error);
        return false;
      } finally {
        set(() => ({ isCompleting: false }));
      }
    },

    reset: () => {
      set(() => ({
        ...emptyItemState,
        auditId: null,
        audit: null,
        auditItems: [],
        worklist: null,
        mode: 'item',
      }))
    },

    getWorklist: async () => {
      const { auditId } = get();
      if (!auditId) return false;

      try {
        const worklist = await getAuditWorklist(auditId);
        if (get().auditId === auditId) set(() => ({ worklist }));
        return true;
      } catch (error) {
        console.error('Failed', error);
        return false;
      }
    },

    markLotCounted: (lotId) => {
      set((state) => ({ countedLotIds: [...state.countedLotIds, lotId] }))
    },

    setScannedLot: (lotId) => {
      set(() => ({ scannedLotId: lotId }))
    },

    zeroNegativeLots: async () => {
      const { item, itemLots, isAdjustmentLoading, actions } = get();
      if (!item || isAdjustmentLoading) return false;

      const lots = itemLots
        .filter((lot) => lot.totalQuantityOnHand < 0)
        .map(({ id, totalQuantityOnHand }) => ({ id, totalQuantityOnHand }));

      set(() => ({ isAdjustmentLoading: true }));
      try {
        await handleZeroDepletions(lots, item.id);
        actions.zeroDepletions(lots.map((lot) => lot.id));
        return true;
      } catch (error) {
        console.error('Failed', error);
        return false;
      } finally {
        set(() => ({ isAdjustmentLoading: false }));
      }
    },

    // a lot on the shelf that has no record: created with the counted quantity
    addFoundLot: async (quantity) => {
      const { item, isAdjustmentLoading, actions } = get();
      if (!item || isAdjustmentLoading) return false;

      set(() => ({ isAdjustmentLoading: true }));
      try {
        const userId = await getUserId();
        const lotNumber = generateLotNumber(item.item.referenceCode, new Date());
        const lot = await lotActions.createNew({
          itemId: item.item.id,
          lotNumber,
          initialQuantity: quantity,
          uomId: item.item.inventoryUomId,
        });

        await createNote({
          auditItemId: item.id,
          noteTypeId: discrepancyAuditItemNoteTypes.automated,
          userId,
          content: `Lot ${lotNumber} was generated during discrepancy audit with a count of ${quantity}.`
        });

        const result = await actions.setSelectedItem(item.item.id, false);
        if (result === 'opened') {
          actions.markLotCounted(lot.id);
          actions.setScannedLot(lot.id);
        }
        return true;
      } catch (error) {
        console.error('Failed', error);
        return false;
      } finally {
        set(() => ({ isAdjustmentLoading: false }));
      }
    },

  },
}))

export const useDiscrepancyActions = () => useDiscrepancySelection((state) => state.actions)
