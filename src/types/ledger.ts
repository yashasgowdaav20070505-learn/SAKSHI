export type LanguageCode = 'en' | 'kn' | 'hi' | 'ta' | 'te' | 'mr';
export type ThemeMode = 'sage' | 'burgundy';

export type RecordStatus = 'confirmed' | 'awaiting_confirmation' | 'corrected';
export type WorkUnit = 'days' | 'half_days' | 'hours' | 'shifts' | 'tasks' | 'units' | 'month';
export type RateUnit = 'per_day' | 'per_hour' | 'per_month' | 'per_unit' | 'fixed';
export type PaymentMethod = 'cash' | 'upi' | 'bank';

export type DetectedLanguage = 'kn' | 'hi' | 'en' | 'ta' | 'te' | 'mr' | 'mixed';
export type VoiceConfidence = 'high' | 'medium' | 'low';
export type VoiceIntent =
  | 'record_work'
  | 'record_payment'
  | 'record_agreement'
  | 'record_advance'
  | 'record_deduction'
  | 'record_promise'
  | 'correct_entry'
  | 'navigate_or_filter'
  | 'query_account';

export type VoiceRoute =
  | '/dashboard'
  | '/voice'
  | '/graph'
  | '/wages'
  | '/missing-links'
  | '/assistant'
  | '/reports'
  | '/profile';

export type VoiceFilterPreset = 'all' | 'this_month' | 'last_month' | 'unpaid_only';

export interface VoiceUIAction {
  target_route: VoiceRoute | null;
  filter_preset: VoiceFilterPreset | null;
  highlight_element_id: string | null;
  spoken_reply?: string;
}

export type LedgerEventType =
  | 'work_logged'
  | 'wage_agreement'
  | 'payment_received'
  | 'advance_taken'
  | 'deduction_logged'
  | 'promise_made';

export type ReconciliationStatus =
  | 'missing_wage_info'
  | 'fully_reconciled'
  | 'partially_reconciled'
  | 'unreconciled_pending'
  | 'needs_worker_review';

// 1. profiles
export interface WorkerProfile {
  id: string;
  display_name: string;
  primary_trade: string;
  preferred_language: LanguageCode;
  avatar_url?: string;
  phone?: string;
  email?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  home_location?: string;
  preferred_currency?: 'INR';
  auth_provider?: 'google' | 'phone_email' | 'guest';
  privacy_accepted_at: string;
  is_demo_data: boolean;
  created_at: string;
  updated_at: string;
}

// 2. employers
export interface Employer {
  id: string;
  profile_id: string;
  name: string;
  phone?: string;
  category: string;
  notes?: string;
  created_at: string;
}

// 3. worksites
export interface Worksite {
  id: string;
  employer_id: string;
  name: string;
  location: string;
  created_at: string;
}

// 4. jobs
export interface Job {
  id: string;
  employer_id: string;
  worksite_id: string;
  title: string;
  status: 'active' | 'completed';
  start_date: string;
  end_date?: string;
  created_at: string;
}

// 5. wage_agreements
export interface WageAgreement {
  id: string;
  job_id: string;
  employer_id: string;
  rate_amount: number;
  rate_unit: RateUnit;
  effective_from: string;
  status: RecordStatus;
  notes?: string;
  superseded_by_id?: string | null;
  created_at: string;
}

// 6. work_events
export interface WorkEvent {
  id: string;
  job_id: string;
  employer_id: string;
  worksite_id: string;
  event_date: string;
  duration: number;
  unit: WorkUnit;
  status: RecordStatus;
  transcript?: string;
  notes?: string;
  superseded_by_id?: string | null;
  created_at: string;
}

// 7. payments
export interface PaymentRecord {
  id: string;
  job_id: string;
  employer_id: string;
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  status: RecordStatus;
  transcript?: string;
  notes?: string;
  superseded_by_id?: string | null;
  created_at: string;
}

// 8. advances
export interface AdvanceRecord {
  id: string;
  job_id: string;
  employer_id: string;
  advance_date: string;
  amount: number;
  status: RecordStatus;
  transcript?: string;
  notes?: string;
  superseded_by_id?: string | null;
  created_at: string;
}

