// The quick reply's starting values for an offer, or for no offer (pay-and-quick-reply D3, D4).
import type { Preferences } from "@job-radar/core";
import { payScenario, replyLanguage } from "@job-radar/core/reply";
import type { QuickReplyProps } from "@/components/reply/quick-reply";

export function quickReplyProps(
  prefs: Preferences | null,
  offer: {
    engagementType: string | null;
    market: string | null;
    location: string | null;
    description: string | null;
    cvVariant: string | null;
  } | null,
): QuickReplyProps {
  const contract = offer
    ? offer.engagementType === "contract" || offer.engagementType === "freelance"
    : false;
  return {
    pay: prefs?.pay ?? {},
    facts: prefs?.reply ?? {},
    cvVariant: offer?.cvVariant ?? null,
    contract,
    employeeScenario: payScenario({
      contract: false,
      market: offer?.market ?? null,
      location: offer?.location ?? null,
    }),
    language: replyLanguage(offer?.description),
  };
}
