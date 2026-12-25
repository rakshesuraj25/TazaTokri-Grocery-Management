/**
 * Comprehensive multilingual & phonetic synonym dictionary for the vegetables the shop knows.
 *
 * Covers:
 * - English names & culinary aliases
 * - Marathi (देवनागरी) names & regional variants
 * - Hindi (देवनागरी) names & regional variants
 * - Common Indian Roman/Latin transliterations
 * - Phonetic & everyday spelling variations
 */

export interface VegetableSynonymEntry {
  readonly slug: string
  readonly nameEn: string
  readonly marathi: readonly string[]
  readonly hindi: readonly string[]
  readonly transliterations: readonly string[]
  readonly phoneticVariants: readonly string[]
}

export const VEGETABLE_SYNONYM_ENTRIES: Readonly<Record<string, VegetableSynonymEntry>> = {
  amaranth: {
    slug: 'amaranth',
    nameEn: 'Amaranth (Math)',
    marathi: ['माठ', 'लाल माठ', 'तांदुळजा', 'माठाची भाजी'],
    hindi: ['चौलाई', 'लाल चौलाई', 'चौलाई साग', 'रामदाना'],
    transliterations: ['math', 'maath', 'lal math', 'lal maath', 'chaulai', 'chawli bhaji', 'tandulja', 'amaranth leaves'],
    phoneticVariants: ['maat', 'choulai', 'chaulayi', 'cholai', 'amaranthus'],
  },
  beetroot: {
    slug: 'beetroot',
    nameEn: 'Beetroot',
    marathi: ['बीट', 'बीटरूट'],
    hindi: ['चुकंदर', 'चुकन्दर', 'बीटरूट'],
    transliterations: ['beet', 'beet root', 'chukandar', 'chukander', 'bitroot'],
    phoneticVariants: ['chukundar', 'chookandar', 'bit', 'beets'],
  },
  'bitter-gourd': {
    slug: 'bitter-gourd',
    nameEn: 'Bitter Gourd (Karela)',
    marathi: ['कारले', 'कारली', 'कारलं'],
    hindi: ['करेला', 'करेले'],
    transliterations: ['karela', 'karle', 'karli', 'karla', 'bitter melon', 'bitter gourd'],
    phoneticVariants: ['karella', 'karele', 'karlya', 'bittergourd'],
  },
  'bottle-gourd': {
    slug: 'bottle-gourd',
    nameEn: 'Bottle Gourd (Dudhi)',
    marathi: ['दुधी भोपळा', 'दुधी', 'दुधीभोपळा'],
    hindi: ['लौकी', 'घीया', 'दूधी'],
    transliterations: ['dudhi', 'doodhi', 'dudhi bhopla', 'lauki', 'ghiya', 'calabash', 'bottle gourd'],
    phoneticVariants: ['lowki', 'lauky', 'doodhy', 'ghia', 'bottlegourd'],
  },
  brinjal: {
    slug: 'brinjal',
    nameEn: 'Brinjal (Vangi)',
    marathi: ['वांगी', 'वांगे', 'वांगं', 'भरताची वांगी'],
    hindi: ['बैंगन', 'बैगन', 'भर्ता बैंगन'],
    transliterations: ['vangi', 'vange', 'wangi', 'wange', 'baingan', 'baigan', 'eggplant', 'aubergine', 'bharit'],
    phoneticVariants: ['vaangi', 'vaange', 'bangan', 'bengan', 'brinjel', 'ringan'],
  },
  cabbage: {
    slug: 'cabbage',
    nameEn: 'Cabbage',
    marathi: ['कोबी', 'पानकोबी', 'पत्ता कोबी'],
    hindi: ['पत्ता गोभी', 'बंद गोभी', 'पत्तागोभी', 'बंदगोभी'],
    transliterations: ['kobi', 'patta gobhi', 'patta gobi', 'band gobhi', 'band gobi', 'pankobi', 'green cabbage'],
    phoneticVariants: ['kobee', 'pattagobhi', 'pattagobi', 'bandgobhi', 'cabage', 'cabbge'],
  },
  capsicum: {
    slug: 'capsicum',
    nameEn: 'Capsicum',
    marathi: ['ढोबळी मिरची', 'सिमला मिरची', 'भोपळी मिरची'],
    hindi: ['शिमला मिर्च', 'सिमला मिर्च'],
    transliterations: ['shimla mirch', 'simla mirch', 'dhobali mirchi', 'dhobli mirchi', 'bell pepper', 'green pepper', 'sweet pepper'],
    phoneticVariants: ['shimla mirchi', 'simla mirchi', 'dhobli', 'capsikam', 'kapsikum'],
  },
  carrot: {
    slug: 'carrot',
    nameEn: 'Carrot (Gajar)',
    marathi: ['गाजर'],
    hindi: ['गाजर'],
    transliterations: ['gajar', 'gaajar', 'carrots'],
    phoneticVariants: ['gajjar', 'carot', 'karrot'],
  },
  cauliflower: {
    slug: 'cauliflower',
    nameEn: 'Cauliflower',
    marathi: ['फुलकोबी', 'फ्लॉवर', 'फूलकोबी'],
    hindi: ['फूलगोभी', 'फूल गोभी', 'गोभी'],
    transliterations: ['phool gobhi', 'phool gobi', 'fulkobi', 'phulkobi', 'flower', 'gobi', 'gobhi'],
    phoneticVariants: ['fulgobi', 'fulgobhi', 'phoolgobhi', 'flawar', 'coliflower', 'cauliflour'],
  },
  'cluster-beans': {
    slug: 'cluster-beans',
    nameEn: 'Cluster Beans (Gawar)',
    marathi: ['गवार', 'गवारी', 'गावठी गवार'],
    hindi: ['ग्वार फली', 'ग्वार', 'गवार फली'],
    transliterations: ['gawar', 'gavar', 'guar', 'gawar phali', 'gavar phali', 'cluster beans'],
    phoneticVariants: ['gavaar', 'gawaar', 'guwar', 'gavarfali', 'gawarfali'],
  },
  cucumber: {
    slug: 'cucumber',
    nameEn: 'Cucumber',
    marathi: ['काकडी', 'हिरवी काकडी'],
    hindi: ['खीरा', 'ककड़ी'],
    transliterations: ['kakdi', 'kakadi', 'kheera', 'khira', 'cucumbers'],
    phoneticVariants: ['kaakdi', 'khera', 'kukumbar', 'cucmber'],
  },
  'curry-leaves': {
    slug: 'curry-leaves',
    nameEn: 'Curry Leaves',
    marathi: ['कढीपत्ता', 'कढी पत्ता', 'कडीपत्ता'],
    hindi: ['करी पत्ता', 'कढ़ी पत्ता', 'मीठा नीम'],
    transliterations: ['kadi patta', 'kadipatta', 'kadhi patta', 'kadhipatta', 'kari patta', 'karipatta', 'meetha neem', 'sweet neem'],
    phoneticVariants: ['kaddipatta', 'kadipata', 'kurry leaves', 'curry patta'],
  },
  'dill-leaves': {
    slug: 'dill-leaves',
    nameEn: 'Dill Leaves (Shepu)',
    marathi: ['शेपू', 'शेपूची भाजी'],
    hindi: ['सोया साग', 'सोया', 'सुवा भाजी', 'सोआ'],
    transliterations: ['shepu', 'shepoo', 'suva', 'soya', 'soya saag', 'dill', 'dill herb'],
    phoneticVariants: ['sepu', 'shepu bhaji', 'suwa', 'sowa'],
  },
  drumstick: {
    slug: 'drumstick',
    nameEn: 'Drumstick (Shevga)',
    marathi: ['शेवगा', 'शेवग्याच्या शेंगा', 'शेवगा शेंग'],
    hindi: ['सहजन', 'मोरिंगा', 'सहजन की फली', 'मुनगा'],
    transliterations: ['shevga', 'shevgyachya shenga', 'sahjan', 'sehjan', 'moringa', 'munga', 'drumsticks'],
    phoneticVariants: ['shewga', 'sevga', 'sahajan', 'drum stick'],
  },
  fenugreek: {
    slug: 'fenugreek',
    nameEn: 'Fenugreek (Methi)',
    marathi: ['मेथी', 'मेथीची भाजी'],
    hindi: ['मेथी', 'हरी मेथी', 'मेथी साग'],
    transliterations: ['methi', 'methee', 'methi bhaji', 'methi saag', 'fenugreek leaves'],
    phoneticVariants: ['maithi', 'methy', 'fenugrik'],
  },
  'french-beans': {
    slug: 'french-beans',
    nameEn: 'French Beans',
    marathi: ['फरसबी', 'श्रावण घेवडा', 'बीन'],
    hindi: ['फ्रेंच बीन्स', 'बीन्स', 'फरासबीन', 'हरी फली'],
    transliterations: ['farasbi', 'fanasbi', 'pharasbi', 'shravan ghevda', 'beans', 'green beans', 'string beans', 'haricot beans'],
    phoneticVariants: ['farasbee', 'farashbi', 'frenchbeans', 'bin', 'bins'],
  },
  'fresh-coriander': {
    slug: 'fresh-coriander',
    nameEn: 'Fresh Coriander',
    marathi: ['कोथिंबीर', 'कोथिंबीर जुडी', 'धणे पान'],
    hindi: ['धनिया', 'हरा धनिया', 'धनिया पत्ती'],
    transliterations: ['kothimbir', 'kothimbeer', 'kotimbir', 'dhaniya', 'dhania', 'hara dhaniya', 'coriander', 'cilantro', 'coriander leaves'],
    phoneticVariants: ['kothmir', 'kothambir', 'kotmir', 'dhanya', 'daniya', 'koriander'],
  },
  garlic: {
    slug: 'garlic',
    nameEn: 'Garlic (Lasun)',
    marathi: ['लसूण', 'लसुण'],
    hindi: ['लहसुन', 'लहसून'],
    transliterations: ['lasun', 'lasoon', 'lahsun', 'lehsun', 'lahsoon'],
    phoneticVariants: ['lassun', 'lesun', 'garlik'],
  },
  ginger: {
    slug: 'ginger',
    nameEn: 'Ginger (Ale)',
    marathi: ['आले', 'आलं'],
    hindi: ['अदरक', 'आदी'],
    transliterations: ['ale', 'aale', 'ala', 'adrak', 'adarak', 'fresh ginger'],
    phoneticVariants: ['adrakh', 'aadarak', 'jinger', 'ginjer'],
  },
  'green-chilli': {
    slug: 'green-chilli',
    nameEn: 'Green Chilli (Mirchi)',
    marathi: ['हिरवी मिरची', 'मिरची', 'मिरच्या'],
    hindi: ['हरी मिर्च', 'मिर्च', 'मिर्ची'],
    transliterations: ['mirchi', 'mirch', 'hari mirch', 'hirvi mirchi', 'green chili', 'green chillies', 'chili', 'chilli'],
    phoneticVariants: ['mirchee', 'harimirch', 'hirvimirchi', 'chilly'],
  },
  'green-peas': {
    slug: 'green-peas',
    nameEn: 'Green Peas (Matar)',
    marathi: ['हिरवे मटार', 'मटार', 'वाटाणा', 'हिरवा वाटाणा'],
    hindi: ['हरी मटर', 'मटर', 'मटर फली'],
    transliterations: ['matar', 'mattar', 'hari matar', 'watana', 'vatana', 'hirva watana', 'peas', 'fresh peas'],
    phoneticVariants: ['muttar', 'mutter', 'waatana', 'vaatana', 'greenpeas'],
  },
  lemon: {
    slug: 'lemon',
    nameEn: 'Lemon (Limbu)',
    marathi: ['लिंबू', 'लिंबे'],
    hindi: ['नींबू', 'निम्बू'],
    transliterations: ['limbu', 'limboo', 'nimbu', 'nimboo', 'neembu', 'lime', 'lemons'],
    phoneticVariants: ['leembu', 'nimbu', 'lebu', 'nimu'],
  },
  mint: {
    slug: 'mint',
    nameEn: 'Mint (Pudina)',
    marathi: ['पुदिना', 'पुदीना'],
    hindi: ['पुदीना', 'पुदिना'],
    transliterations: ['pudina', 'pudeena', 'mint leaves', 'peppermint'],
    phoneticVariants: ['poodina', 'podina', 'phudina'],
  },
  okra: {
    slug: 'okra',
    nameEn: 'Okra (Bhendi)',
    marathi: ['भेंडी', 'भेंड्या'],
    hindi: ['भिंडी', 'भिन्डी'],
    transliterations: ['bhendi', 'bhindi', 'lady finger', 'ladies finger', 'ladyfinger'],
    phoneticVariants: ['bhendee', 'bhindee', 'bindi', 'bendi', 'vendakkai'],
  },
  onion: {
    slug: 'onion',
    nameEn: 'Onion (Kanda)',
    marathi: ['कांदा', 'कांदे', 'लाल कांदा'],
    hindi: ['प्याज', 'प्याज़', 'कांदा'],
    transliterations: ['kanda', 'kande', 'pyaz', 'pyaaz', 'pyaj', 'red onion', 'onions'],
    phoneticVariants: ['kaanda', 'kandaa', 'piyaz', 'piyaj', 'onyan'],
  },
  potato: {
    slug: 'potato',
    nameEn: 'Potato (Batata)',
    marathi: ['बटाटा', 'बटाटे'],
    hindi: ['आलू', 'आलु'],
    transliterations: ['batata', 'batate', 'aloo', 'alu', 'aalu', 'potatoes'],
    phoneticVariants: ['bataata', 'batattaa', 'allu', 'patato'],
  },
  pumpkin: {
    slug: 'pumpkin',
    nameEn: 'Pumpkin (Bhopla)',
    marathi: ['भोपळा', 'लाल भोपळा', 'काशी भोपळा', 'तांबडा भोपळा'],
    hindi: ['कद्दू', 'सीताफल', 'पेठा', 'लाल कद्दू'],
    transliterations: ['bhopla', 'bhopala', 'lal bhopla', 'tambda bhopla', 'kaddu', 'kadoo', 'sitaphal', 'yellow pumpkin'],
    phoneticVariants: ['bhoplya', 'kaddoo', 'kadhu', 'pampkin'],
  },
  radish: {
    slug: 'radish',
    nameEn: 'Radish (Mula)',
    marathi: ['मुळा', 'पांढरा मुळा'],
    hindi: ['मूली', 'मुली'],
    transliterations: ['mula', 'mooli', 'muli', 'white radish', 'daikon'],
    phoneticVariants: ['moola', 'moolee', 'raddish'],
  },
  'raw-banana': {
    slug: 'raw-banana',
    nameEn: 'Raw Banana (Kaccha Kela)',
    marathi: ['कच्ची केळी', 'कच्चे केळे', 'केळी'],
    hindi: ['कच्चा केला', 'कच्चे केले'],
    transliterations: ['kaccha kela', 'kachcha kela', 'kacchi keli', 'raw plantain', 'green banana', 'plantain'],
    phoneticVariants: ['kacha kela', 'kachha kela', 'kachi keli', 'rawbanana'],
  },
  'ridge-gourd': {
    slug: 'ridge-gourd',
    nameEn: 'Ridge Gourd (Dodka)',
    marathi: ['दोडका', 'दोडके', 'शिराळे'],
    hindi: ['तुरई', 'तोरी', 'तोरई'],
    transliterations: ['dodka', 'dodke', 'shirale', 'turai', 'tori', 'torai', 'turia', 'ridge gourd'],
    phoneticVariants: ['dodaka', 'toori', 'turayi', 'ridgegourd'],
  },
  spinach: {
    slug: 'spinach',
    nameEn: 'Spinach (Palak)',
    marathi: ['पालक', 'पालक भाजी'],
    hindi: ['पालक', 'पालक साग'],
    transliterations: ['palak', 'paalak', 'palak bhaji', 'palak saag', 'spinach leaves'],
    phoneticVariants: ['palk', 'palakh', 'spinich'],
  },
  'spring-onion': {
    slug: 'spring-onion',
    nameEn: 'Spring Onion',
    marathi: ['पातीचा कांदा', 'कांद्याची पात', 'कांदा पात'],
    hindi: ['हरा प्याज', 'हरी प्याज', 'प्याज की पत्ती'],
    transliterations: ['paticha kanda', 'kanda pat', 'kanda paat', 'kandyachi pat', 'hara pyaz', 'hara pyaaz', 'scallion', 'green onion'],
    phoneticVariants: ['springonion', 'harapyaz', 'kandapat', 'scallions'],
  },
  'sweet-corn': {
    slug: 'sweet-corn',
    nameEn: 'Sweet Corn',
    marathi: ['स्वीट कॉर्न', 'मका', 'मक्याचे कणीस', 'कणीस'],
    hindi: ['स्वीट कॉर्न', 'भुट्टा', 'मक्का', 'मकई'],
    transliterations: ['sweet corn', 'makka', 'maka', 'bhutta', 'kanis', 'kanees', 'corn', 'corn cob', 'maize'],
    phoneticVariants: ['sweetcorn', 'bhuta', 'makai', 'korn'],
  },
  'sweet-potato': {
    slug: 'sweet-potato',
    nameEn: 'Sweet Potato (Ratale)',
    marathi: ['रताळे', 'रताळी', 'रताळं'],
    hindi: ['शकरकंद', 'शकरकंदी', 'शकरकन्द'],
    transliterations: ['ratale', 'ratali', 'ratalu', 'shakarkand', 'shakarkandi', 'shakar kand', 'sweet potato'],
    phoneticVariants: ['rataale', 'sakarkand', 'shakarkhand', 'sweetpotato'],
  },
  tomato: {
    slug: 'tomato',
    nameEn: 'Tomato',
    marathi: ['टोमॅटो', 'टमाटा', 'टमाटे'],
    hindi: ['टमाटर', 'टमाटर देसी'],
    transliterations: ['tamatar', 'tamata', 'tamate', 'tomatoes', 'tamaatar'],
    phoneticVariants: ['tamater', 'tomatto', 'tometo'],
  },
  yam: {
    slug: 'yam',
    nameEn: 'Yam (Suran)',
    marathi: ['सुरण'],
    hindi: ['जिमीकंद', 'सूरन', 'ओल'],
    transliterations: ['suran', 'sooran', 'jimikand', 'zimikand', 'ol', 'elephant foot yam'],
    phoneticVariants: ['suvarn', 'jimmikand', 'suran yam'],
  },
}

