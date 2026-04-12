async function apiRequest(path, options) {
  const response = await fetch(path, options);

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

export function getSchedules() {
  return apiRequest("/api/schedules");
}

export function createSchedule(payload) {
  return apiRequest("/api/schedules", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export function getSchedule(id) {
  return apiRequest(`/api/schedules/${id}`);
}

export function getScheduleAssignments(id) {
  return apiRequest(`/api/schedules/${id}/assignments`);
}

export function getEmployees() {
  return apiRequest("/api/employees");
}

export function getRoles() {
  return apiRequest("/api/roles");
}

export function getShifts() {
  return apiRequest("/api/shifts");
}

export function getShiftRequirements() {
  return apiRequest("/api/shift-requirements");
}

export function createAssignment(payload) {
  return apiRequest("/api/assignments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export function deleteAssignment(id) {
  return apiRequest(`/api/assignments/${id}`, {
    method: "DELETE",
  });
}