// 9. deductions
export interface DeductionRecord {
  id: string;
  job_id: string;
  employer_id: string;
  deduction_date: string;
  amount: number;
  reason: string;
  disputed: boolean;
  status: RecordStatus;
  transcript?: string;
  notes?: string;
  superseded_by_id?: string | null;
  created_at: string;
}

// 10. promises
export interface PromiseRecord {
  id: string;
  job_id: string;
  employer_id: string;
  promised_date: string;
  due_date?: string | null;
  expected_date?: string | null;
  promised_amount: number;
  fulfilled: boolean;
  status: RecordStatus;
  transcript?: string;
  notes?: string;
  created_at: string;
}

export type CorrectableTable =
  | 'work_events'
  | 'payments'
  | 'advances'
  | 'deductions'
  | 'wage_agreements';

// 11. corrections (immutable CORRECTS relationship)
export interface CorrectionRecord {
  id: string;
  target_table: CorrectableTable;
  original_record_id: string;
  new_record_id: string;
  field_changed: string;
  old_value: string;
  new_value: string;
  reason: string;
  created_at: string;
}

// 12. audit_logs
export interface AuditLog {
  id: string;
  action:
    | 'CREATE'
    | 'CONFIRM'
    | 'CORRECTS'
    | 'RESOLVE_MISSING_LINK'
    | 'SHARE_CREATED'
    | 'SHARE_REVOKED'
    | 'REVIEW_FLAG';
  entity_type: string;
  entity_id: string;
  employer_id?: string;
  job_id?: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
  created_at: string;
}

export interface ConsentShareLink {
  id: string;
  token: string;
  employer_id: string | 'all';
  include_notes: boolean;
  include_phone: boolean;
  created_at: string;
  expires_at: string;
  revoked_at?: string | null;
}

export interface LedgerDatabase {
  profiles: WorkerProfile[];
  employers: Employer[];
  worksites: Worksite[];
  jobs: Job[];
  wage_agreements: WageAgreement[];
  work_events: WorkEvent[];
  payments: PaymentRecord[];
  advances: AdvanceRecord[];
  deductions: DeductionRecord[];
  promises: PromiseRecord[];
  corrections: CorrectionRecord[];
  audit_logs: AuditLog[];
  share_links: ConsentShareLink[];
  dismissed_duplicate_pairs?: string[];
  synced_offline_draft_ids?: string[];
}

export interface VoiceExtractionEventPayload {
  employer_name: string | null;
  worksite_name: string | null;
  job_title: string | null;
  duration: number | null;
  unit: 'days' | 'hours' | 'shifts' | 'tasks' | null;
  amount: number | null;
  rate_per_unit: number | null;
  currency: 'INR';
  event_date: string | null;
  notes: string;
}

export interface VoiceExtractionResponse {
  transcript: string;
  detected_language: DetectedLanguage;
  intent: VoiceIntent;
  confidence: VoiceConfidence;
  clarification_question: string | null;
  extracted_event: VoiceExtractionEventPayload;
  ui_action?: VoiceUIAction;
  spoken_response: string;
}

export interface FuzzyEmployerMatch {
  employer: Employer;
  score: number;
  isExact: boolean;
}

export interface FuzzyWorksiteMatch {
  worksite: Worksite;
  score: number;
  isExact: boolean;
}

export interface ExtractedEventDraft {
  event_type: LedgerEventType;
  intent?: VoiceIntent;
  confidence?: VoiceConfidence;
  clarification_question?: string | null;
  detected_language?: DetectedLanguage;
  employer_name: string;
  worksite_name: string;
  job_title: string;
  duration: number | null;
  unit: WorkUnit;
  amount: number | null;
  rate_per_unit?: number | null;
  currency?: 'INR';
  rate_unit: RateUnit | null;
  payment_method?: PaymentMethod | null;
  event_date: string;
  due_date?: string | null;
  deduction_reason?: string | null;
  notes: string;
  confidence_note: string;
  missing_fields: string[];
  transcript: string;
  fuzzy_employer_match?: FuzzyEmployerMatch | null;
  fuzzy_worksite_match?: FuzzyWorksiteMatch | null;
  source_offline_draft_id?: string;
}

