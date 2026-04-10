/*
  Warnings:

  - You are about to drop the `Availability` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `Availability` DROP FOREIGN KEY `Availability_employeeId_fkey`;

-- DropTable
DROP TABLE `Availability`;

-- CreateTable
CREATE TABLE `WeeklyAvailability` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employeeId` INTEGER NOT NULL,
    `dayOfWeek` INTEGER NOT NULL,
    `shiftId` INTEGER NOT NULL,

    UNIQUE INDEX `WeeklyAvailability_employeeId_dayOfWeek_shiftId_key`(`employeeId`, `dayOfWeek`, `shiftId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `WeeklyAvailability` ADD CONSTRAINT `WeeklyAvailability_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WeeklyAvailability` ADD CONSTRAINT `WeeklyAvailability_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `Shift`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
