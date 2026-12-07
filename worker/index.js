// Idrisian Bros — Cloudflare Worker backend.
// Replaces the local Express server for production: owner login and measurement profiles in KV,
// orders and appointments in D1, plus emails via Resend (HTTPS).
//
// Bindings / secrets:  ATELIER (KV)  ·  ATELIER_DB (D1)  ·  RESEND_API_KEY  ·  ORDER_TO  ·  OWNER_PASSCODE (recommended)
// Optional: MAIL_FROM
// AI assistant: GEMINI_API_KEY (secret)  ·  optional GEMINI_MODEL

import { handleAssistant } from "./assistant.js";

const RESEND_URL = "https://api.resend.com/emails";
const enc = new TextEncoder();
const dec = new TextDecoder();
const FALLBACK_OWNER = "khansamuel678@gmail.com";
const CENTRE_ADDRESS = "Idrisian Bros, Krishna Complex, Dandaiya Bazaar, Lucknow, 226024";
const LUCKNOW_SHOP_COORDS = { lat: 26.8467, lng: 80.9462 };

// ----------------------------------------------------------- basics ----
const json = (data, status = 200) => Response.json(data, { status });
const fail = (error, status) => json({ error }, status);

const toB64 = (bytes) => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
const b64url = (bytes) => toB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256Hex = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const timingEq = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
const hmac = async (secret, data) => {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
};
const PBKDF2_ITER = 60000;
const pbkdf2 = async (password, saltHex, iter) => {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256));
};
const hashPassword = async (password) => {
  const salt = randomHex(16);
  return `pbkdf2$${PBKDF2_ITER}$${salt}$${await pbkdf2(password, salt, PBKDF2_ITER)}`;
};
const verifyHash = async (password, stored) => {
  const [kind, iter, salt, want] = String(stored || "").split("$");
  if (kind !== "pbkdf2" || !iter || !salt || !want) return false;
  return timingEq(await pbkdf2(password, salt, Number(iter)), want);
};

const ownerEmail = (env) => String(env.ORDER_TO || FALLBACK_OWNER).trim().toLowerCase();
const envPasscode = (env) => String(env.OWNER_PASSCODE || "").trim();

// ------------------------------------------------------------ storage ----
const needKv = (env) => (env.ATELIER ? null : fail("Storage is not set up yet (KV binding ATELIER is missing).", 500));
const kvGet = async (env, key, fallback) => {
  const raw = await env.ATELIER.get(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
};
const kvPut = (env, key, value, opts) => env.ATELIER.put(key, JSON.stringify(value), opts);
const D1_TABLES = { appointments: "appointments", orders: "orders" };
const d1Has = (env) => Boolean(env.ATELIER_DB);
const hasStorage = (env) => Boolean(env.ATELIER || env.ATELIER_DB);
const legacyImportKey = "kv-orders-appointments-v1";
const mediaKey = (kind, id, itemId = "item") => `d1-media:${kind}:${id}:${itemId}`;

const d1StatementFor = (env, kind, record) => {
  const createdAt = String(record.createdAt || "");
  const updatedAt = `${Date.now().toString().padStart(13, "0")}-${randomHex(4)}`;
  return env.ATELIER_DB.prepare(
    `INSERT INTO ${D1_TABLES[kind]} (id, created_at, updated_at, status, reference, client_name, phone, payload)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET created_at=excluded.created_at, updated_at=excluded.updated_at,
       status=excluded.status, reference=excluded.reference, client_name=excluded.client_name,
       phone=excluded.phone, payload=excluded.payload`
  ).bind(
    String(record.id), createdAt, updatedAt, String(record.status || ""),
    String(record.orderNumber || record.bookingRef || ""), String(record.clientName || ""),
    String(record.phone || ""), JSON.stringify(record),
  );
};

const splitOrderMedia = (record) => {
  if (!Array.isArray(record.items)) return { record, media: null };
  const copy = structuredClone(record);
  const assets = {};
  copy.items.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const sketchDataUrl = item.sketchDataUrl;
    const referencePhotoDataUrl = item.referencePhotoDataUrl;
    if (sketchDataUrl || referencePhotoDataUrl) {
      assets[item.id || String(index)] = { sketchDataUrl, referencePhotoDataUrl };
      delete item.sketchDataUrl;
      delete item.referencePhotoDataUrl;
    }
  });
  return { record: copy, media: Object.keys(assets).length ? assets : null };
};

const hydrateOrderMedia = async (env, order) => {
  if (!env.ATELIER || !Array.isArray(order.items)) return order;
  return {
    ...order,
    items: await Promise.all(order.items.map(async (item, index) => {
      const assets = await kvGet(env, mediaKey("orders", order.id, item.id || String(index)), null);
      return { ...item, ...(assets || {}) };
    })),
  };
};

