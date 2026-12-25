// S.C.R.W.D on Cloudflare: serves the game and runs the online relay on the same site.
// Each 4-letter game room is one Durable Object that keeps the last 12 entries per path and holds long-polls open.
import { DurableObject } from 'cloudflare:workers';

const KEEP = 12, WAIT_MS = 15000;
const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Max-Age': '86400' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
const okRoom = (r) => typeof r === 'string' && /^[A-Z]{4}$/.test(r);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/relay' || url.pathname === '/api/relay/') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
      let room = url.searchParams.get('room'), body = null;
      if (request.method === 'POST') { try { body = JSON.parse(await request.text()); } catch (e) { return json({ error: 'bad body' }, 400); } room = body && body.room; }
      else if (request.method !== 'GET') return json({ error: 'method' }, 405);
      if (!okRoom(room)) return json({ error: 'bad room' }, 400);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(room));
      return stub.handle(request.method, url.search, body);
    }
    return env.ASSETS.fetch(request);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.waiters = new Set(); this.idx = null; this.v = 0; }
  async load() { if (this.idx) return; this.idx = (await this.ctx.storage.get('idx')) || {}; this.v = (await this.ctx.storage.get('v')) || 0; }
  async docs(since) { // since: {path: v} or null (null: just the latest entry of each path)
    const out = {}; let any = false;
    for (const [p, vs] of Object.entries(this.idx)) {
      const want = since && since[p] != null ? vs.filter((v) => v > since[p]) : vs.slice(-1);
      if (!want.length) continue;
      const got = await this.ctx.storage.get(want.map((v) => `e:${p}:${v}`));
      out[p] = want.map((v) => ({ v, value: got.get(`e:${p}:${v}`) })).filter((e) => e.value !== undefined); if (out[p].length) any = true;
    }
    return { out, any };
  }
  async handle(method, search, body) {
    await this.load();
    if (method === 'POST') {
      if (typeof body.path !== 'string' || !body.path) return json({ error: 'bad path' }, 400);
      if (body.reset) { await this.ctx.storage.deleteAll(); this.idx = {}; } // a new game in this room: forget the old one (the counter keeps going)
      const v = ++this.v, p = body.path;
      const vs = (this.idx[p] = this.idx[p] || []); vs.push(v);
      const drop = vs.splice(0, Math.max(0, vs.length - KEEP));
      await this.ctx.storage.put({ [`e:${p}:${v}`]: body.value === undefined ? null : body.value, idx: this.idx, v: this.v });
      if (drop.length) await this.ctx.storage.delete(drop.map((x) => `e:${p}:${x}`));
      for (const w of this.waiters) w(); this.waiters.clear();
      return json({ ok: true, v });
    }
    const q = new URLSearchParams(search); let since = null;
    if (q.get('since')) { try { since = JSON.parse(q.get('since')); } catch (e) { since = null; } }
    if (since && typeof since === 'object' && !Object.keys(since).length) since = {}; // {} = nothing seen yet: send everything kept
    let r = await this.docs(q.get('since') ? since : null);
    if (q.get('nowait') || r.any) return json({ docs: r.out, v: this.v });
    await new Promise((res) => { const t = setTimeout(done, WAIT_MS); function done() { clearTimeout(t); res(); } this.waiters.add(done); });
    r = await this.docs(since);
    return json({ docs: r.out, v: this.v });
  }
}
