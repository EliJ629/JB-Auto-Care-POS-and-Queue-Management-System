// Shared by the board (browser) and the server: the cancel reasons and the
// time limit for cancelling a car that is being washed.
export const CANCEL_LIMIT_MINUTES = 10;

export const CANCEL_REASONS = [
  "Customer left",
  "Customer changed their mind",
  "Wrong details entered",
  "Duplicate entry",
  "Bad weather",
  "Other",
] as const;
