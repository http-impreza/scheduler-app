import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import {
  createAssignment,
  deleteAssignment,
  getEmployees,
  getRoles,
  getSchedule,
  getScheduleAssignments,
  getShiftRequirements,
  getShifts,
} from "../lib/api";
import { formatScheduleLabel } from "../lib/mock-schedules";

const shiftGroups = [
  { shift: "AM", roles: ["Aide", "Med Tech", "RCC"] },
  { shift: "PM", roles: ["Aide", "Med Tech", "RCC", "Security"] },
  { shift: "NOC", roles: ["Aide", "Med Tech", "Security"] },
];

const scheduleRows = shiftGroups.flatMap((group) =>
  group.roles.map((role) => ({
    shift: group.shift,
    role,
  }))
);

function formatDateKey(date) {
  return date.toISOString().split("T")[0];
}

function getStartOfWeek(date) {
  const d = new Date(date);
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - day);
  return d;
}

function isSameMonth(dateStr, schedule) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return (
    d.getUTCMonth() + 1 === schedule.month &&
    d.getUTCFullYear() === schedule.year
  );
}

function buildAssignmentMap(assignmentsByDate) {
  const assignmentMap = {};

  for (const [date, shifts] of Object.entries(assignmentsByDate ?? {})) {
    for (const [shift, roles] of Object.entries(shifts ?? {})) {
      for (const [role, employees] of Object.entries(roles ?? {})) {
        const key = `${role}-${shift}-${date}`;

        if (!assignmentMap[key]) {
          assignmentMap[key] = [];
        }

        for (const employee of employees ?? []) {
          if (!employee) {
            continue;
          }

          assignmentMap[key][employee.slotIndex ?? 0] = employee;
        }
      }
    }
  }

  return assignmentMap;
}

function getAssignmentKey(cellInfo) {
  return `${cellInfo.role}-${cellInfo.shift}-${cellInfo.date}-${cellInfo.slotIndex}`;
}

function setOptimisticAssignment(assignmentsByDate, cellInfo, employee) {
  const nextAssignments = structuredClone(assignmentsByDate ?? {});
  const { date, shift, role, slotIndex } = cellInfo;

  if (!nextAssignments[date]) {
    nextAssignments[date] = {};
  }

  if (!nextAssignments[date][shift]) {
    nextAssignments[date][shift] = {};
  }

  if (!nextAssignments[date][shift][role]) {
    nextAssignments[date][shift][role] = [];
  }

  nextAssignments[date][shift][role][slotIndex] = {
    id: `optimistic-${employee.id}-${date}-${shift}-${role}-${slotIndex}`,
    employeeId: employee.id,
    employeeName: employee.name,
    slotIndex,
  };

  return nextAssignments;
}

function removeOptimisticAssignment(assignmentsByDate, cellInfo) {
  const nextAssignments = structuredClone(assignmentsByDate ?? {});
  const { date, shift, role, slotIndex } = cellInfo;

  if (!nextAssignments[date]?.[shift]?.[role]) {
    return nextAssignments;
  }

  nextAssignments[date][shift][role][slotIndex] = undefined;

  return nextAssignments;
}

function getPrimaryPositionForRole(role) {
  if (role === "Aide") {
    return "CNA";
  }

  return role;
}

function getFilteredEmployees({ employees, role, search }) {
  const expectedPrimaryPosition = getPrimaryPositionForRole(role);
  const qualifiedEmployees = employees
    .map((employee) => {
      const matchingRole = employee.roles.find((employeeRole) => employeeRole.name === role);

      if (!matchingRole) {
        return null;
      }

      return {
        ...employee,
        priority: matchingRole.priority,
        tag: employee.primaryPosition,
        isPrimaryForRole: employee.primaryPosition === expectedPrimaryPosition,
      };
    })
    .filter(Boolean);

  if (qualifiedEmployees.length === 0) {
    return { available: [], otherQualified: [] };
  }

  const normalizedSearch = search.trim().toLowerCase();

  const sortEmployees = (left, right) => {
    if (right.priority !== left.priority) {
      return right.priority - left.priority;
    }

    return left.name.localeCompare(right.name);
  };

  const matchesSearch = (employee) => {
    if (!normalizedSearch) {
      return true;
    }

    return (
      employee.name.toLowerCase().includes(normalizedSearch) ||
      employee.tag.toLowerCase().includes(normalizedSearch)
    );
  };

  return {
    available: qualifiedEmployees
      .filter((employee) => employee.isPrimaryForRole)
      .sort(sortEmployees)
      .filter(matchesSearch),
    otherQualified: qualifiedEmployees
      .filter((employee) => !employee.isPrimaryForRole)
      .sort(sortEmployees)
      .filter(matchesSearch),
  };
}

