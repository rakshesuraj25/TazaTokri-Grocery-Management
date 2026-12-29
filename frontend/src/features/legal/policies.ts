/**
 * The shop's policies. They describe what the app really does: change them together with the code.
 * {minOrder}, {fee}, {freeAbove}, {cutoff} and {rounds} come from the owner's store settings.
 */
export type PolicyId = 'privacy' | 'terms' | 'refunds'
interface Section {
  title: string
  points: string[]
}
type Policies = Record<PolicyId, Section[]>

export const POLICY_DATE = '28-12-2026'

const en: Policies = {
  privacy: [
    {
      title: 'What we keep',
      points: [
        'Your name, mobile number and password. The password is stored in a scrambled form nobody can read.',
        'Your email, only if you add it.',
        'A profile photo, only if you add one. Only you see it. If you work in the shop, the owner sees it too.',
        'Delivery addresses and delivery notes you save.',
        'Your orders, bills, saved baskets, reward points, and photos you send with a complaint.',
        'A delivery photo, when the rider takes one as proof.',
      ],
    },
    {
      title: 'Why we need it',
      points: [
        'To pack and deliver your order, take payment, give refunds and answer complaints.',
        'To keep the bills and accounts a shop has to keep.',
        'We do not sell your data and we show no advertisements.',
      ],
    },
    {
      title: 'Who can see it',
      points: [
        'The shop owner and staff. The rider sees the name, number and address of the orders he or she delivers.',
        'Razorpay, when you pay online. We never see or store your card number, UPI PIN or bank password.',
        'The companies that run our website, database and backups for us. Backups are encrypted.',
        'If you turn on order alerts, Google, Apple or your browser’s company passes them to your phone. The text is locked, so they cannot read it.',
        'We never send your name, number, address, cart or orders to an AI.',
        'When TazaTokri Chef writes a recipe for you, Google’s AI gets only the dish, the size of your family, how you like it (spicy, without onion and garlic, quick) and the language.',
      ],
    },
    {
      title: 'On your phone',
      points: [
        'The app keeps your login, language, colours, cart and how you like to cook on your own phone. Logging out removes the login.',
        'Fonts are loaded from Google, which can see your internet address, as with most websites.',
      ],
    },
    {
      title: 'Your choices',
      points: [
        'You can change your password, mobile number and delivery addresses in the app.',
        'You can delete your account from the Account page. Your name, number, email and photo are then removed.',
        'Past orders, bills and addresses stay in the shop’s records.',
        'To see, correct or remove other data, contact us.',
      ],
    },
  ],
  terms: [
    {
      title: 'Orders',
      points: [
        'The smallest online order is {minOrder}.',
        'Delivery costs {fee}. It is free for orders of {freeAbove} or more.',
        'Orders placed before {cutoff} are for the same day. Later orders are for the next day. {rounds}',
        'The shop can stop taking online orders for some time, for example on a holiday.',
      ],
    },
    {
      title: 'Prices and weight',
      points: [
        'Vegetable prices can change every day. Your order keeps the price you saw when ordering.',
        'Vegetables are weighed while packing, so the weight can differ a little from what you ordered. The final bill uses the packed weight.',
        'If something is not available, we do what you chose at checkout: leave it out, call you, or send something similar that never costs more. You do not pay for what is left out. If you paid online, the difference comes back.',
      ],
    },
    {
      title: 'Payment',
      points: [
        'You can pay on delivery. Online payment is shown at checkout when it is available.',
        'An online order that is not paid within about 15 minutes is cancelled by itself.',
      ],
    },
    {
      title: 'Your account',
      points: [
        'Use your own mobile number and correct address. We may ask you to confirm the number by WhatsApp.',
        'Keep your password and codes to yourself. We never ask for your password.',
        'We may refuse orders that look false or misuse offers and reward points.',
      ],
    },
  ],
  refunds: [
    {
      title: 'Cancelling an order',
      points: [
        'You can cancel in the app until the order is packed. After that, contact the shop.',
        'If you had paid online, the money is returned to the same card, bank or UPI account.',
      ],
    },
    {
      title: 'Bad, missing or wrong items',
      points: [
        'Report it in the app within 24 hours of delivery, from the order page.',
        'Choose the items and add a photo. You do not have to return the vegetables.',
        'The shop looks at every report and accepts or refuses it with a reason.',
      ],
    },
    {
      title: 'How the money comes back',
      points: [
        'Paid online: back to the same card, bank or UPI account through Razorpay. Banks usually take 5 to 7 working days.',
        'Paid on delivery: the shop sends it to your UPI.',
        'A refund is never more than the price of the reported items.',
      ],
    },
  ],
}

