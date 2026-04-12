import express from "express";
import cors from "cors";
import { prisma } from "./prisma/client.js";

const app = express();
const VALID_SCHEDULE_STATUSES = new Set(["draft", "published"]);

app.use(cors());
app.use(express.json());

function createHttpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function parsePositiveInt(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function parseNonNegativeInt(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

function parseScheduleDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

function normalizeScheduleStatus(status) {
  if (status === undefined) {
    return "draft";
  }

  if (typeof status !== "string") {
    return null;
  }

  const normalized = status.trim().toLowerCase();
  return VALID_SCHEDULE_STATUSES.has(normalized) ? normalized : null;
}

function handleRouteError(res, error, fallbackMessage) {
  console.error(error);

  if (error?.status) {
    return res.status(error.status).json({ error: error.message });
  }

  if (error?.code === "P2002") {
    return res.status(409).json({ error: "That record already exists" });
  }

  if (error?.code === "P2003") {
    return res.status(400).json({ error: "Related record does not exist" });
  }

  return res.status(500).json({ error: fallbackMessage });
}

async function getRoleAndShift(roleName, shiftName) {
  const [role, shift] = await Promise.all([
    prisma.role.findUnique({ where: { name: roleName } }),
    prisma.shift.findUnique({ where: { name: shiftName } }),
  ]);

  if (!role || !shift) {
    throw createHttpError(400, "Invalid role or shift");
  }

  return { role, shift };
}

async function getScheduleById(scheduleId) {
  const schedule = await prisma.schedule.findUnique({
    where: { id: scheduleId },
  });

  if (!schedule) {
    throw createHttpError(404, "Schedule not found");
  }

  return schedule;
}

function isDateWithinSchedule(date, schedule) {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();

  return month === schedule.month && year === schedule.year;
}

function ensureDateWithinSchedule(date, schedule) {
  if (!isDateWithinSchedule(date, schedule)) {
    throw createHttpError(
      400,
      "Assignment date must fall within the schedule month and year"
    );
  }
}

async function enforceShiftRequirement({ scheduleId, roleId, shiftId, date }) {
  const requirement = await prisma.shiftRequirement.findUnique({
    where: {
      roleId_shiftId: {
        roleId,
        shiftId,
      },
    },
  });

  if (!requirement) {
    return null;
  }

  const currentCount = await prisma.scheduleAssignment.count({
    where: {
      scheduleId,
      roleId,
      shiftId,
      date,
    },
  });

  if (currentCount >= requirement.maxAllowed) {
    throw createHttpError(
      409,
      "This role is already at max staffing for that shift and date"
    );
  }

  return {
    maxAllowed: requirement.maxAllowed,
    currentCount,
  };
}

async function getSlotCapacity({ roleId, shiftId }) {
  const requirement = await prisma.shiftRequirement.findUnique({
    where: {
      roleId_shiftId: {
        roleId,
        shiftId,
      },
    },
  });

  return requirement?.maxAllowed ?? 1;
}

async function getNextAvailableSlotIndex({ scheduleId, roleId, shiftId, date }) {
  const maxAllowed = await getSlotCapacity({ roleId, shiftId });
  const assignments = await prisma.scheduleAssignment.findMany({
    where: {
      scheduleId,
      roleId,
      shiftId,
      date,
    },
    select: {
      slotIndex: true,
    },
    orderBy: {
      slotIndex: "asc",
    },
  });

  const usedSlots = new Set(assignments.map((assignment) => assignment.slotIndex));

  for (let slotIndex = 0; slotIndex < maxAllowed; slotIndex += 1) {
    if (!usedSlots.has(slotIndex)) {
      return slotIndex;
    }
  }

  throw createHttpError(
    409,
    "This role is already at max staffing for that shift and date"
  );
}

async function getBestEmployee({ roleName, shiftName, date, scheduleId }) {
  const schedule = await getScheduleById(scheduleId);

  if (schedule.status !== "draft") {
    throw createHttpError(
      400,
      "Auto-assignment is only available for draft schedules"
    );
  }

  ensureDateWithinSchedule(date, schedule);

  const { role, shift } = await getRoleAndShift(roleName, shiftName);

  await enforceShiftRequirement({
    scheduleId,
    roleId: role.id,
    shiftId: shift.id,
    date,
  });

  const employeeRoles = await prisma.employeeRole.findMany({
    where: { roleId: role.id },
    include: {
      employee: true,
    },
  });

  if (employeeRoles.length === 0) {
    return null;
  }

  const employeeIds = employeeRoles.map((employeeRole) => employeeRole.employeeId);
  const assignments = await prisma.scheduleAssignment.findMany({
    where: {
      scheduleId,
      employeeId: { in: employeeIds },
      date,
    },
  });

  const countByEmployee = {};
  const hasSameShift = {};

  for (const employeeRole of employeeRoles) {
    countByEmployee[employeeRole.employeeId] = 0;
    hasSameShift[employeeRole.employeeId] = false;
  }

  for (const assignment of assignments) {
    countByEmployee[assignment.employeeId] =
      (countByEmployee[assignment.employeeId] || 0) + 1;

    if (assignment.shiftId === shift.id) {
      hasSameShift[assignment.employeeId] = true;
    }
  }

  const candidates = employeeRoles
    .filter((employeeRole) => !hasSameShift[employeeRole.employeeId])
    .map((employeeRole) => ({
      employeeId: employeeRole.employeeId,
      employeeName: employeeRole.employee.name,
      priority: employeeRole.priority,
      shiftsToday: countByEmployee[employeeRole.employeeId] || 0,
    }))
    .filter((candidate) => candidate.shiftsToday < 2)
    .sort((a, b) => {
      if (b.priority !== a.priority) {
        return b.priority - a.priority;
      }

      if (a.shiftsToday !== b.shiftsToday) {
        return a.shiftsToday - b.shiftsToday;
      }

      return a.employeeName.localeCompare(b.employeeName);
    });

  if (candidates.length === 0) {
    return null;
  }

  const best = candidates[0];

  return {
    employeeId: best.employeeId,
    employeeName: best.employeeName,
    roleId: role.id,
    roleName,
    shiftId: shift.id,
    shiftName,
    priority: best.priority,
    shiftsToday: best.shiftsToday,
    scheduleId,
  };
}

app.get("/", (req, res) => {
  res.send("API running");
});

app.get("/roles", async (req, res) => {
  try {
    const roles = await prisma.role.findMany({
      orderBy: {
        id: "asc",
      },
    });

    res.json(roles);
  } catch (error) {
    handleRouteError(res, error, "Failed to fetch roles");
  }
});

app.get("/shifts", async (req, res) => {
  try {
    const shifts = await prisma.shift.findMany({
      orderBy: {
        id: "asc",
      },
    });

    res.json(shifts);
  } catch (error) {
    handleRouteError(res, error, "Failed to fetch shifts");
  }
});

app.get("/employees", async (req, res) => {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        roles: {
          include: {
            role: true,
          },
          orderBy: [{ priority: "desc" }, { roleId: "asc" }],
        },
      },
      orderBy: {
        id: "asc",
      },
    });

    const formatted = employees.map((employee) => ({
      id: employee.id,
      name: employee.name,
      primaryPosition: employee.primaryPosition,
      roles: employee.roles.map((employeeRole) => ({
        id: employeeRole.role.id,
        name: employeeRole.role.name,
        priority: employeeRole.priority,
      })),
    }));

    res.json(formatted);
  } catch (error) {
    handleRouteError(res, error, "Failed to fetch employees");
  }
});

