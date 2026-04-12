## Project Context

This project is a staff scheduling app with a Node/Express + Prisma + MySQL backend and a React + Vite frontend.

The core domain model is:
- a `Schedule` is a monthly container with a `status` like `draft` or `published`
- a schedule contains `ScheduleAssignment` rows
- each assignment represents one staffed slot for a specific:
  - `scheduleId`
  - `date`
  - `shift`
  - `role`
  - `slotIndex`
  - `employee`

The important current design decision is that a role/shift/day can have multiple staffed slots. That is modeled with `slotIndex`, not with one record per cell.

## Backend Status

Current schema supports:
- `Employee`
  - has `name`
  - has `primaryPosition`
- `Role`
- `Shift`
- `EmployeeRole`
  - joins employees to roles
  - stores `priority`
- `Schedule`
  - unique by `month + year + status`
- `ScheduleAssignment`
  - stores `scheduleId`, `employeeId`, `roleId`, `shiftId`, `date`, `slotIndex`
  - unique by `scheduleId + roleId + shiftId + date + slotIndex`
- `ShiftRequirement`
  - stores `maxAllowed` per `role + shift`

Important current backend behavior:
- `POST /assignments` is slot-based and uses upsert behavior
  - assigning to an existing slot replaces the employee in that slot
- `DELETE /assignments/:id` removes a persisted slot assignment
- `GET /schedules/:id/assignments` returns grouped assignment data and includes `slotIndex`
- publish copies draft assignments into a published schedule and preserves `slotIndex`
- auto-assignment fills the next available slot rather than always using slot `0`

Current backend routes in active use:
- `GET /roles`
- `GET /shifts`
- `GET /employees`
- `GET /shift-requirements`
- `POST /shift-requirements`
- `POST /assignments`
- `DELETE /assignments/:id`
- `POST /assignments/suggest`
- `POST /assignments/auto`
- `GET /schedules`
- `POST /schedules`
- `GET /schedules/:id`
- `GET /schedules/:id/assignments`
- `POST /schedules/:id/publish`

## Frontend Status

The frontend now uses a shared API layer at `client/src/lib/api.js` instead of page-level raw fetch calls.

Current API helpers:
- `getSchedules`
- `createSchedule`
- `getSchedule`
- `getScheduleAssignments`
- `getEmployees`
- `getRoles`
- `getShifts`
- `getShiftRequirements`
- `createAssignment`
- `deleteAssignment`

Current frontend pages:

- `SchedulesPage`
  - fetches real schedules from the backend
  - creates schedules through the backend
  - navigates into `/schedule/:id`

- `SchedulePage`
  - fetches real schedule metadata
  - fetches real assignments
  - fetches employees, roles, shifts, and shift requirements
  - renders a weekly view inside the selected month
  - supports bounded week navigation
  - renders out-of-month days with a dark overlay
  - renders multi-slot cells based on `maxAllowed`
  - supports per-slot assignment, reassignment, and removal

## Current Schedule UI Behavior

The schedule grid is no longer a static shell. It is now backed by real schedule and assignment data.

Current grid behavior:
- each row is a `shift + role`
- each visible day column resolves to a real date string
- each cell renders one or more slot rows depending on `ShiftRequirement.maxAllowed`
- slot assignments display real employee names from persisted backend data
- assignment creation is optimistic in the UI, then confirmed by backend refetch
- assignment removal is optimistic in the UI, then confirmed by backend refetch

Current dropdown behavior:
- only one dropdown can be open at a time
- clicking outside closes it
- pressing `Escape` closes it
- dropdown search is local and case-insensitive
- employees are loaded once at page level from the backend
- only employees qualified for the selected role are shown
- employees are ordered like this:
  - first: employees whose `primaryPosition` matches the selected role
  - within that group: higher `priority` first, then name
  - after that: other qualified employees whose primary position is different
- non-primary-position qualified employees are visually greyed out
- duplicate assignment of the same employee within the same cell is blocked in the UI
- filled slots include a distinct `Remove Assignment` action

## Current Business Logic

What is currently enforced:
- one draft and one published schedule can coexist for the same month/year
- assignment dates must belong to the schedule month/year
- shift requirements define how many slots a `role + shift` gets via `maxAllowed`
- the UI renders exactly that many slots
- assignments persist by slot, not by whole cell
- reassigning a slot updates that slot instead of creating a second overlapping row
- employee dropdowns only show employees who actually have the selected role
- priority influences ordering
- primary position influences grouping and grey styling

What is intentionally not implemented yet:
- availability enforcement
- max-hours enforcement
- auth
- audit/history
- schedule-specific shift requirements
- `minRequired` staffing rules

## Important Clarifications

There is no longer mock employee data in the assignment dropdown. Employee dropdown content is coming from the backend.

The old local-only assignment behavior is no longer accurate. Assigning and removing staff in the schedule editor now persists through the backend.

The main remaining “UI-only” behavior is visual polish and interaction quality, not the core assignment workflow.

## Current Focus

The app is in a good v1-building phase. The foundation is now:
- real schedules
- real assignments
- slot-based staffing
- real employee filtering
- optimistic CRUD behavior in the schedule grid

The main work now is on:
- UI refinement
- safer business-rule enforcement
- reducing edge-case bugs
- improving the schedule editing experience without destabilizing the current grid
