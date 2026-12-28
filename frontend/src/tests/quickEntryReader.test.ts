import { describe, expect, it } from 'vitest'
import { createReader, type EntryKind } from '@/features/quick-entry/reader'
import { numberWord } from '@/features/quick-entry/numberWords'

const veg = (id: number, nameEn: string, nameMr: string, nameHi: string, baseUnit = 'KG') => ({
  id,
  nameEn,
  nameMr,
  nameHi,
  baseUnit: baseUnit as 'KG' | 'BUNCH' | 'PIECE',
})
const SHOP = [
  veg(1, 'Onion', 'कांदा', 'प्याज'),
  veg(2, 'Potato', 'बटाटा', 'आलू'),
  veg(3, 'Tomato', 'टोमॅटो', 'टमाटर'),
  veg(4, 'Green Chilli', 'हिरवी मिरची', 'हरी मिर्च'),
  veg(5, 'Capsicum', 'ढोबळी मिरची', 'शिमला मिर्च'),
  veg(6, 'Fresh Coriander', 'कोथिंबीर', 'धनिया', 'BUNCH'),
  veg(7, 'Lemon', 'लिंबू', 'नींबू', 'PIECE'),
  veg(8, 'Brinjal (Vangi)', 'वांगी', 'बैंगन'),
  veg(9, 'Ginger', 'आले', 'अदरक'),
  veg(10, 'Pumpkin', 'भोपळा', 'कद्दू'),
  veg(11, 'Bottle Gourd', 'दुधी भोपळा', 'लौकी'),
  veg(12, 'Sweet Corn', 'मका', 'मक्का', 'PIECE'),
]
const read = createReader(SHOP)

/** "1:30 2:25" for prices, "1:50@18" for stock. A question mark means: look at it once more. */
const short = (text: string, kind: EntryKind) =>
  read(text, kind)
    .entries.map(
      (e) =>
        `${e.id}:${kind === 'prices' ? e.price : `${e.quantity ?? '-'}@${e.rate ?? '-'}`}${e.check ? '?' : ''}`,
    )
    .join(' ')

