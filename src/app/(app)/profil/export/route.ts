import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";

/** Exporterar all data som tillhör den inloggade användaren. */
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return new NextResponse("Inte inloggad", { status: 401 });

  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return new NextResponse("Exporten misslyckades", { status: 500 });

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="gameplan-gym-mina-data-${todayISO()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