function AssignmentDropdown({
  employees,
  assignmentId,
  searchValue,
  selectedEmployeeId,
  onSearchChange,
  onRemoveAssignment,
  onSelectEmployee,
}) {
  const dropdownEmployees = [
    ...employees.available.map((employee) => ({ ...employee, isSecondary: false })),
    ...employees.otherQualified.map((employee) => ({
      ...employee,
      isSecondary: true,
    })),
  ];

  return (
    <div className="absolute left-2 top-2 z-30 w-[220px] rounded-2xl border border-line bg-panel p-3 shadow-[0_18px_50px_rgba(16,42,67,0.24)]">
      <input
        type="text"
        value={searchValue}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search employees"
        className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none placeholder:text-ink/35 focus:border-signal"
      />

      <div className="mt-3 max-h-52 overflow-y-auto rounded-xl border border-line/80 bg-white/55">
        {assignmentId ? (
          <button
            type="button"
            onClick={onRemoveAssignment}
            className="flex w-full items-center justify-between border-b border-line/60 bg-signal/10 px-3 py-3 text-left text-sm font-semibold text-signal hover:bg-signal/16"
          >
            <span>Remove Assignment</span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-signal/80">
              Clear
            </span>
          </button>
        ) : null}

        {dropdownEmployees.map((employee) => {
          const isSelected = employee.id === selectedEmployeeId;
          const isNonPrimary = !employee.isPrimaryForRole;

          return (
            <button
              key={employee.id}
              type="button"
              onClick={() => onSelectEmployee(employee)}
              className={`flex w-full items-center justify-between border-b border-line/60 px-3 py-3 text-left last:border-b-0 ${isSelected ? "bg-signal/14" : "hover:bg-accent/10"
                } ${isNonPrimary ? "bg-ink/10 text-ink/45" : ""}`}
            >
              <span className={`text-sm font-medium ${isNonPrimary ? "text-ink/45" : "text-ink"}`}>
                {employee.name}
              </span>
              <span className={`text-[11px] uppercase tracking-[0.18em] ${isNonPrimary ? "text-ink/35" : "text-ink/45"}`}>
                {employee.tag}
              </span>
            </button>
          );
        })}

        {dropdownEmployees.length === 0 ? (
          <div className="px-3 py-4 text-sm text-ink/45">No employees found</div>
        ) : null}
      </div>
    </div>
  );
}

