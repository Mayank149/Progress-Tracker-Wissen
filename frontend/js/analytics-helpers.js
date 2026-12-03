/**
 * =========================================================
 * SHARED ANALYTICS, FILTER & METRIC POPUP HELPERS
 * frontend/js/analytics-helpers.js
 * Shared logic for Zoho & Standalone HR, Audit, and MD Views
 * =========================================================
 */

export function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function isCertDone(a) {
    return a.admin_status === "Certified" || Boolean(a.certified_date) || a.course_status === "Completed";
}

export function isVerifiedCert(a) {
    return a.admin_status === "Certified" || Boolean(a.certified_date);
}

export function getCertTitle(a) {
    return a.certification_name || (a.course ? (a.course.certification_name || a.course.course_name) : "Certification");
}

/**
 * Normalizes a timestamp or YYYY-MM-DD string to local YYYY-MM-DD for date filtering.
 */
export function toLocalDateKey(val) {
    if (!val) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(val).trim())) return String(val).trim();
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

/**
 * Builds executive MD analytics datasets from backend responses.
 */
export function buildMdAnalyticsData(assignments, employees = [], masterCourses = []) {
    const empMap = new Map();
    for (const emp of employees) {
        empMap.set(emp.employee_id, { employee: emp, assignments: [] });
    }
    for (const a of assignments) {
        const emp = a.employee;
        const empId = emp ? emp.employee_id : `EMP-${a.employee_id}`;
        if (!empMap.has(empId)) {
            empMap.set(empId, {
                employee: emp || { employee_id: empId, name: "Unknown Employee", department: "General", email: "" },
                assignments: []
            });
        }
        empMap.get(empId).assignments.push(a);
    }

    const employeeRows = Array.from(empMap.values()).map(({ employee, assignments: empAsgns }) => {
        const doneList = empAsgns.filter(isCertDone);
        const inProgressList = empAsgns.filter(a => !isCertDone(a) && a.course_status === "In Progress");
        const notStartedList = empAsgns.filter(a => !isCertDone(a) && a.course_status === "Not Started");
        const onRiskList = empAsgns.filter(a => a.admin_status === "On Risk");
        const total = empAsgns.length;
        const avgProgress = total > 0
            ? Math.round(empAsgns.reduce((sum, a) => sum + (a.progress_percentage || 0), 0) / total)
            : 0;

        let healthStatus = "Not Started";
        if (onRiskList.length > 0) healthStatus = "On Risk";
        else if (total > 0 && doneList.length === total) healthStatus = "All Certified";
        else if (doneList.length > 0) healthStatus = "Certified";
        else if (inProgressList.length > 0) healthStatus = "In Progress";

        return {
            empId: employee.employee_id,
            name: employee.name,
            email: employee.email || "",
            department: employee.department || "General",
            assignments: empAsgns,
            doneList,
            inProgressList,
            notStartedList,
            onRiskList,
            totalCourses: total,
            avgProgress,
            healthStatus
        };
    }).sort((a, b) => {
        if (b.doneList.length !== a.doneList.length) return b.doneList.length - a.doneList.length;
        if (b.avgProgress !== a.avgProgress) return b.avgProgress - a.avgProgress;
        return a.name.localeCompare(b.name);
    });

    const certMap = new Map();
    for (const c of masterCourses) {
        certMap.set(c.course_code, {
            code: c.course_code,
            courseName: c.course_name,
            certName: c.certification_name || c.course_name,
            assignments: []
        });
    }
    for (const a of assignments) {
        const code = a.course ? a.course.course_code : `COURSE-${a.course_id}`;
        if (!certMap.has(code)) {
            certMap.set(code, {
                code,
                courseName: a.course ? a.course.course_name : getCertTitle(a),
                certName: getCertTitle(a),
                assignments: []
            });
        }
        certMap.get(code).assignments.push(a);
    }

    const certStats = Array.from(certMap.values()).map(item => {
        const list = item.assignments;
        const doneList = list.filter(isCertDone);
        const onRiskList = list.filter(a => !isCertDone(a) && a.admin_status === "On Risk");
        const inProgressList = list.filter(a => !isCertDone(a) && a.course_status === "In Progress" && a.admin_status !== "On Risk");
        const notStartedList = list.filter(a => !isCertDone(a) && a.course_status === "Not Started" && a.admin_status !== "On Risk");
        const total = list.length;
        const avgProgress = total > 0
            ? Math.round(list.reduce((sum, a) => sum + (a.progress_percentage || 0), 0) / total)
            : 0;

        return { ...item, total, doneList, onRiskList, inProgressList, notStartedList, avgProgress };
    }).sort((a, b) => b.doneList.length - a.doneList.length || b.avgProgress - a.avgProgress);

    const deptMap = new Map();
    for (const empRow of employeeRows) {
        const dept = empRow.department || "General";
        if (!deptMap.has(dept)) {
            deptMap.set(dept, { department: dept, employeeCount: 0, assignments: [] });
        }
        const entry = deptMap.get(dept);
        entry.employeeCount += 1;
        entry.assignments.push(...empRow.assignments);
    }
    const deptStats = Array.from(deptMap.values()).map(d => {
        const total = d.assignments.length;
        const certDoneCount = d.assignments.filter(isCertDone).length;
        const onRiskCount = d.assignments.filter(a => a.admin_status === "On Risk").length;
        const avgProgress = total > 0
            ? Math.round(d.assignments.reduce((sum, a) => sum + (a.progress_percentage || 0), 0) / total)
            : 0;
        return { ...d, totalAssignments: total, certDoneCount, onRiskCount, avgProgress };
    }).sort((a, b) => b.avgProgress - a.avgProgress);

    const totalEnrollments = assignments.length;
    const totalCertDone = assignments.filter(isCertDone).length;
    const totalVerifiedCert = assignments.filter(isVerifiedCert).length;
    const totalOnRisk = assignments.filter(a => !isCertDone(a) && a.admin_status === "On Risk").length;
    const totalInProgress = assignments.filter(a => !isCertDone(a) && a.course_status === "In Progress" && a.admin_status !== "On Risk").length;
    const totalNotStarted = assignments.filter(a => !isCertDone(a) && a.course_status === "Not Started" && a.admin_status !== "On Risk").length;
    const overallAvgProgress = totalEnrollments > 0
        ? Math.round(assignments.reduce((sum, a) => sum + (a.progress_percentage || 0), 0) / totalEnrollments)
        : 0;
    const certRate = totalEnrollments > 0 ? Math.round((totalCertDone / totalEnrollments) * 100) : 0;
    const certifiedEmployeesCount = employeeRows.filter(e => e.doneList.length > 0).length;

    return {
        employeeRows,
        certStats,
        deptStats,
        totals: {
            totalEnrollments,
            totalCertDone,
            totalVerifiedCert,
            totalOnRisk,
            totalInProgress,
            totalNotStarted,
            overallAvgProgress,
            certRate,
            certifiedEmployeesCount
        }
    };
}

