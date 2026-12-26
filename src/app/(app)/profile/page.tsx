import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Profile } from "./Profile";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Profile | Invoice Desk",
    description: "Your account and your data: save, open, sign out or delete.",
    path: "/profile/",
    locale: "en",
  }),
  robots: { index: false },
};

export default function ProfilePage() {
  return <Profile />;
}
