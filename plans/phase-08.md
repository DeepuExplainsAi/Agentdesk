# Phase 8 — routines

- Persist timezone-aware once/hourly/daily/weekly/monthly/yearly/cron schedules with cron-parser.
- Scheduler re-reads due rows, atomically advances schedule before enqueue, collapses missed occurrences, and uses durable idempotency keys.
- Pause/resume, run now, edit/delete; calendar month navigation and list view with agent filters.
- Test DST-aware timezone calculation, all schedule kinds, paused and one-shot scheduling.
