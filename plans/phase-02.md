# Phase 2 — mailbox and chat

- Unique client message ids; stable ordering by queue order, creation time, id.
- Durable delivery state and user messages in one transaction. Queue hold/edit/reorder/delete and interrupt.
- Conversation composer with attachments, mentions, keyboard send preference, reply, pin, search, queue editor.
- Agent/thread/channel ownership verified before sending. Notifications only after persistence.
- Tests: duplicate delivery, conflicting id, stable order, holds, edits and stop transitions.
