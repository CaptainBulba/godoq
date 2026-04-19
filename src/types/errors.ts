export type ErrorPayload<TCode extends string = string> = {
  code: TCode;
  message: string;
  status?: number;
  context?: Record<string, unknown>;
};