describe('reading prices', () => {
  it.each([
    ['onion 30 potato 25 tomato 40', '1:30 2:25 3:40'],
    ['Kanda 30, batata 25, tamatar 40', '1:30 2:25 3:40'],
    ['कांदा 30 बटाटा 25', '1:30 2:25'],
    ['कांदा ३० रुपये बटाटा २५ रुपये किलो', '1:30 2:25'],
    ['प्याज 30 और आलू 25', '1:30 2:25'],
    ['कांदा तीस बटाटा पंचवीस टोमॅटो साडे बारा', '1:30 2:25 3:12.5'],
    ['प्याज पैंतीस रुपये किलो आलू पच्चीस रुपये किलो', '1:35 2:25'],
    ['onion thirty five potato twenty', '1:35 2:20'],
    ['कांद्याचा भाव 30 बटाट्याचा भाव 25', '1:30 2:25'],
    ['हिरवी मिरची 80 ढोबळी मिरची 60', '4:80 5:60'],
    ['हरी मिर्च एक सौ बीस शिमला मिर्च डेढ़ सौ', '4:120 5:150'],
    ['मिरची दीडशे भोपळा 20 दुधी भोपळा 35', '4:150 10:20 11:35'],
    ['₹30/kg onion\n₹25/kg potato', '1:30 2:25'],
    ['30 onion 25 potato', '1:30 2:25'],
    ['kanda - 30/-\nbatata: Rs. 25.50', '1:30 2:25.5'],
    ['vangi 40 wange 45', '8:45'],
    ['कोथिंबीर 15 रुपये जुडी लिंबू 5 रुपये नग', '6:15 7:5'],
    ['tometo 40 kaanda 32', '3:40 1:32'],
    ['प्याज तीस कर दो आलू पच्चीस कर दो', '1:30 2:25'],
    ['कांदा 30 किलो', '1:30'],
  ])('%s', (text, expected) => {
    expect(short(text, 'prices')).toBe(expected)
  })

  it('works out the price of one kilo from the price of a pack', () => {
    expect(short('tomato 500 g 20', 'prices')).toBe('3:40')
    expect(short('आले पाव किलो 30 रुपये', 'prices')).toBe('9:120')
    expect(short('कांदा 5 किलो 150 रुपये', 'prices')).toBe('1:30')
    expect(short('potato 1800 rs quintal', 'prices')).toBe('2:18')
  })

  it('asks to look again when the name or the number is not certain', () => {
    expect(short('desi tomato 80', 'prices')).toBe('3:80?')
    expect(short('कांदा 30 35', 'prices')).toBe('1:35?')
  })

  it('never takes another vegetable for one the shop does not sell', () => {
    const reading = read('hara pyaz 20 kanda 30', 'prices')
    expect(reading.entries).toEqual([{ id: 1, price: '30' }])
    expect(reading.unread).toEqual(['hara pyaz 20'])
    expect(read('cherry tomato 80', 'prices').entries).toEqual([])
  })

  it('says what it could not read, and what is still being typed', () => {
    const reading = read('kanda 30 blabla 20 bat', 'prices')
    expect(reading.entries).toEqual([{ id: 1, price: '30' }])
    expect(reading.unread).toEqual(['blabla 20'])
    expect(reading.tail).toBe('bat')
    expect(read('batata', 'prices').tail).toBe('batata')
    expect(read('all leafy 5 rupees more', 'prices').entries).toEqual([])
  })

  it.each([
    'make all of them 5 rupees more',
    'onion +5',
    'tomato 5% less',
    'सगळ्या पालेभाज्यांचा भाव 2 रुपयांनी वाढव',
    'सभी पत्तेदार सब्ज़ियों का भाव 2 रुपये बढ़ाओ',
    'kanda 2 rupaye kami',
    'प्याज दो रुपये सस्ता कर दो',
  ])('leaves a request to the AI and never takes it for a price: %s', (text) => {
    const reading = read(text, 'prices')
    expect(reading.entries).toEqual([])
    expect(reading.unread).toEqual([text.normalize('NFC').toLowerCase()])
    expect(reading.tail).toBe('')
  })

  it('still reads the prices beside a request', () => {
    const reading = read('onion 30, tomato 2 rupees dearer, make potato 25', 'prices')
    expect(reading.entries).toEqual([
      { id: 1, price: '30' },
      { id: 2, price: '25' },
    ])
    expect(reading.unread).toEqual(['tomato 2 rupees dearer'])
  })

  it('tells a small word from a vegetable that sounds like it', () => {
    expect(short('make onion 30', 'prices')).toBe('1:30')
    expect(short('maka 12', 'prices')).toBe('12:12')
  })

  it('leaves telephone numbers alone', () => {
    expect(read('kanda 9000000001', 'prices').entries).toEqual([])
  })
})

