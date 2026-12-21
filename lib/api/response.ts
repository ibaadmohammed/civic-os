export type ApiSuccess<T> = {
  status: number;
  message: string;
  data: T;
};

export type ApiErrorResponse = {
  status: number;
  message: string;
  data?: unknown;
};
