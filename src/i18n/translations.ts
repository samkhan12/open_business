import type { LanguageCode } from '../types/atelier';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', dir: 'rtl' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
];

export interface TranslationBundle {
  navMen: string;
  navWomen: string;
  navKids: string;
  navTailoring: string;
  navVisit: string;
  bagLabel: string;

  languageLabel: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  serviceModeTitle: string;
  homeVisitBtn: string;
  shopVisitBtn: string;
  homeVisitDesc: string;
  shopVisitDesc: string;
  ctaStartDesign: string;
  ctaBrowseCloths: string;

  pillar1Title: string;
  pillar1Body: string;
  pillar2Title: string;
  pillar2Body: string;
  pillar3Title: string;
  pillar3Body: string;
  pillar4Title: string;
  pillar4Body: string;

  clothSectionEyebrow: string;
  clothSectionTitle: string;
  clothSectionDesc: string;
  fabricsAvailableLabel: string;
  stylesAvailableLabel: string;
  customizeMenBtn: string;
  customizeWomenBtn: string;
  customizeKidsBtn: string;

  styleGuideEyebrow: string;
  styleGuideTitle: string;
  styleGuideDesc: string;

  fabricIndexEyebrow: string;
  fabricIndexTitle: string;
  mensFabricsTab: string;
  womensFabricsTab: string;
  kidsFabricsTab: string;

  sampleVaultEyebrow: string;
  sampleVaultTitle: string;
  sampleVaultDesc: string;
  searchPlaceholder: string;
  showingLabel: string;
  samplesWord: string;
  homeVisitSampleNote: string;
  shopVisitSampleNote: string;
  requestSampleBtn: string;
  sampleAddedBtn: string;
  customizeStyleBtn: string;

  studioEyebrow: string;
  studioTitle: string;
  studioDesc: string;
  mensCustomTab: string;
  womensCustomTab: string;
  kidsCustomTab: string;
  step1Title: string;
  step2Title: string;
  step3Title: string;
  step4Title: string;
  step5Title: string;
  visualRefTitle: string;
  addCustomStyleTitle: string;
  addStyleBtn: string;
  addToBagBtn: string;
  raiseRequestTitle: string;
  raiseRequestBtn: string;
  submittingBtn: string;

  sizesEyebrow: string;
  sizesTitle: string;
  sizesDesc: string;
  newSizeBtn: string;
  closeFormBtn: string;
  useSizeBtn: string;

  apptEyebrow: string;
  apptTitle: string;
  apptDesc: string;
  bookVisitTab: string;
  shopLedgerTab: string;
  confirmHomeVisitBtn: string;
  confirmShopVisitBtn: string;

  faqEyebrow: string;
  faqTitle: string;
  faqDesc: string;
  faqDirectHelp: string;

  bagTitle: string;
  bagEmptyTitle: string;
  bagEmptyDesc: string;
  submitBagBtn: string;

  assistantBtn: string;
  assistantTitle: string;
  assistantSub: string;
  assistantPlaceholder: string;

  footerTagline: string;
  footerCopyright: string;
}

