import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const BASE_DIR = path.resolve(
  process.cwd(),
  "..",
  "TOEIC",
  "ETS 2026 BẢN FULL"
);

const FILE_MAP: Record<string, string> = {
  transcript_vi: "Transcript_VI.pdf",
  listening: "Listening.pdf",
  reading: "Reading.pdf",
  reading_vi: "Reading_VI.pdf",
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const test = searchParams.get("test") ?? "01";
  const type = searchParams.get("type") ?? "transcript_vi";

  if (!/^(0[1-9]|10)$/.test(test) || !FILE_MAP[type]) {
    return NextResponse.json({ error: "Invalid test or type" }, { status: 400 });
  }

  const filePath = path.join(BASE_DIR, `Test ${test}`, FILE_MAP[type]);

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "PDF file not found" }, { status: 404 });
  }

  const fileBuffer = fs.readFileSync(filePath);
  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${FILE_MAP[type]}"`,
      "Content-Length": String(fileBuffer.length),
    },
  });
}