function ScheduleCell({
  cellInfo,
  employeeName,
  inMonth,
  rowToneClass,
  isOpen,
  hasRowBottomBorder,
  employees,
  dropdownRef,
  dropdownSearch,
  assignmentId,
  selectedEmployeeId,
  onDropdownSearchChange,
  onRemoveAssignment,
  onSelectEmployee,
  onClick,
}) {
  return (
    <div className="relative h-full w-full">
      <button
        type="button"
        onClick={() => onClick(cellInfo)}
        className={`flex h-full w-full cursor-pointer items-center justify-center border-r text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-inset last:border-r-0 ${inMonth ? "border-line/90" : "border-line/8"
          } ${hasRowBottomBorder ? inMonth ? "border-b border-line/90" : "border-b border-line/8" : ""
          } ${inMonth ? rowToneClass : "bg-ink/10"} hover:-translate-y-px hover:border-signal hover:bg-signal/22 hover:text-ink hover:shadow-[inset_0_0_0_1px_rgba(242,95,58,0.55),0_8px_18px_rgba(16,42,67,0.08)]`}
      >
        <span
          className={`px-3 text-sm font-medium tracking-[0.04em] ${inMonth ? employeeName ? "text-ink" : "text-ink/35" : "text-transparent"
            }`}
        >
          {inMonth ? employeeName ?? "Empty" : ""}
        </span>
      </button>

      {isOpen ? (
        <div ref={dropdownRef}>
          <AssignmentDropdown
            employees={employees}
            assignmentId={assignmentId}
            searchValue={dropdownSearch}
            selectedEmployeeId={selectedEmployeeId}
            onSearchChange={onDropdownSearchChange}
            onRemoveAssignment={onRemoveAssignment}
            onSelectEmployee={onSelectEmployee}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function SchedulePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const scheduleId = Number(id);
  const [selectedCell, setSelectedCell] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [roles, setRoles] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [shiftRequirements, setShiftRequirements] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [assignments, setAssignments] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0);
  const [dropdownSearch, setDropdownSearch] = useState("");
  const [localSelections, setLocalSelections] = useState({});
  const dropdownRef = useRef(null);

  useEffect(() => {
    let isActive = true;

    setSchedule(null);
    setAssignments({});
    setEmployees([]);
    setRoles([]);
    setShifts([]);
    setShiftRequirements([]);
    setIsLoading(true);
    setWeekOffset(0);
    setSelectedCell(null);
    setDropdownSearch("");

    async function fetchScheduleData() {
      try {
        const [
          scheduleData,
          assignmentsData,
          employeeData,
          roleData,
          shiftData,
          shiftRequirementData,
        ] = await Promise.all([
          getSchedule(id),
          getScheduleAssignments(id),
          getEmployees(),
          getRoles(),
          getShifts(),
          getShiftRequirements(),
        ]);

        if (isActive) {
          setSchedule(scheduleData);
          setAssignments(assignmentsData);
          setEmployees(employeeData);
          setRoles(roleData);
          setShifts(shiftData);
          setShiftRequirements(shiftRequirementData);
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    fetchScheduleData();

    return () => {
      isActive = false;
    };
  }, [id]);

  useEffect(() => {
    function handlePointerDown(event) {
      if (!selectedCell) {
        return;
      }

      if (dropdownRef.current?.contains(event.target)) {
        return;
      }

      setSelectedCell(null);
      setDropdownSearch("");
    }

    document.addEventListener("mousedown", handlePointerDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [selectedCell]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== "Escape" || !selectedCell) {
        return;
      }

      setSelectedCell(null);
      setDropdownSearch("");
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedCell]);

  const assignmentMap = buildAssignmentMap(assignments);
  const roleMap = Object.fromEntries(roles.map((role) => [role.name, role.id]));
  const shiftMap = Object.fromEntries(shifts.map((shift) => [shift.name, shift.id]));
  const shiftRequirementMap = Object.fromEntries(
    shiftRequirements.map((requirement) => [
      `${requirement.roleId}-${requirement.shiftId}`,
      requirement.maxAllowed,
    ])
  );
  const baseDate = schedule
    ? new Date(Date.UTC(schedule.year, schedule.month - 1, 1))
    : null;
  const firstWeekStart = baseDate ? getStartOfWeek(baseDate) : null;
  const lastOfMonth = schedule
    ? new Date(Date.UTC(schedule.year, schedule.month, 0))
    : null;
  const lastWeekStart = lastOfMonth ? getStartOfWeek(lastOfMonth) : null;
  const maxWeeks =
    firstWeekStart && lastWeekStart
      ? Math.round(
        (lastWeekStart.getTime() - firstWeekStart.getTime()) /
        (7 * 24 * 60 * 60 * 1000)
      )
      : 0;
  const clampedWeekOffset = Math.min(Math.max(weekOffset, 0), maxWeeks);
  const startOfWeek = firstWeekStart ? new Date(firstWeekStart) : null;

  if (startOfWeek) {
    startOfWeek.setUTCDate(startOfWeek.getUTCDate() + clampedWeekOffset * 7);
  }

  const weekDates = startOfWeek
    ? Array.from({ length: 7 }, (_, index) => {
      const date = new Date(startOfWeek);
      date.setUTCDate(date.getUTCDate() + index);
      return formatDateKey(date);
    })
    : [];

  function getMaxAllowed(roleId, shiftId) {
    if (!roleId || !shiftId) {
      return 1;
    }

    return shiftRequirementMap[`${roleId}-${shiftId}`] ?? 1;
  }

  function handleCellClick(cellInfo) {
    const isSameCell =
      selectedCell &&
      getAssignmentKey(selectedCell) === getAssignmentKey(cellInfo);

    if (isSameCell) {
      setSelectedCell(null);
      setDropdownSearch("");
      return;
    }

    setSelectedCell(cellInfo);
    setDropdownSearch("");
  }

  async function handleEmployeeSelect(cellInfo, employee) {
    const assignmentKey = getAssignmentKey(cellInfo);
    const previousAssignments = assignments;
    const previousLocalSelection = localSelections[assignmentKey];
    const roleId = roleMap[cellInfo.role];
    const shiftId = shiftMap[cellInfo.shift];
    const currentCellAssignments =
      assignmentMap[`${cellInfo.role}-${cellInfo.shift}-${cellInfo.date}`] ?? [];
    const duplicateAssignment = currentCellAssignments.find(
      (assignment) =>
        assignment &&
        assignment.slotIndex !== cellInfo.slotIndex &&
        assignment.employeeId === employee.id
    );

    if (!roleId || !shiftId) {
      console.error("Missing role or shift id mapping");
      return;
    }

    if (duplicateAssignment) {
      console.error("Employee is already assigned in this cell");
      return;
    }

    setAssignments((current) => setOptimisticAssignment(current, cellInfo, employee));
    setLocalSelections((current) => ({
      ...current,
      [assignmentKey]: employee,
    }));
    setSelectedCell(null);
    setDropdownSearch("");

    try {
      await createAssignment({
        scheduleId,
        employeeId: employee.id,
        roleId,
        shiftId,
        date: cellInfo.date,
        slotIndex: cellInfo.slotIndex,
      });

      const refreshedAssignments = await getScheduleAssignments(scheduleId);
      setAssignments(refreshedAssignments);
      setLocalSelections((current) => {
        const nextSelections = { ...current };
        delete nextSelections[assignmentKey];
        return nextSelections;
      });
    } catch (error) {
      console.error(error);
      setAssignments(previousAssignments);
      setLocalSelections((current) => {
        const nextSelections = { ...current };

        if (previousLocalSelection) {
          nextSelections[assignmentKey] = previousLocalSelection;
        } else {
          delete nextSelections[assignmentKey];
        }

        return nextSelections;
      });
    }
  }

  async function handleRemoveAssignment(cellInfo, assignmentId) {
    if (!assignmentId) {
      setSelectedCell(null);
      setDropdownSearch("");
      return;
    }

    const previousAssignments = assignments;
    const assignmentKey = getAssignmentKey(cellInfo);
    const previousLocalSelection = localSelections[assignmentKey];

    setAssignments((current) => removeOptimisticAssignment(current, cellInfo));
    setSelectedCell(null);
    setDropdownSearch("");

    try {
      await deleteAssignment(assignmentId);
      const refreshedAssignments = await getScheduleAssignments(scheduleId);
      setAssignments(refreshedAssignments);
      setLocalSelections((current) => {
        const nextSelections = { ...current };
        delete nextSelections[assignmentKey];
        return nextSelections;
      });
    } catch (error) {
      console.error(error);
      setAssignments(previousAssignments);
      setLocalSelections((current) => {
        const nextSelections = { ...current };

        if (previousLocalSelection) {
          nextSelections[assignmentKey] = previousLocalSelection;
        }

        return nextSelections;
      });
    }
  }

  if (isLoading) {
    return (
      <main className="min-h-screen bg-canvas px-4 py-6 text-ink sm:px-6 lg:px-10">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
          <header className="rounded-[2rem] border border-line bg-panel/95 p-5 shadow-frame backdrop-blur sm:p-6">
            <Button variant="secondary" onClick={() => navigate("/schedules")}>
              ← Back to schedules
            </Button>
          </header>
          <p className="text-sm text-ink/70">Loading schedule...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 text-ink sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-6">
        <header className="rounded-[2rem] border border-line bg-panel/95 p-5 shadow-frame backdrop-blur sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <Button variant="secondary" onClick={() => navigate("/schedules")}>
                ← Back to schedules
              </Button>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
                Live Planning Workspace
              </p>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:gap-4">
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  Schedule Planner
                </h1>
                <p className="text-sm font-medium uppercase tracking-[0.18em] text-ink/70">
                  {schedule ? formatScheduleLabel(schedule) : "Loading schedule..."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  disabled={clampedWeekOffset === 0}
                  onClick={() => setWeekOffset((current) => current - 1)}
                >
                  ←
                </Button>
                <Button
                  variant="secondary"
                  disabled={clampedWeekOffset === maxWeeks}
                  onClick={() => setWeekOffset((current) => current + 1)}
                >
                  →
                </Button>
              </div>
              <Button variant="secondary">Save Draft</Button>
              <Button>Publish</Button>
            </div>
          </div>
        </header>

        <section>
          <div className="overflow-hidden rounded-[2rem] border border-line bg-panel shadow-frame">
            <div className="overflow-x-auto">
              <div className="min-w-[1020px]">
                <div className={`grid grid-cols-[200px_repeat(7,minmax(0,1fr))] border-b border-line bg-ink text-canvas`}>
                  <div className="border-r border-canvas/20 px-5 py-4 text-xs font-semibold uppercase tracking-[0.28em]">
                    Shift / Role
                  </div>

                  {weekDates.map((dateStr) => {
                    const date = new Date(`${dateStr}T00:00:00Z`);
                    const dayLabel = date.toLocaleDateString("en-US", {
                      weekday: "short",
                      timeZone: "UTC",
                    });
                    const dayNumber = date.getUTCDate();

                    return (
                      <div
                        key={dateStr}
                        className={`px-4 py-3 text-center ${schedule && isSameMonth(dateStr, schedule) ? "border-l border-canvas/20" : ""} last:border-r-0 ${schedule && !isSameMonth(dateStr, schedule)
                          ? "relative before:absolute before:inset-0 before:bg-black/60 before:pointer-events-none"
                          : ""
                          }`}
                      >
                        <div className="text-xs font-semibold uppercase tracking-[0.28em]">
                          {dayLabel}
                        </div>
                        <div className="mt-1 text-lg font-semibold tracking-tight">
                          {dayNumber}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {scheduleRows.map((row, rowIndex) => (
                  <div
                    key={`${row.shift}-${row.role}`}
                    className="grid grid-cols-[200px_repeat(7,minmax(0,1fr))]"
                  >
                    <div
                      className={`border-r border-line/90 px-5 py-4 ${rowIndex !== scheduleRows.length - 1 ? "border-b border-line/90" : ""
                        } ${rowIndex % 2 === 0 ? "bg-accent/8" : "bg-panel"}`}
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                        {row.shift}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-ink">{row.role}</p>
                    </div>

                    {weekDates.map((dateStr) => {
                      const date = new Date(`${dateStr}T00:00:00Z`);
                      const day = date.toLocaleDateString("en-US", {
                        weekday: "short",
                        timeZone: "UTC",
                      });
                      const inMonth = schedule ? isSameMonth(dateStr, schedule) : false;
                      const cellInfo = {
                        day,
                        date: dateStr,
                        shift: row.shift,
                        role: row.role,
                      };
                      const roleId = roleMap[row.role];
                      const shiftId = shiftMap[row.shift];
                      const maxAllowed = getMaxAllowed(roleId, shiftId);
                      const rowToneClass = rowIndex % 2 === 0 ? "bg-accent/20" : "bg-panel";
                      const cellAssignments =
                        assignmentMap[`${row.role}-${row.shift}-${dateStr}`] ?? [];
                      const filteredEmployees = getFilteredEmployees({
                        employees,
                        role: row.role,
                        search: dropdownSearch,
                      });

                      return (
                        <div
                          key={`${row.shift}-${row.role}-${dateStr}`}
                          className={`h-20 ${inMonth ? "border-l border-line/60" : "border-l border-line/8"} ${!inMonth ? "pointer-events-none relative before:absolute before:inset-0 before:bg-black/60 before:pointer-events-none" : ""}`}
                        >
                          <div className="flex h-full flex-col divide-y divide-line/20">
                            {Array.from({ length: maxAllowed }, (_, slotIndex) => {
                              const slotCellInfo = {
                                ...cellInfo,
                                slotIndex,
                              };
                              const assignment = cellAssignments[slotIndex];
                              const slotAssignmentKey = getAssignmentKey(slotCellInfo);
                              const localSelection = localSelections[slotAssignmentKey];
                              const displayName =
                                localSelection?.name ?? assignment?.employeeName ?? null;
                              const assignmentId = assignment?.id ?? null;
                              const isOpen =
                                selectedCell &&
                                getAssignmentKey(selectedCell) === slotAssignmentKey;

                              return (
                                <div key={slotAssignmentKey} className="min-h-0 flex-1">
                                  <ScheduleCell
                                    cellInfo={slotCellInfo}
                                    employeeName={displayName}
                                    inMonth={inMonth}
                                    rowToneClass={rowToneClass}
                                    isOpen={isOpen}
                                    hasRowBottomBorder={
                                      slotIndex === maxAllowed - 1 &&
                                      rowIndex !== scheduleRows.length - 1
                                    }
                                    employees={filteredEmployees}
                                    dropdownRef={isOpen ? dropdownRef : null}
                                    dropdownSearch={dropdownSearch}
                                    assignmentId={assignmentId}
                                    selectedEmployeeId={
                                      localSelection?.id ?? assignment?.employeeId
                                    }
                                    onDropdownSearchChange={setDropdownSearch}
                                    onRemoveAssignment={() =>
                                      handleRemoveAssignment(slotCellInfo, assignmentId)
                                    }
                                    onSelectEmployee={(employee) =>
                                      handleEmployeeSelect(slotCellInfo, employee)
                                    }
                                    onClick={handleCellClick}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

    </main>
  );
}
