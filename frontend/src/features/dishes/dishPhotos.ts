import type { PhotoSource } from '@/features/legal/photoCredits'

/**
 * Photos of the cooked dishes, by dish. Other people took them and let everybody use them; /photo-credits names them
 * all. A dish that is not here shows our own basket with its vegetables, never the photo of another dish. How to add
 * one: docs/IMAGES.md.
 */
export const DISH_PHOTOS: Readonly<Partial<Record<string, PhotoSource>>> = {
  pohe: {
    author: 'Advaitj11',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Poha_in_Maharashtra.JPG',
  },
  'batata-bhaji': {
    author: 'Yummy O Yummy',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Poori_-_Bhaji_Potato_Bhaji_(15727506678).jpg',
  },
  'pav-bhaji': {
    author: 'SwingingUvula',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Pav_bhaji_from_Mumbai.JPG',
  },
  'bharli-vangi': {
    author: 'Nilekha',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Bharali_Vangi_(Stuffed_Brinjal_Curry).jpg',
  },
  bharit: {
    author: 'Dheerajk88',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Baigan_Bharta_from_Nagpur.JPG',
  },
  'palak-paneer': {
    author: 'DreamyFlutura11',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Palak_Paneer_(Cottage_cheese_in_spinach_gravy).jpg',
  },
  'dal-palak': {
    author: 'Yummy O Yummy',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0/',
    source: 'https://www.flickr.com/photos/127963413@N05/15914333462',
  },
  methi: {
    author: 'Miansari66',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:Aloo_Methi_(Aaloo_Methi).JPG',
  },
  bhendi: {
    author: 'Monali.mishra',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Bhindi_Masala.jpg',
  },
  sambar: {
    author: 'Samphotography',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Kerala_Sambar.jpg',
  },
  'masale-bhat': {
    author: 'Phadke09',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Masale_Bhat_-Homemade_-_Maharashtra.jpg',
  },
  'mix-veg': {
    author: 'Miansari66',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:Mixed_Vegetable_Curry.JPG',
  },
  kobi: {
    author: 'Hrishikes',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Bandhakopir_tarkari.jpg',
  },
  'aloo-gobi': {
    author: 'paul goyette',
    licence: 'CC BY-SA 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Aloo_gobi.jpg',
  },
  'matar-usal': {
    author: 'Zeel Patel',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Aloo_Matar.JPG',
  },
  'gajar-halwa': {
    author: 'Prerna Jaddwani',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Gajjar_ka_halwa_(carrot_halwa).JPG',
  },
  'tomato-soup': {
    author: 'E4024',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Tomato_soup,_Turkish_style.jpg',
  },
  koshimbir: {
    author: 'Miansari66',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:Kachumber_Salad.JPG',
  },
  'kanda-bhaji': {
    author: 'Adityakerkar',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Kanda_Bhaji.JPG',
  },
  'batata-vada': {
    author: 'Vivekpat30',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Mumbai-vada.jpg',
  },
  dudhi: {
    author: 'Neha Sonal',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Lauki_ki_Sabzi.jpg',
  },
  karela: {
    author: 'Rajendra prabhune',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Fried_Bitter_Gourd_in_Mango_Sauce.jpg',
  },
  gavar: {
    author: 'Miansari66',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source:
      'https://commons.wikimedia.org/wiki/File:Gawar_Phali_With_Aaloo_(Guar_Bean_With_Potatoes).JPG',
  },
  'green-chutney': {
    author: 'Sanyabolia',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Green_Chutney.jpg',
  },
  'fried-rice': {
    author: 'Shafana jasmine',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Veg_fried_rice_homemade.jpg',
  },
}

export const dishPhotoUrl = (id: string, size: 'small' | 'big') =>
  size === 'big' ? `/dishes/${id}.webp` : `/dishes/small/${id}.webp`
