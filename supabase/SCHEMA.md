# Fold database

All seven public tables have UUID primary keys, creation and update timestamps and a user_id referencing auth.users with cascading account deletion. A trigger stamps updates. A FOR ALL policy on each table filters reads and writes by auth.uid() and checks inserted or updated ownership. Anonymous callers have no table privileges.

| Table | Purpose and relationships |
| --- | --- |
| profiles | One optional display name row per account. The email prefix is the fallback. |
| user_preferences | One optional JSON settings document per account for theme, layout, sorting and reminders. |
| projects | Named, ordered folders with an icon, description and archive flag. |
| tasks | Optional project, schedule, estimate, priority 0–4, status 0–2, board position, recurrence rules, completion instant and separate archive and trash flags. A null project means Inbox. |
| subtasks | Ordered checklist items belonging to one task. |
| labels | Unique names per owner. Labels may be reused across tasks. |
| task_labels | Unique task and label pairs. Both parents must have the same owner. |

Composite foreign keys pair a parent ID with user_id. This enforces ownership even when a caller knows someone else's UUID. Removing a project nulls only project_id. Permanent task deletion cascades to checklist items and label links. Removing a label removes its links.

The security-invoker save_changes RPC checks the supplied owner against the session, then applies a partial workspace change in one transaction under RLS. Each changed task carries its complete checklist and labels. The RPC replaces those child collections atomically. No elevated credentials are needed.

Completing a repeating task generates one following occurrence based on its due date or today's local date. Monthly dates clamp to the last available day. Weekdays use Sunday 0 through Saturday 6. Custom intervals use days. The successor references previous_id with a unique owner and predecessor pair. Reopening and completing again retains the existing successor. Permanently purging a successor releases that uniqueness slot. Removing a predecessor clears the link without deleting future work.
