import { createServer } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
// ../../../../../../Claude-Data/claude_pzs8sxrjxfjjc/scratch-workspaces/387dc4c7-52c4-4c1f-ad40-1f7d528efb63/66ea3669-3578-472f-87cc-f95794af9e6f/scratch-2026-12-24-0512b4/src/game/wire.js
const K = /* @__PURE__ */ new Uint32Array(64), H0 = /* @__PURE__ */ new Uint32Array(8);
{
	let n = 0;
	const root = (x, p) => {
		const r = x ** p;
		return (r - Math.floor(r)) * 4294967296;
	};
	for (let c = 2; n < 64; c++) {
		let ok = true;
		for (let d = 2; d * d <= c; d++) if (c % d === 0) {
			ok = false;
			break;
		}
		if (!ok) continue;
		if (n < 8) H0[n] = root(c, .5);
		K[n++] = root(c, 1 / 3);
	}
}
function sha(b) {
	const n = b.length, m = new Uint8Array(((n + 8 >> 6) + 1) * 64), d = new DataView(m.buffer), h = new Uint32Array(H0), w = /* @__PURE__ */ new Uint32Array(64), r = (x, k) => x >>> k | x << 32 - k;
	m.set(b);
	m[n] = 128;
	d.setUint32(m.length - 4, n * 8);
	for (let o = 0; o < m.length; o += 64) {
		for (let i = 0; i < 16; i++) w[i] = d.getUint32(o + i * 4);
		for (let i = 16; i < 64; i++) {
			const x = w[i - 15], y = w[i - 2];
			w[i] = w[i - 16] + (r(x, 7) ^ r(x, 18) ^ x >>> 3) + w[i - 7] + (r(y, 17) ^ r(y, 19) ^ y >>> 10);
		}
		let [a, b_, c, e_, e, f, g, q] = h;
		for (let i = 0; i < 64; i++) {
			const t = q + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0, u = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & b_ ^ a & c ^ b_ & c) | 0;
			q = g;
			g = f;
			f = e;
			e = e_ + t | 0;
			e_ = c;
			c = b_;
			b_ = a;
			a = t + u | 0;
		}
		h[0] += a;
		h[1] += b_;
		h[2] += c;
		h[3] += e_;
		h[4] += e;
		h[5] += f;
		h[6] += g;
		h[7] += q;
	}
	const out = /* @__PURE__ */ new Uint8Array(32), v = new DataView(out.buffer);
	h.forEach((x, i) => v.setUint32(i * 4, x));
	return out;
}
const join = (...l) => {
	const o = new Uint8Array(l.reduce((n, a) => n + a.length, 0));
	let i = 0;
	for (const a of l) {
		o.set(a, i);
		i += a.length;
	}
	return o;
};
const hex = (b) => Array.from(b, (v) => v.toString(16).padStart(2, "0")).join(""), unhex = (s) => Uint8Array.from(s.match(/../g) || [], (v) => parseInt(v, 16));
function hmac(key, data) {
	const k = /* @__PURE__ */ new Uint8Array(64);
	k.set(key.length > 64 ? sha(key) : key);
	return sha(join(k.map((v) => v ^ 92), sha(join(k.map((v) => v ^ 54), data))));
}
/** the answer to the question of the server; it is another one every time */
const proof = (key, nonce) => hex(hmac(unhex(key), unhex(nonce)));
// ../../../../../../Claude-Data/claude_pzs8sxrjxfjjc/scratch-workspaces/387dc4c7-52c4-4c1f-ad40-1f7d528efb63/66ea3669-3578-472f-87cc-f95794af9e6f/scratch-2026-12-24-0512b4/server/rooms.mjs
const ROOMS = 300, FROM = 16, MANY = 40, FAR = 450, GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11", TRIES = 5, REST = 3e4, now = () => performance.timeOrigin + performance.now();
const clean = (s, most) => String(s ?? "").normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}<>&"`]/gu, "").replace(/\s+/g, " ").trim().slice(0, most), num = (v, a, b, or) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or, HEX = (s, n) => typeof s === "string" && s.length === n && /^[0-9a-f]+$/.test(s);
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** how a car and its driver look: only what the game knows how to draw */
const look = (l) => {
	l = l && typeof l === "object" ? l : {};
	const d = Array.isArray(l.dents) ? l.dents.slice(0, 6).filter((q) => Array.isArray(q) && q.length === 8 && q.every((v) => Number.isFinite(v) && Math.abs(v) < 10)) : [];
	return {
		car: clean(l.car, 16).replace(/[^\w]/g, ""),
		paint: num(l.paint, 0, 0xffffff, 8421504) | 0,
		who: num(l.who, 0, 19, 0) | 0,
		lost: num(l.lost, 0, 2 ** 31 - 1, 0) | 0,
		dents: d,
		fire: num(l.fire, 0, 2, 0) | 0
	};
};
var Rooms = class {
	constructor({ log = () => {}, proxy = false } = {}) {
		this.proxy = proxy;
		this.rooms = /* @__PURE__ */ new Map();
		this.all = /* @__PURE__ */ new Set();
		this.from = /* @__PURE__ */ new Map();
		this.wrong = /* @__PURE__ */ new Map();
		this.log = log;
		this.clock = setInterval(() => this.beat(), 5e3);
		this.clock.unref?.();
	}
	accept(req, socket, head) {
		const key = req.headers["sec-websocket-key"], ip = this.proxy && String(req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim().slice(0, 60) || socket.remoteAddress || "?", n = this.from.get(ip) || 0;
		if (!key || req.headers["sec-websocket-version"] !== "13") {
			socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
			return;
		}
		if (n >= FROM) {
			socket.end("HTTP/1.1 429 Too Many Requests\r\n\r\n");
			return;
		}
		this.from.set(ip, n + 1);
		socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(key + GUID).digest("base64")}\r\n\r\n`);
		socket.setNoDelay(true);
		socket.setTimeout(0);
		const c = {
			socket,
			ip,
			room: null,
			id: 0,
			name: "Player",
			look: look(null),
			seen: now(),
			left: 140,
			sky: null,
			buf: Buffer.alloc(0),
			part: null,
			open: true
		};
		this.all.add(c);
		const gone = () => {
			if (!c.open) return;
			c.open = false;
			this.all.delete(c);
			const k = this.from.get(ip) - 1;
			if (k > 0) this.from.set(ip, k);
			else this.from.delete(ip);
			this.leave(c);
		};
		c.drop = (code = 1e3) => {
			if (!c.open) return;
			try {
				this.frame(c, 8, Buffer.from([code >> 8, code & 255]));
				socket.end();
			} catch {}
			gone();
		};
		socket.on("data", (d) => {
			try {
				this.read(c, d);
			} catch (e) {
				this.log("line", e.message);
				c.drop(1002);
			}
		});
		socket.on("close", gone);
		socket.on("error", () => {
			gone();
			socket.destroy();
		});
		if (head?.length) this.read(c, head);
	}
	read(c, d) {
		c.buf = c.buf.length ? Buffer.concat([c.buf, d]) : d;
		for (;;) {
			const b = c.buf;
			if (b.length < 2) return;
			const fin = b[0] & 128, op = b[0] & 15;
			let n = b[1] & 127, at = 2;
			if (!(b[1] & 128) || b[0] & 112) return c.drop(1002);
			if (n === 126) {
				if (b.length < 4) return;
				n = b.readUInt16BE(2);
				at = 4;
			} else if (n === 127) return c.drop(1009);
			if (n > 8192) return c.drop(1009);
			if (b.length < at + 4 + n) return;
			const m = b.subarray(at, at + 4), p = Buffer.from(b.subarray(at + 4, at + 4 + n));
			for (let i = 0; i < n; i++) p[i] ^= m[i & 3];
			c.buf = b.subarray(at + 4 + n);
			c.seen = now();
			if (op === 8) return c.drop();
			if (op === 9) {
				this.frame(c, 10, p);
				continue;
			}
			if (op === 10) continue;
			let kind = op, data = p;
			if (!fin || op === 0) {
				if (op) c.part = {
					op,
					l: [p],
					n
				};
				else {
					if (!c.part) return c.drop(1002);
					c.part.l.push(p);
					c.part.n += n;
					if (c.part.n > 8192) return c.drop(1009);
				}
				if (!fin) continue;
				kind = c.part.op;
				data = Buffer.concat(c.part.l);
				c.part = null;
			}
			if (--c.left < -400) return c.drop(1008);
			if (c.left < 0) continue;
			if (kind === 2) this.state(c, data);
			else if (kind === 1) {
				let q;
				try {
					q = JSON.parse(data.toString("utf8"));
				} catch {
					return c.drop(1007);
				}
				if (q && typeof q === "object") this.hear(c, q);
			}
			if (!c.open) return;
		}
	}
	frame(c, op, p) {
		if (!c.open || c.socket.destroyed) return;
		const n = p.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([
			128 | op,
			126,
			n >> 8,
			n & 255
		]) : (() => {
			const q = Buffer.alloc(10);
			q[0] = 128 | op;
			q[1] = 127;
			q.writeBigUInt64BE(BigInt(n), 2);
			return q;
		})();
		c.socket.write(Buffer.concat([h, p]));
	}
	say(c, q) {
		this.frame(c, 1, Buffer.from(JSON.stringify(q)));
	}
	no(c, why, more) {
		this.say(c, {
			t: "no",
			why,
			...more
		});
	}
	tell(room, q, not) {
		const p = Buffer.from(JSON.stringify(q));
		for (const o of room.in) if (o !== not) this.frame(o, 1, p);
	}
	/** where somebody is: goes to all others of the room at once, never waits */
	state(c, d) {
		const r = c.room;
		if (!r || d.length < 42 || d.length > 64 || d[0] !== 1) return;
		const p = Buffer.concat([Buffer.from([c.id]), d]);
		{
			const k = d[1] & 128 && d.length > 57 ? 42 : 6;
			c.x = d.readFloatBE(k);
			c.z = d.readFloatBE(k + 8);
		}
		c.n = (c.n || 0) + 1;
		for (const o of r.in) if (o !== c && o.socket.writableLength < 65536 && (c.n % 5 === 0 || !(Math.hypot(o.x - c.x, o.z - c.z) > FAR))) this.frame(o, 2, p);
	}
	hear(c, q) {
		const r = c.room;
		switch (q.t) {
			case "time":
				this.say(c, {
					t: "time",
					a: num(q.a, 0, 1e15, 0),
					b: now()
				});
				return;
			case "rooms":
				this.say(c, {
					t: "rooms",
					v: 1,
					list: [...this.rooms.values()].map((o) => ({
						id: o.id,
						name: o.name,
						n: o.in.size,
						max: o.max
					}))
				});
				return;
			case "make": {
				if (r) return this.no(c, "You are in a room already.");
				if (q.v !== 1) return this.no(c, "This game has another version than the server.", { old: true });
				const name = clean(q.room, 24);
				if (name.length < 2) return this.no(c, "Give the room a name of at least 2 letters.");
				if (!HEX(q.salt, 32) || !HEX(q.key, 64)) return this.no(c, "The room needs a password.");
				if (this.rooms.size >= ROOMS) return this.no(c, "The server is full. Try again later.");
				if ([...this.rooms.values()].some((o) => o.name.toLowerCase() === name.toLowerCase())) return this.no(c, "There is a room with this name already.");
				let id;
				do
					id = randomBytes(4).toString("hex");
				while (this.rooms.has(id));
				const o = {
					id,
					name,
					salt: q.salt,
					key: q.key,
					max: num(q.max, 2, 8, 8) | 0,
					in: /* @__PURE__ */ new Set(),
					sky: this.sky(q.sky) || {
						hour: 16,
						kind: "fair",
						at: now()
					},
					race: null,
					made: now()
				};
				this.rooms.set(id, o);
				this.log("room", name);
				this.enter(c, o, q);
				return;
			}
			case "join": {
				if (r) return this.no(c, "You are in a room already.");
				if (q.v !== 1) return this.no(c, "This game has another version than the server.", { old: true });
				const o = this.rooms.get(q.id);
				if (!o) return this.no(c, "This room is closed.", { gone: true });
				if (o.in.size >= o.max) return this.no(c, "This room is full.");
				const w = this.wait(c, o);
				if (w) return this.no(c, `Too many wrong passwords. Wait ${w} seconds.`, { wait: w });
				c.ask = {
					id: o.id,
					nonce: randomBytes(16).toString("hex")
				};
				this.say(c, {
					t: "ask",
					id: o.id,
					salt: o.salt,
					nonce: c.ask.nonce
				});
				return;
			}
			case "prove": {
				const a = c.ask, o = a && this.rooms.get(a.id);
				c.ask = null;
				if (r || !a) return;
				if (!o) return this.no(c, "This room is closed.", { gone: true });
				if (this.wait(c, o)) return this.no(c, "Too many wrong passwords.", { wait: this.wait(c, o) });
				if (!HEX(q.proof, 64) || !same(q.proof, proof(o.key, a.nonce))) {
					const k = `${c.ip}|${o.id}`, w = this.wrong.get(k) || {
						n: 0,
						until: 0
					};
					w.n++;
					w.at = now();
					if (w.n >= TRIES) {
						w.n = 0;
						w.until = now() + REST;
					}
					this.wrong.set(k, w);
					const a = this.wrong.get(`*|${o.id}`) || {
						n: 0,
						until: 0
					};
					a.n++;
					a.at = now();
					if (a.n >= MANY) {
						a.n = 0;
						a.until = now() + REST;
					}
					this.wrong.set(`*|${o.id}`, a);
					return this.no(c, "That password is not right.", { wrong: true });
				}
				this.wrong.delete(`${c.ip}|${o.id}`);
				if (o.in.size >= o.max) return this.no(c, "This room is full.");
				this.enter(c, o, q);
				return;
			}
			case "leave":
				this.leave(c);
				this.say(c, { t: "out" });
				return;
			default: if (!r) return;
		}
		switch (q.t) {
			case "look":
				c.look = look(q.look);
				this.tell(r, {
					t: "look",
					id: c.id,
					look: c.look
				}, c);
				return;
			case "chat": {
				const t = clean(q.text, 120);
				if (t && !(c.said > now() - 600)) {
					c.said = now();
					this.tell(r, {
						t: "chat",
						id: c.id,
						text: t
					});
				}
				return;
			}
			case "sky": {
				if (r.head !== c.id) return;
				const s = this.sky(q.sky);
				if (s) {
					r.sky = s;
					this.tell(r, {
						t: "sky",
						sky: s
					}, c);
				}
				return;
			}
			case "race":
				if (this.running(r)) return this.no(c, "A race is running already.");
				r.race = {
					n: (r.race?.n || 0) + 1,
					id: clean(q.id, 16),
					by: c.id,
					at: now() + 17e3,
					in: [{
						id: c.id,
						ms: null
					}]
				};
				this.tell(r, {
					t: "race",
					race: r.race
				});
				return;
			case "dare": {
				const o = [...r.in].find((p) => p.id === q.to && p !== c), t = now();
				if (!o || t < (c.calm || 0)) return;
				if (this.running(r)) return this.no(c, "A race is running already.");
				c.calm = t + 1500;
				if (o.dare?.to === c.id && o.dare.until > t) return this.two(r, o, c);
				const w = Array.isArray(q.way) && q.way.length === 4 && q.way.every((v) => Number.isFinite(v) && Math.abs(v) < 2e4) ? q.way.map(Math.round) : null;
				if (!w) return;
				c.dare = {
					to: o.id,
					n: clean(q.n, 40),
					way: w,
					until: t + 22e3
				};
				this.say(o, {
					t: "dare",
					id: c.id,
					race: {
						n: c.dare.n,
						way: w
					}
				});
				return;
			}
			case "take":
			case "nay": {
				const o = [...r.in].find((p) => p.id === q.id), d = o?.dare;
				if (!d || d.to !== c.id) return;
				if (q.t === "nay") {
					o.dare = null;
					o.calm = now() + 5e3;
					this.say(o, {
						t: "nay",
						id: c.id,
						busy: !!q.busy
					});
					return;
				}
				if (d.until < now()) return this.no(c, "That was too late.");
				if (this.running(r)) {
					o.dare = null;
					return this.no(c, "A race is running already.");
				}
				this.two(r, o, c);
				return;
			}
			case "grid": {
				const R = r.race;
				if (R && !R.two && now() < R.at - 4500 && !R.in.some((p) => p.id === c.id)) {
					R.in.push({
						id: c.id,
						ms: null
					});
					this.tell(r, {
						t: "race",
						race: R
					});
				}
				return;
			}
			case "end":
			case "quit": {
				const p = r.race?.in.find((o) => o.id === c.id);
				if (p && p.ms === null && now() > (q.t === "end" ? r.race.at : 0)) {
					p.ms = q.t === "end" ? Math.round(num(q.ms, 1e3, 36e5, 36e5)) : -1;
					this.tell(r, {
						t: "race",
						race: r.race
					});
				}
				return;
			}
		}
	}
	running(r) {
		return !!r.race && r.race.at + 9e5 > now() && r.race.in.some((p) => p.ms === null);
	}
	/** o has asked, c has said yes: eight seconds later they start */
	two(r, o, c) {
		const { n, way } = o.dare;
		o.dare = c.dare = null;
		r.race = {
			n: (r.race?.n || 0) + 1,
			id: "two",
			two: true,
			name: n,
			way,
			by: o.id,
			at: now() + 8e3,
			in: [{
				id: o.id,
				ms: null
			}, {
				id: c.id,
				ms: null
			}]
		};
		this.tell(r, {
			t: "race",
			race: r.race
		});
	}
	sky(s) {
		return s && typeof s === "object" && Number.isFinite(s.hour) && /^(clear|fair|cloudy|rain|storm|fog)$/.test(s.kind) ? {
			hour: (s.hour % 24 + 24) % 24,
			kind: s.kind,
			flow: num(s.flow, 0, 240, 48),
			at: now()
		} : null;
	}
	wait(c, o) {
		const t = Math.max(...[c.ip, "*"].map((k) => this.wrong.get(`${k}|${o.id}`)?.until || 0));
		return t > now() ? Math.ceil((t - now()) / 1e3) : 0;
	}
	face(c) {
		return {
			id: c.id,
			name: c.name,
			look: c.look
		};
	}
	enter(c, o, q) {
		let id = 1;
		while ([...o.in].some((p) => p.id === id)) id++;
		let name = clean(q.name, 16) || `Player ${id}`;
		const names = [...o.in].map((p) => p.name.toLowerCase());
		if (names.includes(name.toLowerCase())) {
			const base = name.slice(0, 13);
			let k = 2;
			while (names.includes(`${base} ${k}`.toLowerCase())) k++;
			name = `${base} ${k}`;
		}
		Object.assign(c, {
			room: o,
			id,
			name,
			look: look(q.look)
		});
		if (!o.in.size) o.head = id;
		this.say(c, {
			t: "in",
			id,
			name,
			room: {
				id: o.id,
				name: o.name,
				max: o.max,
				head: o.head
			},
			others: [...o.in].map((p) => this.face(p)),
			sky: o.sky,
			race: o.race && o.race.at > now() ? o.race : null,
			now: now()
		});
		o.in.add(c);
		this.tell(o, {
			t: "come",
			...this.face(c)
		}, c);
	}
	leave(c) {
		const o = c.room;
		if (!o) return;
		c.room = null;
		c.dare = null;
		o.in.delete(c);
		if (!o.in.size) {
			this.rooms.delete(o.id);
			this.log("closed", o.name);
			return;
		}
		if (o.head === c.id) o.head = Math.min(...[...o.in].map((p) => p.id));
		const p = o.race?.in.find((q) => q.id === c.id);
		if (p && p.ms === null) p.ms = -1;
		this.tell(o, {
			t: "go",
			id: c.id,
			head: o.head
		});
		if (p) this.tell(o, {
			t: "race",
			race: o.race
		});
	}
	/** every five seconds: who has said nothing for long is gone; everybody may speak again */
	beat() {
		const t = now();
		for (const c of [...this.all]) {
			c.left = 700;
			if (t - c.seen > 4e4) {
				c.drop(1001);
				c.socket.destroy();
			} else if (t - c.seen > 12e3) this.frame(c, 9, Buffer.alloc(0));
		}
		for (const [k, w] of this.wrong) if (t - w.at > 6e5) this.wrong.delete(k);
	}
	close() {
		clearInterval(this.clock);
		for (const c of [...this.all]) c.drop(1001);
	}
};
/** opens the rooms on a port; gives back { rooms, server, port } */
function open({ port, host = "0.0.0.0", log, proxy } = {}) {
	const rooms = new Rooms({
		log,
		proxy
	}), server = createServer((req, res) => {
		const t = JSON.stringify({
			game: "coastal-run",
			v: 1,
			rooms: rooms.rooms.size,
			players: rooms.all.size
		});
		res.writeHead(200, {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
			"Content-Length": Buffer.byteLength(t)
		});
		res.end(t);
	});
	server.on("upgrade", (q, s, h) => {
		s.on("error", () => s.destroy());
		rooms.accept(q, s, h);
	});
	return new Promise((ok, bad) => {
		server.once("error", bad);
		server.listen({
			port,
			host
		}, () => {
			server.off("error", bad);
			server.on("error", () => {});
			ok({
				rooms,
				server,
				port: server.address().port,
				close: () => {
					rooms.close();
					server.close();
					server.closeAllConnections?.();
				}
			});
		});
	});
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop()) && /rooms\.mjs$/.test(process.argv[1])) {
	const r = await open({
		port: +(process.env.PORT || 47820),
		proxy: !!process.env.PORT,
		log: (...a) => console.log((/* @__PURE__ */ new Date()).toISOString().slice(11, 19), ...a)
	});
	console.log(`Coastal Run rooms: port ${r.port}`);
}
// ../../../../../../Claude-Data/claude_pzs8sxrjxfjjc/scratch-workspaces/387dc4c7-52c4-4c1f-ad40-1f7d528efb63/66ea3669-3578-472f-87cc-f95794af9e6f/scratch-2026-12-24-0512b4/server/online.mjs
const stamp = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " "), r = await open({
	port: +(process.env.PORT || 1e4),
	proxy: true,
	log: (what) => console.log(stamp(), what)
});
console.log(`${stamp()} Coastal Run rooms: port ${r.port}`);
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => {
	r.close();
	setTimeout(() => process.exit(0), 300);
});
process.on("uncaughtException", (e) => console.error(stamp(), "error", e.message));
process.on("unhandledRejection", (e) => console.error(stamp(), "error", e?.message));
export {};
