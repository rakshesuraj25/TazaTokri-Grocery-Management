/** Who took a photo, and what they allow. */
export interface PhotoSource {
  author: string
  licence: string
  licenceUrl?: string
  source: string
}

export interface PhotoCredit extends PhotoSource {
  /** English name in the catalogue. */
  nameEn: string
}

/**
 * Photos of vegetables that other people took and let everybody use. Most of these licences ask us to name
 * the photographer, so change this list together with the photo (docs/IMAGES.md). The dishes have their own list:
 * features/dishes/dishPhotos.ts.
 */
export const PHOTO_CREDITS: readonly PhotoCredit[] = [
  {
    nameEn: 'Colocasia Leaves (Aluchi Pane)',
    author: 'Wildfeuer',
    licence: 'CC BY 2.5',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.5',
    source: 'https://commons.wikimedia.org/wiki/File:2006-10-22Colocasia01.jpg',
  },
  {
    nameEn: 'Gongura (Ambadi)',
    author: 'Gpics',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Guntur_Gongura1.jpg',
  },
  {
    nameEn: 'Mustard Leaves (Sarson)',
    author: 'thebittenword.com',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Mustardgreensraw.jpg',
  },
  {
    nameEn: 'Bathua (Chakvat)',
    author: 'NY State IPM Program at Cornell University',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Chenopodium_album_-_leaves,_flower_bud_(18839195805).jpg',
  },
  {
    nameEn: 'Purslane (Ghol)',
    author: 'Harry Rose',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Portulaca_oleracea_leaf1_(17348847701).jpg',
  },
  {
    nameEn: 'Green Garlic',
    author: '경빈마마',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Green_garlic_2.jpg',
  },
  {
    nameEn: 'Lettuce',
    author: 'Rainer Zenz',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Romaine_lettuce.jpg',
  },
  {
    nameEn: 'Ivy Gourd (Tondli)',
    author: 'Rumi Borah~aswiki',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Ivy_gourd_of_Dhakuakhana.jpg',
  },
  {
    nameEn: 'Pointed Gourd (Parval)',
    author: 'Rocky Masum',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Trichosanthes_dioica_(fruit).jpg',
  },
  {
    nameEn: 'Snake Gourd (Padwal)',
    author: 'Akasharc1995',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Snake_gourd_freshly_harvested.jpg',
  },
  {
    nameEn: 'Sponge Gourd (Ghosale)',
    author: 'Salim_Khandoker',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Sponge_gourd_of_Bangladesh.jpg',
  },
  {
    nameEn: 'Round Gourd (Dhemse)',
    author: 'Fructibus',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:Tindas_2017_D6.jpg',
  },
  {
    nameEn: 'Ash Gourd (Kohala)',
    author: 'GTSPACE',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source:
      'https://commons.wikimedia.org/wiki/File:%E1%80%80%E1%80%BB%E1%80%B1%E1%80%AC%E1%80%80%E1%80%BA%E1%80%96%E1%80%9B%E1%80%AF%E1%80%B6%E1%80%9E%E1%80%AE%E1%80%B8.jpg',
  },
  {
    nameEn: 'Spiny Gourd (Kartoli)',
    author: 'Bhaskaranaidu',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Aakaakara_kaayalu.JPG',
  },
  {
    nameEn: 'Long Beans (Chavli)',
    author: 'Vis M',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Achinga_-_asparagus_bean.jpg',
  },
  {
    nameEn: 'Flat Beans (Ghevda)',
    author: 'Caduser2003',
    licence: 'CC BY-SA 2.5',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.5',
    source: 'https://commons.wikimedia.org/wiki/File:Amarakka-001.jpg',
  },
  {
    nameEn: 'Double Beans',
    author: 'Jud McCranie',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Speckled_butterbeans.jpg',
  },
  {
    nameEn: 'Kohlrabi (Navalkol)',
    author: 'IgorCalzone1',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Kohlrabi_IMG_20220618_162716.jpg',
  },
  {
    nameEn: 'Broccoli',
    author: 'Katherine Jenswold',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/TL6bTnQWMbk',
  },
  {
    nameEn: 'Red Cabbage',
    author: 'Agência Brasília',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Agricultura_familiar_fornece_alimentos_a_669_escolas_da_rede_p%C3%BAblica_do_DF_(52419247374).jpg',
  },
  {
    nameEn: 'Button Mushroom',
    author: 'Waldemar Brandt',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/Ql9oYxramg0',
  },
  {
    nameEn: 'Baby Corn',
    author: 'Quinn Dombrowski',
    licence: 'CC BY-SA 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Baby_corn_1.jpg',
  },
  {
    nameEn: 'Zucchini',
    author: 'Evan-Amos',
    licence: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Zucchini-Whole.jpg',
  },
  {
    nameEn: 'Red Capsicum',
    author: 'Fructibus',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:Two_red_bell_peppers_2017_A.jpg',
  },
  {
    nameEn: 'Yellow Capsicum',
    author: 'Sharunas Jurevic',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Yellow_Bell_Pepper_(5572058294).jpg',
  },
  {
    nameEn: 'Bajji Chilli (Bhavnagri)',
    author: 'Narek75',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Banana_Peppers_(Armenia).jpg',
  },
  {
    nameEn: 'Cherry Tomato',
    author: 'Luc Viatour',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Tomates_cerises_Luc_Viatour.jpg',
  },
  {
    nameEn: 'Raw Mango (Kairi)',
    author: 'Derrick Sumpter Jr',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/FVBq1HsVOpY',
  },
  {
    nameEn: 'Raw Papaya',
    author: 'Forest & Kim Starr',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Starr_080608-7452_Carica_papaya.jpg',
  },
  {
    nameEn: 'Raw Jackfruit (Phanas)',
    author: 'Michaela Böhm (Římáková)',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/GttikZDR1Oc',
  },
  {
    nameEn: 'Amla (Avla)',
    author: 'Suyash.dwivedi',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Amala_in_Madhya_Pradesh_2.jpg',
  },
  {
    nameEn: 'Green Chickpeas (Harbhara)',
    author: 'Eitan Ferman',
    licence: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Chickpea_pods.jpg',
  },
  {
    nameEn: 'Pigeon Pea Pods (Tur)',
    author: "Filo gèn'",
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Cajanus_cajan_Leaf,_flowers_and_fruits.png',
  },
  {
    nameEn: 'Groundnut Pods',
    author: 'TorbeyCharbel',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Peanuts_in_their_shells.jpg',
  },
  {
    nameEn: 'Coconut (Naral)',
    author: 'Louis Hansel',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/WUMxEBWvE64',
  },
  {
    nameEn: 'Banana Flower (Kelphul)',
    author: 'စာကလေး SarKaLay',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source:
      'https://commons.wikimedia.org/wiki/File:A_banana_flower,a_banana_blossom_or_banana_heart.jpg',
  },
  {
    nameEn: 'Colocasia Root (Arvi)',
    author: 'စာကလေး',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source:
      'https://commons.wikimedia.org/wiki/File:%E1%80%95%E1%80%AD%E1%80%94%E1%80%BA%E1%80%B8%E1%80%A5.jpg',
  },
  {
    nameEn: 'Turnip (Shalgam)',
    author: 'Vanessa Bucceri',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/jzqyx7vfmpI',
  },
  {
    nameEn: 'Fresh Turmeric',
    author: 'Simon A. Eugster',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Curcuma_longa_roots.jpg',
  },
  {
    nameEn: 'Sprouted Moong',
    author: 'Lucianne',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Sprouted_mung_beans.jpg',
  },
  {
    nameEn: 'Sprouted Chana',
    author: 'Bhaskaranaidu',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Sanagalu_27.11.13._(67).JPG',
  },
  {
    nameEn: 'Mixed Sprouts',
    author: 'Atelier Joly',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Organic_mixed_beans_shoots.jpg',
  },
]

/** Photos on empty pages (public/pages). `titleKey` names the picture on the credits page. */
export const PAGE_PHOTOS: readonly (PhotoSource & { file: string; titleKey: string })[] = [
  {
    file: 'empty-cart',
    titleKey: 'legal.photoBasket',
    author: 'Vije Vijendranath',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/26LFdL8exMo',
  },
  {
    file: 'no-orders',
    titleKey: 'legal.photoBag',
    author: 'Ratul Ghosh',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/e5hucrUutDE',
  },
]
