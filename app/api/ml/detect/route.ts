
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const mlServiceUrl = process.env.ML_SERVICE_URL;

    if (!mlServiceUrl) {
      return NextResponse.json(
        { error: "ML_SERVICE_URL is not configured." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const image = formData.get("image");

    if (!(image instanceof File)) {
      return NextResponse.json(
        { error: "An image file is required." },
        { status: 400 }
      );
    }

    const mlFormData = new FormData();
    mlFormData.append("image", image, image.name);

    const mlResponse = await fetch(
      `${mlServiceUrl.replace(/\/$/, "")}/detect`,
      {
        method: "POST",
        body: mlFormData,
        cache: "no-store",
      }
    );

    const responseText = await mlResponse.text();

    let result: unknown;

    try {
      result = JSON.parse(responseText);
    } catch {
      return NextResponse.json(
        { error: "The ML service returned an invalid response." },
        { status: 502 }
      );
    }

    return NextResponse.json(result, {
      status: mlResponse.status,
    });
  } catch (error) {
    console.error("ML detection proxy error:", error);

    return NextResponse.json(
      { error: "Unable to connect to the ML detection service." },
      { status: 502 }
    );
  }
}
