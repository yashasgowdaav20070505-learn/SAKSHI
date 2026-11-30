import type { LanguageCode, LedgerDatabase, WorkerProfile } from '../types/ledger';
import { DEMO_ENTITY_TRANSLATIONS } from '../i18n/demoEntities';

export interface ProfileSeedExtras {
  phone?: string;
  email?: string;
  home_location?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  avatar_url?: string;
  auth_provider?: WorkerProfile['auth_provider'];
}

export function createRameshDemoDatabase(
  language: LanguageCode = 'en',
  customName?: string,
  customTrade?: string,
  extras?: ProfileSeedExtras
): LedgerDatabase {
  const loc = DEMO_ENTITY_TRANSLATIONS[language];
  const now = new Date('2026-11-28T10:00:00Z');
  const daysAgo = (n: number) => {
    const d = new Date(now.getTime() - n * 86400000);
    return d.toISOString().slice(0, 10);
  };
  const isoDaysAgo = (n: number, hourOffset = 10) => {
    const d = new Date(now.getTime() - n * 86400000);
    d.setUTCHours(hourOffset, 15, 0, 0);
    return d.toISOString();
  };

  const profileId = 'prof_ramesh_01';
  const empRavi = 'emp_ravi_01';
  const empMeena = 'emp_meena_02';
  const siteRavi = 'site_whitefield_01';
  const siteMeena = 'site_indiranagar_02';
  const jobRaviPhase1 = 'job_ravi_plaster_01';
  const jobRaviPhase2 = 'job_ravi_foundation_02';
  const jobMeenaClean = 'job_meena_cleaning_03';
  const jobMeenaBalcony = 'job_meena_balcony_04';
  const jobMeenaOct = 'job_meena_oct_05';

  return {
    profiles: [
      {
        id: profileId,
        display_name: customName?.trim() || loc.workerName,
        primary_trade: customTrade?.trim() || loc.workerTrade,
        preferred_language: language,
        avatar_url: extras?.avatar_url,
        phone: extras?.phone?.trim() || '+91 98450 11223',
        email: extras?.email?.trim() || 'ramesh.worker@sakshi.app',
        emergency_contact_name: extras?.emergency_contact_name?.trim() || loc.emergencyContactName,
        emergency_contact_phone: extras?.emergency_contact_phone?.trim() || '+91 98450 99887',
        home_location: extras?.home_location?.trim() || loc.homeLocation,
        preferred_currency: 'INR',
        auth_provider: extras?.auth_provider || 'guest',
        privacy_accepted_at: isoDaysAgo(14),
        is_demo_data: true,
        created_at: isoDaysAgo(14),
        updated_at: isoDaysAgo(0),
      },
    ],
    employers: [
      {
        id: empRavi,
        profile_id: profileId,
        name: loc.employers[empRavi].name,
        phone: '+91 98450 22114',
        category: loc.employers[empRavi].category,
        notes: 'Site supervisor at Whitefield residential block.',
        created_at: isoDaysAgo(14),
      },
      {
        id: empMeena,
        profile_id: profileId,
        name: loc.employers[empMeena].name,
        phone: '+91 99012 44890',
        category: loc.employers[empMeena].category,
        notes: 'Pays reliably via UPI after weekly cycles.',
        created_at: isoDaysAgo(40),
      },
    ],
    worksites: [
      {
        id: siteRavi,
        employer_id: empRavi,
        name: loc.worksites[siteRavi].name,
        location: loc.worksites[siteRavi].location,
        created_at: isoDaysAgo(14),
      },
      {
        id: siteMeena,
        employer_id: empMeena,
        name: loc.worksites[siteMeena].name,
        location: loc.worksites[siteMeena].location,
        created_at: isoDaysAgo(40),
      },
    ],
    jobs: [
      {
        id: jobRaviPhase1,
        employer_id: empRavi,
        worksite_id: siteRavi,
        title: loc.jobs[jobRaviPhase1].title,
        status: 'completed',
        start_date: daysAgo(13),
        end_date: daysAgo(7),
        created_at: isoDaysAgo(13),
      },
      {
        id: jobRaviPhase2,
        employer_id: empRavi,
        worksite_id: siteRavi,
        title: loc.jobs[jobRaviPhase2].title,
        status: 'active',
        start_date: daysAgo(5),
        created_at: isoDaysAgo(5),
      },
      {
        id: jobMeenaClean,
        employer_id: empMeena,
        worksite_id: siteMeena,
        title: loc.jobs[jobMeenaClean].title,
        status: 'active',
        start_date: daysAgo(10),
        created_at: isoDaysAgo(10),
      },
      {
        id: jobMeenaBalcony,
        employer_id: empMeena,
        worksite_id: siteMeena,
        title: loc.jobs[jobMeenaBalcony].title,
        status: 'active',
        start_date: daysAgo(1),
        created_at: isoDaysAgo(1),
      },
      {
        id: jobMeenaOct,
        employer_id: empMeena,
        worksite_id: siteMeena,
        title: loc.jobs[jobMeenaOct].title,
        status: 'completed',
        start_date: '2026-10-18',
        end_date: '2026-10-20',
        created_at: '2026-10-18T10:15:00.000Z',
      },
    ],
    wage_agreements: [
      {
        id: 'wa_ravi_01',
        job_id: jobRaviPhase1,
        employer_id: empRavi,
        rate_amount: 850,
        rate_unit: 'per_day',
        effective_from: daysAgo(13),
        status: 'confirmed',
        notes: 'Agreed ₹850 per day for skilled masonry plastering.',
        created_at: isoDaysAgo(13),
      },
      {
        id: 'wa_meena_01',
        job_id: jobMeenaClean,
        employer_id: empMeena,
        rate_amount: 600,
        rate_unit: 'per_day',
        effective_from: daysAgo(10),
        status: 'confirmed',
        notes: 'Agreed ₹600 per full shift for apartment deep cleaning.',
        created_at: isoDaysAgo(10),
      },
      // Rule 2 Missing-Link Demo: Confirmed wage agreement with 0 recorded workdays yet
      {
        id: 'wa_meena_02',
        job_id: jobMeenaBalcony,
        employer_id: empMeena,
        rate_amount: 700,
        rate_unit: 'per_day',
        effective_from: daysAgo(1),
        status: 'confirmed',
        notes: 'Agreed ₹700/day for terrace pressure wash — workdays not yet logged.',
        created_at: isoDaysAgo(1),
      },
      // Reconciled October job agreement (for Last Month wage filter demonstration)
      {
        id: 'wa_meena_oct_03',
        job_id: jobMeenaOct,
        employer_id: empMeena,
        rate_amount: 600,
        rate_unit: 'per_day',
        effective_from: '2026-10-18',
        status: 'confirmed',
        notes: 'Agreed ₹600/day for festive pre-Diwali apartment cleaning.',
        created_at: '2026-10-18T10:15:00.000Z',
      },
      // Rule 1 Missing-Link Demo: Intentionally NO wage_agreement for jobRaviPhase2!
    ],
    work_events: [
      // Original 5-day entry later CORRECTED to 6 days (immutable history!)
      {
        id: 'we_ravi_01_orig',
        job_id: jobRaviPhase1,
        employer_id: empRavi,
        worksite_id: siteRavi,
        event_date: daysAgo(8),
        duration: 5,
        unit: 'days',
        status: 'corrected',
        transcript: 'Ravi site alli aidu dina plastering kelasa maadide.',
        notes: 'Initial count before adding Sunday half-shift + Saturday full day.',
        superseded_by_id: 'we_ravi_01_corr',
        created_at: isoDaysAgo(8, 18),
      },
      {
        id: 'we_ravi_01_corr',
        job_id: jobRaviPhase1,
        employer_id: empRavi,
        worksite_id: siteRavi,
        event_date: daysAgo(7),
        duration: 6,
        unit: 'days',
        status: 'confirmed',
        transcript: 'Correcting Ravi plastering work from 5 days to 6 days including Saturday overtime shift.',
        notes: 'Corrected from 5 days to 6 days after checking site attendance book.',
        superseded_by_id: null,
        created_at: isoDaysAgo(7, 19),
      },
      // 4 workdays for Ravi Phase 2 with MISSING daily wage rate!
      {
        id: 'we_ravi_02',
        job_id: jobRaviPhase2,
        employer_id: empRavi,
        worksite_id: siteRavi,
        event_date: daysAgo(2),
        duration: 4,
        unit: 'days',
        status: 'confirmed',
        transcript: 'Ravi construction site A mein 4 din foundation ka kaam kiya, rate abhi fix nahi hua.',
        notes: '4 days foundation laying completed; daily wage rate not yet finalized.',
        superseded_by_id: null,
        created_at: isoDaysAgo(2, 17),
      },
      // Meena workdays (3 + 2 = 5 days @ ₹600 = ₹3,000, paid ₹3,000 -> Fully Reconciled!)
      {
        id: 'we_meena_01',
        job_id: jobMeenaClean,
        employer_id: empMeena,
        worksite_id: siteMeena,
        event_date: daysAgo(9),
        duration: 3,
        unit: 'days',
        status: 'confirmed',
        transcript: 'Meena madam apartment alli mooru dina cleaning maadide.',
        notes: 'Flats 201, 204, and 302 deep cleaning completed.',
        superseded_by_id: null,
        created_at: isoDaysAgo(9, 16),
      },
      {
        id: 'we_meena_02',
        job_id: jobMeenaClean,
        employer_id: empMeena,
        worksite_id: siteMeena,
        event_date: daysAgo(4),
        duration: 2,
        unit: 'days',
        status: 'confirmed',
        transcript: 'Completed 2 more days cleaning at Meena Orchid Residency.',
        notes: 'Stairwell and terrace utility cleaning.',
        superseded_by_id: null,
        created_at: isoDaysAgo(4, 15),
      },
      // Last Month (October) reconciled workdays: 2 days @ ₹600 = ₹1,200
      {
        id: 'we_meena_oct_01',
        job_id: jobMeenaOct,
        employer_id: empMeena,
        worksite_id: siteMeena,
        event_date: '2026-10-20',
        duration: 2,
        unit: 'days',
        status: 'confirmed',
        transcript: 'Worked 2 days pre-Diwali deep cleaning at Meena Orchid Residency.',
        notes: 'October festive cycle — fully paid via UPI.',
        superseded_by_id: null,
        created_at: '2026-10-20T17:15:00.000Z',
      },
    ],
    payments: [
      {
        id: 'pay_ravi_01',
        job_id: jobRaviPhase1,
        employer_id: empRavi,
        payment_date: daysAgo(6),
        amount: 3500,
        method: 'cash',
        status: 'confirmed',
        transcript: 'Ravi gave 3500 rupees cash for plastering phase 1.',
        notes: 'Partial cash settlement at site gate.',
        superseded_by_id: null,
        created_at: isoDaysAgo(6, 19),
      },
      {
        id: 'pay_meena_01',
        job_id: jobMeenaClean,
        employer_id: empMeena,
        payment_date: daysAgo(3),
        amount: 3000,
        method: 'upi',
        status: 'confirmed',
        transcript: 'Meena madam sent 3000 rupees on PhonePe UPI for all 5 days.',
        notes: 'Full payment for 5 days via UPI.',
        superseded_by_id: null,
        created_at: isoDaysAgo(3, 18),
      },
      {
        id: 'pay_meena_oct_01',
        job_id: jobMeenaOct,
        employer_id: empMeena,
        payment_date: '2026-10-21',
        amount: 1200,
        method: 'upi',
        status: 'confirmed',
        transcript: 'Meena madam sent 1200 rupees UPI for October pre-Diwali cleaning.',
        notes: 'October full settlement via UPI.',
        superseded_by_id: null,
        created_at: '2026-10-21T16:00:00.000Z',
      },
    ],
    advances: [
      {
        id: 'adv_ravi_01',
        job_id: jobRaviPhase1,
        employer_id: empRavi,
        advance_date: daysAgo(10),
        amount: 500,
        status: 'confirmed',
        transcript: 'Took 500 rupees advance from Ravi for groceries.',
        notes: 'Mid-week cash advance linked to Plastering Phase 1.',
        superseded_by_id: null,
        created_at: isoDaysAgo(10, 14),
      },
      // Rule 3 Missing-Link Demo: Confirmed advance not yet linked to any job
      {
        id: 'adv_ravi_unlinked_02',
        job_id: '',
        employer_id: empRavi,
        advance_date: daysAgo(1),
        amount: 300,
        status: 'confirmed',
        transcript: 'Took 300 rupees tea and transport advance from Ravi.',
        notes: 'Not yet linked to a specific job.',
        superseded_by_id: null,
        created_at: isoDaysAgo(1, 13),
      },
    ],
    deductions: [
      {
        id: 'ded_ravi_01',
        job_id: jobRaviPhase1,
        employer_id: empRavi,
        deduction_date: daysAgo(6),
        amount: 200,
        reason: 'Contractor deducted ₹200 for trowel / site tool breakage',
        disputed: true,
        status: 'confirmed',
        transcript: 'Ravi cut 200 rupees saying trowel handle broke, but it was already cracked.',
        notes: 'Worker flagged for review before final settlement.',
        superseded_by_id: null,
        created_at: isoDaysAgo(6, 19),
      },
    ],
    promises: [
      // Rule 4 Missing-Link Demo: Past expected_date (2026-11-25 < 2026-11-28) without matching payment
      {
        id: 'prom_ravi_01',
        job_id: jobRaviPhase1,
        employer_id: empRavi,
        promised_date: daysAgo(6),
        due_date: daysAgo(2),
        expected_date: daysAgo(2),
        promised_amount: 900,
        fulfilled: false,
        status: 'confirmed',
        transcript: 'Ravi promised to clear remaining 900 rupees balance by Wednesday.',
        notes: 'Verbal promise at site office — now past expected date.',
        created_at: isoDaysAgo(6, 20),
      },
    ],
    corrections: [
      {
        id: 'corr_01',
        target_table: 'work_events',
        original_record_id: 'we_ravi_01_orig',
        new_record_id: 'we_ravi_01_corr',
        field_changed: 'duration',
        old_value: '5 days',
        new_value: '6 days',
        reason: 'Added Saturday full shift verified in site register.',
        created_at: isoDaysAgo(7, 19),
      },
    ],
    audit_logs: [
      {
        id: 'aud_01',
        action: 'CREATE',
        entity_type: 'wage_agreements',
        entity_id: 'wa_ravi_01',
        employer_id: empRavi,
        job_id: jobRaviPhase1,
        summary: 'Confirmed wage agreement ₹850/day for Ravi — Plastering & Brick Masonry',
        created_at: isoDaysAgo(13, 10),
      },
      {
        id: 'aud_02',
        action: 'CONFIRM',
        entity_type: 'work_events',
        entity_id: 'we_ravi_01_orig',
        employer_id: empRavi,
        job_id: jobRaviPhase1,
        summary: 'Logged 5 workdays for Ravi — Plastering & Brick Masonry',
        created_at: isoDaysAgo(8, 18),
      },
      {
        id: 'aud_03',
        action: 'CORRECTS',
        entity_type: 'work_events',
        entity_id: 'we_ravi_01_corr',
        employer_id: empRavi,
        job_id: jobRaviPhase1,
        summary: 'Corrected workdays from 5 days to 6 days (immutable CORRECTS link)',
        metadata: { old_value: '5 days', new_value: '6 days', original_id: 'we_ravi_01_orig' },
        created_at: isoDaysAgo(7, 19),
      },
      {
        id: 'aud_04',
        action: 'CONFIRM',
        entity_type: 'payments',
        entity_id: 'pay_ravi_01',
        employer_id: empRavi,
        job_id: jobRaviPhase1,
        summary: 'Recorded ₹3,500 cash payment & ₹200 disputed deduction from Ravi',
        created_at: isoDaysAgo(6, 19),
      },
      {
        id: 'aud_05',
        action: 'CONFIRM',
        entity_type: 'payments',
        entity_id: 'pay_meena_01',
        employer_id: empMeena,
        job_id: jobMeenaClean,
        summary: 'Recorded ₹3,000 UPI payment from Meena — Fully Reconciled',
        created_at: isoDaysAgo(3, 18),
      },
      {
        id: 'aud_06',
        action: 'CONFIRM',
        entity_type: 'work_events',
        entity_id: 'we_ravi_02',
        employer_id: empRavi,
        job_id: jobRaviPhase2,
        summary: 'Logged 4 workdays for Ravi — Foundation Laying (daily wage rate missing)',
        created_at: isoDaysAgo(2, 17),
      },
    ],
    share_links: [],
  };
}

