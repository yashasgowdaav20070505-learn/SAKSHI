import type { LanguageCode, LedgerDatabase } from '../types/ledger';

export interface LanguageOptionMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  shortBadge: string;
}

export const SUPPORTED_LANGUAGES: LanguageOptionMeta[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', shortBadge: 'EN' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', shortBadge: 'ಕನ್ನಡ' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', shortBadge: 'हिन्दी' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', shortBadge: 'தமிழ்' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', shortBadge: 'తెలుగు' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', shortBadge: 'मराठी' },
];

export interface DemoEntityLocale {
  workerName: string;
  workerTrade: string;
  homeLocation: string;
  emergencyContactName: string;
  employers: Record<string, { name: string; category: string }>;
  worksites: Record<string, { name: string; location: string }>;
  jobs: Record<string, { title: string }>;
}

export const DEMO_ENTITY_TRANSLATIONS: Record<LanguageCode, DemoEntityLocale> = {
  en: {
    workerName: 'Ramesh',
    workerTrade: 'Masonry',
    homeLocation: 'Bengaluru, Karnataka',
    emergencyContactName: 'Lakshmi (Spouse)',
    employers: {
      emp_ravi_01: {
        name: 'Ravi - Construction Site A',
        category: 'Construction Contractor',
      },
      emp_meena_02: {
        name: 'Meena - Apartment Cleaning',
        category: 'Residential Maintenance',
      },
    },
    worksites: {
      site_whitefield_01: {
        name: 'Whitefield Block B Site',
        location: 'Whitefield Main Rd, Bengaluru',
      },
      site_indiranagar_02: {
        name: 'Orchid Residency Flats',
        location: 'Indiranagar 2nd Stage, Bengaluru',
      },
    },
    jobs: {
      job_ravi_plaster_01: { title: 'Plastering & Brick Masonry' },
      job_ravi_foundation_02: { title: 'Foundation Laying — Phase 2' },
      job_meena_cleaning_03: { title: 'Deep Cleaning & Upkeep' },
      job_meena_balcony_04: { title: 'Balcony & Terrace Wash' },
      job_meena_oct_05: { title: 'Festive Pre-Diwali Cleaning (Oct)' },
    },
  },
  kn: {
    workerName: 'ರಮೇಶ್',
    workerTrade: 'ಗಾರೆ ಕೆಲಸ',
    homeLocation: 'ಬೆಂಗಳೂರು, ಕರ್ನಾಟಕ',
    emergencyContactName: 'ಲಕ್ಷ್ಮಿ (ಪತ್ನಿ)',
    employers: {
      emp_ravi_01: {
        name: 'ರವಿ - ನಿರ್ಮಾಣ ಸೈಟ್ A',
        category: 'ನಿರ್ಮಾಣ ಕಂಟ್ರಾಕ್ಟರ್',
      },
      emp_meena_02: {
        name: 'ಮೀನಾ - ಅಪಾರ್ಟ್‌ಮೆಂಟ್ ಸ್ವಚ್ಛತೆ',
        category: 'ನಿವಾಸ ನಿರ್ವಹಣೆ',
      },
    },
    worksites: {
      site_whitefield_01: {
        name: 'ವೈಟ್‌ಫೀಲ್ಡ್ ಬ್ಲಾಕ್ B ಸೈಟ್',
        location: 'ವೈಟ್‌ಫೀಲ್ಡ್ ಮುಖ್ಯ ರಸ್ತೆ, ಬೆಂಗಳೂರು',
      },
      site_indiranagar_02: {
        name: 'ಆರ್ಕಿಡ್ ರೆಸಿಡೆನ್ಸಿ ಫ್ಲ್ಯಾಟ್ಸ್',
        location: 'ಇಂದಿರಾನಗರ 2ನೇ ಹಂತ, ಬೆಂಗಳೂರು',
      },
    },
    jobs: {
      job_ravi_plaster_01: { title: 'ಪ್ಲಾಸ್ಟರಿಂಗ್ ಮತ್ತು ಇಟ್ಟಿಗೆ ಗಾರೆ ಕೆಲಸ' },
      job_ravi_foundation_02: { title: 'ಅಡಿಪಾಯ ಕೆಲಸ — ಹಂತ 2' },
      job_meena_cleaning_03: { title: 'ಆಳವಾದ ಸ್ವಚ್ಛತೆ ಮತ್ತು ನಿರ್ವಹಣೆ' },
      job_meena_balcony_04: { title: 'ಬಾಲ್ಕನಿ ಮತ್ತು ಟೆರೇಸ್ ತೊಳೆಯುವುದು' },
      job_meena_oct_05: { title: 'ದೀಪಾವಳಿ ಪೂರ್ವ ಸ್ವಚ್ಛತೆ (ಅಕ್ಟೋಬರ್)' },
    },
  },
  hi: {
    workerName: 'रमेश',
    workerTrade: 'राजमिस्त्री',
    homeLocation: 'बेंगलुरु, कर्नाटक',
    emergencyContactName: 'लक्ष्मी (पत्नी)',
    employers: {
      emp_ravi_01: {
        name: 'रवि - निर्माण साइट A',
        category: 'निर्माण ठेकेदार',
      },
      emp_meena_02: {
        name: 'मीना - अपार्टमेंट सफ़ाई',
        category: 'आवासीय रखरखाव',
      },
    },
    worksites: {
      site_whitefield_01: {
        name: 'व्हाइटफील्ड ब्लॉक B साइट',
        location: 'व्हाइटफील्ड मेन रोड, बेंगलुरु',
      },
      site_indiranagar_02: {
        name: 'ऑर्किड रेजिडेंसी फ़्लैट्स',
        location: 'इंदिरानगर दूसरा चरण, बेंगलुरु',
      },
    },
    jobs: {
      job_ravi_plaster_01: { title: 'प्लास्टर और ईंट चिनाई' },
      job_ravi_foundation_02: { title: 'नींव निर्माण — चरण 2' },
      job_meena_cleaning_03: { title: 'डीप क्लीनिंग और रखरखाव' },
      job_meena_balcony_04: { title: 'बालकनी और छत धुलाई' },
      job_meena_oct_05: { title: 'दीवाली पूर्व सफ़ाई (अक्टूबर)' },
    },
  },
  ta: {
    workerName: 'ரமேஷ்',
    workerTrade: 'கொத்தனார் வேலை',
    homeLocation: 'பெங்களூரு, கர்நாடகா',
    emergencyContactName: 'லட்சுமி (மனைவி)',
    employers: {
      emp_ravi_01: {
        name: 'ரவி - கட்டுமான தளம் A',
        category: 'கட்டுமான ஒப்பந்ததாரர்',
      },
      emp_meena_02: {
        name: 'மீனா - அடுக்குமாடி சுத்தம்',
        category: 'குடியிருப்பு பராமரிப்பு',
      },
    },
    worksites: {
      site_whitefield_01: {
        name: 'வைட்ஃபீல்ட் பிளாக் B தளம்',
        location: 'வைட்ஃபீல்ட் மெயின் ரோடு, பெங்களூரு',
      },
      site_indiranagar_02: {
        name: 'ஆர்க்கிட் ரெசிடென்சி ஃப்ளாட்ஸ்',
        location: 'இந்திராநகர் 2வது கட்டம், பெங்களூரு',
      },
    },
    jobs: {
      job_ravi_plaster_01: { title: 'பூச்சு மற்றும் செங்கல் கொத்தனார் வேலை' },
      job_ravi_foundation_02: { title: 'அடித்தள வேலை — கட்டம் 2' },
      job_meena_cleaning_03: { title: 'ஆழமான சுத்தம் மற்றும் பராமரிப்பு' },
      job_meena_balcony_04: { title: 'பால்கனி மற்றும் மொட்டை மாடி கழுவுதல்' },
      job_meena_oct_05: { title: 'தீபாவளி முன் சுத்தம் (அக்டோபர்)' },
    },
  },
  te: {
    workerName: 'రమేష్',
    workerTrade: 'తాపీ పని',
    homeLocation: 'బెంగళూరు, కర్ణాటక',
    emergencyContactName: 'లక్ష్మి (భార్య)',
    employers: {
      emp_ravi_01: {
        name: 'రవి - నిర్మాణ సైట్ A',
        category: 'నిర్మాణ కాంట్రాక్టర్',
      },
      emp_meena_02: {
        name: 'మీనా - అపార్ట్‌మెంట్ క్లీనింగ్',
        category: 'నివాస నిర్వహణ',
      },
    },
    worksites: {
      site_whitefield_01: {
        name: 'వైట్‌ఫీల్డ్ బ్లాక్ B సైట్',
        location: 'వైట్‌ఫీల్డ్ మెయిన్ రోడ్, బెంగళూరు',
      },
      site_indiranagar_02: {
        name: 'ఆర్కిడ్ రెసిడెన్సీ ఫ్లాట్స్',
        location: 'ఇందిరానగర్ 2వ దశ, బెంగళూరు',
      },
    },
    jobs: {
      job_ravi_plaster_01: { title: 'ప్లాస్టరింగ్ మరియు ఇటుక తాపీ పని' },
      job_ravi_foundation_02: { title: 'పునాది పని — దశ 2' },
      job_meena_cleaning_03: { title: 'డీప్ క్లీనింగ్ మరియు నిర్వహణ' },
      job_meena_balcony_04: { title: 'బాల్కనీ మరియు టెర్రేస్ వాష్' },
      job_meena_oct_05: { title: 'దీపావళి ముందు శుభ్రత (అక్టోబర్)' },
    },
  },
  mr: {
    workerName: 'रमेश',
    workerTrade: 'गवंडी काम',
    homeLocation: 'बेंगळुरू, कर्नाटक',
    emergencyContactName: 'लक्ष्मी (पत्नी)',
    employers: {
      emp_ravi_01: {
        name: 'रवी - बांधकाम साइट A',
        category: 'बांधकाम कंत्राटदार',
      },
      emp_meena_02: {
        name: 'मीना - अपार्टमेंट स्वच्छता',
        category: 'निवासी देखभाल',
      },
    },
    worksites: {
      site_whitefield_01: {
        name: 'व्हाईटफील्ड ब्लॉक B साइट',
        location: 'व्हाईटफील्ड मेन रोड, बेंगळुरू',
      },
      site_indiranagar_02: {
        name: 'ऑर्किड रेसिडेन्सी फ्लॅट्स',
        location: 'इंदिरानगर टप्पा २, बेंगळुरू',
      },
    },
    jobs: {
      job_ravi_plaster_01: { title: 'प्लास्टर आणि वीट गवंडी काम' },
      job_ravi_foundation_02: { title: 'पायाभरणी काम — टप्पा २' },
      job_meena_cleaning_03: { title: 'खोल स्वच्छता आणि देखभाल' },
      job_meena_balcony_04: { title: 'बाल्कनी आणि टेरेस धुणे' },
      job_meena_oct_05: { title: 'दिवाळीपूर्व स्वच्छता (ऑक्टोबर)' },
    },
  },
};

