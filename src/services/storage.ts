import type {
  AuditLog,
  ConsentShareLink,
  CorrectableTable,
  CorrectionRecord,
  ExtractedEventDraft,
  LanguageCode,
  LedgerDatabase,
  OfflinePendingDraft,
  RateUnit,
  RecordStatus,
  ThemeMode,
  VoiceIntentMemoryItem,
  WorkerProfile,
} from '../types/ledger';
import {
  createEmptyDatabase,
  createRameshDemoDatabase,
  type ProfileSeedExtras,
} from './seedData';
import { localizeDemoDatabase } from '../i18n/demoEntities';

const STORAGE_KEY = 'sakshi_ledger_db_v1';
const OFFLINE_QUEUE_KEY = 'sakshi_offline_drafts_v1';
const THEME_KEY = 'sakshi_theme_mode_v1';
const LANG_KEY = 'sakshi_language_v1';
const AUTH_SESSION_KEY = 'sakshi_auth_session_v1';
const VOICE_INTENT_MEMORY_KEY = 'sakshi_voice_intent_memory_v1';
const IDB_NAME = 'sakshi_ledger_idb';
const IDB_STORE = 'snapshots';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Asynchronous IndexedDB mirror for resilient offline PWA persistence
function syncKeyToIndexedDB(key: string, payload: unknown): void {
  if (typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const idb = req.result;
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(payload, key);
    };
  } catch {
    // localStorage remains primary synchronous store
  }
}

function syncToIndexedDB(db: LedgerDatabase): void {
  syncKeyToIndexedDB('latest', db);
}

/**
 * Clean repository abstraction layer structured to mirror relational tables:
 * profiles, employers, worksites, jobs, wage_agreements, work_events,
 * payments, advances, deductions, promises, corrections, audit_logs.
 * Swap internals to Supabase PostgreSQL client without altering UI components.
 */
