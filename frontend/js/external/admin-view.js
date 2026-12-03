/**
 * =========================================================
 * EXTERNAL ADMIN VIEW MODULE
 * frontend/js/external/admin-view.js
 * Implements Section 5: Admin Dashboard, Course Assignment,
 * Audit Logs & Excel Export
 * =========================================================
 */

import ApiService from "../api.js";
import { store } from "../state.js";
import {
    escapeHtml,
    filterAndSortHrEmployees,
    groupAndEnrichAuditLogs,
    filterAndSortAuditGroups
} from "../analytics-helpers.js";
import {
    getHrStatusMeta,
    renderAdminStatusOptions,
    renderWarningStepperHtml,
} from "../warning-ui.js";

export class ExternalAdminView {
    static async render(container, user) {
        container.innerHTML = `
            <div class="page-header">
                <div>
                    <h1 class="page-title">HR & Admin Management Portal</h1>
                    <p style="font-size: 0.85rem; color: var(--neutral-500); margin-top: 2px;">
                        Organization-wide learning progress, assignment controls, audit trail, and exports.
                    </p>
                </div>
                <div class="page-actions">
                    <button id="btn-export-excel" class="btn btn-outline">
                        <span>📊</span>
                        <span>Export to Excel</span>
                    </button>
                    <button id="btn-open-assign-modal" class="btn btn-primary">
                        <span>➕</span>
                        <span>Assign New Course</span>
                    </button>
                </div>
            </div>

            <!-- Admin Overview Metrics (Section 5.1) -->
            <div class="stats-grid" id="admin-stats-container">
                <div class="stat-card">
                    <span class="stat-label">Total Employees</span>
                    <span class="stat-value" id="admin-stat-employees">--</span>
                    <span class="stat-meta">Active learners</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Total Assignments</span>
                    <span class="stat-value" id="admin-stat-assignments">--</span>
                    <span class="stat-meta">Enrolled courses</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">In Progress</span>
                    <span class="stat-value" id="admin-stat-inprogress" style="color: var(--primary);">--</span>
                    <span class="stat-meta">Active coursework</span>
                </div>
                <div class="stat-card warning-alert">
                    <span class="stat-label" style="color: #b45309;">⚠️ Warnings (1-3)</span>
                    <span class="stat-value" id="admin-stat-warnings" style="color: #d97706;">--</span>
                    <span class="stat-meta" id="admin-stat-warnings-meta" style="color: #b45309;">W1: 0 • W2: 0 • W3: 0</span>
                </div>
                <div class="stat-card risk-alert">
                    <span class="stat-label" style="color: #b91c1c;">🚨 On Risk (Final)</span>
                    <span class="stat-value" id="admin-stat-onrisk" style="color: #b91c1c;">--</span>
                    <span class="stat-meta" style="color: #dc2626;">Escalated after 3 warnings</span>
                </div>
                <div class="stat-card cert-highlight">
                    <span class="stat-label" style="color: #15803d;">Certified</span>
                    <span class="stat-value" id="admin-stat-certified" style="color: #15803d;">--</span>
                    <span class="stat-meta">Passed certifications</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Upcoming Exams</span>
                    <span class="stat-value" id="admin-stat-exams" style="color: #b45309;">--</span>
                    <span class="stat-meta">Scheduled within 30 days</span>
                </div>
            </div>

            <!-- Tabbed Views: Assignments vs Audit Logs -->
            <div class="card-container">
                <div class="card-header-bar">
                    <div style="display: flex; gap: 8px;">
                        <button id="tab-btn-assignments" class="btn btn-sm btn-primary">Course Enrollments</button>
                        <button id="tab-btn-audit" class="btn btn-sm btn-outline">Audit History Trail</button>
                    </div>

                    <!-- Search & Filter Controls (Section 5.5) -->
                    <div class="filter-bar" id="admin-filter-bar" style="flex-wrap: wrap;">
                        <select id="filter-admin-status" class="form-select" style="width: 155px; padding: 0.45rem;">
                            <option value="">All HR Status</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Warnings">All Warnings (1-3)</option>
                            <option value="Warning 1">Warning 1 (Day 1)</option>
                            <option value="Warning 2">Warning 2 (Day 2)</option>
                            <option value="Warning 3">Warning 3 (Day 3)</option>
                            <option value="On Risk">On Risk (Final)</option>
                            <option value="Certified">Certified</option>
                        </select>
                        <select id="filter-course-status" class="form-select" style="width: 135px; padding: 0.45rem;">
                            <option value="">All Progress</option>
                            <option value="Not Started">Not Started</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                        </select>
                        <select id="filter-cert-code" class="form-select" style="width: 145px; padding: 0.45rem;">
                            <option value="">All Certificates</option>
                        </select>
                        <div style="display: flex; align-items: center; gap: 4px;">
                            <input type="date" id="filter-hr-date" class="form-input" title="Filter by Exam Date or Certified Date" style="width: 140px; padding: 0.4rem 0.5rem; font-size: 0.8rem;" />
                            <button type="button" id="filter-hr-date-clear" class="btn btn-sm btn-outline hidden" style="padding: 0.35rem 0.5rem;">Clear</button>
                        </div>
                        <select id="filter-hr-sort" class="form-select" style="width: 165px; padding: 0.45rem;">
                            <option value="name-asc">Sort: Name (A–Z)</option>
                            <option value="name-desc">Sort: Name (Z–A)</option>
                            <option value="exam-asc">Sort: Exam (Soonest)</option>
                            <option value="exam-desc">Sort: Exam (Latest)</option>
                            <option value="cert-desc">Sort: Certified (Newest)</option>
                            <option value="progress-desc">Sort: Progress (High)</option>
                        </select>
                        <input 
                            type="text" 
                            id="search-input" 
                            class="search-input" 
                            placeholder="Search employee or course..." 
                        />
                    </div>

                    <!-- Audit History Filter Bar -->
                    <div class="filter-bar hidden" id="audit-filter-bar" style="flex-wrap: wrap;">
                        <input
                            type="text"
                            id="audit-search-input"
                            class="search-input"
                            placeholder="Search employee, admin, cert, reason..."
                            style="width: 230px;"
                        />
                        <select id="audit-cert-filter" class="form-select" style="width: 150px; padding: 0.45rem;">
                            <option value="">All Certificates</option>
                        </select>
                        <div style="display: flex; align-items: center; gap: 4px;">
                            <input type="date" id="audit-date-filter" class="form-input" title="Filter by modification date" style="width: 140px; padding: 0.4rem 0.5rem; font-size: 0.8rem;" />
                            <button type="button" id="audit-date-clear" class="btn btn-sm btn-outline hidden" style="padding: 0.35rem 0.5rem;">Clear</button>
                        </div>
                        <select id="audit-sort-select" class="form-select" style="width: 175px; padding: 0.45rem;">
                            <option value="date-desc">Date (Newest First)</option>
                            <option value="date-asc">Date (Oldest First)</option>
                            <option value="emp-asc">Employee (A–Z)</option>
                            <option value="emp-desc">Employee (Z–A)</option>
                            <option value="cert-asc">Certificate (A–Z)</option>
                            <option value="admin-asc">Admin (A–Z)</option>
                        </select>
                    </div>
                </div>

                <!-- Table 1: Course Enrollments (Grouped by unique employee with course dropdown) -->
                <div id="section-enrollments" class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Employee</th>
                                <th style="min-width: 230px;">Course (Select Course)</th>
                                <th>Progress %</th>
                                <th>Course Status</th>
                                <th>HR Status</th>
                                <th>Exam Date</th>
                                <th>Certified Date</th>
                                <th>Week 1</th>
                                <th>Week 2</th>
                                <th style="text-align: center;">Actions</th>
                            </tr>
                        </thead>
                        <tbody id="admin-assignments-tbody">
                            <tr><td colspan="10" style="text-align: center; padding: 2rem;">Loading enrollment records...</td></tr>
                        </tbody>
                    </table>
                </div>

                <!-- Table 2: Audit Logs (Section 3.2 & 5.4) -->
                <div id="section-audit" class="table-responsive hidden">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width: 170px;">Timestamp</th>
                                <th style="width: 160px;">Admin Identity</th>
                                <th style="width: 110px;">Assignment</th>
                                <th>Changes Recorded</th>
                                <th>Modification Reason</th>
                            </tr>
                        </thead>
                        <tbody id="admin-audit-tbody">
                            <tr><td colspan="5" style="text-align: center; padding: 2rem;">Loading audit trail...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Modals Container -->
            <div id="admin-modal-container"></div>
        `;

        await this.loadDashboardStats(container);
        await this.loadAssignments(container);
        this.attachListeners(container, user);
    }