/**
 * Builds employee + certification breakdown for the MD KPI metric popup.
 */
export function getMetricPopupData(metricKey, employeeRows) {
    const metaMap = {
        "certified": {
            title: "Certifications Done",
            subtitle: "Employees who have completed or earned certifications",
            accent: "#059669"
        },
        "all": {
            title: "All Enrolled Employees & Certifications",
            subtitle: "Organization-wide certification progress breakdown",
            accent: "#2563eb"
        },
        "in-progress": {
            title: "In Progress Learners",
            subtitle: "Employees currently working through assigned certifications",
            accent: "#0284c7"
        },
        "on-risk": {
            title: "On-Risk Alerts",
            subtitle: "Employees with stalled progress or approaching exam deadlines",
            accent: "#dc2626"
        },
        "not-started": {
            title: "Not Started Enrollments",
            subtitle: "Employees with pending certification kickoffs (0%)",
            accent: "#475569"
        }
    };

    const meta = metaMap[metricKey] || metaMap.all;
    const items = [];

    for (const emp of employeeRows) {
        let matchingAsgns = [];
        if (metricKey === "certified") {
            matchingAsgns = emp.assignments.filter(isCertDone);
        } else if (metricKey === "in-progress") {
            matchingAsgns = emp.assignments.filter(a => !isCertDone(a) && a.course_status === "In Progress" && a.admin_status !== "On Risk");
        } else if (metricKey === "on-risk") {
            matchingAsgns = emp.assignments.filter(a => !isCertDone(a) && a.admin_status === "On Risk");
        } else if (metricKey === "not-started") {
            matchingAsgns = emp.assignments.filter(a => !isCertDone(a) && a.course_status === "Not Started" && a.admin_status !== "On Risk");
        } else {
            matchingAsgns = emp.assignments;
        }

        if (matchingAsgns.length === 0) continue;

        items.push({
            empId: emp.empId,
            name: emp.name,
            department: emp.department,
            certs: matchingAsgns.map(a => ({
                code: a.course ? a.course.course_code : "COURSE",
                certTitle: getCertTitle(a),
                progress: a.progress_percentage || 0,
                courseStatus: a.course_status || "Not Started",
                adminStatus: a.admin_status || "In Progress",
                isDone: isCertDone(a),
                isRisk: !isCertDone(a) && a.admin_status === "On Risk",
                dateLabel: a.certified_date
                    ? `Certified: ${a.certified_date}`
                    : (a.exam_date ? `Exam: ${a.exam_date}` : "")
            }))
        });
    }

    items.sort((a, b) => a.name.localeCompare(b.name));
    return { ...meta, metricKey, items };
}