const saveOrderMedia = async (env, id, media) => {
  if (!env.ATELIER || !media) return;
  await Promise.all(Object.entries(media).map(([itemId, assets]) =>
    kvPut(env, mediaKey("orders", id, itemId), assets)
  ));
};

const ensureD1Seeded = async (env) => {
  if (!env.ATELIER_DB) return;
  const marker = await env.ATELIER_DB.prepare("SELECT value FROM atelier_meta WHERE key = ?")
    .bind(legacyImportKey).first();
  if (marker) return;

  const legacy = env.ATELIER
    ? await Promise.all([kvGet(env, "appointments", []), kvGet(env, "orders", [])])
    : [[], []];
  for (const [kind, records] of [["appointments", legacy[0]], ["orders", legacy[1]]]) {
    const statements = [];
    for (const record of records) {
      if (!record?.id) continue;
      const prepared = kind === "orders" ? splitOrderMedia(record) : { record, media: null };
      if (kind === "orders") await saveOrderMedia(env, record.id, prepared.media);
      statements.push(d1StatementFor(env, kind, prepared.record));
    }
    for (let offset = 0; offset < statements.length; offset += 100) {
      await env.ATELIER_DB.batch(statements.slice(offset, offset + 100));
    }
  }
  await env.ATELIER_DB.prepare("INSERT OR IGNORE INTO atelier_meta (key, value) VALUES (?, ?)")
    .bind(legacyImportKey, new Date().toISOString()).run();
};

const readCollection = async (env, kind) => {
  if (!D1_TABLES[kind] || !env.ATELIER_DB) return kvGet(env, kind, []);
  await ensureD1Seeded(env);
  const result = await env.ATELIER_DB.prepare(
    `SELECT payload FROM ${D1_TABLES[kind]} ORDER BY created_at DESC, id DESC`
  ).all();
  const records = (result.results || []).map((row) => {
    try { return JSON.parse(row.payload); } catch { return null; }
  }).filter(Boolean);
  return kind === "orders" ? Promise.all(records.map((order) => hydrateOrderMedia(env, order))) : records;
};

const readStoreRevision = async (env) => {
  if (env.ATELIER_DB) {
    await ensureD1Seeded(env);
    const result = await env.ATELIER_DB.prepare(
      "SELECT COUNT(*) AS count, MAX(updated_at) AS latest FROM orders UNION ALL SELECT COUNT(*) AS count, MAX(updated_at) AS latest FROM appointments"
    ).all();
    return (result.results || []).map((row) => `${row.count}:${row.latest || ""}`).join("|");
  }
  const [orders, appointments] = await Promise.all([
    kvGet(env, "orders", []), kvGet(env, "appointments", []),
  ]);
  const latestOf = (records) => records.reduce((latest, record) => {
    const value = record.updatedAt || record.createdAt || "";
    return value > latest ? value : latest;
  }, "");
  return `${orders.length}:${latestOf(orders)}|${appointments.length}:${latestOf(appointments)}`;
};

const saveRecord = async (env, kind, record) => {
  if (env.ATELIER_DB && D1_TABLES[kind]) {
    await ensureD1Seeded(env);
    const prepared = kind === "orders" ? splitOrderMedia(record) : { record, media: null };
    if (kind === "orders") await saveOrderMedia(env, record.id, prepared.media);
    await d1StatementFor(env, kind, prepared.record).run();
    return;
  }
  if (!env.ATELIER || !record?.id) return;
  const list = await kvGet(env, kind, []);
  const index = list.findIndex((item) => item.id === record.id);
  if (index >= 0) list[index] = record; else list.unshift(record);
  await kvPut(env, kind, list);
};

const deleteRecord = async (env, kind, id) => {
  if (env.ATELIER_DB && D1_TABLES[kind]) {
    await ensureD1Seeded(env);
    const existing = kind === "orders"
      ? await env.ATELIER_DB.prepare(`SELECT payload FROM ${D1_TABLES[kind]} WHERE id = ?`).bind(id).first()
      : null;
    await env.ATELIER_DB.prepare(`DELETE FROM ${D1_TABLES[kind]} WHERE id = ?`).bind(id).run();
    if (env.ATELIER && kind === "orders" && existing?.payload) {
      const order = JSON.parse(existing.payload);
      await Promise.all((order.items || []).map((item, index) =>
        env.ATELIER.delete(mediaKey(kind, id, item.id || String(index)))
      ));
    }
    return;
  }
  if (!env.ATELIER) return;
  const list = await kvGet(env, kind, []);
  await kvPut(env, kind, list.filter((record) => record.id !== id));
};

const readStore = async (env) => {
  const [profiles, appointments, orders, revision] = await Promise.all([
    kvGet(env, "profiles", []), readCollection(env, "appointments"),
    readCollection(env, "orders"), readStoreRevision(env),
  ]);
  return { profiles, appointments, orders, revision };
};