app.get("/shift-requirements", async (req, res) => {
  try {
    const requirements = await prisma.shiftRequirement.findMany({
      include: {
        role: true,
        shift: true,
      },
      orderBy: [{ shiftId: "asc" }, { roleId: "asc" }],
    });

    res.json(
      requirements.map((requirement) => ({
        id: requirement.id,
        roleId: requirement.roleId,
        roleName: requirement.role.name,
        shiftId: requirement.shiftId,
        shiftName: requirement.shift.name,
        maxAllowed: requirement.maxAllowed,
      }))
    );
  } catch (error) {
    handleRouteError(res, error, "Failed to fetch shift requirements");
  }
});

app.post("/shift-requirements", async (req, res) => {
  const {
    roleId: rawRoleId,
    shiftId: rawShiftId,
    roleName,
    shiftName,
    maxAllowed: rawMaxAllowed,
  } = req.body;

  try {
    const maxAllowed = parsePositiveInt(rawMaxAllowed);

    if (!maxAllowed) {
      return res
        .status(400)
        .json({ error: "maxAllowed must be a positive integer" });
    }

    let roleId = parsePositiveInt(rawRoleId);
    let shiftId = parsePositiveInt(rawShiftId);

    if (!roleId || !shiftId) {
      if (
        typeof roleName !== "string" ||
        roleName.trim() === "" ||
        typeof shiftName !== "string" ||
        shiftName.trim() === ""
      ) {
        return res.status(400).json({
          error: "Provide either roleId/shiftId or roleName/shiftName",
        });
      }

      const { role, shift } = await getRoleAndShift(roleName.trim(), shiftName.trim());
      roleId = role.id;
      shiftId = shift.id;
    }

    const [role, shift] = await Promise.all([
      prisma.role.findUnique({ where: { id: roleId } }),
      prisma.shift.findUnique({ where: { id: shiftId } }),
    ]);

    if (!role || !shift) {
      return res.status(404).json({ error: "Role or shift not found" });
    }

    const requirement = await prisma.shiftRequirement.upsert({
      where: {
        roleId_shiftId: {
          roleId,
          shiftId,
        },
      },
      update: {
        maxAllowed,
      },
      create: {
        roleId,
        shiftId,
        maxAllowed,
      },
      include: {
        role: true,
        shift: true,
      },
    });

    res.json({
      id: requirement.id,
      roleId: requirement.roleId,
      roleName: requirement.role.name,
      shiftId: requirement.shiftId,
      shiftName: requirement.shift.name,
      maxAllowed: requirement.maxAllowed,
    });
  } catch (error) {
    handleRouteError(res, error, "Failed to save shift requirement");
  }
});

