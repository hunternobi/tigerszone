import { Schema, models, model, type Document } from "mongoose";

export interface TeamLogoDocument extends Document {
  /** Team id from lib/teams ("eisbaeren-berlin") or "penny-del". */
  logoId: string;
  contentType: string;
  data: Buffer;
  updatedAt: Date;
}

// The club and league logos for the Spieltagstipp story. They live here instead of in /public: files in /public
// (and in the public GitHub project) can be downloaded by anybody, these can only be read by admins.
const teamLogoSchema = new Schema<TeamLogoDocument>(
  {
    logoId: { type: String, required: true, unique: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

export const TeamLogoModel =
  models.TeamLogo || model<TeamLogoDocument>("TeamLogo", teamLogoSchema);
