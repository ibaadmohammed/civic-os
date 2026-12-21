import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { getCitizenRewards } from "@/server/services/rewards";

export async function GET() {
  try {
    const session = await requireServerSession();

    if (!session?.user?.id) {
      return fail("Unauthorized", 401);
    }

    const user = session.user as {
      id: string;
      role?: string;
    };

    if (user.role !== "CITIZEN") {
      return fail("Rewards are available to citizens only", 403);
    }

    const data = await getCitizenRewards(user.id);
    if (!data) {
      return fail("Citizen account not found", 404);
    }

    return ok(data, "Rewards loaded");
  } catch (error) {
    console.error("Rewards API error:", error);
    return fail("Unable to load rewards information", 500);
  }
}
