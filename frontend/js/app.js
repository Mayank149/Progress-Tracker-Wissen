/**
 * =========================================================
 * MAIN APPLICATION BOOTSTRAPPER
 * frontend/js/app.js
 * Ties all modules, top demo switcher, and views together
 * =========================================================
 */

import ApiService from "./api.js";
import { store } from "./state.js";
import { ExternalAuth } from "./external/auth.js";
import { ExternalEmployeeView } from "./external/employee-view.js";
import { ExternalAdminView } from "./external/admin-view.js";
import { ExternalMdView } from "./external/md-view.js";
import { ZohoPreview } from "./zoho/zoho-view.js";
import { escapeHtml, getHrStatusMeta } from "./warning-ui.js";

class App {
    static lastView = null;
    static lastUserId = null;

    static async init() {
        console.log("Initializing Employee Course Progress Management System UI...");

        // 1. Initialize Top Demo Toggle Switcher
        this.setupDemoSwitcher();

        // 2. Subscribe to reactive state updates
        store.subscribe((state) => {
            this.handleStateChange(state);
        });

        // 3. Initial Render of current view
        this.renderCurrentView();

        // 4. Initial Health Check & lightweight status polling (updates only indicator dot)
        await this.checkBackendStatus();
        setInterval(() => this.checkBackendStatus(), 15000);
    }

    /**
     * Top Two-Button Switcher: Zoho Preview vs External Dashboard
     */
    static setupDemoSwitcher() {
        const btnZoho = document.getElementById("btn-toggle-zoho");
        const btnExternal = document.getElementById("btn-toggle-external");

        btnZoho.addEventListener("click", () => {
            if (store.getState().currentDemoView === "zoho") return;
            btnZoho.classList.add("active");
            btnExternal.classList.remove("active");
            store.setState({ currentDemoView: "zoho" });
        });

        btnExternal.addEventListener("click", () => {
            if (store.getState().currentDemoView === "external") return;
            btnExternal.classList.add("active");
            btnZoho.classList.remove("active");
            store.setState({ currentDemoView: "external" });
        });
    }

    /**
     * Checks if FastAPI is running on port 8000.
     * Updates ONLY the DOM status pill without triggering a full-app re-render!
     */
    static async checkBackendStatus() {
        const isOnline = await ApiService.checkHealth();
        const statusEl = document.getElementById("backend-status");
        if (statusEl) {
            if (isOnline) {
                statusEl.className = "status-indicator online";
                statusEl.innerHTML = `<span class="dot"></span><span class="text">API Connected</span>`;
            } else {
                statusEl.className = "status-indicator offline";
                statusEl.innerHTML = `<span class="dot"></span><span class="text">API Offline</span>`;
            }
        }
    }

    /**
     * Handles changes to global state.
     * Guards against redundant re-rendering!
     */
    static handleStateChange(state) {
        const currentUserId = state.currentUser ? state.currentUser.id : null;

        // If view and user identity have not changed, DO NOT re-render!
        if (this.lastView === state.currentDemoView && this.lastUserId === currentUserId) {
            return;
        }

        this.lastView = state.currentDemoView;
        this.lastUserId = currentUserId;

        const viewExternal = document.getElementById("view-external");
        const viewZoho = document.getElementById("view-zoho");

        if (state.currentDemoView === "zoho") {
            viewZoho.classList.add("active");
            viewExternal.classList.remove("active");
            const zohoContainer = document.getElementById("zoho-app-container");
            ZohoPreview.render(zohoContainer);
        } else {
            viewExternal.classList.add("active");
            viewZoho.classList.remove("active");
            this.renderExternalSection();
        }
    }

    static renderCurrentView() {
        const state = store.getState();
        this.handleStateChange(state);
    }

    /**
     * Renders External Dashboard (Login vs Authenticated App)
     */
    static renderExternalSection() {
        const { currentUser } = store.getState();
        const loginSection = document.getElementById("external-login-section");
        const appSection = document.getElementById("external-app-section");

        if (!currentUser) {
            // User not logged in -> Show dedicated Login screen
            loginSection.classList.remove("hidden");
            appSection.classList.add("hidden");
            ExternalAuth.render(loginSection);
        } else {
            // User authenticated -> Show Dashboard
            loginSection.classList.add("hidden");
            appSection.classList.remove("hidden");
            this.renderExternalApp(currentUser);
        }
    }

