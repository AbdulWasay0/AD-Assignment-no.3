"use strict";

// 1. API access. Express serves the API on port 3000.
const serverUrl = "http://127.0.0.1:3000";

// A file opened from Explorer has no HTTP origin. Use the Express dashboard.
if (location.protocol === "file:") {
  location.replace(serverUrl + "/");
}

// Vercel forwards /api to Render. Only local Live Server needs a separate origin.
const API_URL = location.port === "5500" ? serverUrl + "/api" : "/api";

// Keep the staff token in memory only. Reloading the page clears it.
let accessToken = "";
const login = document.getElementById("login");
document.getElementById("loginForm").onsubmit = (event) => {
  event.preventDefault();
  accessToken = byId("token").value.trim();
  byId("token").value = "";
  login.close();
  loadStudents();
};
const byId = (id) => document.getElementById(id);
const form = byId("form");
const pageSize = 10;
let students = [];
let page = 1;
let editingId = null;
let deleteId = null;
let busy = false;

async function request(path, method = "GET", body) {
  let response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(accessToken && { Authorization: "Bearer " + accessToken }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(window.API_ORIGIN ? 90000 : 10000),
    });
  } catch {
    throw new Error("Cannot reach the API. Check the backend and refresh.");
  }
  if (response.status === 401) {
    byId("loginError").textContent = accessToken ? "Invalid token. Try again." : "";
    accessToken = "";
    if (!login.open) login.showModal();
  }
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.message || "Database unavailable. Try Refresh data.");
  return data;
}

async function checkDatabaseHealth() {
  const health = await request("/health");
  if (health.database !== "Connected") throw new Error("Database disconnected");
}

// Fetch all pages so the summary and local search include the entire class.
async function loadStudents(message = "") {
  busy = true;
  byId("refresh").disabled = true;
  byId("add").disabled = true;
  byId("records").inert = true;
  byId("status").textContent = "Loading...";
  byId("status").className = "";
  byId("notice").hidden = true;
  try {
    await checkDatabaseHealth();
    const records = [];
    let current = 1;
    let result;
    do {
      result = await request("/students?limit=100&page=" + current);
      records.push(...result.students);
      current++;
    } while (current <= result.totalPages);

    students = records;
    updateSummary();
    renderTable();
    byId("status").textContent = "Database connected";
    byId("status").className = "online";
    byId("add").disabled = false;
    if (message) notify(message);
  } catch (error) {
    byId("status").textContent = "Refresh failed";
    byId("status").className = "offline";
    byId("notice").textContent =
      message + " " + error.message + " Displayed data may be outdated.";
    byId("notice").hidden = false;
    byId("count").textContent = "Refresh required";
  } finally {
    busy = false;
    byId("refresh").disabled = false;
    byId("records").inert = false;
  }
}

// 2. Display database values as text, never as HTML.
function element(tag, text, className = "") {
  const item = document.createElement(tag);
  item.textContent = text;
  item.className = className;
  return item;
}

function updateSummary() {
  const departments = [...new Set(students.map((s) => s.department))].sort();
  const sum = students.reduce((total, student) => total + student.cgpa, 0);
  byId("total").textContent = students.length.toLocaleString("en-US");
  byId("average").textContent = students.length
    ? (sum / students.length).toFixed(2)
    : "-";
  byId("departments").textContent = departments.length;

  const select = byId("department");
  const selected = select.value;
  select.replaceChildren(new Option("All departments", ""));
  byId("options").replaceChildren();
  const charts = byId("charts");
  charts.replaceChildren(element("h2", "Enrollment by department"));
  for (const department of departments) {
    select.add(new Option(department, department));
    byId("options").append(new Option(department, department));
    const count = students.filter(
      (student) => student.department === department,
    ).length;
    const bar = document.createElement("progress");
    bar.max = students.length;
    bar.value = count;
    bar.setAttribute("aria-label", department);
    charts.append(element("p", department + " · " + count + " students"), bar);
  }
  if (departments.includes(selected)) select.value = selected;
  if (!students.length) charts.append(element("p", "No records yet."));
}

function studentRow(student) {
  const row = document.createElement("tr");
  const person = element("div", "", "person");
  const initials = student.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  const identity = element("div", "");
  identity.append(
    element("strong", student.name),
    element("small", student.email),
  );
  person.append(element("span", initials.toUpperCase(), "avatar"), identity);
  const first = element("td", "");
  first.append(person);
  const department = element("td", "");
  department.append(
    element(
      "span",
      student.department,
      "badge " + student.department.replace(/[^A-Z]/g, ""),
    ),
  );
  row.append(
    first,
    element("td", student.studentId),
    department,
    element("td", "Semester " + student.semester),
    element("td", student.cgpa.toFixed(2)),
  );
  const actions = element("td", "");
  for (const action of ["View", "Edit", "Delete"]) {
    const button = element("button", action);
    button.setAttribute("aria-label", action + " " + student.name);
    button.onclick = () => openRecord(action, student.studentId);
    actions.append(button);
  }
  row.append(actions);
  return row;
}

