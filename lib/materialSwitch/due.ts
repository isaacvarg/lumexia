import { Client } from "@notionhq/client";
import prisma from "@/lib/prisma";
import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import { DueReason, isSwitchDone, switchStatuses } from "./evaluate";
import { findBlocksForNewBatch } from "./check";

const pounds = (n: number) => `${Math.round(n * 100) / 100} lb`;

type Due = { requiredQuantity: number; availableQuantity: number; reason: DueReason };

// Someone may be waiting on a blocked batch, so a slow Notion gives up quickly. The daily check retries.
const notionTimeoutMs = 8000;

// Marks a switch due and creates its Notion task once. Never throws: the block holds without Notion.
// Returns whether the task exists.
export const markSwitchDue = async (
  switchId: string,
  due: Due,
): Promise<boolean> => {
  try {
    await prisma.plannedMaterialSwitch.updateMany({
      where: { id: switchId, dueAt: null },
      data: { dueAt: new Date() },
    });

    const databaseId = process.env.NOTION_TASKS_DB_ID;
    if (!process.env.NOTION_SECRET || !databaseId) {
      console.warn("[materialSwitch] NOTION_SECRET or NOTION_TASKS_DB_ID isn't set; no Notion task created.");
      return false;
    }

    const claimed = await prisma.plannedMaterialSwitch.updateMany({
      where: { id: switchId, notifiedAt: null },
      data: { notifiedAt: new Date() },
    });
    if (claimed.count === 0) {
      const existing = await prisma.plannedMaterialSwitch.findUnique({
        where: { id: switchId },
        select: { notionPageId: true },
      });
      return !!existing?.notionPageId;
    }

    try {
      const pageId = await createNotionTask(switchId, databaseId, due);
      await prisma.plannedMaterialSwitch.update({ where: { id: switchId }, data: { notionPageId: pageId } });
      return true;
    } catch (error) {
      await prisma.plannedMaterialSwitch.update({ where: { id: switchId }, data: { notifiedAt: null } });
      throw error;
    }
  } catch (error) {
    console.error(`[materialSwitch] couldn't notify for switch ${switchId}:`, error);
    return false;
  }
};

const createNotionTask = async (
  switchId: string,
  databaseId: string,
  due: Due,
) => {
  const s = await prisma.plannedMaterialSwitch.findUniqueOrThrow({
    where: { id: switchId },
    include: {
      producesItem: true,
      fromItem: true,
      toItem: true,
      owner: { include: { userConfigs: { where: { name: "userId", configGroup: { name: "notionUser" } } } } },
    },
  });
  const ownerNotionId = s.owner.userConfigs[0]?.value;

  const paragraphs = [
    due.reason === "date"
      ? `The switch-by date for ${s.producesItem.name} has come. Batches that use ${s.fromItem.name} are blocked in Lumexia until this is done.`
      : `${s.fromItem.name} can no longer cover a batch of ${s.producesItem.name}: it needs ${pounds(due.requiredQuantity)} and ${pounds(Math.max(0, due.availableQuantity))} is free. Batches that don't fit are blocked in Lumexia until this is done.`,
    `Create and activate an MBPR version that uses ${s.toItem.name} (${s.toItem.referenceCode}) at ${s.concentration}% instead of ${s.fromItem.name} (${s.fromItem.referenceCode}).`,
    ...(s.notes ? [s.notes] : []),
  ];

  const notion = new Client({ auth: process.env.NOTION_SECRET, timeoutMs: notionTimeoutMs });
  const page = await notion.pages.create({
    parent: { type: "database_id", database_id: databaseId },
    properties: {
      Title: {
        title: [
          { text: { content: `${s.producesItem.name} | Switch MBPR from ${s.fromItem.name} to ${s.toItem.name}` } },
        ],
      },
      ...(ownerNotionId ? { "Active Person": { people: [{ object: "user" as const, id: ownerNotionId }] } } : {}),
    },
    children: paragraphs.map((content) => ({
      object: "block" as const,
      type: "paragraph" as const,
      // Notion caps a text object at 2000 characters
      paragraph: { rich_text: [{ type: "text" as const, text: { content: content.slice(0, 2000) } }] },
    })),
  });
  return page.id;
};

const getActiveVersions = (producesItemId: string) =>
  prisma.masterBatchProductionRecord.findMany({
    where: { producesItemId, recordStatusId: recordStatuses.active },
    select: {
      id: true,
      BillOfMaterial: {
        where: { recordStatusId: { not: recordStatuses.archived } },
        select: { itemId: true },
      },
      BatchSize: { where: { recordStatusId: recordStatuses.active }, select: { quantity: true } },
    },
  });

// Closes the product's open switches whose new version is active.
export const closeDoneSwitches = async (producesItemId: string) => {
  const [switches, versions] = await Promise.all([
    prisma.plannedMaterialSwitch.findMany({ where: { producesItemId, status: switchStatuses.open } }),
    getActiveVersions(producesItemId),
  ]);
  const done = switches.filter((s) => isSwitchDone(s, versions.map((v) => v.BillOfMaterial)));
  if (done.length === 0) return;

  await prisma.plannedMaterialSwitch.updateMany({
    where: { id: { in: done.map((s) => s.id) }, status: switchStatuses.open },
    data: { status: switchStatuses.completed, closedAt: new Date() },
  });
};

// What the next batch at an active size would run into, per open switch.
export const findDueForProduct = async (producesItemId: string) => {
  const versions = await getActiveVersions(producesItemId);
  const found = new Map<string, Awaited<ReturnType<typeof findBlocksForNewBatch>>[number]>();
  for (const version of versions) {
    for (const size of version.BatchSize) {
      for (const block of await findBlocksForNewBatch(prisma, version.id, size.quantity)) {
        found.set(block.switchId, block);
      }
    }
  }
  return found;
};
