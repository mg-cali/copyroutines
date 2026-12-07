/** Newsletter collection is parked. Do not parse or persist email addresses. */
export async function POST() {
  return Response.json({ ok: false, error: "Newsletter signup is paused. No address was saved." }, { status: 410, headers: { "Cache-Control": "no-store" } });
}

