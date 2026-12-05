const $ = (id) => document.getElementById(id);
let state = {},
  busy = false,
  refreshing = false,
  generation = 0,
  pending;
let locale = 'en';
const t = (key) =>
  globalThis.companionCatalogs[locale]?.[key] || globalThis.companionCatalogs.en[key];
function status(key) {
  $('result').textContent = t(key);
}
function translate() {
  document.documentElement.lang = locale;
  for (const e of document.querySelectorAll('[data-message]')) e.textContent = t(e.dataset.message);
}
async function request(action, body = {}, pair = state) {
  if (!pair.server) throw Error(t('r11ConnectFirst'));
  const response = await fetch(pair.server + '/extension-api/' + action, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (pair.token || '') },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error(t('r11ConnectionFailed'));
  return response.json();
}
async function show(fn) {
  if (busy) return;
  busy = true;
  $('send').disabled = true;
  try {
    await fn();
  } catch (e) {
    $('result').textContent = e.message || t('r11ConnectionFailed');
  } finally {
    busy = false;
    $('send').disabled = !state.token;
  }
}
async function agents() {
  const rows = await request('agents');
  $('agent').replaceChildren(
    ...rows.map((a) => {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = a.name;
      return o;
    }),
  );
  await refresh();
}
async function refresh() {
  if (refreshing || !state.token || !$('agent').value) return;
  refreshing = true;
  const selected = $('agent').value,
    version = generation;
  try {
    const data = await request('state', { agentId: selected });
    if (version !== generation || selected !== $('agent').value) return;
    $('messages').replaceChildren(
      ...data.messages.map((message) => {
        const row = document.createElement('li');
        const role = document.createElement('strong');
        role.textContent = t(message.role === 'user' ? 'r11You' : 'r11Assistant');
        const text = document.createElement('p');
        text.textContent = message.text;
        row.append(role, text);
        return row;
      }),
    );
    $('tasks').replaceChildren(
      ...data.tasks.map((task) => {
        const row = document.createElement('li');
        row.textContent = task.id + ': ' + (t('r11Task-' + task.status) || t('r11Task-unknown'));
        return row;
      }),
    );
    $('connection').textContent = t('r11Connected') + ' ' + new Date().toLocaleTimeString(locale);
  } catch {
    if (version === generation) $('connection').textContent = t('r11Stale');
  } finally {
    refreshing = false;
  }
}
async function send(text, extra = {}) {
  const agentId = $('agent').value;
  if (!agentId || !text.trim()) throw Error(t('r11MessageRequired'));
  const fingerprint = JSON.stringify({ agentId, text, ...extra });
  if (!pending || pending.fingerprint !== fingerprint)
    pending = { fingerprint, id: crypto.randomUUID() };
  await chrome.storage.session.set({ pending });
  await request('send', { agentId, text, ...extra, clientMessageId: pending.id });
  pending = undefined;
  await chrome.storage.session.remove('pending');
  status('r11MessageQueued');
  await refresh();
}
$('language').onchange = () => {
  locale = $('language').value;
  translate();
  void refresh();
};
$('agent').onchange = () => {
  generation++;
  $('messages').replaceChildren();
  $('tasks').replaceChildren();
  void refresh();
};
$('refresh').onclick = () => void refresh();
$('pair').onsubmit = (e) => {
  e.preventDefault();
  void show(async () => {
    const u = new URL($('server').value);
    if (
      !['https:', 'http:'].includes(u.protocol) ||
      (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) ||
      u.username ||
      u.password
    )
      throw Error(t('r11ServerURL'));
    if (!(await chrome.permissions.request({ origins: [u.origin + '/*'] })))
      throw Error(t('r11PermissionDenied'));
    const next = { server: u.origin };
    Object.assign(next, await request('pair', { code: $('code').value }, next));
    state = next;
    generation++;
    pending = undefined;
    await chrome.storage.session.set({ pair: state });
    await chrome.storage.session.remove('pending');
    $('code').value = '';
    $('send').disabled = false;
    await agents();
    status('r11Paired');
  });
};
$('send').onclick = () =>
  void show(async () => {
    const text = $('text').value;
    await send(text);
    if ($('text').value === text) $('text').value = '';
  });
async function page(read) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!/^https?:/.test(tab?.url || '')) throw Error(t('r11PageRequired'));
  if (read && !(await chrome.permissions.request({ origins: [new URL(tab.url).origin + '/*'] })))
    throw Error(t('r11PermissionDenied'));
  const [capture] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (full) => ({
      text: (full ? document.body.innerText : getSelection()?.toString() || '').slice(0, 30000),
      url: location.href,
    }),
    args: [read],
  });
  if (!capture?.result?.text || new URL(capture.result.url).origin !== new URL(tab.url).origin)
    throw Error(t('r11PageRequired'));
  await send(capture.result.text, { url: capture.result.url, read });
}
$('selection').onclick = () => void show(() => page(false));
$('read').onclick = () => void show(() => page(true));
$('revoke').onclick = () =>
  void show(async () => {
    if (state.token) await request('revoke');
    await chrome.storage.session.remove(['pair', 'pending']);
    state = {};
    generation++;
    $('messages').replaceChildren();
    $('tasks').replaceChildren();
    $('connection').textContent = t('r11Disconnected');
    status('r11Disconnected');
  });
translate();
void (async () => {
  // Do not retain legacy bearer credentials on disk. Re-pairing is explicit.
  await chrome.storage.local.remove('pair');
  const stored = await chrome.storage.session.get(['pair', 'pending']);
  pending = stored.pending;
  if (stored.pair) {
    state = stored.pair;
    $('server').value = state.server;
    $('send').disabled = false;
    await show(agents);
  }
})();
setInterval(() => void refresh(), 5000);
