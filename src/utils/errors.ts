export type ErrorCode =
  | "forbidden"
  | "not_found"
  | "invalid_request"
  | "needs_clarification";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const forbidden = (message = "Access denied.") =>
  new AppError("forbidden", message);

export const notFound = (message = "Resource not found.") =>
  new AppError("not_found", message);

export const invalidRequest = (message: string) =>
  new AppError("invalid_request", message);

export const needsClarification = (message: string) =>
  new AppError("needs_clarification", message);