export function createEmptyDatabase(
  language: LanguageCode = 'en',
  displayName = 'Worker',
  primaryTrade = 'Daily Wage',
  extras?: ProfileSeedExtras
): LedgerDatabase {
  const now = new Date().toISOString();
  return {
    profiles: [
      {
        id: `prof_${Date.now()}`,
        display_name: displayName.trim() || 'Worker',
        primary_trade: primaryTrade.trim() || 'Daily Wage',
        preferred_language: language,
        avatar_url: extras?.avatar_url,
        phone: extras?.phone?.trim() || '',
        email: extras?.email?.trim() || '',
        emergency_contact_name: extras?.emergency_contact_name?.trim() || '',
        emergency_contact_phone: extras?.emergency_contact_phone?.trim() || '',
        home_location: extras?.home_location?.trim() || '',
        preferred_currency: 'INR',
        auth_provider: extras?.auth_provider || 'phone_email',
        privacy_accepted_at: now,
        is_demo_data: false,
        created_at: now,
        updated_at: now,
      },
    ],
    employers: [],
    worksites: [],
    jobs: [],
    wage_agreements: [],
    work_events: [],
    payments: [],
    advances: [],
    deductions: [],
    promises: [],
    corrections: [],
    audit_logs: [],
    share_links: [],
  };
}

