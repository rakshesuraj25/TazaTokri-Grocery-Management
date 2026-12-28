import { normalizeDevanagari } from '@/utils/vegetable-search'

/** 1 to 99 as people say them, in order. Two spellings of the same number are parted by a slash. */
const MARATHI = `एक दोन तीन चार पाच सहा सात आठ नऊ दहा
  अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस
  एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस/अठावीस एकोणतीस तीस
  एकतीस बत्तीस तेहतीस/तेहेतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस
  एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस/शेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस/अठेचाळीस एकोणपन्नास पन्नास
  एक्कावन्न बावन्न त्रेपन्न चोपन्न/चौपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न/अठावन्न एकोणसाठ साठ
  एकसष्ट बासष्ट त्रेसष्ट चौसष्ट पासष्ट सहासष्ट सदुसष्ट अडुसष्ट एकोणसत्तर सत्तर
  एक्काहत्तर बाहत्तर त्र्याहत्तर चौऱ्याहत्तर पंच्याहत्तर शहात्तर सत्त्याहत्तर/सत्याहत्तर अठ्ठ्याहत्तर/अठ्याहत्तर एकोणऐंशी ऐंशी
  एक्क्याऐंशी/एक्याऐंशी ब्याऐंशी त्र्याऐंशी चौऱ्याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी/सत्याऐंशी अठ्ठ्याऐंशी/अठ्याऐंशी एकोणनव्वद नव्वद
  एक्क्याण्णव/एक्याण्णव ब्याण्णव त्र्याण्णव चौऱ्याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव/सत्याण्णव अठ्ठ्याण्णव/अठ्याण्णव नव्व्याण्णव/नव्याण्णव`

const HINDI = `एक दो तीन चार पांच छह/छः/छे सात आठ नौ दस
  ग्यारह बारह तेरह चौदह पंद्रह/पन्द्रह सोलह सत्रह अठारह उन्नीस बीस
  इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस/अठ्ठाईस/अठाईस उनतीस/उन्तीस तीस
  इकतीस/इकत्तीस बत्तीस तैंतीस/तेंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस
  इकतालीस बयालीस तैंतालीस चौवालीस/चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास
  इक्यावन बावन तिरपन/तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन/अठ्ठावन/अठावन उनसठ साठ
  इकसठ बासठ तिरसठ/तिरेसठ चौंसठ/चौसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर
  इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी/उन्यासी अस्सी
  इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी/अठासी नवासी नब्बे
  इक्यानवे बानवे तिरानवे चौरानवे पचानवे/पंचानवे छियानवे सत्तानवे अट्ठानवे/अठानवे निन्यानवे`

const ENGLISH = `one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
  sixteen seventeen eighteen nineteen`
const ENGLISH_TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'

const list = (words: string) => words.trim().split(/\s+/)

/** Whole numbers from 1 to 99, by their word. */
const WHOLE = new Map<string, number>()
for (const language of [MARATHI, HINDI, ENGLISH]) {
  list(language).forEach((spellings, i) =>
    spellings.split('/').forEach((word) => WHOLE.set(normalizeDevanagari(word), i + 1)),
  )
}
list(ENGLISH_TENS).forEach((word, i) => WHOLE.set(word, (i + 2) * 10))

const byWord = (groups: Array<[value: number, words: string]>) =>
  new Map(
    groups.flatMap(([value, words]) =>
      list(words).map((word) => [normalizeDevanagari(word), value] as const),
    ),
  )

