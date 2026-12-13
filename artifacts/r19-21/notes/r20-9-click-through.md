# R20-9 click-through, fresh profile

Controls recorded: 493
acted: 388
disabled with reason: 39
disabled, no reason: 7
already selected before the press (nothing to change): 25
no-op (silent, real): 0
covered by another layer (listed, not pressed): 10
error: 4
skipped (reason in table): 20
navigation failed (page did not open, nothing recorded under it): 0
settings controls recorded: 295
no-op row cleared (needs settings controls recorded and zero no-op): yes

| surface | control | expected | actual | result |
|---|---|---|---|---|
| top: Agents | button "Cancel" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Agents | button "Toggle sidebar" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| top: Agents | button "English" | a visible change | visible text changed; pressed state changed | acted |
| top: Agents | button "EN English" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Agents | button "HI हिन्दी" | a visible change | visible text changed; pressed state changed | acted |
| top: Agents | button "Avatar hue 260 option 0" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Agents | button "Avatar hue 0 option 1" | a visible change | visible text changed; pressed state changed | acted |
| top: Agents | button "Avatar hue 24 option 2" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 45 option 3" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 85 option 4" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 150 option 5" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 173 option 6" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 195 option 7" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 215 option 8" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 235 option 9" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 275 option 10" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 305 option 11" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 330 option 12" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 350 option 13" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 28 option 14" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 48 option 15" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 210 option 16" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar hue 0 option 17" | a visible change | pressed state changed | acted |
| top: Agents | select "Enamel Outline Soft" | a visible change | field value changed | acted |
| top: Agents | select "From identity Diamonds Windows Peaks" | a visible change | field value changed | acted |
| top: Agents | button "Randomize avatar" | a visible change | pressed state changed | acted |
| top: Agents | button "Reset avatar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Agents | button "Avatar shape 1" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Agents | button "Avatar shape 2" | a visible change | visible text changed; pressed state changed | acted |
| top: Agents | button "Avatar shape 3" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 4" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 5" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 6" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 7" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 8" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 9" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 10" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 11" | a visible change | pressed state changed | acted |
| top: Agents | button "Avatar shape 12" | a visible change | pressed state changed | acted |
| top: Agents | select "default low medium high" | a visible change | field value changed | acted |
| top: Agents | select "Model" | a visible change | field value changed | acted |
| top: Agents | button "Browse models" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Workflows | button "Toggle sidebar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Workflows | select "Open workflow" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| top: Workflows | button "New workflow" | a visible change | visible text changed; field value changed | acted |
| top: Workflows | button "Export workflow" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Workflows | button "Import workflow" | a visible change | file chooser opened | acted |
| top: Workflows | button "Version history" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Workflows | button "Runs 0" | a visible change | visible text changed | acted |
| top: Workflows | button "Run workflow" | disabled with a visible reason | disabled, no reason visible | disabled-no-reason |
| top: Workflows | button "Morning brief A manual local draft. Add your notes and run w" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Workflows | button "Triggers" | a visible change | visible text changed; field value changed | acted |
| top: Workflows | button "Active · automatic triggers on" | a visible change | visible text changed; pressed state changed | acted |
| top: Workflows | button "Paused · automatic triggers off" | a visible change | visible text changed; pressed state changed | acted |
| top: Workflows | button "Morning brief text output" | a visible change | visible text changed | acted |
| top: Workflows | button "Run step" | a visible change | visible text changed | acted |
| top: Workflows | button "Runs 1" | a visible change | visible text changed | acted |
| top: Workflows | select "Step agent" | a visible change | page markup changed | acted |
| top: Workflows | button "Duplicate Draft summary" | a visible change | visible text changed; field value changed | acted |
| top: Workflows | button "Draft summary text input" | a visible change | visible text changed | acted |
| top: Workflows | button "Draft summary text output" | a visible change | visible text changed | acted |
| top: Workflows | button "Run step" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| top: Workflows | select "Output destination" | a visible change | visible text changed; field value changed | acted |
| top: Workflows | button "Review result text input" | a visible change | visible text changed | acted |
| top: Workflows | button "Run the preceding steps first. Saved-graph inputs are checke" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Workflows | select "Step agent" | a visible change | page markup changed | acted |
| top: Workflows | button "Copy node Draft summary" | a visible change | visible text changed | acted |
| top: Workflows | button "Draft summary text input" | a visible change | visible text changed | acted |
| top: Workflows | button "Draft summary text output" | a visible change | visible text changed | acted |
| top: Workflows | button "Run step" | a visible change | visible text changed | acted |
| top: Workflows | button "Runs 2" | a visible change | visible text changed | acted |
| top: Workflows | button "Select tool" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Workflows | button "Pan tool" | a visible change | pressed state changed | acted |
| top: Workflows | button "Add note" | a visible change | visible text changed; field value changed | acted |
| top: Workflows | button "Coming soon" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Workflows | button "Coming soon" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Workflows | select "Selected node color" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| top: Workflows | button "Undo" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| top: Workflows | button "Redo" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| top: Workflows | button "Add node" | a visible change | visible text changed | acted |
| top: Workflows | button "Zoom out" | a visible change | visible text changed | acted |
| top: Workflows | button "Reset zoom" | a visible change | visible text changed | acted |
| top: Workflows | button "Zoom in" | a visible change | visible text changed | acted |
| top: Workflows | button "Fit workflow" | a visible change | visible text changed | acted |
| top: Workflows | button "Close run history" | a visible change | visible text changed | acted |
| top: Threads | button "Toggle sidebar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Threads | select "Thread agent" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Threads | button "Start thread" | disabled with a visible reason | disabled, no reason visible | disabled-no-reason |
| top: Threads | button "Active" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Threads | button "Archived" | a visible change | page markup changed | acted |
| top: Usage | button "Toggle sidebar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Usage | select "Usage agent" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Usage | select "Metric" | a visible change | visible text changed; field value changed | acted |
| top: Usage | select "Date range" | a visible change | field value changed | acted |
| top: Usage | button "Refresh" | a visible change | visible text changed | acted |
| top: Usage | button "Export recorded usage CSV" | a visible change | visible text changed | acted |
| top: Usage | button "Model" | a visible change | visible text changed | acted |
| top: Usage | button "Agent" | a visible change | visible text changed | acted |
| top: Usage | button "Provider" | a visible change | visible text changed | acted |
| top: Usage | button "Day" | a visible change | page markup changed | acted |
| top: Usage | button "Provider delivery records contain no skill-level attribution" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Schedule | button "Toggle sidebar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Schedule | button "Previous month" | a visible change | visible text changed; pressed state changed | acted |
| top: Schedule | button "Next month" | a visible change | visible text changed; pressed state changed | acted |
| top: Schedule | button "Today" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Schedule | select "Filter routines by agent" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Schedule | button "Calendar" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Schedule | button "List" | a visible change | visible text changed | acted |
| top: Schedule | button "New routine" | a visible change | visible text changed | acted |
| top: Library | button "Toggle sidebar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Library | button "All files" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: Library | button "Recent" | a visible change | pressed state changed | acted |
| top: Library | button "Not in a folder" | a visible change | pressed state changed | acted |
| top: Library | button "Skills" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Library | button "MCP servers" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Library | button "Skills" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Library | button "Create skill" | a visible change | visible text changed; field value changed | acted |
| top: Library | button "Files" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Library | button "MCP servers" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Library | button "MCP accounts & grants" | a visible change | visible text changed; field value changed | acted |
| top: Library | button "Test before adding" | a visible change | visible text changed | acted |
| top: Library | button "Add MCP server" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: Library | button "Refresh MCP approvals" | a visible change | visible text changed | acted |
| top: Providers | button "Toggle sidebar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: Providers | button "Command providers & accounts" | a visible change | visible text changed; checked state changed; field value changed | acted |
| top: Providers | select "Automatic workspace default Offline demo" | a visible change | visible text changed; field value changed | acted |
| top: Providers | select "demo-v1 demo-concise" | a visible change | field value changed | acted |
| top: Providers | button "Save provider" | a visible change | visible text changed | acted |
| top: Providers | button "Offline demo Available on this computer · Simulated replies" | a visible change | visible text changed; field value changed | acted |
| top: Providers | button "Providers" | a visible change | visible text changed; field value changed | acted |
| top: Providers | button "OpenRouter Local .env key not configured" | a visible change | visible text changed; field value changed | acted |
| top: Providers | select "Compact early at the chosen size Use the model's own limit —" | a visible change | field value changed | acted |
| top: Providers | button "Save context size" | disabled with a visible reason | disabled, no reason visible | disabled-no-reason |
| top: Providers | button "Check" | a visible change | visible text changed | acted |
| top: Providers | button "openrouter/auto" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| top: More pages | button "Cancel" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: More pages | button "Avatar hue 260 option 0" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: More pages | button "Avatar hue 0 option 1" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 24 option 2" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 45 option 3" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 85 option 4" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 150 option 5" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 173 option 6" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 195 option 7" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 215 option 8" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 235 option 9" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 275 option 10" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 305 option 11" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 330 option 12" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 350 option 13" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 28 option 14" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 48 option 15" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 210 option 16" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar hue 0 option 17" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | select "Enamel Outline Soft" | a visible change | visible text changed; field value changed | acted |
| top: More pages | select "From identity Diamonds Windows Peaks" | a visible change | visible text changed; field value changed | acted |
| top: More pages | button "Randomize avatar" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| top: More pages | button "Reset avatar" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| top: More pages | button "Avatar shape 1" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| top: More pages | button "Avatar shape 2" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 3" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 4" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 5" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 6" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 7" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 8" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 9" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 10" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 11" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | button "Avatar shape 12" | a visible change | visible text changed; pressed state changed | acted |
| top: More pages | select "default low medium high" | a visible change | field value changed | acted |
| top: More pages | select "Model" | a visible change | field value changed | acted |
| top: More pages | button "Browse models" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| settings: open | button "General" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: open | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: open | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Voice" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Keyboard" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Profile" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Billing" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Invitations" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Mobile Connect" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "App behavior" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Computer Use" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: open | button "Local server settings" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: open | input "on" | a visible change | visible text changed; checked state changed | acted |
| settings: open | button "Refresh operations" | a visible change | visible text changed | acted |
| settings: open | button "Check integrity" | pressed | not pressed: would end the session or change host software | skipped |
| settings: open | select "off daily weekly" | a visible change | field value changed | acted |
| settings: open | input "on" | a visible change | checked state changed | acted |
| settings: open | button "Save backup schedule" | a visible change | visible text changed | acted |
| settings: open | button "Create backup now" | a visible change | visible text changed | acted |
| settings: open | button "Validate restore backup-1797178837667.json" | a visible change | visible text changed | acted |
| settings: open | button "Export diagnostics" | a visible change | visible text changed | acted |
| settings: open | button "Last turn steps" | a visible change | visible text changed | acted |
| settings: General | button "General" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: General | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: General | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Voice" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Keyboard" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Profile" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Billing" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Invitations" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Mobile Connect" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "App behavior" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Computer Use" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: General | button "Local server settings" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: General | input "on" | a visible change | visible text changed; checked state changed | acted |
| settings: General | button "Refresh operations" | a visible change | visible text changed | acted |
| settings: General | button "Check integrity" | pressed | not pressed: would end the session or change host software | skipped |
| settings: General | select "off daily weekly" | a visible change | field value changed | acted |
| settings: General | input "on" | a visible change | checked state changed | acted |
| settings: General | button "Save backup schedule" | a visible change | visible text changed | acted |
| settings: General | button "Create backup now" | a visible change | visible text changed | acted |
| settings: General | button "Validate restore backup-1797178837667.json" | a visible change | visible text changed | acted |
| settings: General | button "Validate restore backup-1797178989710.json" | a visible change | visible text changed | acted |
| settings: General | button "Export diagnostics" | a visible change | visible text changed | acted |
| settings: General | button "Last turn steps" | a visible change | visible text changed | acted |
| settings: Appearance | button "General" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Appearance" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Appearance | button "Notifications" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Voice" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Keyboard" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Profile" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Billing" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Invitations" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Mobile Connect" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "App behavior" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Dynamic Island" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Agent dock" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Computer Use" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Appearance | button "Local server settings" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Appearance | select "English हिन्दी Español Deutsch Français Português Italiano Р" | a visible change | visible text changed; field value changed | acted |
| settings: Appearance | select "dark light system" | a visible change | visible text changed; field value changed | acted |
| settings: Appearance | select "purple blue" | a visible change | field value changed | acted |
| settings: Appearance | input "on" | a visible change | checked state changed | acted |
| settings: Appearance | input "on" | a visible change | checked state changed | acted |
| settings: Appearance | button "Transparent window" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Notifications | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Notifications | button "Notifications" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Notifications | button "Voice" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Keyboard" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Profile" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Billing" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Invitations" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Mobile Connect" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "App behavior" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Computer Use" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Notifications | button "Local server settings" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Notifications | select "Create an agent first." | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Notifications | select "Create a conversation first." | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Notifications | select "Complete Error" | a visible change | field value changed | acted |
| settings: Notifications | input "on" | a visible change | checked state changed | acted |
| settings: Notifications | button "Add notification rule" | a visible change | visible text changed | acted |
| settings: Notifications | button "Save notification rules" | a visible change | visible text changed | acted |
| settings: Notifications | button "All" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Notifications | button "Needs me" | a visible change | page markup changed | acted |
| settings: Notifications | button "Nothing" | a visible change | page markup changed | acted |
| settings: Notifications | button "Desktop notifications" | a visible change | page markup changed | acted |
| settings: Voice | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Voice | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Voice | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Voice | button "Voice" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Voice | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "Billing" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "Mobile Connect" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "App behavior" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Voice | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Voice | button "Computer Use" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Voice | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Voice | button "Unavailable: no reviewed native service, artifact or style c" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Voice | button "Unavailable: no reviewed native service, artifact or style c" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Voice | button "Unavailable: no reviewed native service, artifact or style c" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Voice | select "Spoken replies model" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Voice | button "Read replies aloud" | a visible change | page markup changed | acted |
| settings: Voice | select "Spoken replies voice" | disabled with a visible reason | disabled, no reason visible | disabled-no-reason |
| settings: Voice | select "Speech speed" | a visible change | field value changed | acted |
| settings: Voice | button "Listen" | disabled with a visible reason | disabled, no reason visible | disabled-no-reason |
| settings: Voice | button "Stop" | disabled with a visible reason | disabled, no reason visible | disabled-no-reason |
| settings: Keyboard | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Keyboard | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Keyboard | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Keyboard | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: Keyboard | button "Keyboard" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Keyboard | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: Keyboard | button "Billing" | a visible change | visible text changed; field value changed | acted |
| settings: Keyboard | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: Keyboard | button "Mobile Connect" | a visible change | visible text changed; field value changed | acted |
| settings: Keyboard | button "App behavior" | a visible change | visible text changed; field value changed | acted |
| settings: Keyboard | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Keyboard | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Keyboard | button "Computer Use" | a visible change | visible text changed; field value changed | acted |
| settings: Keyboard | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Keyboard | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Profile | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Profile | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Profile | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "Profile" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Profile | button "Billing" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "Mobile Connect" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "App behavior" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Profile | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Profile | button "Computer Use" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Profile | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Profile | button "Change password" | disabled with a visible reason | disabled, no reason visible | disabled-no-reason |
| settings: Profile | button "Sign out" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Profile | button "Refresh sessions" | a visible change | page markup changed | acted |
| settings: Profile | button "Revoke session current" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Profile | button "Sign out everywhere" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Billing | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Billing | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Billing | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Billing | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: Billing | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: Billing | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: Billing | button "Billing" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Billing | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: Billing | button "Mobile Connect" | a visible change | visible text changed | acted |
| settings: Billing | button "App behavior" | a visible change | visible text changed | acted |
| settings: Billing | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Billing | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Billing | button "Computer Use" | a visible change | visible text changed | acted |
| settings: Billing | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Billing | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Billing | button "Buy a license · Coming soon" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Billing | button "Buy credits" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| settings: Billing | button "Buy credits" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Billing | button "Buy credits" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Billing | button "Buy credits" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Billing | button "All" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| settings: Billing | button "Used" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| settings: Billing | button "Added" | pressed | not reachable: covered by another layer, so no pointer press can reach it | covered |
| settings: Invitations | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Invitations | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Invitations | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Invitations | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "Billing" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "Invitations" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Invitations | button "Mobile Connect" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "App behavior" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Invitations | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Invitations | button "Computer Use" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Invitations | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Invitations | button "Refresh members" | a visible change | visible text changed | acted |
| settings: Invitations | select "admin member read-only" | a visible change | field value changed | acted |
| settings: Invitations | button "Create invitation link" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Mobile Connect | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Mobile Connect | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Mobile Connect | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Mobile Connect | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: Mobile Connect | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: Mobile Connect | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: Mobile Connect | button "Billing" | a visible change | visible text changed | acted |
| settings: Mobile Connect | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: Mobile Connect | button "Mobile Connect" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Mobile Connect | button "App behavior" | a visible change | visible text changed | acted |
| settings: Mobile Connect | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Mobile Connect | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Mobile Connect | button "Computer Use" | a visible change | visible text changed | acted |
| settings: Mobile Connect | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Mobile Connect | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Mobile Connect | button "Unavailable: no reviewed native OS service implements this a" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: App behavior | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: App behavior | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: App behavior | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: App behavior | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: App behavior | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: App behavior | button "Billing" | a visible change | visible text changed | acted |
| settings: App behavior | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: App behavior | button "Mobile Connect" | a visible change | visible text changed | acted |
| settings: App behavior | button "App behavior" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: App behavior | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: App behavior | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: App behavior | button "Computer Use" | a visible change | visible text changed | acted |
| settings: App behavior | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: App behavior | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: App behavior | button "Launch AgentDesk at login" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "Restore the last workspace on launch" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "Fast connections" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "Unavailable: no reviewed native OS service implements this a" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "Show AgentDesk in the menu bar" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "Keep this computer awake" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "Also on battery" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: App behavior | button "Dismiss Phone app" | a visible change | visible text changed | acted |
| settings: App behavior | button "Dismiss Browser extension" | a visible change | visible text changed | acted |
| settings: Dynamic Island | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Appearance" | a visible change | visible text changed; pressed state changed; field value changed | acted |
| settings: Dynamic Island | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Voice" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Keyboard" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Profile" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Billing" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Invitations" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Mobile Connect" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "App behavior" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Dynamic Island" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Dynamic Island | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Computer Use" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Dynamic Island | button "Local server settings" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Dynamic Island | button "Native companion-window IPC and display enumeration are not " | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Dynamic Island | input "on" | a visible change | checked state changed | acted |
| settings: Dynamic Island | input "on" | a visible change | checked state changed | acted |
| settings: Dynamic Island | select "Inside app Overlay preview" | pressed | click failed: locator.selectOption: Timeout 4000ms exceeded. | error |
| settings: Dynamic Island | select "With the app (preview) Primary display (native unavailable)" | pressed | click failed: locator.selectOption: Timeout 4000ms exceeded. | error |
| settings: Dynamic Island | select "Left Right" | a visible change | field value changed | acted |
| settings: Dynamic Island | button "Save surface preferences" | a visible change | visible text changed | acted |
| settings: Agent dock | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Agent dock | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Voice" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Keyboard" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Profile" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Billing" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Invitations" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Mobile Connect" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "App behavior" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Agent dock" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Agent dock | button "Computer Use" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Agent dock | button "Local server settings" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Agent dock | button "Native companion-window IPC and display enumeration are not " | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Agent dock | input "on" | a visible change | checked state changed | acted |
| settings: Agent dock | input "on" | a visible change | checked state changed | acted |
| settings: Agent dock | input "on" | a visible change | checked state changed | acted |
| settings: Agent dock | input "on" | a visible change | checked state changed | acted |
| settings: Agent dock | input "on" | a visible change | checked state changed | acted |
| settings: Agent dock | select "Inside app Overlay preview" | pressed | click failed: locator.selectOption: Timeout 4000ms exceeded. | error |
| settings: Agent dock | select "With the app (preview) Primary display (native unavailable)" | pressed | click failed: locator.selectOption: Timeout 4000ms exceeded. | error |
| settings: Agent dock | select "Left Right" | a visible change | field value changed | acted |
| settings: Agent dock | button "Save surface preferences" | a visible change | visible text changed | acted |
| settings: Computer Use | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Computer Use | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Computer Use | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Computer Use | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: Computer Use | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: Computer Use | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: Computer Use | button "Billing" | a visible change | visible text changed | acted |
| settings: Computer Use | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: Computer Use | button "Mobile Connect" | a visible change | visible text changed | acted |
| settings: Computer Use | button "App behavior" | a visible change | visible text changed | acted |
| settings: Computer Use | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Computer Use | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Computer Use | button "Computer Use" | a visible change, or the state it asks for already in place | already selected before the press; nothing needed to change | already-selected |
| settings: Computer Use | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Computer Use | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Computer Use | button "Unavailable: no reviewed native OS service implements this a" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Computer Use | button "Unavailable: no reviewed native OS service implements this a" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Updates | button "General" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Updates | button "Appearance" | a visible change | visible text changed; checked state changed; pressed state changed; field value changed | acted |
| settings: Updates | button "Notifications" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Updates | button "Voice" | a visible change | visible text changed; field value changed | acted |
| settings: Updates | button "Keyboard" | a visible change | visible text changed; field value changed | acted |
| settings: Updates | button "Profile" | a visible change | visible text changed; field value changed | acted |
| settings: Updates | button "Billing" | a visible change | visible text changed | acted |
| settings: Updates | button "Invitations" | a visible change | visible text changed; field value changed | acted |
| settings: Updates | button "Mobile Connect" | a visible change | visible text changed | acted |
| settings: Updates | button "App behavior" | a visible change | visible text changed | acted |
| settings: Updates | button "Dynamic Island" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Updates | button "Agent dock" | a visible change | visible text changed; checked state changed; field value changed | acted |
| settings: Updates | button "Computer Use" | a visible change | visible text changed | acted |
| settings: Updates | button "Updates" | pressed | not pressed: would end the session or change host software | skipped |
| settings: Updates | button "Local server settings" | a visible change | visible text changed; field value changed | acted |
| settings: Updates | button "Installed desktop only. The web app is updated by rebuilding" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Updates | button "Installed desktop only. The web app is updated by rebuilding" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Updates | button "Installed desktop only. The web app is updated by rebuilding" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
| settings: Updates | button "Installed desktop only. The web app is updated by rebuilding" | disabled with a visible reason | disabled, reason visible | disabled-with-reason |
