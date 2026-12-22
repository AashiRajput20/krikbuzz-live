export interface HealthResponse {
  status: 'ok';
  service: 'krikbuzz-api';
  database: 'not_configured' | 'up' | 'down';
  time: string;
}