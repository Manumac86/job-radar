import {
  LlmCapReachedError,
  LlmUnavailableError,
  MASTER_CV_ID,
  bankHash,
  checkCv,
  cvCheckHash,
  draftApplication,
  suggestStories,
  draftOutreach,
  type OutreachAudienceKind,
  type CompanyProfile,
  type LlmBudget,
  type LlmClient,
} from "@job-radar/core";
import {
  createDraft,
  saveCvCheck,
  type CvCheckRow,
  saveStorySuggestions,
  storySuggestionsFor,
  type StorySuggestionRow,
  createOutreachDraft,
  getCompany,
  latestOutreachDraft,
  type OutreachDraft,
  currentCompanyResearch,
  getOffer,
  latestDraft,
  scoreHistory,
  type Db,
  type Draft,
} from "@job-radar/db";
import PQueue from "p-queue";
import { errorMessage, log } from "../log";
import type { ProfileService } from "../profile-service";
import { offerForLlm } from "../scoring/service";

export class DraftError extends Error {
  override readonly name = "DraftError";
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Drafts are generated one at a time with the stronger model (design D3). */
export class DraftService {
  private readonly queue = new PQueue({ concurrency: 1 });

  constructor(
    private readonly deps: {
      db: Db;
      profile: ProfileService;
      client: LlmClient;
      budget: LlmBudget;
    },
  ) {}

  /**
   * `cvVariantId`: the CV version to write for; defaults to the offer's recommended variant.
   * "master" (or no variants) writes for the master CV.
   */
  async generate(
    offerId: number,
    options: { instruction?: string | null; cvVariantId?: string | null } = {},
  ): Promise<Draft> {
    return this.queue.add(async () => {
      const { db } = this.deps;
      const offer = getOffer(db, offerId);
      if (!offer) throw new DraftError("Offer not found", 404);
      const profile = this.deps.profile.get();
      if (!profile) throw new DraftError("Profile is invalid; fix it in Settings first", 409);
      const previous = latestDraft(db, offerId);
      const score = scoreHistory(db, offerId)[0];
      const research = offer.companyId ? currentCompanyResearch(db, offer.companyId) : undefined;
      const wanted = options.cvVariantId ?? score?.recommendedCv ?? null;
      const variant =
        wanted && wanted !== MASTER_CV_ID
          ? (profile.variants ?? []).find((v) => v.id === wanted)
          : undefined;
      if (options.cvVariantId && options.cvVariantId !== MASTER_CV_ID && !variant)
        throw new DraftError(`No CV variant "${options.cvVariantId}"`, 400);
      try {
        const res = await draftApplication(
          { client: this.deps.client, budget: this.deps.budget },
          profile,
          offerForLlm(offer),
          {
            instruction: options.instruction ?? null,
            previousMessage: options.instruction ? (previous?.message ?? null) : null,
            serviceLines: score?.serviceLines ?? [],
            company:
              research?.profile && research.finishedAt
                ? {
                    profile: research.profile as unknown as CompanyProfile,
                    researchedAt: research.finishedAt,
                  }
                : null,
            cvVariant: variant ?? null,
          },
        );
        return createDraft(db, {
          offerId,
          message: res.draft.message,
          screeningAnswers: res.draft.screening_answers,
          suggestedRate: res.draft.suggested_rate,
          verifyBeforeSending: res.draft.verify_before_sending,
          companyFactsUsed: res.draft.company_facts_used,
          // Claims about the owner with the CV line behind each (cited-generated-text D4).
          claims: res.draft.claims,
          instruction: options.instruction ?? null,
          cvVariant: variant?.id ?? ((profile.variants ?? []).length ? MASTER_CV_ID : null),
          cvVariantName: variant?.name ?? ((profile.variants ?? []).length ? "Master CV" : null),
          model: res.model,
        });
      } catch (err) {
        if (err instanceof LlmCapReachedError) throw new DraftError(err.message, 429);
        if (err instanceof LlmUnavailableError) throw new DraftError(err.message, 503);
        throw new DraftError(`Draft generation failed: ${errorMessage(err)}`, 502);
      }
    });
  }