app.post("/assignments/suggest", async (req, res) => {
  const { roleName, shiftName, date: rawDate, scheduleId: rawScheduleId } = req.body;

  try {
    const scheduleId = parsePositiveInt(rawScheduleId);
    const date = parseScheduleDate(rawDate);

    if (
      typeof roleName !== "string" ||
      roleName.trim() === "" ||
      typeof shiftName !== "string" ||
      shiftName.trim() === "" ||
      !date ||
      !scheduleId
    ) {
      return res.status(400).json({
        error: "roleName, shiftName, date (YYYY-MM-DD), and scheduleId are required",
      });
    }

    const suggestion = await getBestEmployee({
      roleName: roleName.trim(),
      shiftName: shiftName.trim(),
      date,
      scheduleId,
    });

    if (!suggestion) {
      return res.status(404).json({ error: "No available employee found" });
    }

    res.json(suggestion);
  } catch (error) {
    handleRouteError(res, error, "Failed to get suggestion");
  }
});

app.post("/assignments/auto", async (req, res) => {
  const { roleName, shiftName, date: rawDate, scheduleId: rawScheduleId } = req.body;

  try {
    const scheduleId = parsePositiveInt(rawScheduleId);
    const date = parseScheduleDate(rawDate);

    if (
      typeof roleName !== "string" ||
      roleName.trim() === "" ||
      typeof shiftName !== "string" ||
      shiftName.trim() === "" ||
      !date ||
      !scheduleId
    ) {
      return res.status(400).json({
        error: "roleName, shiftName, date (YYYY-MM-DD), and scheduleId are required",
      });
    }

    const suggestion = await getBestEmployee({
      roleName: roleName.trim(),
      shiftName: shiftName.trim(),
      date,
      scheduleId,
    });

    if (!suggestion) {
      return res.status(404).json({ error: "No available employee found" });
    }

    const assignment = await prisma.scheduleAssignment.create({
      data: {
        employeeId: suggestion.employeeId,
        roleId: suggestion.roleId,
        shiftId: suggestion.shiftId,
        scheduleId,
        date,
        slotIndex: await getNextAvailableSlotIndex({
          scheduleId,
          roleId: suggestion.roleId,
          shiftId: suggestion.shiftId,
          date,
        }),
      },
      include: {
        employee: true,
        role: true,
        shift: true,
      },
    });

    res.json({
      message: "Assignment created from suggestion",
      assignment,
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return res.status(409).json({
        error: "Employee already assigned to this shift",
      });
    }

    handleRouteError(res, error, "Failed to auto-create assignment");
  }
});

app.post("/assignments", async (req, res) => {
  const {
    employeeId: rawEmployeeId,
    roleId: rawRoleId,
    shiftId: rawShiftId,
    date: rawDate,
    scheduleId: rawScheduleId,
    slotIndex: rawSlotIndex,
  } = req.body;

  try {
    const employeeId = parsePositiveInt(rawEmployeeId);
    const roleId = parsePositiveInt(rawRoleId);
    const shiftId = parsePositiveInt(rawShiftId);
    const scheduleId = parsePositiveInt(rawScheduleId);
    const date = parseScheduleDate(rawDate);
    const slotIndex =
      rawSlotIndex === undefined ? 0 : parseNonNegativeInt(rawSlotIndex);

    if (!employeeId || !roleId || !shiftId || !scheduleId || !date || slotIndex === null) {
      return res.status(400).json({
        error:
          "employeeId, roleId, shiftId, scheduleId, slotIndex, and date (YYYY-MM-DD) are required",
      });
    }

    const [employee, role, shift, schedule, employeeRole] = await Promise.all([
      prisma.employee.findUnique({ where: { id: employeeId } }),
      prisma.role.findUnique({ where: { id: roleId } }),
      prisma.shift.findUnique({ where: { id: shiftId } }),
      prisma.schedule.findUnique({ where: { id: scheduleId } }),
      prisma.employeeRole.findUnique({
        where: {
          employeeId_roleId: {
            employeeId,
            roleId,
          },
        },
      }),
    ]);

    if (!employee) {
      return res.status(404).json({ error: "Employee not found" });
    }

    if (!role) {
      return res.status(404).json({ error: "Role not found" });
    }

    if (!shift) {
      return res.status(404).json({ error: "Shift not found" });
    }

    if (!schedule) {
      return res.status(404).json({ error: "Schedule not found" });
    }

    if (schedule.status !== "draft") {
      return res.status(400).json({
        error: "Assignments can only be created on draft schedules",
      });
    }

    ensureDateWithinSchedule(date, schedule);

    if (!employeeRole) {
      return res.status(400).json({ error: "Employee does not have this role" });
    }

    const maxAllowed = await getSlotCapacity({ roleId, shiftId });

    if (slotIndex >= maxAllowed) {
      return res.status(400).json({
        error: "slotIndex exceeds max staffing for this role and shift",
      });
    }

    const existingAssignment = await prisma.scheduleAssignment.findUnique({
      where: {
        scheduleId_roleId_shiftId_date_slotIndex: {
          scheduleId,
          roleId,
          shiftId,
          date,
          slotIndex,
        },
      },
    });

    if (!existingAssignment) {
      await enforceShiftRequirement({
        scheduleId,
        roleId,
        shiftId,
        date,
      });
    }

    const assignment = await prisma.scheduleAssignment.upsert({
      where: {
        scheduleId_roleId_shiftId_date_slotIndex: {
          scheduleId,
          roleId,
          shiftId,
          date,
          slotIndex,
        },
      },
      update: {
        employeeId,
      },
      create: {
        employeeId,
        roleId,
        shiftId,
        scheduleId,
        date,
        slotIndex,
      },
      include: {
        employee: true,
        role: true,
        shift: true,
        schedule: true,
      },
    });

    res.json(assignment);
  } catch (error) {
    if (error?.code === "P2002") {
      return res.status(409).json({
        error: "Duplicate assignment or employee already booked for this shift",
      });
    }

    handleRouteError(res, error, "Failed to create assignment");
  }
});

app.delete("/assignments/:id", async (req, res) => {
  const assignmentId = parsePositiveInt(req.params.id);

  if (!assignmentId) {
    return res.status(400).json({ error: "Assignment id must be a positive integer" });
  }

  try {
    const assignment = await prisma.scheduleAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        schedule: true,
      },
    });

    if (!assignment) {
      return res.status(404).json({ error: "Assignment not found" });
    }

    if (assignment.schedule.status !== "draft") {
      return res.status(400).json({
        error: "Assignments can only be removed from draft schedules",
      });
    }

    await prisma.scheduleAssignment.delete({
      where: { id: assignmentId },
    });

    res.json({ success: true });
  } catch (error) {
    handleRouteError(res, error, "Failed to delete assignment");
  }
});

