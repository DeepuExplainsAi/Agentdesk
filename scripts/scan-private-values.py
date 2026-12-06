#!/usr/bin/env python3
"""Read-only exact-value audit. Never emit values or copy the local environment file."""
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import time


def contains(stream, values, size=None):
    overlap = max(map(len, values), default=1) - 1
    tail = b''
    found = False
    remaining = size
    while remaining is None or remaining > 0:
        chunk = stream.read(65536 if remaining is None else min(65536, remaining))
        if not chunk:
            if remaining:
                raise OSError('Unexpected truncated object')
            break
        if remaining is not None:
            remaining -= len(chunk)
        data = tail + chunk
        found = found or any(value in data for value in values)
        tail = data[-overlap:] if overlap else b''
    return found


def run():
    started = time.monotonic()
    root = Path(__file__).resolve().parent.parent
    env = root / '.env'
    values = []
    # Only read literal values in the owner's local file. Never evaluate shell syntax.
    for line in env.read_text().splitlines():
        match = re.match(r'^\s*(?:export\s+)?([A-Z_][A-Z_0-9]*)\s*=\s*(.*?)\s*$', line)
        if match and re.search(r'(?:_API_KEY|_SECRET|_TOKEN)$', match[1]):
            value = match[2]
            if len(value) > 1 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            if len(value) >= 8:
                values.append(value.encode())
    values = list(set(values))
    if not values:
        raise RuntimeError('No private values available for comparison')
    git = lambda args: subprocess.check_output(['git', *args], cwd=root)
    untracked = git(['ls-files', '-z', '--', '.env']) == b''
    ignored = subprocess.run(['git', 'check-ignore', '-q', '.env'], cwd=root).returncode == 0
    mode = stat.S_IMODE(env.stat().st_mode)
    scopes = {name: {'files': 0, 'matches': 0, 'bytes': 0} for name in ['tracked', 'ignored-or-untracked', 'artifacts-and-logs', 'git-metadata', 'history-objects', 'session-logs']}
    tracked = set(git(['ls-files', '-z']).decode().split('\0'))
    symlinks = 0
    unreadable = 0
    matches = 0
    for base, dirs, files in os.walk(root, followlinks=False):
        # Object contents are decompressed and scanned separately below.
        if Path(base) == root / '.git':
            dirs[:] = [d for d in dirs if d not in ['objects']]
        symlinks += sum((Path(base) / d).is_symlink() for d in dirs)
        dirs[:] = [d for d in dirs if not (Path(base) / d).is_symlink()]
        for filename in files:
            path = Path(base) / filename
            if path == env:
                continue
            if path.is_symlink():
                symlinks += 1
                continue
            rel = path.relative_to(root).as_posix()
            scope = 'git-metadata' if rel.startswith('.git/') else 'artifacts-and-logs' if rel.startswith('artifacts/') or path.suffix == '.log' else 'tracked' if rel in tracked else 'ignored-or-untracked'
            try:
                size = path.stat().st_size
                with path.open('rb') as stream:
                    found = contains(stream, values)
                scopes[scope]['files'] += 1
                scopes[scope]['bytes'] += size
                if found:
                    scopes[scope]['matches'] += 1
                    matches += 1
            except OSError:
                unreadable += 1
    # Include every locally stored object (reachable and unreachable), not only main history.
    child = subprocess.Popen(['git', 'cat-file', '--batch-all-objects', '--batch'], cwd=root, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    try:
        while True:
            header = child.stdout.readline()
            if not header:
                break
            parts = header.rstrip(b'\n').split(b' ')
            if len(parts) != 3 or not parts[2].isdigit():
                raise RuntimeError('Unexpected history object envelope')
            size = int(parts[2])
            found = contains(child.stdout, values, size)
            if child.stdout.read(1) != b'\n':
                raise RuntimeError('Unexpected history object terminator')
            scopes['history-objects']['files'] += 1
            scopes['history-objects']['bytes'] += size
            if found:
                scopes['history-objects']['matches'] += 1
                matches += 1
        if child.wait() != 0:
            raise RuntimeError('History object scan failed')
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()
    # The command logs generated in this session live outside the repository.
    for path in Path('/tmp').glob('r1[234]-*.log'):
        if path.is_symlink() or not path.is_file():
            continue
        try:
            with path.open('rb') as stream:
                found = contains(stream, values)
            scopes['session-logs']['files'] += 1
            scopes['session-logs']['bytes'] += path.stat().st_size
            if found:
                scopes['session-logs']['matches'] += 1
                matches += 1
        except OSError:
            unreadable += 1
    report = {
        'status': 'PASS' if untracked and ignored and mode == 0o600 and matches == 0 and unreadable == 0 else 'FAIL',
        'sourceCommit': git(['rev-parse', 'HEAD']).decode().strip(),
        'privateValuesCompared': len(values),
        'allowedPrivateFile': '.env',
        'environmentFileUntracked': untracked,
        'environmentFileIgnored': ignored,
        'environmentFileMode': oct(mode),
        'matchesOutsideAllowedFile': matches,
        'scopes': scopes,
        'unreadableFiles': unreadable,
        'unfollowedSymlinks': symlinks,
        'elapsedSeconds': round(time.monotonic() - started, 3),
        'limitations': ['Exact values currently supplied in the local file only; no unknown credential or OCR clearance', 'All objects stored locally, not remote-only objects or external service logs', 'Symlinks not followed outside the repository', 'Platform chat and tool-invocation records are outside this filesystem audit; rotate the chat-shared credential'],
    }
    if sys.argv[1:] == ['--stdout']:
        print(json.dumps(report, indent=2))
    elif not sys.argv[1:]:
        out = root / 'artifacts' / 'round12' / 'security.json'
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(report, indent=2) + '\n')
        print(json.dumps({'status': report['status'], 'privateValuesCompared': len(values), 'matchesOutsideAllowedFile': matches, 'report': 'artifacts/round12/security.json'}))
    else:
        raise RuntimeError('Unsupported audit option')
    return 0 if report['status'] == 'PASS' else 1


if __name__ == '__main__':
    try:
        sys.exit(run())
    except Exception:
        # Never print exception text: filesystem/subprocess failures can contain private data.
        print('Private-value audit failed to complete; no clearance claimed.')
        sys.exit(1)
