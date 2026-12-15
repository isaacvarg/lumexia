import { MaterialSwitchBlock } from "./check";
import { markSwitchDue } from "./due";

export type MaterialSwitchBlocked = {
  status: "blocked";
  blocks: (MaterialSwitchBlock & { hasNotionTask: boolean })[];
  canOverride: boolean;
};

// Server actions return this instead of throwing: Next hides thrown messages in production.
export const toBlockedResult = async (
  blocks: MaterialSwitchBlock[],
  canOverride: boolean,
): Promise<MaterialSwitchBlocked> => ({
  status: "blocked",
  blocks: await Promise.all(
    blocks.map(async (block) => ({ ...block, hasNotionTask: await markSwitchDue(block.switchId, block) })),
  ),
  canOverride,
});
