// Cloudflare Workers cannot open outbound SMTP connections (what Nodemailer needs),
// which caused "ESOCKET" errors. Email is sent over HTTPS via the Resend API instead.
const RESEND_URL = "https://api.resend.com/emails";

// Turn a data: URI into base64 content for an email attachment.
const toBase64 = (dataUri) => {
  const comma = dataUri.indexOf(",");
  const meta = dataUri.slice(0, comma);
  const data = dataUri.slice(comma + 1);
  if (/;base64/i.test(meta)) return data;
  const bytes = new TextEncoder().encode(decodeURIComponent(data));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};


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

  let html = `<div style="max-width:720px;margin:auto"><h2 style="font:700 20px Arial,sans-serif;color:#1c2b2a">New tailoring request ${esc(order.id)}</h2>`;
  html += tableHtml("Customer & Order Details", [["Order ID", order.id], ...topRows.filter(([k]) => k !== "Id")]);

  let text = `New tailoring request ${order.id}\n\n` + topRows.map(([k, v]) => `${k}: ${v && v.__html ? link : v}`).join("\n");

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

const fail = (error, status) => Response.json({ error }, { status });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/orders" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        if (!body?.clientName || !body?.phone || !body?.items?.length) {
          return fail("Name, phone and at least one item are required", 400);
        }
        const order = { ...body, id: "IB-" + Date.now() };
        const missing = ["RESEND_API_KEY", "ORDER_TO"].filter((k) => !env[k]);
        if (missing.length) return fail(`Email not configured: ${missing.join(", ")}`, 500);

        // Send sketches and photos as attachments; the body is a readable table.
        const attachments = [];
        const addImage = (value) => {
          if (typeof value !== "string" || !value.startsWith("data:image/")) return;
          const type = value.slice(11).split(/[;,+]/)[0];
          attachments.push({ filename: `image-${attachments.length + 1}.${type}`, content: toBase64(value) });
        };
        for (const item of order.items) {
          addImage(item.sketchDataUrl);
          addImage(item.referencePhotoDataUrl);
        }
        const { html, text } = buildEmail(order, attachments.map((a) => a.filename));

        const mailRes = await fetch(RESEND_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: env.MAIL_FROM || "Idrisian Bros <onboarding@resend.dev>",
            to: [env.ORDER_TO],
            ...(order.email && /^\S+@\S+\.\S+$/.test(order.email) ? { reply_to: order.email } : {}),
            subject: `New tailoring request ${order.id}`,
            html,
            text,
            attachments,
          }),
        });
        if (!mailRes.ok) {
          console.error("Resend error", mailRes.status, await mailRes.text());
          return fail(`Email could not be sent (${mailRes.status})`, 502);
        }
        return Response.json({ order });
      }

      if (url.pathname === "/api/maps/reverse-geocode") {
        const input = request.method === "POST"
          ? await request.json()
          : Object.fromEntries(url.searchParams);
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
        return Response.json({ formattedAddress: data.display_name });
      }

      if (url.pathname.startsWith("/api/")) return fail("Not available yet", 404);
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error(error);
      // error.code (e.g. EAUTH) identifies the problem without exposing private details.
      return fail(`Request failed, please try again (${error.code || error.name})`, 500);
    }
  },
};