// 3. Combine all filters before selecting the visible page.
function renderTable() {
  const search = byId("query").value.trim().toLowerCase();
  const department = byId("department").value;
  const semester = byId("semester").value;
  const matches = students.filter((student) => {
    const text = [student.name, student.studentId, student.email]
      .join(" ")
      .toLowerCase();
    return (
      text.includes(search) &&
      (!department || department === student.department) &&
      (!semester || Number(semester) === student.semester)
    );
  });
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  page = Math.max(1, Math.min(page, pages));
  const start = (page - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  byId("rows").replaceChildren(...visible.map(studentRow));
  byId("count").textContent = matches.length
    ? "Showing " +
      (start + 1) +
      "–" +
      (start + visible.length) +
      " of " +
      matches.length +
      " students"
    : "No matching students. Clear filters or add a student.";
  byId("page").textContent = page + " / " + pages;
  byId("prev").disabled = page === 1;
  byId("next").disabled = page === pages;
}

// 4. Read the latest record before showing a profile or confirmation.
async function openRecord(action, id) {
  if (busy) return;
  try {
    const { student } = await request("/students/" + id);
    if (action === "Delete") {
      deleteId = id;
      byId("target").textContent = student.name + " · ID " + id;
      byId("deleteError").textContent = "";
      byId("confirm").showModal();
    } else {
      openForm(student, action === "View");
    }
  } catch (error) {
    notify(error.message);
  }
}

function openForm(student = null, readOnly = false) {
  editingId = student?.studentId ?? null;
  form.reset();
  byId("error").textContent = "";
  byId("title").textContent = readOnly
    ? "Student profile"
    : student
      ? "Edit student"
      : "Add student";
  for (const input of form.querySelectorAll("input")) {
    input.value = student ? student[input.name] : "";
    input.readOnly =
      readOnly || (student !== null && input.name === "studentId");
  }
  byId("save").hidden = readOnly;
  byId("editor").showModal();
}

// 5. Save changes only after the API accepts the request.
form.onsubmit = async (event) => {
  event.preventDefault();
  if (busy || byId("save").hidden) return;
  const student = Object.fromEntries(new FormData(form));
  for (const field of ["studentId", "semester", "cgpa"])
    student[field] = Number(student[field]);
  const editing = editingId !== null;
  const path = editing ? "/students/" + editingId : "/students";
  busy = true;
  byId("save").disabled = true;
  try {
    await request(path, editing ? "PUT" : "POST", student);
    byId("editor").close();
    showDirectory(true);
    byId("query").value = String(student.studentId);
    byId("department").value = "";
    byId("semester").value = "";
    page = 1;
    await loadStudents(editing ? "Student updated." : "Student added.");
  } catch (error) {
    byId("error").textContent = error.message;
  } finally {
    busy = false;
    byId("save").disabled = false;
  }
};

byId("remove").onclick = async () => {
  if (busy) return;
  busy = true;
  byId("remove").disabled = true;
  try {
    await request("/students/" + deleteId, "DELETE");
    byId("confirm").close();
    byId("query").value = "";
    await loadStudents("Student deleted.");
  } catch (error) {
    byId("deleteError").textContent = error.message;
  } finally {
    busy = false;
    byId("remove").disabled = false;
  }
};

// 6. Navigation and controls.
function showDirectory(active) {
  byId("records").hidden = !active;
  byId("charts").hidden = active;
  byId("heading").textContent = active
    ? "Student directory"
    : "Academic insights";
  byId("directory").setAttribute("aria-pressed", active);
  byId("analytics").setAttribute("aria-pressed", !active);
}

let timer;
function notify(message) {
  clearTimeout(timer);
  byId("feedback").textContent = message;
  timer = setTimeout(() => (byId("feedback").textContent = ""), 4000);
}

for (let semester = 1; semester <= 8; semester++) {
  byId("semester").add(new Option("Semester " + semester, semester));
}
for (const id of ["query", "department", "semester"]) {
  byId(id).oninput = () => {
    page = 1;
    renderTable();
  };
}
byId("directory").onclick = () => showDirectory(true);
byId("analytics").onclick = () => showDirectory(false);
byId("prev").onclick = () => {
  page--;
  renderTable();
};
byId("next").onclick = () => {
  page++;
  renderTable();
};
byId("add").onclick = () => openForm();
byId("close").onclick = () => byId("editor").close();
byId("cancel").onclick = () => byId("confirm").close();
byId("refresh").onclick = () => loadStudents();
if (window.API_ORIGIN) login.showModal();
else loadStudents();