/**
 * Everyday words for the market vegetables that were added later. The server reads shopping lists with the same
 * words (VegetableWords.java): change both.
 */
const MARKET_WORDS: Readonly<Record<string, readonly string[]>> = {
  'colocasia-leaves': ['Colocasia Leaves (Aluchi Pane)', 'अळूची पाने', 'अरबी के पत्ते', 'colocasia leaves', 'aluchi pane', 'alu vadi pane', 'arbi ke patte', 'अळू'],
  'sorrel-leaves': ['Sorrel Leaves (Chuka)', 'चुका', 'चूका साग', 'sorrel leaves', 'sorrel', 'chuka', 'चूका'],
  gongura: ['Gongura (Ambadi)', 'अंबाडी', 'गोंगुरा', 'gongura', 'ambadi'],
  'mustard-leaves': ['Mustard Leaves (Sarson)', 'मोहरीची पाने', 'सरसों का साग', 'mustard leaves', 'sarson', 'sarson ka saag', 'सरसों'],
  bathua: ['Bathua (Chakvat)', 'चाकवत', 'बथुआ', 'bathua', 'chakvat'],
  purslane: ['Purslane (Ghol)', 'घोळ', 'कुलफा', 'purslane', 'ghol', 'kulfa'],
  'green-garlic': ['Green Garlic', 'लसणाची पात', 'हरा लहसुन', 'green garlic', 'lasnachi pat', 'hara lehsun', 'ओला लसूण'],
  lettuce: ['Lettuce', 'लेट्यूस', 'सलाद पत्ता', 'lettuce', 'salad leaves', 'salad patta'],
  'ivy-gourd': ['Ivy Gourd (Tondli)', 'तोंडली', 'कुंदरू', 'ivy gourd', 'tondli', 'tindora', 'kundru'],
  'pointed-gourd': ['Pointed Gourd (Parval)', 'परवल', 'pointed gourd', 'parval', 'parwal'],
  'snake-gourd': ['Snake Gourd (Padwal)', 'पडवळ', 'चिचिंडा', 'snake gourd', 'padwal', 'padval', 'chichinda'],
  'sponge-gourd': ['Sponge Gourd (Ghosale)', 'घोसाळे', 'गिलकी', 'sponge gourd', 'ghosale', 'ghosali', 'gilki', 'nenua', 'घोसाळी'],
  'round-gourd': ['Round Gourd (Dhemse)', 'ढेमसे', 'टिंडा', 'round gourd', 'dhemse', 'tinda'],
  'ash-gourd': ['Ash Gourd (Kohala)', 'कोहळा', 'पेठा', 'ash gourd', 'kohala', 'kohla', 'petha'],
  'spiny-gourd': ['Spiny Gourd (Kartoli)', 'करटोली', 'ककोड़ा', 'spiny gourd', 'kartoli', 'kantola', 'kakoda', 'kakrol', 'कर्टुले', 'कंटोला'],
  'long-beans': ['Long Beans (Chavli)', 'चवळीच्या शेंगा', 'लोबिया फली', 'long beans', 'cowpea', 'cowpea beans', 'chavli', 'chavali', 'chawli', 'lobia', 'barbati', 'चवळी', 'चवळी शेंग', 'लोबिया', 'बरबटी'],
  'flat-beans': ['Flat Beans (Ghevda)', 'घेवडा', 'सेम फली', 'flat beans', 'ghevda', 'wal', 'val papdi', 'papdi', 'sem', 'sem phali', 'वाल पापडी', 'पापडी', 'सेम'],
  'double-beans': ['Double Beans', 'डबल बी', 'डबल बीन्स', 'double beans', 'double bee'],
  kohlrabi: ['Kohlrabi (Navalkol)', 'नवलकोल', 'गांठ गोभी', 'kohlrabi', 'navalkol', 'knol khol', 'ganth gobi'],
  broccoli: ['Broccoli', 'ब्रोकोली', 'ब्रोकली', 'broccoli', 'brokoli'],
  'red-cabbage': ['Red Cabbage', 'लाल कोबी', 'लाल पत्ता गोभी', 'red cabbage', 'purple cabbage', 'lal kobi'],
  'button-mushroom': ['Button Mushroom', 'बटण मशरूम', 'बटन मशरूम', 'button mushroom', 'mushroom', 'mushrooms', 'khumbi', 'alambi', 'मशरूम', 'अळंबी'],
  'baby-corn': ['Baby Corn', 'बेबी कॉर्न', 'baby corn', 'babycorn'],
  zucchini: ['Zucchini', 'झुकिनी', 'ज़ुकिनी', 'zucchini', 'zukini'],
  'red-capsicum': ['Red Capsicum', 'लाल ढोबळी मिरची', 'लाल शिमला मिर्च', 'red capsicum', 'red bell pepper', 'lal shimla mirch'],
  'yellow-capsicum': ['Yellow Capsicum', 'पिवळी ढोबळी मिरची', 'पीली शिमला मिर्च', 'yellow capsicum', 'yellow bell pepper', 'pili shimla mirch'],
  'bajji-chilli': ['Bajji Chilli (Bhavnagri)', 'भजीची मिरची', 'भावनगरी मिर्च', 'bajji chilli', 'bhajji mirchi', 'bhavnagri mirchi'],
  'cherry-tomato': ['Cherry Tomato', 'चेरी टोमॅटो', 'चेरी टमाटर', 'cherry tomato', 'cherry tomatoes'],
  'raw-mango': ['Raw Mango (Kairi)', 'कैरी', 'कच्चा आम', 'raw mango', 'kairi', 'kaccha aam'],
  'raw-papaya': ['Raw Papaya', 'कच्ची पपई', 'कच्चा पपीता', 'raw papaya', 'kacchi papai', 'kaccha papita'],
  'raw-jackfruit': ['Raw Jackfruit (Phanas)', 'कच्चा फणस', 'कच्चा कटहल', 'raw jackfruit', 'jackfruit', 'phanas', 'fanas', 'kathal', 'फणस', 'कटहल'],
  amla: ['Amla (Avla)', 'आवळा', 'आंवला', 'amla', 'avla', 'awla', 'gooseberry', 'आवळे'],
  'green-chickpeas': ['Green Chickpeas (Harbhara)', 'ओला हरभरा', 'हरा चना', 'green chickpeas', 'harbhara', 'ola harbhara', 'hara chana', 'हरभरा'],
  'pigeon-pea-pods': ['Pigeon Pea Pods (Tur)', 'तुरीच्या शेंगा', 'अरहर फली', 'pigeon pea pods', 'turichya shenga', 'tur shenga', 'arhar phali'],
  'groundnut-pods': ['Groundnut Pods', 'भुईमुगाच्या शेंगा', 'कच्ची मूंगफली', 'groundnut pods', 'groundnut', 'peanuts', 'bhuimug', 'bhuimug shenga', 'mungfali', 'ओल्या शेंगा', 'भुईमूग', 'मूंगफली'],
  coconut: ['Coconut (Naral)', 'नारळ', 'नारियल', 'coconut', 'naral', 'nariyal'],
  'banana-flower': ['Banana Flower (Kelphul)', 'केळफूल', 'केले का फूल', 'banana flower', 'kelphul', 'kele ka phool'],
  'colocasia-root': ['Colocasia Root (Arvi)', 'अळकुडी', 'अरबी', 'colocasia root', 'taro', 'arvi', 'arbi', 'alkudi', 'अरवी'],
  turnip: ['Turnip (Shalgam)', 'सलगम', 'शलजम', 'turnip', 'shalgam', 'salgam', 'shaljam', 'शलगम'],
  'fresh-turmeric': ['Fresh Turmeric', 'ओली हळद', 'कच्ची हल्दी', 'fresh turmeric', 'turmeric', 'oli halad', 'kacchi haldi', 'हळद'],
}

/**
 * Flattened lookup of all search terms per vegetable slug.
 */
export const VEGETABLE_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  ...MARKET_WORDS,
  ...Object.fromEntries(
    Object.entries(VEGETABLE_SYNONYM_ENTRIES).map(([slug, entry]) => [
      slug,
      Array.from(
        new Set([
          entry.nameEn,
          ...entry.marathi,
          ...entry.hindi,
          ...entry.transliterations,
          ...entry.phoneticVariants,
        ]),
      ),
    ]),
  ),
}
