import {
  type Content,
  type FunctionDeclaration,
  GoogleGenAI,
  ThinkingLevel,
  Type,
} from '@google/genai';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  FABRIC_CATALOG,
  GARMENT_TEMPLATES,
  LUCKNOW_SHOP_COORDS,
  MEASUREMENT_FIELDS,
  STEP2_CLOTH_CATEGORIES,
  STYLE_VISUAL_GUIDES,
  TIME_SLOTS,
} from './src/data/catalog';
import type {
  AppointmentBooking,
  AssistantClientAction,
  AtelierStatePayload,
  AudienceGender,
  EmailDeliveryStatus,
  LanguageCode,
  LocationCoords,
  MeasurementProfile,
  OrderRecord,
  OrderStatus,
} from './src/types/atelier';

const PORT = 3000;
const ORDER_RECIPIENT_EMAIL = process.env.ORDER_NOTIFY_EMAIL || 'khansamuel678@gmail.com';
const OWNER_EMAIL = ORDER_RECIPIENT_EMAIL.trim().toLowerCase();
const STORE_PHONE = '91-8853584405';
const CENTRE_ADDRESS = 'Idrisian Bros, Krishna Complex, Dandaiya Bazaar, Lucknow, 226024';
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'idrisian-db.json');
const AUTH_FILE = path.join(DATA_DIR, 'idrisian-auth.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface OwnerAuthRecord {
  ownerEmail: string;
  passwordHash?: string;
  tokenEpoch: number;
  updatedAt?: string;
  lastLoginAt?: string;
}

function readAuthRecord(): OwnerAuthRecord {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(AUTH_FILE)) {
      const initial: OwnerAuthRecord = { ownerEmail: OWNER_EMAIL, tokenEpoch: 1 };
      fs.writeFileSync(AUTH_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<OwnerAuthRecord>;
    return {
      ownerEmail: OWNER_EMAIL,
      passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : undefined,
      tokenEpoch: typeof parsed.tokenEpoch === 'number' && parsed.tokenEpoch >= 1 ? parsed.tokenEpoch : 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
      lastLoginAt: typeof parsed.lastLoginAt === 'string' ? parsed.lastLoginAt : undefined,
    };
  } catch {
    return { ownerEmail: OWNER_EMAIL, tokenEpoch: 1 };
  }
}

function writeAuthRecord(next: OwnerAuthRecord): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(AUTH_FILE, JSON.stringify(next, null, 2), 'utf-8');
}

function hashOwnerPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyScryptHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function verifyEnvPasscode(candidate: string, configured: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

function verifyOwnerPassword(password: string, record: OwnerAuthRecord): boolean {
  const envPass = (process.env.OWNER_PASSCODE || '').trim();
  if (envPass) {
    return verifyEnvPasscode(password, envPass);
  }
  if (!record.passwordHash) return false;
  return verifyScryptHash(password, record.passwordHash);
}

function issueOwnerToken(epoch: number): string {
  const payload = {
    sub: OWNER_EMAIL,
    epoch,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyOwnerToken(authHeader?: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const encodedPayload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encodedPayload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8')) as {
      sub?: string;
      epoch?: number;
      exp?: number;
    };
    const record = readAuthRecord();
    if (payload.sub !== OWNER_EMAIL) return false;
    if (payload.epoch !== record.tokenEpoch) return false;
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

function buildAuthStatusPayload(authenticated: boolean) {
  const envPass = (process.env.OWNER_PASSCODE || '').trim();
  const record = readAuthRecord();
  const usingEnvPasscode = Boolean(envPass);
  const needsSetup = !usingEnvPasscode && !record.passwordHash;
  return {
    ownerEmail: OWNER_EMAIL,
    authenticated,
    needsSetup,
    usingEnvPasscode,
    lastLoginAt: authenticated ? record.lastLoginAt : undefined,
    updatedAt: authenticated ? record.updatedAt : undefined,
  };
}

function requireOwner(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  if (!verifyOwnerToken(req.headers.authorization)) {
    res.status(401).json({
      error: `Owner access only (${OWNER_EMAIL}). Please unlock the Credential Manager first.`,
    });
    return;
  }
  next();
}

function normalizeGender(raw: unknown): AudienceGender {
  if (raw === 'women') return 'women';
  if (raw === 'kids') return 'kids';
  return 'men';
}

function genderDisplayLabel(g: AudienceGender): string {
  if (g === 'women') return 'Womenswear';
  if (g === 'kids') return 'Kidswear';
  return 'Menswear';
}

function sanitizeCoords(raw: unknown): LocationCoords | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as { lat?: unknown; lng?: unknown };
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function sanitizeImageDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  // Allow compressed PNG / JPEG / WEBP data URLs up to ~2.5 MB
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return undefined;
  }
  if (trimmed.length > 2_600_000) return undefined;
  return trimmed;
}

function parseDataUrlAttachment(
  dataUrl: string,
  baseName: string
): { filename: string; content: Buffer; contentType: string } | null {
  const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/);
  if (!match) return null;
  const contentType = match[1];
  const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
  return {
    filename: `${baseName}.${ext}`,
    content: Buffer.from(match[3], 'base64'),
    contentType,
  };
}

function mapPinLink(coords?: LocationCoords): string {
  if (!coords) return '';
  return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
}

interface PendingResetOtp {
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

let activeResetOtp: PendingResetOtp | null = null;

async function sendStoreEmail(params: {
  subject: string;
  text: string;
  replyTo?: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType: string }>;
}): Promise<EmailDeliveryStatus> {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (!smtpUser || !smtpPass) {
    return {
      sent: false,
      recipient: ORDER_RECIPIENT_EMAIL,
      note: 'Saved in database. Set SMTP_USER and SMTP_PASS (Gmail App Password) in Secrets for automatic background email, or use Send via Email / WhatsApp below.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: `"Idrisian Bros" <${smtpUser}>`,
      to: ORDER_RECIPIENT_EMAIL,
      replyTo: params.replyTo || undefined,
      subject: params.subject,
      text: params.text,
      attachments: params.attachments,
    });

    return {
      sent: true,
      recipient: ORDER_RECIPIENT_EMAIL,
      note: `Email delivered to ${ORDER_RECIPIENT_EMAIL}.`,
    };
  } catch (err) {
    return {
      sent: false,
      recipient: ORDER_RECIPIENT_EMAIL,
      note: err instanceof Error ? `SMTP error: ${err.message}` : 'SMTP delivery failed.',
    };
  }
}