app.post("/schedules", async (req, res) => {
  const { month: rawMonth, year: rawYear, status: rawStatus } = req.body;

  try {
    const month = Number(rawMonth);
    const year = Number(rawYear);
    const status = normalizeScheduleStatus(rawStatus);

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return res.status(400).json({ error: "month must be an integer from 1 to 12" });
    }

    if (!Number.isInteger(year) || year < 2000 || year > 3000) {
      return res.status(400).json({ error: "year must be a valid integer" });
    }

    if (!status) {
      return res
        .status(400)
        .json({ error: "status must be either draft or published" });
    }

    const schedule = await prisma.schedule.create({
      data: {
        month,
        year,
        status,
      },
    });

    res.json(schedule);
  } catch (error) {
    if (error?.code === "P2002") {
      return res.status(409).json({
        error: "A schedule with that month, year, and status already exists",
      });
    }

    handleRouteError(res, error, "Failed to create schedule");
  }
});

app.get("/schedules", async (req, res) => {
  try {
    const schedules = await prisma.schedule.findMany({
      orderBy: [{ year: "desc" }, { month: "desc" }, { status: "asc" }],
    });

    res.json(schedules);
  } catch (error) {
    handleRouteError(res, error, "Failed to fetch schedules");
  }
});

app.post("/schedules/:id/publish", async (req, res) => {
  const draftScheduleId = parsePositiveInt(req.params.id);

  if (!draftScheduleId) {
    return res.status(400).json({ error: "Schedule id must be a positive integer" });
  }

  try {
    const draftSchedule = await prisma.schedule.findUnique({
      where: { id: draftScheduleId },
      include: {
        assignments: true,
      },
    });

    if (!draftSchedule) {
      return res.status(404).json({ error: "Schedule not found" });
    }

    if (draftSchedule.status !== "draft") {
      return res.status(400).json({
        error: "Only draft schedules can be published",
      });
    }

    const publishResult = await prisma.$transaction(async (tx) => {
      const existingPublished = await tx.schedule.findUnique({
        where: {
          month_year_status: {
            month: draftSchedule.month,
            year: draftSchedule.year,
            status: "published",
          },
        },
      });

      if (existingPublished) {
        await tx.scheduleAssignment.deleteMany({
          where: {
            scheduleId: existingPublished.id,
          },
        });

        await tx.schedule.delete({
          where: {
            id: existingPublished.id,
          },
        });
      }

      const createdPublishedSchedule = await tx.schedule.create({
        data: {
          month: draftSchedule.month,
          year: draftSchedule.year,
          status: "published",
        },
      });

      if (draftSchedule.assignments.length > 0) {
        await tx.scheduleAssignment.createMany({
          data: draftSchedule.assignments.map((assignment) => ({
            scheduleId: createdPublishedSchedule.id,
            employeeId: assignment.employeeId,
            roleId: assignment.roleId,
            shiftId: assignment.shiftId,
            date: assignment.date,
            slotIndex: assignment.slotIndex,
          })),
        });
      }

      return {
        publishedSchedule: createdPublishedSchedule,
        replacedExistingPublished: Boolean(existingPublished),
      };
    });

    res.json({
      message: "Schedule published",
      publishedSchedule: publishResult.publishedSchedule,
      copiedAssignments: draftSchedule.assignments.length,
      replacedExistingPublished: publishResult.replacedExistingPublished,
    });
  } catch (error) {
    handleRouteError(res, error, "Failed to publish schedule");
  }
});

