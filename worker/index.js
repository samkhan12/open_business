import nodemailer from "nodemailer";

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
        const missing = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "ORDER_TO"].filter((k) => !env[k]);
        if (missing.length) return fail(`Email not configured: ${missing.join(", ")}`, 500);

        // Send sketches and photos as attachments, not as text in the email body.
        const attachments = [];
        const text = JSON.stringify(order, (key, value) => {
          if (typeof value !== "string" || !value.startsWith("data:image/")) return value;
          const type = value.slice(11).split(/[;,+]/)[0];
          const filename = `image-${attachments.length + 1}.${type}`;
          attachments.push({ path: value, filename });
          return `(attached: ${filename})`;
        }, 2);

        const mailer = nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: 465,
          secure: true,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        });
        await mailer.sendMail({
          from: env.SMTP_USER,
          to: env.ORDER_TO,
          subject: `New tailoring request ${order.id}`,
          text,
          attachments,
        });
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
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${env.GEOCODING_KEY}`,
        );
        const data = await res.json();
        if (data.status !== "OK") return fail(data.status, 502);
        return Response.json({ formattedAddress: data.results[0].formatted_address });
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