    /**
     * Renders Navbar and Active Role View for External App
     */
    static renderExternalApp(user) {
        const navEl = document.getElementById("external-nav");
        const contentEl = document.getElementById("external-content");

        // Navbar
        navEl.innerHTML = `
            <div class="nav-left">
                <div class="nav-app-name">
                    <img src="img/logo-wissen.jpg" alt="Wissen Logo" class="nav-app-logo" />
                    <span>Wissen Course Tracker</span>
                </div>
                <div class="nav-tabs">
                    ${user.role === 'hr_admin' ? `
                        <button id="nav-btn-admin" class="nav-tab-btn active">HR Administration</button>
                    ` : user.role === 'md' ? `
                        <button id="nav-btn-md" class="nav-tab-btn active">Executive Analytics</button>
                    ` : `
                        <button id="nav-btn-employee" class="nav-tab-btn active">My Progress</button>
                    `}
                </div>
            </div>

            <div class="nav-right">
                ${user.role === 'employee' ? `
                    <div class="nav-notif-wrap" id="ext-notif-wrap">
                        <button type="button" id="ext-notif-bell-btn" class="nav-notif-btn" title="Warning & Progress Notifications">
                            <span>🔔</span>
                            <span id="ext-notif-badge" class="nav-notif-badge hidden">0</span>
                        </button>
                        <div id="ext-notif-dropdown" class="nav-notif-dropdown hidden">
                            <div class="nav-notif-header">
                                <span>Notifications</span>
                                <button type="button" id="ext-notif-mark-all" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.72rem;">Mark all read</button>
                            </div>
                            <div id="ext-notif-list">
                                <div style="padding:1rem;text-align:center;color:#64748b;font-size:0.8rem;">Loading...</div>
                            </div>
                        </div>
                    </div>
                ` : ''}
                <div class="user-badge">
                    <div class="user-avatar">${user.name.charAt(0)}</div>
                    <div class="user-details">
                        <span class="user-name">${user.name}</span>
                        ${user.role === 'md'
                            ? `<span class="user-role-tag" style="display: inline-block; background: #fef3c7; color: #b45309; border: 1px solid #fde68a; padding: 1px 8px; border-radius: 999px; font-weight: 700; font-size: 0.68rem;">MD &bull; Analytics Only</span>`
                            : `<span class="user-role-tag">${user.role === 'hr_admin' ? 'HR Administrator' : 'Engineering Employee'}</span>`
                        }
                    </div>
                </div>
                <button id="btn-logout" class="btn-logout">Sign Out</button>
            </div>
        `;

        navEl.querySelector("#btn-logout").addEventListener("click", () => {
            window.__refreshEmployeeNotifBell = null;
            store.setState({ currentUser: null });
            store.showToast("Signed out successfully.", "info");
        });

        if (user.role === "employee") {
            this.setupExternalNotificationBell(navEl, user);
        } else {
            window.__refreshEmployeeNotifBell = null;
        }

        // Content
        if (user.role === "hr_admin") {
            ExternalAdminView.render(contentEl, user);
        } else if (user.role === "md") {
            ExternalMdView.render(contentEl, user);
        } else {
            ExternalEmployeeView.render(contentEl, user);
        }
    }

    static setupExternalNotificationBell(navEl, user) {
        const bellBtn = navEl.querySelector("#ext-notif-bell-btn");
        const dropdown = navEl.querySelector("#ext-notif-dropdown");
        const badge = navEl.querySelector("#ext-notif-badge");
        const listEl = navEl.querySelector("#ext-notif-list");
        const markAllBtn = navEl.querySelector("#ext-notif-mark-all");

        const renderNotifs = (notifications) => {
            const list = notifications || [];
            const unread = list.filter(n => !n.is_read && !n.is_resolved).length;
            if (unread > 0) {
                badge.textContent = unread;
                badge.classList.remove("hidden");
            } else {
                badge.classList.add("hidden");
            }

            if (list.length === 0) {
                listEl.innerHTML = `<div style="padding:1.25rem;text-align:center;color:#64748b;font-size:0.8rem;">No notifications. You're all caught up!</div>`;
                return;
            }

            listEl.innerHTML = list.map(n => {
                const meta = getHrStatusMeta(n.warning_stage);
                const statusTag = n.is_resolved ? `<span style="color:#059669;font-size:0.68rem;font-weight:700;">Resolved</span>` : "";
                return `
                    <div class="nav-notif-item ${!n.is_read ? 'unread' : ''} ${n.is_resolved ? 'resolved' : ''}">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
                            <span class="status-pill ${meta.cssClass}">${meta.icon}${escapeHtml(n.warning_stage)}</span>
                            ${statusTag}
                        </div>
                        <div style="font-weight:600;color:#0f172a;">${escapeHtml(n.title)}</div>
                        <div style="color:#475569;margin-top:3px;line-height:1.4;">${escapeHtml(n.message)}</div>
                        <div style="font-size:0.7rem;color:#94a3b8;margin-top:4px;">${new Date(n.created_at).toLocaleString()}</div>
                    </div>
                `;
            }).join("");
        };

        window.__refreshEmployeeNotifBell = renderNotifs;

        bellBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            dropdown.classList.toggle("hidden");
            if (!dropdown.classList.contains("hidden")) {
                const notifications = await ApiService.getEmployeeNotifications(user.employee_id).catch(() => []);
                renderNotifs(notifications);
            }
        });

        markAllBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            await ApiService.markAllNotificationsRead(user.employee_id).catch(() => {});
            const notifications = await ApiService.getEmployeeNotifications(user.employee_id).catch(() => []);
            renderNotifs(notifications);
            const contentEl = document.getElementById("external-content");
            if (contentEl) {
                ExternalEmployeeView.loadData(contentEl, user);
            }
        });

        document.addEventListener("click", (e) => {
            if (!navEl.contains(e.target)) {
                dropdown.classList.add("hidden");
            }
        });
    }
}

// Bootstrap on DOM Ready
document.addEventListener("DOMContentLoaded", () => {
    App.init();
});
