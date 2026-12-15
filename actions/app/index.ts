import { getActivity } from "./activity/getActivity";
import { getConfigByGroup } from "./configs/getByGroup";
import { ensureInventoryAuditConfigs, getInventoryAuditConfig } from "./configs/getInventoryAuditConfig";
import { updateManyConfigs } from "./configs/updateMany";
import { updateCoaConfigs, updateCompanyConfigs } from "./configs/updateCompanyConfigs";
import { ensurePurchasingConfigs, getGlobalPoNotes, updateGlobalPoNotes } from "./configs/purchasingConfigs";
import { updateCompanyImage } from "./images/updateCompanyImage";
import { getCompanyPdfImages } from "./images/getCompanyPdfImages";
import { getCompanyImageUrls } from "./images/getCompanyImageUrls";
import { getNewRequests } from "./getNewRequests";
import { getAllRecordStatuses } from "./recordStatuses/getAllRecordStatuses";

export const appActions = {
  sidebar: {
    getNewRequests: getNewRequests,
  },
  recordStatuses: {
    getAll: getAllRecordStatuses,
  },
  configs: {
    getByGroup: getConfigByGroup,
    updateMany: updateManyConfigs,
    updateCompany: updateCompanyConfigs,
    updateCoa: updateCoaConfigs,
    ensureInventoryAuditConfigs,
    getInventoryAuditConfig,
    ensurePurchasing: ensurePurchasingConfigs,
    getGlobalPoNotes,
    updateGlobalPoNotes,
  },
  images: {
    updateCompany: updateCompanyImage,
    getPdfImages: getCompanyPdfImages,
    getUrls: getCompanyImageUrls,
  },
  activity: {
    getAll: getActivity,
  }
}
