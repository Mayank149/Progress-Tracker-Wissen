/**
 * =========================================================
 * SHARED WARNING & HR STATUS UI HELPERS
 * frontend/js/warning-ui.js
 * =========================================================
 */

export const HR_WARNING_SEQUENCE = ["In Progress", "Warning 1", "Warning 2", "Warning 3", "On Risk"];

export function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function getHrStatusMeta(status) {
    switch (status) {
        case "Warning 1":
            return {
                cssClass: "warning-1",
                icon: "⚠️ ",
                shortLabel: "Warning 1",
                label: "Warning 1 (1st Warning - Day 1)",
                level: 1,
                isWarning: true,
                isRisk: false,
                nextStage: "Warning 2",
            };
        case "Warning 2":
            return {
                cssClass: "warning-2",
                icon: "⚠️ ",
                shortLabel: "Warning 2",
                label: "Warning 2 (2nd Warning - Day 2)",
                level: 2,
                isWarning: true,
                isRisk: false,
                nextStage: "Warning 3",
            };
        case "Warning 3":
            return {
                cssClass: "warning-3",
                icon: "🔔 ",
                shortLabel: "Warning 3",
                label: "Warning 3 (3rd Warning - Day 3)",
                level: 3,
                isWarning: true,
                isRisk: false,
                nextStage: "On Risk",
            };
        case "On Risk":
            return {
                cssClass: "on-risk",
                icon: "🚨 ",
                shortLabel: "On Risk",
                label: "On Risk (Final)",
                level: 4,
                isWarning: false,
                isRisk: true,
                nextStage: null,
            };
        case "Certified":
            return {
                cssClass: "certified",
                icon: "",
                shortLabel: "Certified",
                label: "Certified",
                level: -1,
                isWarning: false,
                isRisk: false,
                nextStage: null,
            };
        default:
            return {
                cssClass: "in-progress",
                icon: "",
                shortLabel: "In Progress",
                label: "In Progress",
                level: 0,
                isWarning: false,
                isRisk: false,
                nextStage: "Warning 1",
            };
    }
}

export function isAllowedHrStatusTransition(currentStatus, targetStatus) {
    if (targetStatus === currentStatus || targetStatus === "In Progress" || targetStatus === "Certified") {
        return true;
    }
    const curLevel = getHrStatusMeta(currentStatus).level;
    const tgtLevel = getHrStatusMeta(targetStatus).level;
    if (curLevel < 0) return tgtLevel === 1;
    return tgtLevel <= curLevel + 1;
}

export function renderWarningStepperHtml(stage) {
    const level = getHrStatusMeta(stage).level;
    const steps = [
        { lvl: 1, text: "Day 1: 1st Warning", cls: "w1" },
        { lvl: 2, text: "Day 2: 2nd Warning", cls: "w2" },
        { lvl: 3, text: "Day 3: 3rd Warning", cls: "w3" },
        { lvl: 4, text: "Final: On Risk", cls: "risk" },
    ];
    return `
        <div class="warning-stepper">
            ${steps.map((s, idx) => {
                const stateCls = level === s.lvl ? `current ${s.cls}` : (level > s.lvl ? "reached" : "");
                const arrow = idx < steps.length - 1 ? `<span style="color:#94a3b8;font-size:0.7rem;">&rarr;</span>` : "";
                return `<span class="warning-step-chip ${stateCls}">${s.text}</span>${arrow}`;
            }).join("")}
        </div>
    `;
}

export function renderAdminStatusOptions(currentStatus) {
    const options = [
        "In Progress",
        "Warning 1",
        "Warning 2",
        "Warning 3",
        "On Risk",
        "Certified",
    ];
    return options.map(opt => {
        const meta = getHrStatusMeta(opt);
        const allowed = isAllowedHrStatusTransition(currentStatus, opt);
        const selected = opt === currentStatus ? "selected" : "";
        const disabled = allowed ? "" : "disabled";
        const suffix = allowed ? "" : " — requires prior warning";
        return `<option value="${opt}" ${selected} ${disabled}>${meta.icon}${meta.label}${suffix}</option>`;
    }).join("");
}