const EN: TranslationBundle = {
  navMen: 'Mens',
  navWomen: 'Womens',
  navKids: 'Kids',
  navTailoring: 'Custom Stitch',
  navVisit: 'Book Visit',
  bagLabel: 'Bag',

  languageLabel: 'Language',
  heroEyebrow: 'Cloth Shop & Custom Tailoring · Men, Women & Kids',
  heroTitle: 'Bespoke Tailoring & Fine Cloths — Crafted to Your Exact Fit',
  heroSubtitle:
    'Fine cottons, suiting & festive silks — custom stitched at our Lucknow shop or measured at home.',
  serviceModeTitle: 'How would you like to get measured?',
  homeVisitBtn: 'Home Visit (We Come to You)',
  shopVisitBtn: 'Visit Our Shop (Lucknow)',
  homeVisitDesc:
    'Our tailor (or female tailor specialist) comes to your home with cloth sample books and a measuring tape.',
  shopVisitDesc:
    'Visit Idrisian Bros at Dandaiya Bazaar, Sharma Market, Lucknow to touch full cloth rolls and get measured in person.',
  ctaStartDesign: 'Design Your Outfit',
  ctaBrowseCloths: 'See Cloths & Styles',

  pillar1Title: 'Cloths & 3.5m Suit Packs',
  pillar1Body: 'Buy cotton for shirts, wool/blend cloth for pants and suits, or 3.5m gift packs.',
  pillar2Title: 'Men’s Custom Stitching',
  pillar2Body: 'Everyday and formal shirts, pants, blazers, coats, 2-piece & 3-piece suits, safari, and sherwanis.',
  pillar3Title: 'Women’s Custom Stitching',
  pillar3Body: 'Tailored blazers, wide palazzos, kurtis, salwar suits, saree blouses, dresses, and bridal lehengas.',
  pillar4Title: 'Simple Home or Shop Measure',
  pillar4Body: 'Book a tailor at your doorstep online, or walk straight into our Lucknow tailoring centre.',

  clothSectionEyebrow: '02. Cloths & Easy Style Categories',
  clothSectionTitle: 'Shirts, Pants, Suits & Ethnic Collections',
  clothSectionDesc:
    'Browse our four main cloth and stitching groups for men and women. Photos show cloth samples and styles only (no prices on photos).',
  fabricsAvailableLabel: 'Cloths You Can Pick:',
  stylesAvailableLabel: 'Popular Styles:',
  customizeMenBtn: 'Design for Men',
  customizeWomenBtn: 'Design for Women',
  customizeKidsBtn: 'Design for Kids',

  styleGuideEyebrow: 'Visual Style Guide',
  styleGuideTitle: 'See Collars, Cuffs, Coat Lapels & Pant Cuts Clearly',
  styleGuideDesc:
    'Not sure what a collar, cuff, lapel, or pleat looks like? Check these simple photos and plain meanings before picking your outfit style.',

  fabricIndexEyebrow: 'Easy Cloth Guide',
  fabricIndexTitle: 'Which Cloth Goes Best With Each Outfit',
  mensFabricsTab: 'Men’s Cloths',
  womensFabricsTab: 'Women’s Cloths',
  kidsFabricsTab: 'Kids’ Cloths',

  sampleVaultEyebrow: 'Cloth Sample Gallery',
  sampleVaultTitle: 'Cloth Samples Only (No Prices on Photos)',
  sampleVaultDesc:
    'Tap any cloth sample to check how it feels and wears, add it to your request bag, or start designing your outfit with it.',
  searchPlaceholder: 'Search cotton, wool, linen, silk...',
  showingLabel: 'Showing',
  samplesWord: 'samples',
  homeVisitSampleNote: 'We bring these cloth books to your home visit',
  shopVisitSampleNote: 'Available to touch at Dandaiya Bazaar, Sharma Market, Lucknow',
  requestSampleBtn: 'Add Sample',
  sampleAddedBtn: 'Sample Added',
  customizeStyleBtn: 'Design With This',

  studioEyebrow: '01. Design & Custom Stitching Studio',
  studioTitle: 'Easy Step-by-Step Outfit Designer (Men, Women & Kids)',
  studioDesc:
    'Follow 5 easy steps: pick your outfit for Men, Women, or Kids, choose a cloth category (Cotton, Linen, Wool, Polyester, etc.), draw or upload your design idea, pin your visit on the map, and send your request.',
  mensCustomTab: 'For Men',
  womensCustomTab: 'For Women',
  kidsCustomTab: 'For Kids',
  step1Title: 'Step 1 · Who & Which Outfit?',
  step2Title: 'Step 2 · Pick Cloth Category (Or Use Your Own Cloth)',
  step3Title: 'Step 3 · Pick Style, Draw Sample & Upload Photo',
  step4Title: 'Step 4 · Choose Measurement & Map Location',
  step5Title: 'Step 5 · Final Review & Send Request',
  visualRefTitle: 'Picture Guide for Your Selected Outfit',
  addCustomStyleTitle: 'Add Any Extra Style Wish (Sent to Our Email)',
  addStyleBtn: 'Add Detail',
  addToBagBtn: 'Add Outfit to Request Bag',
  raiseRequestTitle: 'Send This Design Request Now',
  raiseRequestBtn: 'Send Tailoring Request',
  submittingBtn: 'Sending Request...',

  sizesEyebrow: '03. Saved Size Book',
  sizesTitle: 'Saved Measurements for Men, Women & Kids',
  sizesDesc:
    'Once we measure you at home or at our shop, your sizes stay saved here so you can order a new shirt, suit, kurti, or blouse anytime without measuring again.',
  newSizeBtn: 'Add New Size Card',
  closeFormBtn: 'Close Form',
  useSizeBtn: 'Use This Size',

  apptEyebrow: '03. Book a Visit & Shop Desk',
  apptTitle: 'Book a Home Measurement or Shop Visit',
  apptDesc:
    'Pick a date and time for our tailor to visit your home, or reserve a table at our Lucknow shop. Every booking is saved and sent to our team.',
  bookVisitTab: 'Book Home / Shop Visit',
  shopLedgerTab: 'Saved Bookings & Requests',
  confirmHomeVisitBtn: 'Book Home Measurement Visit',
  confirmShopVisitBtn: 'Book Shop Visit Table',

  faqEyebrow: '05. Common Questions',
  faqTitle: 'Simple Answers About Cloths, Sizes & Stitching',
  faqDesc:
    'Everything you need to know about buying uncut cloth, booking a home tailor, visiting our Lucknow shop, or stitching your own fabric.',
  faqDirectHelp: 'Need quick help from our head tailor?',

  bagTitle: 'Your Request Bag',
  bagEmptyTitle: 'Your request bag is empty',
  bagEmptyDesc:
    'Pick cloth samples from above or design a custom shirt, pant, suit, sherwani, kurti, or blouse to send your request.',
  submitBagBtn: 'Send Full Request to Idrisian Bros',

  assistantBtn: 'Quick Help',
  assistantTitle: 'Idrisian Bros Help Desk',
  assistantSub: 'Simple answers · Direct email & call',
  assistantPlaceholder: 'Ask about cloths, sizes, or timings...',

  footerTagline: 'Cloth House & Custom Tailoring for Men & Women',
  footerCopyright: 'All rights reserved.',
};

