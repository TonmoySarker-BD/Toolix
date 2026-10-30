import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt =
  "Toolix — Universal 4K Video & 320kbps MP3 Audio Downloader by Tonmoy Sarker";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#06070b",
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(124, 58, 237, 0.35), transparent 45%), radial-gradient(circle at 80% 80%, rgba(6, 182, 212, 0.30), transparent 45%)",
          padding: "64px 72px",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #7c3aed, #06b6d4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                fontWeight: 900,
              }}
            >
              T
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "34px", fontWeight: 800 }}>Toolix</span>
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                tool.tonmoy.app
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: "9999px",
              border: "1px solid rgba(139, 92, 246, 0.45)",
              backgroundColor: "rgba(139, 92, 246, 0.15)",
              padding: "10px 22px",
              fontSize: "18px",
              color: "#ddd6fe",
              fontWeight: 600,
            }}
          >
            YouTube • Facebook • Instagram • TikTok • 1,000+ Sites
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            marginTop: "20px",
          }}
        >
          <div
            style={{
              fontSize: "64px",
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
            }}
          >
            Universal 4K Video & 320kbps MP3 Downloader
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#cbd5e1",
              lineHeight: 1.4,
              maxWidth: "960px",
            }}
          >
            Extract high-definition MP4 videos, Reels, Shorts, and studio-grade
            audio streams instantly with automatic FFmpeg muxing.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255, 255, 255, 0.12)",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <span style={{ fontSize: "20px", color: "#94a3b8" }}>
              Designed & Engineered by
            </span>
            <span
              style={{
                fontSize: "22px",
                fontWeight: 800,
                color: "#38bdf8",
              }}
            >
              Tonmoy Sarker
            </span>
            <span style={{ fontSize: "20px", color: "#64748b" }}>•</span>
            <span
              style={{
                fontSize: "20px",
                fontWeight: 600,
                color: "#e2e8f0",
              }}
            >
              tonmoysarker.com
            </span>
          </div>

          <div
            style={{
              fontSize: "18px",
              fontWeight: 700,
              color: "#a78bfa",
            }}
          >
            Full Stack Web Developer
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