// --------------------------------------------------------------- auth ----
const readAuth = async (env) => {
  let rec = await kvGet(env, "auth", null);
  if (!rec || !rec.secret) {
    rec = { ...(rec || {}), tokenEpoch: rec?.tokenEpoch || 1, secret: randomHex(32) };
    await kvPut(env, "auth", rec);
  }
  return rec;
};

const issueToken = async (env, rec) => {
  const payload = b64url(enc.encode(JSON.stringify({ sub: ownerEmail(env), epoch: rec.tokenEpoch, exp: Date.now() + 12 * 3600 * 1000 })));
  return `${payload}.${await hmac(rec.secret, payload)}`;
};

const isOwner = async (env, request) => {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ") || !env.ATELIER) return false;
  const token = header.slice(7).trim();
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const rec = await readAuth(env);
  if (!timingEq(sig, await hmac(rec.secret, payload))) return false;
  try {
    const p = JSON.parse(dec.decode(fromB64url(payload)));
    return p.sub === ownerEmail(env) && p.epoch === rec.tokenEpoch && typeof p.exp === "number" && p.exp > Date.now();
  } catch {
    return false;
  }
};

const authStatus = (env, rec, authenticated) => {
  const usingEnvPasscode = Boolean(envPasscode(env));
  return {
    ownerEmail: ownerEmail(env),
    authenticated,
    needsSetup: !usingEnvPasscode && !rec.passwordHash,
    usingEnvPasscode,
    lastLoginAt: authenticated ? rec.lastLoginAt : undefined,
    updatedAt: authenticated ? rec.updatedAt : undefined,
  };
};

const verifyOwnerPassword = async (env, password, rec) => {
  const envPass = envPasscode(env);
  if (envPass) return timingEq(await sha256Hex(password), await sha256Hex(envPass));
  return rec.passwordHash ? verifyHash(password, rec.passwordHash) : false;
};

// Simple brute-force guard: 8 failed logins per 15 minutes.
const loginBlocked = async (env) => Number((await env.ATELIER.get("loginfail")) || 0) >= 8;
const noteLoginFail = async (env) => {
  const n = Number((await env.ATELIER.get("loginfail")) || 0) + 1;
  await env.ATELIER.put("loginfail", String(n), { expirationTtl: 900 });
};

// -------------------------------------------------------------- email ----
const validEmail = (v) => typeof v === "string" && /^\S+@\S+\.\S+$/.test(v.trim());

async function sendMail(env, { subject, html, text, replyTo, attachments }) {
  const recipient = env.ORDER_TO || "";
  if (!env.RESEND_API_KEY || !recipient) {
    return { sent: false, recipient, note: "Saved. Automatic email is not configured (RESEND_API_KEY / ORDER_TO)." };
  }
  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.MAIL_FROM || "Idrisian Bros <onboarding@resend.dev>",
        to: [recipient],
        ...(validEmail(replyTo) ? { reply_to: replyTo.trim() } : {}),
        subject,
        ...(html ? { html } : {}),
        text,
        ...(attachments?.length ? { attachments } : {}),
      }),
    });
    if (!res.ok) {
      console.error("Resend error", res.status, await res.text());
      return { sent: false, recipient, note: `Saved. Email service rejected the message (${res.status}).` };
    }
    return { sent: true, recipient, note: `Email delivered to ${recipient}.` };
  } catch (err) {
    console.error(err);
    return { sent: false, recipient, note: "Saved. Email could not be sent right now." };
  }
}

const dataUriToBase64 = (dataUri) => {
  const comma = dataUri.indexOf(",");
  const meta = dataUri.slice(0, comma);
  const data = dataUri.slice(comma + 1);
  if (/;base64/i.test(meta)) return data;
  return toB64(enc.encode(decodeURIComponent(data)));
};

const simpleEmail = (title, rows) => {
  const clean = rows.filter(([, v]) => !isEmpty(v));
  return {
    html: `<div style="max-width:720px;margin:auto"><h2 style="font:700 20px Arial,sans-serif;color:#1c2b2a">${esc(title)}</h2>${tableHtml("Details", clean)}</div>`,
    text: `${title}\n\n` + clean.map(([k, v]) => `${k}: ${v && v.__html ? "(see link in HTML version)" : v}`).join("\n"),
  };
};

// -------------------------------------------------------- sanitizers ----
const normalizeGender = (g) => (g === "women" ? "women" : g === "kids" ? "kids" : "men");
const genderLabel = (g) => (g === "women" ? "Womenswear" : g === "kids" ? "Kidswear" : "Menswear");

const sanitizeCoords = (raw) => {
  if (!raw || typeof raw !== "object") return undefined;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
};

