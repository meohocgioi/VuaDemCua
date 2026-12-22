import * as webpush from 'web-push';

// Chỉ gửi tới máy chủ thông báo chính thức của trình duyệt, không gửi tới địa chỉ lạ.
const HOSTS = [/(^|\.)push\.apple\.com$/, /^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];

export function isPushEndpoint(url) {
  if (typeof url !== 'string' || url.length > 1000) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.port && HOSTS.some((h) => h.test(u.hostname));
  } catch { return false; }
}

export const newVapid = () => webpush.generateVAPIDKeys();

export async function sendPush(sub, message, vapid, subject) {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(message), {
      TTL: 12 * 3600, urgency: 'high', timeout: 10_000,
      vapidDetails: { subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
    });
    return { ok: true };
  } catch (e) {
    const gone = e.statusCode === 404 || e.statusCode === 410;
    if (!gone) console.error('push', e.statusCode, e.body || e.message);
    return { ok: false, gone };
  }
}
