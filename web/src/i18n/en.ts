export const en = {
  'app.name': 'Baari',
  'app.tagline': 'Hold your place in line without standing in it.',
  'app.skipToMain': 'Skip to main content',
  'lang.toggleLabel': 'Choose language',
  'theme.toDark': 'Switch to dark mode',
  'theme.toLight': 'Switch to light mode',

  'status.waiting': 'Waiting',
  'status.get_ready': 'Get ready',
  'status.your_turn': 'Your turn',
  'status.missed': 'Missed',
  'status.closed': 'Closed',

  'home.badge': 'No app install needed',
  'home.heading': 'Wait somewhere warm. Keep your turn.',
  'home.body':
    'Baari turns overnight hospital pavement queues into a calm numbered line on any phone.',
  'home.openKit': 'Open design kit',
  'home.nowServingSample': 'Now serving',
  'home.yourTokenSample': 'Your token',

  'notFound.title': 'Page not found',
  'notFound.body': 'This link does not match an active queue or token.',
  'notFound.backHome': 'Back to home',

  'kit.title': 'Design System Kit',
  'kit.subtitle': 'Internal verification screen — English and Hindi, light and dark, 360px ready.',
  'kit.section.buttons': 'Buttons (56px min height)',
  'kit.section.statuses': 'Status pills (word + colour + icon)',
  'kit.section.bigNumber': 'BigNumber (tabular lining numerals)',
  'kit.section.card': 'Card and layout surfaces',
  'kit.section.banners': 'Banners (info, warning, offline, error)',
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
} as const;

export type I18nKey = keyof typeof en;
export type Dictionary = Record<I18nKey, string>;
