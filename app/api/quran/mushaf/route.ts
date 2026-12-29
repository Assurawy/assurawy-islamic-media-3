import { NextRequest, NextResponse } from "next/server";
import { fetchQuranContent } from "@/lib/quran-foundation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const pageNumber = Number(req.nextUrl.searchParams.get("page") || "1");
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
    return NextResponse.json({ error: "Mushaf page must be between 1 and 604." }, { status: 400 });
  }
  try {
    const params = new URLSearchParams({
      fields: "text_uthmani,page_number,juz_number,chapter_id",
      mushaf: "2",
      per_page: "50",
    });
    const data = await fetchQuranContent("/verses/by_page/" + pageNumber, params);
    return NextResponse.json(data, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Mushaf content is temporarily unavailable.";
    const status = message.includes("not configured") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
