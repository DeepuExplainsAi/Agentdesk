# Reference parity audit

All 36 JPG contact sheets in `docs/reference/` were opened on 2026-12-03. They include partial rows and duplicate journey states, not 216 unique populated screens. Reference assets are documentation only and must not enter the application/build. Only original AgentDesk identity, logo and procedural avatars are used. No screenshot email is reproduced.

Percentages are manual estimates of visible layout and interaction coverage, **not pixel-diff scores**. No screen is declared exact before capture and comparison. Screens requiring absent account/native services must remain honest Coming soon boundaries.

| screen                                                         | reference                                                   | ours                                   | status                                   |
| -------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------- | ---------------------------------------- |
| Sign-in / language / inbox                                     | 01_Sign-in__1.jpg                                           | Not implemented                        | Pending; account service Coming soon     |
| Build your AI team                                             | 02_Welcome__1.jpg                                           | Invented welcome                       | Pending replacement                      |
| Main interface                                                 | 02_Main-interface__1.jpg                                    | Oversized rail/header/sidebar          | Pending measured shell                   |
| Server rail / compact sidebar                                  | 02_Main-interface__1.jpg                                    | No server rail                         | Pending                                  |
| Left rail / More / Help                                        | 03_Left-rail-pages__1.jpg, __2.jpg                          | Different ordering and menus           | Pending                                  |
| Sidebar / filters / context menu                               | 05_Sidebar-aur-list__1.jpg, __2.jpg                         | Tall cards, separate search row        | Pending                                  |
| Agent create                                                   | 06_Bot-agent-banana__1.jpg                                  | Modal with extra fields                | Pending inline form                      |
| Agent settings / instructions                                  | 07_Agent-edit-karna__1.jpg                                  | Modal editor                           | Pending right panel                      |
| Skills                                                         | 07_Agent-edit-karna__2.jpg / 07_Skills.png                  | Large library cards                    | Pending compact dialog                   |
| Agent memories / folders / tables / advanced                   | 07_Agent-edit-karna__1.jpg, __2.jpg                         | Partial CRUD / absent native controls  | Pending; gaps retained                   |
| Chat / mentions / attachments / voice                          | 08_Chat-aur-message__1.jpg                                  | Oversized composer                     | Pending pill layout; voice Coming soon   |
| Hover / reply / pin / reactions                                | 08_Chat-aur-message__2.jpg                                  | Partial functional actions             | Pending                                  |
| Thread                                                         | 08_Chat-aur-message__3.jpg                                  | Extra thread strip                     | Pending                                  |
| Agent handoff / waiting                                        | 09_Agents-aapas-me-baat__1.jpg                              | Explicit handoff only                  | Pending; autonomous tools Coming soon    |
| Browser / files / threads / terminal                           | 10_Side-panel-browser-files__1.jpg                          | Large browser form                     | Pending; native terminal Coming soon     |
| Browser takeover / fullscreen                                  | 11_Take_Control__1.jpg, __2.jpg                             | Working takeover, different layout     | Pending                                  |
| Per-agent browser                                              | 12_Har_Agent_Ka_Browser__1.jpg                              | Real ephemeral contexts                | Pending visual comparison                |
| Settings General / Appearance / Notifications                  | 11_Settings__1.jpg                                          | Floating purple modal                  | Pending full-height neutral layout       |
| Settings Voice / Keyboard / Profile                            | 11_Settings__1.jpg                                          | Partial web controls                   | Pending; native models Coming soon       |
| Billing / Invite / App behavior / Island / Dock / Computer Use | 11_Settings__2.jpg                                          | Honest placeholders, wrong hierarchy   | Pending reference hierarchy              |
| Updates / Local settings                                       | 11_Settings__3.jpg                                          | Mostly placeholders                    | Pending                                  |
| Providers / OpenRouter setup / model picker                    | 03_OpenRouter_Setup__1.jpg, __2.jpg; 04_Model_Choice__1.jpg | Generic custom HTTP manager            | Pending; env-based setup after visuals   |
| Marketplace / Usage / CRM / Email                              | 03_Left-rail-pages__1.jpg, __2.jpg                          | Working slices, different presentation | Pending; integrations Coming soon        |
| Workflow / Threads / Library                                   | 08_Main_Areas__1.jpg                                        | Different empty states                 | Pending                                  |
| Server menu / team / asleep / pricing / mismatch               | 12_Server-aur-team__1.jpg, __2.jpg                          | Local-owner references only            | Pending; real remote service Coming soon |
| Computer Use / error state                                     | 13_Computer_Use__1.jpg                                      | Native unavailable                     | Pending honest UI boundary               |
