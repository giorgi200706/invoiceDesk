import { ImageResponse } from "next/og";

const MARK = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" fill="none"><defs><linearGradient id="g" x1="6" y1="2" x2="42" y2="46" gradientUnits="userSpaceOnUse"><stop stop-color="#2563eb"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><path d="M12 4h17l9 9v28.5a2.5 2.5 0 0 1-2.5 2.5h-23.5A2.5 2.5 0 0 1 9.5 41.5V6.5A2.5 2.5 0 0 1 12 4Z" fill="url(#g)"/><path d="M29 4v7.5a1.5 1.5 0 0 0 1.5 1.5H38" fill="#fff" fill-opacity=".35"/><path d="M17 27.5l5 5 9.5-10.5" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const MARK_URI = "data:image/svg+xml;base64," + Buffer.from(MARK).toString("base64");

// Static export: rendered once at build time into out/og.png (a real .png so GitHub Pages serves image/png).
export const dynamic = "force-static";

// Latin only on purpose: the built-in OG font has no Georgian glyphs.
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 90,
          color: "#fff",
          background: "linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div style={{ display: "flex", background: "#fff", borderRadius: 36, padding: 22 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={MARK_URI} width={110} height={110} alt="" />
          </div>
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>Invoice Desk</div>
        </div>
        <div style={{ marginTop: 56, fontSize: 56, fontWeight: 600 }}>Free invoice generator for Georgia</div>
        <div style={{ marginTop: 20, fontSize: 36, opacity: 0.9 }}>PDF and print · amount in words · sign-up optional</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
