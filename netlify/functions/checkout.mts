// Creates a Square checkout link for a frozen fried-pie pack with the customer's flavor mix.
// Needs two environment variables in Netlify (Functions scope):
//   SQUARE_ACCESS_TOKEN  Square production access token (mark as secret)
//   SQUARE_LOCATION_ID   the Bubs Bakery Square location
// Optional: SQUARE_ENV=sandbox for test payments.
//
// Open / pause switch: ORDERS_MODE (Netlify environment variable) or DEFAULT_ORDERS_MODE below.
//   auto   = open one week before the fair, close Friday night of the fair (default)
//   open   = take orders now, whatever the date
//   paused = no online orders, whatever the date
// The environment variable wins when it is set. Redeploy after changing either one.

const DEFAULT_ORDERS_MODE = "auto"

const PACKS: Record<number, { name: string; cents: number }> = {
  6: { name: "Frozen 6-pack (frozen, Saturday pickup at Carroll County Fairgrounds)", cents: 3000 },
  12: { name: "Frozen 12-pack (frozen, Saturday pickup at Carroll County Fairgrounds)", cents: 5500 },
}
const FLAVORS = ["Apple", "Cherry", "Peach", "Raspberry"]
const ORDERS_OPEN_DAYS_BEFORE = 7

const pad = (n: number) => String(n).padStart(2, "0")

// Fair = first full week of August (Sunday to Saturday), open Tuesday to Saturday. August is CDT (-05:00).
function orderWindow(now: Date) {
  const forYear = (y: number) => {
    const dow = new Date(Date.UTC(y, 7, 1)).getUTCDay()
    const sun = 1 + ((7 - dow) % 7)
    const tue = new Date(`${y}-08-${pad(sun + 2)}T00:00:00-05:00`)
    return {
      open: new Date(tue.getTime() - ORDERS_OPEN_DAYS_BEFORE * 86400000),
      close: new Date(`${y}-08-${pad(sun + 5)}T23:59:59-05:00`),
      end: new Date(`${y}-08-${pad(sun + 6)}T23:00:00-05:00`),
    }
  }
  let w = forYear(now.getUTCFullYear())
  if (now > w.end) w = forYear(now.getUTCFullYear() + 1)
  return w
}

const fail = (error: string, status = 400) => Response.json({ error }, { status })

function orderState(now: Date): "open" | "soon" | "closed" | "paused" {
  const raw = (Netlify.env.get("ORDERS_MODE") || (Netlify.env.get("ORDERS_FORCE_OPEN") === "true" ? "open" : "") || DEFAULT_ORDERS_MODE || "auto")
    .toString().trim().toLowerCase()
  if (raw === "open") return "open"
  if (raw === "paused" || raw === "pause" || raw === "closed") return "paused"
  const w = orderWindow(now)
  if (now < w.open) return "soon"
  if (now > w.close) return "closed"
  return "open"
}

export default async (req: Request) => {
  if (req.method === "GET") {
    return Response.json({ state: orderState(new Date()) }, { headers: { "Cache-Control": "no-store" } })
  }
  if (req.method !== "POST") return fail("Use POST.", 405)

  let body: any
  try {
    body = await req.json()
  } catch {
    return fail("That order didn't come through right.")
  }

  const size = Number(body?.size)
  const pack = PACKS[size]
  if (!pack) return fail("Please choose a 6-pack or a 12-pack.")

  const raw = body?.flavors && typeof body.flavors === "object" ? body.flavors : {}
  const counts: Record<string, number> = {}
  let total = 0
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(v)
    if (!FLAVORS.includes(k) || !Number.isInteger(n) || n < 0 || n > 12) return fail("Please pick from Apple, Cherry, Peach and Raspberry.")
    if (n > 0) counts[k] = n
    total += n
  }
  if (total !== size) return fail(`Please pick exactly ${size} pies.`)

  if (orderState(new Date()) !== "open") return fail("Online ordering isn't open right now.", 403)

  const token = Netlify.env.get("SQUARE_ACCESS_TOKEN")
  const locationId = Netlify.env.get("SQUARE_LOCATION_ID")
  if (!token || !locationId) return fail("Online ordering isn't set up yet.", 503)

  const host = Netlify.env.get("SQUARE_ENV") === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com"
  const flavorNote = FLAVORS.filter((f) => counts[f]).map((f) => `${f} ${counts[f]}`).join(", ")
  const origin = new URL(req.url).origin

  const res = await fetch(`${host}/v2/online-checkout/payment-links`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Square-Version": "2024-07-17",
    },
    body: JSON.stringify({
      idempotency_key: crypto.randomUUID(),
      description: `${pack.name}: ${flavorNote}`,
      order: {
        location_id: locationId,
        reference_id: "frozen-pack",
        line_items: [
          {
            name: `${pack.name}: ${flavorNote}`,
            quantity: "1",
            note: flavorNote,
            base_price_money: { amount: pack.cents, currency: "USD" },
          },
        ],
      },
      checkout_options: {
        ask_for_shipping_address: false,
        redirect_url: `${origin}/#order-thanks`,
      },
      payment_note: `Frozen pack pickup Saturday: ${flavorNote}`,
    }),
  })

  const data: any = await res.json().catch(() => ({}))
  const url = data?.payment_link?.url
  if (!res.ok || typeof url !== "string") {
    console.error("Square payment link failed", res.status, JSON.stringify(data?.errors ?? data))
    return fail("Checkout is having trouble right now.", 502)
  }
  return Response.json({ url })
}

export const config = { path: "/api/checkout", method: ["GET", "POST"] }
