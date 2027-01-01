export type AppLanguage = 'en' | 'hi' | 'mr' | 'ta' | 'te' | 'bn';

export interface LanguageOption {
  code: AppLanguage;
  nativeLabel: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeLabel: 'English' },
  { code: 'hi', nativeLabel: 'हिन्दी' },
  { code: 'mr', nativeLabel: 'मराठी' },
  { code: 'ta', nativeLabel: 'தமிழ்' },
  { code: 'te', nativeLabel: 'తెలుగు' },
  { code: 'bn', nativeLabel: 'বাংলা' },
];

export interface TranslationPack {
  nav: {
    checker: string;
    alert_feed: string;
    upi_scanner: string;
    caller_sms: string;
    radar: string;
    tools: string;
    emergency: string;
    recovery: string;
    drill: string;
    log: string;
    watchlist: string;
    family: string;
    guide: string;
  };
  risk: {
    low: string;
    caution: string;
    high: string;
    critical: string;
  };
  actions: {
    pauseVerify: string;
    newCheck: string;
    reportPacket: string;
    alertFamily: string;
    installApp: string;
    runPreCheck: string;
    speakWarning: string;
    stopAudio: string;
  };
  banner: {
    stopDoNotPay: string;
    pauseAndVerify: string;
    confirmRecipient: string;
    helplineTitle: string;
    offlineNotice: string;
    privacyNote: string;
  };
  pauseModal: {
    title: string;
    subtitle: string;
    cancelWalkAway: string;
    completedBtn: string;
    timerLabel: string;
    timerDone: string;
    checks: string[];
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationPack> = {
  en: {
    nav: {
      checker: 'Pre-Check',
      alert_feed: 'Alert Feed',
      upi_scanner: 'UPI & QR Scan',
      caller_sms: 'Caller & SMS',
      radar: 'Threat Radar',
      tools: 'Safety Tools',
      emergency: 'Emergency',
      recovery: 'Recovery',
      drill: 'Scam Drill',
      log: 'Check Log',
      watchlist: 'Watchlist',
      family: 'Family Hub',
      guide: 'Scam Guide',
    },
    risk: {
      low: 'Low Risk',
      caution: 'Caution',
      high: 'High Risk',
      critical: 'Critical Scam Signal',
    },
    actions: {
      pauseVerify: 'Pause & Verify',
      newCheck: 'New Check',
      reportPacket: 'Report Packet',
      alertFamily: 'Alert Family',
      installApp: 'Install App',
      runPreCheck: 'Run Pre-Check',
      speakWarning: 'Read Aloud',
      stopAudio: 'Stop Audio',
    },
    banner: {
      stopDoNotPay: 'Stop — Do not pay, reply, or share any OTP',
      pauseAndVerify: 'Pause & verify independently using an official app',
      confirmRecipient: 'Confirm the bank-registered recipient name before paying',
      helplineTitle: 'Fraud Emergency Helpline',
      offlineNotice: 'Offline mode — local fraud rules remain active',
      privacyNote: 'Checks run locally in your browser. Nothing you paste is uploaded to external servers.',
    },
    pauseModal: {
      title: 'Pause & Verify Before Paying',
      subtitle: 'Take 10 seconds to step out of urgency before sending money or sharing any code.',
      cancelWalkAway: 'Cancel & Walk Away',
      completedBtn: 'I Completed All Checks',
      timerLabel: 'Cool-off timer:',
      timerDone: 'Cool-off complete',
      checks: [
        'I initiated this payment or call myself — it was not pushed by an unexpected alert or stranger.',
        'I understand I never need to enter a UPI PIN or scan a QR code to receive money or a refund.',
        'I independently confirmed the payee name or caller using an official app or saved phone number.',
        'No one is pressuring me with an immediate deadline, arrest threat, or asking me to keep this secret.',
      ],
    },
  },
  hi: {
    nav: {
      checker: 'प्री-चेक',
      alert_feed: 'अलर्ट फ़ीड',
      upi_scanner: 'UPI और QR स्कैन',
      caller_sms: 'कॉल और SMS',
      radar: 'खतरा रडार',
      tools: 'सुरक्षा टूल',
      emergency: 'आपातकालीन',
      recovery: 'रिकवरी',
      drill: 'स्कैम अभ्यास',
      log: 'जाँच लॉग',
      watchlist: 'वॉचलिस्ट',
      family: 'परिवार सुरक्षा',
      guide: 'स्कैम गाइड',
    },
    risk: {
      low: 'कम जोखिम',
      caution: 'सावधानी',
      high: 'उच्च जोखिम',
      critical: 'गंभीर स्कैम चेतावनी',
    },
    actions: {
      pauseVerify: 'रुकें और जाँचें',
      newCheck: 'नई जाँच',
      reportPacket: 'रिपोर्ट पैकेट',
      alertFamily: 'परिवार को सचेत करें',
      installApp: 'ऐप इंस्टॉल करें',
      runPreCheck: 'प्री-चेक चलाएँ',
      speakWarning: 'सुनें',
      stopAudio: 'रोकें',
    },
    banner: {
      stopDoNotPay: 'रुकें — भुगतान न करें, जवाब न दें, OTP साझा न करें',
      pauseAndVerify: 'रुकें और आधिकारिक ऐप से स्वयं पुष्टि करें',
      confirmRecipient: 'पैसे भेजने से पहले बैंक में दर्ज प्राप्तकर्ता का नाम जाँचें',
      helplineTitle: 'साइबर धोखाधड़ी हेल्पलाइन',
      offlineNotice: 'ऑफ़लाइन मोड — स्थानीय सुरक्षा नियम सक्रिय हैं',
      privacyNote: 'सभी जाँच आपके ब्राउज़र में स्थानीय रूप से होती हैं।',
    },
    pauseModal: {
      title: 'भुगतान से पहले रुकें और जाँचें',
      subtitle: 'जल्दबाज़ी से बाहर आने के लिए 10 सेकंड लें और नीचे दिए गए बिंदु जाँचें।',
      cancelWalkAway: 'रद्द करें और बाहर निकलें',
      completedBtn: 'मैंने सभी जाँच पूरी कीं',
      timerLabel: 'प्रतीक्षा समय:',
      timerDone: 'समय पूरा हुआ',
      checks: [
        'यह भुगतान या कॉल मैंने स्वयं शुरू किया है, किसी अनजान संदेश के दबाव में नहीं।',
        'मैं समझता/समझती हूँ कि पैसे या रिफंड पाने के लिए कभी UPI PIN या QR स्कैन नहीं करना होता।',
        'मैंने आधिकारिक ऐप या सेव किए गए नंबर से सामने वाले की पहचान अलग से सत्यापित की है।',
        'कोई मुझे तुरंत समय सीमा, गिरफ्तारी की धमकी या इसे गुप्त रखने का दबाव नहीं दे रहा है।',
      ],
    },
  },
  mr: {
    nav: {
      checker: 'प्री-चेक',
      alert_feed: 'अलर्ट फीड',
      upi_scanner: 'UPI व QR स्कॅन',
      caller_sms: 'कॉल व SMS',
      radar: 'धोका रडार',
      tools: 'सुरक्षा साधने',
      emergency: 'आपत्कालीन',
      recovery: 'रिकव्हरी',
      drill: 'स्कॅम सराव',
      log: 'तपासणी लॉग',
      watchlist: 'वॉचलिस्ट',
      family: 'कुटुंब सुरक्षा',
      guide: 'स्कॅम मार्गदर्शक',
    },
    risk: {
      low: 'कमी धोका',
      caution: 'सावध राहा',
      high: 'उच्च धोका',
      critical: 'गंभीर स्कॅम इशारा',
    },
    actions: {
      pauseVerify: 'थांबा व तपासा',
      newCheck: 'नवीन तपासणी',
      reportPacket: 'तक्रार पॅकेट',
      alertFamily: 'कुटुंबाला कळवा',
      installApp: 'अ‍ॅप इंस्टॉल करा',
      runPreCheck: 'प्री-चेक करा',
      speakWarning: 'ऐका',
      stopAudio: 'थांबवा',
    },
    banner: {
      stopDoNotPay: 'थांबा — पैसे पाठवू नका आणि OTP शेअर करू नका',
      pauseAndVerify: 'थांबा आणि अधिकृत अ‍ॅपवरून स्वतः खात्री करा',
      confirmRecipient: 'पैसे पाठवण्यापूर्वी बँक नोंदणीकृत नाव तपासा',
      helplineTitle: 'सायबर फसवणूक हेल्पलाईन',
      offlineNotice: 'ऑफलाइन मोड — स्थानिक सुरक्षा नियम सक्रिय आहेत',
      privacyNote: 'सर्व तपासण्या तुमच्या ब्राउझरमध्ये स्थानिक पातळीवर चालतात.',
    },
    pauseModal: {
      title: 'पैसे पाठवण्यापूर्वी थांबा व खात्री करा',
      subtitle: 'घाई न करता 10 सेकंद थांबून खालील मुद्द्यांची खात्री करा.',
      cancelWalkAway: 'रद्द करा',
      completedBtn: 'सर्व खात्री पूर्ण झाली',
      timerLabel: 'थांबण्याची वेळ:',
      timerDone: 'वेळ पूर्ण झाली',
      checks: [
        'हा व्यवहार मी स्वतः सुरू केला आहे, अनोळखी इशाऱ्याच्या दबावाखाली नाही.',
        'पैसे किंवा रिफंड मिळवण्यासाठी कधीही UPI PIN किंवा QR स्कॅन लागतो नसतो.',
        'मी अधिकृत अ‍ॅप किंवा सेव्ह केलेल्या नंबरवरून समोरच्याची खात्री केली आहे.',
        'कोणीही मला अटक, वेळेची घाई किंवा गुपित ठेवण्याची सक्ती करत नाहीये.',
      ],
    },
  },
  ta: {
    nav: {
      checker: 'முன்-சோதனை',
      alert_feed: 'எச்சரிக்கை ஊட்டம்',
      upi_scanner: 'UPI & QR ஸ்கேன்',
      caller_sms: 'அழைப்பு & SMS',
      radar: 'அச்சுறுத்தல் ரேடார்',
      tools: 'பாதுகாப்பு கருவிகள்',
      emergency: 'அவசர உதவி',
      recovery: 'மீட்பு',
      drill: 'மோசடி பயிற்சி',
      log: 'சோதனை பதிவு',
      watchlist: 'கண்காணிப்புப் பட்டியல்',
      family: 'குடும்ப பாதுகாப்பு',
      guide: 'மோசடி வழிகாட்டி',
    },
    risk: {
      low: 'குறைந்த ஆபத்து',
      caution: 'கவனம்',
      high: 'அதிக ஆபத்து',
      critical: 'கடுமையான மோசடி எச்சரிக்கை',
    },
    actions: {
      pauseVerify: 'நிறுத்தி சரிபார்',
      newCheck: 'புதிய சோதனை',
      reportPacket: 'புகார் அறிக்கை',
      alertFamily: 'குடும்பத்தை எச்சரி',
      installApp: 'ஆப் நிறுவு',
      runPreCheck: 'சோதனையை இயக்கு',
      speakWarning: 'ஒலி எச்சரிக்கை',
      stopAudio: 'நிறுத்து',
    },
    banner: {
      stopDoNotPay: 'நிறுத்துங்கள் — பணம் அனுப்பவோ OTP பகிரவோ வேண்டாம்',
      pauseAndVerify: 'அதிகாரப்பூர்வ செயலியில் தனியாக சரிபார்க்கவும்',
      confirmRecipient: 'பணம் செலுத்தும் முன் பெறுநரின் பெயரை உறுதி செய்யவும்',
      helplineTitle: 'சைபர் மோசடி உதவி எண்',
      offlineNotice: 'ஆஃப்லைன் பயன்முறை — உள்ளூர் விதிகள் செயலில் உள்ளன',
      privacyNote: 'சோதனைகள் அனைத்தும் உங்கள் உலாவியிலேயே நடைபெறுகின்றன.',
    },
    pauseModal: {
      title: 'பணம் செலுத்தும் முன் நிறுத்தி சரிபார்க்கவும்',
      subtitle: 'அவசரத்தைத் தவிர்த்து 10 வினாடிகள் எடுத்துக் கொள்ளுங்கள்.',
      cancelWalkAway: 'ரத்து செய்',
      completedBtn: 'அனைத்தையும் சரிபார்த்தேன்',
      timerLabel: 'காத்திருப்பு நேரம்:',
      timerDone: 'நேரம் முடிந்தது',
      checks: [
        'இந்தக் கட்டணத்தை நானே தொடங்கினேன்; அந்நியரின் அழுத்தத்தால் அல்ல.',
        'பணம் அல்லது ரீஃபண்ட் பெற UPI PIN அல்லது QR ஸ்கேன் தேவையில்லை என்பதை அறிவேன்.',
        'அதிகாரப்பூர்வ செயலி அல்லது சேமித்த எண்ணின் மூலம் சரிபார்த்தேன்.',
        'யாரும் என்னை அவசரப்படுத்தவோ ரகசியமாக வைத்திருக்கவோ கட்டாயப்படுத்தவில்லை.',
      ],
    },
  },
  te: {
    nav: {
      checker: 'ప్రీ-చెక్',
      alert_feed: 'హెచ్చరిక ఫీడ్',
      upi_scanner: 'UPI & QR స్కాన్',
      caller_sms: 'కాల్ & SMS',
      radar: 'ముప్పు రాడార్',
      tools: 'భద్రతా సాధనాలు',
      emergency: 'అత్యవసరం',
      recovery: 'రికవరీ',
      drill: 'స్కామ్ ప్రాక్టీస్',
      log: 'చెక్ లాగ్',
      watchlist: 'వాచ్‌లిస్ట్',
      family: 'కుటుంబ భద్రత',
      guide: 'స్కామ్ గైడ్',
    },
    risk: {
      low: 'తక్కువ ప్రమాదం',
      caution: 'జాగ్రత్త',
      high: 'అధిక ప్రమాదం',
      critical: 'తీవ్ర స్కామ్ హెచ్చరిక',
    },
    actions: {
      pauseVerify: 'ఆగి సరిచూడండి',
      newCheck: 'కొత్త తనిఖీ',
      reportPacket: 'ఫిర్యాదు ప్యాకెట్',
      alertFamily: 'కుటుంబానికి హెచ్చరిక',
      installApp: 'యాప్ ఇన్‌స్టాల్',
      runPreCheck: 'తనిఖీ చేయండి',
      speakWarning: 'వినండి',
      stopAudio: 'ఆపండి',
    },
    banner: {
      stopDoNotPay: 'ఆగండి — డబ్బు పంపవద్దు, OTP పంచుకోవద్దు',
      pauseAndVerify: 'అధికారిక యాప్‌లో స్వయంగా ధృవీకరించండి',
      confirmRecipient: 'డబ్బు పంపే ముందు బ్యాంకులో నమోదైన పేరు నిర్ధారించండి',
      helplineTitle: 'సైబర్ మోసాల హెల్ప్‌లైన్',
      offlineNotice: 'ఆఫ్‌లైన్ మోడ్ — స్థానిక భద్రతా నియమాలు పనిచేస్తున్నాయి',
      privacyNote: 'అన్ని తనిఖీలు మీ బ్రౌజర్‌లోనే స్థానికంగా జరుగుతాయి.',
    },
    pauseModal: {
      title: 'చెల్లించే ముందు ఆగి సరిచూడండి',
      subtitle: 'తొందరపాటుకు గురికాకుండా 10 సెకన్లు సమయం తీసుకోండి.',
      cancelWalkAway: 'రద్దు చేయండి',
      completedBtn: 'అన్నీ తనిఖీ చేశాను',
      timerLabel: 'వేచి ఉండే సమయం:',
      timerDone: 'సమయం పూర్తయింది',
      checks: [
        'ఈ చెల్లింపును నేనే ప్రారంభించాను, తెలియని హెచ్చరిక వల్ల కాదు.',
        'డబ్బు లేదా రీఫండ్ పొందడానికి UPI PIN లేదా QR స్కాన్ అవసరం లేదని నాకు తెలుసు.',
        'అధికారిక యాప్ లేదా సేవ్ చేసిన నంబర్ ద్వారా సరిచూశాను.',
        'ఎవరూ నన్ను అరెస్ట్ బెదిరింపుతో లేదా రహస్యంగా ఉంచమని ఒత్తిడి చేయడం లేదు.',
      ],
    },
  },
  bn: {
    nav: {
      checker: 'প্রি-চেক',
      alert_feed: 'সতর্কতা ফিড',
      upi_scanner: 'UPI ও QR স্ক্যান',
      caller_sms: 'কল ও SMS',
      radar: 'হুমকি রাডার',
      tools: 'সুরক্ষা টুল',
      emergency: 'জরুরি সহায়তা',
      recovery: 'পুনরুদ্ধার',
      drill: 'স্ক্যাম অনুশীলন',
      log: 'চেক লগ',
      watchlist: 'ওয়াচলিস্ট',
      family: 'পরিবার সুরক্ষা',
      guide: 'স্ক্যাম গাইড',
    },
    risk: {
      low: 'কম ঝুঁকি',
      caution: 'সতর্কতা',
      high: 'উচ্চ ঝুঁকি',
      critical: 'গুরুতর স্ক্যাম সতর্কতা',
    },
    actions: {
      pauseVerify: 'থামুন ও যাচাই করুন',
      newCheck: 'নতুন পরীক্ষা',
      reportPacket: 'রিপোর্ট প্যাকেট',
      alertFamily: 'পরিবারকে জানান',
      installApp: 'অ্যাপ ইনস্টল করুন',
      runPreCheck: 'প্রি-চেক চালান',
      speakWarning: 'শুনুন',
      stopAudio: 'থামান',
    },
    banner: {
      stopDoNotPay: 'থামুন — টাকা পাঠাবেন না বা OTP দেবেন না',
      pauseAndVerify: 'অফিশিয়াল অ্যাপ থেকে নিজে যাচাই করুন',
      confirmRecipient: 'টাকা পাঠানোর আগে প্রাপকের নিবন্ধিত নাম মিলিয়ে নিন',
      helplineTitle: 'সাইবার প্রতারণা হেল্পলাইন',
      offlineNotice: 'অফলাইন মোড — স্থানীয় নিয়ম চালু আছে',
      privacyNote: 'সব পরীক্ষা আপনার ব্রাউজারেই স্থানীয়ভাবে সম্পন্ন হয়।',
    },
    pauseModal: {
      title: 'টাকা পাঠানোর আগে থামুন ও যাচাই করুন',
      subtitle: 'তাড়াহুড়ো এড়াতে ১০ সেকেন্ড সময় নিয়ে নিচের বিষয়গুলো যাচাই করুন।',
      cancelWalkAway: 'বাতিল করুন',
      completedBtn: 'সব যাচাই সম্পন্ন করেছি',
      timerLabel: 'অপেক্ষার সময়:',
      timerDone: 'সময় শেষ হয়েছে',
      checks: [
        'এই পেমেন্ট বা কল আমি নিজেই শুরু করেছি, কোনো অচেনা বার্তার চাপে নয়।',
        'টাকা বা রিফান্ড পেতে কখনোই UPI PIN বা QR স্ক্যান লাগে না—আমি তা জানি।',
        'আমি অফিশিয়াল অ্যাপ বা সেভ করা নম্বরে আলাদা করে যাচাই করেছি।',
        'কেউ আমাকে সময়সীমা, গ্রেপ্তারের ভয় বা গোপন রাখার চাপ দিচ্ছে না।',
      ],
    },
  },
};
