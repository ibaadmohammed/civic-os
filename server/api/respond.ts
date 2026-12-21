import "server-only";

import { NextResponse } from "next/server";
import type { ApiErrorResponse, ApiSuccess } from "@/lib/api/response";

export function ok<T>(
  data: T,
  message = "OK",
  status = 200,
): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ status, message, data }, { status });
}

export function fail(
  message: string,
  status = 500,
  data?: unknown,
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      status,
      message,
      ...(data === undefined ? {} : { data }),
    },
    { status },
  );
}
