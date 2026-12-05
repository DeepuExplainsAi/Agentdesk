chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// Autonomous reads are queued by the owner-side tool. Both the server grant and
// an independently approved browser host permission are required on every read.
let reading = false;
async function readTasks() {
  if (reading) return;
  reading = true;
  try {
    const { pair } = await chrome.storage.session.get('pair');
    if (!pair?.token) return;
    const call = async (action, body = {}) => {
      const response = await fetch(pair.server + '/extension-api/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pair.token },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw Error('Pairing or grant revoked');
      return response.json();
    };
    for (const task of await call('read-tasks')) {
      let result = { id: task.id, denied: true };
      try {
        if (await chrome.permissions.contains({ origins: [task.origin + '/*'] })) {
          const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
          if (tab?.url && new URL(tab.url).origin === task.origin) {
            const [capture] = await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              func: () => ({ text: document.body.innerText.slice(0, 30000), url: location.href }),
            });
            if (capture?.result?.text && new URL(capture.result.url).origin === task.origin)
              result = { id: task.id, ...capture.result, denied: false };
          }
        }
      } catch {
        /* Permissions/navigation can change at any await. Fail closed. */
      }
      await call('read-result', result);
    }
  } catch {
    /* No persistent success state is invented when the browser is offline. */
  } finally {
    reading = false;
  }
}
chrome.alarms.create('companion-read', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'companion-read') void readTasks();
});
setInterval(() => void readTasks(), 2000);
