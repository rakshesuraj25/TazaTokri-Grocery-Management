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
    author: 'Talupu',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Stuffed_Brinjal.jpg',
  },
  bharit: {
    author: 'Dheerajk88',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Baigan_Bharta_from_Nagpur.JPG',
  },
  'palak-paneer': {
    author: 'Lopanayak',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Palakpaneer_Rayagada_Odisha_0009.jpg',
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
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0',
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
    author: 'Miansari66',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0',
    source: 'https://commons.wikimedia.org/wiki/File:Cream_of_Tomato_Soup.JPG',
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
    author: 'Ravi Talwar',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Stuffed_Karela.JPG',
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
  'moong-salad': {
    author: 'Ravi Talwar',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Sprouts_Salad.JPG',
  },
  'matki-usal': {
    author: 'Vade parag10',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Misal-001.jpg',
  },
  'sprouts-bhel': {
    author: 'VIRENDRA SINGH',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:SPROUTED_MOONG_DAL_MOTH.jpg',
  },
  'beet-salad': {
    author: 'Anneli Salo',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Salad_of_grated_beet_and_apple_C_IMG_4352.JPG',
  },
  'carrot-salad': {
    author: 'Jerry Pank',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Carrot,_onion_and_mint_salad_recipe.jpg',
  },
  'green-salad': {
    author: 'P.Periyannan',
    licence: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Indian_Vegetable_Salad.jpg',
  },
  'corn-salad': {
    author: 'Sivahari',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Masala_sweet_corn.jpg',
  },
  'palak-soup': {
    author: 'Ewan Munro from London, UK',
    licence: 'CC BY-SA 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Spinach_and_coconut_soup_at_Morgan_Arms,_Bow,_London.jpg',
  },
  'mix-soup': {
    author: 'PattayaPatrol',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:DFC_3982_A_steaming_bowl_of_homemade_vegetable_soup_garnished_with_chopped_parsley_served_with_a_slice_of_rustic_brown_bread.jpg',
  },
  'beet-juice': {
    author: 'Olga Ernst',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Carrot-_and_Beetroot_Juice.jpg',
  },
  'amla-juice': {
    author: 'Gems Keerthiga',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Amla_juice.jpg',
  },
  'mint-cooler': {
    author: 'k7hpn',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Mint_Lemonade,_Honest_Burgers_Brewer_Street,_Soho_2026-08-15.jpg',
  },
  'steamed-veg': {
    author: 'Acabashi',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Sunday_roast_vegetable_side_dish_Cock_Inn_Henham_Essex_England_focus_01.jpg',
  },
}

export const dishPhotoUrl = (id: string, size: 'small' | 'big') =>
  size === 'big' ? `/dishes/${id}.webp` : `/dishes/small/${id}.webp`
