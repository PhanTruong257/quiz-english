import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const AUDIO_BASE_DIR = path.resolve(
  process.cwd(),
  "..",
  "TOEIC",
  "ETS 2026 BẢN FULL"
);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const test = searchParams.get("test") ?? "01";
  const track = searchParams.get("track") ?? "01";

  if (!/^(0[1-9]|10)$/.test(test) || !/^(0[1-9]|[1-4][0-9]|5[0-4])$/.test(track)) {
    return NextResponse.json({ error: "Invalid test or track" }, { status: 400 });
  }

  const filePath = path.join(
    AUDIO_BASE_DIR,
    `Test ${test}`,
    "Audio",
    `E26-T${test}-${track}.mp3`
  );

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Audio file not found" }, { status: 404 });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = request.headers.get("range");

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;
    const stream = fs.createReadStream(filePath, { start, end });

    return new NextResponse(stream as unknown as ReadableStream, {
      status: 206,
      headers: {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Type": "audio/mpeg",
      },
    });
  }

  const stream = fs.createReadStream(filePath);
  return new NextResponse(stream as unknown as ReadableStream, {
    status: 200,
    headers: {
      "Content-Length": String(fileSize),
      "Content-Type": "audio/mpeg",
      "Accept-Ranges": "bytes",
    },
  });
}