    static async loadDashboardStats(container) {
        try {
            const stats = await ApiService.getAdminDashboard();
            container.querySelector("#admin-stat-employees").textContent = stats.total_employees;
            container.querySelector("#admin-stat-assignments").textContent = stats.total_assignments;
            container.querySelector("#admin-stat-inprogress").textContent = stats.in_progress;
            const warningsEl = container.querySelector("#admin-stat-warnings");
            if (warningsEl) warningsEl.textContent = stats.total_warnings || 0;
            const warningsMetaEl = container.querySelector("#admin-stat-warnings-meta");
            if (warningsMetaEl) {
                warningsMetaEl.textContent = `W1: ${stats.warning_1 || 0} • W2: ${stats.warning_2 || 0} • W3: ${stats.warning_3 || 0}`;
            }
            container.querySelector("#admin-stat-onrisk").textContent = stats.on_risk;
            container.querySelector("#admin-stat-certified").textContent = stats.certified;
            container.querySelector("#admin-stat-exams").textContent = stats.upcoming_exams_count;
        } catch (err) {
            store.showToast("Failed to load dashboard metrics", "error");
        }
    }

    static async loadAssignments(container) {
        const adminStatus = container.querySelector("#filter-admin-status").value;
        const courseStatus = container.querySelector("#filter-course-status").value;
        const certCode = container.querySelector("#filter-cert-code")?.value || "";
        const dateStr = container.querySelector("#filter-hr-date")?.value || "";
        const sortBy = container.querySelector("#filter-hr-sort")?.value || "name-asc";
        const search = container.querySelector("#search-input").value.trim();

        try {
            const assignments = await ApiService.getAdminAssignments({
                admin_status: adminStatus || undefined,
                course_status: courseStatus || undefined,
                search: search || undefined
            });

            // Populate certificate filter dropdowns once if only default option exists
            const certCodes = Array.from(new Set(
                assignments.map(a => a.course ? a.course.course_code : "").filter(Boolean)
            )).sort();
            const populateCertSelect = (sel) => {
                if (!sel || sel.options.length > 1) return;
                certCodes.forEach(code => {
                    const opt = document.createElement("option");
                    opt.value = code;
                    opt.textContent = code;
                    sel.appendChild(opt);
                });
            };
            populateCertSelect(container.querySelector("#filter-cert-code"));
            populateCertSelect(container.querySelector("#audit-cert-filter"));

            const tbody = container.querySelector("#admin-assignments-tbody");
            if (assignments.length === 0) {
                tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; padding: 2rem; color: var(--neutral-500);">No matching course records found.</td></tr>`;
                return;
            }

            // Group assignments by unique employee so an employee is listed once (not in multiple rows)
            const employeeMap = new Map();
            for (const a of assignments) {
                const empId = a.employee ? a.employee.employee_id : "UNKNOWN";
                if (!employeeMap.has(empId)) {
                    employeeMap.set(empId, {
                        employee: a.employee,
                        assignments: []
                    });
                }
                employeeMap.get(empId).assignments.push(a);
            }

            const uniqueEmployees = filterAndSortHrEmployees(
                Array.from(employeeMap.values()),
                { search, certCode, dateStr, sortBy }
            );

            if (uniqueEmployees.length === 0) {
                tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; padding: 2rem; color: var(--neutral-500);">No matching course records found.</td></tr>`;
                return;
            }

            tbody.innerHTML = uniqueEmployees.map(empData => {
                const emp = empData.employee;
                const empId = emp ? emp.employee_id : "";
                const targetAsgn = (certCode
                    ? empData.assignments.find(a => a.course && a.course.course_code === certCode)
                    : null) || empData.assignments[0];

                return `
                    <tr id="ext-row-emp-${empId}" data-emp-id="${empId}">
                        <td>
                            <strong>${emp ? emp.name : 'N/A'}</strong>
                            <div style="font-size: 0.72rem; color: var(--neutral-500);">${empId} • ${emp ? emp.email : ''}</div>
                        </td>
                        <td>
                            <select class="ext-table-course-select form-select" data-emp-id="${empId}" style="width: 100%; max-width: 260px; padding: 4px 8px; font-size: 0.78rem; font-weight: 600; cursor: pointer;">
                                ${empData.assignments.map(a => {
                                    const hrMeta = getHrStatusMeta(a.admin_status);
                                    const flag = (hrMeta.isWarning || hrMeta.isRisk) ? ` [${hrMeta.shortLabel}]` : "";
                                    return `
                                        <option value="${a.id}" ${a.id === targetAsgn.id ? 'selected' : ''}>
                                            ${a.course ? a.course.course_code : 'Course'} - ${a.course ? a.course.course_name : a.certification_name} (${a.progress_percentage}%)${flag}
                                        </option>
                                    `;
                                }).join("")}
                            </select>
                        </td>
                        <td class="ext-cell-progress">
                            <!-- Filled dynamically -->
                        </td>
                        <td class="ext-cell-course-status">
                            <!-- Filled dynamically -->
                        </td>
                        <td class="ext-cell-admin-status">
                            <!-- Filled dynamically -->
                        </td>
                        <td class="ext-cell-exam-date">
                            <!-- Filled dynamically -->
                        </td>
                        <td class="ext-cell-cert-date">
                            <!-- Filled dynamically -->
                        </td>
                        <td class="ext-cell-week-1">
                            <!-- Filled dynamically -->
                        </td>
                        <td class="ext-cell-week-2">
                            <!-- Filled dynamically -->
                        </td>
                        <td style="text-align: center; white-space: nowrap;">
                            <div style="display: inline-flex; gap: 6px; align-items: center;">
                                <button class="btn btn-outline btn-sm btn-escalate-asgn" data-id="${targetAsgn.id}" data-emp-id="${empId}" title="Send next warning & notify employee">
                                    ⚠️ Warn
                                </button>
                                <button class="btn btn-outline btn-sm btn-edit-asgn" data-id="${targetAsgn.id}" data-emp-id="${empId}">
                                    ✏️ Verify / Edit
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join("");

            // Helper to update a row's details for a given assignment
            const updateRowForAssignment = (rowEl, asgn) => {
                if (!rowEl || !asgn) return;

                // Update the Verify/Edit and Escalate buttons' target assignment id
                const btnEdit = rowEl.querySelector(".btn-edit-asgn");
                if (btnEdit) {
                    btnEdit.setAttribute("data-id", asgn.id);
                }
                const btnWarn = rowEl.querySelector(".btn-escalate-asgn");
                if (btnWarn) {
                    btnWarn.setAttribute("data-id", asgn.id);
                    const meta = getHrStatusMeta(asgn.admin_status);
                    if (meta.nextStage && asgn.course_status !== "Completed") {
                        btnWarn.style.display = "inline-flex";
                        btnWarn.textContent = meta.nextStage === "On Risk" ? "🚨 Mark On Risk" : `⚠️ Send ${meta.nextStage}`;
                        btnWarn.title = `Escalate HR Status to ${meta.nextStage} and notify employee`;
                    } else {
                        btnWarn.style.display = "none";
                    }
                }

                // 1. Progress
                const cellProgress = rowEl.querySelector(".ext-cell-progress");
                if (cellProgress) {
                    const isComplete = asgn.course_status === "Completed";
                    cellProgress.innerHTML = `
                        <div class="progress-bar-wrapper">
                            <div class="progress-track" style="width: 80px;">
                                <div class="progress-fill ${isComplete ? 'completed' : ''}" style="width: ${asgn.progress_percentage || 0}%;"></div>
                            </div>
                            <span class="progress-text">${asgn.progress_percentage || 0}%</span>
                        </div>
                    `;
                }

                // 2. Course Status
                const cellCourseStatus = rowEl.querySelector(".ext-cell-course-status");
                if (cellCourseStatus) {
                    const st = asgn.course_status || "Not Started";
                    cellCourseStatus.innerHTML = `
                        <span class="status-pill ${st.toLowerCase().replace(' ', '-')}">${st}</span>
                    `;
                }

                // 3. Admin Status
                const cellAdminStatus = rowEl.querySelector(".ext-cell-admin-status");
                if (cellAdminStatus) {
                    const ast = asgn.admin_status || "In Progress";
                    const meta = getHrStatusMeta(ast);
                    cellAdminStatus.innerHTML = `
                        <span class="status-pill ${meta.cssClass}" title="${meta.label}">
                            ${meta.icon}${ast}
                        </span>
                    `;
                }

                // 4. Planned Exam
                const cellExam = rowEl.querySelector(".ext-cell-exam-date");
                if (cellExam) {
                    cellExam.innerHTML = asgn.exam_date ? asgn.exam_date : `<span style="color: var(--neutral-400);">-</span>`;
                }

                // 5. Certified Date
                const cellCert = rowEl.querySelector(".ext-cell-cert-date");
                if (cellCert) {
                    cellCert.innerHTML = asgn.certified_date ? asgn.certified_date : `<span style="color: var(--neutral-400);">-</span>`;
                }

                // 6. Week 1 and Week 2
                let w1 = "-";
                let w2 = "-";
                if (asgn.progress_history) {
                    for (const h of asgn.progress_history) {
                        if (h.reporting_period && h.reporting_period.toLowerCase().includes("week 1") && w1 === "-") {
                            w1 = `${h.progress_percentage}%`;
                        }
                        if (h.reporting_period && h.reporting_period.toLowerCase().includes("week 2") && w2 === "-") {
                            w2 = `${h.progress_percentage}%`;
                        }
                    }
                }
                const cellW1 = rowEl.querySelector(".ext-cell-week-1");
                if (cellW1) cellW1.textContent = w1;

                const cellW2 = rowEl.querySelector(".ext-cell-week-2");
                if (cellW2) cellW2.textContent = w2;
            };

            // Initialize each unique employee row with the selected/target course
            uniqueEmployees.forEach(empData => {
                const empId = empData.employee ? empData.employee.employee_id : "";
                const row = container.querySelector(`#ext-row-emp-${empId}`);
                const targetAsgn = (certCode
                    ? empData.assignments.find(a => a.course && a.course.course_code === certCode)
                    : null) || empData.assignments[0];
                if (row && targetAsgn) {
                    updateRowForAssignment(row, targetAsgn);
                }
            });

            // Listen for course selection changes within each employee row
            const courseSelects = container.querySelectorAll(".ext-table-course-select");
            courseSelects.forEach(sel => {
                sel.addEventListener("change", (e) => {
                    const selectedAsgnId = parseInt(e.target.value);
                    const empId = sel.getAttribute("data-emp-id");
                    const empData = employeeMap.get(empId);
                    if (empData) {
                        const asgn = empData.assignments.find(a => a.id === selectedAsgnId);
                        const row = container.querySelector(`#ext-row-emp-${empId}`);
                        if (asgn && row) {
                            updateRowForAssignment(row, asgn);
                        }
                    }
                });
            });

            // Attach inline edit & warning escalation handlers
            tbody.querySelectorAll(".btn-edit-asgn").forEach(btn => {
                btn.addEventListener("click", () => {
                    const id = parseInt(btn.getAttribute("data-id"));
                    const asgn = assignments.find(x => x.id === id);
                    const currentUser = store.getState().currentUser;
                    this.openEditModal(container, asgn, currentUser);
                });
            });

            tbody.querySelectorAll(".btn-escalate-asgn").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const id = parseInt(btn.getAttribute("data-id"));
                    const asgn = assignments.find(x => x.id === id);
                    const currentUser = store.getState().currentUser;
                    if (!asgn || !currentUser) return;
                    const meta = getHrStatusMeta(asgn.admin_status);
                    if (!meta.nextStage) return;

                    try {
                        await ApiService.escalateAssignment(asgn.id, {
                            administrator_id: currentUser.employee_id,
                            administrator_name: currentUser.name,
                            reason: `HR issued ${meta.nextStage} and notified employee to update progress.`,
                        });
                        store.showToast(
                            `${asgn.employee ? asgn.employee.name : 'Employee'} escalated to ${meta.nextStage} and notified.`,
                            "info"
                        );
                        await this.loadDashboardStats(container);
                        await this.loadAssignments(container);
                    } catch (err) {
                        store.showToast(err.message, "error");
                    }
                });
            });

        } catch (err) {
            store.showToast("Failed to fetch assignment list", "error");
        }
    }

    static cachedAuditGroups = [];

    static renderAuditRows(container) {
        const tbody = container.querySelector("#admin-audit-tbody");
        if (!tbody) return;

        if (!this.cachedAuditGroups || this.cachedAuditGroups.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 2rem; color: var(--neutral-500);">No administrative changes recorded yet.</td></tr>`;
            return;
        }

        const search = container.querySelector("#audit-search-input")?.value || "";
        const certCode = container.querySelector("#audit-cert-filter")?.value || "";
        const dateStr = container.querySelector("#audit-date-filter")?.value || "";
        const sortBy = container.querySelector("#audit-sort-select")?.value || "date-desc";

        const filteredGroups = filterAndSortAuditGroups(this.cachedAuditGroups, {
            search,
            certCode,
            dateStr,
            sortBy
        });

        if (filteredGroups.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 2rem; color: var(--neutral-500);">No audit records match the selected filters.</td></tr>`;
            return;
        }

        tbody.innerHTML = filteredGroups.map(g => {
            const changesHtml = g.changes.map(c => {
                const orig = (c.original_value !== null && c.original_value !== undefined && c.original_value !== '') ? c.original_value : 'None';
                const upd = (c.updated_value !== null && c.updated_value !== undefined && c.updated_value !== '') ? c.updated_value : 'None';
                const origDisplay = c.field_name === 'progress_percentage' ? `${orig}%` : orig;
                const updDisplay = c.field_name === 'progress_percentage' ? `${upd}%` : upd;

                return `
                    <div style="margin-bottom: 5px; font-size: 0.82rem; line-height: 1.4;">
                        <span style="font-family: monospace; font-size: 0.76rem; background: var(--neutral-100); color: var(--neutral-800); padding: 2px 6px; border-radius: 4px; font-weight: 600;">${c.field_name}</span>: 
                        <span style="color: var(--neutral-400); text-decoration: line-through; margin-left: 4px;">${origDisplay}</span>
                        <span style="color: var(--neutral-500); margin: 0 4px;">&rarr;</span>
                        <strong style="color: var(--primary);">${updDisplay}</strong>
                    </div>
                `;
            }).join("");

            return `
                <tr>
                    <td style="font-size: 0.8rem; color: var(--neutral-600); white-space: nowrap; vertical-align: top;">
                        ${new Date(g.timestamp).toLocaleString()}
                    </td>
                    <td style="vertical-align: top;">
                        <strong>${escapeHtml(g.administrator_name)}</strong>
                        <span style="font-size: 0.72rem; color: var(--neutral-500); display: block;">(${escapeHtml(g.administrator_id)})</span>
                    </td>
                    <td style="vertical-align: top;">
                        <code>#${g.assignment_id}</code>
                        ${g.employee_name ? `<div style="font-size: 0.76rem; font-weight: 600; color: var(--neutral-800); margin-top: 2px;">${escapeHtml(g.employee_name)}</div>` : ''}
                        ${g.course_code ? `<span style="display: inline-block; font-size: 0.68rem; font-weight: 600; background: var(--primary-light); color: var(--primary); padding: 1px 6px; border-radius: 4px; margin-top: 2px;">${escapeHtml(g.course_code)}</span>` : ''}
                    </td>
                    <td style="vertical-align: top;">
                        ${changesHtml}
                    </td>
                    <td style="max-width: 250px; font-size: 0.82rem; color: var(--neutral-700); vertical-align: top;">
                        ${escapeHtml(g.reason || '-')}
                    </td>
                </tr>
            `;
        }).join("");
    }

    static async loadAuditLogs(container) {
        try {
            const [logs, assignments] = await Promise.all([
                ApiService.getAuditLogs(),
                ApiService.getAdminAssignments().catch(() => [])
            ]);

            const auditCertSel = container.querySelector("#audit-cert-filter");
            if (auditCertSel && auditCertSel.options.length <= 1) {
                const certCodes = Array.from(new Set(
                    assignments.map(a => a.course ? a.course.course_code : "").filter(Boolean)
                )).sort();
                certCodes.forEach(code => {
                    const opt = document.createElement("option");
                    opt.value = code;
                    opt.textContent = code;
                    auditCertSel.appendChild(opt);
                });
            }

            this.cachedAuditGroups = groupAndEnrichAuditLogs(logs || [], assignments);
            this.renderAuditRows(container);
        } catch (err) {
            store.showToast("Failed to load audit logs", "error");
        }
    }

    static attachListeners(container, user) {
        // Tab switching
        const tabBtnAsgn = container.querySelector("#tab-btn-assignments");
        const tabBtnAudit = container.querySelector("#tab-btn-audit");
        const secAsgn = container.querySelector("#section-enrollments");
        const secAudit = container.querySelector("#section-audit");
        const filterBar = container.querySelector("#admin-filter-bar");
        const auditFilterBar = container.querySelector("#audit-filter-bar");

        tabBtnAsgn.addEventListener("click", () => {
            tabBtnAsgn.className = "btn btn-sm btn-primary";
            tabBtnAudit.className = "btn btn-sm btn-outline";
            secAsgn.classList.remove("hidden");
            secAudit.classList.add("hidden");
            filterBar.classList.remove("hidden");
            auditFilterBar.classList.add("hidden");
            this.loadAssignments(container);
        });

        tabBtnAudit.addEventListener("click", () => {
            tabBtnAudit.className = "btn btn-sm btn-primary";
            tabBtnAsgn.className = "btn btn-sm btn-outline";
            secAsgn.classList.add("hidden");
            secAudit.classList.remove("hidden");
            filterBar.classList.add("hidden");
            auditFilterBar.classList.remove("hidden");
            this.loadAuditLogs(container);
        });

        // HR Search & Filter change events
        const filterAdmin = container.querySelector("#filter-admin-status");
        const filterCourse = container.querySelector("#filter-course-status");
        const filterCert = container.querySelector("#filter-cert-code");
        const filterDate = container.querySelector("#filter-hr-date");
        const filterDateClear = container.querySelector("#filter-hr-date-clear");
        const filterSort = container.querySelector("#filter-hr-sort");
        const searchInput = container.querySelector("#search-input");

        filterAdmin.addEventListener("change", () => this.loadAssignments(container));
        filterCourse.addEventListener("change", () => this.loadAssignments(container));
        filterCert.addEventListener("change", () => this.loadAssignments(container));
        filterSort.addEventListener("change", () => this.loadAssignments(container));
        searchInput.addEventListener("input", () => this.loadAssignments(container));
        filterDate.addEventListener("change", () => {
            filterDateClear.classList.toggle("hidden", !filterDate.value);
            this.loadAssignments(container);
        });
        filterDateClear.addEventListener("click", () => {
            filterDate.value = "";
            filterDateClear.classList.add("hidden");
            this.loadAssignments(container);
        });

        // Audit Search & Filter change events
        const auditSearch = container.querySelector("#audit-search-input");
        const auditCert = container.querySelector("#audit-cert-filter");
        const auditDate = container.querySelector("#audit-date-filter");
        const auditDateClear = container.querySelector("#audit-date-clear");
        const auditSort = container.querySelector("#audit-sort-select");

        auditSearch.addEventListener("input", () => this.renderAuditRows(container));
        auditCert.addEventListener("change", () => this.renderAuditRows(container));
        auditSort.addEventListener("change", () => this.renderAuditRows(container));
        auditDate.addEventListener("change", () => {
            auditDateClear.classList.toggle("hidden", !auditDate.value);
            this.renderAuditRows(container);
        });
        auditDateClear.addEventListener("click", () => {
            auditDate.value = "";
            auditDateClear.classList.add("hidden");
            this.renderAuditRows(container);
        });

        // Excel Export Button (Section 5.6)
        container.querySelector("#btn-export-excel").addEventListener("click", () => {
            window.location.href = ApiService.getExcelExportUrl();
            store.showToast("Exporting Excel file matching existing spreadsheet schema...", "info");
        });

        // Assign Course Button
        container.querySelector("#btn-open-assign-modal").addEventListener("click", () => {
            this.openAssignModal(container, user);
        });
    }

    /**
     * Section 5.3: Course Assignment with Duplicate Prevention
     */
    static async openAssignModal(container, adminUser) {
        const modalContainer = container.querySelector("#admin-modal-container");
        const [employees, courses] = await Promise.all([
            ApiService.getAdminEmployees(),
            ApiService.getMasterCourses()
        ]);

        modalContainer.innerHTML = `
            <div class="modal-backdrop">
                <div class="modal-card">
                    <div class="modal-header">
                        <h3 class="modal-title">Assign Course to Employee</h3>
                        <button type="button" class="modal-close-btn" id="modal-close-btn">&times;</button>
                    </div>
                    <form id="assign-course-form">
                        <div class="modal-body">
                            <div class="form-group">
                                <label class="form-label" for="assign-emp-id">Select Employee <span class="required">*</span></label>
                                <select id="assign-emp-id" class="form-select" required>
                                    <option value="">-- Choose Employee --</option>
                                    ${employees.map(e => `
                                        <option value="${e.id}">${e.name} (${e.employee_id}) - ${e.department || 'Engineering'}</option>
                                    `).join("")}
                                </select>
                            </div>

                            <div class="form-group">
                                <label class="form-label" for="assign-course-id">Select Course <span class="required">*</span></label>
                                <select id="assign-course-id" class="form-select" required>
                                    <option value="">-- Choose Course --</option>
                                    ${courses.map(c => `
                                        <option value="${c.id}">${c.course_code} - ${c.course_name}</option>
                                    `).join("")}
                                </select>
                            </div>

                            <div class="form-group">
                                <label class="form-label" for="assign-exam-date">Target Planned Exam Date</label>
                                <input type="date" id="assign-exam-date" class="form-input" />
                            </div>

                            <div class="form-group">
                                <label class="form-label" for="assign-admin-status">Initial Admin Status</label>
                                <select id="assign-admin-status" class="form-select">
                                    <option value="In Progress" selected>In Progress</option>
                                    <option value="Warning 1">⚠️ Warning 1 (Day 1)</option>
                                </select>
                                <div class="form-hint">Escalation follows: Warning 1 &rarr; Warning 2 &rarr; Warning 3 &rarr; On Risk</div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-outline" id="modal-cancel-btn">Cancel</button>
                            <button type="submit" class="btn btn-primary">Confirm Assignment</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        const closeModal = () => { modalContainer.innerHTML = ""; };
        modalContainer.querySelector("#modal-close-btn").addEventListener("click", closeModal);
        modalContainer.querySelector("#modal-cancel-btn").addEventListener("click", closeModal);

        const form = modalContainer.querySelector("#assign-course-form");
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const empId = parseInt(modalContainer.querySelector("#assign-emp-id").value);
            const crsId = parseInt(modalContainer.querySelector("#assign-course-id").value);
            const examVal = modalContainer.querySelector("#assign-exam-date").value || null;
            const adminStatusVal = modalContainer.querySelector("#assign-admin-status").value;

            try {
                await ApiService.assignCourse({
                    employee_id: empId,
                    course_id: crsId,
                    exam_date: examVal,
                    admin_status: adminStatusVal
                });

                store.showToast("Course successfully assigned!", "success");
                closeModal();
                await this.loadDashboardStats(container);
                await this.loadAssignments(container);
            } catch (err) {
                // Catches duplicate assignment error directly from backend
                store.showToast(err.message, "error");
            }
        });
    }

    /**
     * Section 3.2 & 5.4: Administrative Progress Modification with Mandatory Audit Logging
     */
    static openEditModal(container, assignment, adminUser) {
        const modalContainer = container.querySelector("#admin-modal-container");

        modalContainer.innerHTML = `
            <div class="modal-backdrop">
                <div class="modal-card">
                    <div class="modal-header">
                        <div>
                            <h3 class="modal-title">Administrative Verification & Modification</h3>
                            <div style="font-size: 0.75rem; color: var(--neutral-500); margin-top: 2px;">
                                Editing: ${assignment.employee.name} (${assignment.course.course_code})
                            </div>
                        </div>
                        <button type="button" class="modal-close-btn" id="modal-close-btn">&times;</button>
                    </div>
                    <form id="admin-modify-form">
                        <div class="modal-body">
                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                                <div class="form-group">
                                    <label class="form-label" for="edit-course-status">Course Progress Status</label>
                                    <select id="edit-course-status" class="form-select">
                                        <option value="Not Started" ${assignment.course_status === 'Not Started' ? 'selected' : ''}>Not Started</option>
                                        <option value="In Progress" ${assignment.course_status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                                        <option value="Completed" ${assignment.course_status === 'Completed' ? 'selected' : ''}>Completed</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label class="form-label" for="edit-progress-pct">Progress Percentage (%)</label>
                                    <input type="number" id="edit-progress-pct" class="form-input" min="0" max="100" value="${assignment.progress_percentage}" />
                                </div>
                            </div>

                            <!-- Overall Administrative Status (Sequential Warning 1 -> 2 -> 3 -> On Risk) -->
                            <div class="form-group">
                                <label class="form-label" for="edit-admin-status">Overall Administrative Status (HR Status)</label>
                                <select id="edit-admin-status" class="form-select">
                                    ${renderAdminStatusOptions(assignment.admin_status)}
                                </select>
                                ${renderWarningStepperHtml(assignment.admin_status)}
                                <div class="form-hint" style="margin-top: 4px;">
                                    Daily sequence: Day 1 Warning 1 &rarr; Day 2 Warning 2 &rarr; Day 3 Warning 3 &rarr; Final On Risk. Employee is automatically notified on each warning.
                                </div>
                            </div>

                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                                <div class="form-group">
                                    <label class="form-label" for="edit-exam-date">Planned Exam Date</label>
                                    <input type="date" id="edit-exam-date" class="form-input" value="${assignment.exam_date || ''}" />
                                </div>
                                <div class="form-group">
                                    <label class="form-label" for="edit-cert-date">Certified Date</label>
                                    <input type="date" id="edit-cert-date" class="form-input" value="${assignment.certified_date || ''}" />
                                </div>
                            </div>

                            <!-- Mandatory Audit Rationale (Section 3.2 & 5.4) -->
                            <div class="form-group" style="background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0;">
                                <label class="form-label" for="edit-audit-reason" style="color: #0f172a;">
                                    Modification Reason & Audit Note <span class="required">*</span>
                                </label>
                                <textarea 
                                    id="edit-audit-reason" 
                                    class="form-textarea" 
                                    rows="2" 
                                    placeholder="Explain why this administrative change is being recorded..." 
                                    required
                                ></textarea>
                                <div class="form-hint">
                                    Audited under Admin: <strong>${adminUser.name} (${adminUser.employee_id})</strong>
                                </div>
                            </div>
                        </div>

                        <div class="modal-footer">
                            <button type="button" class="btn btn-outline" id="modal-cancel-btn">Cancel</button>
                            <button type="submit" class="btn btn-primary">Save & Audit Record</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        const closeModal = () => { modalContainer.innerHTML = ""; };
        modalContainer.querySelector("#modal-close-btn").addEventListener("click", closeModal);
        modalContainer.querySelector("#modal-cancel-btn").addEventListener("click", closeModal);

        const form = modalContainer.querySelector("#admin-modify-form");
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const reason = modalContainer.querySelector("#edit-audit-reason").value.trim();
            if (!reason) {
                store.showToast("Please provide a reason for the audit trail.", "error");
                return;
            }

            try {
                await ApiService.modifyAssignment(assignment.id, {
                    course_status: modalContainer.querySelector("#edit-course-status").value,
                    progress_percentage: parseInt(modalContainer.querySelector("#edit-progress-pct").value),
                    admin_status: modalContainer.querySelector("#edit-admin-status").value,
                    exam_date: modalContainer.querySelector("#edit-exam-date").value || null,
                    certified_date: modalContainer.querySelector("#edit-cert-date").value || null,
                    administrator_id: adminUser.employee_id,
                    administrator_name: adminUser.name,
                    reason: reason
                });

                store.showToast("Assignment record updated and logged to audit trail!", "success");
                closeModal();
                await this.loadDashboardStats(container);
                await this.loadAssignments(container);
            } catch (err) {
                store.showToast(err.message, "error");
            }
        });
    }
}
