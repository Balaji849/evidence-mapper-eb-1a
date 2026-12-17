import { z } from "zod";

export const WORKSPACE_ROLES = ["client", "manager"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const ACHIEVEMENT_MIN_LENGTH = 20;
export const ACHIEVEMENT_MAX_LENGTH = 2000;

export const CriterionSchema = z.object({
  id: z.number().int().min(1).max(10),
  title: z.string().min(1),
  summary: z.string().min(1),
  typicalProof: z.array(z.string().min(1)).min(1),
});

export const CriteriaFileSchema = z.object({
  disclaimer: z.string().min(1),
  isSummaryOnly: z.literal(true),
  criteria: z.array(CriterionSchema).length(10),
});

export const AnalyzeRequestSchema = z.object({
  achievementText: z
    .string()
    .trim()
    .min(
      ACHIEVEMENT_MIN_LENGTH,
      `Achievement must be at least ${ACHIEVEMENT_MIN_LENGTH} characters.`
    )
    .max(
      ACHIEVEMENT_MAX_LENGTH,
      `Achievement must be at most ${ACHIEVEMENT_MAX_LENGTH} characters.`
    ),
});

export const ConfidenceSchema = z.enum(["low", "medium", "high"]);

export const REVIEW_THRESHOLD = 0.7;
export const ScoreSchema = z.number().min(0).max(1);
export const AlertSchema = z.enum(["queued", "accepted", "failed", "unconfigured"]);

export const AiAnalysisResultSchema = z.object({
  contribution: z.string().trim().min(1).max(2000).optional(),
  criterionId: z.number().int().min(1).max(10).nullable(),
  reason: z.string().trim().min(1),
  missingEvidence: z.array(z.string().trim().min(1)),
  confidenceScore: ScoreSchema,
});

export const ENTRY_STATUSES = [
  "Needs proof",
  "Ready for review",
  "Rejected",
] as const;

export const EntryStatusSchema = z.enum(ENTRY_STATUSES);

export const UploadedFileMetaSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  fileType: z.string().trim().min(1).max(128),
  uploadedAt: z.string().datetime(),
});

export const ProofItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1),
  files: z.array(UploadedFileMetaSchema),
});

export const ProfileSchema = z.object({
  name: z.string().trim().max(80),
  field: z.string().trim().max(100),
});
export type ApplicantProfile = z.infer<typeof ProfileSchema>;

export const EvidenceEntrySchema = z.object({
  contribution: z.string().optional(),
  applicantRef: z.string().optional(),
  profile: ProfileSchema.optional(),
  reviewedAt: z.string().datetime().optional(),
  reminderSentAt: z.string().datetime().optional(),
  alertStartedAt: z.string().datetime().optional(),
  alertAcceptedAt: z.string().datetime().optional(),
  demoEntry: z.boolean().optional(),
  id: z.string().min(1),
  achievementText: z.string().min(ACHIEVEMENT_MIN_LENGTH).max(ACHIEVEMENT_MAX_LENGTH),
  criterionId: z.number().int().min(1).max(10).nullable(),
  criterionTitle: z.string().nullable(),
  reason: z.string().min(1),
  confidence: ConfidenceSchema,
  confidenceScore: ScoreSchema.optional(),
  managerAlert: AlertSchema.optional(),
  proofItems: z.array(ProofItemSchema),
  status: EntryStatusSchema,
  managerNote: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const CreateEntryRequestSchema = z.object({
  achievementText: AnalyzeRequestSchema.shape.achievementText,
  consent: z.literal(true),
  requestId: z.string().regex(/^[0-9a-f]{24}$/),
});

export const PatchEntryRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("attach_file"),
    proofItemId: z.string().min(1),
    fileName: z.string().trim().min(1).max(255),
    fileType: z.string().trim().min(1).max(128),
  }),
  z.object({
    action: z.literal("update_review"),
    status: EntryStatusSchema,
    managerNote: z.string().trim().max(2000),
  }),
]);

export type Criterion = z.infer<typeof CriterionSchema>;
export type CriteriaFile = z.infer<typeof CriteriaFileSchema>;
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type Confidence = z.infer<typeof ConfidenceSchema>;
export type AiAnalysisResult = z.infer<typeof AiAnalysisResultSchema>;
export type EntryStatus = z.infer<typeof EntryStatusSchema>;
export type UploadedFileMeta = z.infer<typeof UploadedFileMetaSchema>;
export type ProofItem = z.infer<typeof ProofItemSchema>;
export type EvidenceEntryDTO = z.infer<typeof EvidenceEntrySchema>;
export type CreateEntryRequest = z.infer<typeof CreateEntryRequestSchema>;
export type PatchEntryRequest = z.infer<typeof PatchEntryRequestSchema>;