/** "दीड" is one and a half. */
const PART = byWord([
  [0.25, 'पाव pav paav'],
  [0.5, 'अर्धा अर्धे अर्धी आधा आधे आधी half ardha aadha adha'],
  [0.75, 'पाऊण पौन पौना'],
  [1.5, 'दीड डेढ़ dedh deed'],
  [2.5, 'अडीच ढाई अढ़ाई adich dhai adhai'],
])
/** Said before a number: "साडे तीन" is three and a half, "पावणे तीन" a quarter less than three. */
const BEFORE = byWord([
  [0.5, 'साडे साढ़े sade sadhe'],
  [-0.25, 'पावणे पौने paune'],
  [0.25, 'सव्वा सवा savva sava'],
])
const TIMES = byWord([
  [100, 'शे सौ hundred'],
  [1000, 'हजार हज़ार hajar thousand'],
])
const HUNDRED = byWord([[100, 'शंभर shambhar']])

/** What a word means as a number, or null when it is an ordinary word. */
export type NumberWord =
  | { kind: 'whole' | 'part' | 'hundred'; value: number }
  | { kind: 'before'; add: number }
  | { kind: 'times'; by: number }

export function numberWord(word: string): NumberWord | null {
  const clean = normalizeDevanagari(word)
  const whole = WHOLE.get(clean)
  if (whole !== undefined) return { kind: 'whole', value: whole }
  const part = PART.get(clean)
  if (part !== undefined) return { kind: 'part', value: part }
  const add = BEFORE.get(clean)
  if (add !== undefined) return { kind: 'before', add }
  const by = TIMES.get(clean)
  if (by !== undefined) return { kind: 'times', by }
  const hundred = HUNDRED.get(clean)
  if (hundred !== undefined) return { kind: 'hundred', value: hundred }
  // Marathi writes the hundreds as one word: "दोनशे", "दीडशे".
  if (clean.length > 2 && clean.endsWith('शे')) {
    const start = numberWord(clean.slice(0, -2))
    if (start?.kind === 'whole' || start?.kind === 'part')
      return { kind: 'hundred', value: start.value * 100 }
    if (start?.kind === 'before') return { kind: 'hundred', value: (1 + start.add) * 100 }
  }
  return null
}

/**
 * Joins the words that make one number: "एक सौ बीस" is 120 and "साडे तीन" is 3.5. Digits stay on their own, because
 * "50 18" is fifty kilos at eighteen rupees.
 */
export class NumberBuilder {
  private value: number | null = null
  private add: number | null = null
  /** After "hundred" or "thousand" a smaller number belongs to it. */
  private open = false
  /** Written in digits, so it is complete. */
  private isDigits = false
  private said: string[] = []

  constructor(private readonly done: (value: number, said: string) => void) {}

  digits(value: number, said: string) {
    this.end()
    this.value = value
    this.isDigits = true
    this.said.push(said)
  }

  word(word: NumberWord, said: string) {
    if (word.kind === 'before') {
      this.end()
      this.add = word.add
    } else if (word.kind === 'times') {
      // "सवा सौ" is 1.25 hundreds, and "सौ" alone is one hundred.
      this.value = (this.value ?? 1 + (this.add ?? 0)) * word.by
      this.add = null
      this.open = true
    } else {
      const isEnglishTen =
        this.value !== null && !this.isDigits && this.value >= 20 && this.value % 10 === 0
      const joins =
        this.value !== null &&
        ((this.open && word.value < 1000) ||
          (isEnglishTen && this.value! < 100 && word.value < 10 && /^[a-z]+$/.test(said)))
      if (joins) {
        this.value! += word.value
        this.open = this.open && word.kind === 'hundred'
      } else {
        if (this.value !== null) this.end()
        this.value = word.value + (this.add ?? 0)
        this.add = null
        this.open = word.kind === 'hundred' && said !== 'शंभर'
      }
    }
    this.said.push(said)
  }

  /** The number is complete: anything else follows. */
  end() {
    // "सव्वा" with nothing behind it is one and a quarter.
    const value = this.value ?? (this.add === null ? null : 1 + this.add)
    const said = this.said.join(' ')
    this.value = null
    this.add = null
    this.open = false
    this.isDigits = false
    this.said = []
    if (value !== null) this.done(value, said)
  }
}
