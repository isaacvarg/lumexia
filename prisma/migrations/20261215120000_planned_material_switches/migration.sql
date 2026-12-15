-- CreateTable
CREATE TABLE "planned_material_switches" (
    "id" TEXT NOT NULL,
    "produces_item_id" TEXT NOT NULL,
    "from_item_id" TEXT NOT NULL,
    "to_item_id" TEXT NOT NULL,
    "concentration" DOUBLE PRECISION NOT NULL,
    "owner_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "notes" TEXT,
    "switch_by" TIMESTAMP(3),
    "due_at" TIMESTAMP(3),
    "notified_at" TIMESTAMP(3),
    "notion_page_id" TEXT,
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "planned_material_switches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planned_material_switch_overrides" (
    "id" TEXT NOT NULL,
    "switch_id" TEXT NOT NULL,
    "bpr_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "planned_material_switch_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "planned_material_switches_produces_item_id_status_idx" ON "planned_material_switches"("produces_item_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "planned_material_switch_overrides_switch_id_bpr_id_key" ON "planned_material_switch_overrides"("switch_id", "bpr_id");

-- AddForeignKey
ALTER TABLE "planned_material_switches" ADD CONSTRAINT "planned_material_switches_produces_item_id_fkey" FOREIGN KEY ("produces_item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_material_switches" ADD CONSTRAINT "planned_material_switches_from_item_id_fkey" FOREIGN KEY ("from_item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_material_switches" ADD CONSTRAINT "planned_material_switches_to_item_id_fkey" FOREIGN KEY ("to_item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_material_switches" ADD CONSTRAINT "planned_material_switches_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_material_switches" ADD CONSTRAINT "planned_material_switches_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_material_switch_overrides" ADD CONSTRAINT "planned_material_switch_overrides_switch_id_fkey" FOREIGN KEY ("switch_id") REFERENCES "planned_material_switches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_material_switch_overrides" ADD CONSTRAINT "planned_material_switch_overrides_bpr_id_fkey" FOREIGN KEY ("bpr_id") REFERENCES "batch_production_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_material_switch_overrides" ADD CONSTRAINT "planned_material_switch_overrides_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One open switch per product and old material
CREATE UNIQUE INDEX "planned_material_switches_open_key" ON "planned_material_switches"("produces_item_id", "from_item_id") WHERE "status" = 'open';
