# Round 10 read-only whole-repository/history hygiene report

Snapshot: incoming `a0b0b2ba96292bfe8c977cb243d7b847e63d276a`, before generating this report. **Nothing deleted or rewritten. No matched emails/credential values printed.** Full counts, regexes, paths and object IDs: [round10-hygiene.json](round10-hygiene.json). Reproducible read-only scan: [round10-hygiene-scan.py](round10-hygiene-scan.py), run from this checkout with `python docs/reference/round10-hygiene-scan.py` (writes sanitized output under `/tmp`, not source/history). Generated audit reports increase later literal grep totals; these are snapshot counts, not a claim about a later self-inclusive count.

## Follow-up: preserve originals and repair the live documentation guard

The original snapshot/failure below is historical. Hosted CI subsequently executed: extension/container passed, desktop failed the exact two plan lines. The original plan is now preserved byte-for-byte in `round10-original.md`; only the active plan’s literals were normalized to neutral prose/links. No file, original instruction, screenshot, email, credential or historical object was deleted. The unchanged guard passes; no test exclusions were introduced. This repair is separate from the read-only audit, whose original snapshot counts remain unchanged. Later grep includes these new reference reports and will naturally produce different counts.

## Counts

Columns are **occurrences**, not distinct people/secrets. Historical blobs count each distinct locally stored version once; commit objects include author/committer metadata and messages. All local objects, including unreachable blobs/commits, were inspected. Local ref names had zero requested matches. Remote-only objects, `.git` internal configuration/reflogs, symlinks and image OCR are not covered. Text regex grep excludes binary/non-UTF8 data. No history rewrite, cleanup, account validation or secret rotation was performed.

| Scope | Files/objects | OpenBot | nightly | Email-pattern | key/keys word | Credential-shaped candidates |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tracked working tree | 1279 | 6 | 3 | 76 | 1856 | 0 |
| Ignored dependency tree | 24246 | 0 | 134 | 1906 | 80926 | 20 |
| Ignored workspace data | 58162 | 0 | 0 | 30 | 3319 | 0 |
| Other untracked/generated/private files | 2354 | 0 | 0 | 58 | 2756 | 2 |
| All historical blobs | 4968 | 11 | 3 | 330 | 12848 | 0 |
| All commit objects | 123 | 0 | 0 | 287 | 1 | 0 |

Tracked text:346files out of1279tracked files; all historical blobs4968objects, of which1603text;123commit objects. Full on-disk scan also includes24246dependency files,58162ignored workspace-data files and2354other untracked files. No tracked/history credential-shaped candidate was found by the recorded regex. This is **not proof of no unknown secrets**. Current ignored `.env` contains no assignments, so **zero private values were available** for exact comparison; a zero exact-match count is vacuous and must not be marketed as actual-secret clearance. Ignored third-party dependency files produced22credential-shaped candidates in11files; paths/counts only are retained in JSON. They were not tested against a live service and are not confirmed leaks.

Emails occur in fixture data, licenses, documentation and Git identities; retaining them is not authorization for public disclosure. `key`/`keys` is a broad lexical query covering schemas, object properties and documentation, not a count of private credentials. Review tracked/historical email and image contents privately before publication.

## Name guard and required retained references

The new owner-authored `plans/round-10.md` contains requested names and the fixed branch identifier. The unchanged name guard now **fails** at `plans/round-10.md:3` and `:11`; command output: `artifacts/round10/name-guard.txt`. The guard was not weakened and the plan was not deleted, edited or moved. This is a current documentation hygiene failure, not a shipped application regression. Other requested current-name matches are the intentional regression dictionary and reference inputs. Raw matching lines/secret values are not included here.

## Where the OpenBot reference screenshots live

- `docs/reference/*.jpg`: **36contact sheets**.
- `docs/reference/full/real-run/` and `docs/reference/full/ui-tour/`: **141full-size PNGs** total.
- Reference notes remain under `docs/reference/` and subdirectories. They are comparison-only, not original runtime artwork and must never be bundled as app assets.
- Text grep does not OCR these pixels; reference names, people or email addresses in images remain an owner publication review item. **Nothing removed.**
