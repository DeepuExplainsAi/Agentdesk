# Local PC release check

build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM.

Run these commands from the repository root on the **existing session branch**. Do not merge, switch branches, publish a release, or change account billing. Hosted CI is not a prerequisite for running this checklist. Record the exact `git rev-parse HEAD`, OS, Node/npm versions, exit codes and installer hashes alongside your results. This is an owner-run checklist, **not a claim that native PC acceptance was executed here**.

## 1. Prerequisites and isolation

- Use an ordinary user account on Windows 10/11, a supported macOS release, or Linux with the required Chromium/Electron shared libraries. Use Node **22.12 or newer in the 22.x line**, npm and Git. Keep several GB of free space and allow package/browser downloads. Never run these tests against your production data directory.
- Stop any unrelated listener on **port 3002** yourself after identifying it. The browser suite refuses to reuse an existing server. Do not kill an unknown process merely to free a port.
- Keep production credentials in their existing protected configuration; do not copy them into commands, reports or fixture directories. The commands below disable `.env` loading and native adapter detection. Fixture servers use unique ignored `.agentdesk` data directories, remove the inherited provider key, and make local fixture calls only. No live account success is established by fixture results.
- Run heavy browser gates **one at a time**. The full crawl can take an hour or more; absence of rapid console output is not a hang. Do not replace the full run with a filtered or fast run.

### Windows PowerShell

Open a normal PowerShell terminal in this checkout. `npm.cmd`/`npx.cmd` avoid a local script execution-policy conflict without changing that policy. Each command below must finish successfully before the next starts.

```powershell
$ErrorActionPreference = 'Stop'
function Invoke-Checked([scriptblock]$Command) {
  & $Command
  if ($LASTEXITCODE -ne 0) { throw "Command failed with exit code $LASTEXITCODE" }
}
Invoke-Checked { git status --short }
Invoke-Checked { git rev-parse HEAD }
Invoke-Checked { node --version }
Invoke-Checked { npm.cmd --version }
$env:AGENTDESK_ENV_FILE = 'none'
$env:AGENTDESK_ADAPTERS_DISABLE_DETECTION = '1'
Remove-Item Env:OPENROUTER_API_KEY -ErrorAction SilentlyContinue
Invoke-Checked { npm.cmd ci }
Invoke-Checked { npx.cmd playwright install chromium }
Invoke-Checked { npm.cmd run check }
Invoke-Checked { npm.cmd run desktop:build }
Invoke-Checked { npx.cmd playwright test --retries=0 }
Invoke-Checked { npm.cmd run layout:audit }
Invoke-Checked { npm.cmd audit }
Invoke-Checked { npm.cmd audit --omit=dev }
Invoke-Checked { node --import tsx scripts/extension-smoke.ts }
Invoke-Checked { git check-ignore .env }
Invoke-Checked { git diff --check }
```

The suite server entrypoint uses Node environment assignment rather than POSIX shell prefixes. Disposable audit children are terminated as owned process trees on Windows. Native Windows execution still needs to be observed on your PC; a passing Linux fixture is not a Windows certification. If Chromium reports missing OS support, install its documented system prerequisites rather than weakening the production browser network policy or disabling assertions.

### macOS / Linux shell

On Linux, install browser dependencies once using `npx playwright install --with-deps chromium` if the ordinary installation reports missing libraries; that dependency installation may request administrator permission. Do not run the app or tests as administrator.

```sh
set -eu
git status --short
git rev-parse HEAD
node --version
npm --version
export AGENTDESK_ENV_FILE=none
export AGENTDESK_ADAPTERS_DISABLE_DETECTION=1
unset OPENROUTER_API_KEY
npm ci
npx playwright install chromium
npm run check
npm run desktop:build
npx playwright test --retries=0
npm run layout:audit
npm audit
npm audit --omit=dev
node --import tsx scripts/extension-smoke.ts
git check-ignore .env
git diff --check
```

An already dirty checkout is not automatically a failure, but record its diff and do not attribute results to an unmodified SHA. Do not commit generated installers, private logs, fixture databases or secrets. Layout/crawl evidence intentionally updates tracked artifacts; inspect those diffs rather than erasing unrelated work.

## 2. Inspect the generated acceptance reports

These platform-independent commands must print successful, complete results, not merely exit after finding a file:

```sh
node --import tsx --input-type=module -e "import fs from 'node:fs';import {states} from './scripts/audit/catalog.ts';const r=JSON.parse(fs.readFileSync('artifacts/layout-audit/results.json'));const names=new Set(r.records.map(x=>x.screenshot));const ok=r.mode==='full'&&r.findings===0&&r.registryStates===states.length&&r.screens===states.length*3&&r.records.length===r.screens&&names.size===r.screens&&r.records.every(x=>x.findings.length===0&&x.screenshot&&fs.existsSync('artifacts/layout-audit/'+x.screenshot)&&fs.statSync('artifacts/layout-audit/'+x.screenshot).size>0);console.log({states:r.registryStates,captures:r.screens,findings:r.findings,complete:ok});if(ok===false)process.exit(1)"
node --import tsx --input-type=module -e "import fs from 'node:fs';import {states} from './scripts/audit/catalog.ts';const r=JSON.parse(fs.readFileSync('artifacts/click-audit/results.json'));const known=new Set(states.map(x=>x.id));const unreachable=r.outcomes.filter(x=>x.outcome==='unreachable-state').length;const mechanism=fs.readFileSync('docs/MECHANISM.md','utf8');const scope='Full registered crawl. '+states.length+' registered states observed.';const totals='Observed outcomes: '+r.distinctControls+' enabled, '+r.disabledControls+' disabled, 0 failures; 0 unreachable states.';const complete=r.states===states.length&&r.outcomes.every(x=>known.has(x.screen))&&mechanism.includes(scope)&&mechanism.includes(totals);console.log({states:r.states,enabled:r.distinctControls,disabled:r.disabledControls,failures:r.failures,unreachable,complete});if(r.failures!==0||unreachable!==0||complete===false)process.exit(1)"
```

In PowerShell, wrap each `node` command above with `Invoke-Checked { ... }`. The commands import the live registry rather than trusting a fixed number in an old report. It currently requires **178states** after the three continuation states were added. The crawler globally deduplicates equivalent controls, so an already-covered state can contribute no new outcome row: the number of distinct `outcomes.screen` values is **not** the number of states visited. Require the generated MECHANISM’s completed178-state scope and matching raw totals as checked above, no unreachable states, and a **fresh successful unfiltered full test command**. The report pair does not by itself prove freshness or replace the actual test exit. Never lower the coverage requirement to hide an unreachable state. Inspect `docs/MECHANISM.md`: every enabled action needs its observed effect/test ID and disabled controls need a concrete reason. Read the test runner's final summary: **zero failures, retries and skips** are required for the strict local run above.

Open fresh captures at all three sizes, particularly onboarding languages, task preview, rotated context, archived context and secure input. Sampled visual review is not the same as reviewing every image. A blank screenshot or unavailable fixture is not a clean screen.

## 3. Exercise the newly enabled controls manually

Use an isolated test workspace with the demo provider. For a disposable web run, use a second terminal after the automated gates have exited.

PowerShell:

```powershell
$env:AGENTDESK_ENV_FILE = 'none'
$env:AGENTDESK_DATA_DIR = Join-Path (Get-Location) ('.agentdesk/release-manual-' + [guid]::NewGuid().ToString('N'))
$env:AGENTDESK_BIND_HOST = '127.0.0.1'
$env:PORT = '3012'
Remove-Item Env:OPENROUTER_API_KEY -ErrorAction SilentlyContinue
npm.cmd run start
```

macOS / Linux:

```sh
env -u OPENROUTER_API_KEY AGENTDESK_ENV_FILE=none AGENTDESK_DATA_DIR=".agentdesk/release-manual-$(date +%s)-$$" AGENTDESK_BIND_HOST=127.0.0.1 PORT=3012 npm run start
```

Open `http://127.0.0.1:3012`, create a local owner using an independently chosen test password, and create a demo agent. No default owner/password is provided.

1. **Languages:** in onboarding open the language picker. Select Hindi, Spanish, German and English using Tab/Enter. Expect the selected state, translated content and document language to change immediately. Reload after each choice; it must persist. Continue to the local workspace and confirm General/Appearance uses the same selection. Unsupported emailed-code login must not claim a code was sent.
2. **Rotation:** open agent settings → Advanced and enable **Agent starts new chats**. Set the context window to 1024 in the context settings. Send a long test message, wait for completion, then send another message. Expect earlier messages in **Context archive 1**, with the same IDs, text, attachments and reply references, and a fresh main-chat context. Open the archive and return to Main chat; reload and confirm both remain readable. Active/queued/held work, pending steering and explicit replies defer rotation; no in-flight turn is migrated. At 50 open threads, make room before requesting another rotation; originals must not disappear on refusal.
3. **Task preview:** enable **Show the plan before long tasks**. Send a direct task with at least 240 characters. Expect a **host-generated checklist**, explicitly not a model-authored plan, and a held task with **no provider call yet**. Reload: it must still wait. Edit the queued task: a new approval revision is required, even if the text is changed back. **Approve and run** starts it once; **Cancel task** removes it without running. Existing tool grants/approvals still apply. Short new tasks, channels, routines and teammate deliveries are outside this opt-in direct-task policy. Disabling the preference must not release an already pending preview.
4. Confirm noncommercial disabled device/account surfaces state their **current exact limitation**, not a future-delivery promise. Billing, hosted purchase and credits remain intentionally disabled. A wording correction does not implement a native service or establish an external account connection.