export interface QuickSampleTranscript {
  id: string;
  label: string;
  languageTag: string;
  transcript: string;
  translationHint: string;
}

export const QUICK_SAMPLE_TRANSCRIPTS: QuickSampleTranscript[] = [
  {
    id: 'sample_kn_mix',
    label: 'Kanglish Advance (Fuzzy Match)',
    languageTag: 'MIX',
    transcript: 'Naale Ravi contractor hattira 500 advance tagondiddini',
    translationHint: 'Tests code-switched Kannada + Fuzzy Match prompt: Link to "Ravi - Construction Site A"?',
  },
  {
    id: 'sample_hi',
    label: 'Hindi Payment (हिन्दी)',
    languageTag: 'HI',
    transcript: 'आज मीना मैडम के अपार्टमेंट में 2 दिन की सफाई की और उन्होंने 1200 रुपये यूपीआई से दिए।',
    translationHint: 'Hindi payment/work extraction with fuzzy link to "Meena - Apartment Cleaning".',
  },
  {
    id: 'sample_en_query',
    label: 'Voice Query (Auto-Routes)',
    languageTag: 'QUERY',
    transcript: 'How much did Ravi pay me so far and how many workdays have no wage rate?',
    translationHint: 'Triggers intent: "query_account" — answers directly from confirmed ledger records!',
  },
  {
    id: 'sample_kn',
    label: 'Kannada Work + Rate (ಕನ್ನಡ)',
    languageTag: 'KN',
    transcript: 'ಇವತ್ತು ರವಿ ಸೈಟ್ ನಲ್ಲಿ 2 ದಿನ ಫೌಂಡೇಶನ್ ಕೆಲಸ ಮಾಡಿದೆ, 900 ರೂಪಾಯಿ ದಿನಗೂಲಿ ಒಪ್ಪಂದ ಆಗಿದೆ.',
    translationHint: 'Extracts 2 days + ₹900/day rate_per_unit in Kannada.',
  },
];