const SEED_STATE: AtelierStatePayload = {
  profiles: [
    {
      id: 'prof-aarav',
      clientName: 'Aarav Kulkarni',
      phone: '+91 98204 11290',
      gender: 'men',
      unit: 'in',
      source: 'centre',
      fitPreference: 'Tailored Classic',
      measurements: {
        neck: 15.75,
        chest: 41,
        waist: 34.5,
        hip: 40.5,
        shoulder: 18.25,
        sleeve: 25.25,
        jacketLength: 29.5,
        outseam: 41.5,
        inseam: 31,
        thigh: 24,
      },
      notes: 'Slightly sloped right shoulder (-0.25 in pad compensation). Prefers 1.75 in trouser turn-up.',
      updatedAt: '2026-11-22T10:30:00.000Z',
    },
    {
      id: 'prof-meera',
      clientName: 'Meera Nair',
      phone: '+91 98450 77312',
      gender: 'women',
      unit: 'in',
      source: 'in-house',
      fitPreference: 'Tailored Classic',
      measurements: {
        chest: 36,
        waist: 29,
        hip: 38.5,
        shoulder: 15,
        sleeve: 22.5,
        jacketLength: 25.5,
        outseam: 39.5,
        inseam: 29.5,
        armhole: 15.5,
        frontNeckDepth: 7,
        backNeckDepth: 8.5,
        apexToApex: 7.25,
      },
      notes: 'Measured at residence by female specialist. Princess seam allowance +0.5 in ease on blazer.',
      updatedAt: '2026-11-24T15:15:00.000Z',
    },
  ],
  appointments: [
    {
      id: 'appt-101',
      bookingRef: 'HM-2084',
      mode: 'online-home',
      clientName: 'Rhea Deshmukh',
      phone: '+91 98192 44018',
      email: 'rhea.deshmukh@example.com',
      address: 'Gomti Nagar Extension, Sector 4, Lucknow',
      preferredDate: '2026-11-30',
      timeSlot: '12:00 PM – 01:30 PM',
      gender: 'women',
      tailorPreference: 'female-specialist',
      garmentsInterested: ['Tailored Blazer & Pant Set', 'Designer Saree Blouse / Choli'],
      notes: 'Bring Loro Piana Ivory Wool & Emerald Mulberry Silk swatch books.',
      status: 'Scheduled',
      recipientEmail: ORDER_RECIPIENT_EMAIL,
      createdAt: '2026-11-27T09:00:00.000Z',
    },
    {
      id: 'appt-102',
      bookingRef: 'CT-1049',
      mode: 'offline-centre',
      clientName: 'Vikramaditya Sen',
      phone: '+91 98301 66210',
      email: 'vikram.sen@example.com',
      centreBranch: CENTRE_ADDRESS,
      preferredDate: '2026-11-29',
      timeSlot: '03:00 PM – 04:30 PM',
      gender: 'men',
      tailorPreference: 'master-cutter',
      garmentsInterested: ['Three-Piece Bespoke Suit', 'Bespoke Dress Shirt'],
      notes: 'Walk-in fabric inspection for ceremonial Barathea suit length.',
      status: 'Measured',
      recipientEmail: ORDER_RECIPIENT_EMAIL,
      createdAt: '2026-11-26T14:20:00.000Z',
    },
  ],
  orders: [
    {
      id: 'ord-501',
      orderNumber: 'SB-26-4091',
      mode: 'offline-centre',
      clientName: 'Aarav Kulkarni',
      phone: '+91 98204 11290',
      email: 'aarav.k@example.com',
      address: `${CENTRE_ADDRESS} (In-Centre Collection)`,
      centreBranch: CENTRE_ADDRESS,
      paymentMethod: 'Confirm at Centre',
      items: [
        {
          id: 'item-seed-1',
          kind: 'tailoring',
          garmentId: 'men-2pc-suit',
          garmentName: 'Two-Piece Bespoke Suit',
          gender: 'men',
          fabricSource: 'vault',
          fabricId: 'fab-vbc-navy',
          fabricName: 'Vitale Barberis Super 130s Midnight Worsted (SB-SUIT-01)',
          fabricMeters: 3.3,
          styleSelections: {
            lapel: 'Notch Lapel (8.5cm)',
            buttons: '2-Button Single-Breasted',
            trouser: 'Flat Front · Side Tabs',
            canvas: 'Full Floating Canvas',
          },
          customStyleDetails: [
            { category: 'Button Material', value: 'Horn Charcoal 4-Hole' },
            { category: 'Lining Color / Fabric', value: 'Deep Emerald Bemberg' },
          ],
          monogram: 'A.K.',
          measurementMethod: 'offline-centre',
          measurementProfileId: 'prof-aarav',
          measurementProfileName: 'Aarav Kulkarni',
          centreBranch: CENTRE_ADDRESS,
        },
      ],
      subtotal: 0,
      fittingFee: 0,
      total: 0,
      status: 'Cutting & Stitching',
      recipientEmail: ORDER_RECIPIENT_EMAIL,
      createdAt: '2026-11-23T11:45:00.000Z',
    },
    {
      id: 'ord-502',
      orderNumber: 'SB-26-4098',
      mode: 'online-home',
      clientName: 'Meera Nair',
      phone: '+91 98450 77312',
      email: 'meera.nair@example.com',
      address: 'Hazratganj, Butler Road, Lucknow 226001',
      paymentMethod: 'Confirm on Call / Email',
      items: [
        {
          id: 'item-seed-2',
          kind: 'tailoring',
          garmentId: 'women-coat-blazer',
          garmentName: 'Women’s Tailored Coat & Blazer',
          gender: 'women',
          fabricSource: 'vault',
          fabricId: 'fab-ivory-crepe-wool',
          fabricName: 'Loro Piana Ivory Double-Faced Wool & Silk (SB-WOM-01)',
          fabricMeters: 2.2,
          styleSelections: {
            blazerCut: 'Waist-Cinched Single Btn',
            lapel: 'Sleek Peak Lapel',
            lining: 'Pure Silk Satin',
          },
          measurementMethod: 'online-in-house',
          measurementProfileId: 'prof-meera',
          measurementProfileName: 'Meera Nair',
          tailorPreference: 'female-specialist',
        },
      ],
      subtotal: 0,
      fittingFee: 0,
      total: 0,
      status: 'In-House Measurement Scheduled',
      recipientEmail: ORDER_RECIPIENT_EMAIL,
      createdAt: '2026-11-25T16:10:00.000Z',
    },
  ],
};

function readStore(): AtelierStatePayload {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_STATE, null, 2), 'utf-8');
      return structuredClone(SEED_STATE);
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as AtelierStatePayload;
    return {
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : SEED_STATE.profiles,
      appointments: Array.isArray(parsed.appointments) ? parsed.appointments : SEED_STATE.appointments,
      orders: Array.isArray(parsed.orders) ? parsed.orders : SEED_STATE.orders,
    };
  } catch {
    return structuredClone(SEED_STATE);
  }
}