export interface OfflinePendingDraft {
  id: string;
  kind: 'audio' | 'text';
  transcript?: string;
  audioBase64?: string;
  mimeType?: string;
  durationSeconds?: number;
  language: LanguageCode;
  created_at: string;
  status: 'queued' | 'syncing' | 'error';
  error_message?: string;
  fingerprint?: string;
}

export interface VoiceIntentMemoryItem {
  id: string;
  utterance: string;
  resolved_intent: VoiceIntent;
  target_route: VoiceRoute | null;
  filter_preset?: VoiceFilterPreset | null;
  highlight_element_id?: string | null;
  employer_nickname?: string | null;
  language: LanguageCode;
  created_at: string;
}

export type MissingLinkRuleType =
  | 'overdue_unpaid_balance'
  | 'work_without_wage_agreement'
  | 'agreement_without_workdays'
  | 'unlinked_payment_or_advance'
  | 'promise_missing_or_overdue'
  | 'potential_duplicate';

export interface MissingLinkAlert {
  id: string;
  type: MissingLinkRuleType;
  severity: 'high' | 'medium';
  employer_id: string;
  employer_name: string;
  job_id?: string;
  job_title?: string;
  workdays_count?: number;
  amount?: number;
  rate_amount?: number;
  rate_unit?: RateUnit;
  expected_date?: string | null;
  last_activity_date?: string | null;
  is_overdue?: boolean;
  days_overdue?: number;
  record_id?: string;
  secondary_record_id?: string;
  duplicate_pair_key?: string;
  record_date?: string;
  secondary_record_date?: string;
  record_summary?: string;
  secondary_record_summary?: string;
  target_table?: 'work_events' | 'payments' | 'advances' | 'deductions' | 'wage_agreements' | 'promises';
}

export interface JobReconciliation {
  job: Job;
  employer: Employer;
  worksite?: Worksite;
  activeAgreement?: WageAgreement;
  confirmedWorkdays: number;
  unconfirmedWorkdays: number;
  /** E: Recorded Expected Wages = sum(W_i * R_i) for confirmed work events with active wage agreement */
  expectedWage: number;
  /** P: Confirmed payments linked to this job */
  totalPayments: number;
  /** A: Confirmed advances linked to this job (strictly separate from P) */
  totalAdvances: number;
  /** D: Confirmed deductions linked to this job */
  totalDeductions: number;
  disputedDeductions: number;
  /** B = E - P - A - D (null only when E === 0 and workdays > 0 and no payments/advances/deductions) */
  calculatedRecordedBalance: number;
  unfulfilledPromises: number;
  status: ReconciliationStatus;
  statusLabel: string;
  hasMissingWageRate: boolean;
  hasUnconfirmedItems: boolean;
  hasDisputedDeduction: boolean;
}

export interface EmployerReconciliation {
  employer: Employer;
  jobs: JobReconciliation[];
  totalWorkdays: number;
  totalExpectedWage: number;
  hasIncompleteWageInfo: boolean;
  totalPayments: number;
  totalAdvances: number;
  totalDeductions: number;
  unlinkedPayments: number;
  unlinkedAdvances: number;
  calculatedRecordedBalance: number;
  status: ReconciliationStatus;
  statusLabel: string;
}

export interface GlobalReconciliation {
  totalWorkdays: number;
  activeJobsCount: number;
  completedJobsCount: number;
  totalJobsCount: number;
  totalPayments: number;
  totalAdvances: number;
  totalDeductions: number;
  totalExpectedWage: number;
  calculatedRecordedBalance: number;
  hasMissingWageInfo: boolean;
  employers: EmployerReconciliation[];
  jobs: JobReconciliation[];
  missingLinks: MissingLinkAlert[];
}

export type ActiveScreen =
  | 'dashboard'
  | 'voice'
  | 'missing_links'
  | 'graph'
  | 'wages'
  | 'assistant'
  | 'export'
  | 'profile';
