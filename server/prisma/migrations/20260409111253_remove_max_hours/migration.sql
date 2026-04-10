/*
  Warnings:

  - You are about to drop the column `maxHours` on the `Employee` table. All the data in the column will be lost.
  - You are about to drop the `WeeklyAvailability` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `WeeklyAvailability` DROP FOREIGN KEY `WeeklyAvailability_employeeId_fkey`;

-- DropForeignKey
ALTER TABLE `WeeklyAvailability` DROP FOREIGN KEY `WeeklyAvailability_shiftId_fkey`;

-- AlterTable
ALTER TABLE `Employee` DROP COLUMN `maxHours`;

-- DropTable
DROP TABLE `WeeklyAvailability`;
