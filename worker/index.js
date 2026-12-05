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
          text: JSON.stringify(order, null, 2),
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
      return fail("Request failed, please try again", 500);
    }
  },
};