const HI: TranslationBundle = {
  navMen: 'पुरुष',
  navWomen: 'महिला',
  navKids: 'बच्चे',
  navTailoring: 'कस्टम सिलाई',
  navVisit: 'विजिट बुक करें',
  bagLabel: 'बैग',

  languageLabel: 'भाषा',
  heroEyebrow: 'कपड़ा स्टोर और कस्टम सिलाई · पुरुष, महिला और बच्चे',
  heroTitle: 'बेहतरीन कपड़े और कस्टम टेलरिंग — आपकी सही फिटिंग के लिए',
  heroSubtitle:
    'मुलायम कॉटन, सूट और सिल्क कपड़े — लखनऊ दुकान या घर बैठे नाप के साथ कस्टम सिलाई।',
  serviceModeTitle: 'आप नाप कैसे देना चाहेंगे?',
  homeVisitBtn: 'होम विजिट (हम आपके घर आएंगे)',
  shopVisitBtn: 'हमारी दुकान पर आएं (लखनऊ)',
  homeVisitDesc:
    'हमारे मास्टर टेलर (या महिला टेलर विशेषज्ञ) कपड़े के सैंपल और इंची टेप लेकर आपके घर आएंगे।',
  shopVisitDesc:
    'डंडैया बाजार, शर्मा मार्केट, लखनऊ में इदरीसियन ब्रदर्स आकर कपड़े देखें और दुकान पर नाप दें।',
  ctaStartDesign: 'अपना कपड़ा डिज़ाइन करें',
  ctaBrowseCloths: 'कपड़े और स्टाइल देखें',

  pillar1Title: 'कपड़े और 3.5 मीटर सूट पैक',
  pillar1Body: 'शर्ट के लिए कॉटन, पैंट और सूट के लिए वूल/ब्लेंड कपड़ा या 3.5 मीटर गिफ्ट पैक लें।',
  pillar2Title: 'पुरुषों की कस्टम सिलाई',
  pillar2Body: 'शर्ट, पैंट, ब्लेज़र, कोट, 2-पीस और 3-पीस सूट, सफारी और शेरवानी की सही फिटिंग।',
  pillar3Title: 'महिलाओं की कस्टम सिलाई',
  pillar3Body: 'ब्लेज़र, पलाज़ो, कुर्ती, सलवार सूट, साड़ी ब्लाउज, ड्रेस और ब्राइडल लहंगा।',
  pillar4Title: 'आसान घर या दुकान विजिट',
  pillar4Body: 'ऑनलाइन होम विजिट बुक करें या सीधे हमारी लखनऊ दुकान पर आएं।',

  clothSectionEyebrow: '02. कपड़े और आसान स्टाइल श्रेणियां',
  clothSectionTitle: 'शर्ट, पैंट, सूट और एथनिक कलेक्शन',
  clothSectionDesc:
    'पुरुषों और महिलाओं के कपड़ों और सिलाई की चार मुख्य श्रेणियां देखें। तस्वीरों में केवल कपड़े के सैंपल हैं (कोई कीमत नहीं)।',
  fabricsAvailableLabel: 'उपलब्ध कपड़े:',
  stylesAvailableLabel: 'पसंदीदा स्टाइल:',
  customizeMenBtn: 'पुरुषों के लिए डिज़ाइन करें',
  customizeWomenBtn: 'महिलाओं के लिए डिज़ाइन करें',
  customizeKidsBtn: 'बच्चों के लिए डिज़ाइन करें',

  styleGuideEyebrow: 'तस्वीरों के साथ स्टाइल गाइड',
  styleGuideTitle: 'कॉलर, कफ, कोट लैपल और पैंट कट को साफ देखें',
  styleGuideDesc:
    'अगर आप कॉलर, कफ या पैंट के प्लीट को समझना चाहते हैं, तो अपनी पसंद चुनने से पहले ये आसान तस्वीरें देखें।',

  fabricIndexEyebrow: 'कपड़ा चुनने की गाइड',
  fabricIndexTitle: 'किस पोशाक के लिए कौन सा कपड़ा सही है',
  mensFabricsTab: 'पुरुषों के कपड़े',
  womensFabricsTab: 'महिलाओं के कपड़े',
  kidsFabricsTab: 'बच्चों के कपड़े',

  sampleVaultEyebrow: 'कपड़ा सैंपल गैलरी',
  sampleVaultTitle: 'सिर्फ कपड़े के सैंपल (फोटो पर कोई कीमत नहीं)',
  sampleVaultDesc:
    'किसी भी सैंपल पर क्लिक करके कपड़ा समझें, बैग में जोड़ें या उसी से अपनी ड्रेस की सिलाई शुरू करें।',
  searchPlaceholder: 'कॉटन, वूल, लिनन, सिल्क खोजें...',
  showingLabel: 'दिखा रहे हैं',
  samplesWord: 'सैंपल',
  homeVisitSampleNote: 'होम विजिट के समय ये सैंपल बुक घर लाई जाएगी',
  shopVisitSampleNote: 'डंडैया बाजार, शर्मा मार्केट, लखनऊ में देखने के लिए उपलब्ध',
  requestSampleBtn: 'सैंपल जोड़ें',
  sampleAddedBtn: 'सैंपल जुड़ गया',
  customizeStyleBtn: 'इससे सिलाई करें',

  studioEyebrow: '01. डिज़ाइन और कस्टम सिलाई स्टूडियो',
  studioTitle: 'स्टेप 1 से फाइनल स्टेप तक आसान डिज़ाइन (पुरुष, महिला और बच्चे)',
  studioDesc:
    'पुरुष, महिला या बच्चों के लिए पोशाक चुनें, कपड़ा श्रेणी (कॉटन, लिनन, पॉलिएस्टर, वूल) चुनें, अपना डिज़ाइन बनाएं या फोटो अपलोड करें, मैप पर लोकेशन पिन करें और भेजें।',
  mensCustomTab: 'पुरुषों के लिए',
  womensCustomTab: 'महिलाओं के लिए',
  kidsCustomTab: 'बच्चों के लिए',
  step1Title: 'स्टेप 1 · पोशाक चुनें',
  step2Title: 'स्टेप 2 · कपड़े की श्रेणी चुनें (या अपना कपड़ा दें)',
  step3Title: 'स्टेप 3 · स्टाइल, स्केच और फोटो अपलोड',
  step4Title: 'स्टेप 4 · नाप और मैप लोकेशन चुनें',
  step5Title: 'स्टेप 5 · फाइनल समीक्षा और अनुरोध भेजें',
  visualRefTitle: 'आपकी चुनी हुई पोशाक की स्टाइल तस्वीरें',
  addCustomStyleTitle: 'कोई अतिरिक्त स्टाइल लिखें (ईमेल में जाएगा)',
  addStyleBtn: 'जोड़ें',
  addToBagBtn: 'डिज़ाइन को बैग में जोड़ें',
  raiseRequestTitle: 'अभी सिलाई का अनुरोध भेजें',
  raiseRequestBtn: 'सिलाई अनुरोध भेजें',
  submittingBtn: 'भेजा जा रहा है...',

  sizesEyebrow: '03. सेव की गई नाप बुक',
  sizesTitle: 'पुरुषों, महिलाओं और बच्चों के सेव किए गए नाप',
  sizesDesc:
    'घर या दुकान पर एक बार नाप देने के बाद आपका साइज यहां सुरक्षित रहता है, ताकि दोबारा बिना नाप के ऑर्डर दे सकें।',
  newSizeBtn: 'नया नाप जोड़ें',
  closeFormBtn: 'फॉर्म बंद करें',
  useSizeBtn: 'यह नाप चुनें',

  apptEyebrow: '03. विजिट बुकिंग और दुकान डेस्क',
  apptTitle: 'घर पर नाप या दुकान विजिट बुक करें',
  apptDesc:
    'टेलर को घर बुलाने के लिए तारीख चुनें या हमारी लखनऊ दुकान पर टेबल बुक करें।',
  bookVisitTab: 'होम / दुकान विजिट बुक करें',
  shopLedgerTab: 'सभी बुकिंग और ऑर्डर',
  confirmHomeVisitBtn: 'होम विजिट पक्की करें',
  confirmShopVisitBtn: 'दुकान विजिट बुक करें',

  faqEyebrow: '05. आम सवाल',
  faqTitle: 'कपड़ों, नाप और सिलाई के आसान जवाब',
  faqDesc:
    'कपड़ा खरीदने, घर पर टेलर बुलाने और हमारी लखनऊ दुकान पर आने से जुड़े जरूरी सवालों के जवाब।',
  faqDirectHelp: 'मास्टर टेलर से सीधी बात करनी है?',

  bagTitle: 'आपका रिक्वेस्ट बैग',
  bagEmptyTitle: 'आपका बैग खाली है',
  bagEmptyDesc:
    'ऊपर से कपड़े का सैंपल जोड़ें या कोई शर्ट, पैंट, सूट, शेरवानी, कुर्ती या ब्लाउज डिज़ाइन करें।',
  submitBagBtn: 'पूरा अनुरोध इदरीसियन ब्रदर्स को भेजें',

  assistantBtn: 'मदद डेस्क',
  assistantTitle: 'इदरीसियन ब्रदर्स मदद डेस्क',
  assistantSub: 'आसान जवाब · ईमेल और कॉल सहायता',
  assistantPlaceholder: 'कपड़े, नाप या समय के बारे में पूछें...',

  footerTagline: 'पुरुषों और महिलाओं के लिए कपड़ा स्टोर और कस्टम सिलाई',
  footerCopyright: 'सर्वाधिकार सुरक्षित।',
};

