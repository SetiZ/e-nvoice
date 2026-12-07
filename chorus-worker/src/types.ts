export interface Env {
  ENVIRONMENT?: string;
  CHORUS_TOKEN_URL?: string;
  CHORUS_API_BASE_URL?: string;
  CHORUS_CLIENT_ID?: string;
  CHORUS_CLIENT_SECRET?: string;
  CHORUS_TECH_LOGIN?: string;
  CHORUS_TECH_PASSWORD?: string;
  CHORUS_CPRO_ACCOUNT?: string; // Optional pre-formatted "login:password" or base64
  WORKER_API_KEY?: string; // Shared secret required in Authorization: Bearer <key>
  CORS_ORIGIN?: string;
  ALLOW_MOCK_FALLBACK?: string;
  TOKEN_KV?: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  };
}

export interface SubmitPayload {
  invoiceNumber: string;
  buyerSiret: string;
  purchaseOrder?: string;
  serviceCode?: string;
  xmlData: string;
  pdfBase64?: string;
  isMock?: boolean;
}

export interface SubmitResult {
  success: boolean;
  flowId?: string;
  invoiceId?: string;
  status: 'DEPOSEE' | 'MISE_A_DISPOSITION' | 'SERVICE_FAIT' | 'REJETEE' | 'MANDATEE' | 'PAYEE' | 'ERROR';
  message: string;
  timestamp: string;
  details?: Record<string, unknown>;
}
