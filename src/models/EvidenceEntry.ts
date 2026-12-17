import { createHash } from "node:crypto";
import { model, models, Schema, type Model, type Types } from "mongoose";
import {
  AlertSchema,
  ACHIEVEMENT_MAX_LENGTH,
  ACHIEVEMENT_MIN_LENGTH,
  ENTRY_STATUSES,
  type EvidenceEntryDTO,
  type ProofItem,
  type UploadedFileMeta,
} from "@/lib/schemas";

type FileMetadata = Omit<UploadedFileMeta, "uploadedAt"> & { uploadedAt: Date };
type EvidenceProofItem = Omit<ProofItem, "files"> & { files: FileMetadata[] };
type EvidenceEntry = Omit<EvidenceEntryDTO, "id" | "proofItems" | "createdAt" | "updatedAt" | "reviewedAt" | "reminderSentAt" | "alertStartedAt" | "alertAcceptedAt" | "applicantRef" | "profile"> & {
  _id: Types.ObjectId;
  workspaceId?: string;
  reviewWorkspaceId?: string;
  analysisConsentAt?: Date;
  demoEntry?: boolean;
  reviewedAt?: Date;
  reminderSentAt?: Date;
  alertStartedAt?: Date;
  alertAcceptedAt?: Date;
  retryAt?: Date;
  proofItems: EvidenceProofItem[];
  createdAt: Date;
  updatedAt: Date;
};

const fileMetadataSchema = new Schema<FileMetadata>({
  fileName: { type: String, required: true, trim: true, maxlength: 255 },
  fileType: { type: String, required: true, trim: true, maxlength: 128 },
  uploadedAt: { type: Date, required: true },
}, { _id: false });

const proofItemSchema = new Schema<EvidenceProofItem>({
  id: { type: String, required: true },
  label: { type: String, required: true, trim: true },
  files: { type: [fileMetadataSchema], default: [] },
}, { _id: false, id: false });

const evidenceEntrySchema = new Schema<EvidenceEntry>({
  workspaceId: { type: String },
  reviewWorkspaceId: { type: String, index: true, sparse: true },
  analysisConsentAt: { type: Date },
  contribution: String,
  demoEntry: Boolean,
  reviewedAt: Date,
  reminderSentAt: Date,
  achievementText: {
    type: String,
    required: true,
    trim: true,
    minlength: ACHIEVEMENT_MIN_LENGTH,
    maxlength: ACHIEVEMENT_MAX_LENGTH,
  },
  criterionId: {
    type: Number,
    min: 1,
    max: 10,
    default: null,
    validate: (value: number | null) => value === null || Number.isInteger(value),
  },
  criterionTitle: { type: String, default: null },
  reason: { type: String, required: true, trim: true },
  confidence: { type: String, enum: ["low", "medium", "high"] as const, required: true },
  confidenceScore: { type: Number, min: 0, max: 1 },
  managerAlert: { type: String, enum: AlertSchema.options },
  alertStartedAt: Date,
  alertAcceptedAt: Date,
  retryAt: Date,
  proofItems: { type: [proofItemSchema], default: [] },
  status: { type: String, enum: ENTRY_STATUSES, required: true, default: "Needs proof" },
  managerNote: { type: String, trim: true, maxlength: 2000, default: "" },
}, { timestamps: true });

evidenceEntrySchema.index({ retryAt: 1 }, { sparse: true });
evidenceEntrySchema.index({ workspaceId: 1, createdAt: -1, _id: -1 });

export const EvidenceEntryModel = (models.EvidenceEntry as Model<EvidenceEntry> | undefined)
  ?? model<EvidenceEntry>("EvidenceEntry", evidenceEntrySchema);

export function toEvidenceEntryDTO(entry: EvidenceEntry): EvidenceEntryDTO {
  return {
    id: entry._id.toString(),
    applicantRef: entry.workspaceId ? createHash("sha256").update(entry.workspaceId).digest("hex").slice(0, 12) : undefined,
    reviewedAt: entry.reviewedAt?.toISOString(),
    reminderSentAt: entry.reminderSentAt?.toISOString(),
    alertStartedAt: entry.alertStartedAt?.toISOString(),
    alertAcceptedAt: entry.alertAcceptedAt?.toISOString(),
    demoEntry: entry.demoEntry,
    achievementText: entry.achievementText,
    contribution: entry.contribution,
    criterionId: entry.criterionId ?? null,
    criterionTitle: entry.criterionTitle ?? null,
    reason: entry.reason,
    confidence: entry.confidence,
    confidenceScore: entry.confidenceScore,
    managerAlert: entry.managerAlert,
    proofItems: entry.proofItems.map(({ id, label, files }) => ({
      id,
      label,
      files: files.map(({ fileName, fileType, uploadedAt }) => ({
        fileName,
        fileType,
        uploadedAt: uploadedAt.toISOString(),
      })),
    })),
    status: entry.status,
    managerNote: entry.managerNote,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}