const UR: TranslationBundle = {
  navMen: 'مردانہ',
  navWomen: 'زنانہ',
  navKids: 'بچے',
  navTailoring: 'کسٹم سلائی',
  navVisit: 'وزٹ بک کریں',
  bagLabel: 'بیگ',

  languageLabel: 'زبان',
  heroEyebrow: 'کپڑے کی دکان اور کسٹم ٹیلرنگ · مرد، خواتین اور بچے',
  heroTitle: 'عمدہ کپڑے اور کسٹم ٹیلرنگ — آپ کی مکمل فٹنگ کے لیے',
  heroSubtitle:
    'عمدہ کاٹن، سوٹنگ اور ریشمی کپڑے — لکھنؤ شاپ یا گھر بیٹھے ناپ کے ساتھ کسٹم سلائی۔',
  serviceModeTitle: 'آپ ناپ کیسے دینا پسند کریں گے؟',
  homeVisitBtn: 'ہوم وزٹ (ہم آپ کے گھر آئیں گے)',
  shopVisitBtn: 'ہماری دکان پر آئیں (لکھنؤ)',
  homeVisitDesc:
    'ہمارے ماسٹر ٹیلر (یا لیڈیز ٹیلر اسپیشلسٹ) کپڑوں کے سیمپل اور انچی ٹیپ لے کر آپ کے گھر آئیں گے۔',
  shopVisitDesc:
    'ڈنڈایا بازار، شرما مارکیٹ، لکھنؤ میں ادریسین برادرز آ کر اصل کپڑا دیکھیں اور ناپ دیں۔',
  ctaStartDesign: 'اپنا لباس ڈیزائن کریں',
  ctaBrowseCloths: 'کپڑے اور اسٹائل دیکھیں',

  pillar1Title: 'کپڑے اور 3.5 میٹر سوٹ پیک',
  pillar1Body: 'شرٹ کے لیے کاٹن، پینٹ اور سوٹ کے لیے وول/بلینڈ یا 3.5 میٹر گفٹ پیک خریدیں۔',
  pillar2Title: 'مردانہ کسٹم سلائی',
  pillar2Body: 'شرٹ، پینٹ، بلیزر، کوٹ، 2-پیس اور 3-پیس سوٹ، سفاری اور شیروانی کی بہترین فٹنگ۔',
  pillar3Title: 'زنانہ کسٹم سلائی',
  pillar3Body: 'بلیزر، پلازو، کرتی، شلوار سوٹ، ساڑی بلاؤز، گاؤن اور برائیڈل لہنگا۔',
  pillar4Title: 'آسان ہوم یا شاپ ناپ',
  pillar4Body: 'آن لائن گھر پر ٹیلر بلائیں یا لکھنؤ میں ہمارے اسٹوڈیو تشریف لائیں۔',

  clothSectionEyebrow: '02. کپڑے اور آسان اسٹائل کیٹیگریز',
  clothSectionTitle: 'شرٹ، پینٹ، سوٹ اور روایتی لباس',
  clothSectionDesc:
    'مردوں اور خواتین کے کپڑوں اور سلائی کے چار بنیادی حصے دیکھیں۔ تصویروں میں صرف سیمپل ہیں (قیمت درج نہیں)۔',
  fabricsAvailableLabel: 'دستیاب کپڑے:',
  stylesAvailableLabel: 'مقبول اسٹائل:',
  customizeMenBtn: 'مردانہ ڈیزائن کریں',
  customizeWomenBtn: 'زنانہ ڈیزائن کریں',
  customizeKidsBtn: 'بچوں کے لیے ڈیزائن کریں',

  styleGuideEyebrow: 'تصویری اسٹائل گائیڈ',
  styleGuideTitle: 'کالر، کف، کوٹ لیپل اور پینٹ کے کٹ صاف دیکھیں',
  styleGuideDesc:
    'اگر آپ کالر، کف یا پلیٹ کے فرق کو سمجھنا چاہتے ہیں تو انتخاب سے پہلے یہ آسان تصویری گائیڈ دیکھیں۔',

  fabricIndexEyebrow: 'آسان کپڑا گائیڈ',
  fabricIndexTitle: 'کس لباس کے لیے کون سا کپڑا بہتر ہے',
  mensFabricsTab: 'مردانہ کپڑے',
  womensFabricsTab: 'زنانہ کپڑے',
  kidsFabricsTab: 'بچوں کے کپڑے',

  sampleVaultEyebrow: 'کپڑا سیمپل گیلری',
  sampleVaultTitle: 'صرف کپڑے کے سیمپل (تصویر پر قیمت نہیں)',
  sampleVaultDesc:
    'کسی بھی سیمپل پر کلک کر کے تفصیل دیکھیں، بیگ میں شامل کریں یا اس کے ساتھ اپنی سلائی شروع کریں۔',
  searchPlaceholder: 'کاٹن، وول، لینن، سلک تلاش کریں...',
  showingLabel: 'دکھایا جا رہا ہے',
  samplesWord: 'سیمپل',
  homeVisitSampleNote: 'ہوم وزٹ کے وقت یہ سیمپل بک گھر لائی جائے گی',
  shopVisitSampleNote: 'ڈنڈایا بازار، شرما مارکیٹ، لکھنؤ میں دستیاب',
  requestSampleBtn: 'سیمپل شامل کریں',
  sampleAddedBtn: 'سیمپل شامل ہو گیا',
  customizeStyleBtn: 'اس سے سلائی کریں',

  studioEyebrow: '01. ڈیزائن اور کسٹم ٹیلرنگ اسٹوڈیو',
  studioTitle: 'قدم 1 سے آخری مرحلے تک آسان ڈیزائن (مرد، خواتین اور بچے)',
  studioDesc:
    'مرد، خواتین یا بچوں کے لیے لباس چنیں، کپڑے کی قسم چنیں، ڈیزائن بنائیں یا تصویر اپلوڈ کریں، میپ پر جگہ منتخب کریں اور درخواست بھیجیں۔',
  mensCustomTab: 'مردوں کے لیے',
  womensCustomTab: 'خواتین کے لیے',
  kidsCustomTab: 'بچوں کے لیے',
  step1Title: 'مرحلہ 1 · لباس چنیں',
  step2Title: 'مرحلہ 2 · کپڑے کی قسم چنیں (یا اپنا کپڑا دیں)',
  step3Title: 'مرحلہ 3 · اسٹائل، اسکیچ اور تصویر اپلوڈ',
  step4Title: 'مرحلہ 4 · ناپ اور میپ لوکیشن منتخب کریں',
  step5Title: 'مرحلہ 5 · آخری جائزہ اور درخواست بھیجیں',
  visualRefTitle: 'آپ کے منتخب لباس کی اسٹائل تصاویر',
  addCustomStyleTitle: 'کوئی اضافی اسٹائل لکھیں (ای میل میں شامل ہوگا)',
  addStyleBtn: 'شامل کریں',
  addToBagBtn: 'بیگ میں شامل کریں',
  raiseRequestTitle: 'ابھی سلائی کی درخواست بھیجیں',
  raiseRequestBtn: 'درخواست بھیجیں',
  submittingBtn: 'بھیجا جا رہا ہے...',

  sizesEyebrow: '03. محفوظ ناپ بک',
  sizesTitle: 'مرد، خواتین اور بچوں کے محفوظ ناپ',
  sizesDesc:
    'گھر یا دکان پر ایک بار ناپ لینے کے بعد آپ کا سائز یہاں محفوظ رہتا ہے تاکہ آئندہ آسانی سے دوبارہ آرڈر ہو سکے۔',
  newSizeBtn: 'نیا ناپ شامل کریں',
  closeFormBtn: 'فارم بند کریں',
  useSizeBtn: 'یہ ناپ استعمال کریں',

  apptEyebrow: '03. وزٹ بکنگ اور شاپ ڈیسک',
  apptTitle: 'ہوم ناپ یا شاپ وزٹ بک کریں',
  apptDesc:
    'گھر پر ٹیلر بلانے کے لیے دن اور وقت چنیں یا لکھنؤ شاپ پر ٹیبل بک کریں۔',
  bookVisitTab: 'ہوم / شاپ وزٹ بک کریں',
  shopLedgerTab: 'محفوظ بکنگ اور آرڈرز',
  confirmHomeVisitBtn: 'ہوم وزٹ بک کریں',
  confirmShopVisitBtn: 'شاپ وزٹ بک کریں',

  faqEyebrow: '05. عام سوالات',
  faqTitle: 'کپڑوں، ناپ اور سلائی کے آسان جوابات',
  faqDesc:
    'کپڑا خریدنے، گھر پر ٹیلر بلانے اور لکھنؤ شاپ پر آنے سے متعلق ضروری معلومات۔',
  faqDirectHelp: 'ماسٹر ٹیلر سے براہ راست رابطہ کریں',

  bagTitle: 'آپ کا ریکوئسٹ بیگ',
  bagEmptyTitle: 'آپ کا بیگ خالی ہے',
  bagEmptyDesc:
    'اوپر سے کپڑے کا سیمپل چنیں یا شرٹ، پینٹ، سوٹ، شیروانی، کرتی یا بلاؤز ڈیزائن کریں۔',
  submitBagBtn: 'مکمل درخواست ادریسین برادرز کو بھیجیں',

  assistantBtn: 'فوری مدد',
  assistantTitle: 'ادریسین برادرز ہیلپ ڈیسک',
  assistantSub: 'آسان جوابات · ای میل اور فون رابطہ',
  assistantPlaceholder: 'کپڑے، ناپ یا اوقات کے بارے میں پوچھیں...',

  footerTagline: 'مردوں اور خواتین کے لیے کپڑا گھر اور کسٹم ٹیلرنگ',
  footerCopyright: 'جملہ حقوق محفوظ ہیں۔',
};

