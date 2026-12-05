"use client";

import React from "react";
import dynamic from "next/dynamic";

const GlobalCommandPalette = dynamic(
  () => import("@/components/GlobalCommandPalette").then((mod) => mod.GlobalCommandPalette),
  { ssr: false }
);

const UniversalSearchModal = dynamic(
  () => import("@/components/UniversalSearchModal").then((mod) => mod.UniversalSearchModal),
  { ssr: false }
);

const CopilotDrawer = dynamic(
  () => import("@/components/nomo-ai/CopilotDrawer").then((mod) => mod.CopilotDrawer),
  { ssr: false }
);

export function ClientOverlays() {
  return (
    <>
      <GlobalCommandPalette />
      <UniversalSearchModal />
      <CopilotDrawer />
    </>
  );
}
