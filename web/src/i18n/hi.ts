import type { Dictionary } from './en';

/**
 * Hindi dictionary — lazily loaded only when the user selects Hindi
 * or `navigator.language` starts with `hi`.
 * Strictly Devanagari (only proper nouns Baari, SMS, PIN, QR allowed in Latin).
 */
export const hi: Dictionary = {
  'app.name': 'बारी',
  'app.tagline': 'लाइन में खड़े हुए बिना अपनी जगह पक्की करें।',
  'app.skipToMain': 'मुख्य सामग्री पर जाएं',
  'lang.toggleLabel': 'भाषा चुनें',
  'theme.toDark': 'डार्क मोड चालू करें',
  'theme.toLight': 'लाइट मोड चालू करें',

  'status.waiting': 'प्रतीक्षा में',
  'status.get_ready': 'तैयार हो जाएं',
  'status.your_turn': 'आपकी बारी',
  'status.missed': 'छूट गया',
  'status.closed': 'बंद',

  'home.badge': 'ऐप इंस्टॉल नहीं करना',
  'home.heading': 'गर्म जगह इंतज़ार करें। अपनी बारी संभालें।',
  'home.body':
    'बारी रातभर की अस्पताल लाइन को किसी भी फोन पर शांत डिजिटल टोकन लाइन में बदल देता है।',
  'home.openKit': 'डिज़ाइन किट खोलें',
  'home.nowServingSample': 'अभी चल रहा है',
  'home.yourTokenSample': 'आपका टोकन',

  'notFound.title': 'पेज नहीं मिला',
  'notFound.body': 'यह लिंक किसी सक्रिय लाइन या टोकन से मेल नहीं खाता।',
  'notFound.backHome': 'होम पर वापस जाएं',

  'kit.title': 'डिज़ाइन सिस्टम किट',
  'kit.subtitle': 'आंतरिक जांच पेज — अंग्रेज़ी और हिन्दी, लाइट और डार्क, छोटी मोबाइल स्क्रीन तैयार।',
  'kit.section.buttons': 'बटन (न्यूनतम 56 पिक्सल ऊंचाई)',
  'kit.section.statuses': 'स्टेटस पिल (शब्द + रंग + आइकन)',
  'kit.section.bigNumber': 'बड़ा नंबर (समान चौड़ाई के अंक)',
  'kit.section.card': 'कार्ड और लेआउट सतहें',
  'kit.section.banners': 'बैनर (जानकारी, चेतावनी, ऑफ़लाइन, त्रुटि)',
  'kit.section.fields': 'फ़ॉर्म फ़ील्ड (48 पिक्सल से बड़ा टैप लक्ष्य)',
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
  'kit.banner.warning': 'ठंड की चेतावनी: रात का तापमान 8 डिग्री से नीचे रह सकता है।',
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
};