/**
 * Filters & sorts unique employee records for HR views (Zoho & Standalone).
 */
export function filterAndSortHrEmployees(uniqueEmployees, {
    search = "",
    certCode = "",
    dateStr = "",
    sortBy = "name-asc"
} = {}) {
    const q = search.trim().toLowerCase();

    const filtered = uniqueEmployees.filter(empData => {
        const emp = empData.employee || {};
        const name = (emp.name || "").toLowerCase();
        const empId = (emp.employee_id || "").toLowerCase();
        const email = (emp.email || "").toLowerCase();

        if (certCode) {
            const hasCert = empData.assignments.some(a => a.course && a.course.course_code === certCode);
            if (!hasCert) return false;
        }

        if (dateStr) {
            const hasDate = empData.assignments.some(a =>
                (!certCode || (a.course && a.course.course_code === certCode)) &&
                (toLocalDateKey(a.exam_date) === dateStr || toLocalDateKey(a.certified_date) === dateStr)
            );
            if (!hasDate) return false;
        }

        if (q) {
            const empMatch = name.includes(q) || empId.includes(q) || email.includes(q);
            const courseMatch = empData.assignments.some(a =>
                getCertTitle(a).toLowerCase().includes(q) ||
                (a.course && (
                    a.course.course_code.toLowerCase().includes(q) ||
                    a.course.course_name.toLowerCase().includes(q)
                ))
            );
            if (!empMatch && !courseMatch) return false;
        }

        return true;
    });

    const getPrimaryAsgn = (empData) => {
        if (certCode) {
            const match = empData.assignments.find(a => a.course && a.course.course_code === certCode);
            if (match) return match;
        }
        return empData.assignments[0];
    };

    const getDateMs = (dStr, fallback) => {
        if (!dStr) return fallback;
        const ms = new Date(dStr).getTime();
        return Number.isNaN(ms) ? fallback : ms;
    };

    filtered.sort((a, b) => {
        const nameA = (a.employee ? a.employee.name : "") || "";
        const nameB = (b.employee ? b.employee.name : "") || "";
        const asgnA = getPrimaryAsgn(a) || {};
        const asgnB = getPrimaryAsgn(b) || {};

        switch (sortBy) {
            case "name-desc":
                return nameB.localeCompare(nameA);
            case "exam-asc":
                return getDateMs(asgnA.exam_date, Number.MAX_SAFE_INTEGER) - getDateMs(asgnB.exam_date, Number.MAX_SAFE_INTEGER) || nameA.localeCompare(nameB);
            case "exam-desc":
                return getDateMs(asgnB.exam_date, -1) - getDateMs(asgnA.exam_date, -1) || nameA.localeCompare(nameB);
            case "cert-desc":
                return getDateMs(asgnB.certified_date, -1) - getDateMs(asgnA.certified_date, -1) || nameA.localeCompare(nameB);
            case "progress-desc":
                return (asgnB.progress_percentage || 0) - (asgnA.progress_percentage || 0) || nameA.localeCompare(nameB);
            case "name-asc":
            default:
                return nameA.localeCompare(nameB);
        }
    });

    return filtered;
}

