export interface ApiErrorBody {
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  errors?: Record<string, string>;
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const err = error as { error?: ApiErrorBody; message?: string; status?: number } | null;
  if (!err) {
    return fallback;
  }
  if (err.error?.errors && Object.keys(err.error.errors).length > 0) {
    return Object.values(err.error.errors).join(' · ');
  }
  if (err.error?.message) {
    return err.error.message;
  }
  if (err.status === 0) {
    return 'Cannot reach the API Gateway (8084) or backend services (8082 / 8083). Check that they are running.';
  }
  return err.message || fallback;
}
