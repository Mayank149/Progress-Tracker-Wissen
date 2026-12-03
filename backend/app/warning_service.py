from datetime import datetime, timezone
from typing import Optional, Tuple
from sqlalchemy.orm import Session, joinedload

from .models import AuditLog, CourseAssignment, Notification

WARNING_STAGES = ("Warning 1", "Warning 2", "Warning 3")
ALLOWED_ADMIN_STATUSES = {
    "In Progress",
    "Warning 1",
    "Warning 2",
    "Warning 3",
    "On Risk",
    "Certified",
}
STATUS_TO_LEVEL = {
    "In Progress": 0,
    "Warning 1": 1,
    "Warning 2": 2,
    "Warning 3": 3,
    "On Risk": 4,
}
LEVEL_TO_STATUS = {lvl: name for name, lvl in STATUS_TO_LEVEL.items()}


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """Normalize naive SQLite datetimes to UTC-aware datetimes."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def build_warning_notification_content(
    assignment: CourseAssignment,
    stage: str,
) -> Tuple[str, str]:
    """Return (title, message) notifying the employee of their warning/risk stage."""
    course_code = assignment.course.course_code if assignment.course else "Course"
    course_name = (
        assignment.course.course_name
        if assignment.course
        else (assignment.certification_name or "Assigned Course")
    )
    label = f"{course_code} - {course_name}"

    if stage == "Warning 1":
        return (
            f"1st Warning: Update Progress for {course_code}",
            (
                f"Please update your progress for {label}. "
                "This is your 1st warning (Day 1). "
                "Without an update, your HR status will escalate daily: "
                "Warning 2 (Day 2) -> Warning 3 (Day 3) -> On Risk (Final)."
            ),
        )
    if stage == "Warning 2":
        return (
            f"2nd Warning: Update Progress for {course_code}",
            (
                f"Reminder: Please update your progress for {label}. "
                "This is your 2nd warning (Day 2). "
                "Next escalation is Warning 3 (Day 3), followed by the final status On Risk."
            ),
        )
    if stage == "Warning 3":
        return (
            f"3rd & Final Warning: Update Progress for {course_code}",
            (
                f"Urgent: Please update your progress for {label} immediately. "
                "This is your 3rd warning (Day 3) — your final warning before HR status escalates to On Risk."
            ),
        )
    if stage == "On Risk":
        return (
            f"Final Status — On Risk: Action Required for {course_code}",
            (
                f"Your HR status for {label} is now On Risk after 3 warnings without a progress update. "
                "Please update your course progress immediately and reach out to HR."
            ),
        )
    return (
        f"Course Status Update: {course_code}",
        f"Your HR status for {label} has been updated to {stage}.",
    )


def create_warning_notification(
    db: Session,
    assignment: CourseAssignment,
    stage: str,
    now: Optional[datetime] = None,
) -> Notification:
    """Create a persistent notification informing the employee of their warning/risk stage."""
    timestamp = now or datetime.now(timezone.utc)
    title, message = build_warning_notification_content(assignment, stage)
    notification = Notification(
        user_id=assignment.employee_id,
        assignment_id=assignment.id,
        warning_stage=stage,
        title=title,
        message=message,
        is_read=False,
        is_resolved=False,
        created_at=timestamp,
    )
    db.add(notification)
    return notification


def resolve_assignment_notifications(db: Session, assignment_id: int) -> None:
    """Mark active warning/risk notifications for an assignment as resolved."""
    db.query(Notification).filter(
        Notification.assignment_id == assignment_id,
        Notification.is_resolved == False,
    ).update({"is_resolved": True, "is_read": True}, synchronize_session=False)


def validate_admin_status_transition(current_status: str, target_status: str) -> None:
    """
    Prevent jumping directly to On Risk (or skipping Warning 1 -> 2 -> 3).
    Resetting back to 'In Progress' or marking 'Certified' is always allowed.
    """
    if target_status not in ALLOWED_ADMIN_STATUSES:
        raise ValueError(
            f"Invalid HR status '{target_status}'. Allowed: {', '.join(sorted(ALLOWED_ADMIN_STATUSES))}."
        )

    if target_status == current_status or target_status in ("In Progress", "Certified"):
        return

    cur_lvl = STATUS_TO_LEVEL.get(current_status, 0)
    tgt_lvl = STATUS_TO_LEVEL[target_status]

    if tgt_lvl > cur_lvl + 1:
        next_expected = LEVEL_TO_STATUS[min(4, cur_lvl + 1)]
        raise ValueError(
            f"Cannot change HR status directly from '{current_status}' to '{target_status}'. "
            f"It must progress through Warning 1, Warning 2, Warning 3, and then On Risk "
            f"(next allowed stage: '{next_expected}')."
        )


def apply_admin_status_change(
    db: Session,
    assignment: CourseAssignment,
    new_status: str,
    admin_id: str,
    admin_name: str,
    reason: str,
    now: Optional[datetime] = None,
) -> bool:
    """
    Validate and apply an HR status change, syncing warning metadata,
    AuditLog, and employee Notification. Returns True if status changed.
    """
    old_status = assignment.admin_status
    if new_status == old_status:
        return False

    validate_admin_status_transition(old_status, new_status)
    timestamp = now or datetime.now(timezone.utc)

    assignment.admin_status = new_status
    if new_status in ("In Progress", "Certified"):
        assignment.warning_level = 0
        assignment.warning_started_at = None
        assignment.last_escalated_at = None
        resolve_assignment_notifications(db, assignment.id)
    else:
        lvl = STATUS_TO_LEVEL[new_status]
        assignment.warning_level = lvl
        if not assignment.warning_started_at:
            assignment.warning_started_at = timestamp
        assignment.last_escalated_at = timestamp
        resolve_assignment_notifications(db, assignment.id)
        create_warning_notification(db, assignment, new_status, now=timestamp)

    db.add(
        AuditLog(
            assignment_id=assignment.id,
            administrator_id=admin_id,
            administrator_name=admin_name,
            field_name="admin_status",
            original_value=old_status,
            updated_value=new_status,
            reason=reason,
            timestamp=timestamp,
        )
    )
    return True


def escalate_assignment_next_stage(
    db: Session,
    assignment: CourseAssignment,
    admin_id: str,
    admin_name: str,
    reason: Optional[str] = None,
    now: Optional[datetime] = None,
) -> str:
    """Advance an assignment one step along In Progress -> Warning 1 -> Warning 2 -> Warning 3 -> On Risk."""
    if assignment.admin_status == "Certified":
        raise ValueError("Certified assignments cannot be escalated.")
    if assignment.admin_status == "On Risk":
        raise ValueError("Assignment is already at the final stage: On Risk.")

    cur_lvl = STATUS_TO_LEVEL.get(assignment.admin_status, 0)
    next_status = LEVEL_TO_STATUS[cur_lvl + 1]
    audit_reason = reason or f"Issued {next_status} — employee notified to update course progress."
    apply_admin_status_change(
        db=db,
        assignment=assignment,
        new_status=next_status,
        admin_id=admin_id,
        admin_name=admin_name,
        reason=audit_reason,
        now=now,
    )
    return next_status


def resolve_warnings_on_employee_update(
    db: Session,
    assignment: CourseAssignment,
    employee_name: str,
    now: Optional[datetime] = None,
) -> Optional[str]:
    """
    When an employee submits a progress update while in Warning 1/2/3,
    clear the active warning back to 'In Progress' and resolve notifications.
    On Risk remains untouched until HR verifies it.
    """
    if assignment.admin_status not in WARNING_STAGES:
        return None

    timestamp = now or datetime.now(timezone.utc)
    old_status = assignment.admin_status
    assignment.admin_status = "In Progress"
    assignment.warning_level = 0
    assignment.warning_started_at = None
    assignment.last_escalated_at = None
    resolve_assignment_notifications(db, assignment.id)

    db.add(
        AuditLog(
            assignment_id=assignment.id,
            administrator_id="SYSTEM",
            administrator_name="Automated Progress Monitor",
            field_name="admin_status",
            original_value=old_status,
            updated_value="In Progress",
            reason=f"Employee {employee_name} submitted a progress update; {old_status} cleared.",
            timestamp=timestamp,
        )
    )
    return old_status


def evaluate_and_escalate_warnings(
    db: Session,
    now: Optional[datetime] = None,
) -> int:
    """
    Daily progression engine:
      - Day 1 without progress update (>=1 calendar day since last update/assignment): Warning 1
      - Day 2 (1 day after Warning 1): Warning 2
      - Day 3 (2 days after Warning 1): Warning 3
      - Day 4+ (3+ days after Warning 1): On Risk (final)
    Returns number of stage transitions performed.
    """
    current_time = _as_utc(now) or datetime.now(timezone.utc)
    today = current_time.date()
    transitions = 0

    assignments = (
        db.query(CourseAssignment)
        .options(
            joinedload(CourseAssignment.course),
            joinedload(CourseAssignment.employee),
        )
        .filter(
            CourseAssignment.course_status != "Completed",
            CourseAssignment.admin_status.in_(
                ["In Progress", "Warning 1", "Warning 2", "Warning 3", "On Risk"]
            ),
        )
        .all()
    )

    for asgn in assignments:
        # Backfill notification if an existing On Risk record has no active notification
        if asgn.admin_status == "On Risk":
            has_notif = (
                db.query(Notification.id)
                .filter(
                    Notification.assignment_id == asgn.id,
                    Notification.warning_stage == "On Risk",
                    Notification.is_resolved == False,
                )
                .first()
            )
            if not has_notif:
                asgn.warning_level = 4
                create_warning_notification(db, asgn, "On Risk", now=current_time)
                transitions += 1
            continue

        last_activity = _as_utc(asgn.last_updated) or _as_utc(asgn.assigned_date) or current_time

        if asgn.admin_status == "In Progress":
            days_inactive = (today - last_activity.date()).days
            if days_inactive >= 1:
                asgn.warning_started_at = current_time
                apply_admin_status_change(
                    db=db,
                    assignment=asgn,
                    new_status="Warning 1",
                    admin_id="SYSTEM",
                    admin_name="Automated Daily Monitor",
                    reason=f"No progress update for {days_inactive} day(s); issued Warning 1 (Day 1).",
                    now=current_time,
                )
                transitions += 1
            continue

        # Already in Warning 1, Warning 2, or Warning 3 -> advance 1 level per day
        cur_lvl = STATUS_TO_LEVEL.get(asgn.admin_status, 1)
        started_at = _as_utc(asgn.warning_started_at) or _as_utc(asgn.last_escalated_at) or current_time
        if not asgn.warning_started_at:
            asgn.warning_started_at = started_at

        days_since_warning_start = max(0, (today - started_at.date()).days)
        target_lvl = min(4, 1 + days_since_warning_start)

        if target_lvl > cur_lvl:
            for lvl in range(cur_lvl + 1, target_lvl + 1):
                next_status = LEVEL_TO_STATUS[lvl]
                day_num = lvl
                reason = (
                    f"Day {day_num} without progress update; escalated to {next_status} (final)."
                    if next_status == "On Risk"
                    else f"Day {day_num} without progress update; escalated to {next_status}."
                )
                apply_admin_status_change(
                    db=db,
                    assignment=asgn,
                    new_status=next_status,
                    admin_id="SYSTEM",
                    admin_name="Automated Daily Monitor",
                    reason=reason,
                    now=current_time,
                )
                transitions += 1

    if transitions > 0:
        db.commit()

    return transitions
