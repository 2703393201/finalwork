export const API_BASE_URL = '/api';

export interface ApiIssue {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details: ApiIssue[] | null;
}

export type ApiResponse<T> =
  | { data: T; error: null }
  | { data: null; error: ApiErrorPayload };
