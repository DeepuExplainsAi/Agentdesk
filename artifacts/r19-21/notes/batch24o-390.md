# Batch 24o 390 screens (VIEW_WIDTH=390)

- Item 2 (MCP server stops mid-call, one sentence and one mcp.failure log line): batch24o-mcp-failure-check PASS at 390 (screen batch24o-mcp-failure-390-e390.png).
- Item 7 (analytics send interval and empty record): batch24o-analytics-check PASS at 390 (screen batch24o-analytics-record-390-e390.png).
- Item 3 (failed row with Test this server): screen batch24o-item3-failed-row-390-e390.png written; the probe then stopped at the item 4 step.
- Item 4 (restart trace sentence): batch24o-mcp-row-check FAIL at 390. The probe waits for "The server stopped during the call. AgentDesk restarted it and retried once." and it never becomes visible at 390. Open: needs a look at the trace placement at 390 (a toast covers the failed row's lower edge in the item 3 screen).
