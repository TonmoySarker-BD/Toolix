import React from "react";
import { MediaWorkspace } from "@/components/MediaWorkspace";
import { SupportedPlatformsSection } from "@/components/SupportedPlatformsSection";
import { FeaturesAndFaq } from "@/components/FeaturesAndFaq";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#06070b]">
      {/* Ambient Glassmorphic Mesh Glows */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[860px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/20 via-indigo-600/15 to-cyan-500/15 blur-[130px]" />
        <div className="absolute top-[38%] -left-48 h-[420px] w-[420px] rounded-full bg-rose-600/10 blur-[130px]" />
        <div className="absolute top-[55%] -right-48 h-[460px] w-[460px] rounded-full bg-cyan-500/10 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex min-h-screen flex-col">
        <MediaWorkspace />
        <SupportedPlatformsSection />
        <FeaturesAndFaq />
      </div>
    </main>
  );
}
