import { NextResponse } from "next/server";

const KINDWISE_URL =
  "https://crop.kindwise.com/api/v1/identification?details=taxonomy,wiki_url";

export async function POST(request: Request) {
  const apiKey = process.env.CROP_HEALTH_API_KEY;
  if (!apiKey?.trim()) {
    return NextResponse.json(
      { error: "Crop health API is not configured (missing CROP_HEALTH_API_KEY)." },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data with a file field." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json(
      { error: "No image file provided. Use field name \"file\"." },
      { status: 400 }
    );
  }

  const mime = file.type || "image/jpeg";
  if (!mime.startsWith("image/")) {
    return NextResponse.json(
      { error: "File must be an image (JPEG, PNG, WebP, etc.)." },
      { status: 400 }
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const b64 = buf.toString("base64");

  const upstream = await fetch(KINDWISE_URL, {
    method: "POST",
    headers: {
      "Api-Key": apiKey.trim(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ images: [b64] }),
  });

  let data: unknown;
  try {
    data = await upstream.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid response from crop health service." },
      { status: 502 }
    );
  }

  if (!upstream.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof (data as { message: unknown }).message === "string"
        ? (data as { message: string }).message
        : upstream.statusText;
    return NextResponse.json(
      { error: message, details: data },
      { status: upstream.status >= 400 ? upstream.status : 502 }
    );
  }

  return NextResponse.json(data);
}