  /**
   * An outreach draft for a company, with or without one of its offers (company-people-outreach
   * D5, D6). Same queue and daily drafts cap as application drafts; no person is in the prompt.
   */
  async generateOutreach(
    companyId: number,
    options: {
      audience: OutreachAudienceKind;
      offerId?: number | null;
      instruction?: string | null;
    },
  ): Promise<OutreachDraft> {
    return this.queue.add(async () => {
      const { db } = this.deps;
      const company = getCompany(db, companyId);
      if (!company) throw new DraftError("Company not found", 404);
      const offer = options.offerId ? getOffer(db, options.offerId) : undefined;
      if (options.offerId && (!offer || offer.companyId !== companyId))
        throw new DraftError("That offer is not at this company", 400);
      const profile = this.deps.profile.get();
      if (!profile) throw new DraftError("Profile is invalid; fix it in Settings first", 409);
      const research = currentCompanyResearch(db, companyId);
      const previous = options.instruction
        ? latestOutreachDraft(db, companyId, offer?.id ?? null, options.audience)
        : undefined;
      try {
        const res = await draftOutreach(
          { client: this.deps.client, budget: this.deps.budget },
          profile,
          {
            audience: options.audience,
            companyName: company.name,
            company:
              research?.profile && research.finishedAt
                ? {
                    profile: research.profile as unknown as CompanyProfile,
                    researchedAt: research.finishedAt,
                  }
                : null,
            offer: offer ? offerForLlm(offer) : null,
            instruction: options.instruction ?? null,
            previous: previous
              ? { connectionNote: previous.connectionNote, message: previous.message }
              : null,
          },
        );
        return createOutreachDraft(db, {
          companyId,
          offerId: offer?.id ?? null,
          audience: options.audience,
          connectionNote: res.connectionNote,
          message: res.message,
          verify: res.verify,
          shortened: res.shortened,
          instruction: options.instruction ?? null,
          model: res.model,
        });
      } catch (err) {
        if (err instanceof LlmCapReachedError) throw new DraftError(err.message, 429);
        if (err instanceof LlmUnavailableError) throw new DraftError(err.message, 503);
        throw new DraftError(`Draft generation failed: ${errorMessage(err)}`, 502);
      }
    });
  }

  /**
   * Stories from the owner's bank for an offer (interview-story-bank D2, D3): one drafting call,
   * in the drafts cap. `onlyIfMissing` (the shortlist and interview-stage triggers) keeps
   * existing suggestions, current or not; "Suggest" and "Suggest again" always ask.
   * Returns null when the bank is empty: no call is made.
   */
  async suggestStoriesFor(
    offerId: number,
    options: { onlyIfMissing?: boolean } = {},
  ): Promise<StorySuggestionRow | null> {
    return this.queue.add(async () => {
      const { db } = this.deps;
      const offer = getOffer(db, offerId);
      if (!offer) throw new DraftError("Offer not found", 404);
      const profile = this.deps.profile.get();
      if (!profile) throw new DraftError("Profile is invalid; fix it in Settings first", 409);
      const bank = profile.interview ?? { stories: [], careerAnswers: [], questions: [] };
      if (!bank.stories.length) return null;
      const hash = bankHash(bank.stories);
      if (options.onlyIfMissing && storySuggestionsFor(db, offerId, hash)) return null;
      const score = scoreHistory(db, offerId)[0];
      try {
        const res = await suggestStories(
          { client: this.deps.client, budget: this.deps.budget },
          profile,
          bank,
          {
            title: offer.title,
            mustHaves: (score?.criticalRequirements ?? []).map((r) => r.requirement),
            description: offer.description ?? "",
          },
        );
        return saveStorySuggestions(db, {
          offerId,
          items: res.suggestions,
          bankHash: hash,
          model: res.model,
        });
      } catch (err) {
        if (err instanceof LlmCapReachedError) throw new DraftError(err.message, 429);
        if (err instanceof LlmUnavailableError) throw new DraftError(err.message, 503);
        throw new DraftError(`Story suggestions failed: ${errorMessage(err)}`, 502);
      }
    });
  }

  /**
   * Checks the master CV ("master") or a variant (cv-checks D2–D5): one drafting call, in the
   * drafts cap, run only when the owner asks. When the cap is reached the deterministic list is
   * still saved and shown. The CV, the variants and the stories are never changed.
   */
  async checkCvDocument(documentId: string): Promise<CvCheckRow> {
    return this.queue.add(async () => {
      const profile = this.deps.profile.get();
      if (!profile) throw new DraftError("Profile is invalid; fix it in Settings first", 409);
      const variant =
        documentId === MASTER_CV_ID
          ? null
          : (profile.variants ?? []).find((v) => v.id === documentId);
      if (documentId !== MASTER_CV_ID && !variant) throw new DraftError("CV not found", 404);
      const text = variant ? variant.text : profile.cv;
      const stories = profile.interview?.stories ?? [];
      try {
        const result = await checkCv(
          { client: this.deps.client, budget: this.deps.budget },
          {
            documentId,
            text,
            master: profile.cv,
            stories,
            model: profile.preferences.scoring.models.drafting,
          },
        );
        return saveCvCheck(this.deps.db, {
          documentId,
          inputHash: cvCheckHash(text, profile.cv, stories),
          result,
        });
      } catch (err) {
        if (err instanceof LlmUnavailableError) throw new DraftError(err.message, 503);
        throw new DraftError(`CV check failed: ${errorMessage(err)}`, 502);
      }
    });
  }

  /** Strong matches get a draft automatically, once (application-drafts spec). */
  async autoDraft(offerId: number): Promise<Draft | null> {
    if (latestDraft(this.deps.db, offerId)) return null;
    try {
      return await this.generate(offerId);
    } catch (err) {
      log.warn("auto-draft skipped", { offerId, error: errorMessage(err) });
      return null;
    }
  }

  async idle(): Promise<void> {
    await this.queue.onIdle();
  }
}
