import { NextResponse } from "next/server";
import { verifyApostilleNumber } from "@/lib/certificates";

export async function GET(
  _request: Request,
  context: { params: Promise<{ apostilleNumber: string }> }
) {
  const { apostilleNumber } = await context.params;
  const result = await verifyApostilleNumber(apostilleNumber);

  if (!result.configured) {
    return NextResponse.json(result, { status: 503 });
  }

  if (result.error) {
    return NextResponse.json(result, { status: 500 });
  }

  return NextResponse.json(result, { status: result.found ? 200 : 404 });
}
