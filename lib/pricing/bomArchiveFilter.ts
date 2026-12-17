import { Prisma } from "@prisma/client";
import { recordStatuses } from "@/configs/staticRecords/recordStatuses";

// Older examinations also saved BOM lines that had been deleted from the MBPR. Hide those, but keep any
// deleted line that had a cost, because it is part of that examination's totals.
export const visibleBomArchives: Prisma.BomPricingDataArchiveWhereInput = {
  NOT: {
    overallItemCostPerLb: 0,
    bom: { recordStatusId: recordStatuses.archived },
  },
};