export const ledgerRepository = {
  load(): LedgerDatabase | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as LedgerDatabase;
    } catch {
      return null;
    }
  },

  save(db: LedgerDatabase): LedgerDatabase {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      syncToIndexedDB(db);
    } catch (err) {
      console.error('Failed to persist ledger to localStorage', err);
    }
    return db;
  },

  loadTheme(): ThemeMode {
    const val = localStorage.getItem(THEME_KEY);
    return val === 'burgundy' ? 'burgundy' : 'sage';
  },

  saveTheme(theme: ThemeMode): void {
    localStorage.setItem(THEME_KEY, theme);
  },

  loadLanguage(): LanguageCode {
    const val = localStorage.getItem(LANG_KEY);
    if (
      val === 'en' ||
      val === 'kn' ||
      val === 'hi' ||
      val === 'ta' ||
      val === 'te' ||
      val === 'mr'
    ) {
      return val;
    }
    return 'en';
  },

  saveLanguage(lang: LanguageCode): void {
    localStorage.setItem(LANG_KEY, lang);
  },

  isSignedIn(): boolean {
    try {
      return localStorage.getItem(AUTH_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  },

  setSignedIn(signedIn: boolean): void {
    try {
      if (signedIn) {
        localStorage.setItem(AUTH_SESSION_KEY, 'true');
      } else {
        localStorage.removeItem(AUTH_SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  },

  loadOfflineDrafts(): OfflinePendingDraft[] {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as OfflinePendingDraft[];
      return Array.isArray(parsed)
        ? parsed.map((d) => ({ ...d, status: d.status === 'syncing' ? 'queued' : d.status }))
        : [];
    } catch {
      return [];
    }
  },

  saveOfflineDrafts(drafts: OfflinePendingDraft[]): OfflinePendingDraft[] {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(drafts));
      syncKeyToIndexedDB('offline_drafts', drafts);
    } catch (err) {
      console.error('Failed to persist offline drafts queue', err);
    }
    return drafts;
  },

  enqueueOfflineDraft(
    draft: Omit<OfflinePendingDraft, 'id' | 'created_at' | 'status'>
  ): OfflinePendingDraft[] {
    const current = this.loadOfflineDrafts();
    const audioSig = draft.audioBase64
      ? `${draft.audioBase64.length}:${draft.audioBase64.slice(0, 32)}:${draft.audioBase64.slice(-32)}`
      : '';
    const textSig = (draft.transcript || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const fingerprint = `${draft.kind}|${draft.language}|${draft.kind === 'audio' ? audioSig : textSig}`;

    // Duplicate prevention: ignore identical already-queued offline drafts
    if (current.some((d) => d.fingerprint && d.fingerprint === fingerprint)) {
      return current;
    }

    const item: OfflinePendingDraft = {
      ...draft,
      id: uid('off'),
      created_at: new Date().toISOString(),
      status: 'queued',
      fingerprint,
    };
    return this.saveOfflineDrafts([...current, item]);
  },

  removeOfflineDraft(draftId: string): OfflinePendingDraft[] {
    const current = this.loadOfflineDrafts();
    return this.saveOfflineDrafts(current.filter((d) => d.id !== draftId));
  },

  loadVoiceIntentMemory(): VoiceIntentMemoryItem[] {
    try {
      const raw = localStorage.getItem(VOICE_INTENT_MEMORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as VoiceIntentMemoryItem[];
      return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
    } catch {
      return [];
    }
  },

  recordVoiceIntentMemory(
    entry: Omit<VoiceIntentMemoryItem, 'id' | 'created_at'>
  ): VoiceIntentMemoryItem[] {
    const cleanUtterance = entry.utterance.trim();
    if (!cleanUtterance) return this.loadVoiceIntentMemory();

    const norm = cleanUtterance.toLowerCase().replace(/\s+/g, ' ');
    const existing = this.loadVoiceIntentMemory().filter(
      (m) => m.utterance.trim().toLowerCase().replace(/\s+/g, ' ') !== norm
    );

    const nextItem: VoiceIntentMemoryItem = {
      ...entry,
      utterance: cleanUtterance,
      id: uid('vim'),
      created_at: new Date().toISOString(),
    };

    const updated = [nextItem, ...existing].slice(0, 15);
    try {
      localStorage.setItem(VOICE_INTENT_MEMORY_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
    return updated;
  },

  getTopVoiceIntentMemory(
    language: LanguageCode,
    utteranceHint?: string,
    limit = 5
  ): VoiceIntentMemoryItem[] {
    const all = this.loadVoiceIntentMemory();
    if (all.length === 0) return [];

    const hintTokens = new Set(
      (utteranceHint || '')
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 1)
    );

    const scored = all.map((item, idx) => {
      let score = 15 - idx; // recency weight
      if (item.language === language) score += 6;
      if (hintTokens.size > 0) {
        const itemTokens = item.utterance.toLowerCase().split(/\s+/);
        for (const tok of itemTokens) {
          if (hintTokens.has(tok)) score += 5;
        }
      }
      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((s) => s.item);
  },

  initializeDemo(
    lang: LanguageCode,
    name?: string,
    trade?: string,
    extras?: ProfileSeedExtras
  ): LedgerDatabase {
    const db = createRameshDemoDatabase(lang, name, trade, extras);
    this.setSignedIn(true);
    return this.save(db);
  },

  initializeEmpty(
    lang: LanguageCode,
    name: string,
    trade: string,
    extras?: ProfileSeedExtras
  ): LedgerDatabase {
    const db = createEmptyDatabase(lang, name, trade, extras);
    this.setSignedIn(true);
    return this.save(db);
  },

  clearDemoData(current: LedgerDatabase): LedgerDatabase {
    const profile = current.profiles[0];
    const empty = createEmptyDatabase(
      profile?.preferred_language || 'en',
      profile?.display_name || 'Worker',
      profile?.primary_trade || 'Daily Wage',
      {
        phone: profile?.phone,
        email: profile?.email,
        home_location: profile?.home_location,
        emergency_contact_name: profile?.emergency_contact_name,
        emergency_contact_phone: profile?.emergency_contact_phone,
        avatar_url: profile?.avatar_url,
        auth_provider: profile?.auth_provider,
      }
    );
    return this.save(empty);
  },

  updateProfileLanguage(current: LedgerDatabase, lang: LanguageCode): LedgerDatabase {
    this.saveLanguage(lang);
    const localized = localizeDemoDatabase(current, lang);
    return this.save(localized);
  },

  updateWorkerProfile(
    current: LedgerDatabase,
    updates: Partial<
      Pick<
        WorkerProfile,
        | 'display_name'
        | 'primary_trade'
        | 'phone'
        | 'email'
        | 'emergency_contact_name'
        | 'emergency_contact_phone'
        | 'home_location'
        | 'preferred_currency'
        | 'avatar_url'
      >
    >
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const next: LedgerDatabase = {
      ...current,
      profiles: current.profiles.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              ...updates,
              updated_at: now,
            }
          : p
      ),
    };
    return this.save(next);
  },

  /**
   * Commits a worker-reviewed ExtractedEventDraft into the relational tables.
   * Finds or creates matching Employer -> Worksite -> Job, then inserts the event
   * and an immutable audit_log entry.
   */
  commitEventDraft(
    current: LedgerDatabase,
    draft: ExtractedEventDraft,
    status: RecordStatus = 'confirmed'
  ): LedgerDatabase {
    // Idempotency guard: never duplicate an entry committed from the same offline draft ID
    if (
      draft.source_offline_draft_id &&
      current.synced_offline_draft_ids?.includes(draft.source_offline_draft_id)
    ) {
      return current;
    }

    const now = new Date().toISOString();
    const profileId = current.profiles[0]?.id || 'prof_default';
    const next: LedgerDatabase = {
      ...current,
      employers: [...current.employers],
      worksites: [...current.worksites],
      jobs: [...current.jobs],
      wage_agreements: [...current.wage_agreements],
      work_events: [...current.work_events],
      payments: [...current.payments],
      advances: [...current.advances],
      deductions: [...current.deductions],
      promises: [...current.promises],
      corrections: [...current.corrections],
      audit_logs: [...current.audit_logs],
      share_links: [...current.share_links],
      synced_offline_draft_ids: draft.source_offline_draft_id
        ? [...(current.synced_offline_draft_ids || []), draft.source_offline_draft_id]
        : current.synced_offline_draft_ids,
    };

    const empNameClean = (draft.employer_name || 'Unnamed Employer').trim();
    let employer = next.employers.find(
      (e) => e.name.toLowerCase() === empNameClean.toLowerCase()
    );
    if (!employer) {
      employer = {
        id: uid('emp'),
        profile_id: profileId,
        name: empNameClean,
        category: 'Informal Employer',
        created_at: now,
      };
      next.employers.push(employer);
    }

    const siteNameClean = (draft.worksite_name || `${employer.name.split('-')[0].trim()} Site`).trim();
    let worksite = next.worksites.find(
      (w) =>
        w.employer_id === employer!.id &&
        (w.name.toLowerCase() === siteNameClean.toLowerCase() ||
          w.name.toLowerCase().includes(siteNameClean.toLowerCase()))
    );
    if (!worksite) {
      worksite = {
        id: uid('site'),
        employer_id: employer.id,
        name: siteNameClean,
        location: siteNameClean,
        created_at: now,
      };
      next.worksites.push(worksite);
    }

    const jobTitleClean = (draft.job_title || 'General Work').trim();
    let job = next.jobs.find(
      (j) =>
        j.employer_id === employer!.id &&
        (j.title.toLowerCase() === jobTitleClean.toLowerCase() ||
          j.title.toLowerCase().includes(jobTitleClean.toLowerCase()) ||
          jobTitleClean.toLowerCase().includes(j.title.split('—')[0].trim().toLowerCase()))
    );
    if (!job) {
      job = {
        id: uid('job'),
        employer_id: employer.id,
        worksite_id: worksite.id,
        title: jobTitleClean,
        status: 'active',
        start_date: draft.event_date || now.slice(0, 10),
        created_at: now,
      };
      next.jobs.push(job);
    }

    const eventDate = draft.event_date || now.slice(0, 10);
    const auditAction = status === 'confirmed' ? 'CONFIRM' : 'CREATE';
    let createdEntityId = '';
    let entityType = '';
    let auditSummary = '';

    if (draft.event_type === 'work_logged') {
      const duration = draft.duration && draft.duration > 0 ? draft.duration : 1;
      const rec = {
        id: uid('we'),
        job_id: job.id,
        employer_id: employer.id,
        worksite_id: worksite.id,
        event_date: eventDate,
        duration,
        unit: draft.unit || 'days',
        status,
        transcript: draft.transcript,
        notes: draft.notes,
        superseded_by_id: null,
        created_at: now,
      };
      next.work_events.unshift(rec);
      createdEntityId = rec.id;
      entityType = 'work_events';
      auditSummary = `${status === 'confirmed' ? 'Confirmed' : 'Drafted'} ${duration} ${rec.unit} for ${employer.name} (${job.title})`;

      // If the worker ALSO spoke an agreed rate_per_unit in the same sentence, attach wage agreement too!
      const effectiveRate = draft.rate_per_unit ?? (draft.rate_unit ? draft.amount : null);
      if (effectiveRate && effectiveRate > 0) {
        const wa = {
          id: uid('wa'),
          job_id: job.id,
          employer_id: employer.id,
          rate_amount: effectiveRate,
          rate_unit: draft.rate_unit || 'per_day',
          effective_from: eventDate,
          status,
          notes: draft.notes,
          created_at: now,
        };
        next.wage_agreements.unshift(wa);
        auditSummary += ` + wage ₹${effectiveRate} (${wa.rate_unit})`;
      }

      // If the worker ALSO stated an upfront payment received in the same sentence (e.g. "4 days at ₹700 and got ₹2,000")
      if (draft.amount && draft.amount > 0 && draft.amount !== effectiveRate) {
        const pay = {
          id: uid('pay'),
          job_id: job.id,
          employer_id: employer.id,
          payment_date: eventDate,
          amount: draft.amount,
          method: draft.payment_method || 'cash',
          status,
          transcript: draft.transcript,
          notes: draft.notes,
          superseded_by_id: null,
          created_at: now,
        };
        next.payments.unshift(pay);
        auditSummary += ` + paid ₹${draft.amount} (${pay.method.toUpperCase()})`;
      }
    } else if (draft.event_type === 'wage_agreement') {
      const rateAmount = draft.amount && draft.amount > 0 ? draft.amount : 0;
      const wa = {
        id: uid('wa'),
        job_id: job.id,
        employer_id: employer.id,
        rate_amount: rateAmount,
        rate_unit: draft.rate_unit || 'per_day',
        effective_from: eventDate,
        status,
        notes: draft.notes,
        created_at: now,
      };
      next.wage_agreements.unshift(wa);
      createdEntityId = wa.id;
      entityType = 'wage_agreements';
      auditSummary = `${status === 'confirmed' ? 'Confirmed' : 'Drafted'} wage agreement ₹${rateAmount} (${wa.rate_unit}) for ${employer.name} (${job.title})`;
    } else if (draft.event_type === 'payment_received') {
      const amount = draft.amount && draft.amount > 0 ? draft.amount : 0;
      const pay = {
        id: uid('pay'),
        job_id: job.id,
        employer_id: employer.id,
        payment_date: eventDate,
        amount,
        method: draft.payment_method || 'cash',
        status,
        transcript: draft.transcript,
        notes: draft.notes,
        superseded_by_id: null,
        created_at: now,
      };
      next.payments.unshift(pay);
      createdEntityId = pay.id;
      entityType = 'payments';
      auditSummary = `${status === 'confirmed' ? 'Confirmed' : 'Drafted'} payment of ₹${amount} (${pay.method.toUpperCase()}) from ${employer.name}`;
    } else if (draft.event_type === 'advance_taken') {
      const amount = draft.amount && draft.amount > 0 ? draft.amount : 0;
      const adv = {
        id: uid('adv'),
        job_id: job.id,
        employer_id: employer.id,
        advance_date: eventDate,
        amount,
        status,
        transcript: draft.transcript,
        notes: draft.notes,
        superseded_by_id: null,
        created_at: now,
      };
      next.advances.unshift(adv);
      createdEntityId = adv.id;
      entityType = 'advances';
      auditSummary = `${status === 'confirmed' ? 'Confirmed' : 'Drafted'} advance of ₹${amount} from ${employer.name}`;
    } else if (draft.event_type === 'deduction_logged') {
      const amount = draft.amount && draft.amount > 0 ? draft.amount : 0;
      const ded = {
        id: uid('ded'),
        job_id: job.id,
        employer_id: employer.id,
        deduction_date: eventDate,
        amount,
        reason: draft.deduction_reason || draft.notes || 'Employer deduction',
        disputed: true,
        status,
        transcript: draft.transcript,
        notes: draft.notes,
        superseded_by_id: null,
        created_at: now,
      };
      next.deductions.unshift(ded);
      createdEntityId = ded.id;
      entityType = 'deductions';
      auditSummary = `${status === 'confirmed' ? 'Confirmed' : 'Drafted'} deduction of ₹${amount} (${ded.reason})`;
    } else if (draft.event_type === 'promise_made') {
      const amount = draft.amount && draft.amount > 0 ? draft.amount : 0;
      const prom = {
        id: uid('prom'),
        job_id: job.id,
        employer_id: employer.id,
        promised_date: eventDate,
        due_date: draft.due_date || null,
        promised_amount: amount,
        fulfilled: false,
        status,
        transcript: draft.transcript,
        notes: draft.notes,
        created_at: now,
      };
      next.promises.unshift(prom);
      createdEntityId = prom.id;
      entityType = 'promises';
      auditSummary = `${status === 'confirmed' ? 'Confirmed' : 'Drafted'} payment promise of ₹${amount} from ${employer.name}`;
    }

    const log: AuditLog = {
      id: uid('aud'),
      action: auditAction,
      entity_type: entityType,
      entity_id: createdEntityId,
      employer_id: employer.id,
      job_id: job.id,
      summary: auditSummary,
      created_at: now,
    };
    next.audit_logs.unshift(log);

    return this.save(next);
  },

  /**
   * Resolves a Missing-Link Alert by creating a confirmed wage_agreement for a job.
   */
  resolveMissingWageAgreement(
    current: LedgerDatabase,
    jobId: string,
    employerId: string,
    rateAmount: number,
    rateUnit: RateUnit,
    effectiveFrom: string,
    notes: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const job = current.jobs.find((j) => j.id === jobId);
    const emp = current.employers.find((e) => e.id === employerId);
    const waId = uid('wa');
    const next: LedgerDatabase = {
      ...current,
      wage_agreements: [
        {
          id: waId,
          job_id: jobId,
          employer_id: employerId,
          rate_amount: rateAmount,
          rate_unit: rateUnit,
          effective_from: effectiveFrom,
          status: 'confirmed',
          notes,
          created_at: now,
        },
        ...current.wage_agreements,
      ],
      audit_logs: [
        {
          id: uid('aud'),
          action: 'RESOLVE_MISSING_LINK',
          entity_type: 'wage_agreements',
          entity_id: waId,
          employer_id: employerId,
          job_id: jobId,
          summary: `Resolved missing wage rate: ₹${rateAmount} (${rateUnit}) for ${emp?.name || 'Employer'} — ${job?.title || 'Job'}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /**
   * Applies an immutable CORRECTS entry: marks the original record as 'corrected'
   * and links it to a brand-new 'confirmed' replacement record + CorrectionRecord + AuditLog.
   */
  applyImmutableCorrection(
    current: LedgerDatabase,
    targetTable: CorrectableTable,
    originalId: string,
    newNumericValue: number,
    reason: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const next: LedgerDatabase = {
      ...current,
      wage_agreements: [...current.wage_agreements],
      work_events: [...current.work_events],
      payments: [...current.payments],
      advances: [...current.advances],
      deductions: [...current.deductions],
      corrections: [...current.corrections],
      audit_logs: [...current.audit_logs],
    };

    let oldValStr = '';
    let newValStr = '';
    let newId = '';
    let fieldChanged = '';
    let employerId = '';
    let jobId = '';

    if (targetTable === 'work_events') {
      const idx = next.work_events.findIndex((w) => w.id === originalId);
      if (idx === -1) return current;
      const orig = next.work_events[idx];
      if (orig.status === 'corrected' || orig.superseded_by_id) return current;
      newId = uid('we');
      fieldChanged = 'duration';
      oldValStr = `${orig.duration} ${orig.unit}`;
      newValStr = `${newNumericValue} ${orig.unit}`;
      employerId = orig.employer_id;
      jobId = orig.job_id;

      next.work_events[idx] = { ...orig, status: 'corrected', superseded_by_id: newId };
      next.work_events.unshift({
        ...orig,
        id: newId,
        duration: newNumericValue,
        status: 'confirmed',
        notes: `${reason} (Corrected from ${oldValStr})`,
        superseded_by_id: null,
        created_at: now,
      });
    } else if (targetTable === 'payments') {
      const idx = next.payments.findIndex((p) => p.id === originalId);
      if (idx === -1) return current;
      const orig = next.payments[idx];
      if (orig.status === 'corrected' || orig.superseded_by_id) return current;
      newId = uid('pay');
      fieldChanged = 'amount';
      oldValStr = `₹${orig.amount}`;
      newValStr = `₹${newNumericValue}`;
      employerId = orig.employer_id;
      jobId = orig.job_id;

      next.payments[idx] = { ...orig, status: 'corrected', superseded_by_id: newId };
      next.payments.unshift({
        ...orig,
        id: newId,
        amount: newNumericValue,
        status: 'confirmed',
        notes: `${reason} (Corrected from ${oldValStr})`,
        superseded_by_id: null,
        created_at: now,
      });
    } else if (targetTable === 'advances') {
      const idx = next.advances.findIndex((a) => a.id === originalId);
      if (idx === -1) return current;
      const orig = next.advances[idx];
      if (orig.status === 'corrected' || orig.superseded_by_id) return current;
      newId = uid('adv');
      fieldChanged = 'amount';
      oldValStr = `₹${orig.amount}`;
      newValStr = `₹${newNumericValue}`;
      employerId = orig.employer_id;
      jobId = orig.job_id;

      next.advances[idx] = { ...orig, status: 'corrected', superseded_by_id: newId };
      next.advances.unshift({
        ...orig,
        id: newId,
        amount: newNumericValue,
        status: 'confirmed',
        notes: `${reason} (Corrected from ${oldValStr})`,
        superseded_by_id: null,
        created_at: now,
      });
    } else if (targetTable === 'deductions') {
      const idx = next.deductions.findIndex((d) => d.id === originalId);
      if (idx === -1) return current;
      const orig = next.deductions[idx];
      if (orig.status === 'corrected' || orig.superseded_by_id) return current;
      newId = uid('ded');
      fieldChanged = 'amount';
      oldValStr = `₹${orig.amount}`;
      newValStr = `₹${newNumericValue}`;
      employerId = orig.employer_id;
      jobId = orig.job_id;

      next.deductions[idx] = { ...orig, status: 'corrected', superseded_by_id: newId };
      next.deductions.unshift({
        ...orig,
        id: newId,
        amount: newNumericValue,
        status: 'confirmed',
        notes: `${reason} (Corrected from ${oldValStr})`,
        superseded_by_id: null,
        created_at: now,
      });
    } else if (targetTable === 'wage_agreements') {
      const idx = next.wage_agreements.findIndex((wa) => wa.id === originalId);
      if (idx === -1) return current;
      const orig = next.wage_agreements[idx];
      if (orig.status === 'corrected' || orig.superseded_by_id) return current;
      newId = uid('wa');
      fieldChanged = 'rate_amount';
      oldValStr = `₹${orig.rate_amount} (${orig.rate_unit})`;
      newValStr = `₹${newNumericValue} (${orig.rate_unit})`;
      employerId = orig.employer_id;
      jobId = orig.job_id;

      next.wage_agreements[idx] = { ...orig, status: 'corrected', superseded_by_id: newId };
      next.wage_agreements.unshift({
        ...orig,
        id: newId,
        rate_amount: newNumericValue,
        status: 'confirmed',
        notes: `${reason} (Corrected from ${oldValStr})`,
        superseded_by_id: null,
        created_at: now,
      });
    }

    const corr: CorrectionRecord = {
      id: uid('corr'),
      target_table: targetTable,
      original_record_id: originalId,
      new_record_id: newId,
      field_changed: fieldChanged,
      old_value: oldValStr,
      new_value: newValStr,
      reason: reason.trim() || 'Worker verified correction',
      created_at: now,
    };
    next.corrections.unshift(corr);

    next.audit_logs.unshift({
      id: uid('aud'),
      action: 'CORRECTS',
      entity_type: targetTable,
      entity_id: newId,
      employer_id: employerId,
      job_id: jobId,
      summary: `Corrected ${fieldChanged} from ${oldValStr} to ${newValStr} — ${corr.reason}`,
      metadata: { old_value: oldValStr, new_value: newValStr, original_id: originalId },
      created_at: now,
    });

    return this.save(next);
  },

  confirmPendingRecord(
    current: LedgerDatabase,
    table: 'work_events' | 'payments' | 'advances' | 'deductions' | 'wage_agreements',
    recordId: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const next: LedgerDatabase = {
      ...current,
      work_events:
        table === 'work_events'
          ? current.work_events.map((r) => (r.id === recordId ? { ...r, status: 'confirmed' as const } : r))
          : current.work_events,
      payments:
        table === 'payments'
          ? current.payments.map((r) => (r.id === recordId ? { ...r, status: 'confirmed' as const } : r))
          : current.payments,
      advances:
        table === 'advances'
          ? current.advances.map((r) => (r.id === recordId ? { ...r, status: 'confirmed' as const } : r))
          : current.advances,
      deductions:
        table === 'deductions'
          ? current.deductions.map((r) => (r.id === recordId ? { ...r, status: 'confirmed' as const } : r))
          : current.deductions,
      wage_agreements:
        table === 'wage_agreements'
          ? current.wage_agreements.map((r) => (r.id === recordId ? { ...r, status: 'confirmed' as const } : r))
          : current.wage_agreements,
      audit_logs: [
        {
          id: uid('aud'),
          action: 'CONFIRM',
          entity_type: table,
          entity_id: recordId,
          summary: `Worker confirmed pending ${table.replace('_', ' ')} record`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  markDeductionReviewed(current: LedgerDatabase, deductionId: string): LedgerDatabase {
    const now = new Date().toISOString();
    const target = current.deductions.find((d) => d.id === deductionId);
    const next: LedgerDatabase = {
      ...current,
      deductions: current.deductions.map((d) =>
        d.id === deductionId ? { ...d, disputed: false } : d
      ),
      audit_logs: [
        {
          id: uid('aud'),
          action: 'REVIEW_FLAG',
          entity_type: 'deductions',
          entity_id: deductionId,
          employer_id: target?.employer_id,
          job_id: target?.job_id,
          summary: `Marked ₹${target?.amount ?? 0} deduction as reviewed by worker`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  createConsentShareLink(
    current: LedgerDatabase,
    employerId: string | 'all',
    expiryMinutes: number,
    includeNotes: boolean,
    includePhone: boolean
  ): { db: LedgerDatabase; link: ConsentShareLink } {
    const now = Date.now();
    const token = `SK-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const link: ConsentShareLink = {
      id: uid('share'),
      token,
      employer_id: employerId,
      include_notes: includeNotes,
      include_phone: includePhone,
      created_at: new Date(now).toISOString(),
      expires_at: new Date(now + expiryMinutes * 60000).toISOString(),
      revoked_at: null,
    };
    const next: LedgerDatabase = {
      ...current,
      share_links: [link, ...current.share_links],
      audit_logs: [
        {
          id: uid('aud'),
          action: 'SHARE_CREATED',
          entity_type: 'share_links',
          entity_id: link.id,
          summary: `Created consent share link ${token} (expires in ${expiryMinutes >= 60 ? `${expiryMinutes / 60}h` : `${expiryMinutes}m`})`,
          created_at: link.created_at,
        },
        ...current.audit_logs,
      ],
    };
    return { db: this.save(next), link };
  },

  revokeConsentShareLink(current: LedgerDatabase, linkId: string): LedgerDatabase {
    const now = new Date().toISOString();
    const target = current.share_links.find((l) => l.id === linkId);
    const next: LedgerDatabase = {
      ...current,
      share_links: current.share_links.map((l) =>
        l.id === linkId ? { ...l, revoked_at: now } : l
      ),
      audit_logs: [
        {
          id: uid('aud'),
          action: 'SHARE_REVOKED',
          entity_type: 'share_links',
          entity_id: linkId,
          summary: `Immediately revoked consent share link ${target?.token || linkId}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Rule 2 Fix: Log confirmed workdays for an existing wage agreement with 0 recorded workdays */
  logWorkdaysForAgreement(
    current: LedgerDatabase,
    jobId: string,
    employerId: string,
    duration: number,
    unit: 'days' | 'hours' | 'shifts' | 'tasks',
    eventDate: string,
    notes: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const job = current.jobs.find((j) => j.id === jobId);
    const emp = current.employers.find((e) => e.id === employerId);
    const weId = uid('we');
    const next: LedgerDatabase = {
      ...current,
      work_events: [
        {
          id: weId,
          job_id: jobId,
          employer_id: employerId,
          worksite_id: job?.worksite_id || '',
          event_date: eventDate,
          duration,
          unit,
          status: 'confirmed',
          notes: notes.trim() || `Logged ${duration} ${unit} under wage agreement`,
          superseded_by_id: null,
          created_at: now,
        },
        ...current.work_events,
      ],
      audit_logs: [
        {
          id: uid('aud'),
          action: 'RESOLVE_MISSING_LINK',
          entity_type: 'work_events',
          entity_id: weId,
          employer_id: employerId,
          job_id: jobId,
          summary: `Logged ${duration} ${unit} for ${emp?.name || 'Employer'} — ${job?.title || 'Job'}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Rule 3 Fix: Link an unlinked confirmed payment or advance to an existing job */
  linkRecordToJob(
    current: LedgerDatabase,
    table: 'payments' | 'advances',
    recordId: string,
    jobId: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const job = current.jobs.find((j) => j.id === jobId);
    const emp = job ? current.employers.find((e) => e.id === job.employer_id) : undefined;

    const next: LedgerDatabase = {
      ...current,
      payments:
        table === 'payments'
          ? current.payments.map((p) => (p.id === recordId ? { ...p, job_id: jobId } : p))
          : current.payments,
      advances:
        table === 'advances'
          ? current.advances.map((a) => (a.id === recordId ? { ...a, job_id: jobId } : a))
          : current.advances,
      audit_logs: [
        {
          id: uid('aud'),
          action: 'RESOLVE_MISSING_LINK',
          entity_type: table,
          entity_id: recordId,
          employer_id: emp?.id,
          job_id: jobId,
          summary: `Linked unlinked ${table === 'payments' ? 'payment' : 'advance'} to ${emp?.name || 'Employer'} — ${job?.title || 'Job'}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Rule 4A Fix: Record confirmed payment received against a pending/overdue promise and mark fulfilled */
  resolvePromiseFulfilled(
    current: LedgerDatabase,
    promiseId: string,
    paidAmount: number,
    method: 'cash' | 'upi' | 'bank',
    paymentDate: string,
    notes: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const prom = current.promises.find((p) => p.id === promiseId);
    if (!prom) return current;
    const emp = current.employers.find((e) => e.id === prom.employer_id);
    const payId = uid('pay');

    const next: LedgerDatabase = {
      ...current,
      payments: [
        {
          id: payId,
          job_id: prom.job_id,
          employer_id: prom.employer_id,
          payment_date: paymentDate,
          amount: paidAmount,
          method,
          status: 'confirmed',
          notes: notes.trim() || `Payment received against ₹${prom.promised_amount} promise`,
          superseded_by_id: null,
          created_at: now,
        },
        ...current.payments,
      ],
      promises: current.promises.map((p) =>
        p.id === promiseId ? { ...p, fulfilled: true } : p
      ),
      audit_logs: [
        {
          id: uid('aud'),
          action: 'RESOLVE_MISSING_LINK',
          entity_type: 'payments',
          entity_id: payId,
          employer_id: prom.employer_id,
          job_id: prom.job_id,
          summary: `Recorded ₹${paidAmount} (${method.toUpperCase()}) payment fulfilling promise from ${emp?.name || 'Employer'}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Rule 4B Fix: Set or update expected_date / due_date on a pending payment promise */
  updatePromiseExpectedDate(
    current: LedgerDatabase,
    promiseId: string,
    expectedDate: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const prom = current.promises.find((p) => p.id === promiseId);
    if (!prom) return current;
    const next: LedgerDatabase = {
      ...current,
      promises: current.promises.map((p) =>
        p.id === promiseId
          ? { ...p, due_date: expectedDate, expected_date: expectedDate }
          : p
      ),
      audit_logs: [
        {
          id: uid('aud'),
          action: 'RESOLVE_MISSING_LINK',
          entity_type: 'promises',
          entity_id: promiseId,
          employer_id: prom.employer_id,
          job_id: prom.job_id,
          summary: `Updated expected payment date for ₹${prom.promised_amount} promise to ${expectedDate}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Proactive Overdue Balance Fix A: Record a confirmed payment received for an overdue job balance */
  recordJobPaymentQuick(
    current: LedgerDatabase,
    jobId: string,
    employerId: string,
    paidAmount: number,
    method: 'cash' | 'upi' | 'bank',
    paymentDate: string,
    notes: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const emp = current.employers.find((e) => e.id === employerId);
    const job = current.jobs.find((j) => j.id === jobId);
    const payId = uid('pay');
    const next: LedgerDatabase = {
      ...current,
      payments: [
        {
          id: payId,
          job_id: jobId,
          employer_id: employerId,
          payment_date: paymentDate,
          amount: paidAmount,
          method,
          status: 'confirmed',
          notes: notes.trim() || `Confirmed payment against overdue balance for ${job?.title || 'Job'}`,
          superseded_by_id: null,
          created_at: now,
        },
        ...current.payments,
      ],
      audit_logs: [
        {
          id: uid('aud'),
          action: 'RESOLVE_MISSING_LINK',
          entity_type: 'payments',
          entity_id: payId,
          employer_id: employerId,
          job_id: jobId,
          summary: `Recorded ₹${paidAmount} (${method.toUpperCase()}) payment resolving overdue balance for ${emp?.name || 'Employer'} — ${job?.title || 'Job'}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Proactive Overdue Balance Fix B: Log a confirmed payment promise with expected date */
  recordJobPromiseQuick(
    current: LedgerDatabase,
    jobId: string,
    employerId: string,
    promisedAmount: number,
    expectedDate: string,
    notes: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const emp = current.employers.find((e) => e.id === employerId);
    const job = current.jobs.find((j) => j.id === jobId);
    const promId = uid('prom');
    const next: LedgerDatabase = {
      ...current,
      promises: [
        {
          id: promId,
          job_id: jobId,
          employer_id: employerId,
          promised_date: '2026-11-28',
          due_date: expectedDate,
          expected_date: expectedDate,
          promised_amount: promisedAmount,
          fulfilled: false,
          status: 'confirmed',
          notes: notes.trim() || `Follow-up payment promise recorded for ${job?.title || 'Job'}`,
          created_at: now,
        },
        ...current.promises,
      ],
      audit_logs: [
        {
          id: uid('aud'),
          action: 'RESOLVE_MISSING_LINK',
          entity_type: 'promises',
          entity_id: promId,
          employer_id: employerId,
          job_id: jobId,
          summary: `Logged ₹${promisedAmount} payment promise (expected ${expectedDate}) for ${emp?.name || 'Employer'} — ${job?.title || 'Job'}`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Rule 5A Fix: Immutably archive a duplicate record (marked 'corrected' with superseded_by_id pointing to kept record) */
  archiveDuplicateRecord(
    current: LedgerDatabase,
    table: 'work_events' | 'payments' | 'advances' | 'deductions',
    duplicateRecordId: string,
    keptRecordId: string,
    reason: string
  ): LedgerDatabase {
    const now = new Date().toISOString();
    const next: LedgerDatabase = {
      ...current,
      work_events:
        table === 'work_events'
          ? current.work_events.map((w) =>
              w.id === duplicateRecordId
                ? { ...w, status: 'corrected' as const, superseded_by_id: keptRecordId }
                : w
            )
          : current.work_events,
      payments:
        table === 'payments'
          ? current.payments.map((p) =>
              p.id === duplicateRecordId
                ? { ...p, status: 'corrected' as const, superseded_by_id: keptRecordId }
                : p
            )
          : current.payments,
      advances:
        table === 'advances'
          ? current.advances.map((a) =>
              a.id === duplicateRecordId
                ? { ...a, status: 'corrected' as const, superseded_by_id: keptRecordId }
                : a
            )
          : current.advances,
      deductions:
        table === 'deductions'
          ? current.deductions.map((d) =>
              d.id === duplicateRecordId
                ? { ...d, status: 'corrected' as const, superseded_by_id: keptRecordId }
                : d
            )
          : current.deductions,
      corrections: [
        {
          id: uid('corr'),
          target_table: table,
          original_record_id: duplicateRecordId,
          new_record_id: keptRecordId,
          field_changed: 'duplicate_dedup',
          old_value: duplicateRecordId,
          new_value: keptRecordId,
          reason: reason.trim() || 'Archived duplicate entry to prevent double-counting',
          created_at: now,
        },
        ...current.corrections,
      ],
      audit_logs: [
        {
          id: uid('aud'),
          action: 'CORRECTS',
          entity_type: table,
          entity_id: keptRecordId,
          summary: `Archived potential duplicate in ${table.replace('_', ' ')} (${reason.trim() || 'worker confirmed duplicate'})`,
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },

  /** Rule 5B Fix: Confirm both records are distinct real events so duplicate alert is dismissed */
  dismissDuplicatePair(current: LedgerDatabase, pairKey: string): LedgerDatabase {
    const now = new Date().toISOString();
    const existing = current.dismissed_duplicate_pairs || [];
    const next: LedgerDatabase = {
      ...current,
      dismissed_duplicate_pairs: existing.includes(pairKey) ? existing : [...existing, pairKey],
      audit_logs: [
        {
          id: uid('aud'),
          action: 'REVIEW_FLAG',
          entity_type: 'duplicate_check',
          entity_id: pairKey,
          summary: 'Worker verified both similar entries are separate valid records',
          created_at: now,
        },
        ...current.audit_logs,
      ],
    };
    return this.save(next);
  },
};
