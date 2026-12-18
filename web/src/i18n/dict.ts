import type { Lang } from '@shared/types';

/**
 * Single i18n dictionary for Baari (English & Hindi).
 * Zero hard-coded patient-facing strings allowed anywhere in UI components.
 * Covered by `dict.test.ts` to guarantee 100% key parity and non-empty strings.
 */
export const dict = {
  en: {
    'app.name': 'Baari',
    'app.tagline': 'Hold your place in line without standing in it.',
    'app.skipToMain': 'Skip to main content',
    'lang.toggleLabel': 'Switch language',
    'lang.en': 'EN',
    'lang.hi': 'हिन्दी',
    'theme.toDark': 'Dark mode',
    'theme.toLight': 'Light mode',
    'theme.toggleAria': 'Toggle colour theme',

    'status.waiting': 'Waiting',
    'status.get_ready': 'Get ready',
    'status.your_turn': 'Your turn',
    'status.missed': 'Missed',
    'status.closed': 'Closed',

    'home.badge': 'Phase 0 Foundation',
    'home.heading': 'Wait somewhere warm. Keep your turn.',
    'home.body':
      'Baari turns overnight hospital pavement queues into a calm numbered line on any phone. No app install needed.',
    'home.openKit': 'Open Design System Kit',
    'home.nowServingSample': 'Now serving',
    'home.yourTokenSample': 'Your token',

    'notFound.title': 'Page not found',
    'notFound.body': 'This link does not match an active queue or token.',
    'notFound.backHome': 'Back to home',

    'kit.title': 'Design System Kit',
    'kit.subtitle': 'Internal verification screen (/__kit) — en + hi, light + dark, 360px ready.',
    'kit.section.buttons': 'Buttons (56px min height)',
    'kit.section.statuses': 'Status pills (word + colour + icon)',
    'kit.section.bigNumber': 'BigNumber (tabular lining numerals)',
    'kit.section.card': 'Card & layout surfaces',
    'kit.section.banners': 'Banners (info / warning / offline / error)',
    'kit.section.fields': 'Form fields (48px+ tap target)',
    'kit.section.skeleton': 'Skeleton loading states',
    'kit.section.toast': 'Toast feedback',

    'kit.btn.primary': 'Get my token',
    'kit.btn.secondary': 'Check line status',
    'kit.btn.danger': 'Close queue',
    'kit.btn.loading': 'Saving…',
    'kit.btn.disabled': 'Unavailable',

    'kit.bigNumber.label': 'Your token number',
    'kit.bigNumber.hint': '12 people ahead of you',

    'kit.card.title': 'General OPD — Morning line',
    'kit.card.meta': 'Now serving #32 · Updated just now',
    'kit.card.body': 'Stay indoors or nearby. We will alert you when 10 people are left ahead.',

    'kit.banner.info': 'Alerts sound best when your phone is not on silent.',
    'kit.banner.warning': 'Cold night advisory: temperature is expected below 8°C.',
    'kit.banner.offline': 'No internet. Showing last known status from 2 min ago.',
    'kit.banner.error': 'Could not update your turn. Please try again.',
    'kit.banner.retry': 'Retry',

    'kit.field.nameLabel': 'First name (optional)',
    'kit.field.namePlaceholder': 'e.g. Meera',
    'kit.field.nameHint': 'Helps the desk greet you calmly.',
    'kit.field.phoneLabel': 'Mobile number',
    'kit.field.phonePlaceholder': '10-digit number',
    'kit.field.phoneError': 'Enter a valid 10-digit mobile number.',

    'kit.toast.trigger': 'Show toast',
    'kit.toast.message': 'Token link copied.',
  },
  hi: {
    'app.name': 'बारी',
    'app.tagline': 'लाइन में खड़े हुए बिना अपनी जगह पक्की करें।',
    'app.skipToMain': 'मुख्य सामग्री पर जाएं',
    'lang.toggleLabel': 'भाषा बदलें',
    'lang.en': 'EN',
    'lang.hi': 'हिन्दी',
    'theme.toDark': 'डार्क मोड',
    'theme.toLight': 'लाइट मोड',
    'theme.toggleAria': 'रंग थीम बदलें',

    'status.waiting': 'प्रतीक्षा में',
    'status.get_ready': 'तैयार हो जाएं',
    'status.your_turn': 'आपकी बारी',
    'status.missed': 'छूट गया',
    'status.closed': 'बंद',

    'home.badge': 'फेज़ 0 आधार',
    'home.heading': 'गर्म जगह इंतज़ार करें। अपनी बारी संभालें।',
    'home.body':
      'बारी रातभर की अस्पताल लाइन को किसी भी फोन पर शांत डिजिटल टोकन लाइन में बदल देता है। ऐप इंस्टॉल नहीं करना पड़ता।',
    'home.openKit': 'डिज़ाइन सिस्टम किट खोलें',
    'home.nowServingSample': 'अभी चल रहा है',
    'home.yourTokenSample': 'आपका टोकन',

    'notFound.title': 'पेज नहीं मिला',
    'notFound.body': 'यह लिंक किसी सक्रिय लाइन या टोकन से मेल नहीं खाता।',
    'notFound.backHome': 'होम पर वापस जाएं',

    'kit.title': 'डिज़ाइन सिस्टम किट',
    'kit.subtitle': 'आंतरिक जांच पेज (/__kit) — हिन्दी + अंग्रेज़ी, लाइट + डार्क, 360px तैयार।',
    'kit.section.buttons': 'बटन (न्यूनतम 56px ऊंचाई)',
    'kit.section.statuses': 'स्टेटस पिल (शब्द + रंग + आइकन)',
    'kit.section.bigNumber': 'बड़ा नंबर (टैबुलर अंक)',
    'kit.section.card': 'कार्ड और लेआउट सतहें',
    'kit.section.banners': 'बैनर (जानकारी / चेतावनी / ऑफ़लाइन / त्रुटि)',
    'kit.section.fields': 'फ़ॉर्म फ़ील्ड (48px+ टैप लक्ष्य)',
    'kit.section.skeleton': 'स्केलेटन लोडिंग अवस्था',
    'kit.section.toast': 'टोस्ट संदेश',

    'kit.btn.primary': 'मेरा टोकन लें',
    'kit.btn.secondary': 'लाइन की स्थिति देखें',
    'kit.btn.danger': 'लाइन बंद करें',
    'kit.btn.loading': 'सेव हो रहा है…',
    'kit.btn.disabled': 'उपलब्ध नहीं',

    'kit.bigNumber.label': 'आपका टोकन नंबर',
    'kit.bigNumber.hint': 'आपसे आगे 12 लोग हैं',

    'kit.card.title': 'सामान्य ओपीडी — सुबह की लाइन',
    'kit.card.meta': 'अभी #32 चल रहा है · अभी अपडेट हुआ',
    'kit.card.body': 'अंदर या पास में आराम से रहें। आगे 10 लोग बचने पर हम आपको अलर्ट देंगे।',

    'kit.banner.info': 'फोन साइलेंट न होने पर अलर्ट आवाज़ साफ़ सुनाई देगी।',
    'kit.banner.warning': 'ठंड की चेतावनी: रात का तापमान 8°C से नीचे रह सकता है।',
    'kit.banner.offline': 'इंटरनेट नहीं है। 2 मिनट पहले की स्थिति दिखाई जा रही है।',
    'kit.banner.error': 'आपकी बारी अपडेट नहीं हो पाई। कृपया फिर से कोशिश करें।',
    'kit.banner.retry': 'फिर कोशिश करें',

    'kit.field.nameLabel': 'पहला नाम (वैकल्पिक)',
    'kit.field.namePlaceholder': 'जैसे मीरा',
    'kit.field.nameHint': 'इससे काउंटर पर आपको आसानी से बुलाया जा सकेगा।',
    'kit.field.phoneLabel': 'मोबाइल नंबर',
    'kit.field.phonePlaceholder': '10 अंकों का नंबर',
    'kit.field.phoneError': 'सही 10 अंकों का मोबाइल नंबर लिखें।',

    'kit.toast.trigger': 'टोस्ट दिखाएं',
    'kit.toast.message': 'टोकन लिंक कॉपी हो गया।',
  },
} as const satisfies Record<Lang, Record<string, string>>;

export type I18nKey = keyof typeof dict.en;