const mr: Policies = {
  privacy: [
    {
      title: 'आम्ही काय ठेवतो',
      points: [
        'तुमचे नाव, मोबाइल नंबर आणि पासवर्ड. पासवर्ड कोणीही वाचू शकणार नाही अशा स्वरूपात ठेवतो.',
        'तुमचा ईमेल, तुम्ही दिला असेल तरच.',
        'प्रोफाइल फोटो, तुम्ही लावला असेल तरच. तो फक्त तुम्हालाच दिसतो. तुम्ही दुकानात काम करत असाल, तर मालकांनाही दिसतो.',
        'तुम्ही सेव्ह केलेले पत्ते आणि डिलिव्हरीच्या सूचना.',
        'तुमच्या ऑर्डर, बिले, सेव्ह केलेल्या टोपल्या, रिवॉर्ड पॉइंट्स आणि तक्रारीसोबत पाठवलेले फोटो.',
        'डिलिव्हरीचा पुरावा म्हणून रायडरने काढलेला फोटो.',
      ],
    },
    {
      title: 'ही माहिती कशासाठी लागते',
      points: [
        'ऑर्डर पॅक करून पोहोचवण्यासाठी, पैसे घेण्यासाठी, परत करण्यासाठी आणि तक्रारी सोडवण्यासाठी.',
        'दुकानाला ठेवावी लागणारी बिले आणि हिशोब ठेवण्यासाठी.',
        'आम्ही तुमची माहिती विकत नाही आणि जाहिराती दाखवत नाही.',
      ],
    },
    {
      title: 'ही माहिती कोण पाहू शकते',
      points: [
        'दुकानाचे मालक आणि कर्मचारी. रायडरला फक्त त्याच्या ऑर्डरचे नाव, नंबर आणि पत्ता दिसतो.',
        'ऑनलाइन पैसे भरताना Razorpay. तुमचा कार्ड नंबर, UPI पिन किंवा बँकेचा पासवर्ड आम्हाला कधीच दिसत नाही.',
        'आमची वेबसाइट, डेटाबेस आणि बॅकअप चालवणाऱ्या कंपन्या. बॅकअप कुलूपबंद (एन्क्रिप्ट) असतात.',
        'ऑर्डरच्या सूचना चालू केल्या तर Google, Apple किंवा तुमच्या ब्राउझरची कंपनी त्या फोनवर पोहोचवते. मजकूर कुलूपबंद असतो, त्यामुळे त्या तो वाचू शकत नाहीत.',
        'तुमचे नाव, नंबर, पत्ता, कार्ट किंवा ऑर्डर आम्ही कधीही AI ला पाठवत नाही.',
        'ताजा टोकरी शेफ तुमच्यासाठी रेसिपी लिहितो तेव्हा Google च्या AI ला फक्त पदार्थ, किती जणांसाठी, तुमची आवड (तिखट, कांदा-लसूण नको, घाई) आणि भाषा कळते.',
      ],
    },
    {
      title: 'तुमच्या फोनवर',
      points: [
        'लॉगिन, भाषा, रंग, कार्ट आणि स्वयंपाकाची आवड तुमच्याच फोनवर राहते. लॉग आउट केल्यावर लॉगिन काढले जाते.',
        'अक्षरांचे फॉन्ट Google कडून येतात. बहुतेक वेबसाइटप्रमाणे Google ला तुमचा इंटरनेट पत्ता दिसू शकतो.',
      ],
    },
    {
      title: 'तुमचे पर्याय',
      points: [
        'पासवर्ड, मोबाइल नंबर आणि डिलिव्हरीचे पत्ते तुम्ही अ‍ॅपमध्ये बदलू शकता.',
        'खाते पानावरून तुम्ही खाते हटवू शकता. मग तुमचे नाव, नंबर, ईमेल आणि फोटो काढले जातात.',
        'जुन्या ऑर्डर, बिले आणि पत्ते दुकानाच्या नोंदीत राहतात.',
        'इतर माहिती पाहण्यासाठी, दुरुस्त करण्यासाठी किंवा काढण्यासाठी आमच्याशी संपर्क करा.',
      ],
    },
  ],
  terms: [
    {
      title: 'ऑर्डर',
      points: [
        'सर्वात लहान ऑनलाइन ऑर्डर {minOrder} आहे.',
        'डिलिव्हरीचे {fee} लागतात. {freeAbove} किंवा जास्त ऑर्डरवर डिलिव्हरी मोफत.',
        '{cutoff} च्या आधी दिलेली ऑर्डर त्याच दिवसासाठी, नंतरची दुसऱ्या दिवसासाठी. {rounds}',
        'दुकान काही वेळ ऑनलाइन ऑर्डर बंद ठेवू शकते, उदाहरणार्थ सुट्टीच्या दिवशी.',
      ],
    },
    {
      title: 'भाव आणि वजन',
      points: [
        'भाजीचे भाव रोज बदलू शकतात. ऑर्डर देताना दिसलेलाच भाव तुमच्या ऑर्डरला लागतो.',
        'भाजी पॅक करताना वजन केले जाते, म्हणून वजन थोडे कमी-जास्त होऊ शकते. अंतिम बिल पॅक केलेल्या वजनावर बनते.',
        'एखादी वस्तू नसेल तर ऑर्डर करताना तुम्ही जे निवडले तेच करतो: ती काढतो, तुम्हाला फोन करतो किंवा तिच्यासारखी दुसरी वस्तू देतो, आणि तिची किंमत कधीच जास्त नसते. काढलेल्या वस्तूचे पैसे घेत नाही. ऑनलाइन पैसे भरले असतील तर फरक परत येतो.',
      ],
    },
    {
      title: 'पैसे',
      points: [
        'डिलिव्हरीच्या वेळी पैसे देता येतात. ऑनलाइन पेमेंट सुरू असेल तेव्हा चेकआउटवर दिसते.',
        'ऑनलाइन ऑर्डरचे पैसे सुमारे 15 मिनिटांत भरले नाहीत तर ऑर्डर आपोआप रद्द होते.',
      ],
    },
    {
      title: 'तुमचे खाते',
      points: [
        'स्वतःचा मोबाइल नंबर आणि बरोबर पत्ता द्या. आम्ही WhatsApp वर नंबर पक्का करायला सांगू शकतो.',
        'पासवर्ड आणि कोड कोणालाही देऊ नका. आम्ही तुमचा पासवर्ड कधीच मागत नाही.',
        'खोट्या वाटणाऱ्या किंवा ऑफर आणि पॉइंट्सचा गैरवापर करणाऱ्या ऑर्डर आम्ही नाकारू शकतो.',
      ],
    },
  ],
  refunds: [
    {
      title: 'ऑर्डर रद्द करणे',
      points: [
        'ऑर्डर पॅक होईपर्यंत तुम्ही अ‍ॅपमधून रद्द करू शकता. त्यानंतर दुकानाशी संपर्क करा.',
        'ऑनलाइन पैसे भरले असतील तर ते त्याच कार्ड, बँक किंवा UPI खात्यात परत येतात.',
      ],
    },
    {
      title: 'खराब, कमी किंवा चुकीची वस्तू',
      points: [
        'डिलिव्हरीनंतर 24 तासांच्या आत अ‍ॅपमधील ऑर्डरच्या पानावरून कळवा.',
        'वस्तू निवडा आणि फोटो जोडा. भाजी परत करावी लागत नाही.',
        'दुकान प्रत्येक तक्रार पाहते आणि कारण देऊन मान्य किंवा अमान्य करते.',
      ],
    },
    {
      title: 'पैसे कसे परत येतात',
      points: [
        'ऑनलाइन भरले असतील तर Razorpay मधून त्याच कार्ड, बँक किंवा UPI खात्यात. बँकेला साधारण 5 ते 7 कामाचे दिवस लागतात.',
        'डिलिव्हरीच्या वेळी दिले असतील तर दुकान तुमच्या UPI वर पाठवते.',
        'परतावा कळवलेल्या वस्तूंच्या किमतीपेक्षा जास्त नसतो.',
      ],
    },
  ],
}