const sanitizeImage = (raw) => {
  if (typeof raw !== "string") return undefined;
  const v = raw.trim();
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 2_600_000) return undefined;
  return v;
};

const cleanStr = (v, max = 2000) => String(v ?? "").trim().slice(0, max);
const mapUrl = (c) => (c ? `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}` : "");

const ORDER_STATUSES = ["Confirmed", "In-House Measurement Scheduled", "Centre Measurement Logged", "Cutting & Stitching", "Final Fitting", "Ready", "Delivered"];
const APPT_STATUSES = ["Scheduled", "Measured", "Completed", "Cancelled"];

// ---------- Email formatting (HTML tables, filled fields only) ----------
const esc = (v) =>
  String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// "styleSelections" -> "Style Selections"
const label = (k) =>
  String(k)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const isEmpty = (v) =>
  v === undefined || v === null || v === "" || v === false ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0);

// Internal fields that mean nothing to the tailor reading the email.
const HIDDEN = new Set([
  "id", "kind", "garmentId", "fabricId", "measurementProfileId", "swatchHex",
  "sketchDataUrl", "referencePhotoDataUrl", "locationCoords", "orderNumber",
  "status", "recipientEmail", "emailDelivery", "mode",
]);

const mapLink = (c) =>
  c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng))
    ? `https://www.google.com/maps?q=${Number(c.lat)},${Number(c.lng)}`
    : null;

// Flatten an object into [label, value] rows, skipping anything not filled in.
const toRows = (obj, prefix = "") => {
  const rows = [];
  for (const [k, v] of Object.entries(obj || {})) {
    if (HIDDEN.has(k) || isEmpty(v)) continue;
    const name = prefix ? `${prefix} › ${label(k)}` : label(k);
    if (Array.isArray(v)) {
      for (const el of v) {
        if (el && typeof el === "object" && "category" in el && "value" in el) {
          if (!isEmpty(el.value)) rows.push([`${name} › ${el.category}`, el.value]);
        } else if (!isEmpty(el)) rows.push([name, typeof el === "object" ? JSON.stringify(el) : el]);
      }
    } else if (typeof v === "object") {
      rows.push(...toRows(v, name));
    } else {
      rows.push([name, v]);
    }
  }
  return rows;
};

const tableHtml = (title, rows) =>
  rows.length
    ? `<h3 style="margin:22px 0 8px;font:600 16px Arial,sans-serif;color:#1c2b2a">${esc(title)}</h3>` +
      `<table style="border-collapse:collapse;width:100%;font:14px Arial,sans-serif">` +
      rows
        .map(
          ([k, v], i) =>
            `<tr style="background:${i % 2 ? "#f7f5f1" : "#ffffff"}">` +
            `<td style="border:1px solid #ddd;padding:8px 10px;width:34%;font-weight:600;vertical-align:top">${esc(k)}</td>` +
            `<td style="border:1px solid #ddd;padding:8px 10px;vertical-align:top">${v && v.__html ? v.__html : esc(v)}</td></tr>`,
        )
        .join("") +
      `</table>`
    : "";

const buildEmail = (order, imageNames) => {
  const { items = [], ...rest } = order;
  const topRows = toRows({ ...rest, locationCoords: undefined });
  const link = mapLink(order.locationCoords);
  if (link) {
    const where = order.address || "Pinned location";
    topRows.push(["Client Location", { __html: `${esc(where)}<br><a href="${esc(link)}">Open in Google Maps</a>` }]);
  }

  let html = `<div style="max-width:720px;margin:auto"><h2 style="font:700 20px Arial,sans-serif;color:#1c2b2a">New tailoring request ${esc(order.orderNumber || order.id)}</h2>`;
  html += tableHtml("Customer & Order Details", [["Order Number", order.orderNumber || order.id], ["Service Mode", order.mode === "offline-centre" ? "Offline · Atelier Centre" : "Online · Home Measure / Delivery"], ...topRows]);

  let text = `New tailoring request ${order.orderNumber || order.id}\n\n` + topRows.map(([k, v]) => `${k}: ${v && v.__html ? link : v}`).join("\n");

  items.forEach((item, i) => {
    const rows = toRows(item);
    const itemLink = mapLink(item.locationCoords);
    if (itemLink) {
      const where = item.visitAddress || "Pinned location";
      rows.push(["Client Location", { __html: `${esc(where)}<br><a href="${esc(itemLink)}">Open in Google Maps</a>` }]);
    }
    if (item.sketchDataUrl) rows.push(["Sketch", "See attached image"]);
    if (item.referencePhotoDataUrl) rows.push(["Reference Photo", "See attached image"]);
    const title = `Item ${i + 1}: ${item.garmentName || item.fabricName || "Request"}`;
    html += tableHtml(title, rows);
    text += `\n\n${title}\n` + rows.map(([k, v]) => `${k}: ${v && v.__html ? itemLink : v}`).join("\n");
  });

  if (imageNames.length) {
    html += `<p style="font:13px Arial,sans-serif;color:#555;margin-top:18px">Attachments: ${esc(imageNames.join(", "))}</p>`;
    text += `\n\nAttachments: ${imageNames.join(", ")}`;
  }
  return { html: html + "</div>", text };
};


