import { NextRequest, NextResponse } from "next/server";
import { fetchQuranContent } from "@/lib/quran-foundation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const resource = req.nextUrl.searchParams.get("resource") || "chapters";
  try {
    if (resource === "chapters") {
      const params = new URLSearchParams({ language: "en" });
      const data = await fetchQuranContent("/chapters", params);
      return NextResponse.json(data, { headers: { "Cache-Control": "private, max-age=300" } });
    }
    if (resource === "verses") {
      const chapter = Number(req.nextUrl.searchParams.get("chapter"));
      const page = Number(req.nextUrl.searchParams.get("page") || "1");
      if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114 || !Number.isInteger(page) || page < 1) {
        return NextResponse.json({ error: "Choose a valid Surah and page." }, { status: 400 });
      }
      const params = new URLSearchParams({
        fields: "text_uthmani,page_number,juz_number",
        per_page: "50",
        page: String(page),
      });
      const data = await fetchQuranContent("/verses/by_chapter/" + chapter, params);
      return NextResponse.json(data, { headers: { "Cache-Control": "private, max-age=300" } });
    }
    return NextResponse.json({ error: "Unknown Mushaf resource." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Mushaf content is temporarily unavailable.";
    const status = message.includes("not configured") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
