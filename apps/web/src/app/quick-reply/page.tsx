// The standalone quick reply (pay-and-quick-reply D5): for a recruiter who writes about a role
// Job Radar does not have.
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { QuickReply } from "@/components/reply/quick-reply";
import { readPreferences } from "@/lib/profile";
import { quickReplyProps } from "@/lib/quick-reply";

export const metadata: Metadata = { title: "Quick reply" };

export default function QuickReplyPage() {
  const { prefs } = readPreferences();
  return (
    <>
      <PageHeader
        title="Quick reply"
        description="Answer a recruiter's first questions from your profile. Nothing is sent: you copy it."
      />
      <div className="max-w-3xl">
        <QuickReply {...quickReplyProps(prefs, null)} />
      </div>
    </>
  );
}
