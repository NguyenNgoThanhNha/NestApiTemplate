/** Vi phạm quy tắc nghiệp vụ trong domain (ProblemDetailsFilter map sang HTTP 409). */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}
