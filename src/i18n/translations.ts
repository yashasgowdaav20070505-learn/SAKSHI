import type { LanguageCode, LedgerEventType, ReconciliationStatus, RecordStatus } from '../types/ledger';
import { EXTRA_TRANSLATIONS } from './extraLanguages';

export interface TranslationDictionary {
  appName: string;
  appSubtitle: string;
  tagline: string;
  nav: {
    dashboard: string;
    voice: string;
    missingLinks: string;
    graph: string;
    wages: string;
    assistant: string;
    export: string;
    profile: string;
  };
  header: {
    selectLanguage: string;
    profileTooltip: string;
  };
  theme: {
    sageGlass: string;
    burgundyDark: string;
  };
  auth: {
    kicker: string;
    title: string;
    subtitle: string;
    signInTab: string;
    registerTab: string;
    continueGoogle: string;
    googleConnecting: string;
    orDivider: string;
    phoneOrEmailLabel: string;
    phoneOrEmailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    tradeLabel: string;
    homeLocationLabel: string;
    homeLocationPlaceholder: string;
    privacyTitle: string;
    privacyBody: string;
    privacyAccept: string;
    signInButton: string;
    createAccountButton: string;
    startWithDemoToggle: string;
    demoToggleHint: string;
    validationContact: string;
    validationName: string;
    validationPrivacy: string;
    returningUserNote: string;
  };
  profile: {
    title: string;
    subtitle: string;
    photoTitle: string;
    photoHint: string;
    uploadPhoto: string;
    changePhoto: string;
    removePhoto: string;
    personalSection: string;
    fullNameLabel: string;
    phoneLabel: string;
    homeLocationLabel: string;
    tradeLabel: string;
    trades: string[];
    emergencySection: string;
    emergencyNameLabel: string;
    emergencyNamePlaceholder: string;
    emergencyPhoneLabel: string;
    emergencyPhonePlaceholder: string;
    preferencesSection: string;
    currencyLabel: string;
    currencyValue: string;
    languageLabel: string;
    themeLabel: string;
    saveChanges: string;
    savedBanner: string;
    signOut: string;
    signOutHint: string;
    authProviderLabel: string;
  };
  onboarding: {
    kicker: string;
    title: string;
    subtitle: string;
    chooseLang: string;
    nameLabel: string;
    namePlaceholder: string;
    tradeLabel: string;
    privacyTitle: string;
    privacyBody: string;
    privacyAccept: string;
    startDemo: string;
    startFresh: string;
    trades: string[];
  };
  dashboard: {
    welcomeBack: string;
    tapToSpeak: string;
    speakingHint: string;
    kpiWorkdays: string;
    kpiJobs: string;
    kpiJobsSub: string;
    kpiPayments: string;
    kpiBalance: string;
    kpiBalanceNote: string;
    missingLinksTitle: string;
    missingLinksEmpty: string;
    resolveCta: string;
    recentActivityTitle: string;
    recentActivityEmpty: string;
    clearDemo: string;
    clearDemoConfirm: string;
    loadDemo: string;
    cancel: string;
    confirmClear: string;
    correctAction: string;
    confirmAction: string;
    missingWageAlert: (days: number, employer: string, job: string) => string;
    awaitingConfirmAlert: (employer: string, job: string) => string;
    disputedDeductionAlert: (amount: string, employer: string, job: string) => string;
    pendingPromiseAlert: (amount: string, employer: string) => string;
  };
  voice: {
    title: string;
    subtitle: string;
    startRecording: string;
    stopRecording: string;
    processing: string;
    recordingNow: string;
    micUnavailable: string;
    textFallbackTitle: string;
    textFallbackPlaceholder: string;
    extractButton: string;
    quickSamplesTitle: string;
    quickSamplesHint: string;
    modalTitle: string;
    modalSubtitle: string;
    originalTranscript: string;
    eventTypeLabel: string;
    employerLabel: string;
    worksiteLabel: string;
    jobLabel: string;
    durationLabel: string;
    unitLabel: string;
    amountLabel: string;
    rateUnitLabel: string;
    dateLabel: string;
    dueDateLabel: string;
    paymentMethodLabel: string;
    deductionReasonLabel: string;
    notesLabel: string;
    verifyWarning: string;
    confirmAndSave: string;
    saveAsPending: string;
    discard: string;
    mandatoryStepNote: string;
  };
  graph: {
    title: string;
    subtitle: string;
    graphTab: string;
    timelineTab: string;
    allEmployers: string;
    inspectorTitle: string;
    inspectorEmpty: string;
    workerNode: string;
    employerNode: string;
    worksiteNode: string;
    jobNode: string;
    workdaysNode: string;
    wageNode: string;
    paymentsNode: string;
    advancesNode: string;
    deductionsNode: string;
    promisesNode: string;
    missingWage: string;
    timelineTitle: string;
    timelineSubtitle: string;
    originalEntry: string;
    correctedTo: string;
    reasonLabel: string;
    makeCorrection: string;
    correctionModalTitle: string;
    newValueLabel: string;
    correctionReasonLabel: string;
    saveCorrection: string;
  };
  wages: {
    title: string;
    subtitle: string;
    disclaimer: string;
    expectedWage: string;
    recordedPayments: string;
    advances: string;
    deductions: string;
    balanceLabel: string;
    dailyRate: string;
    missingRateCta: string;
    logPaymentCta: string;
    workdaysLogged: string;
    formulaHint: string;
    disputedTag: string;
    resolveDispute: string;
    unfulfilledPromise: string;
    emptyState: string;
    addWageModalTitle: string;
    rateAmountLabel: string;
    effectiveDateLabel: string;
    saveWageRate: string;
    rangeAll: string;
    rangeThisMonth: string;
    rangeLastMonth: string;
    unpaidOnly: string;
    filteredEmpty: string;
    periodLabel: string;
  };
  assistant: {
    title: string;
    subtitle: string;
    placeholder: string;
    send: string;
    voiceAsk: string;
    stopVoiceAsk: string;
    listen: string;
    playing: string;
    thinking: string;
    groundedNote: string;
    quickQuestions: string[];
    greeting: string;
  };
  exportView: {
    title: string;
    subtitle: string;
    filterEmployer: string;
    filterStatus: string;
    allEmployers: string;
    allStatuses: string;
    previewReport: string;
    downloadCsv: string;
    printPdf: string;
    shareTitle: string;
    shareSubtitle: string;
    scopeLabel: string;
    expiryLabel: string;
    includeNotes: string;
    includePhone: string;
    generateShare: string;
    activeLinks: string;
    noActiveLinks: string;
    expiresIn: string;
    expired: string;
    revoked: string;
    copyLink: string;
    copied: string;
    revokeNow: string;
    previewShared: string;
    reportModalTitle: string;
    close: string;
    consentBanner: string;
  };
  statuses: Record<RecordStatus, string>;
  reconciliationStatuses: Record<ReconciliationStatus, string>;
  eventTypes: Record<LedgerEventType, string>;
  pwa: {
    installApp: string;
    installIOS: string;
    offlineBanner: string;
    iosTitle: string;
    iosStep1: string;
    iosStep2: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    appName: 'SAKSHI',
    appSubtitle: 'The Invisible Work Ledger',
    tagline: 'YOUR WORK HAPPENED. NEVER DISAPPEAR.',
    nav: {
      dashboard: 'Dashboard',
      voice: 'Voice Studio',
      missingLinks: 'Missing Links',
      graph: 'Memory Graph',
      wages: 'Wage Ledger',
      assistant: 'Ask Sakshi',
      export: 'Export & Share',
      profile: 'Profile & Settings',
    },
    header: {
      selectLanguage: 'Select language',
      profileTooltip: 'Worker Profile & Settings',
    },
    theme: {
      sageGlass: 'Editorial Sage',
      burgundyDark: 'Deep Burgundy',
    },
    auth: {
      kicker: 'PRIVATE WORKER MEMORY LEDGER',
      title: 'Speak your work. Keep every rupee accounted for.',
      subtitle: 'Record daily workdays, agreed wages, advances, and payments by voice in English, Kannada, Hindi, Tamil, Telugu, or Marathi.',
      signInTab: 'Sign In',
      registerTab: 'New Worker Registration',
      continueGoogle: 'Continue with Google',
      googleConnecting: 'Connecting Google account…',
      orDivider: 'Or continue with Phone / Email',
      phoneOrEmailLabel: 'Phone Number or Email',
      phoneOrEmailPlaceholder: '+91 98450 11223 or ramesh@example.com',
      passwordLabel: 'Password / PIN',
      passwordPlaceholder: 'Enter your 4+ digit PIN',
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'e.g. Ramesh',
      phoneLabel: 'Primary Phone Number',
      phonePlaceholder: '+91 98450 11223',
      tradeLabel: 'Primary Work / Trade',
      homeLocationLabel: 'Home Village / City',
      homeLocationPlaceholder: 'e.g. Bengaluru, Karnataka',
      privacyTitle: 'Your records belong only to you',
      privacyBody: 'All work logs stay privately on your device. Nothing is shared with any contractor or third party unless you explicitly create a temporary consent link.',
      privacyAccept: 'I understand my records belong only to me',
      signInButton: 'Sign In to Ledger',
      createAccountButton: 'Create Worker Account',
      startWithDemoToggle: 'Load sample work ledger (Ramesh)',
      demoToggleHint: 'Explore realistic workdays, payments, and missing-wage alerts right away.',
      validationContact: 'Please enter a phone number or email address to continue.',
      validationName: 'Please enter your full name to register.',
      validationPrivacy: 'Please accept the privacy commitment to continue.',
      returningUserNote: 'Your saved local ledger on this device will be restored automatically.',
    },
    profile: {
      title: 'Worker Profile & Settings',
      subtitle: 'Manage your identity, emergency contact, primary work trade, and local ledger preferences.',
      photoTitle: 'Profile Photo',
      photoHint: 'Upload a clear portrait photo (stored strictly on this device).',
      uploadPhoto: 'Upload Photo',
      changePhoto: 'Change Photo',
      removePhoto: 'Remove',
      personalSection: 'Personal & Trade Details',
      fullNameLabel: 'Full Name',
      phoneLabel: 'Primary Phone Number',
      homeLocationLabel: 'Home Village / City',
      tradeLabel: 'Primary Work Trade',
      trades: ['Masonry', 'Construction', 'Domestic Work', 'Agriculture', 'Daily Wage'],
      emergencySection: 'Emergency Contact',
      emergencyNameLabel: 'Emergency Contact Name',
      emergencyNamePlaceholder: 'e.g. Lakshmi (Spouse)',
      emergencyPhoneLabel: 'Emergency Contact Phone',
      emergencyPhonePlaceholder: '+91 98450 99887',
      preferencesSection: 'Ledger Preferences',
      currencyLabel: 'Preferred Currency',
      currencyValue: 'INR (₹) — Indian Rupee',
      languageLabel: 'App Language',
      themeLabel: 'Appearance',
      saveChanges: 'Save Profile',
      savedBanner: 'Profile saved securely on this device.',
      signOut: 'Sign Out',
      signOutHint: 'Signing out keeps all your recorded work logs safely stored on this device.',
      authProviderLabel: 'Sign-In Method',
    },
    onboarding: {
      kicker: 'PRIVATE WORKER MEMORY LEDGER',
      title: 'Speak your work. Keep every rupee accounted for.',
      subtitle: 'Record daily workdays, agreed wages, advances, and payments by voice in Kannada, Hindi, or English.',
      chooseLang: 'Choose your language',
      nameLabel: 'Your Name (optional)',
      namePlaceholder: 'e.g. Ramesh',
      tradeLabel: 'Primary Work / Trade',
      privacyTitle: 'Your records belong only to you',
      privacyBody: 'All work logs stay privately on your device. Nothing is shared with any contractor or third party unless you explicitly create a temporary consent link.',
      privacyAccept: 'I understand my records belong only to me',
      startDemo: 'Start with Sample Data (Ramesh)',
      startFresh: 'Start Fresh Ledger',
      trades: ['Masonry', 'Construction', 'Domestic Work', 'Daily Wage', 'Painting', 'Plumbing', 'Electrical'],
    },
    dashboard: {
      welcomeBack: 'Namaste',
      tapToSpeak: 'Tap to Speak',
      speakingHint: 'Speak in Kannada, Hindi, English, or mixed — nothing saves until you confirm.',
      kpiWorkdays: 'Total Recorded Workdays',
      kpiJobs: 'Active / Previous Jobs',
      kpiJobsSub: 'Active · Completed',
      kpiPayments: 'Recorded Payments (₹)',
      kpiBalance: 'Calculated Recorded Balance (₹)',
      kpiBalanceNote: 'Worker-reported deterministic math',
      missingLinksTitle: 'Missing-Link Alerts',
      missingLinksEmpty: 'All recorded jobs have wage rates and confirmed links.',
      resolveCta: 'Resolve',
      recentActivityTitle: 'Recent Activity Feed',
      recentActivityEmpty: 'No work events recorded yet. Tap to speak your first workday or payment.',
      clearDemo: 'Clear Demo Data',
      clearDemoConfirm: 'Clear all demo entries and start with an empty ledger?',
      loadDemo: 'Load Demo Data',
      cancel: 'Cancel',
      confirmClear: 'Yes, Clear Data',
      correctAction: 'Correct',
      confirmAction: 'Confirm',
      missingWageAlert: (days, employer, job) =>
        `${days} workdays recorded for ${employer} (${job}), but daily wage is missing`,
      awaitingConfirmAlert: (employer, job) =>
        `Unconfirmed entry waiting for your review under ${employer} (${job})`,
      disputedDeductionAlert: (amount, employer, job) =>
        `Disputed deduction of ${amount} logged for ${employer} (${job}) — needs review`,
      pendingPromiseAlert: (amount, employer) =>
        `Pending payment promise of ${amount} recorded from ${employer}`,
    },
    voice: {
      title: 'Voice Studio',
      subtitle: 'Speak naturally in Kannada, Hindi, English, or Kanglish/Hinglish. SAKSHI extracts a draft for your mandatory confirmation.',
      startRecording: 'Tap to Record Voice Note',
      stopRecording: 'Stop & Extract Draft',
      processing: 'Transcribing & extracting structured ledger draft…',
      recordingNow: 'Listening… Speak your workdays, rate, payment, or advance.',
      micUnavailable: 'Microphone permission denied or unavailable. Use the text box or quick sample transcripts below.',
      textFallbackTitle: 'Type or Paste Spoken Note (Fallback)',
      textFallbackPlaceholder: 'Example: Worked 3 days at Ravi site for plastering, received 1500 rupees cash today…',
      extractButton: 'Extract Draft for Review',
      quickSamplesTitle: 'Quick-Test Multilingual Voice Transcripts',
      quickSamplesHint: 'Tap any realistic sample below to test Gemini extraction and the confirmation modal immediately.',
      modalTitle: 'Confirm Extracted Record',
      modalSubtitle: 'Mandatory Worker Confirmation — Review or edit any field before saving to your ledger.',
      originalTranscript: 'Spoken / Typed Transcript',
      eventTypeLabel: 'Event Type',
      employerLabel: 'Employer / Contractor',
      worksiteLabel: 'Worksite / Location',
      jobLabel: 'Job / Task',
      durationLabel: 'Duration / Count',
      unitLabel: 'Unit',
      amountLabel: 'Amount / Rate (₹)',
      rateUnitLabel: 'Rate Basis',
      dateLabel: 'Event Date',
      dueDateLabel: 'Promised Due Date',
      paymentMethodLabel: 'Payment Mode',
      deductionReasonLabel: 'Deduction Reason',
      notesLabel: 'Worker Note',
      verifyWarning: 'Check Before Confirming',
      confirmAndSave: 'Confirm & Save',
      saveAsPending: 'Save as Awaiting Confirmation',
      discard: 'Discard Draft',
      mandatoryStepNote: 'Balances update only after you press Confirm & Save.',
    },
    graph: {
      title: 'Worker Memory Graph & Audit Timeline',
      subtitle: 'Visual map linking your employers, worksites, jobs, wages, payments, and immutable correction history.',
      graphTab: 'Memory Graph',
      timelineTab: 'Temporal Audit Timeline',
      allEmployers: 'All Employers',
      inspectorTitle: 'Selected Node Inspector',
      inspectorEmpty: 'Select any node in the graph to inspect linked workdays, payments, or apply an immutable correction.',
      workerNode: 'Worker',
      employerNode: 'Employer',
      worksiteNode: 'Worksite',
      jobNode: 'Job',
      workdaysNode: 'Workdays',
      wageNode: 'Wage Rate',
      paymentsNode: 'Payments',
      advancesNode: 'Advances',
      deductionsNode: 'Deductions',
      promisesNode: 'Promises',
      missingWage: 'Missing Wage Rate',
      timelineTitle: 'Immutable Temporal Audit Trail',
      timelineSubtitle: 'Original entries are never silently overwritten. Every edit creates a linked CORRECTS record.',
      originalEntry: 'Original Entry',
      correctedTo: 'Corrected To',
      reasonLabel: 'Reason',
      makeCorrection: 'Apply Correction',
      correctionModalTitle: 'Record Immutable Correction',
      newValueLabel: 'Corrected Value',
      correctionReasonLabel: 'Why was this corrected?',
      saveCorrection: 'Save CORRECTS Record',
    },
    wages: {
      title: 'Wage Intelligence & Reconciliation',
      subtitle: 'Deterministic employer-wise and job-wise math based strictly on your confirmed records.',
      disclaimer: 'All figures are calculated deterministically from your recorded entries. Balances are labeled as Calculated Recorded Balance (Worker-Reported).',
      expectedWage: 'Expected Recorded Wage',
      recordedPayments: 'Recorded Payments',
      advances: 'Advances',
      deductions: 'Deductions',
      balanceLabel: 'Calculated Recorded Balance (Worker-Reported)',
      dailyRate: 'Agreed Rate',
      missingRateCta: 'Add Missing Wage Rate',
      logPaymentCta: 'Log Payment',
      workdaysLogged: 'Confirmed Workdays',
      formulaHint: 'Expected Wage − Payments − Advances − Deductions',
      disputedTag: 'Disputed Deduction',
      resolveDispute: 'Mark Reviewed',
      unfulfilledPromise: 'Pending Promise',
      emptyState: 'No jobs recorded yet. Add your first voice note to see deterministic wage reconciliation.',
      addWageModalTitle: 'Resolve Missing Wage Agreement',
      rateAmountLabel: 'Wage Rate (₹)',
      effectiveDateLabel: 'Effective From',
      saveWageRate: 'Confirm Wage Agreement',
      rangeAll: 'All Time',
      rangeThisMonth: 'This Month',
      rangeLastMonth: 'Last Month',
      unpaidOnly: 'Unpaid Only',
      filteredEmpty: 'No confirmed work records found in the selected period.',
      periodLabel: 'Period',
    },
    assistant: {
      title: 'Conversational Memory Assistant',
      subtitle: 'Ask natural questions by voice or text. Answers use your exact deterministic ledger numbers.',
      placeholder: 'Ask about payments, unpaid workdays, advances, or missing wage rates…',
      send: 'Ask',
      voiceAsk: 'Voice Ask',
      stopVoiceAsk: 'Stop',
      listen: 'Listen',
      playing: 'Playing…',
      thinking: 'Checking your recorded ledger…',
      groundedNote: 'Grounded strictly in your local deterministic ledger totals.',
      quickQuestions: [
        'How much did Ravi pay me?',
        'Which workdays have no wage rate or payment?',
        'Summarize my balance with Meena',
        'List all my advances, deductions, and promises',
      ],
      greeting: 'Namaste! Ask me anything about your recorded workdays, employers, payments, advances, or missing wage details.',
    },
    exportView: {
      title: 'Portable History & Consent Export',
      subtitle: 'Your work history travels with you. Filter, export CSV, print a clean PDF statement, or share via a revocable consent link.',
      filterEmployer: 'Employer',
      filterStatus: 'Status',
      allEmployers: 'All Employers',
      allStatuses: 'All Statuses',
      previewReport: 'Live Statement Preview',
      downloadCsv: 'Export CSV',
      printPdf: 'Print / Save PDF',
      shareTitle: 'Consent-Based Share Link',
      shareSubtitle: 'Generate a temporary, read-only link with automatic expiration and one-tap revocation.',
      scopeLabel: 'Share Scope',
      expiryLabel: 'Link Expiration',
      includeNotes: 'Include personal notes',
      includePhone: 'Include employer phone numbers',
      generateShare: 'Generate Consent Link',
      activeLinks: 'Generated Consent Links',
      noActiveLinks: 'No share links generated yet. Your ledger remains completely private on this device.',
      expiresIn: 'Expires in',
      expired: 'Expired',
      revoked: 'Revoked',
      copyLink: 'Copy Link',
      copied: 'Copied',
      revokeNow: 'Revoke Immediately',
      previewShared: 'Preview Shared View',
      reportModalTitle: 'Worker-Reported Work History Statement',
      close: 'Close',
      consentBanner: 'Consent-Based Read-Only Snapshot — Worker-Reported Records Only',
    },
    statuses: {
      confirmed: 'Confirmed',
      awaiting_confirmation: 'Awaiting Confirmation',
      corrected: 'Corrected',
    },
    reconciliationStatuses: {
      missing_wage_info: 'Missing Wage Information',
      fully_reconciled: 'Fully Reconciled',
      partially_reconciled: 'Partially Reconciled',
      unreconciled_pending: 'Unreconciled — Payment Pending',
      needs_worker_review: 'Needs Worker Review (Overpayment / Missing Workdays)',
    },
    eventTypes: {
      work_logged: 'Workday Logged',
      wage_agreement: 'Wage Agreement',
      payment_received: 'Payment Received',
      advance_taken: 'Advance Taken',
      deduction_logged: 'Deduction Logged',
      promise_made: 'Payment Promise',
    },
    pwa: {
      installApp: 'Install App',
      installIOS: 'Install on iPhone',
      offlineBanner: 'Offline Mode — Your local work ledger remains fully accessible.',
      iosTitle: 'Install SAKSHI on iPhone / iPad',
      iosStep1: 'Tap the Share button in your Safari toolbar.',
      iosStep2: 'Scroll down and tap Add to Home Screen.',
    },
  },