Stop this isolated server with Ctrl+C before starting any backup or native installer checks.

## 4. Build and exercise an unsigned native installer

Build on each target OS; do not treat a cross-built artifact as a clean-user installation test. These commands create **unsigned** artifacts. They do not produce a trusted signed update feed or production notarization.

PowerShell:

```powershell
$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
Invoke-Checked { npm.cmd run build }
Invoke-Checked { npm.cmd run desktop:build }
Invoke-Checked { node --import tsx scripts/desktop-ci.ts desktop:package }
Get-ChildItem desktop-installers -File | Get-FileHash -Algorithm SHA256
```

macOS / Linux:

```sh
npm run build
npm run desktop:build
CSC_IDENTITY_AUTO_DISCOVERY=false node --import tsx scripts/desktop-ci.ts desktop:package
node -e "const fs=require('fs'),crypto=require('crypto');for(const n of fs.readdirSync('desktop-installers')){const p='desktop-installers/'+n;if(fs.statSync(p).isFile())console.log(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),n)}"
```

Install the matching NSIS/DMG/AppImage as an ordinary user in a **separate test OS account**, not over an existing production workspace. On Linux, make the AppImage executable and follow the OS's AppImage/FUSE prerequisites; do not bypass a missing prerequisite with root execution. Inspect any OS unsigned-app warning and verify the recorded hash; never instruct another user to trust an unverified binary.

Check first-owner setup, reopen persistence, tray show/quit, notification permission, autostart on/off and the browser/renderer navigation boundary. Confirm packaged settings cannot invoke arbitrary renderer-supplied executables or update URLs. Stop all copies before host-volume recovery tests. Exact signed-update trust-root/feed, two-confirmed-version rollback, real keyring migration and protected backup procedures are in `MANUAL-CHECKS.md` and `HOST-VOLUME.md`; **do not infer those passed from the unsigned build or child-installer fixture**.

## 5. Optional local container and installed extension

With Docker available locally, these commands build and run a fresh, credential-free test container. Run them from either shell; if PowerShell is used, wrap executable invocations with `Invoke-Checked`.

```sh
docker build -t agentdesk-local-check .
docker run --detach --name agentdesk-local-check --publish 127.0.0.1:3013:3001 --env AGENTDESK_ENV_FILE=none --mount type=volume,source=agentdesk-local-check-data,target=/app/data agentdesk-local-check
node -e "fetch('http://127.0.0.1:3013/healthz').then(async r=>{console.log(r.status,await r.text());if(r.ok===false)process.exit(1)}).catch(e=>{console.error(e.message);process.exit(1)})"
docker inspect --format '{{.State.Health.Status}}' agentdesk-local-check
```

The health check may still be `starting` immediately after launch; wait for the configured health interval, then rerun the last two commands. Require `healthy`, successful first-owner setup and reload persistence in the isolated container. When finished, stop/remove **only this named test container**:

```sh
docker stop agentdesk-local-check
docker rm agentdesk-local-check
```

Keep its test volume if you need to inspect persistence; delete only `agentdesk-local-check-data` after verifying it contains no wanted data. Do not mount your production volume. This task has not run a local Docker daemon.

For an installed browser extension, load the original `extension/` directory in a separate Chromium test profile, pair once through General settings, grant one exact site plus its matching browser permission, read that site, deny a second site, navigate away during a read, then revoke the device. Expect only explicitly granted reads and rejection after revocation. The headless worker/panel command in section 1 does not establish actual site/account interoperability or enterprise-policy acceptance. Real messaging, mail, external provider and phone/push acceptance remains the explicit owner checklist in `MANUAL-CHECKS.md`.

## 6. Record the release decision

Do not write “passed” for a command or manual check you did not execute. Record the exact source SHA and dirty-tree state, automated summaries, three-size report/capture completeness, both audit totals, installer hashes, OS/device/account checks and failures with reproduction steps. Omit private logs and secrets. Local verification can proceed while hosted CI is unavailable; a local pass is not a fabricated hosted run. No merge or release publication is authorized by this checklist.
