/**
 * =========================================================
 * EXTERNAL MANAGING DIRECTOR (MD) ANALYTICS VIEW
 * frontend/js/external/md-view.js
 * Standalone Executive Analytics View matching corporate
 * External Dashboard design with clickable metric popups.
 * =========================================================
 */

import ApiService from "../api.js";
import { store } from "../state.js";
import {
    escapeHtml,
    isCertDone,
    getCertTitle,
    buildMdAnalyticsData,
    getMetricPopupData
} from "../analytics-helpers.js";

export class ExternalMdView {
    static async render(container, user) {
        container.innerHTML = `
            <div style="text-align: center; padding: 4rem; color: #e2e8f0;">
                <div style="font-size: 1.4rem; margin-bottom: 8px;">Loading Executive Learning &amp; Certification Analytics...</div>
            </div>
        `;

        try {
            const [assignments, employees, masterCourses] = await Promise.all([
                ApiService.getAdminAssignments(),
                ApiService.getAdminEmployees().catch(() => []),
                ApiService.getMasterCourses().catch(() => [])
            ]);

            const { employeeRows, certStats, deptStats, totals } = buildMdAnalyticsData(
                assignments,
                employees,
                masterCourses
            );

            const mdState = {
                statusFilter: "all",
                deptFilter: "",
                searchQuery: "",
                expandedCerts: new Set(certStats.filter(c => c.doneList.length > 0).map(c => c.code)),
                expandedEmps: new Set()
            };

            const buildDonutSvg = () => {
                const radius = 42;
                const circumference = 2 * Math.PI * radius;
                const segments = [
                    { label: "Certified / Done", count: totals.totalCertDone, color: "#10b981", filter: "certified" },
                    { label: "In Progress", count: totals.totalInProgress, color: "#3b82f6", filter: "in-progress" },
                    { label: "On Risk", count: totals.totalOnRisk, color: "#ef4444", filter: "on-risk" },
                    { label: "Not Started", count: totals.totalNotStarted, color: "#cbd5e1", filter: "not-started" }
                ];

                let offset = 0;
                const circles = totals.totalEnrollments === 0
                    ? `<circle cx="56" cy="56" r="${radius}" fill="none" stroke="#e2e8f0" stroke-width="14"></circle>`
                    : segments.map(seg => {
                        if (seg.count === 0) return "";
                        const dash = (seg.count / totals.totalEnrollments) * circumference;
                        const circle = `<circle cx="56" cy="56" r="${radius}" fill="none" stroke="${seg.color}" stroke-width="14" stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 56 56)"></circle>`;
                        offset += dash;
                        return circle;
                    }).join("");

                return {
                    svg: `
                        <svg width="112" height="112" viewBox="0 0 112 112" aria-label="Enrollment Status Distribution" style="flex-shrink: 0;">
                            <circle cx="56" cy="56" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="14"></circle>
                            ${circles}
                            <text x="56" y="53" text-anchor="middle" font-size="16" font-weight="700" fill="#0f172a">${totals.overallAvgProgress}%</text>
                            <text x="56" y="67" text-anchor="middle" font-size="8.5" font-weight="600" fill="#64748b">AVG DONE</text>
                        </svg>
                    `,
                    segments
                };
            };

            const donut = buildDonutSvg();

            container.innerHTML = `
                <!-- 1. Standalone Corporate Page Header -->
                <div class="page-header">
                    <div>
                        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                            <h1 class="page-title">Executive Learning &amp; Certification Analytics</h1>
                            <span style="background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; font-size: 0.72rem; font-weight: 700; padding: 3px 10px; border-radius: 999px;">
                                MD &bull; Analytics Only
                            </span>
                        </div>
                        <p>
                            Organization-wide view of completed certifications, risk alerts, and team progress. Click any metric card to view employees and their certifications.
                        </p>
                    </div>
                    <div class="page-actions">
                        <button type="button" id="ext-md-expand-all" class="btn btn-outline btn-sm">Expand All Rows</button>
                        <button type="button" id="ext-md-refresh" class="btn btn-primary btn-sm">Refresh Data</button>
                    </div>
                </div>

                <!-- 2. Clickable KPI Metric Cards (Standalone .stats-grid design, 5-across on desktop) -->
                <div class="stats-grid" id="ext-md-kpi-grid" style="grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));">
                    <button type="button" class="stat-card cert-highlight" data-ext-kpi="certified" style="text-align: left; cursor: pointer;" title="Click to view employees and certifications">
                        <span class="stat-label" style="color: #15803d;">Certifications Done</span>
                        <span class="stat-value" style="color: #15803d;">${totals.totalCertDone}</span>
                        <span class="stat-meta">${totals.certifiedEmployeesCount} of ${employeeRows.length} employees &bull; ${totals.certRate}% rate</span>
                    </button>
                    <button type="button" class="stat-card" data-ext-kpi="all" style="text-align: left; cursor: pointer;" title="Click to view all employees and certifications">
                        <span class="stat-label" style="color: var(--primary);">Avg. Completion</span>
                        <span class="stat-value" style="color: var(--primary);">${totals.overallAvgProgress}%</span>
                        <span class="stat-meta">Across ${totals.totalEnrollments} enrollments (${totals.totalVerifiedCert} verified)</span>
                    </button>
                    <button type="button" class="stat-card" data-ext-kpi="in-progress" style="text-align: left; cursor: pointer;" title="Click to view In Progress learners">
                        <span class="stat-label">In Progress</span>
                        <span class="stat-value" style="color: #0284c7;">${totals.totalInProgress}</span>
                        <span class="stat-meta">Active coursework underway</span>
                    </button>
                    <button type="button" class="stat-card risk-alert" data-ext-kpi="on-risk" style="text-align: left; cursor: pointer;" title="Click to view On-Risk alerts">
                        <span class="stat-label" style="color: #b91c1c;">On Risk Alerts</span>
                        <span class="stat-value" style="color: #b91c1c;">${totals.totalOnRisk}</span>
                        <span class="stat-meta" style="color: #dc2626;">Stalled or close exam date</span>
                    </button>
                    <button type="button" class="stat-card" data-ext-kpi="not-started" style="text-align: left; cursor: pointer;" title="Click to view Not Started enrollments">
                        <span class="stat-label">Not Started</span>
                        <span class="stat-value" style="color: var(--neutral-600);">${totals.totalNotStarted}</span>
                        <span class="stat-meta">Pending kickoff (0%)</span>
                    </button>
                </div>

                <!-- 3. Middle Analytics Row: Certifications Breakdown + Status Mix & Department Progress -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; align-items: start;">
                    <!-- Left Card: Certifications Breakdown -->
                    <div class="card-container" style="margin-bottom: 0;">
                        <div class="card-header-bar">
                            <div>
                                <div class="card-header-title">Certifications &amp; Courses Breakdown</div>
                                <div style="font-size: 0.78rem; color: var(--neutral-500);">Click any certification to expand employee names &amp; progress</div>
                            </div>
                            <span class="status-pill in-progress">${certStats.length} Certifications</span>
                        </div>
                        <div id="ext-md-cert-list" style="padding: 1.25rem 1.5rem; display: flex; flex-direction: column; gap: 12px;">
                        </div>
                    </div>

                    <!-- Right Card: Status Mix Donut & Department Completion -->
                    <div class="card-container" style="margin-bottom: 0;">
                        <div class="card-header-bar">
                            <div>
                                <div class="card-header-title">Status Mix &amp; Department Progress</div>
                                <div style="font-size: 0.78rem; color: var(--neutral-500);">Click any status or department to filter roster below</div>
                            </div>
                        </div>
                        <div style="padding: 1.25rem 1.5rem;">
                            <div style="display: flex; align-items: center; gap: 1.5rem; flex-wrap: wrap; margin-bottom: 1.25rem; padding-bottom: 1.25rem; border-bottom: 1px solid var(--neutral-200);">
                                ${donut.svg}
                                <div style="flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 6px;">
                                    ${donut.segments.map(seg => `
                                        <button type="button" class="ext-md-legend-btn" data-ext-legend="${seg.filter}" style="display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; border: 1px solid var(--neutral-200); border-radius: 6px; background: #f8fafc; cursor: pointer; font-family: inherit; font-size: 0.8rem;">
                                            <span style="display: inline-flex; align-items: center; gap: 8px; color: var(--neutral-700);">
                                                <span style="width: 10px; height: 10px; border-radius: 999px; background: ${seg.color}; display: inline-block;"></span>
                                                <span>${seg.label}</span>
                                            </span>
                                            <strong style="color: var(--neutral-900);">${seg.count}</strong>
                                        </button>
                                    `).join("")}
                                </div>
                            </div>

                            <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--neutral-500); margin-bottom: 10px;">
                                Department Completion
                            </div>
                            <div style="display: flex; flex-direction: column; gap: 8px;">
                                ${deptStats.map(d => `
                                    <button type="button" class="ext-md-dept-btn" data-ext-dept="${escapeHtml(d.department)}" style="width: 100%; text-align: left; padding: 8px 10px; border: 1px solid var(--neutral-200); border-radius: 8px; background: #ffffff; cursor: pointer; font-family: inherit;">
                                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px;">
                                            <span style="font-size: 0.82rem; font-weight: 600; color: var(--neutral-800);">${escapeHtml(d.department)}</span>
                                            <span style="font-size: 0.74rem; color: var(--neutral-500);">
                                                <strong style="color: #15803d;">${d.certDoneCount} done</strong> &bull; ${d.avgProgress}% avg
                                            </span>
                                        </div>
                                        <div class="progress-track" style="width: 100%; height: 7px;">
                                            <div class="progress-fill ${d.avgProgress === 100 ? 'completed' : ''}" style="width: ${d.avgProgress}%;"></div>
                                        </div>
                                    </button>
                                `).join("")}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 4. Bottom: Expandable Employee Roster -->
                <div class="card-container" id="ext-md-roster-panel">
                    <div class="card-header-bar" style="flex-wrap: wrap; gap: 12px;">
                        <div>
                            <div class="card-header-title">Employee Progress &amp; Certifications Done</div>
                            <div style="font-size: 0.78rem; color: var(--neutral-500);">Click any employee row to expand assigned courses and certification details</div>
                        </div>
                        <span id="ext-md-roster-count" style="font-size: 0.8rem; font-weight: 600; color: var(--neutral-600);"></span>
                    </div>

                    <div style="padding: 1rem 1.6rem; border-bottom: 1px solid var(--neutral-200); background: #f8fafc; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;" id="ext-md-status-pills">
                            <button type="button" class="btn btn-sm btn-primary" data-ext-status="all">All (${employeeRows.length})</button>
                            <button type="button" class="btn btn-sm btn-outline" data-ext-status="certified">Certifications Done (${totals.certifiedEmployeesCount})</button>
                            <button type="button" class="btn btn-sm btn-outline" data-ext-status="in-progress">In Progress</button>
                            <button type="button" class="btn btn-sm btn-outline" data-ext-status="on-risk">On Risk</button>
                            <button type="button" class="btn btn-sm btn-outline" data-ext-status="not-started">Not Started</button>
                        </div>
                        <div class="filter-bar">
                            <select id="ext-md-dept-select" class="form-select" style="width: 170px; padding: 0.45rem;">
                                <option value="">All Departments</option>
                                ${deptStats.map(d => `<option value="${escapeHtml(d.department)}">${escapeHtml(d.department)}</option>`).join("")}
                            </select>
                            <input type="text" id="ext-md-search" class="search-input" placeholder="Search name, ID, or certification..." />
                        </div>
                    </div>

                    <div class="table-responsive">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th style="width: 36px;"></th>
                                    <th>Employee</th>
                                    <th>Certifications Done</th>
                                    <th>Courses</th>
                                    <th style="min-width: 170px;">Overall Progress</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody id="ext-md-roster-tbody">
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- 5. Metric Drill-Down Modal (Standalone design) -->
                <div id="ext-md-metric-modal" class="modal-backdrop hidden">
                    <div class="modal-card" style="max-width: 580px;">
                        <div class="modal-header">
                            <div>
                                <div class="modal-title" id="ext-md-metric-modal-title">Metric Details</div>
                                <div style="font-size: 0.78rem; color: var(--neutral-500); margin-top: 2px;" id="ext-md-metric-modal-subtitle">
                                    Employees &amp; associated certifications
                                </div>
                            </div>
                            <button type="button" class="modal-close-btn" id="ext-md-metric-modal-close">&times;</button>
                        </div>
                        <div class="modal-body" id="ext-md-metric-modal-body" style="max-height: 60vh; overflow-y: auto;">
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-outline btn-sm" id="ext-md-metric-modal-done">Close</button>
                        </div>
                    </div>
                </div>
            `;

            const renderCertList = () => {
                const certContainer = container.querySelector("#ext-md-cert-list");
                if (!certContainer) return;

                if (certStats.length === 0) {
                    certContainer.innerHTML = `<div style="padding: 1.5rem; text-align: center; color: var(--neutral-500); font-size: 0.85rem;">No certification courses found.</div>`;
                    return;
                }

                certContainer.innerHTML = certStats.map(c => {
                    const isExpanded = mdState.expandedCerts.has(c.code);
                    const total = c.total || 1;
                    const pctDone = (c.doneList.length / total) * 100;
                    const pctProg = (c.inProgressList.length / total) * 100;
                    const pctRisk = (c.onRiskList.length / total) * 100;
                    const pctNot = (c.notStartedList.length / total) * 100;

                    return `
                        <div style="border: 1px solid var(--neutral-200); border-radius: 10px; overflow: hidden; background: #ffffff;">
                            <button type="button" data-ext-toggle-cert="${escapeHtml(c.code)}" style="width: 100%; text-align: left; padding: 12px 14px; background: #f8fafc; border: none; cursor: pointer; font-family: inherit;">
                                <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px;">
                                    <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                                        <span style="font-size: 0.7rem; color: var(--neutral-500); transform: rotate(${isExpanded ? '90deg' : '0deg'}); display: inline-block; transition: transform 150ms;">&#9654;</span>
                                        <code style="background: #dbeafe; color: #1e40af; padding: 2px 7px; border-radius: 4px; font-size: 0.72rem; font-weight: 700;">${escapeHtml(c.code)}</code>
                                        <span style="font-weight: 600; color: var(--neutral-900); font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(c.certName)}</span>
                                    </div>
                                    <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0; font-size: 0.78rem;">
                                        <span class="status-pill certified">${c.doneList.length}/${c.total} Done</span>
                                        <strong style="color: var(--neutral-800);">${c.avgProgress}%</strong>
                                    </div>
                                </div>
                                <div style="height: 7px; border-radius: 999px; background: #e2e8f0; overflow: hidden; display: flex; margin-bottom: 8px;">
                                    ${c.doneList.length > 0 ? `<div style="width: ${pctDone}%; background: #10b981;"></div>` : ''}
                                    ${c.inProgressList.length > 0 ? `<div style="width: ${pctProg}%; background: #3b82f6;"></div>` : ''}
                                    ${c.onRiskList.length > 0 ? `<div style="width: ${pctRisk}%; background: #ef4444;"></div>` : ''}
                                    ${c.notStartedList.length > 0 ? `<div style="width: ${pctNot}%; background: #cbd5e1;"></div>` : ''}
                                </div>
                                <div style="display: flex; flex-wrap: wrap; gap: 12px; font-size: 0.72rem; color: var(--neutral-600);">
                                    <span><span style="display: inline-block; width: 8px; height: 8px; border-radius: 999px; background: #10b981; margin-right: 4px;"></span>Done: <strong>${c.doneList.length}</strong></span>
                                    <span><span style="display: inline-block; width: 8px; height: 8px; border-radius: 999px; background: #3b82f6; margin-right: 4px;"></span>In Progress: <strong>${c.inProgressList.length}</strong></span>
                                    <span><span style="display: inline-block; width: 8px; height: 8px; border-radius: 999px; background: #ef4444; margin-right: 4px;"></span>On Risk: <strong>${c.onRiskList.length}</strong></span>
                                    <span><span style="display: inline-block; width: 8px; height: 8px; border-radius: 999px; background: #cbd5e1; margin-right: 4px;"></span>Not Started: <strong>${c.notStartedList.length}</strong></span>
                                </div>
                            </button>

                            <div class="${isExpanded ? '' : 'hidden'}" style="padding: 12px 14px; border-top: 1px solid var(--neutral-200); display: flex; flex-direction: column; gap: 10px;">
                                <div>
                                    <div style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #047857; margin-bottom: 6px;">
                                        Certifications Done (${c.doneList.length})
                                    </div>
                                    <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                                        ${c.doneList.length > 0 ? c.doneList.map(a => {
                                            const empName = a.employee ? a.employee.name : "Unknown";
                                            const empId = a.employee ? a.employee.employee_id : "";
                                            const dateStr = a.certified_date ? ` &bull; ${a.certified_date}` : " &bull; 100%";
                                            return `
                                                <button type="button" data-ext-jump-emp="${escapeHtml(empId)}" style="border: 1px solid #bbf7d0; background: #dcfce7; color: #166534; border-radius: 999px; padding: 3px 10px; font-size: 0.74rem; font-weight: 600; cursor: pointer; font-family: inherit;">
                                                    &#10003; ${escapeHtml(empName)} (${a.progress_percentage}%${dateStr})
                                                </button>
                                            `;
                                        }).join("") : `<span style="font-size: 0.76rem; color: var(--neutral-500);">No employees have completed this certification yet.</span>`}
                                    </div>
                                </div>

                                ${c.inProgressList.length > 0 || c.onRiskList.length > 0 ? `
                                    <div>
                                        <div style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--neutral-600); margin-bottom: 6px;">
                                            In Progress &amp; On Risk (${c.inProgressList.length + c.onRiskList.length})
                                        </div>
                                        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                                            ${[...c.onRiskList, ...c.inProgressList].map(a => {
                                                const empName = a.employee ? a.employee.name : "Unknown";
                                                const empId = a.employee ? a.employee.employee_id : "";
                                                const risk = a.admin_status === "On Risk";
                                                return `
                                                    <button type="button" data-ext-jump-emp="${escapeHtml(empId)}" style="border: 1px solid ${risk ? '#fecaca' : '#bfdbfe'}; background: ${risk ? '#fee2e2' : '#eff6ff'}; color: ${risk ? '#b91c1c' : '#1d4ed8'}; border-radius: 999px; padding: 3px 10px; font-size: 0.74rem; font-weight: 600; cursor: pointer; font-family: inherit;">
                                                        ${risk ? '⚠️ ' : ''}${escapeHtml(empName)} (${a.progress_percentage}%)
                                                    </button>
                                                `;
                                            }).join("")}
                                        </div>
                                    </div>
                                ` : ''}

                                ${c.notStartedList.length > 0 ? `
                                    <div>
                                        <div style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--neutral-500); margin-bottom: 6px;">
                                            Not Started (${c.notStartedList.length})
                                        </div>
                                        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                                            ${c.notStartedList.map(a => {
                                                const empName = a.employee ? a.employee.name : "Unknown";
                                                const empId = a.employee ? a.employee.employee_id : "";
                                                return `
                                                    <button type="button" data-ext-jump-emp="${escapeHtml(empId)}" style="border: 1px solid var(--neutral-200); background: #f1f5f9; color: #64748b; border-radius: 999px; padding: 3px 10px; font-size: 0.74rem; font-weight: 600; cursor: pointer; font-family: inherit;">
                                                        ${escapeHtml(empName)} (0%)
                                                    </button>
                                                `;
                                            }).join("")}
                                        </div>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    `;
                }).join("");

                certContainer.querySelectorAll("[data-ext-toggle-cert]").forEach(btn => {
                    btn.addEventListener("click", () => {
                        const code = btn.getAttribute("data-ext-toggle-cert");
                        if (mdState.expandedCerts.has(code)) mdState.expandedCerts.delete(code);
                        else mdState.expandedCerts.add(code);
                        renderCertList();
                    });
                });

                certContainer.querySelectorAll("[data-ext-jump-emp]").forEach(chip => {
                    chip.addEventListener("click", () => {
                        const targetEmpId = chip.getAttribute("data-ext-jump-emp");
                        if (!targetEmpId) return;
                        mdState.statusFilter = "all";
                        mdState.deptFilter = "";
                        mdState.searchQuery = "";
                        mdState.expandedEmps.add(targetEmpId);
                        syncFilterUi();
                        renderRoster();
                        const rowEl = container.querySelector(`#ext-md-emp-row-${CSS.escape(targetEmpId)}`);
                        if (rowEl) rowEl.scrollIntoView({ behavior: "smooth", block: "center" });
                    });
                });
            };

            const getFilteredEmployees = () => {
                const q = mdState.searchQuery.toLowerCase();
                return employeeRows.filter(emp => {
                    if (mdState.deptFilter && emp.department !== mdState.deptFilter) return false;
                    if (mdState.statusFilter === "certified" && emp.doneList.length === 0) return false;
                    if (mdState.statusFilter === "in-progress" && emp.inProgressList.length === 0) return false;
                    if (mdState.statusFilter === "on-risk" && emp.onRiskList.length === 0) return false;
                    if (mdState.statusFilter === "not-started" && emp.notStartedList.length === 0) return false;

                    if (q) {
                        const certMatch = emp.assignments.some(a =>
                            getCertTitle(a).toLowerCase().includes(q) ||
                            (a.course && a.course.course_code.toLowerCase().includes(q)) ||
                            (a.course && a.course.course_name.toLowerCase().includes(q))
                        );
                        const selfMatch =
                            emp.name.toLowerCase().includes(q) ||
                            emp.empId.toLowerCase().includes(q) ||
                            emp.department.toLowerCase().includes(q);
                        if (!certMatch && !selfMatch) return false;
                    }
                    return true;
                });
            };

            const syncFilterUi = () => {
                container.querySelectorAll("[data-ext-status]").forEach(btn => {
                    const active = btn.getAttribute("data-ext-status") === mdState.statusFilter;
                    btn.className = active ? "btn btn-sm btn-primary" : "btn btn-sm btn-outline";
                });
                container.querySelectorAll("[data-ext-dept]").forEach(btn => {
                    const active = btn.getAttribute("data-ext-dept") === mdState.deptFilter;
                    btn.style.borderColor = active ? "var(--primary)" : "var(--neutral-200)";
                    btn.style.background = active ? "var(--primary-light)" : "#ffffff";
                });
                const deptSelect = container.querySelector("#ext-md-dept-select");
                if (deptSelect) deptSelect.value = mdState.deptFilter;
                const searchEl = container.querySelector("#ext-md-search");
                if (searchEl && searchEl.value !== mdState.searchQuery) searchEl.value = mdState.searchQuery;
            };

            const renderRoster = () => {
                const tbody = container.querySelector("#ext-md-roster-tbody");
                const countEl = container.querySelector("#ext-md-roster-count");
                const expandBtn = container.querySelector("#ext-md-expand-all");
                if (!tbody) return;

                const filtered = getFilteredEmployees();
                if (countEl) countEl.textContent = `Showing ${filtered.length} of ${employeeRows.length} employees`;

                if (expandBtn) {
                    const allVisibleExpanded = filtered.length > 0 && filtered.every(e => mdState.expandedEmps.has(e.empId));
                    expandBtn.textContent = allVisibleExpanded ? "Collapse All Rows" : "Expand All Rows";
                }

                if (filtered.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem; color: var(--neutral-500);">No employees match the selected filters.</td></tr>`;
                    return;
                }

                tbody.innerHTML = filtered.map(emp => {
                    const isExpanded = mdState.expandedEmps.has(emp.empId);
                    const statusPillClass =
                        emp.healthStatus === "On Risk" ? "on-risk" :
                        (emp.healthStatus === "All Certified" || emp.healthStatus === "Certified") ? "certified" :
                        emp.healthStatus === "In Progress" ? "in-progress" : "not-started";

                    const certPillsHtml = emp.doneList.length > 0
                        ? emp.doneList.map(a => `<span class="status-pill certified" style="font-size: 0.72rem;">&#10003; ${escapeHtml(getCertTitle(a))}</span>`).join(" ")
                        : `<span style="font-size: 0.76rem; color: var(--neutral-400);">None yet</span>`;

                    return `
                        <tr id="ext-md-emp-row-${escapeHtml(emp.empId)}" data-ext-emp-toggle="${escapeHtml(emp.empId)}" style="cursor: pointer;">
                            <td style="text-align: center;">
                                <span style="display: inline-block; font-size: 0.72rem; color: var(--neutral-500); transform: rotate(${isExpanded ? '90deg' : '0deg'}); transition: transform 150ms;">&#9654;</span>
                            </td>
                            <td>
                                <strong>${escapeHtml(emp.name)}</strong>
                                <div style="font-size: 0.72rem; color: var(--neutral-500);">${escapeHtml(emp.empId)} &bull; ${escapeHtml(emp.department)}</div>
                            </td>
                            <td>
                                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                    <span style="font-size: 0.74rem; font-weight: 700; color: ${emp.doneList.length > 0 ? '#15803d' : '#64748b'};">
                                        ${emp.doneList.length} Done:
                                    </span>
                                    ${certPillsHtml}
                                </div>
                            </td>
                            <td>
                                <strong>${emp.totalCourses}</strong>
                                <div style="font-size: 0.72rem; color: var(--neutral-500);">${emp.inProgressList.length} active &bull; ${emp.notStartedList.length} pending</div>
                            </td>
                            <td>
                                <div class="progress-bar-wrapper">
                                    <div class="progress-track" style="width: 90px;">
                                        <div class="progress-fill ${emp.avgProgress === 100 ? 'completed' : ''}" style="width: ${emp.avgProgress}%;"></div>
                                    </div>
                                    <span class="progress-text">${emp.avgProgress}%</span>
                                </div>
                            </td>
                            <td>
                                <span class="status-pill ${statusPillClass}">
                                    ${emp.healthStatus === 'On Risk' ? '⚠️ ' : ''}${escapeHtml(emp.healthStatus)}
                                </span>
                            </td>
                        </tr>
                        <tr class="${isExpanded ? '' : 'hidden'}" style="background: #f8fafc;">
                            <td colspan="6" style="padding: 1rem 1.5rem;">
                                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px;">
                                    ${emp.assignments.map(a => {
                                        const done = isCertDone(a);
                                        const risk = !done && a.admin_status === "On Risk";
                                        const code = a.course ? a.course.course_code : "COURSE";
                                        const certTitle = getCertTitle(a);
                                        const pillCls = done ? "certified" : (risk ? "on-risk" : a.course_status.toLowerCase().replace(" ", "-"));
                                        return `
                                            <div style="background: #ffffff; border: 1px solid var(--neutral-200); border-radius: 8px; padding: 12px;">
                                                <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 8px;">
                                                    <div>
                                                        <code style="background: #eff6ff; color: #1d4ed8; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; font-weight: 700;">${escapeHtml(code)}</code>
                                                        <div style="font-weight: 700; font-size: 0.84rem; color: var(--neutral-900); margin-top: 4px;">${escapeHtml(certTitle)}</div>
                                                    </div>
                                                    <span class="status-pill ${pillCls}">${done ? 'Done' : (risk ? 'On Risk' : escapeHtml(a.course_status))}</span>
                                                </div>
                                                <div class="progress-bar-wrapper" style="margin-bottom: 6px;">
                                                    <div class="progress-track" style="flex: 1;">
                                                        <div class="progress-fill ${done ? 'completed' : ''}" style="width: ${a.progress_percentage || 0}%;"></div>
                                                    </div>
                                                    <span class="progress-text">${a.progress_percentage || 0}%</span>
                                                </div>
                                                <div style="font-size: 0.74rem; color: var(--neutral-500); display: flex; flex-wrap: wrap; gap: 10px;">
                                                    <span>HR: <strong>${escapeHtml(a.admin_status)}</strong></span>
                                                    ${a.certified_date ? `<span style="color: #15803d;">Certified: <strong>${escapeHtml(a.certified_date)}</strong></span>` : ''}
                                                    ${a.exam_date && !a.certified_date ? `<span>Exam Target: <strong>${escapeHtml(a.exam_date)}</strong></span>` : ''}
                                                </div>
                                            </div>
                                        `;
                                    }).join("")}
                                </div>
                            </td>
                        </tr>
                    `;
                }).join("");

                tbody.querySelectorAll("[data-ext-emp-toggle]").forEach(row => {
                    row.addEventListener("click", () => {
                        const empId = row.getAttribute("data-ext-emp-toggle");
                        if (mdState.expandedEmps.has(empId)) mdState.expandedEmps.delete(empId);
                        else mdState.expandedEmps.add(empId);
                        renderRoster();
                    });
                });
            };

            // Metric Popup Modal
            const metricModal = container.querySelector("#ext-md-metric-modal");
            const metricTitle = container.querySelector("#ext-md-metric-modal-title");
            const metricSubtitle = container.querySelector("#ext-md-metric-modal-subtitle");
            const metricBody = container.querySelector("#ext-md-metric-modal-body");
            const closeMetricModal = () => metricModal && metricModal.classList.add("hidden");

            container.querySelector("#ext-md-metric-modal-close")?.addEventListener("click", closeMetricModal);
            container.querySelector("#ext-md-metric-modal-done")?.addEventListener("click", closeMetricModal);
            metricModal?.addEventListener("click", (e) => {
                if (e.target === metricModal) closeMetricModal();
            });

            const openMetricPopup = (metricKey) => {
                const data = getMetricPopupData(metricKey, employeeRows);
                metricTitle.textContent = `${data.title} (${data.items.length} ${data.items.length === 1 ? 'Employee' : 'Employees'})`;
                metricSubtitle.textContent = data.subtitle;

                if (data.items.length === 0) {
                    metricBody.innerHTML = `<div style="text-align: center; padding: 2rem; color: var(--neutral-500);">No employees match this metric right now.</div>`;
                } else {
                    metricBody.innerHTML = `
                        <div style="display: flex; flex-direction: column; gap: 10px;">
                            ${data.items.map(emp => `
                                <div data-ext-popup-emp="${escapeHtml(emp.empId)}" style="border: 1px solid var(--neutral-200); border-radius: 8px; padding: 10px 12px; background: #f8fafc; cursor: pointer;">
                                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                                        <div>
                                            <strong style="color: var(--neutral-900); font-size: 0.88rem;">${escapeHtml(emp.name)}</strong>
                                            <span style="font-size: 0.74rem; color: var(--neutral-500); margin-left: 6px;"><code>${escapeHtml(emp.empId)}</code> &bull; ${escapeHtml(emp.department)}</span>
                                        </div>
                                        <span style="font-size: 0.74rem; color: var(--primary); font-weight: 600;">View below &rarr;</span>
                                    </div>
                                    <div style="display: flex; flex-direction: column; gap: 5px;">
                                        ${emp.certs.map(c => {
                                            const pillCls = c.isDone ? "certified" : (c.isRisk ? "on-risk" : (c.courseStatus === "In Progress" ? "in-progress" : "not-started"));
                                            const pillTxt = c.isDone ? "Certified / Done" : (c.isRisk ? "On Risk" : c.courseStatus);
                                            return `
                                                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; background: #ffffff; border: 1px solid var(--neutral-200); border-radius: 6px; padding: 6px 10px; font-size: 0.78rem;">
                                                    <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
                                                        <code style="background: #eff6ff; color: #1d4ed8; padding: 1px 6px; border-radius: 4px; font-size: 0.72rem; font-weight: 700;">${escapeHtml(c.code)}</code>
                                                        <span style="font-weight: 600; color: var(--neutral-800); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(c.certTitle)}</span>
                                                    </div>
                                                    <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                                                        ${c.dateLabel ? `<span style="font-size: 0.72rem; color: var(--neutral-500);">${escapeHtml(c.dateLabel)}</span>` : ''}
                                                        <strong style="color: var(--neutral-900);">${c.progress}%</strong>
                                                        <span class="status-pill ${pillCls}">${escapeHtml(pillTxt)}</span>
                                                    </div>
                                                </div>
                                            `;
                                        }).join("")}
                                    </div>
                                </div>
                            `).join("")}
                        </div>
                    `;

                    metricBody.querySelectorAll("[data-ext-popup-emp]").forEach(el => {
                        el.addEventListener("click", () => {
                            const targetEmpId = el.getAttribute("data-ext-popup-emp");
                            closeMetricModal();
                            mdState.statusFilter = "all";
                            mdState.deptFilter = "";
                            mdState.searchQuery = "";
                            mdState.expandedEmps.add(targetEmpId);
                            syncFilterUi();
                            renderRoster();
                            const rowEl = container.querySelector(`#ext-md-emp-row-${CSS.escape(targetEmpId)}`);
                            if (rowEl) rowEl.scrollIntoView({ behavior: "smooth", block: "center" });
                        });
                    });
                }

                metricModal.classList.remove("hidden");
            };

            // Initial render
            renderCertList();
            syncFilterUi();
            renderRoster();

            // Event bindings
            container.querySelectorAll("[data-ext-kpi]").forEach(card => {
                card.addEventListener("click", () => {
                    openMetricPopup(card.getAttribute("data-ext-kpi"));
                });
            });

            container.querySelectorAll("[data-ext-legend]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const f = btn.getAttribute("data-ext-legend");
                    mdState.statusFilter = mdState.statusFilter === f ? "all" : f;
                    syncFilterUi();
                    renderRoster();
                });
            });

            container.querySelectorAll("[data-ext-dept]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const d = btn.getAttribute("data-ext-dept");
                    mdState.deptFilter = mdState.deptFilter === d ? "" : d;
                    syncFilterUi();
                    renderRoster();
                });
            });

            container.querySelectorAll("[data-ext-status]").forEach(btn => {
                btn.addEventListener("click", () => {
                    mdState.statusFilter = btn.getAttribute("data-ext-status");
                    syncFilterUi();
                    renderRoster();
                });
            });

            container.querySelector("#ext-md-dept-select")?.addEventListener("change", (e) => {
                mdState.deptFilter = e.target.value;
                syncFilterUi();
                renderRoster();
            });

            container.querySelector("#ext-md-search")?.addEventListener("input", (e) => {
                mdState.searchQuery = e.target.value.trim();
                renderRoster();
            });

            container.querySelector("#ext-md-expand-all")?.addEventListener("click", () => {
                const filtered = getFilteredEmployees();
                const allExpanded = filtered.length > 0 && filtered.every(e => mdState.expandedEmps.has(e.empId));
                if (allExpanded) {
                    filtered.forEach(e => mdState.expandedEmps.delete(e.empId));
                    certStats.forEach(c => mdState.expandedCerts.delete(c.code));
                } else {
                    filtered.forEach(e => mdState.expandedEmps.add(e.empId));
                    certStats.forEach(c => mdState.expandedCerts.add(c.code));
                }
                renderCertList();
                renderRoster();
            });

            container.querySelector("#ext-md-refresh")?.addEventListener("click", async () => {
                await this.render(container, user);
                store.showToast("Executive analytics refreshed.", "success");
            });
        } catch (err) {
            console.error("Error rendering External MD Analytics:", err);
            container.innerHTML = `<div style="color: #fca5a5; padding: 3rem; text-align: center;">Failed to load Executive Analytics. Please ensure backend is running.</div>`;
        }
    }
}
