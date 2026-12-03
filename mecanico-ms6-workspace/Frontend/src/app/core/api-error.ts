export interface ApiErrorBody {
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  fieldErrors?: Record<string, string>;
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const err = error as { error?: ApiErrorBody; message?: string; status?: number } | null;
  if (!err) {
    return fallback;
  }
  if (err.error?.fieldErrors && Object.keys(err.error.fieldErrors).length > 0) {
    return Object.values(err.error.fieldErrors).join(' · ');
  }
  if (err.error?.message) {
    return err.error.message;
  }
  if (err.status === 0) {
    return 'Cannot reach Mecanico API Gateway (8080) or Billing Service (8086).';
  }
  return err.message || fallback;
}
