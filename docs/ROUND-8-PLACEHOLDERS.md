# Round 8 placeholder inventory

Baseline: **53** TS/TSX matching lines. Current: **14** TS/TSX matching lines; **36** distinct retained English catalog messages replicated across four locale files; recursive source grep **158** lines. This is a counting-scope change, **not** removal of 39 unavailable capabilities. Round 7 dispositions remain historical; GAPS has current implementation-specific boundaries.

## Remaining component/data expressions

| Source                                  | Retained text                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/App.tsx:487`                       | notify('This computer · Local workspace. Remote server pairing is not configured.')                                                             |
| `src/components/SidePanel.tsx:277`      | 'At 75% of the history budget, keep the previous chat in a thread and start fresh. Active or queued work finishes first.',                      |
| `src/components/SidePanel.tsx:281`      | 'For direct tasks of 240 characters or more, review a host-generated checklist and approve before execution. Editing requires fresh approval.', |
| `src/components/SidePanel.tsx:354`      | description="This capability is not supported in the web runtime."                                                                              |
| `src/components/Workflows.tsx:607`      | ? notify('Template unavailable: configure the required external tool and grant first.')                                                         |
| `src/components/Workflows.tsx:728`      | ? 'External tools for this template are not connected.'                                                                                         |
| `src/components/WorkspacePages.tsx:34`  | description="This surface is not available in the web build."                                                                                   |
| `src/components/Team.tsx:185`           | 'Remote machine control requires an independently configured relay and host pairing. This preview does not create either.',                     |
| `src/components/Team.tsx:197`           | 'Load the companion from extension/ and pair from General settings. Installation is manual; this preview cannot detect installed extensions.',  |
| `src/components/NativeSettings.tsx:124` | action: 'unavailable',                                                                                                                          |
| `src/components/NativeSettings.tsx:156` | hint: 'Native mobile pairing is not configured. Use the browser companion and its explicit device grants.',                                     |
| `src/components/NativeSettings.tsx:169` | 'Unavailable: this action needs a configured native or account service. No action was performed.',                                              |
| `src/components/ServerPricing.tsx:53`   | : 'Coming soon · Hosting unavailable'}                                                                                                          |
| `src/components/ServerPricing.tsx:90`   | : 'Coming soon · Licensing unavailable'}                                                                                                        |

## Catalogued unavailable labels

| Catalog key     | English text                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| `md8daba395c47` | Buy a license · Coming soon                                                                                       |
| `m05001861a703` | Your credits · Coming soon                                                                                        |
| `m10b8e8d388c7` | Coming soon · No credit balance available                                                                         |
| `md40bce8e2246` | Coming soon · No billing activity is available.                                                                   |
| `mf1790d9a217b` | Web vault storage is available. Browser secret handoff and external password managers are unavailable.            |
| `m49b7fe06e3c5` | Native/account preview. These controls do not change system settings.                                             |
| `mea3d059e207e` | Unavailable in this web build: native OS and external account controls.                                           |
| `ma8446bd848e3` | Four interface languages are available.                                                                           |
| `mb91d4b92c9ba` | Email sign-in is not connected. No code was sent. Use local owner sign-in.                                        |
| `mcd7d7b91f7db` | No code was sent. Email delivery is not configured.                                                               |
| `mce2688c7e287` | Resend unavailable                                                                                                |
| `m335e09cd289e` | Pricing unavailable · Coming soon                                                                                 |
| `m4e269a9c31bd` | Coming soon · Hosted servers, license checkout and subscriptions are not connected. No payment will be requested. |
| `m4f7d64017689` | unavailable                                                                                                       |
| `m74ec76751d20` | Purchasing terms and billing services are coming soon.                                                            |
| `md80d014d4bea` | Create a server · Coming soon                                                                                     |
| `mbd05746d0151` | unavailable · Requires provider tool-event support.                                                               |
| `m26a04ed90fdd` | Chat links use your browser. OS default-link routing is not configured.                                           |
| `m9a4eba86af20` | Remote content stays blocked: no tracking-safe image proxy is configured.                                         |
| `mb1f6c18dc491` | Device identity-key rotation is not configured on this host.                                                      |
| `m995edc735ed2` | Native window translucency is not supported by this build.                                                        |
| `m6e9ed6ed1edf` | Custom native dock and taskbar branding is not supported.                                                         |
| `mac8a0bdd04c4` | Custom backgrounds and backdrops are not supported.                                                               |
| `ma7ab858dc2c7` | Upload unavailable                                                                                                |
| `m600703ac45c0` | Choose one of the four bundled languages above.                                                                   |
| `m974c3925f515` | Use Interface zoom above or your browser zoom.                                                                    |
| `m5232d5815dc7` | Locally bundled Inter. More fonts are unavailable.                                                                |
| `m500034103f6a` | Download unavailable                                                                                              |
| `m43575fd2381e` | Offline speech-model downloads are not supported. Browser speech remains available where supported.               |
| `m47d000537fca` | Managed on this host. Use the Files panel for managed workspace files.                                            |
| `m1d027327b729` | Bring your agents and people together. Hosted team services are coming soon.                                      |
| `m81925dff90ac` | Add a server · Coming soon                                                                                        |
| `m995d3a11a2ee` | Credits · Coming soon                                                                                             |
| `me867c0205680` | unavailable · Details unavailable                                                                                 |
| `ma943af8a2af6` | Pay · Coming soon                                                                                                 |
| `m566d3659a906` | Credit-based execution is coming soon.                                                                            |