// ============================================================ routes ====
async function readBody(request) {
  return (await request.json().catch(() => null)) || {};
}

// ---- auth ----
async function authRoutes(path, request, env) {
  const body = request.method === "POST" ? await readBody(request) : {};
  const owner = ownerEmail(env);
  const rec = await readAuth(env);
  const email = String(body.email || "").trim().toLowerCase();

  if (path === "/api/auth/status" && request.method === "GET") {
    return json(authStatus(env, rec, await isOwner(env, request)));
  }

  if (path === "/api/auth/setup" && request.method === "POST") {
    if (envPasscode(env) || rec.passwordHash) return fail("Owner credentials are already claimed. Please sign in with your password.", 403);
    const password = String(body.password || "");
    if (email !== owner) return fail(`Only the shop owner (${owner}) can claim this credential.`, 403);
    if (password.length < 8) return fail("Password must be at least 8 characters long.", 400);
    const now = new Date().toISOString();
    const next = { ...rec, passwordHash: await hashPassword(password), tokenEpoch: rec.tokenEpoch + 1, updatedAt: now, lastLoginAt: now };
    await kvPut(env, "auth", next);
    return json({ token: await issueToken(env, next), status: authStatus(env, next, true) }, 201);
  }

  if (path === "/api/auth/login" && request.method === "POST") {
    if (email !== owner) return fail(`Access is restricted to owner email ${owner}.`, 401);
    if (!envPasscode(env) && !rec.passwordHash) return fail("Owner password has not been set up yet. Complete first-run setup first.", 400);
    if (await loginBlocked(env)) return fail("Too many failed attempts. Please wait 15 minutes and try again.", 429);
    if (!(await verifyOwnerPassword(env, String(body.password || ""), rec))) {
      await noteLoginFail(env);
      return fail("Invalid owner password or passcode.", 401);
    }
    const next = { ...rec, lastLoginAt: new Date().toISOString() };
    await kvPut(env, "auth", next);
    return json({ token: await issueToken(env, next), status: authStatus(env, next, true) });
  }

  if (path === "/api/auth/request-reset" && request.method === "POST") {
    if (email !== owner) return fail(`Password reset is restricted to ${owner}.`, 403);
    if (envPasscode(env)) {
      return json({ ok: true, emailed: false, message: "The OWNER_PASSCODE secret is active. Change it with `wrangler secret put OWNER_PASSCODE` to set a new passcode." });
    }
    if (!rec.passwordHash) {
      return json({ ok: true, emailed: false, message: "No owner password has been created yet! Use the setup form to choose your first password." });
    }
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const delivery = await sendMail(env, {
      subject: "Idrisian Bros — Owner Password Reset Code",
      text: `Hello ${owner},\n\nYour 6-digit password reset code is: ${code}\nThis code expires in 15 minutes.\n\nIf you did not request this, please ignore this email.`,
    });
    if (!delivery.sent) {
      return json({ ok: true, emailed: false, message: "The reset email could not be sent. Set a new passcode with `wrangler secret put OWNER_PASSCODE` instead." });
    }
    await kvPut(env, "otp", { codeHash: await sha256Hex(code), expiresAt: Date.now() + 15 * 60 * 1000, attempts: 0 }, { expirationTtl: 900 });
    return json({ ok: true, emailed: true, message: `A 6-digit reset code was sent to ${owner}.` });
  }

  if (path === "/api/auth/confirm-reset" && request.method === "POST") {
    if (email !== owner) return fail(`Restricted to ${owner}.`, 403);
    const otp = await kvGet(env, "otp", null);
    if (!otp || Date.now() > otp.expiresAt) return fail("Reset code expired or not requested. Please request a new code.", 400);
    if (otp.attempts >= 5) {
      await env.ATELIER.delete("otp");
      return fail("Too many invalid attempts. Please request a new reset code.", 429);
    }
    if (!timingEq(await sha256Hex(String(body.code || "").trim()), otp.codeHash)) {
      await kvPut(env, "otp", { ...otp, attempts: otp.attempts + 1 }, { expirationTtl: 900 });
      return fail("Incorrect reset code.", 401);
    }
    const newPassword = String(body.newPassword || "");
    if (newPassword.length < 8) return fail("New password must be at least 8 characters long.", 400);
    await env.ATELIER.delete("otp");
    const next = { ...rec, passwordHash: await hashPassword(newPassword), tokenEpoch: rec.tokenEpoch + 1, updatedAt: new Date().toISOString() };
    await kvPut(env, "auth", next);
    return json({ ok: true, token: await issueToken(env, next), status: authStatus(env, next, true) });
  }

  // Owner-only below
  if (!(await isOwner(env, request))) return fail(`Owner access only (${owner}). Please unlock the Credential Manager first.`, 401);

  if (path === "/api/auth/change-password" && request.method === "POST") {
    if (envPasscode(env)) return fail("The passcode is managed by the OWNER_PASSCODE secret. Update it with `wrangler secret put OWNER_PASSCODE`.", 400);
    if (!(await verifyOwnerPassword(env, String(body.currentPassword || ""), rec))) return fail("Current password is incorrect.", 401);
    const newPassword = String(body.newPassword || "");
    if (newPassword.length < 8) return fail("New password must be at least 8 characters long.", 400);
    const next = { ...rec, passwordHash: await hashPassword(newPassword), tokenEpoch: rec.tokenEpoch + 1, updatedAt: new Date().toISOString() };
    await kvPut(env, "auth", next);
    return json({ token: await issueToken(env, next), status: authStatus(env, next, true) });
  }

  if (path === "/api/auth/revoke-sessions" && request.method === "POST") {
    await kvPut(env, "auth", { ...rec, tokenEpoch: rec.tokenEpoch + 1 });
    return json({ ok: true });
  }

  return fail("Not found", 404);
}

