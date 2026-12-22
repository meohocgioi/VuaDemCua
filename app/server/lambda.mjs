import { fileURLToPath } from 'node:url';
import { createApp } from './core.mjs';
import { dynamoStore } from './store-dynamo.mjs';
import { fileAssets } from './assets.mjs';

const app = createApp({ store: dynamoStore(process.env.TABLE), assets: fileAssets(fileURLToPath(new URL('../dist', import.meta.url))) });

export async function handler(event) {
  const http = event.requestContext?.http;
  if (http) {
    const res = await app.handle({
      method: http.method, path: event.rawPath, headers: event.headers || {},
      body: event.body && event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body,
    });
    const binary = Buffer.isBuffer(res.body);
    return { statusCode: res.status, headers: res.headers, body: binary ? res.body.toString('base64') : res.body, isBase64Encoded: binary };
  }
  // Những việc dưới đây chỉ gọi được bằng quyền AWS, không gọi được từ ngoài internet.
  if (event.source === 'aws.events' || event.action === 'remind') {
    const r = await app.remind();
    console.log('remind', JSON.stringify(r));
    return r;
  }
  if (event.action === 'init') return app.init(event);
  if (event.action === 'widget') return app.widgetLink({ renew: event.renew === true });
  throw new Error('Unknown event');
}