const hi: Policies = {
  privacy: [
    {
      title: 'हम क्या रखते हैं',
      points: [
        'आपका नाम, मोबाइल नंबर और पासवर्ड। पासवर्ड ऐसे रूप में रहता है जिसे कोई पढ़ नहीं सकता।',
        'आपका ईमेल, सिर्फ़ अगर आपने दिया हो।',
        'प्रोफ़ाइल फ़ोटो, सिर्फ़ अगर आपने लगाई हो। वह सिर्फ़ आपको दिखती है। आप दुकान में काम करते हैं, तो मालिक को भी दिखती है।',
        'आपके सेव किए पते और डिलीवरी के निर्देश।',
        'आपके ऑर्डर, बिल, सेव की टोकरियाँ, रिवॉर्ड पॉइंट और शिकायत के साथ भेजी फ़ोटो।',
        'डिलीवरी के सबूत के लिए राइडर की ली हुई फ़ोटो।',
      ],
    },
    {
      title: 'यह जानकारी क्यों चाहिए',
      points: [
        'ऑर्डर पैक करने और पहुँचाने, पैसे लेने, लौटाने और शिकायत सुलझाने के लिए।',
        'दुकान के लिए ज़रूरी बिल और हिसाब रखने के लिए।',
        'हम आपकी जानकारी बेचते नहीं और विज्ञापन नहीं दिखाते।',
      ],
    },
    {
      title: 'यह जानकारी कौन देख सकता है',
      points: [
        'दुकान के मालिक और कर्मचारी। राइडर को सिर्फ़ अपने ऑर्डर का नाम, नंबर और पता दिखता है।',
        'ऑनलाइन पैसे देते समय Razorpay। आपका कार्ड नंबर, UPI पिन या बैंक पासवर्ड हमें कभी नहीं दिखता।',
        'हमारी वेबसाइट, डेटाबेस और बैकअप चलाने वाली कंपनियाँ। बैकअप ताले में बंद (एन्क्रिप्ट) रहते हैं।',
        'ऑर्डर की सूचनाएँ चालू करने पर Google, Apple या आपके ब्राउज़र की कंपनी उन्हें फ़ोन तक पहुँचाती है। लिखा हुआ ताले में बंद रहता है, इसलिए वे उसे पढ़ नहीं सकतीं।',
        'आपका नाम, नंबर, पता, कार्ट या ऑर्डर हम कभी AI को नहीं भेजते।',
        'ताज़ा टोकरी शेफ़ आपके लिए रेसिपी लिखता है, तब Google के AI को सिर्फ़ पकवान, कितने लोगों के लिए, आपकी पसंद (तीखा, बिना प्याज़-लहसुन, जल्दी) और भाषा मिलती है।',
      ],
    },
    {
      title: 'आपके फ़ोन पर',
      points: [
        'लॉगिन, भाषा, रंग, कार्ट और खाना बनाने की पसंद आपके ही फ़ोन पर रहती है। लॉग आउट करने पर लॉगिन हट जाता है।',
        'अक्षरों के फ़ॉन्ट Google से आते हैं। ज़्यादातर वेबसाइट की तरह Google आपका इंटरनेट पता देख सकता है।',
      ],
    },
    {
      title: 'आपके विकल्प',
      points: [
        'पासवर्ड, मोबाइल नंबर और डिलीवरी के पते आप ऐप में बदल सकते हैं।',
        'खाता पेज से आप खाता हटा सकते हैं। तब आपका नाम, नंबर, ईमेल और फ़ोटो हटा दिए जाते हैं।',
        'पुराने ऑर्डर, बिल और पते दुकान के रिकॉर्ड में रहते हैं।',
        'बाकी जानकारी देखने, सुधारने या हटवाने के लिए हमसे संपर्क करें।',
      ],
    },
  ],
  terms: [
    {
      title: 'ऑर्डर',
      points: [
        'सबसे छोटा ऑनलाइन ऑर्डर {minOrder} का है।',
        'डिलीवरी के {fee} लगते हैं। {freeAbove} या ज़्यादा के ऑर्डर पर डिलीवरी मुफ़्त।',
        '{cutoff} से पहले दिया ऑर्डर उसी दिन के लिए, बाद का अगले दिन के लिए। {rounds}',
        'दुकान कुछ समय ऑनलाइन ऑर्डर बंद रख सकती है, जैसे छुट्टी के दिन।',
      ],
    },
    {
      title: 'भाव और वज़न',
      points: [
        'सब्ज़ी के भाव रोज़ बदल सकते हैं। ऑर्डर देते समय दिखा भाव ही आपके ऑर्डर पर लगता है।',
        'पैक करते समय सब्ज़ी तौली जाती है, इसलिए वज़न थोड़ा कम-ज़्यादा हो सकता है। आख़िरी बिल पैक किए वज़न पर बनता है।',
        'कोई चीज़ न हो तो ऑर्डर करते समय आपने जो चुना वही करते हैं: उसे हटा देते हैं, आपको फ़ोन करते हैं या उसके जैसी दूसरी चीज़ देते हैं, और उसकी क़ीमत कभी ज़्यादा नहीं होती। हटाई हुई चीज़ के पैसे नहीं लेते। ऑनलाइन पैसे दिए हों तो अंतर लौट आता है।',
      ],
    },
    {
      title: 'पैसे',
      points: [
        'डिलीवरी के समय पैसे दे सकते हैं। ऑनलाइन पेमेंट चालू होने पर चेकआउट में दिखता है।',
        'ऑनलाइन ऑर्डर के पैसे करीब 15 मिनट में न आएँ तो ऑर्डर अपने आप रद्द हो जाता है।',
      ],
    },
    {
      title: 'आपका खाता',
      points: [
        'अपना ही मोबाइल नंबर और सही पता दें। हम WhatsApp पर नंबर पक्का करने को कह सकते हैं।',
        'पासवर्ड और कोड किसी को न दें। हम आपका पासवर्ड कभी नहीं माँगते।',
        'झूठे लगने वाले या ऑफ़र और पॉइंट का ग़लत इस्तेमाल करने वाले ऑर्डर हम मना कर सकते हैं।',
      ],
    },
  ],
  refunds: [
    {
      title: 'ऑर्डर रद्द करना',
      points: [
        'ऑर्डर पैक होने तक आप ऐप से रद्द कर सकते हैं। उसके बाद दुकान से संपर्क करें।',
        'ऑनलाइन पैसे दिए हों तो वे उसी कार्ड, बैंक या UPI खाते में लौटते हैं।',
      ],
    },
    {
      title: 'ख़राब, कम या ग़लत चीज़',
      points: [
        'डिलीवरी के 24 घंटे के अंदर ऐप में ऑर्डर के पेज से बताएँ।',
        'चीज़ें चुनें और फ़ोटो जोड़ें। सब्ज़ी लौटानी नहीं पड़ती।',
        'दुकान हर शिकायत देखती है और कारण बताकर मानती या मना करती है।',
      ],
    },
    {
      title: 'पैसे कैसे लौटते हैं',
      points: [
        'ऑनलाइन दिए हों तो Razorpay से उसी कार्ड, बैंक या UPI खाते में। बैंक को आम तौर पर 5 से 7 कामकाजी दिन लगते हैं।',
        'डिलीवरी के समय दिए हों तो दुकान आपके UPI पर भेजती है।',
        'लौटाई रकम बताई गई चीज़ों की क़ीमत से ज़्यादा नहीं होती।',
      ],
    },
  ],
}

export const POLICIES: Record<'en' | 'mr' | 'hi', Policies> = { en, mr, hi }
