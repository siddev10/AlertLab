// Only use fixed, public messages here, never exception or request text.
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