  kn: {
    appName: 'ಸಾಕ್ಷಿ (SAKSHI)',
    appSubtitle: 'ಅದೃಶ್ಯ ಕೆಲಸದ ಲೆಕ್ಕಪುಸ್ತಕ',
    tagline: 'ನಿಮ್ಮ ಕೆಲಸ ನಡೆದಿದೆ. ಎಂದಿಗೂ ಮರೆಯಾಗಬಾರದು.',
    nav: {
      dashboard: 'ಮುಖಪುಟ',
      voice: 'ಧ್ವನಿ ದಾಖಲೆ',
      missingLinks: 'ಅಪೂರ್ಣ ಲಿಂಕ್',
      graph: 'ಮೆಮೊರಿ ಗ್ರಾಫ್',
      wages: 'ಕೂಲಿ ಲೆಕ್ಕ',
      assistant: 'ಸಾಕ್ಷಿ ಕೇಳಿ',
      export: 'ರಫ್ತು / ಹಂಚಿಕೆ',
      profile: 'ಪ್ರೊಫೈಲ್ & ಸೆಟ್ಟಿಂಗ್ಸ್',
    },
    header: {
      selectLanguage: 'ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
      profileTooltip: 'ಕಾರ್ಮಿಕ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್ಸ್',
    },
    theme: {
      sageGlass: 'ಸೇಜ್ ಗ್ಲಾಸ್',
      burgundyDark: 'ಡಾರ್ಕ್ ಬರ್ಗಂಡಿ',
    },
    auth: {
      kicker: 'ಖಾಸಗಿ ಕಾರ್ಮಿಕರ ಲೆಕ್ಕಪುಸ್ತಕ',
      title: 'ನಿಮ್ಮ ಕೆಲಸವನ್ನು ಮಾತಿನಲ್ಲಿ ಹೇಳಿ. ಪ್ರತಿ ರೂಪಾಯಿಯ ಲೆಕ್ಕ ಇಡಿ.',
      subtitle: 'ಕನ್ನಡ, ಹಿಂದಿ, ತಮಿಳು, ತೆಲುಗು, ಮರಾಠಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಧ್ವನಿ ಮೂಲಕ ಕೆಲಸದ ದಿನಗಳು, ಕೂಲಿ, ಮುಂಗಡ ಮತ್ತು ಪಾವತಿಗಳನ್ನು ದಾಖಲಿಸಿ.',
      signInTab: 'ಸೈನ್ ಇನ್',
      registerTab: 'ಹೊಸ ಕಾರ್ಮಿಕ ನೋಂದಣಿ',
      continueGoogle: 'Google ಮೂಲಕ ಮುಂದುವರಿಸಿ',
      googleConnecting: 'Google ಖಾತೆಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
      orDivider: 'ಅಥವಾ ಫೋನ್ / ಇಮೇಲ್ ಮೂಲಕ ಮುಂದುವರಿಸಿ',
      phoneOrEmailLabel: 'ಫೋನ್ ಸಂಖ್ಯೆ ಅಥವಾ ಇಮೇಲ್',
      phoneOrEmailPlaceholder: '+91 98450 11223 ಅಥವಾ ramesh@example.com',
      passwordLabel: 'ಪಾಸ್‌ವರ್ಡ್ / PIN',
      passwordPlaceholder: 'ನಿಮ್ಮ 4+ ಅಂಕಿಯ PIN ನಮೂದಿಸಿ',
      fullNameLabel: 'ಪೂರ್ಣ ಹೆಸರು',
      fullNamePlaceholder: 'ಉದಾ: ರಮೇಶ್',
      phoneLabel: 'ಮುಖ್ಯ ಫೋನ್ ಸಂಖ್ಯೆ',
      phonePlaceholder: '+91 98450 11223',
      tradeLabel: 'ಮುಖ್ಯ ಕೆಲಸ / ವೃತ್ತಿ',
      homeLocationLabel: 'ಸ್ವಗ್ರಾಮ / ನಗರ',
      homeLocationPlaceholder: 'ಉದಾ: ಬೆಂಗಳೂರು, ಕರ್ನಾಟಕ',
      privacyTitle: 'ನಿಮ್ಮ ದಾಖಲೆಗಳು ನಿಮಗೆ ಮಾತ್ರ ಸೇರಿವೆ',
      privacyBody: 'ಎಲ್ಲಾ ದಾಖಲೆಗಳು ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಖಾಸಗಿಯಾಗಿ ಉಳಿಯುತ್ತವೆ. ನಿಮ್ಮ ಅನುಮತಿ ಇಲ್ಲದೆ ಯಾರಿಗೂ ಹಂಚಲಾಗುವುದಿಲ್ಲ.',
      privacyAccept: 'ನನ್ನ ದಾಖಲೆಗಳು ನನಗೆ ಮಾತ್ರ ಸೇರಿವೆ ಎಂದು ನಾನು ಒಪ್ಪುತ್ತೇನೆ',
      signInButton: 'ಲೆಕ್ಕಪುಸ್ತಕಕ್ಕೆ ಸೈನ್ ಇನ್ ಮಾಡಿ',
      createAccountButton: 'ಕಾರ್ಮಿಕ ಖಾತೆ ರಚಿಸಿ',
      startWithDemoToggle: 'ಮಾದರಿ ಕೆಲಸದ ದಾಖಲೆಗಳೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ (ರಮೇಶ್)',
      demoToggleHint: 'ಮಾದರಿ ಕೆಲಸದ ದಿನಗಳು, ಪಾವತಿಗಳು ಮತ್ತು ಅಪೂರ್ಣ ಕೂಲಿ ಎಚ್ಚರಿಕೆಗಳನ್ನು ತಕ್ಷಣ ನೋಡಿ.',
      validationContact: 'ಮುಂದುವರಿಸಲು ಫೋನ್ ಸಂಖ್ಯೆ ಅಥವಾ ಇಮೇಲ್ ನಮೂದಿಸಿ.',
      validationName: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.',
      validationPrivacy: 'ಮುಂದುವರಿಸಲು ಗೌಪ್ಯತಾ ಒಪ್ಪಿಗೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
      returningUserNote: 'ಈ ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಿರುವ ನಿಮ್ಮ ಲೆಕ್ಕಪುಸ್ತಕ ತಕ್ಷಣ ಮರುಸ್ಥಾಪನೆಯಾಗುತ್ತದೆ.',
    },
    profile: {
      title: 'ಕಾರ್ಮಿಕ ಪ್ರೊಫೈಲ್ & ಸೆಟ್ಟಿಂಗ್ಸ್',
      subtitle: 'ನಿಮ್ಮ ಗುರುತು, ತುರ್ತು ಸಂಪರ್ಕ, ಮುಖ್ಯ ವೃತ್ತಿ ಮತ್ತು ಲೆಕ್ಕಪುಸ್ತಕದ ಆಯ್ಕೆಗಳನ್ನು ನಿರ್ವಹಿಸಿ.',
      photoTitle: 'ಪ್ರೊಫೈಲ್ ಫೋಟೋ',
      photoHint: 'ಸ್ಪಷ್ಟ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಉಳಿಯುತ್ತದೆ).',
      uploadPhoto: 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್',
      changePhoto: 'ಫೋಟೋ ಬದಲಾಯಿಸಿ',
      removePhoto: 'ತೆಗೆದುಹಾಕಿ',
      personalSection: 'ವೈಯಕ್ತಿಕ ಮತ್ತು ವೃತ್ತಿ ವಿವರಗಳು',
      fullNameLabel: 'ಪೂರ್ಣ ಹೆಸರು',
      phoneLabel: 'ಮುಖ್ಯ ಫೋನ್ ಸಂಖ್ಯೆ',
      homeLocationLabel: 'ಸ್ವಗ್ರಾಮ / ನಗರ',
      tradeLabel: 'ಮುಖ್ಯ ಕೆಲಸದ ವೃತ್ತಿ',
      trades: ['ಗಾರೆ ಕೆಲಸ', 'ನಿರ್ಮಾಣ ಕೆಲಸ', 'ಮನೆಗೆಲಸ', 'ಕೃಷಿ ಕೆಲಸ', 'ದಿನಗೂಲಿ'],
      emergencySection: 'ತುರ್ತು ಸಂಪರ್ಕ',
      emergencyNameLabel: 'ತುರ್ತು ಸಂಪರ್ಕದ ಹೆಸರು',
      emergencyNamePlaceholder: 'ಉದಾ: ಲಕ್ಷ್ಮಿ (ಪತ್ನಿ)',
      emergencyPhoneLabel: 'ತುರ್ತು ಫೋನ್ ಸಂಖ್ಯೆ',
      emergencyPhonePlaceholder: '+91 98450 99887',
      preferencesSection: 'ಲೆಕ್ಕಪುಸ್ತಕ ಆಯ್ಕೆಗಳು',
      currencyLabel: 'ಆದ್ಯತೆಯ ಕರೆನ್ಸಿ',
      currencyValue: 'INR (₹) — ಭಾರತೀಯ ರೂಪಾಯಿ',
      languageLabel: 'ಆ್ಯಪ್ ಭಾಷೆ',
      themeLabel: 'ಥೀಮ್',
      saveChanges: 'ಪ್ರೊಫೈಲ್ ಸೇವ್ ಮಾಡಿ',
      savedBanner: 'ಪ್ರೊಫೈಲ್ ಈ ಸಾಧನದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಸೇವ್ ಆಗಿದೆ.',
      signOut: 'ಸೈನ್ ಔಟ್',
      signOutHint: 'ಸೈನ್ ಔಟ್ ಮಾಡಿದರೂ ನಿಮ್ಮ ಎಲ್ಲಾ ಕೆಲಸದ ದಾಖಲೆಗಳು ಈ ಸಾಧನದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿರುತ್ತವೆ.',
      authProviderLabel: 'ಸೈನ್-ಇನ್ ವಿಧಾನ',
    },
    onboarding: {
      kicker: 'ಖಾಸಗಿ ಕಾರ್ಮಿಕರ ಲೆಕ್ಕಪುಸ್ತಕ',
      title: 'ನಿಮ್ಮ ಕೆಲಸವನ್ನು ಮಾತಿನಲ್ಲಿ ಹೇಳಿ. ಪ್ರತಿ ರೂಪಾಯಿಯ ಲೆಕ್ಕ ಇಡಿ.',
      subtitle: 'ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಧ್ವನಿ ಮೂಲಕ ಕೆಲಸದ ದಿನಗಳು, ಕೂಲಿ ದರ, ಮುಂಗಡ ಮತ್ತು ಪಾವತಿಗಳನ್ನು ದಾಖಲಿಸಿ.',
      chooseLang: 'ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
      nameLabel: 'ನಿಮ್ಮ ಹೆಸರು (ಐಚ್ಛಿಕ)',
      namePlaceholder: 'ಉದಾ: ರಮೇಶ್',
      tradeLabel: 'ಮುಖ್ಯ ಕೆಲಸ / ವೃತ್ತಿ',
      privacyTitle: 'ನಿಮ್ಮ ದಾಖಲೆಗಳು ನಿಮಗೆ ಮಾತ್ರ ಸೇರಿವೆ',
      privacyBody: 'ಎಲ್ಲಾ ದಾಖಲೆಗಳು ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಖಾಸಗಿಯಾಗಿ ಉಳಿಯುತ್ತವೆ. ನಿಮ್ಮ ಅನುಮತಿ ಇಲ್ಲದೆ ಯಾರಿಗೂ ಹಂಚಲಾಗುವುದಿಲ್ಲ.',
      privacyAccept: 'ನನ್ನ ದಾಖಲೆಗಳು ನನಗೆ ಮಾತ್ರ ಸೇರಿವೆ ಎಂದು ನಾನು ಒಪ್ಪುತ್ತೇನೆ',
      startDemo: 'ಮಾದರಿ ಡೇಟಾದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ (ರಮೇಶ್)',
      startFresh: 'ಹೊಸ ಲೆಕ್ಕಪುಸ್ತಕ ಪ್ರಾರಂಭಿಸಿ',
      trades: ['ಗಾರೆ ಕೆಲಸ', 'ನಿರ್ಮಾಣ ಕೆಲಸ', 'ಮನೆಗೆಲಸ', 'ದಿನಗೂಲಿ', 'ಪೇಂಟಿಂಗ್', 'ಪ್ಲಂಬಿಂಗ್', 'ಎಲೆಕ್ಟ್ರಿಕಲ್'],
    },
    dashboard: {
      welcomeBack: 'ನಮಸ್ಕಾರ',
      tapToSpeak: 'ಮಾತನಾಡಲು ಒತ್ತಿ',
      speakingHint: 'ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಹೇಳಿ — ನೀವು ದೃಢೀಕರಿಸುವವರೆಗೆ ಏನೂ ಸೇವ್ ಆಗುವುದಿಲ್ಲ.',
      kpiWorkdays: 'ಒಟ್ಟು ದಾಖಲಾದ ಕೆಲಸದ ದಿನಗಳು',
      kpiJobs: 'ಸಕ್ರಿಯ / ಹಿಂದಿನ ಕೆಲಸಗಳು',
      kpiJobsSub: 'ಸಕ್ರಿಯ · ಪೂರ್ಣಗೊಂಡಿದೆ',
      kpiPayments: 'ದಾಖಲಾದ ಪಾವತಿಗಳು (₹)',
      kpiBalance: 'ಲೆಕ್ಕಹಾಕಿದ ದಾಖಲಾದ ಬಾಕಿ (₹)',
      kpiBalanceNote: 'ಕಾರ್ಮಿಕರ ದಾಖಲೆ ಆಧಾರಿತ ನಿಖರ ಲೆಕ್ಕ',
      missingLinksTitle: 'ಅಪೂರ್ಣ ಮಾಹಿತಿ ಎಚ್ಚರಿಕೆಗಳು',
      missingLinksEmpty: 'ಎಲ್ಲಾ ಕೆಲಸಗಳಿಗೂ ಕೂಲಿ ದರ ಮತ್ತು ದೃಢೀಕರಣ ಪೂರ್ಣವಾಗಿದೆ.',
      resolveCta: 'ಸರಿಪಡಿಸಿ',
      recentActivityTitle: 'ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆಗಳು',
      recentActivityEmpty: 'ಇನ್ನೂ ಯಾವುದೇ ದಾಖಲೆ ಇಲ್ಲ. ನಿಮ್ಮ ಮೊದಲ ಕೆಲಸವನ್ನು ಧ್ವನಿ ಮೂಲಕ ದಾಖಲಿಸಿ.',
      clearDemo: 'ಮಾದರಿ ಡೇಟಾ ಅಳಿಸಿ',
      clearDemoConfirm: 'ಎಲ್ಲಾ ಮಾದರಿ ದಾಖಲೆಗಳನ್ನು ಅಳಿಸಿ ಖಾಲಿ ಲೆಕ್ಕಪುಸ್ತಕ ಪ್ರಾರಂಭಿಸಬೇಕೆ?',
      loadDemo: 'ಮಾದರಿ ಡೇಟಾ ಲೋಡ್ ಮಾಡಿ',
      cancel: 'ರದ್ದು',
      confirmClear: 'ಹೌದು, ಅಳಿಸಿ',
      correctAction: 'ತಿದ್ದುಪಡಿ',
      confirmAction: 'ದೃಢೀಕರಿಸಿ',
      missingWageAlert: (days, employer, job) =>
        `${employer} (${job}) ಗಾಗಿ ${days} ದಿನಗಳ ಕೆಲಸ ದಾಖಲಾಗಿದೆ, ಆದರೆ ದಿನಗೂಲಿ ದರ ಇಲ್ಲ`,
      awaitingConfirmAlert: (employer, job) =>
        `${employer} (${job}) ಅಡಿಯಲ್ಲಿ ದೃಢೀಕರಣಕ್ಕೆ ಕಾಯುತ್ತಿರುವ ದಾಖಲೆ ಇದೆ`,
      disputedDeductionAlert: (amount, employer, job) =>
        `${employer} (${job}) ಗಾಗಿ ${amount} ವಿವಾದಿತ ಕಡಿತ ದಾಖಲಾಗಿದೆ — ಪರಿಶೀಲಿಸಿ`,
      pendingPromiseAlert: (amount, employer) =>
        `${employer} ಅವರಿಂದ ${amount} ಪಾವತಿ ಭರವಸೆ ಬಾಕಿ ಇದೆ`,
    },
    voice: {
      title: 'ಧ್ವನಿ ಸ್ಟುಡಿಯೋ',
      subtitle: 'ಕನ್ನಡ, ಹಿಂದಿ, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಮಿಶ್ರ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ. ಸಾಕ್ಷಿ ಕರಡು ಸಿದ್ಧಪಡಿಸುತ್ತದೆ — ನೀವು ಪರಿಶೀಲಿಸಿ ಸೇವ್ ಮಾಡಿ.',
      startRecording: 'ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಲು ಒತ್ತಿ',
      stopRecording: 'ನಿಲ್ಲಿಸಿ & ವಿವರ ಪಡೆಯಿರಿ',
      processing: 'ಧ್ವನಿಯನ್ನು ಲೆಕ್ಕದ ಕರಡಾಗಿ ಪರಿವರ್ತಿಸಲಾಗುತ್ತಿದೆ…',
      recordingNow: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ… ಕೆಲಸದ ದಿನ, ಕೂಲಿ, ಪಾವತಿ ಅಥವಾ ಮುಂಗಡದ ಬಗ್ಗೆ ಹೇಳಿ.',
      micUnavailable: 'ಮೈಕ್ರೋಫೋನ್ ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗಿನ ಟೆಕ್ಸ್ಟ್ ಬಾಕ್ಸ್ ಅಥವಾ ಮಾದರಿ ವಾಕ್ಯಗಳನ್ನು ಬಳಸಿ.',
      textFallbackTitle: 'ಬರೆದು ದಾಖಲಿಸಿ (ಟೆಕ್ಸ್ಟ್ ಪರ್ಯಾಯ)',
      textFallbackPlaceholder: 'ಉದಾ: ರವಿ ಸೈಟ್‌ನಲ್ಲಿ 3 ದಿನ ಪ್ಲಾಸ್ಟರಿಂಗ್ ಮಾಡಿದೆ, ಇವತ್ತು 1500 ರೂಪಾಯಿ ಕ್ಯಾಶ್ ಕೊಟ್ಟರು…',
      extractButton: 'ಪರಿಶೀಲನೆಗೆ ಕರಡು ತಯಾರಿಸಿ',
      quickSamplesTitle: 'ತ್ವರಿತ ಪರೀಕ್ಷಾ ಧ್ವನಿ ಮಾದರಿಗಳು',
      quickSamplesHint: 'ಯಾವುದಾದರೂ ಮಾದರಿಯನ್ನು ಒತ್ತಿ ತಕ್ಷಣ ಕರಡು ಮತ್ತು ದೃಢೀಕರಣ ಪರದೆಯನ್ನು ಪರೀಕ್ಷಿಸಿ.',
      modalTitle: 'ದಾಖಲೆಯನ್ನು ದೃಢೀಕರಿಸಿ',
      modalSubtitle: 'ಕಡ್ಡಾಯ ಕಾರ್ಮಿಕ ದೃಢೀಕರಣ — ಸೇವ್ ಮಾಡುವ ಮೊದಲು ಯಾವುದೇ ವಿವರವನ್ನು ಬದಲಾಯಿಸಬಹುದು.',
      originalTranscript: 'ಧ್ವನಿ / ಬರಹದ ಮೂಲ ವಾಕ್ಯ',
      eventTypeLabel: 'ದಾಖಲೆಯ ಪ್ರಕಾರ',
      employerLabel: 'ಮಾಲೀಕರು / ಕಂಟ್ರಾಕ್ಟರ್',
      worksiteLabel: 'ಕೆಲಸದ ಸ್ಥಳ',
      jobLabel: 'ಕೆಲಸದ ವಿವರ',
      durationLabel: 'ದಿನ / ಗಂಟೆ ಸಂಖ್ಯೆ',
      unitLabel: 'ಘಟಕ',
      amountLabel: 'ಮೊತ್ತ / ದರ (₹)',
      rateUnitLabel: 'ದರದ ವಿಧಾನ',
      dateLabel: 'ದಿನಾಂಕ',
      dueDateLabel: 'ಭರವಸೆಯ ದಿನಾಂಕ',
      paymentMethodLabel: 'ಪಾವತಿ ವಿಧಾನ',
      deductionReasonLabel: 'ಕಡಿತದ ಕಾರಣ',
      notesLabel: 'ಟಿಪ್ಪಣಿ',
      verifyWarning: 'ಸೇವ್ ಮಾಡುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ',
      confirmAndSave: 'ದೃಢೀಕರಿಸಿ & ಸೇವ್ ಮಾಡಿ',
      saveAsPending: 'ದೃಢೀಕರಣ ಬಾಕಿಯಾಗಿ ಸೇವ್ ಮಾಡಿ',
      discard: 'ರದ್ದುಮಾಡಿ',
      mandatoryStepNote: 'ನೀವು ದೃಢೀಕರಿಸಿದ ನಂತರವೇ ಬಾಕಿ ಲೆಕ್ಕ ಬದಲಾಗುತ್ತದೆ.',
    },
    graph: {
      title: 'ಕಾರ್ಮಿಕ ಮೆಮೊರಿ ಗ್ರಾಫ್ ಮತ್ತು ಆಡಿಟ್ ಟೈಮ್‌ಲೈನ್',
      subtitle: 'ಮಾಲೀಕರು, ಕೆಲಸದ ಸ್ಥಳ, ಕೆಲಸ, ಕೂಲಿ, ಪಾವತಿ ಮತ್ತು ತಿದ್ದುಪಡಿ ಇತಿಹಾಸದ ಸಂಪೂರ್ಣ ಚಿತ್ರ.',
      graphTab: 'ಮೆಮೊರಿ ಗ್ರಾಫ್',
      timelineTab: 'ಆಡಿಟ್ ಟೈಮ್‌ಲೈನ್',
      allEmployers: 'ಎಲ್ಲಾ ಮಾಲೀಕರು',
      inspectorTitle: 'ಆಯ್ಕೆಮಾಡಿದ ನೋಡ್ ವಿವರ',
      inspectorEmpty: 'ವಿವರಗಳನ್ನು ನೋಡಲು ಅಥವಾ ತಿದ್ದುಪಡಿ ಮಾಡಲು ಗ್ರಾಫ್‌ನ ಯಾವುದೇ ನೋಡ್ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.',
      workerNode: 'ಕಾರ್ಮಿಕ',
      employerNode: 'ಮಾಲೀಕರು',
      worksiteNode: 'ಸ್ಥಳ',
      jobNode: 'ಕೆಲಸ',
      workdaysNode: 'ಕೆಲಸದ ದಿನಗಳು',
      wageNode: 'ಕೂಲಿ ದರ',
      paymentsNode: 'ಪಾವತಿಗಳು',
      advancesNode: 'ಮುಂಗಡ',
      deductionsNode: 'ಕಡಿತಗಳು',
      promisesNode: 'ಭರವಸೆಗಳು',
      missingWage: 'ಕೂಲಿ ದರ ಇಲ್ಲ',
      timelineTitle: 'ಬದಲಾಯಿಸಲಾಗದ ಆಡಿಟ್ ಇತಿಹಾಸ',
      timelineSubtitle: 'ಮೂಲ ದಾಖಲೆಗಳು ಎಂದಿಗೂ ಅಳಿಸಿಹೋಗುವುದಿಲ್ಲ. ಪ್ರತಿ ಬದಲಾವಣೆಗೂ CORRECTS ದಾಖಲೆ ಸೇರುತ್ತದೆ.',
      originalEntry: 'ಮೂಲ ದಾಖಲೆ',
      correctedTo: 'ತಿದ್ದುಪಡಿಯಾದ ಮೌಲ್ಯ',
      reasonLabel: 'ಕಾರಣ',
      makeCorrection: 'ತಿದ್ದುಪಡಿ ಮಾಡಿ',
      correctionModalTitle: 'ಶಾಶ್ವತ ತಿದ್ದುಪಡಿ ದಾಖಲಿಸಿ',
      newValueLabel: 'ಹೊಸ ಮೌಲ್ಯ',
      correctionReasonLabel: 'ತಿದ್ದುಪಡಿಯ ಕಾರಣವೇನು?',
      saveCorrection: 'CORRECTS ದಾಖಲೆ ಸೇವ್ ಮಾಡಿ',
    },
    wages: {
      title: 'ಕೂಲಿ ಬುದ್ಧಿವಂತಿಕೆ ಮತ್ತು ಲೆಕ್ಕ ಹೊಂದಾಣಿಕೆ',
      subtitle: 'ನಿಮ್ಮ ದೃಢೀಕೃತ ದಾಖಲೆಗಳ ಆಧಾರದ ಮೇಲೆ ನಿಖರ ಗಣಿತದ ಲೆಕ್ಕ.',
      disclaimer: 'ಎಲ್ಲಾ ಮೊತ್ತಗಳನ್ನು ನಿಮ್ಮ ದಾಖಲೆಗಳಿಂದ ನಿಖರ ಗಣಿತದಿಂದ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ. ಬಾಕಿಯನ್ನು "ಲೆಕ್ಕಹಾಕಿದ ದಾಖಲಾದ ಬಾಕಿ (ಕಾರ್ಮಿಕರ ದಾಖಲೆ)" ಎಂದು ತೋರಿಸಲಾಗಿದೆ.',
      expectedWage: 'ನಿರೀಕ್ಷಿತ ದಾಖಲಾದ ಕೂಲಿ',
      recordedPayments: 'ದಾಖಲಾದ ಪಾವತಿಗಳು',
      advances: 'ಮುಂಗಡ',
      deductions: 'ಕಡಿತಗಳು',
      balanceLabel: 'ಲೆಕ್ಕಹಾಕಿದ ದಾಖಲಾದ ಬಾಕಿ (ಕಾರ್ಮಿಕರ ದಾಖಲೆ)',
      dailyRate: 'ಒಪ್ಪಿದ ದರ',
      missingRateCta: 'ಕೂಲಿ ದರ ಸೇರಿಸಿ',
      logPaymentCta: 'ಪಾವತಿ ಸೇರಿಸಿ',
      workdaysLogged: 'ದೃಢೀಕೃತ ದಿನಗಳು',
      formulaHint: 'ನಿರೀಕ್ಷಿತ ಕೂಲಿ − ಪಾವತಿ − ಮುಂಗಡ − ಕಡಿತ',
      disputedTag: 'ವಿವಾದಿತ ಕಡಿತ',
      resolveDispute: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
      unfulfilledPromise: 'ಬಾಕಿ ಭರವಸೆ',
      emptyState: 'ಇನ್ನೂ ಯಾವುದೇ ಕೆಲಸ ದಾಖಲಾಗಿಲ್ಲ. ಧ್ವನಿ ದಾಖಲೆ ಸೇರಿಸಿ ಲೆಕ್ಕ ನೋಡಿ.',
      addWageModalTitle: 'ಕೂಲಿ ಒಪ್ಪಂದ ಸೇರಿಸಿ',
      rateAmountLabel: 'ಕೂಲಿ ದರ (₹)',
      effectiveDateLabel: 'ಜಾರಿ ದಿನಾಂಕ',
      saveWageRate: 'ಕೂಲಿ ದರ ದೃಢೀಕರಿಸಿ',
      rangeAll: 'ಎಲ್ಲಾ ಅವಧಿ',
      rangeThisMonth: 'ಈ ತಿಂಗಳು',
      rangeLastMonth: 'ಕಳೆದ ತಿಂಗಳು',
      unpaidOnly: 'ಬಾಕಿ ಮಾತ್ರ',
      filteredEmpty: 'ಆಯ್ಕೆಮಾಡಿದ ಅವಧಿಯಲ್ಲಿ ದೃಢೀಕೃತ ಕೆಲಸದ ದಾಖಲೆಗಳು ಇಲ್ಲ.',
      periodLabel: 'ಅವಧಿ',
    },
    assistant: {
      title: 'ಸಾಕ್ಷಿ ಮೆಮೊರಿ ಸಹಾಯಕ',
      subtitle: 'ಧ್ವನಿ ಅಥವಾ ಟೆಕ್ಸ್ಟ್ ಮೂಲಕ ನಿಮ್ಮ ಲೆಕ್ಕದ ಬಗ್ಗೆ ಪ್ರಶ್ನೆ ಕೇಳಿ.',
      placeholder: 'ಪಾವತಿ, ಬಾಕಿ ದಿನಗಳು, ಮುಂಗಡ ಅಥವಾ ಕೂಲಿ ದರದ ಬಗ್ಗೆ ಕೇಳಿ…',
      send: 'ಕೇಳಿ',
      voiceAsk: 'ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ',
      stopVoiceAsk: 'ನಿಲ್ಲಿಸಿ',
      listen: 'ಕೇಳಿಸಿಕೊಳ್ಳಿ',
      playing: 'ಪ್ಲೇ ಆಗುತ್ತಿದೆ…',
      thinking: 'ನಿಮ್ಮ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
      groundedNote: 'ನಿಮ್ಮ ಲೋಕಲ್ ನಿಖರ ಲೆಕ್ಕದ ಆಧಾರದ ಮೇಲೆ ಮಾತ್ರ ಉತ್ತರಿಸುತ್ತದೆ.',
      quickQuestions: [
        'ರವಿ ನನಗೆ ಎಷ್ಟು ಹಣ ಕೊಟ್ಟಿದ್ದಾರೆ?',
        'ಯಾವ ಕೆಲಸದ ದಿನಗಳಿಗೆ ಕೂಲಿ ದರ ಅಥವಾ ಪಾವತಿ ಇಲ್ಲ?',
        'ಮೀನಾ ಅವರ ಲೆಕ್ಕದ ಸಾರಾಂಶ ಕೊಡಿ',
        'ನನ್ನ ಎಲ್ಲಾ ಮುಂಗಡ, ಕಡಿತ ಮತ್ತು ಭರವಸೆಗಳನ್ನು ತೋರಿಸಿ',
      ],
      greeting: 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಕೆಲಸದ ದಿನಗಳು, ಮಾಲೀಕರು, ಪಾವತಿಗಳು ಅಥವಾ ಬಾಕಿ ಲೆಕ್ಕದ ಬಗ್ಗೆ ಏನು ಬೇಕಾದರೂ ಕೇಳಿ.',
    },
    exportView: {
      title: 'ಪೋರ್ಟಬಲ್ ಇತಿಹಾಸ ಮತ್ತು ಅನುಮತಿ ಹಂಚಿಕೆ',
      subtitle: 'ನಿಮ್ಮ ಕೆಲಸದ ದಾಖಲೆ ಯಾವಾಗಲೂ ನಿಮ್ಮೊಂದಿಗೆ ಇರುತ್ತದೆ. CSV, PDF ಪಡೆಯಿರಿ ಅಥವಾ ತಾತ್ಕಾಲಿಕ ಅನುಮತಿ ಲಿಂಕ್ ಹಂಚಿ.',
      filterEmployer: 'ಮಾಲೀಕರು',
      filterStatus: 'ಸ್ಥಿತಿ',
      allEmployers: 'ಎಲ್ಲಾ ಮಾಲೀಕರು',
      allStatuses: 'ಎಲ್ಲಾ ಸ್ಥಿತಿಗಳು',
      previewReport: 'ವರದಿ ಪೂರ್ವವೀಕ್ಷಣೆ',
      downloadCsv: 'CSV ಡೌನ್‌ಲೋಡ್',
      printPdf: 'ಪ್ರಿಂಟ್ / PDF',
      shareTitle: 'ಅನುಮತಿ ಆಧಾರಿತ ಹಂಚಿಕೆ ಲಿಂಕ್',
      shareSubtitle: 'ಸಮಯ ಮಿತಿಯೊಂದಿಗೆ ಸುರಕ್ಷಿತ ಲಿಂಕ್ ರಚಿಸಿ ಮತ್ತು ಬೇಕಾದಾಗ ತಕ್ಷಣ ರದ್ದುಮಾಡಿ.',
      scopeLabel: 'ಹಂಚಿಕೆ ವ್ಯಾಪ್ತಿ',
      expiryLabel: 'ಲಿಂಕ್ ಅವಧಿ',
      includeNotes: 'ವೈಯಕ್ತಿಕ ಟಿಪ್ಪಣಿಗಳನ್ನು ಸೇರಿಸಿ',
      includePhone: 'ಫೋನ್ ಸಂಖ್ಯೆಗಳನ್ನು ಸೇರಿಸಿ',
      generateShare: 'ಅನುಮತಿ ಲಿಂಕ್ ರಚಿಸಿ',
      activeLinks: 'ರಚಿಸಿದ ಹಂಚಿಕೆ ಲಿಂಕ್‌ಗಳು',
      noActiveLinks: 'ಇನ್ನೂ ಯಾವುದೇ ಹಂಚಿಕೆ ಲಿಂಕ್ ರಚಿಸಿಲ್ಲ. ನಿಮ್ಮ ದಾಖಲೆ ಸಂಪೂರ್ಣ ಖಾಸಗಿಯಾಗಿದೆ.',
      expiresIn: 'ಅವಧಿ ಬಾಕಿ',
      expired: 'ಅವಧಿ ಮುಗಿದಿದೆ',
      revoked: 'ರದ್ದುಗೊಂಡಿದೆ',
      copyLink: 'ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ',
      copied: 'ಕಾಪಿ ಆಯಿತು',
      revokeNow: 'ತಕ್ಷಣ ರದ್ದುಮಾಡಿ',
      previewShared: 'ಹಂಚಿಕೆ ನೋಟ ನೋಡಿ',
      reportModalTitle: 'ಕಾರ್ಮಿಕರ ದಾಖಲಿತ ಕೆಲಸದ ಇತಿಹಾಸ ವರದಿ',
      close: 'ಮುಚ್ಚಿ',
      consentBanner: 'ಅನುಮತಿ ಆಧಾರಿತ ಓದಲು ಮಾತ್ರ ದಾಖಲೆ — ಕಾರ್ಮಿಕರು ದಾಖಲಿಸಿದ ವಿವರಗಳು',
    },
    statuses: {
      confirmed: 'ದೃಢೀಕೃತ',
      awaiting_confirmation: 'ದೃಢೀಕರಣ ಬಾಕಿ',
      corrected: 'ತಿದ್ದುಪಡಿಯಾಗಿದೆ',
    },
    reconciliationStatuses: {
      missing_wage_info: 'ಕೂಲಿ ಮಾಹಿತಿ ಇಲ್ಲ',
      fully_reconciled: 'ಪೂರ್ಣ ಹೊಂದಾಣಿಕೆ',
      partially_reconciled: 'ಭಾಗಶಃ ಹೊಂದಾಣಿಕೆ',
      unreconciled_pending: 'ಹೊಂದಾಣಿಕೆಯಾಗಿಲ್ಲ — ಪಾವತಿ ಬಾಕಿ',
      needs_worker_review: 'ಪರಿಶೀಲನೆ ಅಗತ್ಯ (ಹೆಚ್ಚುವರಿ ಪಾವತಿ / ದಿನ ಬಾಕಿ)',
    },
    eventTypes: {
      work_logged: 'ಕೆಲಸದ ದಿನ',
      wage_agreement: 'ಕೂಲಿ ಒಪ್ಪಂದ',
      payment_received: 'ಪಾವತಿ ಸ್ವೀಕೃತಿ',
      advance_taken: 'ಮುಂಗಡ ಪಡೆದಿದ್ದು',
      deduction_logged: 'ಕಡಿತ ದಾಖಲೆ',
      promise_made: 'ಪಾವತಿ ಭರವಸೆ',
    },
    pwa: {
      installApp: 'ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ',
      installIOS: 'iPhone ನಲ್ಲಿ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ',
      offlineBanner: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್ — ನಿಮ್ಮ ಲೋಕಲ್ ಲೆಕ್ಕಪುಸ್ತಕ ಸಂಪೂರ್ಣ ಲಭ್ಯವಿದೆ.',
      iosTitle: 'iPhone / iPad ನಲ್ಲಿ SAKSHI ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ',
      iosStep1: 'Safari ಟೂಲ್‌ಬಾರ್‌ನಲ್ಲಿ Share ಬಟನ್ ಒತ್ತಿ.',
      iosStep2: 'ಕೆಳಗೆ ಸ್ಕ್ರಾಲ್ ಮಾಡಿ Add to Home Screen ಆಯ್ಕೆಮಾಡಿ.',
    },
  },

