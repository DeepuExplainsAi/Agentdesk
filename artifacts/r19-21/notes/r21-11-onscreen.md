fresh profile: owner created
provider.save status 200 {"name":"Fixture provider","baseUrl":"http://127.0.0.1:35955/v1","models":["fixture-model"],"enabled":true,"id":"provider-a48fcc40-d201-4376-8a10-1ee3f673c1f3","kind":"openai","hasKey":true}
agent.create Lead status 200 {"chatColor":"inherit","voiceEnabled":true,"spokenReplies":false,"name":"Lead","effort":"default","compactReplies":false,"replyFormat":"text","title":"","instructions":"","provider":"provider-a48fcc40
agent.create Other status 200 {"chatColor":"inherit","voiceEnabled":true,"spokenReplies":false,"name":"Other","effort":"default","compactReplies":false,"replyFormat":"text","title":"","instructions":"","provider":"provider-a48fcc4
prompt text: "Lead wants to run schedule_task: create schedule "schedule one" at cron 0 9 * * 1-5 (Asia/Kolkata)"
prompt choices: A. Allow once | B. Always allow for this session | C. Deny
after Allow once: model got 1 tool message(s); last: {"id":"routine-275dbdb4d747eab35c8990664ee659db105304383c91ab783d834154907b0a9d"
after Always allow: prompt answered
third call prompted again: no
after Deny: model got "{"error":"cancelled by user"}"
