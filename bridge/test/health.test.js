import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FeatureHealth } from '../src/health.js';

test('reports Unhealthy to Flagsmith when the gate refuses, once, then Healthy when it clears', async () => {
  const calls = [];
  const fake = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    const body = url.endsWith('/environments/k/') ? { name: 'Development', project: 1 }
      : url.endsWith('/feature-health/providers/') && (init.method || 'GET') === 'GET' ? []
      : url.endsWith('/feature-health/providers/') ? { name: 'Webhook', webhook_url: 'http://fs/api/v1/feature-health/abc' }
      : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  const h = new FeatureHealth({ api: 'http://fs/api/v1', adminToken: 't', environmentKey: 'k', publicUrl: 'http://s', fetchImpl: fake, log: {} });
  const refuse = { decision: 'refuse', experiment: { name: 'Checkout v2' }, checks: [{ status: 'fail', label: 'Checkout latency (ms) went up +82.9%' }] };
  await h.report('checkout_v2', refuse);
  await h.report('checkout_v2', refuse); // unchanged: no second post
  await h.report('checkout_v2', { decision: 'ship', experiment: { name: 'Checkout v2' }, checks: [] });
  const posts = calls.filter((c) => c.url === 'http://fs/api/v1/feature-health/abc');
  assert.equal(calls.filter((c) => c.method === 'POST' && c.url.endsWith('/providers/')).length, 1, 'creates the provider once');
  assert.equal(posts.length, 2);
  assert.deepEqual([posts[0].body.status, posts[1].body.status], ['unhealthy', 'healthy']);
  assert.equal(posts[0].body.feature, 'checkout_v2');
  assert.equal(posts[0].body.environment, 'Development');
  assert.match(posts[0].body.reason.text_blocks[0].text, /\+82\.9%/);
  assert.equal(posts[0].body.reason.url_blocks[0].url, 'http://s/?flag=checkout_v2');
  assert.equal(h.statusOf('checkout_v2').status, 'healthy');
});