/**
 * Groups audit logs by event and enriches them with employee & certificate info.
 */
export function groupAndEnrichAuditLogs(logs, assignments = []) {
    const asgnMap = new Map();
    for (const a of assignments) {
        asgnMap.set(a.id, a);
    }

    const groups = [];
    for (const log of logs) {
        const timeMs = new Date(log.timestamp).getTime();
        let existing = groups.find(g =>
            g.assignment_id === log.assignment_id &&
            g.administrator_id === log.administrator_id &&
            g.reason === log.reason &&
            Math.abs(g.timeMs - timeMs) < 4000
        );
        if (!existing) {
            const asgn = asgnMap.get(log.assignment_id);
            const empName = asgn && asgn.employee ? asgn.employee.name : "";
            const empId = asgn && asgn.employee ? asgn.employee.employee_id : "";
            const courseCode = asgn && asgn.course ? asgn.course.course_code : "";
            const certName = asgn ? getCertTitle(asgn) : "";

            existing = {
                timeMs,
                timestamp: log.timestamp,
                dateKey: toLocalDateKey(log.timestamp),
                administrator_name: log.administrator_name,
                administrator_id: log.administrator_id,
                assignment_id: log.assignment_id,
                employee_name: empName,
                employee_id: empId,
                course_code: courseCode,
                cert_name: certName,
                reason: log.reason,
                changes: []
            };
            groups.push(existing);
        }
        existing.changes.push({
            field_name: log.field_name,
            original_value: log.original_value,
            updated_value: log.updated_value
        });
    }

    return groups;
}

/**
 * Filters & sorts enriched audit groups by search, certificate, date, and sort order.
 */
export function filterAndSortAuditGroups(groups, {
    search = "",
    certCode = "",
    dateStr = "",
    sortBy = "date-desc"
} = {}) {
    const q = search.trim().toLowerCase();

    const filtered = groups.filter(g => {
        if (certCode && g.course_code !== certCode) return false;
        if (dateStr && g.dateKey !== dateStr) return false;

        if (q) {
            const haystack = [
                g.administrator_name,
                g.administrator_id,
                g.employee_name,
                g.employee_id,
                g.course_code,
                g.cert_name,
                g.reason,
                `#${g.assignment_id}`
            ].join(" ").toLowerCase();
            if (!haystack.includes(q)) return false;
        }
        return true;
    });

    filtered.sort((a, b) => {
        switch (sortBy) {
            case "date-asc":
                return a.timeMs - b.timeMs;
            case "emp-asc":
                return (a.employee_name || a.administrator_name || "").localeCompare(b.employee_name || b.administrator_name || "");
            case "emp-desc":
                return (b.employee_name || b.administrator_name || "").localeCompare(a.employee_name || a.administrator_name || "");
            case "cert-asc":
                return (a.cert_name || a.course_code || "").localeCompare(b.cert_name || b.course_code || "");
            case "admin-asc":
                return (a.administrator_name || "").localeCompare(b.administrator_name || "");
            case "date-desc":
            default:
                return b.timeMs - a.timeMs;
        }
    });

    return filtered;
}
