export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function unauthorized(message = "Нужна авторизация"): AppError {
  return new AppError(message, 401, "unauthorized");
}

export function forbidden(message = "Недостаточно прав"): AppError {
  return new AppError(message, 403, "forbidden");
}

export function notFound(message = "Не найдено"): AppError {
  return new AppError(message, 404, "not_found");
}

export function badRequest(message: string): AppError {
  return new AppError(message, 400, "bad_request");
}

export function conflict(message: string): AppError {
  return new AppError(message, 409, "conflict");
}