app.get("/schedules/:id", async (req, res) => {
  const scheduleId = parsePositiveInt(req.params.id);

  if (!scheduleId) {
    return res.status(400).json({ error: "Schedule id must be a positive integer" });
  }

  try {
    const schedule = await prisma.schedule.findUnique({
      where: { id: scheduleId },
    });

    if (!schedule) {
      return res.status(404).json({ error: "Schedule not found" });
    }

    res.json(schedule);
  } catch (error) {
    handleRouteError(res, error, "Failed to fetch schedule");
  }
});

app.get("/schedules/:id/assignments", async (req, res) => {
  const scheduleId = parsePositiveInt(req.params.id);

  if (!scheduleId) {
    return res.status(400).json({ error: "Schedule id must be a positive integer" });
  }

  try {
    const schedule = await prisma.schedule.findUnique({
      where: { id: scheduleId },
    });

    if (!schedule) {
      return res.status(404).json({ error: "Schedule not found" });
    }

    const assignments = await prisma.scheduleAssignment.findMany({
      where: {
        scheduleId,
      },
      include: {
        employee: true,
        role: true,
        shift: true,
      },
      orderBy: [{ date: "asc" }, { shiftId: "asc" }, { roleId: "asc" }, { slotIndex: "asc" }],
    });

    const grouped = {};

    for (const assignment of assignments) {
      const dateKey = assignment.date.toISOString().split("T")[0];
      const shiftKey = assignment.shift.name;
      const roleKey = assignment.role.name;

      if (!grouped[dateKey]) {
        grouped[dateKey] = {};
      }

      if (!grouped[dateKey][shiftKey]) {
        grouped[dateKey][shiftKey] = {};
      }

      if (!grouped[dateKey][shiftKey][roleKey]) {
        grouped[dateKey][shiftKey][roleKey] = [];
      }

      grouped[dateKey][shiftKey][roleKey].push({
        id: assignment.id,
        employeeId: assignment.employeeId,
        employeeName: assignment.employee.name,
        slotIndex: assignment.slotIndex,
      });
    }

    res.json(grouped);
  } catch (error) {
    handleRouteError(res, error, "Failed to fetch assignments");
  }
});

app.listen(3000, () => {
  console.log("Server running on port 3000");
});