function writeStore(next: AtelierStatePayload): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Reverse geocoding proxy for interactive map pins (prevents browser CORS errors & protects server call)
  app.post('/api/maps/reverse-geocode', async (req, res) => {
    const body = req.body as { lat?: unknown; lng?: unknown };
    const coords = sanitizeCoords({ lat: body.lat, lng: body.lng });
    if (!coords) {
      res.status(400).json({ error: 'Valid lat and lng coordinates are required.' });
      return;
    }

    const mapsKey = (process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
    if (!mapsKey) {
      res.json({
        formattedAddress: `Pinned Location (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`,
      });
      return;
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${coords.lat},${coords.lng}&key=${encodeURIComponent(mapsKey)}`;
      const upstream = await fetch(url);
      if (upstream.status === 429) {
        res.status(429).json({ error: 'RESOURCE_EXHAUSTED' });
        return;
      }
      const data = (await upstream.json()) as {
        status?: string;
        results?: Array<{ formatted_address?: string }>;
      };
      if (data.status === 'OVER_QUERY_LIMIT') {
        res.status(429).json({ error: 'RESOURCE_EXHAUSTED' });
        return;
      }
      const formattedAddress =
        data.results?.[0]?.formatted_address ||
        `Pinned Location (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`;
      res.json({ formattedAddress, status: data.status });
    } catch {
      res.json({
        formattedAddress: `Pinned Location (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`,
      });
    }
  });

  // Owner Credential Manager routes (restricted to khansamuel678@gmail.com)
  app.get('/api/auth/status', (req, res) => {
    const authenticated = verifyOwnerToken(req.headers.authorization);
    res.json(buildAuthStatusPayload(authenticated));
  });

  app.post('/api/auth/setup', (req, res) => {
    const envPass = (process.env.OWNER_PASSCODE || '').trim();
    const record = readAuthRecord();
    if (envPass || record.passwordHash) {
      res.status(403).json({
        error: 'Owner credentials are already claimed. Please sign in with your password.',
      });
      return;
    }

    const body = req.body as { email?: string; password?: string };
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (email !== OWNER_EMAIL) {
      res.status(403).json({ error: `Only the shop owner (${OWNER_EMAIL}) can claim this credential.` });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const now = new Date().toISOString();
    const nextRecord: OwnerAuthRecord = {
      ownerEmail: OWNER_EMAIL,
      passwordHash: hashOwnerPassword(password),
      tokenEpoch: record.tokenEpoch + 1,
      updatedAt: now,
      lastLoginAt: now,
    };
    writeAuthRecord(nextRecord);
    const token = issueOwnerToken(nextRecord.tokenEpoch);
    res.status(201).json({
      token,
      status: buildAuthStatusPayload(true),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as { email?: string; password?: string };
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (email !== OWNER_EMAIL) {
      res.status(401).json({ error: `Access is restricted to owner email ${OWNER_EMAIL}.` });
      return;
    }

    const envPass = (process.env.OWNER_PASSCODE || '').trim();
    const record = readAuthRecord();
    if (!envPass && !record.passwordHash) {
      res.status(400).json({
        error: 'Owner password has not been set up yet. Complete first-run setup first.',
      });
      return;
    }

    if (!verifyOwnerPassword(password, record)) {
      res.status(401).json({ error: 'Invalid owner password or passcode.' });
      return;
    }

    record.lastLoginAt = new Date().toISOString();
    writeAuthRecord(record);
    const token = issueOwnerToken(record.tokenEpoch);
    res.json({
      token,
      status: buildAuthStatusPayload(true),
    });
  });

  app.post('/api/auth/change-password', requireOwner, (req, res) => {
    const envPass = (process.env.OWNER_PASSCODE || '').trim();
    if (envPass) {
      res.status(400).json({
        error: 'Passcode is currently managed by server OWNER_PASSCODE secret. Update it in Settings -> Secrets.',
      });
      return;
    }

    const body = req.body as { currentPassword?: string; newPassword?: string };
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    const record = readAuthRecord();

    if (!verifyOwnerPassword(currentPassword, record)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const now = new Date().toISOString();
    const nextRecord: OwnerAuthRecord = {
      ...record,
      passwordHash: hashOwnerPassword(newPassword),
      tokenEpoch: record.tokenEpoch + 1,
      updatedAt: now,
    };
    writeAuthRecord(nextRecord);
    const token = issueOwnerToken(nextRecord.tokenEpoch);
    res.json({
      token,
      status: buildAuthStatusPayload(true),
    });
  });

  app.post('/api/auth/revoke-sessions', requireOwner, (_req, res) => {
    const record = readAuthRecord();
    record.tokenEpoch += 1;
    writeAuthRecord(record);
    res.json({ ok: true });
  });

  app.post('/api/auth/request-reset', async (req, res) => {
    const body = req.body as { email?: string };
    const email = String(body.email || '').trim().toLowerCase();
    if (email !== OWNER_EMAIL) {
      res.status(403).json({ error: `Password reset is restricted to ${OWNER_EMAIL}.` });
      return;
    }

    const envPass = (process.env.OWNER_PASSCODE || '').trim();
    if (envPass) {
      res.json({
        ok: true,
        emailed: false,
        message: 'Server OWNER_PASSCODE secret is currently active. Update or remove OWNER_PASSCODE in Settings -> Secrets to change your passcode.',
      });
      return;
    }

    const record = readAuthRecord();
    if (!record.passwordHash) {
      res.json({
        ok: true,
        emailed: false,
        message: 'No owner password has been created or saved yet! Use the setup form to choose your first password directly.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');

    const delivery = await sendStoreEmail({
      subject: 'Idrisian Bros — Owner Password Reset Code',
      text: [
        `Hello ${OWNER_EMAIL},`,
        '',
        `Your 6-digit password reset verification code is: ${code}`,
        'This code expires in 15 minutes.',
        '',
        'If you did not request this reset, please ignore this email.',
      ].join('\n'),
    });

    if (!delivery.sent) {
      res.json({
        ok: true,
        emailed: false,
        message: `Automatic reset email requires SMTP_USER & SMTP_PASS in Secrets. Alternatively, add OWNER_PASSCODE in Settings -> Secrets to set a new passcode immediately.`,
      });
      return;
    }

    activeResetOtp = {
      codeHash,
      expiresAt: Date.now() + 15 * 60 * 1000,
      attempts: 0,
    };

    res.json({
      ok: true,
      emailed: true,
      message: `A 6-digit reset code was sent to ${OWNER_EMAIL}.`,
    });
  });

  app.post('/api/auth/confirm-reset', (req, res) => {
    const body = req.body as { email?: string; code?: string; newPassword?: string };
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();
    const newPassword = String(body.newPassword || '');

    if (email !== OWNER_EMAIL) {
      res.status(403).json({ error: `Restricted to ${OWNER_EMAIL}.` });
      return;
    }
    if (!activeResetOtp || Date.now() > activeResetOtp.expiresAt) {
      activeResetOtp = null;
      res.status(400).json({ error: 'Reset code expired or not requested. Please request a new code.' });
      return;
    }
    if (activeResetOtp.attempts >= 5) {
      activeResetOtp = null;
      res.status(429).json({ error: 'Too many invalid attempts. Please request a new reset code.' });
      return;
    }

    const candidateHash = crypto.createHash('sha256').update(code).digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(activeResetOtp.codeHash))) {
      activeResetOtp.attempts += 1;
      res.status(401).json({ error: 'Incorrect reset code.' });
      return;
    }

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    activeResetOtp = null;
    const record = readAuthRecord();
    const now = new Date().toISOString();
    const nextRecord: OwnerAuthRecord = {
      ...record,
      passwordHash: hashOwnerPassword(newPassword),
      tokenEpoch: record.tokenEpoch + 1,
      updatedAt: now,
    };
    writeAuthRecord(nextRecord);
    const token = issueOwnerToken(nextRecord.tokenEpoch);
    res.json({ ok: true, token, status: buildAuthStatusPayload(true) });
  });

  app.get('/api/state', (req, res) => {
    const store = readStore();
    const authenticated = verifyOwnerToken(req.headers.authorization);
    if (!authenticated) {
      res.json({
        authenticated: false,
        profiles: [],
        appointments: [],
        orders: [],
        counts: {
          profiles: store.profiles.length,
          appointments: store.appointments.length,
          orders: store.orders.length,
        },
      } satisfies AtelierStatePayload);
      return;
    }

    res.json({
      authenticated: true,
      profiles: store.profiles,
      appointments: store.appointments,
      orders: store.orders,
      counts: {
        profiles: store.profiles.length,
        appointments: store.appointments.length,
        orders: store.orders.length,
      },
    } satisfies AtelierStatePayload);
  });

  app.get('/api/db/export', requireOwner, (_req, res) => {
    const store = readStore();
    res.setHeader('Content-Disposition', 'attachment; filename="idrisian-bros-db.json"');
    res.json(store);
  });

  app.post('/api/profiles', requireOwner, (req, res) => {
    const body = req.body as Partial<MeasurementProfile>;
    if (!body.clientName || !body.phone || !body.gender || !body.measurements) {
      res.status(400).json({ error: 'Client name, phone, gender, and measurements are required.' });
      return;
    }

    const store = readStore();
    const profile: MeasurementProfile = {
      id: body.id || `prof-${Date.now()}`,
      clientName: String(body.clientName).trim(),
      phone: String(body.phone).trim(),
      gender: normalizeGender(body.gender),
      unit: body.unit === 'cm' ? 'cm' : 'in',
      source: body.source === 'in-house' || body.source === 'centre' ? body.source : 'self',
      fitPreference:
        body.fitPreference === 'Slim' || body.fitPreference === 'Relaxed Drape'
          ? body.fitPreference
          : 'Tailored Classic',
      measurements: body.measurements,
      notes: String(body.notes || '').trim(),
      updatedAt: new Date().toISOString(),
    };

    const existingIdx = store.profiles.findIndex((p) => p.id === profile.id);
    if (existingIdx >= 0) {
      store.profiles[existingIdx] = profile;
    } else {
      store.profiles.unshift(profile);
    }

    writeStore(store);
    res.status(201).json({ profile });
  });

  app.delete('/api/profiles/:id', requireOwner, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const before = store.profiles.length;
    store.profiles = store.profiles.filter((p) => p.id !== id);
    if (store.profiles.length === before) {
      res.status(404).json({ error: 'Measurement fit block not found.' });
      return;
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/appointments', async (req, res) => {
    const body = req.body as Partial<AppointmentBooking>;
    if (!body.clientName || !body.phone || !body.preferredDate || !body.timeSlot) {
      res.status(400).json({ error: 'Client name, phone, date, and time slot are required.' });
      return;
    }

    const mode = body.mode === 'offline-centre' ? 'offline-centre' : 'online-home';
    const prefix = mode === 'online-home' ? 'HM' : 'CT';
    const cleanCoords = sanitizeCoords(body.locationCoords);
    const cleanGender = normalizeGender(body.gender);

    const booking: AppointmentBooking = {
      id: `appt-${Date.now()}`,
      bookingRef: `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`,
      mode,
      clientName: String(body.clientName).trim(),
      phone: String(body.phone).trim(),
      email: String(body.email || '').trim(),
      address: body.address ? String(body.address).trim() : undefined,
      locationCoords: mode === 'online-home' ? cleanCoords : cleanCoords || LUCKNOW_SHOP_COORDS,
      centreBranch: body.centreBranch ? String(body.centreBranch).trim() : undefined,
      preferredDate: String(body.preferredDate),
      timeSlot: String(body.timeSlot),
      gender: cleanGender,
      tailorPreference:
        body.tailorPreference === 'female-specialist' || body.tailorPreference === 'master-cutter'
          ? body.tailorPreference
          : 'any',
      garmentsInterested: Array.isArray(body.garmentsInterested) ? body.garmentsInterested : [],
      notes: String(body.notes || '').trim(),
      status: 'Scheduled',
      recipientEmail: ORDER_RECIPIENT_EMAIL,
      createdAt: new Date().toISOString(),
    };

    const emailText = [
      `Idrisian Bros — New Appointment Request (${booking.bookingRef})`,
      `Mode: ${booking.mode === 'online-home' ? 'Online · In-House Home Visit' : 'Offline · Centre Visit'}`,
      `Client: ${booking.clientName}`,
      `Phone: ${booking.phone}`,
      `Client Email: ${booking.email || 'Not provided'}`,
      `Location: ${booking.mode === 'online-home' ? booking.address || 'Not provided' : booking.centreBranch || CENTRE_ADDRESS}`,
      booking.locationCoords ? `Google Map Pin: ${mapPinLink(booking.locationCoords)}` : '',
      `Date & Slot: ${booking.preferredDate} · ${booking.timeSlot}`,
      booking.garmentsInterested.length > 0 ? `Wardrobe: ${genderDisplayLabel(booking.gender)} (${booking.tailorPreference})` : '',
      `Garments: ${booking.garmentsInterested.join(', ') || 'General Fitting'}`,
      `Notes: ${booking.notes || 'None'}`,
    ]
      .filter(Boolean)
      .join('\n');

    booking.emailDelivery = await sendStoreEmail({
      subject: `Appointment ${booking.bookingRef} — ${booking.clientName} (${booking.preferredDate})`,
      text: emailText,
      replyTo: booking.email || undefined,
    });

    const store = readStore();
    store.appointments.unshift(booking);
    writeStore(store);
    res.status(201).json({ appointment: booking });
  });

  app.post('/api/appointments/:id/resend-email', requireOwner, async (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const booking = store.appointments.find((a) => a.id === id);
    if (!booking) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    const emailText = [
      `Idrisian Bros — Appointment Request (${booking.bookingRef})`,
      `Client: ${booking.clientName} (${booking.phone})`,
      `Mode: ${booking.mode}`,
      `Location: ${booking.mode === 'online-home' ? booking.address || 'N/A' : booking.centreBranch || CENTRE_ADDRESS}`,
      `Date & Slot: ${booking.preferredDate} · ${booking.timeSlot}`,
      `Garments: ${booking.garmentsInterested.join(', ') || 'General Fitting'}`,
      `Notes: ${booking.notes || 'None'}`,
    ].join('\n');

    booking.emailDelivery = await sendStoreEmail({
      subject: `Appointment ${booking.bookingRef} — ${booking.clientName} (${booking.preferredDate})`,
      text: emailText,
      replyTo: booking.email || undefined,
    });
    writeStore(store);
    res.json({ appointment: booking });
  });

  app.delete('/api/appointments/:id', requireOwner, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const before = store.appointments.length;
    store.appointments = store.appointments.filter((a) => a.id !== id);
    if (store.appointments.length === before) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.patch('/api/appointments/:id/status', requireOwner, (req, res) => {
    const { id } = req.params;
    const { status } = req.body as { status?: AppointmentBooking['status'] };
    const allowed: AppointmentBooking['status'][] = ['Scheduled', 'Measured', 'Completed', 'Cancelled'];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid appointment status.' });
      return;
    }

    const store = readStore();
    const target = store.appointments.find((a) => a.id === id);
    if (!target) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    target.status = status;
    writeStore(store);
    res.json({ appointment: target });
  });

  app.post('/api/orders', async (req, res) => {
    const body = req.body as Partial<OrderRecord>;
    if (!body.clientName || !body.phone || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Client details and at least one item are required.' });
      return;
    }

    const mode = body.mode === 'offline-centre' ? 'offline-centre' : 'online-home';
    const orderLocationCoords = sanitizeCoords(body.locationCoords);

    const sanitizedItems = body.items.map((item) => {
      if (item.kind !== 'tailoring') return item;
      return {
        ...item,
        gender: normalizeGender(item.gender),
        sketchDataUrl: sanitizeImageDataUrl(item.sketchDataUrl),
        referencePhotoDataUrl: sanitizeImageDataUrl(item.referencePhotoDataUrl),
        locationCoords: sanitizeCoords(item.locationCoords),
      };
    });

    const hasOnlineInHouse = sanitizedItems.some(
      (i) => i.kind === 'tailoring' && i.measurementMethod === 'online-in-house'
    );
    const hasCentreMeasure = sanitizedItems.some(
      (i) => i.kind === 'tailoring' && i.measurementMethod === 'offline-centre'
    );

    let initialStatus: OrderStatus = 'Confirmed';
    if (hasOnlineInHouse) {
      initialStatus = 'In-House Measurement Scheduled';
    } else if (hasCentreMeasure) {
      initialStatus = 'Centre Measurement Logged';
    } else if (sanitizedItems.some((i) => i.kind === 'tailoring')) {
      initialStatus = 'Cutting & Stitching';
    }

    const order: OrderRecord = {
      id: `ord-${Date.now()}`,
      orderNumber: `SB-26-${Math.floor(1000 + Math.random() * 9000)}`,
      mode,
      clientName: String(body.clientName).trim(),
      phone: String(body.phone).trim(),
      email: String(body.email || '').trim(),
      address: String(body.address || '').trim(),
      locationCoords: mode === 'online-home' ? orderLocationCoords : undefined,
      centreBranch: body.centreBranch ? String(body.centreBranch).trim() : undefined,
      paymentMethod:
        body.paymentMethod === 'Confirm at Centre' || body.paymentMethod === 'Cash on Delivery'
          ? body.paymentMethod
          : 'Confirm on Call / Email',
      items: sanitizedItems,
      subtotal: Number(body.subtotal || 0),
      fittingFee: Number(body.fittingFee || 0),
      total: Number(body.total || 0),
      status: initialStatus,
      recipientEmail: ORDER_RECIPIENT_EMAIL,
      createdAt: new Date().toISOString(),
    };

    const emailAttachments: Array<{ filename: string; content: Buffer; contentType: string }> = [];

    const itemsSummary = order.items
      .map((i, idx) => {
        if (i.kind === 'cloth') {
          return `- Cloth Sample [${i.sampleCode || 'SAMPLE'}]: ${i.fabricName} (${i.mill}) — Qty: ${i.quantity} ${i.unitLabel}`;
        }
        if (i.sketchDataUrl) {
          const att = parseDataUrlAttachment(i.sketchDataUrl, `${order.orderNumber}-sketch-${idx + 1}`);
          if (att) emailAttachments.push(att);
        }
        if (i.referencePhotoDataUrl) {
          const att = parseDataUrlAttachment(i.referencePhotoDataUrl, `${order.orderNumber}-photo-${idx + 1}`);
          if (att) emailAttachments.push(att);
        }
        const styleLines = Object.entries(i.styleSelections || {})
          .map(([k, v]) => `    * ${k}: ${v}`)
          .join('\n');
        const customLines = (i.customStyleDetails || [])
          .map((d) => `    * [Extra Style] ${d.category}: ${d.value}`)
          .join('\n');
        const measureDims = i.customMeasurements
          ? `    * Entered Dimensions (${i.measurementUnit || 'in'}): ${Object.entries(i.customMeasurements)
              .map(([k, v]) => `${k}=${v}`)
              .join(', ')}`
          : '';
        const visitLine = i.visitDate
          ? `    * Appointment / Slot: ${i.visitDate} (${i.visitSlot || ''}) @ ${i.visitAddress || i.centreBranch || order.address}`
          : '';
        const itemPin = i.locationCoords ? `    * Item Map Pin: ${mapPinLink(i.locationCoords)}` : '';
        return [
          `- Tailoring Request: ${i.garmentName} [${genderDisplayLabel(i.gender)}]`,
          `  Cloth Choice: ${i.fabricSource === 'vault' ? i.fabricName : `Client Fabric (CMT): ${i.fabricName}`} (~${i.fabricMeters}m)`,
          `  Measurement Method: ${i.measurementMethod}${i.measurementProfileName ? ` (${i.measurementProfileName})` : ''}`,
          i.tailorPreference ? `  Tailor Assignment: ${i.tailorPreference}` : '',
          styleLines ? `  Selected Styles:\n${styleLines}` : '',
          customLines ? `  Custom Added Styles:\n${customLines}` : '',
          i.sketchDataUrl ? `  Drawn Sample Sketch: Attached (${order.orderNumber}-sketch-${idx + 1})` : '',
          i.referencePhotoDataUrl ? `  Reference Photo: Attached (${order.orderNumber}-photo-${idx + 1})` : '',
          i.monogram ? `  Monogram: ${i.monogram}` : '',
          i.tailoringNotes ? `  Tailoring Notes: ${i.tailoringNotes}` : '',
          measureDims,
          visitLine,
          itemPin,
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n\n');

    order.emailDelivery = await sendStoreEmail({
      subject: `New Request ${order.orderNumber} — ${order.clientName} (${order.mode === 'online-home' ? 'Online Home' : 'Centre Visit'})`,
      text: [
        `Idrisian Bros — New Sample & Bespoke Tailoring Request (${order.orderNumber})`,
        `Client: ${order.clientName}`,
        `Phone: ${order.phone}`,
        `Client Email: ${order.email || 'Not provided'}`,
        `Service Mode: ${order.mode === 'online-home' ? 'Online · Home Measure / Delivery' : 'Offline · Atelier Centre'}`,
        `Address / Branch: ${order.address}`,
        order.locationCoords ? `Google Map Pin: ${mapPinLink(order.locationCoords)}` : '',
        `Confirmation Preference: ${order.paymentMethod}`,
        `\nFull Item & Customization Specifications:\n${itemsSummary}`,
      ]
        .filter(Boolean)
        .join('\n'),
      replyTo: order.email || undefined,
      attachments: emailAttachments.length > 0 ? emailAttachments : undefined,
    });

    const store = readStore();
    store.orders.unshift(order);

    // Automatically log an appointment if an online in-house tailoring item was booked inside the order
    for (const item of order.items) {
      if (item.kind === 'tailoring' && item.measurementMethod === 'online-in-house' && item.visitDate) {
        const extraStyles = [
          ...Object.values(item.styleSelections || {}),
          ...(item.customStyleDetails || []).map((d) => `${d.category}: ${d.value}`),
        ].join(', ');
        store.appointments.unshift({
          id: `appt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          bookingRef: `HM-${Math.floor(1000 + Math.random() * 9000)}`,
          mode: 'online-home',
          clientName: order.clientName,
          phone: order.phone,
          email: order.email,
          address: item.visitAddress || order.address,
          locationCoords: item.locationCoords || order.locationCoords,
          preferredDate: item.visitDate,
          timeSlot: item.visitSlot || '12:00 PM – 01:30 PM',
          gender: item.gender,
          tailorPreference:
            item.tailorPreference || (item.gender === 'women' ? 'female-specialist' : item.gender === 'kids' ? 'any' : 'master-cutter'),
          garmentsInterested: [item.garmentName],
          notes: `Linked to Request ${order.orderNumber} (${item.fabricName}). Styles: ${extraStyles}`,
          status: 'Scheduled',
          recipientEmail: ORDER_RECIPIENT_EMAIL,
          emailDelivery: order.emailDelivery,
          createdAt: new Date().toISOString(),
        });
      }
    }

    writeStore(store);
    res.status(201).json({ order });
  });

  app.patch('/api/orders/:id/status', requireOwner, (req, res) => {
    const { id } = req.params;
    const { status } = req.body as { status?: OrderStatus };
    const allowed: OrderStatus[] = [
      'Confirmed',
      'In-House Measurement Scheduled',
      'Centre Measurement Logged',
      'Cutting & Stitching',
      'Final Fitting',
      'Ready',
      'Delivered',
    ];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const store = readStore();
    const order = store.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.status = status;
    writeStore(store);
    res.json({ order });
  });

  app.post('/api/assistant', async (req, res) => {
    const { message, history, context } = req.body as {
      message?: string;
      history?: { role: 'user' | 'model'; text: string }[];
      context?: {
        lang?: LanguageCode;
        serviceMode?: 'online-home' | 'offline-centre';
        cartCount?: number;
        cartSummary?: string[];
      };
    };

    if (!message || !message.trim()) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    const isOwner = verifyOwnerToken(req.headers.authorization);
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: `AI Assistant requires GEMINI_API_KEY in Secrets. You can contact Idrisian Bros directly at ${ORDER_RECIPIENT_EMAIL} or ${STORE_PHONE}.`,
      });
      return;
    }

    const functionDeclarations: FunctionDeclaration[] = [
      {
        name: 'search_cloth_catalog',
        description:
          'Search Idrisian Bros cloth categories (Pure Cotton, Polyester & TR, Linen, Wool, Silk), cloth samples, men’s/women’s/kids’ tailoring garments, and collar/cuff/lapel/pleat visual style guides.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: 'Keyword such as cotton, polyester, linen, kids, sherwani, palazzo, collar, cuff, suit, blazer, frock, blouse, etc.',
            },
            gender: {
              type: Type.STRING,
              description: 'Optional filter: "men", "women", "kids", or "all".',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'set_language',
        description: 'Change the website display language for the user.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            lang: {
              type: Type.STRING,
              description: 'Language code: "en" (English), "hi" (Hindi), "ur" (Urdu), or "ar" (Arabic).',
            },
          },
          required: ['lang'],
        },
      },
      {
        name: 'set_service_mode',
        description: 'Switch the user’s preferred measurement mode between Home Visit and Shop Visit.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            mode: {
              type: Type.STRING,
              description: '"online-home" for home visit measurement or "offline-centre" for visiting the Lucknow shop.',
            },
          },
          required: ['mode'],
        },
      },
      {
        name: 'navigate_to_section',
        description: 'Scroll the page to a section or open the Request Bag drawer.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            target: {
              type: Type.STRING,
              description:
                'One of: "cloth-vault", "tailoring-studio", "appointments-desk", "bag".',
            },
          },
          required: ['target'],
        },
      },
      {
        name: 'add_cloth_sample_to_bag',
        description: 'Add a cloth sample from the Cloth Vault into the user’s Request Bag.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            fabricIdOrName: {
              type: Type.STRING,
              description: 'Fabric ID (e.g. fab-giza-poplin) or fabric sample name/keyword.',
            },
            quantity: {
              type: Type.NUMBER,
              description: 'Number of meters or sample packs (default 1).',
            },
          },
          required: ['fabricIdOrName'],
        },
      },
      {
        name: 'customize_garment',
        description:
          'Select a men’s, women’s, or kids’ garment in the Custom Stitch studio with cloth category, collar, cuff, lapel, pleat, monogram, and extra notes, and optionally add it directly to the Request Bag.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            gender: { type: Type.STRING, description: '"men", "women", or "kids"' },
            garmentIdOrName: {
              type: Type.STRING,
              description:
                'Garment ID (e.g. men-shirt, men-pant, men-coat, men-blazer, men-2pc-suit, men-safari, men-sherwani, women-shirt, women-kurti-salwar, women-blouse, kids-shirt, kids-pant, kids-coat, kids-blazer, kids-suit-blazer, kids-safari, kids-kurta-sherwani, kids-frock-lehenga) or plain name.',
            },
            fabricIdOrName: {
              type: Type.STRING,
              description: 'Optional cloth category or cloth keyword, or "client-own" if customer has their own cloth.',
            },
            ownFabricNote: {
              type: Type.STRING,
              description: 'Description if using client’s own cloth.',
            },
            styleSummary: {
              type: Type.STRING,
              description: 'Comma-separated style wishes (e.g. "French Double Cuff, Semi-Spread collar, Navy buttons").',
            },
            monogram: { type: Type.STRING, description: 'Optional initials for inside label/cuff.' },
            tailoringNotes: { type: Type.STRING, description: 'Optional extra stitching instructions.' },
            addToBag: {
              type: Type.BOOLEAN,
              description: 'True to add directly to Request Bag; false to open and prefill in Custom Stitch studio.',
            },
          },
          required: ['gender', 'garmentIdOrName'],
        },
      },
      {
        name: 'book_appointment',
        description:
          'Book a Home Visit or Lucknow Shop Visit measurement appointment in the database and notify khansamuel678@gmail.com.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            clientName: { type: Type.STRING, description: 'Customer full name.' },
            phone: { type: Type.STRING, description: 'Customer phone number.' },
            email: { type: Type.STRING, description: 'Optional customer email.' },
            mode: { type: Type.STRING, description: '"online-home" or "offline-centre".' },
            address: { type: Type.STRING, description: 'Street address required for online-home visits.' },
            preferredDate: { type: Type.STRING, description: 'YYYY-MM-DD date string.' },
            timeSlot: {
              type: Type.STRING,
              description: `One of: ${TIME_SLOTS.join(', ')}.`,
            },
            gender: { type: Type.STRING, description: '"men", "women", or "kids".' },
            tailorPreference: {
              type: Type.STRING,
              description: '"master-cutter", "female-specialist", or "any".',
            },
            garmentsInterested: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'List of outfits customer wants measured for.',
            },
            notes: { type: Type.STRING, description: 'Extra swatch or fitting notes.' },
          },
          required: ['clientName', 'phone', 'mode', 'preferredDate', 'timeSlot'],
        },
      },
      {
        name: 'save_measurement_profile',
        description: 'Save or update a client measurement card in the Measurement Vault database (Owner Only).',
        parameters: {
          type: Type.OBJECT,
          properties: {
            clientName: { type: Type.STRING, description: 'Client full name.' },
            phone: { type: Type.STRING, description: 'Client phone number.' },
            gender: { type: Type.STRING, description: '"men", "women", or "kids".' },
            unit: { type: Type.STRING, description: '"in" or "cm".' },
            fitPreference: {
              type: Type.STRING,
              description: '"Slim", "Tailored Classic", or "Relaxed Drape".',
            },
            measurementsJson: {
              type: Type.STRING,
              description:
                'JSON object of measurements using keys like neck, chest, waist, hip, shoulder, sleeve, jacketLength, outseam, inseam, thigh.',
            },
            notes: { type: Type.STRING, description: 'Optional posture or fit notes.' },
          },
          required: ['clientName', 'phone', 'gender', 'measurementsJson'],
        },
      },
      {
        name: 'submit_order_request',
        description:
          'Submit a custom tailoring or cloth sample order directly to the database and email khansamuel678@gmail.com.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            clientName: { type: Type.STRING, description: 'Client full name.' },
            phone: { type: Type.STRING, description: 'Client phone number.' },
            email: { type: Type.STRING, description: 'Optional client email.' },
            mode: { type: Type.STRING, description: '"online-home" or "offline-centre".' },
            address: { type: Type.STRING, description: 'Home address or Lucknow shop visit.' },
            garmentName: { type: Type.STRING, description: 'Outfit or cloth sample requested.' },
            gender: { type: Type.STRING, description: '"men", "women", or "kids".' },
            fabricName: { type: Type.STRING, description: 'Chosen cloth type/sample or "Own Cloth".' },
            styleNotes: { type: Type.STRING, description: 'All collar, cuff, pleat, button, or fit details.' },
          },
          required: ['clientName', 'phone', 'garmentName'],
        },
      },
      {
        name: 'lookup_store_records',
        description:
          'Look up existing appointments, tailoring orders, or saved size cards by client name, phone, booking ref (HM-XXXX / CT-XXXX), or order number (SB-26-XXXX) (Owner Only).',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: { type: Type.STRING, description: 'Name, phone, bookingRef, or orderNumber to search.' },
          },
          required: ['query'],
        },
      },
    ];

    const clientActions: AssistantClientAction[] = [];
    const executedTools: string[] = [];
    let stateUpdated = false;

    const findFabric = (q: string) => {
      const lower = q.toLowerCase();
      return (
        FABRIC_CATALOG.find((f) => f.id.toLowerCase() === lower || f.sampleCode.toLowerCase() === lower) ||
        FABRIC_CATALOG.find(
          (f) =>
            f.name.toLowerCase().includes(lower) ||
            f.weave.toLowerCase().includes(lower) ||
            f.composition.toLowerCase().includes(lower) ||
            f.category.toLowerCase().includes(lower)
        )
      );
    };

    const findGarment = (genderVal: string, q: string) => {
      const g = normalizeGender(genderVal);
      const lower = q.toLowerCase();
      const aliasId =
        lower === 'men-coat-blazer'
          ? 'men-blazer'
          : lower === 'kids-shirt-pant'
            ? 'kids-shirt'
            : lower;
      const pool = GARMENT_TEMPLATES.filter((item) => item.gender === g);
      return (
        pool.find((item) => item.id.toLowerCase() === aliasId) ||
        pool.find(
          (item) =>
            item.name.toLowerCase().includes(lower) ||
            item.categoryLabel.toLowerCase().includes(lower) ||
            item.description.toLowerCase().includes(lower)
        ) ||
        GARMENT_TEMPLATES.find((item) => item.name.toLowerCase().includes(lower)) ||
        pool[0]
      );
    };

    const executeTool = async (name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
      executedTools.push(name);

      if (name === 'search_cloth_catalog') {
        const q = String(args.query || '').toLowerCase();
        const genderFilter = String(args.gender || 'all').toLowerCase();

        const clothCategories = STEP2_CLOTH_CATEGORIES.filter(
          (c) =>
            !q ||
            c.name.toLowerCase().includes(q) ||
            c.simpleTagline.toLowerCase().includes(q) ||
            c.suitableFor.some((s) => s.toLowerCase().includes(q))
        ).map((c) => ({
          id: c.id,
          name: c.name,
          feelsLike: c.feelsLike,
          suitableFor: c.suitableFor,
        }));

        const fabrics = FABRIC_CATALOG.filter(
          (f) =>
            !q ||
            f.name.toLowerCase().includes(q) ||
            f.description.toLowerCase().includes(q) ||
            f.weave.toLowerCase().includes(q) ||
            f.category.toLowerCase().includes(q) ||
            f.recommendedFor.some((r) => r.toLowerCase().includes(q))
        ).map((f) => ({
          id: f.id,
          sampleCode: f.sampleCode,
          name: f.name,
          mill: f.mill,
          weave: f.weave,
          colorName: f.colorName,
          recommendedFor: f.recommendedFor,
          note: 'Sample available (no online pricing on photos)',
        }));

        const garments = GARMENT_TEMPLATES.filter((g) => {
          if (genderFilter === 'men' && g.gender !== 'men') return false;
          if (genderFilter === 'women' && g.gender !== 'women') return false;
          if (genderFilter === 'kids' && g.gender !== 'kids') return false;
          if (!q) return true;
          return (
            g.name.toLowerCase().includes(q) ||
            g.description.toLowerCase().includes(q) ||
            g.categoryLabel.toLowerCase().includes(q) ||
            g.styleGroups.some((sg) => sg.choices.some((c) => c.toLowerCase().includes(q)))
          );
        }).map((g) => ({
          id: g.id,
          name: g.name,
          gender: g.gender,
          requiredMeters: g.requiredMeters,
          estimatedDays: g.estimatedDays,
          styleOptions: g.styleGroups.map((s) => `${s.label}: ${s.choices.join(', ')}`),
        }));

        const visualGuides = STYLE_VISUAL_GUIDES.filter(
          (v) =>
            !q ||
            v.title.toLowerCase().includes(q) ||
            v.simpleSummary.toLowerCase().includes(q) ||
            v.items.some((i) => i.name.toLowerCase().includes(q) || i.plainMeaning.toLowerCase().includes(q))
        ).map((v) => ({
          title: v.title,
          summary: v.simpleSummary,
          styles: v.items,
        }));

        return { clothCategories, fabrics, garments, visualGuides };
      }

      if (name === 'set_language') {
        const raw = String(args.lang || 'en').toLowerCase();
        const lang: LanguageCode =
          raw === 'hi' || raw === 'ur' || raw === 'ar' ? raw : 'en';
        clientActions.push({ type: 'set_language', lang });
        return { ok: true, languageSetTo: lang };
      }

      if (name === 'set_service_mode') {
        const mode = args.mode === 'offline-centre' ? 'offline-centre' : 'online-home';
        clientActions.push({ type: 'set_service_mode', mode });
        return { ok: true, serviceModeSetTo: mode };
      }

      if (name === 'navigate_to_section') {
        const allowed = [
          'cloth-vault',
          'tailoring-studio',
          'appointments-desk',
          'bag',
        ] as const;
        const target = allowed.includes(args.target as (typeof allowed)[number])
          ? (args.target as (typeof allowed)[number])
          : 'cloth-vault';
        clientActions.push({ type: 'navigate', target });
        return { ok: true, navigatedTo: target };
      }

      if (name === 'add_cloth_sample_to_bag') {
        const fab = findFabric(String(args.fabricIdOrName || ''));
        if (!fab) {
          return { ok: false, error: 'Could not find a matching cloth sample.' };
        }
        const qty = Math.max(1, Number(args.quantity || 1));
        clientActions.push({ type: 'add_cloth', fabricId: fab.id, quantity: qty });
        return { ok: true, addedSample: fab.name, sampleCode: fab.sampleCode, quantity: qty };
      }

      if (name === 'customize_garment') {
        const gender = normalizeGender(args.gender);
        const garment = findGarment(gender, String(args.garmentIdOrName || ''));
        const fabQuery = String(args.fabricIdOrName || '').trim();
        const isClientOwn =
          fabQuery.toLowerCase().includes('own') || fabQuery.toLowerCase().includes('cmt');
        const matchedFab = !isClientOwn && fabQuery ? findFabric(fabQuery) : undefined;
        const matchedCat =
          !isClientOwn && fabQuery
            ? STEP2_CLOTH_CATEGORIES.find((c) =>
                c.name.toLowerCase().includes(fabQuery.toLowerCase()) ||
                c.simpleTagline.toLowerCase().includes(fabQuery.toLowerCase())
              )
            : undefined;

        const styleSelections: Record<string, string> = {};
        const styleWish = String(args.styleSummary || '').trim();
        if (styleWish) {
          const lowerWish = styleWish.toLowerCase();
          for (const group of garment.styleGroups) {
            const matchedChoice = group.choices.find((c) => {
              const firstWord = c.split('(')[0].trim().toLowerCase();
              return lowerWish.includes(firstWord) || firstWord.split(' ').some((w) => w.length > 3 && lowerWish.includes(w));
            });
            if (matchedChoice) {
              styleSelections[group.id] = matchedChoice;
            }
          }
        }

        const customStyleDetails = styleWish
          ? [{ category: 'AI Assistant Style Brief', value: styleWish }]
          : undefined;

        clientActions.push({
          type: 'customize_garment',
          gender: garment.gender,
          garmentId: garment.id,
          fabricId: matchedFab?.id,
          ownFabricNote: isClientOwn ? String(args.ownFabricNote || 'Client Own Cloth (CMT)') : undefined,
          styleSelections: Object.keys(styleSelections).length > 0 ? styleSelections : undefined,
          customStyleDetails,
          monogram: args.monogram ? String(args.monogram) : undefined,
          tailoringNotes: args.tailoringNotes ? String(args.tailoringNotes) : undefined,
          addToBag: Boolean(args.addToBag),
        });

        return {
          ok: true,
          garment: garment.name,
          gender: garment.gender,
          fabric: matchedCat
            ? matchedCat.name
            : matchedFab
              ? matchedFab.name
              : isClientOwn
                ? 'Client Own Cloth'
                : 'Pure Cotton / Default Cloth Category',
          addedToBag: Boolean(args.addToBag),
        };
      }

      if (name === 'book_appointment') {
        const mode = args.mode === 'offline-centre' ? 'offline-centre' : 'online-home';
        const prefix = mode === 'online-home' ? 'HM' : 'CT';
        const bookingGender = normalizeGender(args.gender);
        const booking: AppointmentBooking = {
          id: `appt-${Date.now()}`,
          bookingRef: `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`,
          mode,
          clientName: String(args.clientName || '').trim(),
          phone: String(args.phone || '').trim(),
          email: String(args.email || '').trim(),
          address: mode === 'online-home' ? String(args.address || 'Lucknow address to confirm') : undefined,
          locationCoords: mode === 'offline-centre' ? LUCKNOW_SHOP_COORDS : undefined,
          centreBranch: mode === 'offline-centre' ? CENTRE_ADDRESS : undefined,
          preferredDate: String(args.preferredDate || new Date().toISOString().split('T')[0]),
          timeSlot: String(args.timeSlot || TIME_SLOTS[1]),
          gender: bookingGender,
          tailorPreference:
            args.tailorPreference === 'female-specialist' || args.tailorPreference === 'master-cutter'
              ? args.tailorPreference
              : bookingGender === 'women'
                ? 'female-specialist'
                : bookingGender === 'kids'
                  ? 'any'
                  : 'master-cutter',
          garmentsInterested: Array.isArray(args.garmentsInterested)
            ? args.garmentsInterested.map(String)
            : ['General Fitting'],
          notes: String(args.notes || 'Booked via Idrisian Bros AI Assistant').trim(),
          status: 'Scheduled',
          recipientEmail: ORDER_RECIPIENT_EMAIL,
          createdAt: new Date().toISOString(),
        };

        booking.emailDelivery = await sendStoreEmail({
          subject: `Appointment ${booking.bookingRef} — ${booking.clientName} (${booking.preferredDate})`,
          text: [
            `Idrisian Bros — Appointment Booked via AI Assistant (${booking.bookingRef})`,
            `Mode: ${booking.mode === 'online-home' ? 'Online · Home Visit' : 'Offline · Shop Visit'}`,
            `Client: ${booking.clientName} (${booking.phone})`,
            `Email: ${booking.email || 'Not provided'}`,
            `Wardrobe: ${genderDisplayLabel(booking.gender)}`,
            `Location: ${booking.mode === 'online-home' ? booking.address : booking.centreBranch}`,
            `Date & Slot: ${booking.preferredDate} · ${booking.timeSlot}`,
            `Garments: ${booking.garmentsInterested.join(', ')}`,
            `Notes: ${booking.notes}`,
          ].join('\n'),
          replyTo: booking.email || undefined,
        });

        const store = readStore();
        store.appointments.unshift(booking);
        writeStore(store);
        stateUpdated = true;

        return {
          ok: true,
          bookingRef: booking.bookingRef,
          mode: booking.mode,
          preferredDate: booking.preferredDate,
          timeSlot: booking.timeSlot,
          emailDeliveryNote: booking.emailDelivery.note,
        };
      }

      if (name === 'save_measurement_profile') {
        if (!isOwner) {
          return {
            ok: false,
            ownerLoginRequired: true,
            message: `Saved Fit Blocks for Men, Women & Kids can only be created or viewed by the shop owner (${OWNER_EMAIL}). Please unlock the Owner Credential Manager first.`,
          };
        }
        let parsedMeasures: Record<string, number> = {};
        try {
          parsedMeasures = JSON.parse(String(args.measurementsJson || '{}')) as Record<string, number>;
        } catch {
          parsedMeasures = { chest: 40, waist: 34 };
        }
        const profile: MeasurementProfile = {
          id: `prof-${Date.now()}`,
          clientName: String(args.clientName || '').trim(),
          phone: String(args.phone || '').trim(),
          gender: normalizeGender(args.gender),
          unit: args.unit === 'cm' ? 'cm' : 'in',
          source: 'self',
          fitPreference:
            args.fitPreference === 'Slim' || args.fitPreference === 'Relaxed Drape'
              ? args.fitPreference
              : 'Tailored Classic',
          measurements: parsedMeasures,
          notes: String(args.notes || 'Saved via AI Assistant').trim(),
          updatedAt: new Date().toISOString(),
        };
        const store = readStore();
        store.profiles.unshift(profile);
        writeStore(store);
        stateUpdated = true;
        return {
          ok: true,
          profileId: profile.id,
          clientName: profile.clientName,
          savedMeasurements: profile.measurements,
        };
      }

      if (name === 'submit_order_request') {
        const mode = args.mode === 'offline-centre' ? 'offline-centre' : 'online-home';
        const gender = normalizeGender(args.gender);
        const garmentName = String(args.garmentName || 'Custom Tailoring');
        const fabricName = String(args.fabricName || 'Pure Cotton (Category)');
        const styleNotes = String(args.styleNotes || '');

        const order: OrderRecord = {
          id: `ord-${Date.now()}`,
          orderNumber: `SB-26-${Math.floor(1000 + Math.random() * 9000)}`,
          mode,
          clientName: String(args.clientName || '').trim(),
          phone: String(args.phone || '').trim(),
          email: String(args.email || '').trim(),
          address: String(args.address || CENTRE_ADDRESS).trim(),
          locationCoords: mode === 'offline-centre' ? LUCKNOW_SHOP_COORDS : undefined,
          centreBranch: mode === 'offline-centre' ? CENTRE_ADDRESS : undefined,
          paymentMethod: mode === 'offline-centre' ? 'Confirm at Centre' : 'Confirm on Call / Email',
          items: [
            {
              id: `item-${Date.now()}`,
              kind: 'tailoring',
              garmentId:
                gender === 'women'
                  ? 'women-shirt'
                  : gender === 'kids'
                    ? 'kids-shirt'
                    : 'men-shirt',
              garmentName,
              gender,
              fabricSource: fabricName.toLowerCase().includes('own') ? 'client-own' : 'vault',
              fabricName,
              fabricMeters: 2.0,
              styleSelections: styleNotes ? { customBrief: styleNotes } : {},
              tailoringNotes: styleNotes || 'Submitted via AI Assistant',
              measurementMethod: mode === 'offline-centre' ? 'offline-centre' : 'online-in-house',
            },
          ],
          subtotal: 0,
          fittingFee: 0,
          total: 0,
          status: mode === 'offline-centre' ? 'Centre Measurement Logged' : 'In-House Measurement Scheduled',
          recipientEmail: ORDER_RECIPIENT_EMAIL,
          createdAt: new Date().toISOString(),
        };

        order.emailDelivery = await sendStoreEmail({
          subject: `New Request ${order.orderNumber} — ${order.clientName} (via AI Assistant)`,
          text: [
            `Idrisian Bros — Request Submitted via AI Assistant (${order.orderNumber})`,
            `Client: ${order.clientName} (${order.phone})`,
            `Email: ${order.email || 'Not provided'}`,
            `Mode: ${order.mode}`,
            `Location: ${order.address}`,
            `Outfit: ${garmentName} (${genderDisplayLabel(gender)})`,
            `Cloth: ${fabricName}`,
            `Style / Notes: ${styleNotes}`,
          ].join('\n'),
          replyTo: order.email || undefined,
        });

        const store = readStore();
        store.orders.unshift(order);
        writeStore(store);
        stateUpdated = true;

        return {
          ok: true,
          orderNumber: order.orderNumber,
          status: order.status,
          emailDeliveryNote: order.emailDelivery.note,
        };
      }

      if (name === 'lookup_store_records') {
        if (!isOwner) {
          return {
            ok: false,
            ownerLoginRequired: true,
            message: `Saved Fit Blocks, Centre Ledger, and Order tracking records are private to the owner (${OWNER_EMAIL}). Please unlock the Owner Credential Manager in Saved Fit Blocks or Centre Ledger to check records.`,
          };
        }
        const q = String(args.query || '').trim().toLowerCase();
        const store = readStore();
        const matchedAppointments = store.appointments
          .filter(
            (a) =>
              a.clientName.toLowerCase().includes(q) ||
              a.phone.toLowerCase().includes(q) ||
              a.bookingRef.toLowerCase().includes(q)
          )
          .slice(0, 5);
        const matchedOrders = store.orders
          .filter(
            (o) =>
              o.clientName.toLowerCase().includes(q) ||
              o.phone.toLowerCase().includes(q) ||
              o.orderNumber.toLowerCase().includes(q)
          )
          .slice(0, 5);
        const matchedProfiles = store.profiles
          .filter((p) => p.clientName.toLowerCase().includes(q) || p.phone.toLowerCase().includes(q))
          .slice(0, 5);

        return {
          appointments: matchedAppointments,
          orders: matchedOrders,
          profiles: matchedProfiles,
        };
      }

      return { ok: false, error: `Unknown tool: ${name}` };
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = `You are the full-capability AI Assistant for Idrisian Bros, a bespoke cloth house and men's, women's & kids' tailoring studio at ${CENTRE_ADDRESS}.
Contact Email: ${ORDER_RECIPIENT_EMAIL} | Phone / WhatsApp: ${STORE_PHONE} (8853584405) | Hours: Daily except Wednesday, 9:00 AM - 10:00 PM.
Current User Context: Language=${context?.lang || 'en'}, ServiceMode=${context?.serviceMode || 'online-home'}, OwnerAuthenticated=${isOwner ? `YES (${OWNER_EMAIL})` : 'NO (Public Customer)'}, ItemsInBag=${context?.cartCount ?? 0} (${(context?.cartSummary || []).join('; ') || 'empty'}).

You CAN actually perform all actions for the customer using your tools:
1. Search cloth categories (Pure Cotton, Polyester & TR, Linen, Wool Suiting, Silk, Khadi, Velvet, Chino Twill), individual cloth samples, men's, women's & kids' outfits, and collar/cuff/lapel/pleat/ethnic style guides (search_cloth_catalog).
2. Switch the entire website's language between English ("en"), Hindi ("hi"), Urdu ("ur"), and Arabic ("ar") (set_language).
3. Switch between Home Visit ("online-home") and Shop Visit ("offline-centre") mode (set_service_mode).
4. Scroll to any section or open the Request Bag (navigate_to_section).
5. Add cloth samples into the Request Bag (add_cloth_sample_to_bag). Note: Cloth photos never show prices — everything is sample/custom-quote based.
6. Configure any men's, women's, or kids' outfit (Step 1 Outfit -> Step 2 Cloth Category -> Step 3 Styles, Drawing Pad & Photo Upload -> Step 4 Size & Map Location -> Step 5 Final Review & Send) with customize_garment. Remind users they can also draw their own sample sketch or upload a reference photo in Step 3, and drop a Google Maps pin for Home Visits!
7. Book a Home Visit or Lucknow Shop Visit appointment directly into the database + send notification email (book_appointment) — ask briefly for missing required details (name, phone, date, time slot, and street address if home visit) before booking!
8. Save measurement cards into the Measurement Vault (save_measurement_profile — Owner Only). Available measurement keys: ${Object.keys(MEASUREMENT_FIELDS).join(', ')}.
9. Submit an immediate tailoring or sample order directly into the database + email ${ORDER_RECIPIENT_EMAIL} (submit_order_request).
10. Look up existing orders, appointments, or saved size cards by name, phone, or reference code (lookup_store_records — Owner Only).

Rules:
- Use simple, warm, clear everyday language anyone can understand. Reply in the same language the user writes in (or the newly selected language if they asked to switch language).
- Never invent prices. Explain that Idrisian Bros shows cloth types & samples without photo prices and confirms quotes personally.
- When a user asks you to do something (add cloth, switch language, open studio, design a men's/women's/kids' outfit, look up a booking, book a visit), actually invoke the tool(s) rather than just explaining how to click buttons!
- Keep replies crisp, friendly, and helpful.`;

      const contents: Content[] = [];
      if (Array.isArray(history)) {
        for (const turn of history.slice(-10)) {
          if (turn.text?.trim()) {
            contents.push({
              role: turn.role === 'model' ? 'model' : 'user',
              parts: [{ text: turn.text.trim() }],
            });
          }
        }
      }
      contents.push({ role: 'user', parts: [{ text: message.trim() }] });

      let finalReply = '';

      for (let round = 0; round < 5; round++) {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction,
            tools: [{ functionDeclarations }],
          },
        });

        const calls = response.functionCalls;
        const candidateContent = response.candidates?.[0]?.content;

        if (!calls || calls.length === 0) {
          finalReply = (response.text ?? '').trim();
          break;
        }

        if (candidateContent) {
          contents.push(candidateContent);
        }

        const functionResponseParts = [];
        for (const call of calls) {
          const result = await executeTool(
            call.name || '',
            (call.args as Record<string, unknown>) || {}
          );
          functionResponseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name || '',
              response: result,
            },
          });
        }

        contents.push({
          role: 'user',
          parts: functionResponseParts,
        });
      }

      if (!finalReply) {
        finalReply = `Done! Let me know what else you'd like to do, or reach us at ${ORDER_RECIPIENT_EMAIL} / ${STORE_PHONE}.`;
      }

      res.json({
        reply: finalReply,
        clientActions,
        stateUpdated,
        executedTools,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Assistant.';
      res.status(502).json({
        error: `${msg} Please contact us directly at ${ORDER_RECIPIENT_EMAIL} or ${STORE_PHONE}.`,
      });
    }
  });

  const resolveBaseUrl = (req: express.Request): string => {
    if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
      return process.env.APP_URL.replace(/\/$/, '');
    }
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    const host = req.get('host');
    return host ? `${proto}://${host}` : 'https://ais-pre-3w6xoxyh7h54bywztosb4i-149803969510.asia-southeast1.run.app';
  };

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(
      ['User-agent: *', 'Allow: /', 'Disallow: /api/', `Sitemap: ${baseUrl}/sitemap.xml`].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      const baseUrl = resolveBaseUrl(req);
      if (fs.existsSync(indexFile)) {
        const html = fs
          .readFileSync(indexFile, 'utf-8')
          .replace(
            /https:\/\/ais-pre-3w6xoxyh7h54bywztosb4i-149803969510\.asia-southeast1\.run\.app/g,
            baseUrl
          );
        res.type('html').send(html);
        return;
      }
      res.sendFile(indexFile);
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Idrisian Bros server running on http://localhost:${PORT}`);
  });
}

startServer();
