/**
 * =========================================================
 * ZOHO NATIVE PREVIEW MODULE
 * frontend/js/zoho/zoho-view.js
 * Pixel-perfect implementation of Zoho People / Creator
 * matching the attached enterprise screenshot specification.
 * Supports exclusive HR Centralized View access control and
 * multi-certification live progress updates synced with backend.
 * =========================================================
 */

import ApiService from "../api.js";
import { store } from "../state.js";
import {
    getMetricPopupData,
    filterAndSortHrEmployees,
    groupAndEnrichAuditLogs,
    filterAndSortAuditGroups
} from "../analytics-helpers.js";
import {
    getHrStatusMeta,
    renderAdminStatusOptions,
    renderWarningStepperHtml,
} from "../warning-ui.js";

export class ZohoPreview {
    static timerInterval = null;
    static timerSeconds = 0;
    static isCheckedIn = false;

    static escapeHtml(str) {
        if (str === null || str === undefined) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    static getPersonaInitials(empId) {
        if (empId === "MD001") return "MD";
        if (empId === "HR001") return "SJ";
        if (empId === "EMP101") return "AM";
        if (empId === "EMP102") return "DC";
        if (empId === "EMP103") return "ER";
        if (empId === "EMP104") return "MV";
        return (empId || "EM").slice(0, 2).toUpperCase();
    }

    static async render(container) {
        const { zohoActiveEmployee, zohoActiveTab } = store.getState();
        const isHrAdmin = zohoActiveEmployee === "HR001";
        const isMd = zohoActiveEmployee === "MD001";

        container.innerHTML = `
            <div class="zoho-container" style="display: flex; flex-direction: column; min-height: 100vh;">
                <!-- 1. TOP GLOBAL SUITE BAR -->
                <header class="zoho-top-bar">
                    <div class="zoho-top-left">
                        <!-- Zoho 4-petal Logo SVG -->
                        <div class="zoho-logo-icon" title="Zoho One Ecosystem">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                <circle cx="12" cy="5.5" r="3.8" fill="#e53935" />
                                <circle cx="18.5" cy="12" r="3.8" fill="#43a047" />
                                <circle cx="12" cy="18.5" r="3.8" fill="#fbc02d" />
                                <circle cx="5.5" cy="12" r="3.8" fill="#1e88e5" />
                            </svg>
                        </div>

                        <!-- Top Navigation Tabs -->
                        <nav class="zoho-top-nav">
                            ${isMd ? `
                                <button class="zoho-top-tab active" data-top-tab="organization">Organization Analytics</button>
                            ` : `
                                <button class="zoho-top-tab active" data-top-tab="my-space">My Space</button>
                                <button class="zoho-top-tab" data-top-tab="team">Team</button>
                                <button class="zoho-top-tab" data-top-tab="organization">Organization</button>
                            `}
                        </nav>
                    </div>

                    <div class="zoho-top-right">
                        <!-- Blue Plus Button -->
                        <button class="zoho-btn-quick-add" title="Quick Add">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                        </button>

                        <!-- Search Icon -->
                        <button class="zoho-top-icon-btn" title="Search">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                        </button>

                        <!-- Notification Bell with Live Warning Count & Dropdown -->
                        <div style="position: relative;" id="zoho-notif-wrap">
                            <button class="zoho-top-icon-btn" id="zoho-notif-bell-btn" title="Notifications" style="position: relative;">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                                    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                                </svg>
                                <span id="zoho-notif-badge" class="hidden" style="position: absolute; top: 1px; right: 1px; min-width: 15px; height: 15px; padding: 0 3px; background: #ef4444; color: #fff; font-size: 0.62rem; font-weight: 700; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center;">0</span>
                            </button>
                            <div id="zoho-notif-dropdown" class="nav-notif-dropdown hidden" style="right: 0; top: 38px; text-align: left;">
                                <div class="nav-notif-header">
                                    <span>Warning & Progress Notifications</span>
                                    <button type="button" id="zoho-notif-mark-all" style="background: #fff; border: 1px solid #cbd5e1; color: #334155; padding: 2px 8px; border-radius: 4px; font-size: 0.7rem; cursor: pointer;">Mark all read</button>
                                </div>
                                <div id="zoho-notif-list">
                                    <div style="padding: 1rem; text-align: center; color: #64748b; font-size: 0.78rem;">No notifications.</div>
                                </div>
                            </div>
                        </div>

                        <!-- User Avatar (Red circular avatar from attached pic) & Persona Switcher -->
                        <div class="zoho-user-avatar-wrap">
                            <div class="zoho-user-avatar-circle" id="zoho-top-avatar" title="${isMd ? 'Managing Director (Analytics Only)' : 'Active Employee Profile'}" style="${isMd ? 'background: #0284c7;' : ''}">
                                ${this.getPersonaInitials(zohoActiveEmployee)}
                            </div>
                            <select id="zoho-persona-switcher" class="zoho-persona-select" title="Switch Simulated Zoho Persona">
                                <option value="EMP101">Alex Morgan (Intern / Data Eng)</option>
                                <option value="EMP102">David Chen (Cloud Arch)</option>
                                <option value="EMP103">Elena Rostova (AI/ML - On Risk)</option>
                                <option value="EMP104">Marcus Vance (Software Eng)</option>
                                <option value="HR001">Sarah Jenkins (HR Admin - Exclusive)</option>
                                <option value="MD001">Managing Director (MD - Analytics Only)</option>
                            </select>
                        </div>
                    </div>
                </header>

                <!-- 2. SUB-HEADER HORIZONTAL BAR -->
                <div class="zoho-sub-header">
                    <div class="zoho-sub-tabs">
                        ${isMd ? `
                            <button class="zoho-sub-tab active" id="zoho-sub-analytics">Executive Analytics</button>
                        ` : `
                            <button class="zoho-sub-tab ${zohoActiveTab !== 'admin' ? 'active' : ''}" id="zoho-sub-overview">Overview</button>
                            ${isHrAdmin ? `
                                <button class="zoho-sub-tab ${zohoActiveTab === 'admin' ? 'active' : ''}" id="zoho-sub-dashboard" title="HR Centralized Training Grid">Dashboard</button>
                            ` : ''}
                            <button class="zoho-sub-tab" id="zoho-sub-calendar">Calendar</button>
                        `}
                    </div>
                    <div class="zoho-sub-actions">
                        <button class="zoho-sub-action-btn" title="Export / Print">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                                <rect x="6" y="14" width="12" height="8"></rect>
                            </svg>
                        </button>
                    </div>
                </div>

                <!-- 3. MIDDLE BODY LAYOUT (Left Sidebar + Content) -->
                <div class="zoho-main-layout">
                    <!-- Vertical Left Sidebar -->
                    <aside class="zoho-sidebar">
                        <div class="zoho-sidebar-top">
                            <!-- Home -->
                            <button class="zoho-sidebar-item ${isMd ? '' : 'active'}" data-nav="home" title="${isMd ? 'Analytics Only' : 'Home'}">
                                <div class="zoho-sidebar-icon-wrap ${isMd ? '' : 'active-icon'}">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">Home</span>
                            </button>

                            <!-- Leave Tracker -->
                            <button class="zoho-sidebar-item" data-nav="leave-tracker" title="Leave Tracker">
                                <div class="zoho-sidebar-icon-wrap">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M12 2a10 10 0 0 1 10 10c0 4.5-5 8-10 8S2 16.5 2 12a10 10 0 0 1 10-10z"></path>
                                        <line x1="12" y1="2" x2="12" y2="22"></line>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">Leave Tracker</span>
                            </button>

                            <!-- Timesheet -->
                            <button class="zoho-sidebar-item" data-nav="timesheet" title="Timesheet">
                                <div class="zoho-sidebar-icon-wrap">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <circle cx="12" cy="12" r="10"></circle>
                                        <polyline points="12 6 12 12 16 14"></polyline>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">Timesheet</span>
                            </button>

                            <!-- Holiday Ma... -->
                            <button class="zoho-sidebar-item" data-nav="holiday" title="Holiday Ma...">
                                <div class="zoho-sidebar-icon-wrap">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                        <line x1="16" y1="2" x2="16" y2="6"></line>
                                        <line x1="8" y1="2" x2="8" y2="6"></line>
                                        <line x1="3" y1="10" x2="21" y2="10"></line>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">Holiday Ma...</span>
                            </button>

                            <!-- Performance -->
                            <button class="zoho-sidebar-item" data-nav="performance" title="Performance">
                                <div class="zoho-sidebar-icon-wrap">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M6 9H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2"></path>
                                        <path d="M18 9h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-2"></path>
                                        <path d="M4 22h16"></path>
                                        <path d="M10 14.66V17c0 .55-.45 1-1 1H7a1 1 0 0 0-1 1v2c0 .55.45 1 1 1h10a1 1 0 0 0 1-1v-2c0-.55-.45-1-1-1h-2a1 1 0 0 1-1-1v-2.34"></path>
                                        <path d="M18 2H6v7a6 6 0 0 0 12 0V2z"></path>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">Performance</span>
                            </button>

                            <!-- Files -->
                            <button class="zoho-sidebar-item" data-nav="files" title="Files">
                                <div class="zoho-sidebar-icon-wrap">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">Files</span>
                            </button>

                            <!-- LMS -->
                            <button class="zoho-sidebar-item" data-nav="lms" id="zoho-nav-lms" title="Learning Management System">
                                <div class="zoho-sidebar-icon-wrap">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                                        <line x1="8" y1="21" x2="16" y2="21"></line>
                                        <line x1="12" y1="17" x2="12" y2="21"></line>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">LMS</span>
                            </button>

                            <!-- More -->
                            <button class="zoho-sidebar-item" data-nav="more" title="More Options">
                                <div class="zoho-sidebar-icon-wrap">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                        <circle cx="12" cy="12" r="2"></circle>
                                        <circle cx="19" cy="12" r="2"></circle>
                                        <circle cx="5" cy="12" r="2"></circle>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">More</span>
                            </button>
                        </div>

                        <!-- Sidebar Bottom: Reports -->
                        <div class="zoho-sidebar-bottom">
                            <button class="zoho-sidebar-item ${isMd ? 'active' : ''}" data-nav="reports" title="Reports & Analytics">
                                <div class="zoho-sidebar-icon-wrap ${isMd ? 'active-icon' : ''}">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <circle cx="12" cy="12" r="10"></circle>
                                        <line x1="12" y1="12" x2="16" y2="8"></line>
                                    </svg>
                                </div>
                                <span class="zoho-sidebar-label">Reports</span>
                            </button>
                        </div>
                    </aside>

                    <!-- Main Dynamic Content Viewport -->
                    <div class="zoho-content-viewport" id="zoho-dynamic-viewport">
                        <!-- Dynamically filled with Activities or HR View -->
                    </div>
                </div>

                <!-- 4. BOTTOM DOCK / FOOTER BAR -->
                <footer class="zoho-bottom-dock">
                    <div class="zoho-dock-left">
                        <button class="zoho-dock-item" title="My Pins">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                <circle cx="12" cy="10" r="3"></circle>
                            </svg>
                            <span>My Pins</span>
                        </button>
                        <button class="zoho-dock-item" title="Chats">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                            </svg>
                            <span>Chats</span>
                        </button>
                        <button class="zoho-dock-item" title="Contacts">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                <circle cx="9" cy="7" r="4"></circle>
                                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                            </svg>
                            <span>Contacts</span>
                        </button>
                    </div>

                    <div class="zoho-dock-right">
                        <button class="zoho-dock-icon-btn" title="Announcements">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M11 5L6 9H2v6h4l5 4V5z"></path>
                                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                            </svg>
                        </button>
                        <button class="zoho-dock-icon-btn" title="Search">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                        </button>
                        <button class="zoho-dock-icon-btn" title="Help & System Info">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="16" x2="12" y2="12"></line>
                                <line x1="12" y1="8" x2="12.01" y2="8"></line>
                            </svg>
                        </button>
                        <button class="zoho-dock-icon-btn" title="Night / Day Mode">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                            </svg>
                        </button>
                    </div>
                </footer>

                <!-- 5. PROGRESS UPDATE MODAL (ZOHO NATIVE DIALOG) -->
                <div id="zoho-progress-modal" class="zoho-modal-backdrop hidden">
                    <div class="zoho-modal-card">
                        <div class="zoho-modal-header">
                            <div class="zoho-modal-title" id="zoho-modal-title">Track Certification Progress</div>
                            <button class="zoho-modal-close-btn" id="zoho-modal-close">&times;</button>
                        </div>
                        <div class="zoho-modal-body">
                            <form id="zoho-modal-form">
                                <div class="form-group" style="margin-bottom: 12px;">
                                    <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Select Assigned Certification Course</label>
                                    <select id="modal-select-course" class="form-select" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;">
                                        <!-- Populated dynamically -->
                                    </select>
                                </div>

                                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
                                    <div class="form-group">
                                        <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Course Status</label>
                                        <select id="modal-select-status" class="form-select" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;">
                                            <option value="Not Started">Not Started</option>
                                            <option value="In Progress">In Progress</option>
                                            <option value="Completed">Completed</option>
                                        </select>
                                    </div>

                                    <div class="form-group">
                                        <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Progress Percentage (%)</label>
                                        <input type="number" id="modal-input-pct" min="0" max="100" class="form-input" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;" />
                                    </div>
                                </div>

                                <div class="form-group" style="margin-bottom: 12px;">
                                    <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Planned Exam Date</label>
                                    <input type="date" id="modal-input-exam" class="form-input" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;" />
                                </div>

                                <div class="form-group" style="margin-bottom: 12px;">
                                    <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Weekly Progress Notes / Comments (Syncs to HR Centralized View)</label>
                                    <textarea id="modal-input-notes" rows="2" class="form-textarea" placeholder="Enter progress notes for HR and supervisor..." style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit; resize: vertical;"></textarea>
                                </div>

                                <div class="zoho-modal-footer">
                                    <button type="button" class="zoho-btn-cancel" id="zoho-modal-btn-cancel">Cancel</button>
                                    <button type="submit" class="zoho-btn-save" id="zoho-modal-btn-submit">Save Progress Update</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.attachGlobalListeners(container);
        await this.renderCurrentTab(container);
    }

    /**
     * Attaches Persona Switcher, Sub-tabs & Sidebar Listeners with Strict Access Control
     */
    static attachGlobalListeners(container) {
        const personaSelect = container.querySelector("#zoho-persona-switcher");
        personaSelect.value = store.getState().zohoActiveEmployee;

        personaSelect.addEventListener("change", async (e) => {
            const newEmpId = e.target.value;
            const isNowHr = newEmpId === "HR001";
            const isNowMd = newEmpId === "MD001";

            if (isNowMd) {
                store.setState({ zohoActiveTab: "md-analytics", zohoActiveEmployee: newEmpId });
                store.showToast("Switched active Zoho persona to MD001 (Managing Director - Analytics Only)", "info");
            } else {
                // If switching from HR/MD to normal employee, ensure tab falls back to activities
                if ((!isNowHr && store.getState().zohoActiveTab === "admin") || store.getState().zohoActiveTab === "md-analytics") {
                    store.setState({ zohoActiveTab: "activities" });
                }
                store.setState({ zohoActiveEmployee: newEmpId });
                store.showToast(`Switched active Zoho persona to ${newEmpId} (${isNowHr ? 'HR Administrator' : 'Employee'})`, "info");
            }

            // Re-render shell to sync navigation labels and access permissions
            await this.render(container);
        });

        // Sub-tabs: Overview vs Dashboard (Dashboard rendered exclusively for HR; MD sees Analytics only)
        const subOverview = container.querySelector("#zoho-sub-overview");
        const subDashboard = container.querySelector("#zoho-sub-dashboard");

        if (subOverview) {
            subOverview.addEventListener("click", async () => {
                if (store.getState().zohoActiveEmployee === "MD001") return;
                if (store.getState().zohoActiveTab === "activities") return;
                subOverview.classList.add("active");
                if (subDashboard) subDashboard.classList.remove("active");
                store.setState({ zohoActiveTab: "activities" });
                await this.renderCurrentTab(container);
            });
        }

        if (subDashboard) {
            subDashboard.addEventListener("click", async () => {
                if (store.getState().zohoActiveEmployee === "MD001") return;
                if (store.getState().zohoActiveTab === "admin") return;
                subDashboard.classList.add("active");
                if (subOverview) subOverview.classList.remove("active");
                store.setState({ zohoActiveTab: "admin" });
                await this.renderCurrentTab(container);
            });
        }

        // Left sidebar navigation: smoothly updates active icon with ZERO POPUPS and ZERO FLICKER
        const sidebarItems = container.querySelectorAll(".zoho-sidebar-item");
        sidebarItems.forEach(btn => {
            btn.addEventListener("click", async () => {
                const navTarget = btn.getAttribute("data-nav");
                const activeId = store.getState().zohoActiveEmployee;
                const isHr = activeId === "HR001";
                const isMd = activeId === "MD001";

                // MD only sees the analytics part; keep Reports active and stay on MD analytics
                if (isMd) {
                    return;
                }

                // Update active sidebar icon visually without touching main viewport
                sidebarItems.forEach(i => {
                    i.classList.remove("active");
                    const iconWrap = i.querySelector(".zoho-sidebar-icon-wrap");
                    if (iconWrap) iconWrap.classList.remove("active-icon");
                });
                btn.classList.add("active");
                const currentIcon = btn.querySelector(".zoho-sidebar-icon-wrap");
                if (currentIcon) currentIcon.classList.add("active-icon");

                // If user clicks "home", smoothly return to activities if on admin tab
                if (navTarget === "home") {
                    if (store.getState().zohoActiveTab === "admin") {
                        store.setState({ zohoActiveTab: "activities" });
                        await this.renderCurrentTab(container);
                    }
                    return;
                }

                // If user clicks "lms" or "reports", only HR opens the centralized training grid
                if (navTarget === "lms" || navTarget === "reports") {
                    if (isHr && store.getState().zohoActiveTab !== "admin") {
                        store.setState({ zohoActiveTab: "admin" });
                        await this.renderCurrentTab(container);
                    }
                    // For employees: silent active icon toggle, no popups, no flicker
                    return;
                }

                // For Leave Tracker, Timesheet, Holiday Calendar, Performance, Files, More:
                // Silent active icon toggle with zero popups and zero flicker!
            });
        });

        // Modal close listeners
        const modal = container.querySelector("#zoho-progress-modal");
        const closeBtn = container.querySelector("#zoho-modal-close");
        const cancelBtn = container.querySelector("#zoho-modal-btn-cancel");

        const closeModal = () => modal.classList.add("hidden");
        if (closeBtn) closeBtn.addEventListener("click", closeModal);
        if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

        modal.addEventListener("click", (e) => {
            if (e.target === modal) closeModal();
        });

        // Notification bell dropdown toggle
        const notifWrap = container.querySelector("#zoho-notif-wrap");
        const notifBell = container.querySelector("#zoho-notif-bell-btn");
        const notifDropdown = container.querySelector("#zoho-notif-dropdown");
        const notifMarkAll = container.querySelector("#zoho-notif-mark-all");

        if (notifBell && notifDropdown) {
            notifBell.addEventListener("click", async (e) => {
                e.stopPropagation();
                notifDropdown.classList.toggle("hidden");
                if (!notifDropdown.classList.contains("hidden")) {
                    const empId = store.getState().zohoActiveEmployee;
                    if (empId !== "MD001") {
                        const notifs = await ApiService.getEmployeeNotifications(empId).catch(() => []);
                        this.syncZohoNotificationsBell(container, notifs);
                    }
                }
            });
        }

        if (notifMarkAll) {
            notifMarkAll.addEventListener("click", async (e) => {
                e.stopPropagation();
                const empId = store.getState().zohoActiveEmployee;
                if (empId === "MD001") return;
                await ApiService.markAllNotificationsRead(empId).catch(() => {});
                const notifs = await ApiService.getEmployeeNotifications(empId).catch(() => []);
                this.syncZohoNotificationsBell(container, notifs);
                await this.renderCurrentTab(container);
            });
        }

        document.addEventListener("click", (e) => {
            if (notifWrap && notifDropdown && !notifWrap.contains(e.target)) {
                notifDropdown.classList.add("hidden");
            }
        });
    }

    static syncZohoNotificationsBell(container, notifications) {
        if (!container) return;
        const badge = container.querySelector("#zoho-notif-badge");
        const listEl = container.querySelector("#zoho-notif-list");
        const list = notifications || [];
        const unread = list.filter(n => !n.is_read && !n.is_resolved).length;

        if (badge) {
            if (unread > 0) {
                badge.textContent = unread;
                badge.classList.remove("hidden");
            } else {
                badge.classList.add("hidden");
            }
        }

        if (listEl) {
            if (list.length === 0) {
                listEl.innerHTML = `<div style="padding: 1rem; text-align: center; color: #64748b; font-size: 0.78rem;">No notifications. You are up to date!</div>`;
                return;
            }
            listEl.innerHTML = list.map(n => {
                const meta = getHrStatusMeta(n.warning_stage);
                return `
                    <div class="nav-notif-item ${!n.is_read ? 'unread' : ''} ${n.is_resolved ? 'resolved' : ''}">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                            <span class="zoho-session-meta-pill ${meta.cssClass}">${meta.icon}${this.escapeHtml(n.warning_stage)}</span>
                            ${n.is_resolved ? `<span style="color:#059669;font-size:0.68rem;font-weight:700;">Resolved</span>` : ""}
                        </div>
                        <div style="font-weight:600;color:#0f172a;">${this.escapeHtml(n.title)}</div>
                        <div style="color:#475569;margin-top:3px;line-height:1.4;">${this.escapeHtml(n.message)}</div>
                        <div style="font-size:0.68rem;color:#94a3b8;margin-top:4px;">${new Date(n.created_at).toLocaleString()}</div>
                    </div>
                `;
            }).join("");
        }
    }

    /**
     * Renders MD Analytics (MD-Only), HR Admin Training Grid (HR-Only), or Employee Activities
     */
    static async renderCurrentTab(container) {
        const { zohoActiveTab, zohoActiveEmployee } = store.getState();
        const isHr = zohoActiveEmployee === "HR001";
        const isMd = zohoActiveEmployee === "MD001";
        const viewport = container.querySelector("#zoho-dynamic-viewport");

        // Sync avatar circle in top bar
        const topAvatar = container.querySelector("#zoho-top-avatar");
        if (topAvatar) {
            topAvatar.textContent = this.getPersonaInitials(zohoActiveEmployee);
        }

        // Strict MD guard: MD only sees the executive analytics dashboard
        if (isMd) {
            if (zohoActiveTab !== "md-analytics") {
                store.setState({ zohoActiveTab: "md-analytics" });
            }
            await this.renderZohoMdAnalytics(viewport);
            return;
        }

        if (zohoActiveTab === "admin") {
            // Strict role guard: if an employee tries to access admin view, quietly route to activities
            if (!isHr) {
                store.setState({ zohoActiveTab: "activities" });
                await this.renderZohoActivitiesDashboard(viewport, zohoActiveEmployee);
                return;
            }
            await this.renderZohoAdminGrid(viewport);
        } else {
            await this.renderZohoActivitiesDashboard(viewport, zohoActiveEmployee);
        }
    }

    /**
     * Exact visual replica of the attached picture
     */
    static async renderZohoActivitiesDashboard(viewport, empId) {
        viewport.innerHTML = `
            <div style="text-align: center; padding: 4rem; color: #64748b;">
                <div style="font-size: 1.5rem; margin-bottom: 8px;">⏳</div>
                <div>Loading Zoho People Workspace...</div>
            </div>
        `;

        try {
            // Fetch live employee details, courses, notifications, and department colleagues
            const isHr = empId === "HR001";
            const [stats, courses, notifications, allUsers] = await Promise.all([
                ApiService.getEmployeeDashboard(empId).catch(() => ({
                    employee_id: empId,
                    name: isHr ? "Sarah Jenkins" : "Alex Morgan",
                    email: isHr ? "sarah.jenkins@wissen.com" : "alex.morgan@wissen.com",
                    department: isHr ? "Human Resources" : "Data Engineering"
                })),
                ApiService.getAssignedCourses(empId).catch(() => []),
                ApiService.getEmployeeNotifications(empId).catch(() => []),
                ApiService.getAvailableUsers().catch(() => [
                    { employee_id: "EMP101", name: "Alex Morgan", department: "Data Engineering" },
                    { employee_id: "EMP102", name: "David Chen", department: "Cloud Architecture" },
                    { employee_id: "EMP103", name: "Elena Rostova", department: "AI & Machine Learning" },
                    { employee_id: "EMP104", name: "Marcus Vance", department: "Software Engineering" },
                    { employee_id: "HR001", name: "Sarah Jenkins", role: "hr_admin", department: "Human Resources" }
                ])
            ]);

            this.syncZohoNotificationsBell(document.getElementById("zoho-app-container"), notifications);
            const activeAlerts = (notifications || []).filter(n => !n.is_resolved);

            // Filter out current employee to get colleagues
            const colleagues = allUsers.filter(u => u.employee_id !== empId && u.role !== 'hr_admin').slice(0, 3);
            const manager = allUsers.find(u => u.role === 'hr_admin') || { name: "Sarah Jenkins", role: "Reporting Manager" };

            // Employee initials & title
            const initials = stats.name.split(" ").map(n => n[0]).join("").toUpperCase();
            const firstName = stats.name.split(" ")[0];
            const designation = isHr ? "HR Administrator" : (empId === "EMP101" ? "Intern" : "Software Engineer");

            viewport.innerHTML = `
                <!-- Lush Green Tropical Foliage Banner -->
                <div class="zoho-foliage-banner">
                    <button class="zoho-banner-menu-btn" title="Options">
                        <span>&bull;&bull;&bull;</span>
                    </button>
                </div>

                <!-- Overlapping Two-Column Workspace -->
                <div class="zoho-dashboard-grid">
                    <!-- ================= LEFT COLUMN ================= -->
                    <div class="zoho-col-left">
                        <!-- Card 1: Profile & Check-in Card -->
                        <div class="zoho-card zoho-profile-card">
                            <div class="zoho-avatar-container">
                                <div class="zoho-emp-avatar" id="emp-card-avatar">${initials}</div>
                            </div>
                            <h3 class="zoho-emp-name" id="emp-card-name">${stats.name}</h3>
                            <p class="zoho-emp-designation" id="emp-card-role">${designation}</p>
                            <div class="zoho-checkin-status ${this.isCheckedIn ? 'checked-in' : ''}" id="emp-checkin-text">
                                ${this.isCheckedIn ? 'Checked in' : 'Yet to check-in'}
                            </div>
                            <div class="zoho-timer-badge" id="emp-timer-badge" title="Click to Check-in / Check-out">
                                <span id="emp-timer-display">${this.formatTimer(this.timerSeconds)}</span>
                            </div>
                        </div>

                        <!-- Card 2: Reporting Manager Card -->
                        <div class="zoho-card zoho-manager-card">
                            <div class="zoho-manager-avatar">SJ</div>
                            <div class="zoho-manager-info">
                                <div class="zoho-manager-name" title="${manager.name}">${manager.name}</div>
                                <div class="zoho-manager-title">Reporting Mana...</div>
                                <div class="zoho-manager-status">Yet to check-in</div>
                            </div>
                        </div>

                        <!-- Card 3: Department Members Card -->
                        <div class="zoho-card zoho-dept-card">
                            <h4 class="zoho-dept-title">Department Members</h4>
                            <div class="zoho-dept-list">
                                ${colleagues.map(colleague => {
                const colInitials = colleague.name.split(" ").map(p => p[0]).join("").toUpperCase();
                return `
                                        <div class="zoho-dept-item">
                                            <div class="zoho-dept-avatar">${colInitials}</div>
                                            <div class="zoho-dept-info">
                                                <div class="zoho-dept-name" title="${colleague.name}">${colleague.name}</div>
                                                <div class="zoho-dept-status">Yet to check-in</div>
                                            </div>
                                        </div>
                                    `;
            }).join("")}
                            </div>
                            <div class="zoho-dept-more">
                                <a href="#" id="btn-dept-more">+2374 More</a>
                            </div>
                        </div>
                    </div>

                    <!-- ================= RIGHT COLUMN ================= -->
                    <div class="zoho-col-right">
                        <!-- Navigation Tabs Strip (Overlaps Banner) -->
                        <div class="zoho-card zoho-activities-tab-bar">
                            <div class="zoho-activity-tabs">
                                <button class="zoho-act-tab active" data-act-tab="activities">Activities</button>
                                <button class="zoho-act-tab" data-act-tab="feeds">Feeds</button>
                                <button class="zoho-act-tab" data-act-tab="profile">Profile</button>
                                ${isHr ? '<button class="zoho-act-tab" data-act-tab="approvals">Approvals</button>' : ''}
                                <button class="zoho-act-tab" data-act-tab="leave">Leave</button>
                                <button class="zoho-act-tab" data-act-tab="attendance">Attendance</button>
                                <button class="zoho-act-tab" data-act-tab="time-logs">Time Logs</button>
                                <button class="zoho-act-tab" data-act-tab="more">&bull;&bull;&bull;</button>
                            </div>
                            <div class="zoho-act-filter">
                                <button class="zoho-tune-btn" title="Filter & View Settings">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <line x1="4" y1="21" x2="4" y2="14"></line>
                                        <line x1="4" y1="10" x2="4" y2="3"></line>
                                        <line x1="12" y1="21" x2="12" y2="12"></line>
                                        <line x1="12" y1="8" x2="12" y2="3"></line>
                                        <line x1="20" y1="21" x2="20" y2="16"></line>
                                        <line x1="20" y1="12" x2="20" y2="3"></line>
                                        <line x1="1" y1="14" x2="7" y2="14"></line>
                                        <line x1="9" y1="8" x2="15" y2="8"></line>
                                        <line x1="17" y1="16" x2="23" y2="16"></line>
                                    </svg>
                                </button>
                            </div>
                        </div>

                        <!-- Greeting Card (Wissen Logo + Good Morning + Warm Sunrise Glow) -->
                        <div class="zoho-card zoho-greeting-card">
                            <div class="zoho-greeting-left">
                                <div class="zoho-wissen-badge">
                                    <div class="zoho-wissen-brand">
                                        <span class="wissen-text">wissen</span>
                                        <svg class="wissen-logo-svg" width="22" height="18" viewBox="0 0 24 18" fill="none">
                                            <path d="M2 3 L6 15 L9 6 L12 15 L16 3" stroke="#002b49" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
                                            <path d="M7 3 L11 13 L14 5 L17 13 L21 3" stroke="#0077cc" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
                                        </svg>
                                    </div>
                                    <span class="wissen-sub">TECHNOLOGY</span>
                                </div>
                                <div class="zoho-greeting-text">
                                    <h2 class="zoho-greeting-title">Good Morning ${firstName}</h2>
                                    <p class="zoho-greeting-sub">Have a productive day!</p>
                                </div>
                            </div>
                            <div class="zoho-greeting-sun">
                                <div class="sun-ring ring-3"></div>
                                <div class="sun-ring ring-2"></div>
                                <div class="sun-ring ring-1"></div>
                                <div class="sun-core"></div>
                            </div>
                        </div>

                        <!-- HR Exclusive Shortcut Banner if logged in as Sarah Jenkins -->
                        ${isHr ? `
                            <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between;">
                                <div style="display: flex; align-items: center; gap: 10px;">
                                    <span style="font-size: 1.25rem;">🏢</span>
                                    <div>
                                        <strong style="color: #065f46; font-size: 0.85rem;">HR Administrator Mode (Sarah Jenkins)</strong>
                                        <div style="font-size: 0.74rem; color: #047857;">You have exclusive access to view organization-wide training records and export Excel spreadsheets.</div>
                                    </div>
                                </div>
                                <button id="btn-open-hr-grid-direct" style="background: #059669; color: #ffffff; border: none; padding: 5px 12px; border-radius: 4px; font-size: 0.76rem; font-weight: 600; cursor: pointer;">
                                    Open HR Centralized View &rarr;
                                </button>
                            </div>
                        ` : ''}

                        <!-- Active Warning / Risk Notification Banners for Employee -->
                        ${!isHr && activeAlerts.length > 0 ? `
                            <div style="display: flex; flex-direction: column; gap: 10px;">
                                ${activeAlerts.map(n => {
                                    const meta = getHrStatusMeta(n.warning_stage);
                                    const stageCls = n.warning_stage.toLowerCase().replace(/\s+/g, "-");
                                    return `
                                        <div class="emp-notif-banner stage-${stageCls}" style="border-radius: 8px; padding: 12px 14px;">
                                            <div style="flex: 1;">
                                                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                                    <span class="zoho-session-meta-pill ${meta.cssClass}">${meta.icon}${this.escapeHtml(meta.label)}</span>
                                                    <strong style="font-size: 0.85rem; color: #0f172a;">${this.escapeHtml(n.title)}</strong>
                                                </div>
                                                <div style="font-size: 0.78rem; color: #334155; margin-top: 5px; line-height: 1.4;">
                                                    ${this.escapeHtml(n.message)}
                                                </div>
                                                ${renderWarningStepperHtml(n.warning_stage)}
                                            </div>
                                            ${n.assignment_id ? `
                                                <button class="zoho-btn-track-action btn-open-course-modal"
                                                    data-assignment-id="${n.assignment_id}"
                                                    style="background: #0077cc; color: #ffffff; border-color: #0077cc; white-space: nowrap;">
                                                    Update Progress
                                                </button>
                                            ` : ""}
                                        </div>
                                    `;
                                }).join("")}
                            </div>
                        ` : ''}

                        <!-- Activity / Course Session Cards List -->
                        <div class="zoho-activity-list" id="zoho-sessions-container">
                            <!-- 1. The exact upcoming session card from the attached screenshot -->
                            <div class="zoho-session-card">
                                <div class="zoho-session-left">
                                    <div class="zoho-session-icon">
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                                            <line x1="8" y1="21" x2="16" y2="21"></line>
                                            <line x1="12" y1="17" x2="12" y2="21"></line>
                                        </svg>
                                    </div>
                                    <div class="zoho-session-content">
                                        <div class="zoho-session-title">LangChain Day-4 ~ LangChain in Action: Build and Deploy Real-World GenAI Applications Batch - 4</div>
                                        <div class="zoho-session-subtitle">There is an upcoming session in the course you have been enrolled in</div>
                                    </div>
                                </div>
                                <div class="zoho-session-right">
                                    <span class="zoho-session-starts">Starts at</span>
                                    <span class="zoho-session-time">1:00 PM</span>
                                    <span class="zoho-session-date">(Asia/Kolkata), Nov 19</span>
                                </div>
                            </div>

                            <!-- 2. Assigned certification courses from backend database (Multiple courses per employee!) -->
                            ${courses.map(c => {
                const statusClass = (c.course_status || "Not Started").toLowerCase().replace(" ", "-");
                const isComplete = c.course_status === "Completed";
                return `
                                    <div class="zoho-session-card">
                                        <div class="zoho-session-left">
                                            <div class="zoho-session-icon">
                                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                                                    <line x1="8" y1="21" x2="16" y2="21"></line>
                                                    <line x1="12" y1="17" x2="12" y2="21"></line>
                                                </svg>
                                            </div>
                                            <div class="zoho-session-content">
                                                <div class="zoho-session-title">
                                                    ${c.course ? `${c.course.course_code} ~ ${c.course.course_name}` : (c.certification_name || 'Corporate Certification Course')}
                                                </div>
                                                <div class="zoho-session-subtitle">
                                                    ${c.course ? c.course.description : 'Official employee certification curriculum with weekly milestone tracking.'}
                                                </div>
                                                <div class="zoho-session-progress-row">
                                                    <div class="zoho-progress-mini-bar">
                                                        <div class="zoho-progress-mini-fill ${isComplete ? 'completed' : ''}" style="width: ${c.progress_percentage || 0}%;"></div>
                                                    </div>
                                                    <span style="font-size: 0.72rem; font-weight: 700; color: #1e293b;">${c.progress_percentage || 0}%</span>
                                                    <span class="zoho-session-meta-pill ${statusClass}">${c.course_status}</span>
                                                    ${(() => {
                                                        const hrMeta = getHrStatusMeta(c.admin_status);
                                                        return (hrMeta.isWarning || hrMeta.isRisk)
                                                            ? `<span class="zoho-session-meta-pill ${hrMeta.cssClass}" title="${hrMeta.label}">${hrMeta.icon}${hrMeta.shortLabel}</span>`
                                                            : '';
                                                    })()}
                                                    <button class="zoho-btn-track-action btn-open-course-modal" 
                                                        data-assignment-id="${c.id}" 
                                                        data-code="${c.course ? c.course.course_code : ''}" 
                                                        data-status="${c.course_status}" 
                                                        data-pct="${c.progress_percentage}" 
                                                        data-exam="${c.exam_date || ''}" 
                                                        data-notes="${c.latest_comments || ''}">
                                                        Update Progress
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="zoho-session-right">
                                            <span class="zoho-session-starts">Exam Target</span>
                                            <span class="zoho-session-time">${c.exam_date ? c.exam_date : 'Pending'}</span>
                                            <span class="zoho-session-date">Syncs to HR Grid</span>
                                        </div>
                                    </div>
                                `;
            }).join("")}

                            <!-- 3. Additional batch session card matching the layout in the screenshot -->
                            <div class="zoho-session-card">
                                <div class="zoho-session-left">
                                    <div class="zoho-session-icon">
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                                            <line x1="8" y1="21" x2="16" y2="21"></line>
                                            <line x1="12" y1="17" x2="12" y2="21"></line>
                                        </svg>
                                    </div>
                                    <div class="zoho-session-content">
                                        <div class="zoho-session-title">LangChain Day-4 ~ LangChain in Action: Build and Deploy Real-World GenAI Applications Batch - 4</div>
                                        <div class="zoho-session-subtitle">There is an upcoming session in the course you have been enrolled in</div>
                                    </div>
                                </div>
                                <div class="zoho-session-right">
                                    <span class="zoho-session-starts">Starts at</span>
                                    <span class="zoho-session-time">1:00 PM</span>
                                    <span class="zoho-session-date">(Asia/Kolkata), Nov 19</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Setup Check-in / Timer Interactive Toggle
            this.setupCheckinTimer(viewport);

            // Setup Activity Tabs listeners with exclusive HR guard
            this.setupActivityTabs(viewport, isHr);

            // Setup Update Progress Modal listeners for all courses
            this.setupProgressModal(viewport, courses, empId);

            // Wire direct HR button if present
            const btnDirectHr = viewport.querySelector("#btn-open-hr-grid-direct");
            if (btnDirectHr) {
                btnDirectHr.addEventListener("click", () => {
                    store.setState({ zohoActiveTab: "admin" });
                    this.renderCurrentTab(document.getElementById("zoho-app-container"));
                });
            }

        } catch (err) {
            console.error("Error rendering Zoho Activities Dashboard:", err);
            viewport.innerHTML = `<div style="color: #ef4444; padding: 3rem; text-align: center;">Error loading Zoho data. Please check backend connection.</div>`;
        }
    }