const ALL_DEMO_NAMES = new Set(
  Object.values(DEMO_ENTITY_TRANSLATIONS).map((d) => d.workerName.toLowerCase())
);
const ALL_DEMO_TRADES = new Set([
  'masonry & daily wage',
  ...Object.values(DEMO_ENTITY_TRANSLATIONS).map((d) => d.workerTrade.toLowerCase()),
]);
const ALL_DEMO_LOCATIONS = new Set(
  Object.values(DEMO_ENTITY_TRANSLATIONS).map((d) => d.homeLocation.toLowerCase())
);
const ALL_DEMO_EMERGENCY_NAMES = new Set(
  Object.values(DEMO_ENTITY_TRANSLATIONS).map((d) => d.emergencyContactName.toLowerCase())
);

/**
 * Translates known demo entities (Ramesh, Ravi, Meena, worksites, jobs) immediately
 * when the worker switches language, without ever overwriting custom user-edited names.
 */
export function localizeDemoDatabase(db: LedgerDatabase, nextLang: LanguageCode): LedgerDatabase {
  const loc = DEMO_ENTITY_TRANSLATIONS[nextLang];
  const now = new Date().toISOString();

  return {
    ...db,
    profiles: db.profiles.map((p, idx) => {
      if (idx !== 0) return p;
      const shouldTranslateName = ALL_DEMO_NAMES.has((p.display_name || '').trim().toLowerCase());
      const shouldTranslateTrade = ALL_DEMO_TRADES.has((p.primary_trade || '').trim().toLowerCase());
      const shouldTranslateLocation =
        !p.home_location || ALL_DEMO_LOCATIONS.has(p.home_location.trim().toLowerCase());
      const shouldTranslateEmergency =
        !p.emergency_contact_name ||
        ALL_DEMO_EMERGENCY_NAMES.has(p.emergency_contact_name.trim().toLowerCase());

      return {
        ...p,
        preferred_language: nextLang,
        display_name: shouldTranslateName ? loc.workerName : p.display_name,
        primary_trade: shouldTranslateTrade ? loc.workerTrade : p.primary_trade,
        home_location: shouldTranslateLocation && p.is_demo_data ? loc.homeLocation : p.home_location,
        emergency_contact_name:
          shouldTranslateEmergency && p.is_demo_data
            ? loc.emergencyContactName
            : p.emergency_contact_name,
        updated_at: now,
      };
    }),
    employers: db.employers.map((emp) => {
      const tr = loc.employers[emp.id];
      return tr ? { ...emp, name: tr.name, category: tr.category } : emp;
    }),
    worksites: db.worksites.map((site) => {
      const tr = loc.worksites[site.id];
      return tr ? { ...site, name: tr.name, location: tr.location } : site;
    }),
    jobs: db.jobs.map((job) => {
      const tr = loc.jobs[job.id];
      return tr ? { ...job, title: tr.title } : job;
    }),
  };
}