  hi: {
    appName: 'साक्षी (SAKSHI)',
    appSubtitle: 'अदृश्य काम का हिसाब-किताब',
    tagline: 'आपका काम हुआ है। कभी गायब नहीं होगा।',
    nav: {
      dashboard: 'डैशबोर्ड',
      voice: 'वॉइस स्टूडियो',
      missingLinks: 'अधूरे लिंक',
      graph: 'मेमोरी ग्राफ़',
      wages: 'मजदूरी हिसाब',
      assistant: 'साक्षी से पूछें',
      export: 'एक्सपोर्ट / शेयर',
      profile: 'प्रोफ़ाइल & सेटिंग्स',
    },
    header: {
      selectLanguage: 'भाषा चुनें',
      profileTooltip: 'कामगार प्रोफ़ाइल और सेटिंग्स',
    },
    theme: {
      sageGlass: 'सेज ग्लास',
      burgundyDark: 'डार्क बरगंडी',
    },
    auth: {
      kicker: 'निजी कामगार हिसाब बही',
      title: 'अपना काम बोलकर दर्ज करें। हर रुपये का पक्का हिसाब रखें।',
      subtitle: 'हिंदी, कन्नड़, तमिल, तेलुगु, मराठी या अंग्रेज़ी में बोलकर काम के दिन, मजदूरी, एडवांस और भुगतान रिकॉर्ड करें।',
      signInTab: 'साइन इन',
      registerTab: 'नया कामगार पंजीकरण',
      continueGoogle: 'Google के साथ जारी रखें',
      googleConnecting: 'Google खाता सत्यापित हो रहा है…',
      orDivider: 'या फ़ोन / ईमेल से जारी रखें',
      phoneOrEmailLabel: 'फ़ोन नंबर या ईमेल',
      phoneOrEmailPlaceholder: '+91 98450 11223 या ramesh@example.com',
      passwordLabel: 'पासवर्ड / PIN',
      passwordPlaceholder: 'अपना 4+ अंकों का PIN दर्ज करें',
      fullNameLabel: 'पूरा नाम',
      fullNamePlaceholder: 'जैसे: रमेश',
      phoneLabel: 'प्राथमिक फ़ोन नंबर',
      phonePlaceholder: '+91 98450 11223',
      tradeLabel: 'मुख्य काम / पेशा',
      homeLocationLabel: 'गृह गाँव / शहर',
      homeLocationPlaceholder: 'जैसे: बेंगलुरु, कर्नाटक',
      privacyTitle: 'आपके रिकॉर्ड केवल आपके हैं',
      privacyBody: 'सभी रिकॉर्ड आपके फोन में निजी रूप से सुरक्षित रहते हैं। आपकी सहमति के बिना किसी ठेकेदार या अन्य को कुछ भी साझा नहीं किया जाता।',
      privacyAccept: 'मैं समझता/समझती हूँ कि मेरे रिकॉर्ड केवल मेरे हैं',
      signInButton: 'हिसाब बही में साइन इन करें',
      createAccountButton: 'कामगार खाता बनाएं',
      startWithDemoToggle: 'नमूना कार्य बही के साथ शुरू करें (रमेश)',
      demoToggleHint: 'नमूना कार्य दिवस, भुगतान और लापता मजदूरी चेतावनी तुरंत देखें।',
      validationContact: 'जारी रखने के लिए फ़ोन नंबर या ईमेल दर्ज करें।',
      validationName: 'कृपया पंजीकरण के लिए अपना पूरा नाम दर्ज करें।',
      validationPrivacy: 'जारी रखने के लिए गोपनीयता सहमति चुनें।',
      returningUserNote: 'इस डिवाइस पर आपकी सहेजी गई हिसाब बही अपने-आप खुल जाएगी।',
    },
    profile: {
      title: 'कामगार प्रोफ़ाइल और सेटिंग्स',
      subtitle: 'अपनी पहचान, आपातकालीन संपर्क, मुख्य पेशा और स्थानीय बही प्राथमिकताएं प्रबंधित करें।',
      photoTitle: 'प्रोफ़ाइल फ़ोटो',
      photoHint: 'स्पष्ट फ़ोटो अपलोड करें (केवल इसी डिवाइस पर सुरक्षित रहेगी)।',
      uploadPhoto: 'फ़ोटो अपलोड करें',
      changePhoto: 'फ़ोटो बदलें',
      removePhoto: 'हटाएं',
      personalSection: 'व्यक्तिगत और पेशा विवरण',
      fullNameLabel: 'पूरा नाम',
      phoneLabel: 'प्राथमिक फ़ोन नंबर',
      homeLocationLabel: 'गृह गाँव / शहर',
      tradeLabel: 'मुख्य काम / पेशा',
      trades: ['राजमिस्त्री', 'निर्माण कार्य', 'घरेलू काम', 'खेती कार्य', 'दिहाड़ी मजदूरी'],
      emergencySection: 'आपातकालीन संपर्क',
      emergencyNameLabel: 'आपातकालीन संपर्क नाम',
      emergencyNamePlaceholder: 'जैसे: लक्ष्मी (पत्नी)',
      emergencyPhoneLabel: 'आपातकालीन फ़ोन नंबर',
      emergencyPhonePlaceholder: '+91 98450 99887',
      preferencesSection: 'हिसाब बही प्राथमिकताएं',
      currencyLabel: 'पसंदीदा मुद्रा',
      currencyValue: 'INR (₹) — भारतीय रुपया',
      languageLabel: 'ऐप भाषा',
      themeLabel: 'थीम',
      saveChanges: 'प्रोफ़ाइल सहेजें',
      savedBanner: 'प्रोफ़ाइल इस डिवाइस पर सुरक्षित रूप से सहेजी गई।',
      signOut: 'साइन आउट',
      signOutHint: 'साइन आउट करने पर भी आपके सभी दर्ज काम इस डिवाइस पर सुरक्षित रहेंगे।',
      authProviderLabel: 'साइन-इन माध्यम',
    },
    onboarding: {
      kicker: 'निजी कामगार हिसाब बही',
      title: 'अपना काम बोलकर दर्ज करें। हर रुपये का पक्का हिसाब रखें।',
      subtitle: 'हिंदी, कन्नड़ या अंग्रेज़ी में बोलकर काम के दिन, तय मजदूरी, एडवांस और भुगतान रिकॉर्ड करें।',
      chooseLang: 'अपनी भाषा चुनें',
      nameLabel: 'आपका नाम (वैकल्पिक)',
      namePlaceholder: 'जैसे: रमेश',
      tradeLabel: 'मुख्य काम / पेशा',
      privacyTitle: 'आपके रिकॉर्ड केवल आपके हैं',
      privacyBody: 'सभी रिकॉर्ड आपके फोन में निजी रूप से सुरक्षित रहते हैं। आपकी सहमति के बिना किसी ठेकेदार या अन्य को कुछ भी साझा नहीं किया जाता।',
      privacyAccept: 'मैं समझता/समझती हूँ कि मेरे रिकॉर्ड केवल मेरे हैं',
      startDemo: 'नमूना डेटा के साथ शुरू करें (रमेश)',
      startFresh: 'नया खाली हिसाब शुरू करें',
      trades: ['राजमिस्त्री', 'निर्माण कार्य', 'घरेलू काम', 'दिहाड़ी मजदूरी', 'पेंटिंग', 'प्लंबिंग', 'बिजली का काम'],
    },
    dashboard: {
      welcomeBack: 'नमस्ते',
      tapToSpeak: 'बोलने के लिए टैप करें',
      speakingHint: 'हिंदी, कन्नड़ या अंग्रेज़ी में बोलें — आपकी पुष्टि के बिना कुछ भी सेव नहीं होगा।',
      kpiWorkdays: 'कुल दर्ज काम के दिन',
      kpiJobs: 'सक्रिय / पिछले काम',
      kpiJobsSub: 'सक्रिय · पूर्ण',
      kpiPayments: 'दर्ज भुगतान (₹)',
      kpiBalance: 'गणना किया गया दर्ज बकाया (₹)',
      kpiBalanceNote: 'कामगार द्वारा दर्ज सटीक गणित',
      missingLinksTitle: 'अधूरी जानकारी चेतावनी',
      missingLinksEmpty: 'सभी दर्ज कामों की मजदूरी दर और पुष्टि पूरी है।',
      resolveCta: 'ठीक करें',
      recentActivityTitle: 'हाल की गतिविधियाँ',
      recentActivityEmpty: 'अभी कोई काम दर्ज नहीं है। पहला काम बोलकर दर्ज करें।',
      clearDemo: 'डेमो डेटा हटाएं',
      clearDemoConfirm: 'क्या सभी डेमो प्रविष्टियाँ हटाकर खाली बही शुरू करें?',
      loadDemo: 'डेमो डेटा लोड करें',
      cancel: 'रद्द करें',
      confirmClear: 'हाँ, डेटा हटाएं',
      correctAction: 'सुधारें',
      confirmAction: 'पुष्टि करें',
      missingWageAlert: (days, employer, job) =>
        `${employer} (${job}) के लिए ${days} दिन का काम दर्ज है, लेकिन दैनिक मजदूरी दर नहीं है`,
      awaitingConfirmAlert: (employer, job) =>
        `${employer} (${job}) के तहत एक प्रविष्टि आपकी पुष्टि के लिए रुकी है`,
      disputedDeductionAlert: (amount, employer, job) =>
        `${employer} (${job}) के लिए ${amount} की विवादित कटौती दर्ज है — समीक्षा करें`,
      pendingPromiseAlert: (amount, employer) =>
        `${employer} से ${amount} के भुगतान का वादा लंबित है`,
    },
    voice: {
      title: 'वॉइस स्टूडियो',
      subtitle: 'हिंदी, कन्नड़, अंग्रेज़ी या हिंग्लिश में बोलें। साक्षी ड्राफ़्ट बनाएगी — आप जांचकर पुष्टि करें।',
      startRecording: 'वॉइस नोट रिकॉर्ड करें',
      stopRecording: 'रोकें और ड्राफ़्ट निकालें',
      processing: 'आवाज़ को पढ़कर हिसाब का ड्राफ़्ट बनाया जा रहा है…',
      recordingNow: 'सुन रहे हैं… काम के दिन, दर, भुगतान या एडवांस बोलें।',
      micUnavailable: 'माइक्रोफ़ोन उपलब्ध नहीं है। नीचे टेक्स्ट बॉक्स या नमूना वाक्य आज़माएं।',
      textFallbackTitle: 'बोलने के बजाय लिखें (टेक्स्ट विकल्प)',
      textFallbackPlaceholder: 'उदाहरण: रवि साइट पर 3 दिन प्लास्टर किया, आज 1500 रुपये कैश मिले…',
      extractButton: 'समीक्षा के लिए ड्राफ़्ट बनाएं',
      quickSamplesTitle: 'त्वरित परीक्षण बहुभाषी नमूने',
      quickSamplesHint: 'किसी भी नमूने पर टैप करें और Gemini एक्सट्रैक्शन व पुष्टि मॉडल तुरंत जांचें।',
      modalTitle: 'निकाले गए रिकॉर्ड की पुष्टि करें',
      modalSubtitle: 'अनिवार्य कामगार पुष्टि — सेव करने से पहले कोई भी फ़ील्ड बदल सकते हैं।',
      originalTranscript: 'बोला या लिखा गया वाक्य',
      eventTypeLabel: 'घटना का प्रकार',
      employerLabel: 'मालिक / ठेकेदार',
      worksiteLabel: 'कार्यस्थल / स्थान',
      jobLabel: 'काम का नाम',
      durationLabel: 'अवधि / दिन',
      unitLabel: 'इकाई',
      amountLabel: 'राशि / दर (₹)',
      rateUnitLabel: 'दर का आधार',
      dateLabel: 'तारीख़',
      dueDateLabel: 'वादे की तारीख़',
      paymentMethodLabel: 'भुगतान माध्यम',
      deductionReasonLabel: 'कटौती का कारण',
      notesLabel: 'नोट',
      verifyWarning: 'पुष्टि से पहले जांचें',
      confirmAndSave: 'पुष्टि करें और सेव करें',
      saveAsPending: 'पुष्टि लंबित के रूप में सेव करें',
      discard: 'रद्द करें',
      mandatoryStepNote: 'बकाया राशि केवल आपकी पुष्टि के बाद ही अपडेट होती है।',
    },
    graph: {
      title: 'कामगार मेमोरी ग्राफ़ और ऑडिट टाइमलाइन',
      subtitle: 'मालिक, कार्यस्थल, काम, मजदूरी, भुगतान और अपरिवर्तनीय सुधार इतिहास का दृश्य मानचित्र।',
      graphTab: 'मेमोरी ग्राफ़',
      timelineTab: 'ऑडिट टाइमलाइन',
      allEmployers: 'सभी मालिक',
      inspectorTitle: 'चयनित नोड विवरण',
      inspectorEmpty: 'लिंक किए गए दिन, भुगतान देखने या सुधार दर्ज करने के लिए किसी भी नोड पर क्लिक करें।',
      workerNode: 'कामगार',
      employerNode: 'मालिक',
      worksiteNode: 'कार्यस्थल',
      jobNode: 'काम',
      workdaysNode: 'काम के दिन',
      wageNode: 'मजदूरी दर',
      paymentsNode: 'भुगतान',
      advancesNode: 'एडवांस',
      deductionsNode: 'कटौतियाँ',
      promisesNode: 'वादे',
      missingWage: 'मजदूरी दर नहीं है',
      timelineTitle: 'अपरिवर्तनीय समय ऑडिट इतिहास',
      timelineSubtitle: 'मूल प्रविष्टियाँ कभी चुपचाप नहीं मिटाई जातीं। हर सुधार एक नया CORRECTS रिकॉर्ड जोड़ता है।',
      originalEntry: 'मूल प्रविष्टि',
      correctedTo: 'सुधारा गया मान',
      reasonLabel: 'कारण',
      makeCorrection: 'सुधार दर्ज करें',
      correctionModalTitle: 'अपरिवर्तनीय सुधार रिकॉर्ड करें',
      newValueLabel: 'नया सुधारा मान',
      correctionReasonLabel: 'सुधार का कारण क्या है?',
      saveCorrection: 'CORRECTS रिकॉर्ड सेव करें',
    },
    wages: {
      title: 'मजदूरी बुद्धिमत्ता और मिलान',
      subtitle: 'आपके पुष्ट रिकॉर्ड पर आधारित सटीक मालिक-वार और काम-वार गणित।',
      disclaimer: 'सभी आंकड़े आपके दर्ज रिकॉर्ड से सटीक गणित द्वारा निकाले गए हैं। बकाया को "गणना किया गया दर्ज बकाया (कामगार द्वारा दर्ज)" कहा गया है।',
      expectedWage: 'अपेक्षित दर्ज मजदूरी',
      recordedPayments: 'दर्ज भुगतान',
      advances: 'एडवांस',
      deductions: 'कटौतियाँ',
      balanceLabel: 'गणना किया गया दर्ज बकाया (कामगार द्वारा दर्ज)',
      dailyRate: 'तय दर',
      missingRateCta: 'मजदूरी दर जोड़ें',
      logPaymentCta: 'भुगतान दर्ज करें',
      workdaysLogged: 'पुष्ट काम के दिन',
      formulaHint: 'अपेक्षित मजदूरी − भुगतान − एडवांस − कटौती',
      disputedTag: 'विवादित कटौती',
      resolveDispute: 'समीक्षित चिह्नित करें',
      unfulfilledPromise: 'लंबित वादा',
      emptyState: 'अभी कोई काम दर्ज नहीं है। मिलान देखने के लिए पहला वॉइस नोट जोड़ें।',
      addWageModalTitle: 'लापता मजदूरी दर जोड़ें',
      rateAmountLabel: 'मजदूरी दर (₹)',
      effectiveDateLabel: 'प्रभावी तारीख़',
      saveWageRate: 'मजदूरी दर पुष्टि करें',
      rangeAll: 'सभी समय',
      rangeThisMonth: 'इस महीने',
      rangeLastMonth: 'पिछले महीने',
      unpaidOnly: 'केवल बकाया',
      filteredEmpty: 'चयनित अवधि में कोई पुष्ट कार्य रिकॉर्ड नहीं मिला।',
      periodLabel: 'अवधि',
    },
    assistant: {
      title: 'संवादात्मक मेमोरी सहायक',
      subtitle: 'आवाज़ या टेक्स्ट में सवाल पूछें। उत्तर आपके सटीक स्थानीय हिसाब पर आधारित होते हैं।',
      placeholder: 'भुगतान, बकाया दिन, एडवांस या लापता मजदूरी दर के बारे में पूछें…',
      send: 'पूछें',
      voiceAsk: 'बोलकर पूछें',
      stopVoiceAsk: 'रोकें',
      listen: 'सुनें',
      playing: 'चल रहा है…',
      thinking: 'आपका हिसाब जांचा जा रहा है…',
      groundedNote: 'पूरी तरह आपके स्थानीय सटीक हिसाब के आंकड़ों पर आधारित।',
      quickQuestions: [
        'रवि ने मुझे कितना भुगतान किया?',
        'किन काम के दिनों की मजदूरी दर या भुगतान नहीं है?',
        'मीना के साथ मेरे हिसाब का सारांश बताएं',
        'मेरे सभी एडवांस, कटौतियाँ और वादे दिखाएं',
      ],
      greeting: 'नमस्ते! अपने दर्ज काम के दिनों, मालिकों, भुगतान या बकाया हिसाब के बारे में कुछ भी पूछें।',
    },
    exportView: {
      title: 'पोर्टेबल इतिहास और सहमति एक्सपोर्ट',
      subtitle: 'आपका काम का इतिहास आपके साथ रहता है। CSV डाउनलोड करें, PDF प्रिंट करें या रद्द करने योग्य सहमति लिंक बनाएं।',
      filterEmployer: 'मालिक',
      filterStatus: 'स्थिति',
      allEmployers: 'सभी मालिक',
      allStatuses: 'सभी स्थितियाँ',
      previewReport: 'लाइव रिपोर्ट प्रीव्यू',
      downloadCsv: 'CSV डाउनलोड',
      printPdf: 'प्रिंट / PDF सेव',
      shareTitle: 'सहमति-आधारित शेयर लिंक',
      shareSubtitle: 'समय सीमा और तुरंत रद्द करने के बटन के साथ सुरक्षित रीड-ओनली लिंक बनाएं।',
      scopeLabel: 'शेयर सीमा',
      expiryLabel: 'लिंक समाप्ति समय',
      includeNotes: 'व्यक्तिगत नोट्स शामिल करें',
      includePhone: 'मालिक के फ़ोन नंबर शामिल करें',
      generateShare: 'सहमति लिंक बनाएं',
      activeLinks: 'बनाए गए सहमति लिंक',
      noActiveLinks: 'अभी कोई शेयर लिंक नहीं बनाया गया है। आपका हिसाब पूरी तरह निजी है।',
      expiresIn: 'शेष समय',
      expired: 'समाप्त',
      revoked: 'रद्द किया गया',
      copyLink: 'लिंक कॉपी करें',
      copied: 'कॉपी हो गया',
      revokeNow: 'तुरंत रद्द करें',
      previewShared: 'शेयर दृश्य देखें',
      reportModalTitle: 'कामगार द्वारा दर्ज कार्य इतिहास विवरण',
      close: 'बंद करें',
      consentBanner: 'सहमति-आधारित रीड-ओनली स्नैपशॉट — केवल कामगार द्वारा दर्ज विवरण',
    },
    statuses: {
      confirmed: 'पुष्ट',
      awaiting_confirmation: 'पुष्टि लंबित',
      corrected: 'सुधारा गया',
    },
    reconciliationStatuses: {
      missing_wage_info: 'मजदूरी जानकारी अधूरी',
      fully_reconciled: 'पूर्ण मिलान',
      partially_reconciled: 'आंशिक मिलान',
      unreconciled_pending: 'अमिलान — भुगतान लंबित',
      needs_worker_review: 'कामगार समीक्षा आवश्यक (अधिक भुगतान / छूटे दिन)',
    },
    eventTypes: {
      work_logged: 'काम का दिन',
      wage_agreement: 'मजदूरी समझौता',
      payment_received: 'भुगतान प्राप्त',
      advance_taken: 'एडवांस लिया',
      deduction_logged: 'कटौती दर्ज',
      promise_made: 'भुगतान वादा',
    },
    pwa: {
      installApp: 'ऐप इंस्टॉल करें',
      installIOS: 'iPhone पर इंस्टॉल करें',
      offlineBanner: 'ऑफ़लाइन मोड — आपका स्थानीय काम का हिसाब पूरी तरह उपलब्ध है।',
      iosTitle: 'iPhone / iPad पर SAKSHI इंस्टॉल करें',
      iosStep1: 'Safari टूलबार में Share बटन टैप करें।',
      iosStep2: 'नीचे स्क्रॉल करें और Add to Home Screen टैप करें।',
    },
  },

  ...EXTRA_TRANSLATIONS,
};

export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}
