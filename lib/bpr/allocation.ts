import { bprStatuses } from "@/configs/staticRecords/bprStatuses";

// Which batches hold material, shared by every inventory calculation.

// Confirmed batches whose materials haven't been consumed yet.
export const allocatedBprStatusIds: string[] = [
  bprStatuses.queued,
  bprStatuses.stagingMaterials,
  bprStatuses.compounding,
  bprStatuses.completed,
  bprStatuses.awaitingMaterials,
  bprStatuses.knownMaterialArrival,
];

// Batches still being planned.
export const softAllocatedBprStatusIds: string[] = [
  bprStatuses.draft,
  bprStatuses.allocatingMaterials,
  bprStatuses.verifyingBomFulfillment,
];

// Consumption failed, so the material is still on the books but is physically used.
export const unrecordedConsumptionBprStatusIds: string[] = [bprStatuses.consumptionError];

const planningStatusIds: string[] = [
  ...softAllocatedBprStatusIds,
  bprStatuses.awaitingMaterials,
  bprStatuses.knownMaterialArrival,
];

const productionStatusIds: string[] = [
  bprStatuses.queued,
  bprStatuses.stagingMaterials,
  bprStatuses.compounding,
  bprStatuses.completed,
];

export const entersProduction = (fromStatusId: string, toStatusId: string) =>
  planningStatusIds.includes(fromStatusId) && productionStatusIds.includes(toStatusId);
