import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { bangkokDate, festivalOn, type ThemeSettings } from "@/lib/festivals/calendar";
import { themeSettingsSchema } from "@/lib/festivals/schema";
import { readThemeSettings, saveThemeSettings } from "@/lib/festivals/settings";
import { firstIssue } from "@/lib/products/schema";

/** Today comes from the server, so the page and the site agree whatever the admin's clock says. */
const answer = (settings: ThemeSettings) => {
  const today = bangkokDate();
  return { settings, today, showing: festivalOn(settings, today) };
};

/**
 * GET /api/admin/themes — the festival theme settings and what shows today.
 * PUT /api/admin/themes — replace them.
 */
export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    return NextResponse.json(answer(await readThemeSettings()));
  } catch (error) {
    console.error("[admin/themes] GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const parsed = themeSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  try {
    await saveThemeSettings(parsed.data);
  } catch (error) {
    console.error("[admin/themes] PUT error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  // The root layout carries the dates in every page, so every page is rebuilt.
  // Saved but not refreshed is a warning, not a failure: the next deploy catches up.
  let refreshed = true;
  try {
    revalidatePath("/", "layout");
  } catch (error) {
    refreshed = false;
    console.warn("[admin/themes] pages not revalidated:", error instanceof Error ? error.message : error);
  }
  return NextResponse.json({ ...answer(parsed.data), refreshed });
}