    /**
     * Interactive Live Digital Check-in Timer (00 : 00 : 00)
     */
    static setupCheckinTimer(viewport) {
        const timerBadge = viewport.querySelector("#emp-timer-badge");
        const timerDisplay = viewport.querySelector("#emp-timer-display");
        const statusText = viewport.querySelector("#emp-checkin-text");

        if (!timerBadge) return;

        timerBadge.addEventListener("click", () => {
            this.isCheckedIn = !this.isCheckedIn;

            if (this.isCheckedIn) {
                statusText.textContent = "Checked in";
                statusText.classList.add("checked-in");
                store.showToast("Checked in successfully at Zoho People!", "success");

                if (!this.timerInterval) {
                    this.timerInterval = setInterval(() => {
                        this.timerSeconds++;
                        if (timerDisplay) {
                            timerDisplay.textContent = this.formatTimer(this.timerSeconds);
                        }
                    }, 1000);
                }
            } else {
                statusText.textContent = "Yet to check-in";
                statusText.classList.remove("checked-in");
                store.showToast("Checked out of Zoho People", "info");

                if (this.timerInterval) {
                    clearInterval(this.timerInterval);
                    this.timerInterval = null;
                }
            }
        });
    }

    static formatTimer(totalSecs) {
        const hrs = String(Math.floor(totalSecs / 3600)).padStart(2, '0');
        const mins = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, '0');
        const secs = String(totalSecs % 60).padStart(2, '0');
        return `${hrs} : ${mins} : ${secs}`;
    }

    /**
     * Activity tab buttons with strict access control on Approvals
     */
    static setupActivityTabs(viewport, isHr) {
        const tabs = viewport.querySelectorAll(".zoho-act-tab");
        tabs.forEach(tab => {
            tab.addEventListener("click", () => {
                const tabName = tab.getAttribute("data-act-tab");

                if (tabName === "approvals") {
                    if (isHr) {
                        store.setState({ zohoActiveTab: "admin" });
                        this.renderCurrentTab(document.getElementById("zoho-app-container"));
                    }
                    return;
                }

                tabs.forEach(t => t.classList.remove("active"));
                tab.classList.add("active");
            });
        });

        const moreLink = viewport.querySelector("#btn-dept-more");
        if (moreLink) {
            moreLink.addEventListener("click", (e) => {
                e.preventDefault();
                store.showToast("Viewing all 2,374 Wissen Technology organization members", "info");
            });
        }
    }

    /**
     * Progress Update Modal Wireup & Validation for Each Certification
     */
    static setupProgressModal(viewport, courses, empId) {
        const modal = document.querySelector("#zoho-progress-modal");
        const selectCourse = document.querySelector("#modal-select-course");
        const selectStatus = document.querySelector("#modal-select-status");
        const inputPct = document.querySelector("#modal-input-pct");
        const inputExam = document.querySelector("#modal-input-exam");
        const inputNotes = document.querySelector("#modal-input-notes");
        const form = document.querySelector("#zoho-modal-form");

        // Populate all employee's assigned courses in dropdown
        if (selectCourse && courses.length > 0) {
            selectCourse.innerHTML = courses.map(c => `
                <option value="${c.id}" data-status="${c.course_status}" data-pct="${c.progress_percentage}" data-exam="${c.exam_date || ''}" data-notes="${c.latest_comments || ''}">
                    ${c.course ? c.course.course_code : 'Course'} - ${c.course ? c.course.course_name : c.certification_name} (${c.progress_percentage}%)
                </option>
            `).join("");

            // When user changes course selection inside modal, update other fields
            selectCourse.addEventListener("change", (e) => {
                const selectedOpt = selectCourse.options[selectCourse.selectedIndex];
                if (selectedOpt) {
                    const st = selectedOpt.getAttribute("data-status") || "In Progress";
                    const pct = selectedOpt.getAttribute("data-pct") || "50";
                    const ex = selectedOpt.getAttribute("data-exam") || "";
                    const nt = selectedOpt.getAttribute("data-notes") || "";

                    selectStatus.value = st;
                    selectStatus.dispatchEvent(new Event("change"));
                    if (inputPct && st === "In Progress") inputPct.value = pct;
                    if (inputExam) inputExam.value = ex;
                    if (inputNotes) inputNotes.value = nt;
                }
            });
        }

        // Automatic business rules on status change
        if (selectStatus && inputPct) {
            selectStatus.addEventListener("change", (e) => {
                const val = e.target.value;
                if (val === "Not Started") {
                    inputPct.value = 0;
                    inputPct.disabled = true;
                } else if (val === "Completed") {
                    inputPct.value = 100;
                    inputPct.disabled = true;
                } else {
                    inputPct.disabled = false;
                    if (parseInt(inputPct.value) <= 0 || parseInt(inputPct.value) >= 100) {
                        inputPct.value = 50;
                    }
                }
            });
        }

        // Open modal from any course card or notification banner button with pre-selected values
        const updateBtns = viewport.querySelectorAll(".btn-open-course-modal");
        updateBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                const asgnId = btn.getAttribute("data-assignment-id");
                const matchedCourse = courses.find(c => String(c.id) === String(asgnId));
                const curStatus = btn.getAttribute("data-status") || (matchedCourse ? matchedCourse.course_status : "In Progress");
                const curPct = btn.getAttribute("data-pct") || (matchedCourse ? String(matchedCourse.progress_percentage ?? 50) : "50");
                const curExam = btn.getAttribute("data-exam") || (matchedCourse && matchedCourse.exam_date ? matchedCourse.exam_date : "");
                const curNotes = btn.getAttribute("data-notes") || (matchedCourse && matchedCourse.latest_comments ? matchedCourse.latest_comments : "");

                if (selectCourse) selectCourse.value = asgnId;
                if (selectStatus) {
                    selectStatus.value = curStatus;
                    selectStatus.dispatchEvent(new Event("change"));
                }
                if (inputPct && curStatus === "In Progress") inputPct.value = curPct;
                if (inputExam) inputExam.value = curExam;
                if (inputNotes) inputNotes.value = curNotes;

                modal.classList.remove("hidden");
            });
        });

        // Form submit handler
        if (form) {
            form.onsubmit = async (e) => {
                e.preventDefault();
                const asgnId = parseInt(selectCourse.value);
                const statusVal = selectStatus.value;
                const pctVal = parseInt(inputPct.value);
                const examVal = inputExam.value || null;
                const notesVal = inputNotes.value.trim() || null;

                try {
                    await ApiService.submitProgress({
                        assignment_id: asgnId,
                        course_status: statusVal,
                        progress_percentage: pctVal,
                        exam_date: examVal,
                        comments: notesVal
                    }, empId);

                    store.showToast("Progress successfully saved and synced to centralized HR records!", "success");
                    modal.classList.add("hidden");
                    await this.renderZohoActivitiesDashboard(viewport, empId);
                } catch (err) {
                    store.showToast(err.message, "error");
                }
            };
        }
    }

    /**
     * Zoho HR Admin Training & Certification Records Grid (Exclusive to HR)
     * Groups by unique employee so no employee is repeated, provides
     * course selection, administrative verification & modification with mandatory
     * audit logging, and full audit history trail matching external dashboard.
     */
    static async renderZohoAdminGrid(viewport) {
        viewport.innerHTML = `
            <div style="text-align: center; padding: 4rem; color: #64748b;">
                <div style="font-size: 1.5rem; margin-bottom: 8px;">📊</div>
                <div>Loading Zoho Centralized HR Admin Records...</div>
            </div>
        `;

        try {
            const [stats, assignments] = await Promise.all([
                ApiService.getAdminDashboard(),
                ApiService.getAdminAssignments()
            ]);

            // Group assignments by unique employee
            const employeeMap = new Map();
            const allAvailableCourseCodes = new Set();

            for (const a of assignments) {
                const empId = a.employee ? a.employee.employee_id : "UNKNOWN";
                if (!employeeMap.has(empId)) {
                    employeeMap.set(empId, {
                        employee: a.employee,
                        assignments: []
                    });
                }
                employeeMap.get(empId).assignments.push(a);

                if (a.course && a.course.course_code) {
                    allAvailableCourseCodes.add(a.course.course_code);
                }
            }

            const uniqueEmployees = Array.from(employeeMap.values());

            viewport.innerHTML = `
                <div style="padding: 24px; max-width: 1380px; margin: 0 auto; width: 100%;">
                    <!-- Admin Header Card -->
                    <div class="zoho-hr-summary">
                        <div class="zoho-hr-summary-header">
                            <div class="zoho-hr-summary-title">
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <strong style="color: #166534; font-size: 0.95rem;">HR Centralized View (Zoho People Grid)</strong>
                                <span style="background: #dcfce7; color: #15803d; font-size: 0.70rem; font-weight: 700; padding: 2px 8px; border-radius: 999px;">EXCLUSIVE HR ACCESS</span>
                            </div>
                            </div>
                            <button id="zoho-btn-excel" class="btn btn-outline btn-sm zoho-hr-export">
                                Download Spreadsheet (.xlsx)
                            </button>
                        </div>
                        <div class="zoho-hr-kpi-grid" id="zoho-header-stats-text" aria-label="HR enrollment summary">
                            <div class="zoho-hr-kpi-card total-enrolled">
                                <span class="zoho-hr-kpi-icon" aria-hidden="true">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"></path>
                                        <path d="M8 7h8M8 11h8"></path>
                                    </svg>
                                </span>
                                <span class="zoho-hr-kpi-copy">
                                    <span class="zoho-hr-kpi-label">Total Enrolled</span>
                                    <strong class="zoho-hr-kpi-value" id="zoho-kpi-total-enrolled">${stats.total_assignments}</strong>
                                </span>
                            </div>
                            <div class="zoho-hr-kpi-card unique-employees">
                                <span class="zoho-hr-kpi-icon" aria-hidden="true">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                                        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                        <circle cx="10" cy="7" r="4"></circle>
                                        <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"></path>
                                    </svg>
                                </span>
                                <span class="zoho-hr-kpi-copy">
                                    <span class="zoho-hr-kpi-label">Unique Employees</span>
                                    <strong class="zoho-hr-kpi-value" id="zoho-kpi-unique-employees">${uniqueEmployees.length}</strong>
                                </span>
                            </div>
                            <div class="zoho-hr-kpi-card warnings">
                                <span class="zoho-hr-kpi-icon" aria-hidden="true">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                                        <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                                    </svg>
                                </span>
                                <span class="zoho-hr-kpi-copy">
                                    <span class="zoho-hr-kpi-label" id="zoho-kpi-warnings-label">Warnings (W1:${stats.warning_1 || 0}/W2:${stats.warning_2 || 0}/W3:${stats.warning_3 || 0})</span>
                                    <strong class="zoho-hr-kpi-value" id="zoho-kpi-warnings">${stats.total_warnings || 0}</strong>
                                </span>
                            </div>
                            <div class="zoho-hr-kpi-card on-risk">
                                <span class="zoho-hr-kpi-icon" aria-hidden="true">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                                        <path d="m10.3 3.9-8 13.8A2 2 0 0 0 4 20.7h16a2 2 0 0 0 1.7-3l-8-13.8a2 2 0 0 0-3.4 0Z"></path>
                                        <path d="M12 9v4m0 4h.01"></path>
                                    </svg>
                                </span>
                                <span class="zoho-hr-kpi-copy">
                                    <span class="zoho-hr-kpi-label">On-Risk Alerts</span>
                                    <strong class="zoho-hr-kpi-value" id="zoho-kpi-on-risk">${stats.on_risk}</strong>
                                </span>
                            </div>
                            <div class="zoho-hr-kpi-card certified">
                                <span class="zoho-hr-kpi-icon" aria-hidden="true">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                                        <circle cx="12" cy="8" r="6"></circle>
                                        <path d="m8.2 13.5-.7 8.5 4.5-2.7 4.5 2.7-.7-8.5M9.5 8l1.7 1.7L14.8 6"></path>
                                    </svg>
                                </span>
                                <span class="zoho-hr-kpi-copy">
                                    <span class="zoho-hr-kpi-label">Certified</span>
                                    <strong class="zoho-hr-kpi-value" id="zoho-kpi-certified">${stats.certified}</strong>
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Main Panel with Tabs for Course Enrollments and Audit History -->
                    <div class="zoho-card" style="padding: 16px;">
                        <!-- Navigation Header with View Tabs & Filters -->
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 12px; border-bottom: 1px solid #edf1f6; padding-bottom: 12px;">
                            <!-- Tabs: Course Enrollments vs Audit History Trail -->
                            <div style="display: flex; gap: 8px;">
                                <button id="zoho-tab-asgn-btn" style="padding: 6px 14px; border: 1px solid #0077cc; background: #0077cc; color: #ffffff; border-radius: 4px; font-size: 0.78rem; font-weight: 600; cursor: pointer; transition: all 150ms ease;">
                                    📊 Course Enrollments
                                </button>
                                <button id="zoho-tab-audit-btn" style="padding: 6px 14px; border: 1px solid #cbd5e1; background: #ffffff; color: #475569; border-radius: 4px; font-size: 0.78rem; font-weight: 600; cursor: pointer; transition: all 150ms ease;">
                                    📜 Audit History Trail
                                </button>
                            </div>

                            <!-- Right Controls: Return link -->
                            <div style="display: flex; align-items: center; gap: 14px;">
                                <button id="btn-back-to-activities" style="background: transparent; border: none; color: #0077cc; font-size: 0.82rem; font-weight: 600; cursor: pointer;">
                                    &larr; Return to My Space (Activities)
                                </button>
                            </div>
                        </div>

                        <!-- HR Course Enrollments Search, Certificate, Date & Sort Filter Bar -->
                        <div id="zoho-sync-filter-wrap" style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
                            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                <input
                                    type="text"
                                    id="zoho-hr-search-input"
                                    placeholder="Search employee name, ID, or course..."
                                    style="padding: 6px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; min-width: 220px; background: #ffffff; color: #1e293b;"
                                />
                                <select id="global-course-filter" style="padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; font-weight: 600; color: #1e293b; background: #ffffff; cursor: pointer;">
                                    <option value="">All Certificates</option>
                                    ${Array.from(allAvailableCourseCodes).sort().map(code => `<option value="${code}">${code}</option>`).join("")}
                                </select>
                                <div style="display: flex; align-items: center; gap: 4px;">
                                    <input
                                        type="date"
                                        id="zoho-hr-date-filter"
                                        title="Filter by Exam Date or Certified Date"
                                        style="padding: 5px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; color: #1e293b; background: #ffffff;"
                                    />
                                    <button type="button" id="zoho-hr-date-clear" class="hidden" style="padding: 5px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.72rem; background: #ffffff; color: #475569; cursor: pointer;">Clear</button>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <span style="font-size: 0.75rem; color: #64748b; font-weight: 600;">Sort:</span>
                                <select id="zoho-hr-sort-select" style="padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; font-weight: 600; color: #1e293b; background: #ffffff; cursor: pointer;">
                                    <option value="name-asc">Alphabetical (A–Z)</option>
                                    <option value="name-desc">Alphabetical (Z–A)</option>
                                    <option value="exam-asc">Exam Date (Soonest)</option>
                                    <option value="exam-desc">Exam Date (Latest)</option>
                                    <option value="cert-desc">Certified Date (Newest)</option>
                                    <option value="progress-desc">Progress (High–Low)</option>
                                </select>
                            </div>
                        </div>

                        <!-- SECTION 1: Course Enrollments Table -->
                        <div id="zoho-section-enrollments" class="table-responsive">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>Employee ID</th>
                                        <th>Employee Name</th>
                                        <th style="min-width: 210px;">Course (Select Course)</th>
                                        <th>Progress</th>
                                        <th>Course Status</th>
                                        <th>Admin Status</th>
                                        <th>Planned Exam</th>
                                        <th>Week 1</th>
                                        <th>Week 2</th>
                                        <th>Latest Comments</th>
                                        <th style="text-align: center;">Actions</th>
                                    </tr>
                                </thead>
                                <tbody id="zoho-admin-grid-tbody">
                                    ${uniqueEmployees.map(empData => {
                const emp = empData.employee;
                const empId = emp ? emp.employee_id : "";
                const firstAsgn = empData.assignments[0];

                return `
                                            <tr id="row-emp-${empId}" data-emp-id="${empId}">
                                                <td><code>${empId}</code></td>
                                                <td><strong>${emp ? emp.name : ''}</strong></td>
                                                <td>
                                                    <select class="zoho-table-course-select" data-emp-id="${empId}" style="width: 100%; max-width: 250px; padding: 5px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; font-weight: 600; color: #1e293b; background: #ffffff; cursor: pointer;">
                                                        ${empData.assignments.map(a => {
                                                            const hrMeta = getHrStatusMeta(a.admin_status);
                                                            const flag = (hrMeta.isWarning || hrMeta.isRisk) ? ` [${hrMeta.shortLabel}]` : "";
                                                            return `
                                                                <option value="${a.id}" ${a.id === firstAsgn.id ? 'selected' : ''}>
                                                                    ${a.course ? a.course.course_code : 'Course'} - ${a.course ? a.course.course_name : a.certification_name} (${a.progress_percentage}%)${flag}
                                                                </option>
                                                            `;
                                                        }).join("")}
                                                    </select>
                                                </td>
                                                <td class="cell-progress">
                                                    <!-- Filled dynamically -->
                                                </td>
                                                <td class="cell-course-status">
                                                    <!-- Filled dynamically -->
                                                </td>
                                                <td class="cell-admin-status">
                                                    <!-- Filled dynamically -->
                                                </td>
                                                <td class="cell-exam-date">
                                                    <!-- Filled dynamically -->
                                                </td>
                                                <td class="cell-week-1">
                                                    <!-- Filled dynamically -->
                                                </td>
                                                <td class="cell-week-2">
                                                    <!-- Filled dynamically -->
                                                </td>
                                                <td class="cell-comments" style="max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                                    <!-- Filled dynamically -->
                                                </td>
                                                <td class="cell-actions" style="text-align: center; white-space: nowrap;">
                                                    <div style="display: inline-flex; gap: 5px; align-items: center;">
                                                        <button class="btn-zoho-warn" data-emp-id="${empId}" data-asgn-id="${firstAsgn.id}" style="background: #fffbeb; border: 1px solid #f59e0b; color: #b45309; padding: 4px 8px; border-radius: 4px; font-size: 0.74rem; font-weight: 600; cursor: pointer;">
                                                            ⚠️ Warn
                                                        </button>
                                                        <button class="btn-zoho-verify-edit" data-emp-id="${empId}" data-asgn-id="${firstAsgn.id}" style="background: #ffffff; border: 1px solid #0077cc; color: #0077cc; padding: 4px 10px; border-radius: 4px; font-size: 0.76rem; font-weight: 600; cursor: pointer; transition: all 150ms ease;">
                                                            ✏️ Verify / Edit
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        `;
            }).join("")}
                                </tbody>
                            </table>
                        </div>

                        <!-- SECTION 2: Audit History Trail Table (Section 3.2 & 5.4) -->
                        <div id="zoho-section-audit" class="table-responsive hidden">
                            <div style="margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                                <div style="font-size: 0.82rem; color: #475569;">
                                    Tracks all administrative changes, before/after values, timestamps, and mandatory modification reasons.
                                </div>
                                <button id="btn-refresh-zoho-audit" style="background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; padding: 4px 10px; border-radius: 4px; font-size: 0.74rem; font-weight: 600; cursor: pointer;">
                                    🔄 Refresh Audit Log
                                </button>
                            </div>
                            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
                                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                    <input
                                        type="text"
                                        id="zoho-audit-search-input"
                                        placeholder="Search employee, admin, certificate, reason..."
                                        style="padding: 6px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; min-width: 230px; background: #ffffff; color: #1e293b;"
                                    />
                                    <select id="zoho-audit-cert-filter" style="padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; font-weight: 600; color: #1e293b; background: #ffffff; cursor: pointer;">
                                        <option value="">All Certificates</option>
                                        ${Array.from(allAvailableCourseCodes).sort().map(code => `<option value="${code}">${code}</option>`).join("")}
                                    </select>
                                    <div style="display: flex; align-items: center; gap: 4px;">
                                        <input
                                            type="date"
                                            id="zoho-audit-date-filter"
                                            title="Filter audit logs by modification date"
                                            style="padding: 5px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; color: #1e293b; background: #ffffff;"
                                        />
                                        <button type="button" id="zoho-audit-date-clear" class="hidden" style="padding: 5px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.72rem; background: #ffffff; color: #475569; cursor: pointer;">Clear</button>
                                    </div>
                                </div>
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <span style="font-size: 0.75rem; color: #64748b; font-weight: 600;">Sort:</span>
                                    <select id="zoho-audit-sort-select" style="padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; font-weight: 600; color: #1e293b; background: #ffffff; cursor: pointer;">
                                        <option value="date-desc">Date (Newest First)</option>
                                        <option value="date-asc">Date (Oldest First)</option>
                                        <option value="emp-asc">Employee (A–Z)</option>
                                        <option value="emp-desc">Employee (Z–A)</option>
                                        <option value="cert-asc">Certificate (A–Z)</option>
                                        <option value="admin-asc">Admin (A–Z)</option>
                                    </select>
                                </div>
                            </div>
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
                                <tbody id="zoho-admin-audit-tbody">
                                    <tr><td colspan="5" style="text-align: center; padding: 2rem; color: #64748b;">Loading audit trail...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- ZOHO ADMINISTRATIVE VERIFICATION & AUDIT MODAL -->
                    <div id="zoho-admin-audit-modal" class="zoho-modal-backdrop hidden">
                        <div class="zoho-modal-card">
                            <div class="zoho-modal-header">
                                <div>
                                    <div class="zoho-modal-title">Administrative Verification & Modification</div>
                                    <div style="font-size: 0.75rem; color: #cbd5e1; margin-top: 2px;" id="zoho-audit-modal-subtitle">
                                        Editing record
                                    </div>
                                </div>
                                <button type="button" class="zoho-modal-close-btn" id="zoho-audit-modal-close">&times;</button>
                            </div>
                            <form id="zoho-admin-audit-form">
                                <div class="zoho-modal-body">
                                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
                                        <div class="form-group">
                                            <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Course Progress Status</label>
                                            <select id="zoho-edit-course-status" class="form-select" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;">
                                                <option value="Not Started">Not Started</option>
                                                <option value="In Progress">In Progress</option>
                                                <option value="Completed">Completed</option>
                                            </select>
                                        </div>
                                        <div class="form-group">
                                            <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Progress Percentage (%)</label>
                                            <input type="number" id="zoho-edit-progress-pct" class="form-input" min="0" max="100" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;" />
                                        </div>
                                    </div>

                                    <!-- Overall Administrative Status (Sequential Warning 1 -> 2 -> 3 -> On Risk) -->
                                    <div class="form-group" style="margin-bottom: 12px;">
                                        <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Overall Administrative Status (HR Status)</label>
                                        <select id="zoho-edit-admin-status" class="form-select" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;">
                                            <option value="In Progress">In Progress</option>
                                            <option value="Warning 1">⚠️ Warning 1 (1st Warning - Day 1)</option>
                                            <option value="Warning 2">⚠️ Warning 2 (2nd Warning - Day 2)</option>
                                            <option value="Warning 3">🔔 Warning 3 (3rd Warning - Day 3)</option>
                                            <option value="On Risk">🚨 On Risk (Final)</option>
                                            <option value="Certified">Certified</option>
                                        </select>
                                        <div id="zoho-edit-stepper-wrap"></div>
                                        <div style="font-size: 0.72rem; color: #64748b; margin-top: 4px;">
                                            Sequence: Warning 1 (Day 1) &rarr; Warning 2 (Day 2) &rarr; Warning 3 (Day 3) &rarr; On Risk (Final). Employee is notified automatically.
                                        </div>
                                    </div>

                                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
                                        <div class="form-group">
                                            <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Planned Exam Date</label>
                                            <input type="date" id="zoho-edit-exam-date" class="form-input" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;" />
                                        </div>
                                        <div class="form-group">
                                            <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155; margin-bottom: 4px; display: block;">Certified Date</label>
                                            <input type="date" id="zoho-edit-cert-date" class="form-input" style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit;" />
                                        </div>
                                    </div>

                                    <!-- Mandatory Audit Rationale (Section 3.2 & 5.4) -->
                                    <div class="form-group" style="background: #f8fafc; padding: 12px; border-radius: 6px; border: 1px solid #e2e8f0; margin-bottom: 12px;">
                                        <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #0f172a; margin-bottom: 4px; display: block;">
                                            Modification Reason & Audit Note <span style="color: #ef4444;">*</span>
                                        </label>
                                        <textarea 
                                            id="zoho-edit-audit-reason" 
                                            rows="2" 
                                            class="form-textarea" 
                                            placeholder="Explain why this administrative change is being recorded in Zoho People..." 
                                            style="width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.85rem; font-family: inherit; resize: vertical;"
                                            required
                                        ></textarea>
                                        <div style="font-size: 0.72rem; color: #64748b; margin-top: 4px;">
                                            Audited under HR Admin: <strong>Sarah Jenkins (HR001)</strong>
                                        </div>
                                    </div>
                                </div>

                                <div class="zoho-modal-footer">
                                    <button type="button" class="zoho-btn-cancel" id="zoho-audit-modal-cancel">Cancel</button>
                                    <button type="submit" class="zoho-btn-save">Save & Audit Record</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            `;

            // Helper to update a row's details for a given assignment
            const updateRowForAssignment = (rowEl, asgn) => {
                if (!rowEl || !asgn) return;

                // Update the Verify/Edit and Warn buttons' target assignment id
                const btnEdit = rowEl.querySelector(".btn-zoho-verify-edit");
                if (btnEdit) {
                    btnEdit.setAttribute("data-asgn-id", asgn.id);
                }
                const btnWarn = rowEl.querySelector(".btn-zoho-warn");
                if (btnWarn) {
                    btnWarn.setAttribute("data-asgn-id", asgn.id);
                    const meta = getHrStatusMeta(asgn.admin_status);
                    if (meta.nextStage && asgn.course_status !== "Completed") {
                        btnWarn.style.display = "inline-block";
                        btnWarn.textContent = meta.nextStage === "On Risk" ? "🚨 On Risk" : `⚠️ ${meta.nextStage}`;
                        btnWarn.title = `Escalate to ${meta.nextStage} and notify employee`;
                    } else {
                        btnWarn.style.display = "none";
                    }
                }

                // 1. Progress
                const cellProgress = rowEl.querySelector(".cell-progress");
                if (cellProgress) {
                    const isComplete = asgn.course_status === "Completed";
                    cellProgress.innerHTML = `
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <div class="zoho-progress-mini-bar" style="width: 70px;">
                                <div class="zoho-progress-mini-fill ${isComplete ? 'completed' : ''}" style="width: ${asgn.progress_percentage || 0}%;"></div>
                            </div>
                            <strong style="font-size: 0.8rem; color: #1e293b;">${asgn.progress_percentage || 0}%</strong>
                        </div>
                    `;
                }

                // 2. Course Status
                const cellCourseStatus = rowEl.querySelector(".cell-course-status");
                if (cellCourseStatus) {
                    const st = asgn.course_status || "Not Started";
                    cellCourseStatus.innerHTML = `
                        <span class="zoho-session-meta-pill ${st.toLowerCase().replace(' ', '-')}">${st}</span>
                    `;
                }

                // 3. Admin Status
                const cellAdminStatus = rowEl.querySelector(".cell-admin-status");
                if (cellAdminStatus) {
                    const ast = asgn.admin_status || "In Progress";
                    const meta = getHrStatusMeta(ast);
                    cellAdminStatus.innerHTML = `
                        <span class="zoho-session-meta-pill ${meta.cssClass}" title="${meta.label}">
                            ${meta.icon}${ast}
                        </span>
                    `;
                }

                // 4. Planned Exam
                const cellExam = rowEl.querySelector(".cell-exam-date");
                if (cellExam) {
                    cellExam.innerHTML = asgn.exam_date ? asgn.exam_date : `<span style="color: #94a3b8;">Not set</span>`;
                }

                // 5. Week 1 and Week 2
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
                const cellW1 = rowEl.querySelector(".cell-week-1");
                if (cellW1) cellW1.textContent = w1;

                const cellW2 = rowEl.querySelector(".cell-week-2");
                if (cellW2) cellW2.textContent = w2;

                // 6. Comments
                const cellComments = rowEl.querySelector(".cell-comments");
                if (cellComments) {
                    const notes = asgn.latest_comments || "";
                    cellComments.textContent = notes || "-";
                    cellComments.title = notes;
                    cellComments.style.color = notes ? "#334155" : "#94a3b8";
                }
            };

            const hrFilterState = {
                search: "",
                certCode: "",
                dateStr: "",
                sortBy: "name-asc"
            };

            const renderEnrollmentRows = () => {
                const tbody = viewport.querySelector("#zoho-admin-grid-tbody");
                if (!tbody) return;

                const filteredEmployees = filterAndSortHrEmployees(uniqueEmployees, hrFilterState);
                if (filteredEmployees.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="11" style="text-align: center; padding: 2rem; color: #64748b;">No employees match the selected search or filter criteria.</td></tr>`;
                    return;
                }

                tbody.innerHTML = filteredEmployees.map(empData => {
                    const emp = empData.employee;
                    const empId = emp ? emp.employee_id : "";
                    const targetAsgn = (hrFilterState.certCode
                        ? empData.assignments.find(a => a.course && a.course.course_code === hrFilterState.certCode)
                        : null) || empData.assignments[0];

                    return `
                        <tr id="row-emp-${empId}" data-emp-id="${empId}">
                            <td><code>${empId}</code></td>
                            <td><strong>${emp ? emp.name : ''}</strong></td>
                            <td>
                                <select class="zoho-table-course-select" data-emp-id="${empId}" style="width: 100%; max-width: 250px; padding: 5px 8px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.78rem; font-family: inherit; font-weight: 600; color: #1e293b; background: #ffffff; cursor: pointer;">
                                    ${empData.assignments.map(a => `
                                        <option value="${a.id}" ${a.id === targetAsgn.id ? 'selected' : ''}>
                                            ${a.course ? a.course.course_code : 'Course'} - ${a.course ? a.course.course_name : a.certification_name} (${a.progress_percentage}%)
                                        </option>
                                    `).join("")}
                                </select>
                            </td>
                            <td class="cell-progress"></td>
                            <td class="cell-course-status"></td>
                            <td class="cell-admin-status"></td>
                            <td class="cell-exam-date"></td>
                            <td class="cell-week-1"></td>
                            <td class="cell-week-2"></td>
                            <td class="cell-comments" style="max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"></td>
                            <td class="cell-actions" style="text-align: center;">
                                <button class="btn-zoho-verify-edit" data-emp-id="${empId}" data-asgn-id="${targetAsgn.id}" style="background: #ffffff; border: 1px solid #0077cc; color: #0077cc; padding: 4px 10px; border-radius: 4px; font-size: 0.76rem; font-weight: 600; cursor: pointer; transition: all 150ms ease;">
                                    ✏️ Verify / Edit
                                </button>
                            </td>
                        </tr>
                    `;
                }).join("");

                filteredEmployees.forEach(empData => {
                    const empId = empData.employee ? empData.employee.employee_id : "";
                    const row = viewport.querySelector(`#row-emp-${empId}`);
                    const targetAsgn = (hrFilterState.certCode
                        ? empData.assignments.find(a => a.course && a.course.course_code === hrFilterState.certCode)
                        : null) || empData.assignments[0];
                    if (row && targetAsgn) {
                        updateRowForAssignment(row, targetAsgn);
                    }
                });
            };

            // Initial render of Enrollment rows
            renderEnrollmentRows();

            // Event delegation for course dropdown changes inside table
            const gridTbody = viewport.querySelector("#zoho-admin-grid-tbody");
            if (gridTbody) {
                gridTbody.addEventListener("change", (e) => {
                    const sel = e.target.closest(".zoho-table-course-select");
                    if (!sel) return;
                    const selectedAsgnId = parseInt(sel.value);
                    const empId = sel.getAttribute("data-emp-id");
                    const empData = employeeMap.get(empId);
                    if (empData) {
                        const asgn = empData.assignments.find(a => a.id === selectedAsgnId);
                        const row = viewport.querySelector(`#row-emp-${empId}`);
                        if (asgn && row) {
                            updateRowForAssignment(row, asgn);
                        }
                    }
                });
            }

            // Wire HR Employee Search, Certificate, Date & Sort controls
            const hrSearchInput = viewport.querySelector("#zoho-hr-search-input");
            const globalFilter = viewport.querySelector("#global-course-filter");
            const hrDateInput = viewport.querySelector("#zoho-hr-date-filter");
            const hrDateClear = viewport.querySelector("#zoho-hr-date-clear");
            const hrSortSelect = viewport.querySelector("#zoho-hr-sort-select");

            if (hrSearchInput) {
                hrSearchInput.addEventListener("input", (e) => {
                    hrFilterState.search = e.target.value;
                    renderEnrollmentRows();
                });
            }
            if (globalFilter) {
                globalFilter.addEventListener("change", (e) => {
                    hrFilterState.certCode = e.target.value;
                    renderEnrollmentRows();
                });
            }
            if (hrDateInput) {
                hrDateInput.addEventListener("change", (e) => {
                    hrFilterState.dateStr = e.target.value;
                    if (hrDateClear) hrDateClear.classList.toggle("hidden", !hrFilterState.dateStr);
                    renderEnrollmentRows();
                });
            }
            if (hrDateClear) {
                hrDateClear.addEventListener("click", () => {
                    hrFilterState.dateStr = "";
                    if (hrDateInput) hrDateInput.value = "";
                    hrDateClear.classList.add("hidden");
                    renderEnrollmentRows();
                });
            }
            if (hrSortSelect) {
                hrSortSelect.addEventListener("change", (e) => {
                    hrFilterState.sortBy = e.target.value;
                    renderEnrollmentRows();
                });
            }

            // Function to load, filter, sort, and render Zoho Audit Logs table
            let cachedZohoAuditGroups = [];
            const auditFilterState = {
                search: "",
                certCode: "",
                dateStr: "",
                sortBy: "date-desc"
            };

            const renderZohoAuditRows = () => {
                const tbody = viewport.querySelector("#zoho-admin-audit-tbody");
                if (!tbody) return;

                if (cachedZohoAuditGroups.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 2rem; color: #64748b;">No administrative modifications logged yet.</td></tr>`;
                    return;
                }

                const filteredGroups = filterAndSortAuditGroups(cachedZohoAuditGroups, auditFilterState);
                if (filteredGroups.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 2rem; color: #64748b;">No audit records match the selected filters.</td></tr>`;
                    return;
                }

                tbody.innerHTML = filteredGroups.map(g => {
                    const changesHtml = g.changes.map(c => {
                        const orig = (c.original_value !== null && c.original_value !== undefined && c.original_value !== '') ? c.original_value : 'None';
                        const upd = (c.updated_value !== null && c.updated_value !== undefined && c.updated_value !== '') ? c.updated_value : 'None';
                        const origDisplay = c.field_name === 'progress_percentage' ? `${orig}%` : orig;
                        const updDisplay = c.field_name === 'progress_percentage' ? `${upd}%` : upd;

                        return `
                            <div style="margin-bottom: 5px; font-size: 0.8rem; line-height: 1.4;">
                                <span style="font-family: monospace; font-size: 0.76rem; background: #f1f5f9; color: #334155; padding: 2px 6px; border-radius: 3px; font-weight: 600;">${c.field_name}</span>: 
                                <span style="color: #94a3b8; text-decoration: line-through; margin-left: 4px;">${origDisplay}</span>
                                <span style="color: #64748b; margin: 0 4px;">&rarr;</span>
                                <strong style="color: #0077cc;">${updDisplay}</strong>
                            </div>
                        `;
                    }).join("");

                    return `
                        <tr>
                            <td style="font-size: 0.78rem; color: #64748b; white-space: nowrap; vertical-align: top;">
                                ${new Date(g.timestamp).toLocaleString()}
                            </td>
                            <td style="vertical-align: top;">
                                <strong>${g.administrator_name}</strong>
                                <span style="font-size: 0.72rem; color: #64748b; display: block;">(${g.administrator_id})</span>
                            </td>
                            <td style="vertical-align: top;">
                                <code>#${g.assignment_id}</code>
                                ${g.employee_name ? `<div style="font-size: 0.75rem; font-weight: 600; color: #1e293b; margin-top: 2px;">${this.escapeHtml(g.employee_name)}</div>` : ''}
                                ${g.course_code ? `<span style="display: inline-block; font-size: 0.68rem; font-weight: 600; background: #eff6ff; color: #1d4ed8; padding: 1px 5px; border-radius: 3px; margin-top: 2px;">${this.escapeHtml(g.course_code)}</span>` : ''}
                            </td>
                            <td style="vertical-align: top;">
                                ${changesHtml}
                            </td>
                            <td style="max-width: 250px; font-size: 0.8rem; color: #334155; vertical-align: top;">
                                ${g.reason || '-'}
                            </td>
                        </tr>
                    `;
                }).join("");
            };

            const loadZohoAuditLogs = async () => {
                const tbody = viewport.querySelector("#zoho-admin-audit-tbody");
                try {
                    const logs = await ApiService.getAuditLogs();
                    cachedZohoAuditGroups = groupAndEnrichAuditLogs(logs || [], assignments);
                    renderZohoAuditRows();
                } catch (err) {
                    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #ef4444; padding: 2rem;">Failed to fetch audit records.</td></tr>`;
                }
            };

            // Wire Zoho Audit History filters
            const auditSearchInput = viewport.querySelector("#zoho-audit-search-input");
            const auditCertFilter = viewport.querySelector("#zoho-audit-cert-filter");
            const auditDateInput = viewport.querySelector("#zoho-audit-date-filter");
            const auditDateClear = viewport.querySelector("#zoho-audit-date-clear");
            const auditSortSelect = viewport.querySelector("#zoho-audit-sort-select");

            if (auditSearchInput) {
                auditSearchInput.addEventListener("input", (e) => {
                    auditFilterState.search = e.target.value;
                    renderZohoAuditRows();
                });
            }
            if (auditCertFilter) {
                auditCertFilter.addEventListener("change", (e) => {
                    auditFilterState.certCode = e.target.value;
                    renderZohoAuditRows();
                });
            }
            if (auditDateInput) {
                auditDateInput.addEventListener("change", (e) => {
                    auditFilterState.dateStr = e.target.value;
                    if (auditDateClear) auditDateClear.classList.toggle("hidden", !auditFilterState.dateStr);
                    renderZohoAuditRows();
                });
            }
            if (auditDateClear) {
                auditDateClear.addEventListener("click", () => {
                    auditFilterState.dateStr = "";
                    if (auditDateInput) auditDateInput.value = "";
                    auditDateClear.classList.add("hidden");
                    renderZohoAuditRows();
                });
            }
            if (auditSortSelect) {
                auditSortSelect.addEventListener("change", (e) => {
                    auditFilterState.sortBy = e.target.value;
                    renderZohoAuditRows();
                });
            }

            // Tab switching: Course Enrollments vs Audit History Trail
            const tabBtnAsgn = viewport.querySelector("#zoho-tab-asgn-btn");
            const tabBtnAudit = viewport.querySelector("#zoho-tab-audit-btn");
            const secEnrollments = viewport.querySelector("#zoho-section-enrollments");
            const secAudit = viewport.querySelector("#zoho-section-audit");
            const syncFilterWrap = viewport.querySelector("#zoho-sync-filter-wrap");

            tabBtnAsgn.addEventListener("click", () => {
                tabBtnAsgn.style.background = "#0077cc";
                tabBtnAsgn.style.borderColor = "#0077cc";
                tabBtnAsgn.style.color = "#ffffff";

                tabBtnAudit.style.background = "#ffffff";
                tabBtnAudit.style.borderColor = "#cbd5e1";
                tabBtnAudit.style.color = "#475569";

                secEnrollments.classList.remove("hidden");
                secAudit.classList.add("hidden");
                syncFilterWrap.style.display = "flex";
            });

            tabBtnAudit.addEventListener("click", () => {
                tabBtnAudit.style.background = "#0077cc";
                tabBtnAudit.style.borderColor = "#0077cc";
                tabBtnAudit.style.color = "#ffffff";

                tabBtnAsgn.style.background = "#ffffff";
                tabBtnAsgn.style.borderColor = "#cbd5e1";
                tabBtnAsgn.style.color = "#475569";

                secEnrollments.classList.add("hidden");
                secAudit.classList.remove("hidden");
                syncFilterWrap.style.display = "none";
                loadZohoAuditLogs();
            });

            const btnRefreshAudit = viewport.querySelector("#btn-refresh-zoho-audit");
            if (btnRefreshAudit) {
                btnRefreshAudit.addEventListener("click", () => {
                    loadZohoAuditLogs();
                    store.showToast("Refreshed audit log history.", "info");
                });
            }

            // MODAL LOGIC: Setup Verify / Edit Modal
            const auditModal = viewport.querySelector("#zoho-admin-audit-modal");
            const auditModalClose = viewport.querySelector("#zoho-audit-modal-close");
            const auditModalCancel = viewport.querySelector("#zoho-audit-modal-cancel");
            const auditSubtitle = viewport.querySelector("#zoho-audit-modal-subtitle");
            const auditForm = viewport.querySelector("#zoho-admin-audit-form");

            const closeAuditModal = () => auditModal.classList.add("hidden");
            if (auditModalClose) auditModalClose.addEventListener("click", closeAuditModal);
            if (auditModalCancel) auditModalCancel.addEventListener("click", closeAuditModal);
            auditModal.addEventListener("click", (e) => {
                if (e.target === auditModal) closeAuditModal();
            });

            let currentEditingAssignment = null;
            let currentEditingRow = null;

            // Wire up all "Verify / Edit" buttons via event delegation so filtered re-renders keep working
            if (gridTbody) {
                gridTbody.addEventListener("click", (e) => {
                    const btn = e.target.closest(".btn-zoho-verify-edit");
                    if (!btn) return;
                    const asgnId = parseInt(btn.getAttribute("data-asgn-id"));
                    const empId = btn.getAttribute("data-emp-id");
                    const empData = employeeMap.get(empId);
                    if (!empData) return;

                    const asgn = empData.assignments.find(a => a.id === asgnId);
                    if (!asgn) return;

                    currentEditingAssignment = asgn;
                    currentEditingRow = viewport.querySelector(`#row-emp-${empId}`);

                    // Fill modal form fields
                    auditSubtitle.textContent = `Editing: ${empData.employee.name} (${asgn.course ? asgn.course.course_code : 'Course'})`;
                    viewport.querySelector("#zoho-edit-course-status").value = asgn.course_status || "In Progress";
                    viewport.querySelector("#zoho-edit-progress-pct").value = asgn.progress_percentage !== undefined ? asgn.progress_percentage : 0;
                    const adminStatusSelect = viewport.querySelector("#zoho-edit-admin-status");
                    adminStatusSelect.innerHTML = renderAdminStatusOptions(asgn.admin_status || "In Progress");
                    const stepperWrap = viewport.querySelector("#zoho-edit-stepper-wrap");
                    if (stepperWrap) stepperWrap.innerHTML = renderWarningStepperHtml(asgn.admin_status || "In Progress");
                    viewport.querySelector("#zoho-edit-exam-date").value = asgn.exam_date || "";
                    viewport.querySelector("#zoho-edit-cert-date").value = asgn.certified_date || "";
                    viewport.querySelector("#zoho-edit-audit-reason").value = "";

                    auditModal.classList.remove("hidden");
                });
            }

            // Wire quick Warn/Escalate buttons in Zoho HR Grid
            const refreshHeaderStats = async () => {
                const updatedStats = await ApiService.getAdminDashboard();
                const statsValues = {
                    "#zoho-kpi-total-enrolled": updatedStats.total_assignments,
                    "#zoho-kpi-unique-employees": uniqueEmployees.length,
                    "#zoho-kpi-warnings": updatedStats.total_warnings || 0,
                    "#zoho-kpi-on-risk": updatedStats.on_risk,
                    "#zoho-kpi-certified": updatedStats.certified
                };
                for (const [selector, value] of Object.entries(statsValues)) {
                    const statEl = viewport.querySelector(selector);
                    if (statEl) statEl.textContent = value;
                }
                const warnLabelEl = viewport.querySelector("#zoho-kpi-warnings-label");
                if (warnLabelEl) {
                    warnLabelEl.textContent = `Warnings (W1:${updatedStats.warning_1 || 0}/W2:${updatedStats.warning_2 || 0}/W3:${updatedStats.warning_3 || 0})`;
                }
            };

            viewport.querySelectorAll(".btn-zoho-warn").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const asgnId = parseInt(btn.getAttribute("data-asgn-id"));
                    const empId = btn.getAttribute("data-emp-id");
                    const empData = employeeMap.get(empId);
                    const asgn = empData ? empData.assignments.find(a => a.id === asgnId) : null;
                    const row = viewport.querySelector(`#row-emp-${empId}`);
                    if (!asgn) return;

                    const meta = getHrStatusMeta(asgn.admin_status);
                    if (!meta.nextStage) return;

                    try {
                        const updated = await ApiService.escalateAssignment(asgn.id, {
                            administrator_id: "HR001",
                            administrator_name: "Sarah Jenkins",
                            reason: `HR issued ${meta.nextStage} in Zoho People Grid and notified employee to update progress.`,
                        });
                        Object.assign(asgn, updated);
                        if (row) updateRowForAssignment(row, asgn);
                        await refreshHeaderStats();
                        store.showToast(`${empData.employee.name} escalated to ${meta.nextStage} and notified.`, "info");
                    } catch (err) {
                        store.showToast(err.message, "error");
                    }
                });
            });

            // Form submission for administrative modification
            if (auditForm) {
                auditForm.onsubmit = async (e) => {
                    e.preventDefault();
                    if (!currentEditingAssignment) return;

                    const reason = viewport.querySelector("#zoho-edit-audit-reason").value.trim();
                    if (!reason) {
                        store.showToast("Please provide a reason for the audit trail.", "error");
                        return;
                    }

                    const newCourseStatus = viewport.querySelector("#zoho-edit-course-status").value;
                    const newProgress = parseInt(viewport.querySelector("#zoho-edit-progress-pct").value);
                    const newAdminStatus = viewport.querySelector("#zoho-edit-admin-status").value;
                    const newExamDate = viewport.querySelector("#zoho-edit-exam-date").value || null;
                    const newCertDate = viewport.querySelector("#zoho-edit-cert-date").value || null;

                    try {
                        const updated = await ApiService.modifyAssignment(currentEditingAssignment.id, {
                            course_status: newCourseStatus,
                            progress_percentage: newProgress,
                            admin_status: newAdminStatus,
                            exam_date: newExamDate,
                            certified_date: newCertDate,
                            administrator_id: "HR001",
                            administrator_name: "Sarah Jenkins",
                            reason: reason
                        });

                        // Update local assignment record
                        Object.assign(currentEditingAssignment, updated);

                        // Update UI row in-place
                        if (currentEditingRow) {
                            updateRowForAssignment(currentEditingRow, currentEditingAssignment);

                            // Update the select option text with new percentage
                            const sel = currentEditingRow.querySelector(".zoho-table-course-select");
                            if (sel) {
                                const opt = sel.querySelector(`option[value="${currentEditingAssignment.id}"]`);
                                if (opt) {
                                    opt.textContent = `${currentEditingAssignment.course ? currentEditingAssignment.course.course_code : 'Course'} - ${currentEditingAssignment.course ? currentEditingAssignment.course.course_name : currentEditingAssignment.certification_name} (${currentEditingAssignment.progress_percentage}%)`;
                                }
                            }
                        }

                        // Refresh header stats count
                        await refreshHeaderStats();

                        store.showToast("Assignment record updated and logged to audit trail!", "success");
                        closeAuditModal();

                        // If audit tab is opened later, it will fetch fresh logs
                    } catch (err) {
                        store.showToast(err.message, "error");
                    }
                };
            }

            viewport.querySelector("#zoho-btn-excel").addEventListener("click", () => {
                window.location.href = ApiService.getExcelExportUrl();
            });

            viewport.querySelector("#btn-back-to-activities").addEventListener("click", () => {
                store.setState({ zohoActiveTab: "activities" });
                this.renderCurrentTab(document.getElementById("zoho-app-container"));
            });

        } catch (err) {
            viewport.innerHTML = `<div style="color: #ef4444; padding: 3rem; text-align: center;">Error loading Zoho Admin records.</div>`;
        }
    }

    /**
     * MD-Only Executive Analytical Dashboard inside Zoho People
     * Shows who has done what and how much, with interactive click-to-expand
     * drill-downs on certifications, KPIs, departments, and employee rows.
     */
    static async renderZohoMdAnalytics(viewport) {
        viewport.innerHTML = `
            <div style="text-align: center; padding: 4rem; color: #64748b;">
                <div style="font-size: 1.5rem; margin-bottom: 8px;">📈</div>
                <div>Loading Executive Learning & Certification Analytics...</div>
            </div>
        `;

        try {
            const [assignments, employees, masterCourses] = await Promise.all([
                ApiService.getAdminAssignments(),
                ApiService.getAdminEmployees().catch(() => []),
                ApiService.getMasterCourses().catch(() => [])
            ]);

            const esc = (v) => this.escapeHtml(v);
            const isCertDone = (a) => a.admin_status === "Certified" || Boolean(a.certified_date) || a.course_status === "Completed";
            const isVerifiedCert = (a) => a.admin_status === "Certified" || Boolean(a.certified_date);
            const getCertTitle = (a) => a.certification_name || (a.course ? (a.course.certification_name || a.course.course_name) : "Certification");

            // 1. Build per-employee analytical records ("who has done what and how much")
            const empMap = new Map();
            for (const emp of employees) {
                empMap.set(emp.employee_id, {
                    employee: emp,
                    assignments: []
                });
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

            // 2. Build per-certification analytical records (click cert to see names & progress)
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

                return {
                    ...item,
                    total,
                    doneList,
                    onRiskList,
                    inProgressList,
                    notStartedList,
                    avgProgress
                };
            }).sort((a, b) => b.doneList.length - a.doneList.length || b.avgProgress - a.avgProgress);

            // 3. Build Department analytics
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

            // 4. Overall KPI totals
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

            // Local interactive view state
            const mdState = {
                statusFilter: "all",
                deptFilter: "",
                searchQuery: "",
                expandedCerts: new Set(certStats.filter(c => c.doneList.length > 0).map(c => c.code)),
                expandedEmps: new Set()
            };

            // Build SVG donut segments
            const buildDonutSvg = () => {
                const radius = 42;
                const circumference = 2 * Math.PI * radius;
                const segments = [
                    { label: "Certified / Done", count: totalCertDone, color: "#10b981", filter: "certified" },
                    { label: "In Progress", count: totalInProgress, color: "#3b82f6", filter: "in-progress" },
                    { label: "On Risk", count: totalOnRisk, color: "#ef4444", filter: "on-risk" },
                    { label: "Not Started", count: totalNotStarted, color: "#cbd5e1", filter: "not-started" }
                ];

                let offset = 0;
                const circles = totalEnrollments === 0
                    ? `<circle cx="56" cy="56" r="${radius}" fill="none" stroke="#e2e8f0" stroke-width="14"></circle>`
                    : segments.map(seg => {
                        if (seg.count === 0) return "";
                        const dash = (seg.count / totalEnrollments) * circumference;
                        const circle = `<circle cx="56" cy="56" r="${radius}" fill="none" stroke="${seg.color}" stroke-width="14" stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 56 56)"></circle>`;
                        offset += dash;
                        return circle;
                    }).join("");

                return {
                    svg: `
                        <svg class="zoho-md-donut-svg" viewBox="0 0 112 112" aria-label="Enrollment Status Distribution">
                            <circle cx="56" cy="56" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="14"></circle>
                            ${circles}
                            <text x="56" y="53" text-anchor="middle" font-size="16" font-weight="700" fill="#0f172a">${overallAvgProgress}%</text>
                            <text x="56" y="67" text-anchor="middle" font-size="8.5" font-weight="600" fill="#64748b">AVG DONE</text>
                        </svg>
                    `,
                    segments
                };
            };

            const donut = buildDonutSvg();

            viewport.innerHTML = `
                <div class="zoho-md-wrapper">
                    <!-- 1. Executive Header Banner -->
                    <div class="zoho-md-header-card">
                        <div>
                            <div class="zoho-md-title-row">
                                <span class="zoho-md-title">Executive Learning & Certification Analytics</span>
                                <span class="zoho-md-badge">MD Profile &bull; Analytics Only</span>
                            </div>
                            <div class="zoho-md-subtitle">
                                Organization-wide view of who has completed which certifications and overall progress. Click any metric, certification, or employee row to expand details.
                            </div>
                        </div>
                        <div class="zoho-md-header-actions">
                            <button type="button" id="zoho-md-expand-all" class="zoho-md-btn">Expand All Rows</button>
                            <button type="button" id="zoho-md-refresh" class="zoho-md-btn">Refresh Data</button>
                        </div>
                    </div>

                    <!-- 2. Clickable KPI Strip -->
                    <div class="zoho-md-kpi-grid" id="zoho-md-kpi-grid">
                        <button type="button" class="zoho-md-kpi-card" data-kpi-filter="certified" title="Click to view employees with certifications done">
                            <span class="zoho-md-kpi-label" style="color: #047857;">Certifications Done</span>
                            <span class="zoho-md-kpi-value" style="color: #059669;">${totalCertDone}</span>
                            <span class="zoho-md-kpi-meta">${certifiedEmployeesCount} of ${employeeRows.length} employees &bull; ${certRate}% rate</span>
                        </button>
                        <button type="button" class="zoho-md-kpi-card" data-kpi-filter="all" title="Click to show all enrollments and expand">
                            <span class="zoho-md-kpi-label" style="color: #1d4ed8;">Avg. Completion</span>
                            <span class="zoho-md-kpi-value" style="color: #2563eb;">${overallAvgProgress}%</span>
                            <span class="zoho-md-kpi-meta">Across ${totalEnrollments} enrollments (${totalVerifiedCert} verified)</span>
                        </button>
                        <button type="button" class="zoho-md-kpi-card" data-kpi-filter="in-progress" title="Click to filter to In Progress learners">
                            <span class="zoho-md-kpi-label">In Progress</span>
                            <span class="zoho-md-kpi-value" style="color: #0284c7;">${totalInProgress}</span>
                            <span class="zoho-md-kpi-meta">Active coursework underway</span>
                        </button>
                        <button type="button" class="zoho-md-kpi-card" data-kpi-filter="on-risk" title="Click to filter to On Risk alerts">
                            <span class="zoho-md-kpi-label" style="color: #b91c1c;">On Risk Alerts</span>
                            <span class="zoho-md-kpi-value" style="color: #dc2626;">${totalOnRisk}</span>
                            <span class="zoho-md-kpi-meta">Stalled or close exam date</span>
                        </button>
                        <button type="button" class="zoho-md-kpi-card" data-kpi-filter="not-started" title="Click to filter to Not Started enrollments">
                            <span class="zoho-md-kpi-label">Not Started</span>
                            <span class="zoho-md-kpi-value" style="color: #475569;">${totalNotStarted}</span>
                            <span class="zoho-md-kpi-meta">Pending kickoff (0%)</span>
                        </button>
                    </div>

                    <!-- 3. Middle Analytics Row: Certification Breakdown + Distribution & Department Analytics -->
                    <div class="zoho-md-analytics-row">
                        <!-- Left: Clickable / Expandable Certifications Breakdown -->
                        <div class="zoho-md-panel">
                            <div class="zoho-md-panel-header">
                                <div>
                                    <div class="zoho-md-panel-title">Certifications & Courses Breakdown</div>
                                    <div class="zoho-md-panel-hint">Click any certification to expand employee names & progress</div>
                                </div>
                                <span style="font-size: 0.74rem; font-weight: 600; color: #0077cc;">${certStats.length} Certifications</span>
                            </div>
                            <div class="zoho-md-cert-list" id="zoho-md-cert-list">
                                <!-- Rendered dynamically -->
                            </div>
                        </div>

                        <!-- Right: Enrollment Status Donut + Department Progress -->
                        <div class="zoho-md-panel">
                            <div class="zoho-md-panel-header">
                                <div>
                                    <div class="zoho-md-panel-title">Status Mix & Department Progress</div>
                                    <div class="zoho-md-panel-hint">Click any status or department to filter below</div>
                                </div>
                            </div>

                            <div class="zoho-md-donut-wrap">
                                ${donut.svg}
                                <div class="zoho-md-legend">
                                    ${donut.segments.map(seg => `
                                        <button type="button" class="zoho-md-legend-btn" data-legend-filter="${seg.filter}">
                                            <span style="display: inline-flex; align-items: center; gap: 6px;">
                                                <span class="zoho-md-dot" style="background: ${seg.color}; margin-right: 0;"></span>
                                                <span>${seg.label}</span>
                                            </span>
                                            <strong>${seg.count}</strong>
                                        </button>
                                    `).join("")}
                                </div>
                            </div>

                            <div class="zoho-md-group-label" style="margin-bottom: 8px;">Department Completion</div>
                            <div class="zoho-md-dept-list" id="zoho-md-dept-list">
                                ${deptStats.map(d => `
                                    <button type="button" class="zoho-md-dept-row" data-dept="${esc(d.department)}">
                                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px;">
                                            <span style="font-size: 0.78rem; font-weight: 700; color: #1e293b;">${esc(d.department)}</span>
                                            <span style="font-size: 0.72rem; color: #475569;">
                                                <strong style="color: #059669;">${d.certDoneCount} done</strong> &bull; ${d.avgProgress}% avg
                                            </span>
                                        </div>
                                        <div class="zoho-progress-mini-bar" style="width: 100%;">
                                            <div class="zoho-progress-mini-fill ${d.avgProgress === 100 ? 'completed' : ''}" style="width: ${d.avgProgress}%;"></div>
                                        </div>
                                    </button>
                                `).join("")}
                            </div>
                        </div>
                    </div>

                    <!-- 4. Bottom: Expandable "Who Has Done What & How Much" Employee Roster -->
                    <div class="zoho-md-panel" id="zoho-md-roster-panel">
                        <div class="zoho-md-panel-header" style="margin-bottom: 12px;">
                            <div>
                                <div class="zoho-md-panel-title">Employee Progress & Certifications Done</div>
                                <div class="zoho-md-panel-hint">Click any employee row to expand all assigned courses, certification dates, and progress history</div>
                            </div>
                            <span id="zoho-md-roster-count" style="font-size: 0.76rem; font-weight: 600; color: #475569;"></span>
                        </div>

                        <div class="zoho-md-roster-controls">
                            <div class="zoho-md-filter-pills" id="zoho-md-filter-pills">
                                <button type="button" class="zoho-md-pill-btn active" data-status-filter="all">All (${employeeRows.length})</button>
                                <button type="button" class="zoho-md-pill-btn" data-status-filter="certified">Certifications Done (${certifiedEmployeesCount})</button>
                                <button type="button" class="zoho-md-pill-btn" data-status-filter="in-progress">In Progress</button>
                                <button type="button" class="zoho-md-pill-btn" data-status-filter="on-risk">On Risk</button>
                                <button type="button" class="zoho-md-pill-btn" data-status-filter="not-started">Not Started</button>
                            </div>
                            <div class="zoho-md-search-wrap">
                                <select id="zoho-md-dept-select" class="zoho-md-input">
                                    <option value="">All Departments</option>
                                    ${deptStats.map(d => `<option value="${esc(d.department)}">${esc(d.department)}</option>`).join("")}
                                </select>
                                <input type="text" id="zoho-md-search" class="zoho-md-input" placeholder="Search name, ID, or certification..." style="min-width: 220px;" />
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
                                <tbody id="zoho-md-roster-tbody">
                                    <!-- Rendered dynamically -->
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Metric Drill-Down Popup Modal -->
                    <div id="zoho-md-metric-modal" class="zoho-modal-backdrop hidden">
                        <div class="zoho-modal-card" style="max-width: 580px;">
                            <div class="zoho-modal-header">
                                <div>
                                    <div class="zoho-modal-title" id="zoho-md-metric-modal-title">Metric Details</div>
                                    <div style="font-size: 0.75rem; color: #cbd5e1; margin-top: 2px;" id="zoho-md-metric-modal-subtitle">
                                        Employees &amp; associated certifications
                                    </div>
                                </div>
                                <button type="button" class="zoho-modal-close-btn" id="zoho-md-metric-modal-close">&times;</button>
                            </div>
                            <div class="zoho-modal-body" id="zoho-md-metric-modal-body" style="max-height: 60vh; overflow-y: auto;">
                            </div>
                            <div class="zoho-modal-footer">
                                <button type="button" class="zoho-btn-cancel" id="zoho-md-metric-modal-done">Close</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            const renderCertList = () => {
                const certContainer = viewport.querySelector("#zoho-md-cert-list");
                if (!certContainer) return;

                if (certStats.length === 0) {
                    certContainer.innerHTML = `<div style="padding: 1.5rem; text-align: center; color: #64748b; font-size: 0.82rem;">No certification courses found.</div>`;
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
                        <div class="zoho-md-cert-item ${isExpanded ? 'expanded' : ''}" data-cert-code="${esc(c.code)}">
                            <button type="button" class="zoho-md-cert-trigger" data-toggle-cert="${esc(c.code)}" aria-expanded="${isExpanded}">
                                <div class="zoho-md-cert-top">
                                    <div class="zoho-md-cert-name-wrap">
                                        <span class="zoho-md-chevron">&#9654;</span>
                                        <span class="zoho-md-code-tag">${esc(c.code)}</span>
                                        <span class="zoho-md-cert-title" title="${esc(c.certName)} (${esc(c.courseName)})">${esc(c.certName)}</span>
                                    </div>
                                    <div class="zoho-md-cert-stats">
                                        <span class="zoho-md-cert-done-pill">${c.doneList.length}/${c.total} Done</span>
                                        <strong style="color: #0f172a;">${c.avgProgress}% avg</strong>
                                    </div>
                                </div>

                                <div class="zoho-md-stacked-bar" title="Certified: ${c.doneList.length}, In Progress: ${c.inProgressList.length}, On Risk: ${c.onRiskList.length}, Not Started: ${c.notStartedList.length}">
                                    ${c.doneList.length > 0 ? `<div class="zoho-md-seg-cert" style="width: ${pctDone}%;"></div>` : ''}
                                    ${c.inProgressList.length > 0 ? `<div class="zoho-md-seg-prog" style="width: ${pctProg}%;"></div>` : ''}
                                    ${c.onRiskList.length > 0 ? `<div class="zoho-md-seg-risk" style="width: ${pctRisk}%;"></div>` : ''}
                                    ${c.notStartedList.length > 0 ? `<div class="zoho-md-seg-not" style="width: ${pctNot}%;"></div>` : ''}
                                </div>

                                <div class="zoho-md-cert-counts">
                                    <span><span class="zoho-md-dot" style="background: #10b981;"></span>Done: <strong>${c.doneList.length}</strong></span>
                                    <span><span class="zoho-md-dot" style="background: #3b82f6;"></span>In Progress: <strong>${c.inProgressList.length}</strong></span>
                                    <span><span class="zoho-md-dot" style="background: #ef4444;"></span>On Risk: <strong>${c.onRiskList.length}</strong></span>
                                    <span><span class="zoho-md-dot" style="background: #cbd5e1;"></span>Not Started: <strong>${c.notStartedList.length}</strong></span>
                                </div>
                            </button>

                            <div class="zoho-md-cert-detail ${isExpanded ? '' : 'hidden'}">
                                <div>
                                    <div class="zoho-md-group-label" style="color: #047857;">Certifications Done (${c.doneList.length})</div>
                                    <div class="zoho-md-person-chips">
                                        ${c.doneList.length > 0 ? c.doneList.map(a => {
                                            const empName = a.employee ? a.employee.name : "Unknown";
                                            const empId = a.employee ? a.employee.employee_id : "";
                                            const dateStr = a.certified_date ? ` &bull; ${a.certified_date}` : " &bull; 100%";
                                            return `
                                                <button type="button" class="zoho-md-person-chip certified" data-jump-emp="${esc(empId)}" style="cursor: pointer;" title="Click to highlight ${esc(empName)} below">
                                                    <span>&#10003; ${esc(empName)}</span>
                                                    <span style="font-weight: 500; font-size: 0.7rem; opacity: 0.85;">(${a.progress_percentage}%${dateStr})</span>
                                                </button>
                                            `;
                                        }).join("") : `<span style="font-size: 0.76rem; color: #64748b;">No employees have completed this certification yet.</span>`}
                                    </div>
                                </div>

                                ${c.inProgressList.length > 0 || c.onRiskList.length > 0 ? `
                                    <div>
                                        <div class="zoho-md-group-label">In Progress & On Risk (${c.inProgressList.length + c.onRiskList.length})</div>
                                        <div class="zoho-md-person-chips">
                                            ${[...c.onRiskList, ...c.inProgressList].map(a => {
                                                const empName = a.employee ? a.employee.name : "Unknown";
                                                const empId = a.employee ? a.employee.employee_id : "";
                                                const risk = a.admin_status === "On Risk";
                                                return `
                                                    <button type="button" class="zoho-md-person-chip ${risk ? 'on-risk' : ''}" data-jump-emp="${esc(empId)}" style="cursor: pointer;" title="Click to inspect ${esc(empName)} below">
                                                        <span>${risk ? '⚠️ ' : ''}${esc(empName)}</span>
                                                        <span style="color: ${risk ? '#b91c1c' : '#2563eb'};">${a.progress_percentage}%</span>
                                                    </button>
                                                `;
                                            }).join("")}
                                        </div>
                                    </div>
                                ` : ''}

                                ${c.notStartedList.length > 0 ? `
                                    <div>
                                        <div class="zoho-md-group-label">Not Started (${c.notStartedList.length})</div>
                                        <div class="zoho-md-person-chips">
                                            ${c.notStartedList.map(a => {
                                                const empName = a.employee ? a.employee.name : "Unknown";
                                                const empId = a.employee ? a.employee.employee_id : "";
                                                return `
                                                    <button type="button" class="zoho-md-person-chip" data-jump-emp="${esc(empId)}" style="cursor: pointer; color: #64748b;" title="Click to inspect ${esc(empName)} below">
                                                        <span>${esc(empName)}</span>
                                                        <span>0%</span>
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

                // Bind certification card toggles
                certContainer.querySelectorAll("[data-toggle-cert]").forEach(btn => {
                    btn.addEventListener("click", () => {
                        const code = btn.getAttribute("data-toggle-cert");
                        if (mdState.expandedCerts.has(code)) mdState.expandedCerts.delete(code);
                        else mdState.expandedCerts.add(code);
                        renderCertList();
                    });
                });

                // Bind person chips to jump & expand that employee in the roster below
                certContainer.querySelectorAll("[data-jump-emp]").forEach(chip => {
                    chip.addEventListener("click", () => {
                        const targetEmpId = chip.getAttribute("data-jump-emp");
                        if (!targetEmpId) return;
                        mdState.statusFilter = "all";
                        mdState.deptFilter = "";
                        mdState.searchQuery = "";
                        mdState.expandedEmps.add(targetEmpId);
                        syncFilterUi();
                        renderRoster();
                        const rowEl = viewport.querySelector(`#md-emp-row-${CSS.escape(targetEmpId)}`);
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
                viewport.querySelectorAll("[data-kpi-filter]").forEach(card => {
                    card.classList.toggle("active", card.getAttribute("data-kpi-filter") === mdState.statusFilter);
                });
                viewport.querySelectorAll("[data-status-filter]").forEach(pill => {
                    pill.classList.toggle("active", pill.getAttribute("data-status-filter") === mdState.statusFilter);
                });
                viewport.querySelectorAll("[data-dept]").forEach(btn => {
                    btn.classList.toggle("active", btn.getAttribute("data-dept") === mdState.deptFilter);
                });
                const deptSelect = viewport.querySelector("#zoho-md-dept-select");
                if (deptSelect) deptSelect.value = mdState.deptFilter;
                const searchEl = viewport.querySelector("#zoho-md-search");
                if (searchEl && searchEl.value !== mdState.searchQuery) searchEl.value = mdState.searchQuery;
            };

            const renderRoster = () => {
                const tbody = viewport.querySelector("#zoho-md-roster-tbody");
                const countEl = viewport.querySelector("#zoho-md-roster-count");
                const expandBtn = viewport.querySelector("#zoho-md-expand-all");
                if (!tbody) return;

                const filtered = getFilteredEmployees();
                if (countEl) {
                    countEl.textContent = `Showing ${filtered.length} of ${employeeRows.length} employees`;
                }

                if (expandBtn) {
                    const allVisibleExpanded = filtered.length > 0 && filtered.every(e => mdState.expandedEmps.has(e.empId));
                    expandBtn.textContent = allVisibleExpanded ? "Collapse All Rows" : "Expand All Rows";
                }

                if (filtered.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem; color: #64748b;">No employees match the selected analytics filters.</td></tr>`;
                    return;
                }

                tbody.innerHTML = filtered.map(emp => {
                    const isExpanded = mdState.expandedEmps.has(emp.empId);
                    const statusBadgeClass =
                        emp.healthStatus === "On Risk" ? "on-risk" :
                        (emp.healthStatus === "All Certified" || emp.healthStatus === "Certified") ? "completed" :
                        emp.healthStatus === "In Progress" ? "in-progress" : "not-started";

                    const certPillsHtml = emp.doneList.length > 0
                        ? emp.doneList.map(a => `<span class="zoho-md-cert-done-pill" title="${esc(getCertTitle(a))}">&#10003; ${esc(getCertTitle(a))}</span>`).join(" ")
                        : `<span style="font-size: 0.76rem; color: #94a3b8;">None yet</span>`;

                    return `
                        <tr id="md-emp-row-${esc(emp.empId)}" class="zoho-md-emp-row ${isExpanded ? 'expanded' : ''}" data-emp-toggle="${esc(emp.empId)}">
                            <td style="text-align: center;">
                                <span class="zoho-md-chevron" style="${isExpanded ? 'transform: rotate(90deg); background: #dbeafe; color: #1d4ed8;' : ''}">&#9654;</span>
                            </td>
                            <td>
                                <div style="font-weight: 700; color: #0f172a;">${esc(emp.name)}</div>
                                <div style="font-size: 0.73rem; color: #64748b;"><code>${esc(emp.empId)}</code> &bull; ${esc(emp.department)}</div>
                            </td>
                            <td>
                                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                    <span style="font-size: 0.74rem; font-weight: 700; color: ${emp.doneList.length > 0 ? '#047857' : '#64748b'};">
                                        ${emp.doneList.length} Done:
                                    </span>
                                    ${certPillsHtml}
                                </div>
                            </td>
                            <td>
                                <strong style="color: #1e293b;">${emp.totalCourses}</strong>
                                <span style="font-size: 0.72rem; color: #64748b; display: block;">
                                    ${emp.inProgressList.length} active &bull; ${emp.notStartedList.length} pending
                                </span>
                            </td>
                            <td>
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <div class="zoho-progress-mini-bar" style="width: 90px;">
                                        <div class="zoho-progress-mini-fill ${emp.avgProgress === 100 ? 'completed' : ''}" style="width: ${emp.avgProgress}%;"></div>
                                    </div>
                                    <strong style="font-size: 0.82rem; color: #0f172a;">${emp.avgProgress}%</strong>
                                </div>
                            </td>
                            <td>
                                <span class="zoho-session-meta-pill ${statusBadgeClass}">
                                    ${emp.healthStatus === 'On Risk' ? '⚠️ ' : ''}${esc(emp.healthStatus)}
                                </span>
                            </td>
                        </tr>
                        <tr class="zoho-md-emp-detail-row ${isExpanded ? '' : 'hidden'}" id="md-emp-detail-${esc(emp.empId)}">
                            <td colspan="6" class="zoho-md-emp-detail-cell">
                                <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 10px;">
                                    <div style="font-size: 0.82rem; font-weight: 700; color: #0f172a;">
                                        ${esc(emp.name)} &mdash; Detailed Certification & Course Progress (${emp.doneList.length}/${emp.totalCourses} Completed)
                                    </div>
                                    <div style="font-size: 0.74rem; color: #64748b;">
                                        ${esc(emp.email)}
                                    </div>
                                </div>

                                ${emp.assignments.length === 0 ? `
                                    <div style="font-size: 0.8rem; color: #64748b; padding: 8px 0;">No courses currently assigned to this employee.</div>
                                ` : `
                                    <div class="zoho-md-detail-grid">
                                        ${emp.assignments.map(a => {
                                            const done = isCertDone(a);
                                            const risk = a.admin_status === "On Risk";
                                            const cardCls = done ? "certified" : (risk ? "on-risk" : (a.course_status === "In Progress" ? "in-progress" : ""));
                                            const code = a.course ? a.course.course_code : "COURSE";
                                            const certTitle = getCertTitle(a);
                                            const courseTitle = a.course ? a.course.course_name : certTitle;
                                            const hist = (a.progress_history || []).slice().sort((x, y) => new Date(x.timestamp) - new Date(y.timestamp));

                                            return `
                                                <div class="zoho-md-course-card ${cardCls}">
                                                    <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;">
                                                        <div>
                                                            <span class="zoho-md-code-tag">${esc(code)}</span>
                                                            <div style="font-size: 0.82rem; font-weight: 700; color: #0f172a; margin-top: 4px;">${esc(certTitle)}</div>
                                                            <div style="font-size: 0.72rem; color: #64748b;">${esc(courseTitle)}</div>
                                                        </div>
                                                        <span class="zoho-session-meta-pill ${done ? 'completed' : (risk ? 'on-risk' : a.course_status.toLowerCase().replace(' ', '-'))}">
                                                            ${done ? '&#10003; Done' : (risk ? '⚠️ On Risk' : esc(a.course_status))}
                                                        </span>
                                                    </div>

                                                    <div style="display: flex; align-items: center; gap: 8px; margin-top: 4px;">
                                                        <div class="zoho-progress-mini-bar" style="flex: 1; width: auto;">
                                                            <div class="zoho-progress-mini-fill ${done ? 'completed' : ''}" style="width: ${a.progress_percentage || 0}%;"></div>
                                                        </div>
                                                        <strong style="font-size: 0.78rem; color: #0f172a;">${a.progress_percentage || 0}%</strong>
                                                    </div>

                                                    <div style="display: flex; flex-wrap: wrap; gap: 10px; font-size: 0.72rem; color: #475569; margin-top: 2px;">
                                                        <span>HR Status: <strong>${esc(a.admin_status)}</strong></span>
                                                        ${a.certified_date ? `<span style="color: #047857;">Certified: <strong>${esc(a.certified_date)}</strong></span>` : ''}
                                                        ${a.exam_date && !a.certified_date ? `<span>Exam Target: <strong>${esc(a.exam_date)}</strong></span>` : ''}
                                                    </div>

                                                    ${hist.length > 0 ? `
                                                        <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px;">
                                                            ${hist.map(h => `
                                                                <span style="background: #f1f5f9; color: #334155; font-size: 0.68rem; padding: 2px 6px; border-radius: 4px;">
                                                                    ${esc(h.reporting_period)}: <strong>${h.progress_percentage}%</strong>
                                                                </span>
                                                            `).join("")}
                                                        </div>
                                                    ` : ''}

                                                    ${a.latest_comments ? `
                                                        <div style="font-size: 0.72rem; color: #64748b; border-top: 1px dashed #e2e8f0; padding-top: 5px; margin-top: 2px;">
                                                            ${esc(a.latest_comments)}
                                                        </div>
                                                    ` : ''}
                                                </div>
                                            `;
                                        }).join("")}
                                    </div>
                                `}
                            </td>
                        </tr>
                    `;
                }).join("");

                // Bind row click to expand/collapse
                tbody.querySelectorAll("[data-emp-toggle]").forEach(row => {
                    row.addEventListener("click", () => {
                        const empId = row.getAttribute("data-emp-toggle");
                        if (mdState.expandedEmps.has(empId)) mdState.expandedEmps.delete(empId);
                        else mdState.expandedEmps.add(empId);
                        renderRoster();
                    });
                });
            };

            // Initial render of dynamic sections
            renderCertList();
            syncFilterUi();
            renderRoster();

            // Metric Popup Modal Helpers
            const metricModal = viewport.querySelector("#zoho-md-metric-modal");
            const metricModalTitle = viewport.querySelector("#zoho-md-metric-modal-title");
            const metricModalSubtitle = viewport.querySelector("#zoho-md-metric-modal-subtitle");
            const metricModalBody = viewport.querySelector("#zoho-md-metric-modal-body");
            const closeMetricModal = () => {
                if (metricModal) metricModal.classList.add("hidden");
            };
            const btnMetricClose = viewport.querySelector("#zoho-md-metric-modal-close");
            const btnMetricDone = viewport.querySelector("#zoho-md-metric-modal-done");
            if (btnMetricClose) btnMetricClose.addEventListener("click", closeMetricModal);
            if (btnMetricDone) btnMetricDone.addEventListener("click", closeMetricModal);
            if (metricModal) {
                metricModal.addEventListener("click", (e) => {
                    if (e.target === metricModal) closeMetricModal();
                });
            }

            const openMetricPopup = (metricKey) => {
                if (!metricModal || !metricModalBody) return;
                const data = getMetricPopupData(metricKey, employeeRows);
                metricModalTitle.textContent = `${data.title} (${data.items.length} ${data.items.length === 1 ? 'Employee' : 'Employees'})`;
                metricModalSubtitle.textContent = data.subtitle;

                if (data.items.length === 0) {
                    metricModalBody.innerHTML = `<div style="text-align: center; padding: 2rem; color: #64748b; font-size: 0.85rem;">No employees match this metric right now.</div>`;
                } else {
                    metricModalBody.innerHTML = `
                        <div style="display: flex; flex-direction: column; gap: 10px;">
                            ${data.items.map(emp => `
                                <div class="zoho-md-popup-emp-row" data-popup-emp="${esc(emp.empId)}" style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; background: #f8fafc; cursor: pointer; transition: border-color 150ms ease;">
                                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                                        <div>
                                            <strong style="color: #0f172a; font-size: 0.86rem;">${esc(emp.name)}</strong>
                                            <span style="font-size: 0.72rem; color: #64748b; margin-left: 6px;"><code>${esc(emp.empId)}</code> &bull; ${esc(emp.department)}</span>
                                        </div>
                                        <span style="font-size: 0.72rem; color: #0077cc; font-weight: 600;">View below &rarr;</span>
                                    </div>
                                    <div style="display: flex; flex-direction: column; gap: 5px;">
                                        ${emp.certs.map(c => {
                                            const pillCls = c.isDone ? "completed" : (c.isRisk ? "on-risk" : (c.courseStatus === "In Progress" ? "in-progress" : "not-started"));
                                            const pillTxt = c.isDone ? "Certified / Done" : (c.isRisk ? "On Risk" : c.courseStatus);
                                            return `
                                                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 4px; padding: 5px 8px; font-size: 0.76rem;">
                                                    <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
                                                        <span class="zoho-md-code-tag">${esc(c.code)}</span>
                                                        <span style="font-weight: 600; color: #1e293b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(c.certTitle)}</span>
                                                    </div>
                                                    <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                                                        ${c.dateLabel ? `<span style="font-size: 0.7rem; color: #64748b;">${esc(c.dateLabel)}</span>` : ''}
                                                        <strong style="color: #0f172a;">${c.progress}%</strong>
                                                        <span class="zoho-session-meta-pill ${pillCls}">${esc(pillTxt)}</span>
                                                    </div>
                                                </div>
                                            `;
                                        }).join("")}
                                    </div>
                                </div>
                            `).join("")}
                        </div>
                    `;

                    metricModalBody.querySelectorAll("[data-popup-emp]").forEach(el => {
                        el.addEventListener("click", () => {
                            const targetEmpId = el.getAttribute("data-popup-emp");
                            closeMetricModal();
                            mdState.statusFilter = "all";
                            mdState.deptFilter = "";
                            mdState.searchQuery = "";
                            mdState.expandedEmps.add(targetEmpId);
                            syncFilterUi();
                            renderRoster();
                            const rowEl = viewport.querySelector(`#md-emp-row-${CSS.escape(targetEmpId)}`);
                            if (rowEl) rowEl.scrollIntoView({ behavior: "smooth", block: "center" });
                        });
                    });
                }

                metricModal.classList.remove("hidden");
            };

            // Wire KPI card clicks -> open clean popup AND sync filter
            viewport.querySelectorAll("[data-kpi-filter]").forEach(card => {
                card.addEventListener("click", () => {
                    const targetFilter = card.getAttribute("data-kpi-filter");
                    openMetricPopup(targetFilter);
                });
            });

            // Wire Donut legend clicks
            viewport.querySelectorAll("[data-legend-filter]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const f = btn.getAttribute("data-legend-filter");
                    mdState.statusFilter = mdState.statusFilter === f ? "all" : f;
                    syncFilterUi();
                    renderRoster();
                });
            });

            // Wire Department rows
            viewport.querySelectorAll("[data-dept]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const d = btn.getAttribute("data-dept");
                    mdState.deptFilter = mdState.deptFilter === d ? "" : d;
                    syncFilterUi();
                    renderRoster();
                });
            });

            // Wire Filter pills
            viewport.querySelectorAll("[data-status-filter]").forEach(pill => {
                pill.addEventListener("click", () => {
                    mdState.statusFilter = pill.getAttribute("data-status-filter");
                    syncFilterUi();
                    renderRoster();
                });
            });

            // Wire Department dropdown & Search input
            const deptSelect = viewport.querySelector("#zoho-md-dept-select");
            if (deptSelect) {
                deptSelect.addEventListener("change", (e) => {
                    mdState.deptFilter = e.target.value;
                    syncFilterUi();
                    renderRoster();
                });
            }

            const searchInput = viewport.querySelector("#zoho-md-search");
            if (searchInput) {
                searchInput.addEventListener("input", (e) => {
                    mdState.searchQuery = e.target.value.trim();
                    renderRoster();
                });
            }

            // Wire Expand All / Collapse All
            const expandAllBtn = viewport.querySelector("#zoho-md-expand-all");
            if (expandAllBtn) {
                expandAllBtn.addEventListener("click", () => {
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
            }

            // Wire Refresh Data button
            const refreshBtn = viewport.querySelector("#zoho-md-refresh");
            if (refreshBtn) {
                refreshBtn.addEventListener("click", async () => {
                    await this.renderZohoMdAnalytics(viewport);
                    store.showToast("Executive analytics refreshed with latest data.", "success");
                });
            }
        } catch (err) {
            console.error("Error rendering Zoho MD Analytics:", err);
            viewport.innerHTML = `<div style="color: #ef4444; padding: 3rem; text-align: center;">Error loading MD Analytics dashboard. Please ensure backend is running.</div>`;
        }
    }
}