const AR: TranslationBundle = {
  navMen: 'الرجال',
  navWomen: 'النساء',
  navKids: 'الأطفال',
  navTailoring: 'تفصيل خاص',
  navVisit: 'حجز زيارة',
  bagLabel: 'الحقيبة',

  languageLabel: 'اللغة',
  heroEyebrow: 'متجر أقمشة وتفصيل خاص · للرجال والنساء والأطفال',
  heroTitle: 'أقمشة فاخرة وتفصيل متقن — مفصل بدقة على مقاسك',
  heroSubtitle:
    'أقمشة قطنية وحريرية فاخرة — تفصيل خاص في متجرنا بلكناو أو بقياس منزلي سهل.',
  serviceModeTitle: 'كيف تفضل أخذ المقاسات؟',
  homeVisitBtn: 'زيارة منزلية (نأتي إليك)',
  shopVisitBtn: 'زيارة المتجر (لكناو)',
  homeVisitDesc:
    'يزورك الخياط المختص (أو خياطة متخصصة للسيدات) في منزلك مع كتالوج الأقمشة وشريط القياس.',
  shopVisitDesc:
    'تفضل بزيارة إدريسيان بروس في داندايا بازار، شارما ماركت، لكناو لمعاينة الأقمشة وأخذ المقاس مباشرة.',
  ctaStartDesign: 'صمم ملابسك الآن',
  ctaBrowseCloths: 'تصفح الأقمشة والأنماط',

  pillar1Title: 'أقمشة وأطقم بدلات 3.5 متر',
  pillar1Body: 'قطن للقمصان، صوف وأقمشة مخلوطة للبنطلونات والبدلات، أو أطقم هدايا 3.5 متر.',
  pillar2Title: 'تفصيل رجالي متكامل',
  pillar2Body: 'قمصان، بنطلونات، بليزرات، بدلات من قطعتين أو ثلاث، سفاري، وشيرواني.',
  pillar3Title: 'تفصيل نسائي متكامل',
  pillar3Body: 'بليزرات، بنطلونات واسعة، كورتي، بلوزات ساري، فساتين سهرة وملابس تقليدية.',
  pillar4Title: 'قياس منزلي أو في المتجر',
  pillar4Body: 'احجز زيارة خياط لباب منزلك أو تفضل بزيارة متجرنا في لكناو.',

  clothSectionEyebrow: '02. الأقمشة وفئات التصميم البسيطة',
  clothSectionTitle: 'مجموعات القمصان، البنطلونات، البدلات والشيرواني',
  clothSectionDesc:
    'تصفح الأقسام الأربعة الرئيسية للرجال والنساء. الصور تعرض عينات القماش فقط بدون أسعار.',
  fabricsAvailableLabel: 'الأقمشة المتاحة:',
  stylesAvailableLabel: 'التصاميم الشائعة:',
  customizeMenBtn: 'تصميم للرجال',
  customizeWomenBtn: 'تصميم للنساء',
  customizeKidsBtn: 'تصميم للأطفال',

  styleGuideEyebrow: 'دليل الصور للتصاميم',
  styleGuideTitle: 'شاهد أشكال الياقات والأكمام وطيات المعطف بوضوح',
  styleGuideDesc:
    'تحقق من هذه الصور والشروحات البسيطة لتتعرف على شكل الياقة والكم وطية البنطلون قبل اختيار تفصيلك.',

  fabricIndexEyebrow: 'دليل القماش المبسط',
  fabricIndexTitle: 'أفضل قماش لكل نوع ملابس',
  mensFabricsTab: 'أقمشة الرجال',
  womensFabricsTab: 'أقمشة النساء',
  kidsFabricsTab: 'أقمشة الأطفال',

  sampleVaultEyebrow: 'معرض عينات الأقمشة',
  sampleVaultTitle: 'عينات قماش فقط (بدون أسعار على الصور)',
  sampleVaultDesc:
    'اضغط على أي عينة قماش لمعرفة تفاصيلها، إضافتها إلى طلبك، أو بدء تفصيل ملابسك بها.',
  searchPlaceholder: 'ابحث عن قطن، صوف، كتان، حرير...',
  showingLabel: 'عرض',
  samplesWord: 'عينات',
  homeVisitSampleNote: 'نحضر كتب العينات هذه معك في الزيارة المنزلية',
  shopVisitSampleNote: 'متوفرة للمعاينة في متجرنا في لكناو',
  requestSampleBtn: 'إضافة عينة',
  sampleAddedBtn: 'تمت الإضافة',
  customizeStyleBtn: 'تفصيل بهذا القماش',

  studioEyebrow: '01. استوديو التصميم والتفصيل',
  studioTitle: 'صمم ملابسك خطوة بخطوة للرجال والنساء والأطفال',
  studioDesc:
    'اختر للرجال أو النساء أو الأطفال، ثم حدد فئة القماش (قطن، كتان، بوليستر، صوف)، ارسم فكرتك أو ارفع صورة، حدد موقعك على الخريطة وأرسل الطلب.',
  mensCustomTab: 'للرجال',
  womensCustomTab: 'للنساء',
  kidsCustomTab: 'للأطفال',
  step1Title: 'الخطوة 1 · اختر الفئة والملابس',
  step2Title: 'الخطوة 2 · اختر نوع القماش (أو قماشك)',
  step3Title: 'الخطوة 3 · التفاصيل والرسم ورفع الصورة',
  step4Title: 'الخطوة 4 · المقاس والموقع على الخريطة',
  step5Title: 'الخطوة 5 · المراجعة النهائية وإرسال الطلب',
  visualRefTitle: 'دليل الصور للقطعة المختارة',
  addCustomStyleTitle: 'أضف أي تفاصيل إضافية (تُرسل للبريد)',
  addStyleBtn: 'إضافة',
  addToBagBtn: 'أضف التصميم للحقيبة',
  raiseRequestTitle: 'أرسل طلب التفصيل مباشرة الآن',
  raiseRequestBtn: 'إرسال طلب التفصيل',
  submittingBtn: 'جاري الإرسال...',

  sizesEyebrow: '03. سجل المقاسات',
  sizesTitle: 'مقاسات محفوظة للرجال والنساء والأطفال',
  sizesDesc:
    'بعد أخذ مقاسك في المنزل أو المتجر، يبقى مقاسك محفوظًا هنا لإعادة الطلب بسهولة في أي وقت.',
  newSizeBtn: 'إضافة مقاس جديد',
  closeFormBtn: 'إغلاق النموذج',
  useSizeBtn: 'استخدام هذا المقاس',

  apptEyebrow: '03. حجز موعد ومكتب المتجر',
  apptTitle: 'احجز قياسًا منزليًا أو زيارة للمتجر',
  apptDesc:
    'اختر الوقت المناسب لزيارة الخياط لمنزلك أو احجز طاولة معاينة في متجرنا بلكناو.',
  bookVisitTab: 'حجز زيارة منزل / متجر',
  shopLedgerTab: 'الحجوزات والطلبات المحفوظة',
  confirmHomeVisitBtn: 'تأكيد الزيارة المنزلية',
  confirmShopVisitBtn: 'حجز طاولة بالمتجر',

  faqEyebrow: '05. الأسئلة الشائعة',
  faqTitle: 'إجابات بسيطة حول الأقمشة والمقاسات والتفصيل',
  faqDesc:
    'كل ما تحتاج معرفته عن شراء الأقمشة وحجز الخياط المنزلي وزيارة متجرنا في لكناو.',
  faqDirectHelp: 'هل تحتاج مساعدة مباشرة من الخياط؟',

  bagTitle: 'حقيبة الطلبات',
  bagEmptyTitle: 'حقيبة الطلبات فارغة',
  bagEmptyDesc:
    'اختر عينات قماش من الأعلى أو صمم قميصًا أو بنطلونًا أو بدلة أو ملابس نسائية.',
  submitBagBtn: 'إرسال الطلب إلى إدريسيان بروس',

  assistantBtn: 'مساعدة سريعة',
  assistantTitle: 'مكتب مساعدة إدريسيان بروس',
  assistantSub: 'إجابات مبسطة · بريد وهاتف مباشر',
  assistantPlaceholder: 'اسأل عن الأقمشة أو المقاسات أو المواعيد...',

  footerTagline: 'بيت الأقمشة والتفصيل الخاص للرجال والنساء',
  footerCopyright: 'جميع الحقوق محفوظة.',
};

const DICTIONARIES: Record<LanguageCode, TranslationBundle> = {
  en: EN,
  hi: HI,
  ur: UR,
  ar: AR,
};

export function getTranslations(lang: LanguageCode): TranslationBundle {
  return DICTIONARIES[lang] || EN;
}

export function getLanguageMeta(lang: LanguageCode): LanguageOption {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];
}
