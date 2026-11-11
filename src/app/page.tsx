import React from "react";
import { Navbar } from "@/components/Navbar";
import { MediaWorkspace } from "@/components/MediaWorkspace";
import { SupportedPlatformsSection } from "@/components/SupportedPlatformsSection";
import { FeaturesAndFaq, SiteFooter } from "@/components/FeaturesAndFaq";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";

export default function HomePage() {
  return (
    <div id="top" className="relative min-h-screen overflow-x-hidden bg-[#06070b]">
      <AnalyticsTracker />
      {/* Ambient Glows & Geometric Grid Pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: [
              "radial-gradient(ellipse 80% 50% at 50% -15%, rgba(109, 40, 217, 0.24), transparent 70%)",
              "radial-gradient(circle at 85% 60%, rgba(14, 116, 144, 0.14), transparent 45%)",
              "radial-gradient(circle at 15% 45%, rgba(190, 18, 60, 0.10), transparent 45%)",
            ].join(", "),
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      {/* Top-Level Semantic Landmarks: Header, Main, Footer */}
      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />
        <main id="main-content" className="flex flex-1 flex-col">
          <MediaWorkspace />
          <SupportedPlatformsSection />
          <FeaturesAndFaq />
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}