// ---- orders ----
async function createOrder(request, env) {
  const body = await readBody(request);
  if (!body.clientName || !body.phone || !Array.isArray(body.items) || !body.items.length) {
    return fail("Client details and at least one item are required.", 400);
  }
  const mode = body.mode === "offline-centre" ? "offline-centre" : "online-home";
  const items = body.items.map((item) => {
    if (!item || item.kind !== "tailoring") return item;
    return {
      ...item,
      gender: normalizeGender(item.gender),
      sketchDataUrl: sanitizeImage(item.sketchDataUrl),
      referencePhotoDataUrl: sanitizeImage(item.referencePhotoDataUrl),
      locationCoords: sanitizeCoords(item.locationCoords),
    };
  });
  const tailoring = items.filter((i) => i?.kind === "tailoring");
  let status = "Confirmed";
  if (tailoring.some((i) => i.measurementMethod === "online-in-house")) status = "In-House Measurement Scheduled";
  else if (tailoring.some((i) => i.measurementMethod === "offline-centre")) status = "Centre Measurement Logged";
  else if (tailoring.length) status = "Cutting & Stitching";

  const order = {
    id: `ord-${Date.now()}`,
    orderNumber: `SB-26-${Math.floor(1000 + Math.random() * 9000)}`,
    mode,
    clientName: cleanStr(body.clientName, 200),
    phone: cleanStr(body.phone, 50),
    email: cleanStr(body.email, 200),
    address: cleanStr(body.address, 1000),
    locationCoords: mode === "online-home" ? sanitizeCoords(body.locationCoords) : undefined,
    centreBranch: body.centreBranch ? cleanStr(body.centreBranch, 500) : undefined,
    paymentMethod: body.paymentMethod === "Confirm at Centre" || body.paymentMethod === "Cash on Delivery" ? body.paymentMethod : "Confirm on Call / Email",
    items,
    subtotal: Number(body.subtotal || 0),
    fittingFee: Number(body.fittingFee || 0),
    total: Number(body.total || 0),
    status,
    recipientEmail: env.ORDER_TO,
    createdAt: new Date().toISOString(),
  };

  // Email: sketches/photos as attachments, details as a table.
  const attachments = [];
  const addImage = (value, base) => {
    if (typeof value !== "string" || !value.startsWith("data:image/")) return;
    const type = value.slice(11).split(/[;,+]/)[0].replace("jpeg", "jpg");
    attachments.push({ filename: `${base}.${type}`, content: dataUriToBase64(value) });
  };
  order.items.forEach((item, i) => {
    addImage(item?.sketchDataUrl, `${order.orderNumber}-sketch-${i + 1}`);
    addImage(item?.referencePhotoDataUrl, `${order.orderNumber}-photo-${i + 1}`);
  });
  const { html, text } = buildEmail(order, attachments.map((a) => a.filename));
  order.emailDelivery = await sendMail(env, {
    subject: `New Request ${order.orderNumber} — ${order.clientName} (${mode === "online-home" ? "Online Home" : "Centre Visit"})`,
    html, text, replyTo: order.email, attachments,
  });

  // Save to the ledger (the request still succeeds if storage is not set up).
  if (hasStorage(env)) {
    await saveRecord(env, "orders", order);
    for (const item of order.items) {
      if (item?.kind === "tailoring" && item.measurementMethod === "online-in-house" && item.visitDate) {
        const styles = [...Object.values(item.styleSelections || {}), ...(item.customStyleDetails || []).map((d) => `${d.category}: ${d.value}`)].join(", ");
        await saveRecord(env, "appointments", {
          id: `appt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          bookingRef: `HM-${Math.floor(1000 + Math.random() * 9000)}`,
          mode: "online-home",
          clientName: order.clientName, phone: order.phone, email: order.email,
          address: item.visitAddress || order.address,
          locationCoords: item.locationCoords || order.locationCoords,
          preferredDate: item.visitDate,
          timeSlot: item.visitSlot || "12:00 PM – 01:30 PM",
          gender: item.gender,
          tailorPreference: item.tailorPreference || (item.gender === "women" ? "female-specialist" : item.gender === "kids" ? "any" : "master-cutter"),
          garmentsInterested: [item.garmentName],
          notes: `Linked to Request ${order.orderNumber} (${item.fabricName}). Styles: ${styles}`,
          status: "Scheduled",
          recipientEmail: env.ORDER_TO,
          emailDelivery: order.emailDelivery,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }
  return json({ order }, 201);
}

// ---- appointments ----
async function createAppointment(request, env) {
  const body = await readBody(request);
  if (!body.clientName || !body.phone || !body.preferredDate || !body.timeSlot) {
    return fail("Client name, phone, date, and time slot are required.", 400);
  }
  const mode = body.mode === "offline-centre" ? "offline-centre" : "online-home";
  const coords = sanitizeCoords(body.locationCoords);
  const booking = {
    id: `appt-${Date.now()}`,
    bookingRef: `${mode === "online-home" ? "HM" : "CT"}-${Math.floor(1000 + Math.random() * 9000)}`,
    mode,
    clientName: cleanStr(body.clientName, 200),
    phone: cleanStr(body.phone, 50),
    email: cleanStr(body.email, 200),
    address: body.address ? cleanStr(body.address, 1000) : undefined,
    locationCoords: mode === "online-home" ? coords : coords || LUCKNOW_SHOP_COORDS,
    centreBranch: body.centreBranch ? cleanStr(body.centreBranch, 500) : undefined,
    preferredDate: cleanStr(body.preferredDate, 50),
    timeSlot: cleanStr(body.timeSlot, 50),
    gender: normalizeGender(body.gender),
    tailorPreference: body.tailorPreference === "female-specialist" || body.tailorPreference === "master-cutter" ? body.tailorPreference : "any",
    garmentsInterested: Array.isArray(body.garmentsInterested) ? body.garmentsInterested.map((g) => cleanStr(g, 200)) : [],
    notes: cleanStr(body.notes, 2000),
    status: "Scheduled",
    recipientEmail: env.ORDER_TO,
    createdAt: new Date().toISOString(),
  };
  booking.emailDelivery = await sendMail(env, { ...appointmentEmail(booking), replyTo: booking.email });
  if (hasStorage(env)) await saveRecord(env, "appointments", booking);
  return json({ appointment: booking }, 201);
}

function appointmentEmail(b) {
  const link = b.locationCoords ? { __html: `<a href="${esc(mapUrl(b.locationCoords))}">Open in Google Maps</a>` } : "";
  const { html, text } = simpleEmail(`Appointment ${b.bookingRef}`, [
    ["Mode", b.mode === "online-home" ? "Online · In-House Home Visit" : "Offline · Centre Visit"],
    ["Client", b.clientName],
    ["Phone", b.phone],
    ["Client Email", b.email],
    ["Location", b.mode === "online-home" ? b.address : b.centreBranch || CENTRE_ADDRESS],
    ["Map Pin", link],
    ["Date & Slot", `${b.preferredDate} · ${b.timeSlot}`],
    ["Wardrobe", `${genderLabel(b.gender)} (${b.tailorPreference})`],
    ["Garments", b.garmentsInterested.join(", ") || "General Fitting"],
    ["Notes", b.notes],
  ]);
  return { subject: `Appointment ${b.bookingRef} — ${b.clientName} (${b.preferredDate})`, html, text };
}

// ---- main router ----
async function api(path, request, env) {
  const method = request.method;

  if (path === "/api/health") return json({ ok: true, storage: hasStorage(env), database: d1Has(env) ? "d1" : env.ATELIER ? "kv" : "unavailable" });

  if (path === "/api/maps/reverse-geocode") {
    const input = method === "POST" ? await readBody(request) : Object.fromEntries(new URL(request.url).searchParams);
    const lat = Number(input.lat);
    const lng = Number(input.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return fail("Invalid location", 400);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=en&lat=${lat}&lon=${lng}`,
      { headers: { "User-Agent": "idrisian-bros-site/1.0" } },
    );
    if (!res.ok) return fail("Address lookup failed", 502);
    const data = await res.json();
    if (!data.display_name) return fail("No address found", 404);
    return json({ formattedAddress: data.display_name });
  }

  // Public: customers place orders / book appointments (works even before storage is set up).
  if (path === "/api/orders" && method === "POST") return createOrder(request, env);
  if (path === "/api/appointments" && method === "POST") return createAppointment(request, env);

  if (path.startsWith("/api/auth/")) {
    const missing = needKv(env);
    return missing || authRoutes(path, request, env);
  }

  if (path === "/api/assistant") {
    return handleAssistant(request, env, {
      json, fail, readBody, isOwner, sendMail, simpleEmail, kvGet, kvPut, readCollection, saveRecord, normalizeGender, genderLabel, cleanStr,
    });
  }

  // Everything below needs storage.
  const missing = needKv(env);
  if (missing) return missing;

  if (path === "/api/state" && method === "GET") {
    const store = await readStore(env);
    const authenticated = await isOwner(env, request);
    const counts = { profiles: store.profiles.length, appointments: store.appointments.length, orders: store.orders.length };
    return json(authenticated
      ? { authenticated: true, ...store, counts }
      : { authenticated: false, profiles: [], appointments: [], orders: [], counts });
  }

  if (path === "/api/state/revision" && method === "GET") {
    return json({ revision: await readStoreRevision(env) });
  }

  // Owner-only routes
  const ownerOnly = await isOwner(env, request);
  const denied = () => fail(`Owner access only (${ownerEmail(env)}). Please unlock the Credential Manager first.`, 401);

  if (path === "/api/db/export" && method === "GET") {
    if (!ownerOnly) return denied();
    return new Response(JSON.stringify(await readStore(env), null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="idrisian-bros-db.json"' },
    });
  }

  if (path === "/api/profiles" && method === "POST") {
    if (!ownerOnly) return denied();
    const body = await readBody(request);
    if (!body.clientName || !body.phone || !body.gender || !body.measurements) {
      return fail("Client name, phone, gender, and measurements are required.", 400);
    }
    const profile = {
      id: body.id || `prof-${Date.now()}`,
      clientName: cleanStr(body.clientName, 200),
      phone: cleanStr(body.phone, 50),
      gender: normalizeGender(body.gender),
      unit: body.unit === "cm" ? "cm" : "in",
      source: body.source === "in-house" || body.source === "centre" ? body.source : "self",
      fitPreference: body.fitPreference === "Slim" || body.fitPreference === "Relaxed Drape" ? body.fitPreference : "Tailored Classic",
      measurements: body.measurements,
      notes: cleanStr(body.notes, 2000),
      updatedAt: new Date().toISOString(),
    };
    const list = await kvGet(env, "profiles", []);
    const idx = list.findIndex((p) => p.id === profile.id);
    if (idx >= 0) list[idx] = profile; else list.unshift(profile);
    await kvPut(env, "profiles", list);
    return json({ profile }, 201);
  }

  const m = path.match(/^\/api\/(profiles|appointments|orders)\/([^/]+)(?:\/(status|resend-email))?$/);
  if (m) {
    if (!ownerOnly) return denied();
    const [, kind, rawId, action] = m;
    const id = decodeURIComponent(rawId);
    const key = kind;
    const list = kind === "profiles" ? await kvGet(env, key, []) : await readCollection(env, kind);
    const target = list.find((x) => x.id === id);
    const notFound = { profiles: "Measurement fit block not found.", appointments: "Appointment not found.", orders: "Order not found." }[kind];

    if (!action && method === "DELETE" && kind !== "orders") {
      if (!target) return fail(notFound, 404);
      if (kind === "profiles") await kvPut(env, key, list.filter((x) => x.id !== id));
      else await deleteRecord(env, kind, id);
      return json({ ok: true });
    }
    if (action === "status" && method === "PATCH" && kind !== "profiles") {
      const { status } = await readBody(request);
      if (!(kind === "orders" ? ORDER_STATUSES : APPT_STATUSES).includes(status)) {
        return fail(kind === "orders" ? "Invalid order status." : "Invalid appointment status.", 400);
      }
      if (!target) return fail(notFound, 404);
      target.status = status;
      if (kind === "profiles") await kvPut(env, key, list);
      else await saveRecord(env, kind, target);
      return json(kind === "orders" ? { order: target } : { appointment: target });
    }
    if (action === "resend-email" && method === "POST" && kind === "appointments") {
      if (!target) return fail(notFound, 404);
      target.emailDelivery = await sendMail(env, { ...appointmentEmail(target), replyTo: target.email });
      await saveRecord(env, kind, target);
      return json({ appointment: target });
    }
  }

  return fail("Not available yet", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(url.pathname, request, env);
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error(error);
      return fail(`Request failed, please try again (${error.code || error.name})`, 500);
    }
  },
};
