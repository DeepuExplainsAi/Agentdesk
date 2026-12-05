import { BrowserService } from '../../server/browser';
/** Test entrypoint only. Production startup never imports this module or permits local browser egress. */
const origin = process.env.AGENTDESK_AUDIT_LOGIN_ORIGIN;
if (!origin || new URL(origin).hostname !== '127.0.0.1') throw Error('Local audit origin required');
const goto = BrowserService.prototype.goto;
BrowserService.prototype.goto = async function (page, url) {
  if (new URL(url).origin === origin) {
    await page.route(origin + '/**', async (route) => {
      const response = await fetch(origin + '/');
      await route.fulfill({ contentType: 'text/html', body: await response.text() });
    });
  }
  return goto.call(this, page, url);
};
await import('../../server/index');
