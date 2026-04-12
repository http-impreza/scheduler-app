/*
  Warnings:

  - A unique constraint covering the columns `[scheduleId,roleId,shiftId,date,slotIndex]` on the table `ScheduleAssignment` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE `ScheduleAssignment` DROP FOREIGN KEY `ScheduleAssignment_scheduleId_fkey`;

-- DropIndex
DROP INDEX `ScheduleAssignment_scheduleId_roleId_shiftId_date_key` ON `ScheduleAssignment`;

-- AlterTable
ALTER TABLE `ScheduleAssignment` ADD COLUMN `slotIndex` INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX `ScheduleAssignment_scheduleId_roleId_shiftId_date_slotIndex_key` ON `ScheduleAssignment`(`scheduleId`, `roleId`, `shiftId`, `date`, `slotIndex`);

-- AddForeignKey
ALTER TABLE `ScheduleAssignment` ADD CONSTRAINT `ScheduleAssignment_scheduleId_fkey` FOREIGN KEY (`scheduleId`) REFERENCES `Schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
