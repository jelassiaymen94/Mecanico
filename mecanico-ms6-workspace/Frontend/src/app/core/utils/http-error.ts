export function extractHttpErrorMessage(err: any, fallback: string = 'Une erreur est survenue.'): string {
  if (!err) return fallback;
  if (typeof err.error === 'string' && err.error.trim().length > 0) {
    return err.error;
  }
  if (err.error?.message) {
    return err.error.message;
  }
  if (err.message) {
    return err.message;
  }
  return fallback;
}
