# Phase 7 — channels and threads

- Persistent channel membership/lead, purpose, archive/restore and member validation.
- Channel messages route to explicit @agent or lead; no simulated model-based coordinator.
- Side threads have isolated conversations/queues, branch copies use new ids; limit 50 open threads.
- Explicit agent-to-agent handoff command without autonomous acknowledgement loops.
- UI: channel creation, sidebar rows, main/thread tabs and searchable Threads page.
- Tests: membership, lead validation, branch isolation, running-thread deletion refusal.
