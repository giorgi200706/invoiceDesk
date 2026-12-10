import { LandingRoot, landingMetadata, landingViewport } from "@/landing/LandingRoot";

export const metadata = landingMetadata("en");
export const viewport = landingViewport;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <LandingRoot lang="en">{children}</LandingRoot>;
}