describe('reading new stock', () => {
  it.each([
    ['50 kg kanda 18', '1:50@18'],
    ['kanda 50 kg 18', '1:50@18'],
    ['kanda 50 18', '1:50@18'],
    ['कांदा 50 किलो 18 रुपये बटाटा 30 किलो 15 रुपये', '1:50@18 2:30@15'],
    ['50 किलो कांदा 18 रुपये 30 किलो बटाटा 15 रुपये', '1:50@18 2:30@15'],
    ['50 kg kanda 18, 30 kg batata 15', '1:50@18 2:30@15'],
    ['प्याज पचास किलो अठारह रुपये आलू तीस किलो पंद्रह रुपये', '1:50@18 2:30@15'],
    ['कांदा पन्नास किलो अठरा रुपयांनी', '1:50@18'],
    ['onion 50kg @18\npotato 30kg @15', '1:50@18 2:30@15'],
    ['Onion 50 kg 28 1400\nTomato 25 kg 32 800', '1:50@28 3:25@32'],
    ['kanda 50 kg total 900', '1:50@18'],
    ['कांदा 50 किलो एकूण 900', '1:50@18'],
    ['Tomato - 25 kg @ 32 = 800', '3:25@32'],
    ['kanda 2 quintal 1800 rs quintal', '1:200@18'],
    ['आले 500 ग्रॅम 120 रुपये किलो', '9:0.5@120'],
    ['कोथिंबीर 40 जुडी 6 रुपये', '6:40@6'],
    ['लिंबू 5 डझन 3 रुपये', '7:60@3'],
    ['kanda 50 kg', '1:50@-'],
    ['कांदा दोनशे किलो वीस रुपये', '1:200@20'],
  ])('%s', (text, expected) => {
    expect(short(text, 'stock')).toBe(expected)
  })

  it.each([
    ['3 sacks of onion, 50 kilos in each, at eighteen', '1:150@18?'],
    ['3 sacks onion 50 kg each 18 rupees', '1:150@18?'],
    ['3 sacks of 50 kg onion 18', '1:150@18?'],
    ['onion 3 x 50 kg 18', '1:150@18?'],
    ['onion 3 bags × 50 kg 18', '1:150@18?'],
    ['onion 3 bags, 50 kg per bag, 900 rupees per bag', '1:150@18?'],
    ['कांद्याची 3 पोती, प्रत्येकी 50 किलो, 18 रुपयांनी', '1:150@18?'],
    ['कांदा तीन पोती प्रत्येकी पन्नास किलो अठरा रुपये', '1:150@18?'],
    ['50 किलोची 3 पोती कांदा 18 रुपये', '1:150@18?'],
    ['प्याज की 3 बोरी 50 किलो वाली 18 रुपये', '1:150@18?'],
    ['50 किलो की 3 बोरी प्याज 18 रुपये', '1:150@18?'],
    ['2 crates tomato 25 kg each 30 rs, potato 40 kg 16', '3:50@30? 2:40@16'],
    ['कांदा 3 पोती, प्रत्येकी 50 किलो, 18, बटाटा 2 पोती, प्रत्येकी 40 किलो, 16', '1:150@18? 2:80@16?'],
    ['3 sacks onion 50 kg each 18 2 sacks potato 40 kg each 16', '1:150@18? 2:80@16?'],
  ])('works out sacks and crates, and asks to look again: %s', (text, expected) => {
    expect(short(text, 'stock')).toBe(expected)
  })

  it('keeps the rate with its vegetable, whatever the commas', () => {
    expect(short('50 kg onion, 18 rs, 40 kg potato, 16 rs', 'stock')).toBe('1:50@18 2:40@16')
    expect(short('onion 50 kg, 18 rs, potato 40 kg, 16 rs', 'stock')).toBe('1:50@18 2:40@16')
    expect(short('onion 50 x 18', 'stock')).toBe('1:50@18')
  })

  it.each([
    ['onion 3 bags 50 kg at 18', 'onion 3 bags 50 kg 18'],
    ['kanda 2 bags 900', 'kanda 2 bags 900'],
  ])('does not guess how much is in a bag: %s', (text, unread) => {
    const reading = read(text, 'stock')
    expect(reading.entries).toEqual([])
    expect(reading.unread).toEqual([unread])
  })

  it('takes the transport cost from the text too', () => {
    const reading = read('kanda 50 kg 18\nभाडे 150', 'stock')
    expect(reading.entries).toEqual([{ id: 1, quantity: '50', rate: '18' }])
    expect(reading.transport).toBe('150')
    expect(reading.unread).toEqual([])
  })
})

describe('number words', () => {
  it.each([
    ['एकोणीस', 19],
    ['पंच्याहत्तर', 75],
    ['उनसठ', 59],
    ['निन्यानवे', 99],
    ['अडीचशे', 250],
  ])('%s is %i', (word, value) => {
    expect(numberWord(word)).toMatchObject({ value })
  })
})
