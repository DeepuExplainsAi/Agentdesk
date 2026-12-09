fresh profile: owner created
provider.save status 200 {"name":"Fixture provider","baseUrl":"http://127.0.0.1:43403/v1","models":["fixture-model"],"enabled":true,"id":"provider-6d03d7ea-3177-498b-a8aa-1ae911976195","kind":"openai","hasKey":true}
agent.create Lead status 200 {"chatColor":"inherit","voiceEnabled":true,"spokenReplies":false,"name":"Lead","effort":"default","compactReplies":false,"replyFormat":"text","title":"","instructions":"","provider":"provider-6d03d7ea
agent.create Other status 200 {"chatColor":"inherit","voiceEnabled":true,"spokenReplies":false,"name":"Other","effort":"default","compactReplies":false,"replyFormat":"text","title":"","instructions":"","provider":"provider-6d03d7e
prompt text: "Lead wants to run schedule_task: create schedule "schedule one" at cron 0 9 * * 1-5 (Asia/Kolkata)"
prompt choices: A. Allow once | B. Always allow for this session | C. Deny
after Allow once: model got 1 tool message(s); last: {"id":"routine-03bdcc4b446c7b97ded14978eafab41f4e1ee600c2270852d710c78f4898028d"
after Always allow: prompt answered
third call prompted again: no
after Deny: model got "{"error":"cancelled by user"}"
