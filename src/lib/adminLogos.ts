import { dbConnect } from "@/lib/mongodb";
import { TeamLogoModel } from "@/models/TeamLogo";

/** Ids of the club and league logos that are already stored (see models/TeamLogo). */
export async function getStoredLogoIds(): Promise<string[]> {
  await dbConnect();
  const logos = await TeamLogoModel.find({})
    .select("logoId")
    .lean<{ logoId: string }[]>();
  return logos.map((logo) => logo.logoId);
}
