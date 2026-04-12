/*
  Warnings:

  - A unique constraint covering the columns `[scheduleId,roleId,shiftId,date]` on the table `ScheduleAssignment` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE `ScheduleAssignment` DROP FOREIGN KEY `ScheduleAssignment_scheduleId_fkey`;

-- DropIndex
DROP INDEX `ScheduleAssignment_scheduleId_employeeId_date_shiftId_key` ON `ScheduleAssignment`;

-- DropIndex
DROP INDEX `ScheduleAssignment_scheduleId_roleId_shiftId_date_employeeId_key` ON `ScheduleAssignment`;

-- CreateIndex
CREATE UNIQUE INDEX `ScheduleAssignment_scheduleId_roleId_shiftId_date_key` ON `ScheduleAssignment`(`scheduleId`, `roleId`, `shiftId`, `date`);

-- AddForeignKey
ALTER TABLE `ScheduleAssignment` ADD CONSTRAINT `ScheduleAssignment_scheduleId_fkey` FOREIGN KEY (`scheduleId`) REFERENCES `Schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
